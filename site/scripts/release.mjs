/** 文章发布回执。编辑器、Astro 静态端点与部署预检使用同一份内容指纹。 */
import { createHash } from 'node:crypto';
import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { slug as githubSlug } from 'github-slugger';
import { fromHtml } from 'hast-util-from-html';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

import { remarkTerminal } from '../src/lib/markdown/remark-terminal.mjs';

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkTerminal);
const sha = (data) => createHash('sha256').update(data).digest('hex');
/** 归档文章的地址仍可直达，公开回执只提供按已知 slug 核对的索引。 */
export const slugKey = (slug) => sha(slug);
/** 部署时排除的本地专用素材；文章预检须使用相同的名单。 */
export const unpublishedMedia = ['media/songs', 'media/panorama'];

function within(dir, file) {
  const rel = path.relative(dir, file);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function visit(node, fn) {
  fn(node);
  for (const child of node.children ?? []) visit(child, fn);
}

function srcsetUrls(value) {
  const urls = [];
  let i = 0;
  while (i < value.length) {
    while (i < value.length && /[\s,]/.test(value[i])) i++;
    const start = i;
    while (i < value.length && !/\s/.test(value[i])) i++;
    const url = value.slice(start, i);
    if (!url) break;
    // URL token 可内含逗号（例如 data: URL）；尾部逗号或描述符后的逗号分隔候选。
    urls.push(url.replace(/,+$/, ''));
    if (!url.endsWith(',')) while (i < value.length && value[i] !== ',') i++;
  }
  return urls;
}

function imageRefs(body, cover) {
  const refs = new Set(typeof cover === 'string' ? [cover] : []);
  const html = new Set();
  if (!/!\[|<(?:img|source)\b/i.test(body)) return { markdown: refs, html };
  const definitions = new Map();
  const used = new Set();
  // 读语法树才能跳过围栏、行内代码和终端示例，也能处理图注、:::photo 与引用式图片。
  visit(parser.parse(body), (node) => {
    if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    if (node.type === 'imageReference') used.add(node.identifier);
    if (node.type === 'image') refs.add(node.url);
    if (node.type !== 'html' || !/<(?:img|source)\b/i.test(node.value)) return;
    visit(fromHtml(node.value, { fragment: true }), (el) => {
      if (el.tagName !== 'img' && el.tagName !== 'source') return;
      if (el.tagName === 'img' && typeof el.properties.src === 'string') html.add(el.properties.src);
      const srcset = el.properties.srcSet;
      if (typeof srcset === 'string') for (const url of srcsetUrls(srcset)) html.add(url);
    });
  });
  for (const id of used) if (definitions.has(id)) refs.add(definitions.get(id));
  return { markdown: refs, html };
}

async function assetHash({ site, posts, postFile, slug }, ref, isHtml) {
  if (!ref || /^(?:#|\/\/|(?:https?|data|blob):)/i.test(ref)) return;
  if (/^(?:[a-z][\w+.-]*:)|\\/i.test(ref)) return null;
  let local;
  try {
    if (isHtml || ref.startsWith('/')) {
      // 原始 HTML 相对地址由浏览器按线上文章 URL 定位，不经过 Astro 的源图片打包。
      const url = new URL(ref, 'https://puresky.invalid/posts/' + slug + '/');
      local = decodeURIComponent(url.pathname);
    } else {
      // 文章的 remark-local-images 和 Astro 都会把参数视为本地文件名的一部分。
      if (/[?#]/.test(ref)) return null;
      local = decodeURI(ref);
    }
  } catch {
    return null;
  }
  if (!local || /[\0\\]/.test(local)) return null;
  const root = local.startsWith('/') ? path.join(site, 'public') : posts;
  const input = local.startsWith('/') ? path.resolve(root, '.' + local) : path.resolve(path.dirname(postFile), local);
  if (!within(root, input)) return null;
  if (local.startsWith('/') && unpublishedMedia.some((dir) => within(path.join(root, dir), input))) return null;
  try {
    const actual = await realpath(input);
    // realpath 检查还覆盖指向目录外部的链接和 Windows junction。
    if (!within(root, actual) || !(await stat(actual)).isFile()) return null;
    return sha(await readFile(actual));
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)) return null;
    throw error;
  }
}

async function readPost(siteRoot, file) {
  const site = await realpath(siteRoot);
  const posts = path.join(site, 'src', 'content', 'posts');
  const postFile = await realpath(path.resolve(siteRoot, file));
  if (!within(posts, postFile) || !/\.mdx?$/i.test(postFile)) throw new Error('文章路径必须位于 posts 目录内');
  // 工作树在 Windows 与 Linux 间切换换行时，渲染内容相同。
  const raw = (await readFile(postFile, 'utf8')).replaceAll('\r\n', '\n');
  const { frontmatter, content } = parseFrontmatter(raw);
  // 与 Astro glob 的默认 ID 规则一致，HTML 相对地址必须基于真实页面位置解析。
  const filename = path.relative(posts, postFile).replace(/\.mdx?$/i, '');
  const slug = String(frontmatter.slug || filename.split(path.sep).map((part) => githubSlug(part)).join('/').replace(/\/index$/, ''));
  return { site, posts, postFile, raw, frontmatter, content, slug };
}

async function fingerprint(source) {
  const { posts, postFile, raw, frontmatter, content, slug } = source;
  const entries = [];
  const missing = [];
  const refs = imageRefs(content, frontmatter.cover);
  for (const group of ['markdown', 'html']) {
    for (const ref of [...refs[group]].sort()) {
      const digest = await assetHash(source, ref, group === 'html');
      if (digest === undefined) continue;
      if (digest === null) missing.push(ref);
      entries.push([group, ref, digest]);
    }
  }
  const file = path.relative(posts, postFile).split(path.sep).join('/');
  return { fingerprint: sha(JSON.stringify([1, file, sha(raw), entries])), missing, draft: frontmatter.draft === true, slug };
}

/** 编辑器单篇检查。路径相对于 siteRoot 或为绝对路径；missing 只包含原文引用。 */
export async function inspectPost(siteRoot, postFile) {
  return fingerprint(await readPost(siteRoot, postFile));
}

/** 端点传入 Astro 真实路由 ID 和源路径；回执不公开源路径或文章资料。 */
export async function createRelease(siteRoot, entries) {
  const posts = Object.create(null);
  for (const { id, filePath } of entries) {
    const source = await readPost(siteRoot, filePath);
    if (!source.frontmatter.draft) posts[slugKey(id)] = (await fingerprint(source)).fingerprint;
  }
  const sorted = sortedPosts(posts);
  return { schemaVersion: 1, version: sha(JSON.stringify(sorted)), generatedAt: new Date().toISOString(), posts: sorted };
}

/** 预检独立扫描工作树，发现新文件、改名和归档文章。比对文件指纹而非推测 Astro 的 slug。 */
export async function checkPublishInputs(siteRoot) {
  const postsDir = path.join(siteRoot, 'src', 'content', 'posts');
  const fingerprints = [];
  const problems = [];
  async function scan(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await scan(file);
      } else if (/\.mdx?$/i.test(entry.name)) {
        const source = await readPost(siteRoot, file);
        if (source.frontmatter.draft) continue;
        const item = await fingerprint(source);
        fingerprints.push(item.fingerprint);
        for (const ref of item.missing) problems.push(`${path.relative(postsDir, file)} → ${ref}`);
      }
    }
  }
  await scan(postsDir);
  if (problems.length) throw new Error('以下已发布文章的图片缺失、路径无效或属于仅本地发布排除目录：\n' + problems.join('\n'));
  return fingerprints.sort();
}

function sortedPosts(posts) {
  return Object.fromEntries(Object.keys(posts).sort().map((key) => [key, posts[key]]));
}

/** 同时验证索引结构与版本摘要，缺项的回执不能用于判断文章是否上线。 */
export function isReleaseManifest(value) {
  const hashPattern = /^[a-f0-9]{64}$/;
  if (value?.schemaVersion !== 1 || typeof value.generatedAt !== 'string' || !Number.isFinite(Date.parse(value.generatedAt)) ||
      !value.posts || typeof value.posts !== 'object' || Array.isArray(value.posts)) return false;
  if (Object.entries(value.posts).some(([k, v]) => !hashPattern.test(k) || typeof v !== 'string' || !hashPattern.test(v))) return false;
  return value.version === sha(JSON.stringify(sortedPosts(value.posts)));
}

/** build 前后各检查一次，避免覆盖既有 dist 或在构建期间改稿后签发错误回执。 */
export function verifyRelease(before, after, manifest) {
  if (!isReleaseManifest(manifest) ||
      JSON.stringify(before) !== JSON.stringify(after) ||
      JSON.stringify(before) !== JSON.stringify(Object.values(manifest.posts).sort())) {
    throw new Error('文章或配图在构建期间发生变化，或 dist 的发布回执与预检不符。请重新部署。');
  }
}
