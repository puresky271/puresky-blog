import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkPublishInputs, createRelease, inspectPost, isReleaseManifest, slugKey, verifyRelease } from './release.mjs';

test('发布回执核对文章和图片，保留归档并保护草稿', async (t) => {
  const site = await mkdtemp(path.join(tmpdir(), 'puresky-release-'));
  t.after(() => rm(site, { recursive: true, force: true }));
  const posts = path.join(site, 'src/content/posts');
  const pics = path.join(posts, 'images');
  const publicDir = path.join(site, 'public');
  await mkdir(pics, { recursive: true });
  await mkdir(publicDir);
  const file = path.join(posts, 'private-old-title.md');
  const draft = path.join(posts, 'draft-name.md');
  const body = [
    '---', 'archived: true', 'cover: ./images/cover.jpg', '---', '',
    ':::photo wide', '![正文](./images/body.png)', ':::', '',
    '![公开素材][pic]', '', '[pic]: /public.png', '',
    '<picture><source srcset="one.png 1x,/two.png 2x"></picture>', '',
    '`![行内例子](./missing-inline.png)`', '',
    '```md', '![代码例子](./missing-code.png)', '```', '',
    ':::terminal', '![终端例子](./missing-terminal.png)', ':::', '',
    '![远端](https://example.com/remote.jpg)', '',
  ].join('\n');
  await writeFile(file, body);
  await writeFile(draft, '---\ndraft: true\n---\n![草稿缺图](./private.png)');
  const assets = ['cover.jpg', 'body.png'].map((name) => path.join(pics, name));
  await mkdir(path.join(publicDir, 'posts/private-old-title'), { recursive: true });
  assets.push(...['public.png', 'two.png', 'posts/private-old-title/one.png'].map((name) => path.join(publicDir, name)));
  for (const asset of assets) await writeFile(asset, '初始内容');
  const before = await checkPublishInputs(site);
  const entries = [{ id: 'private-old-title', filePath: file }, { id: 'draft-name', filePath: draft }];
  const manifest = await createRelease(site, entries);
  assert.ok(isReleaseManifest(manifest));
  assert.deepEqual(Object.keys(manifest.posts), [slugKey('private-old-title')]);
  assert.doesNotMatch(JSON.stringify(manifest), /private-old-title|draft-name|cover\.jpg|images/);
  verifyRelease(before, before, manifest);

  for (const asset of assets) {
    await writeFile(asset, '变更内容');
    const { fingerprint, missing } = await inspectPost(site, file);
    assert.deepEqual(missing, []);
    assert.notEqual(fingerprint, manifest.posts[slugKey('private-old-title')], asset);
    assert.throws(() => verifyRelease(before, [fingerprint], manifest));
    await writeFile(asset, '初始内容');
  }
  assert.equal(isReleaseManifest({ ...manifest, posts: {} }), false);

  const outside = path.join(site, 'outside');
  await mkdir(outside);
  await writeFile(path.join(outside, 'secret.png'), '边界之外');
  await symlink(outside, path.join(pics, 'linked'), 'junction');
  await mkdir(path.join(publicDir, 'media/songs'), { recursive: true });
  await writeFile(path.join(publicDir, 'media/songs/private.png'), '只在本地');
  await writeFile(file, body + [
    '![缺图](./images/lost.png)', '![链接](./images/linked/secret.png)',
    '![越界](../../../outside/secret.png)', '![禁止发布](/media/songs/private.png)',
    '![相对查询](./images/body.png?v=1)', '', '<img src="./images/cover.jpg">', '',
  ].join('\n'));
  const blocked = await inspectPost(site, file);
  assert.deepEqual(blocked.missing.sort(), ['../../../outside/secret.png', './images/linked/secret.png', './images/lost.png',
    '/media/songs/private.png', './images/body.png?v=1', './images/cover.jpg'].sort());
  await assert.rejects(checkPublishInputs(site), /private-old-title\.md → .\/images\/lost\.png/);
  await assert.rejects(inspectPost(site, path.join(outside, 'secret.png')), /posts 目录内/);
});
