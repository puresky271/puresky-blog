import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createRelease } from '../scripts/release.mjs';
import { createEditorApi } from './api.mjs';

test('编辑器只按正式站有效回执确认当前正文与配图', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'puresky-editor-release-'));
  assert.equal(path.dirname(path.resolve(dir)), path.resolve(tmpdir()));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'site');
  const posts = path.join(root, 'src', 'content', 'posts');
  await mkdir(posts, { recursive: true });
  const file = path.join(posts, 'note.md');
  const image = path.join(posts, 'plot.png');
  await writeFile(file, '---\ntitle: 笔记\n---\n![数据图](./plot.png)\n');
  await writeFile(image, 'first-image');
  const manifest = await createRelease(root, [{ id: 'note', filePath: file }]);
  let respond = () => Response.json(manifest);
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://pureskyblog.dpdns.org/data/release.json');
    requests++;
    return respond();
  });

  const handle = createEditorApi({ root, markdown: {} });
  async function check(refresh = false, authorized = true) {
    const request = {
      method: 'GET', url: '/post/release?slug=note' + (refresh ? '&refresh=1' : ''),
      socket: { remoteAddress: '127.0.0.1' },
      headers: { host: 'localhost', ...(authorized && { 'x-puresky-editor': '1' }) },
    };
    const res = { statusCode: 0, setHeader() {}, end(body) { this.data = JSON.parse(body); } };
    await handle(request, res);
    assert.equal(res.statusCode, authorized ? 200 : 403);
    return res.data;
  }

  await check(false, false);
  assert.equal(requests, 0);
  const [current, other] = await Promise.all([check(), check()]);
  assert.equal(current.state, 'match');
  assert.equal(other.url, 'https://pureskyblog.dpdns.org/posts/note/');
  assert.equal(requests, 1);

  await writeFile(image, 'second-image');
  assert.equal((await check()).state, 'different');
  await rm(image);
  assert.deepEqual((await check()).missing, ['./plot.png']);
  await writeFile(image, 'first-image');
  await writeFile(file, '---\ntitle: 新标题\n---\n![数据图](./plot.png)\n');
  assert.equal((await check()).state, 'different');

  await writeFile(file, '---\ntitle: 笔记\nslug: public-note\n---\n正文\n');
  const custom = await createRelease(root, [{ id: 'public-note', filePath: file }]);
  respond = () => Response.json(custom);
  const renamed = await check(true);
  assert.equal(renamed.slug, 'note');
  assert.equal(renamed.state, 'match');
  assert.equal(renamed.url, 'https://pureskyblog.dpdns.org/posts/public-note/');

  const empty = await createRelease(root, []);
  respond = () => Response.json(empty);
  assert.equal((await check(true)).state, 'absent');
  respond = () => Response.json({ ...manifest, posts: {} });
  assert.equal((await check(true)).state, 'unavailable');
  respond = () => new Response(null, { status: 404 });
  assert.equal((await check(true)).state, 'no-receipt');
  respond = () => new Response(null, { status: 403 });
  assert.equal((await check(true)).state, 'unavailable');
  respond = () => { throw new Error('offline'); };
  assert.equal((await check(true)).url, null);
});
