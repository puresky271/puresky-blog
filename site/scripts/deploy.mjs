/**
 * deploy.mjs — 预检本机素材，构建并核对发布回执，再上传到静态资源 Worker。
 *
 *   npm run deploy            构建 + 搜索索引 + 上传
 *
 * 为什么从本机部署而不是让 CI 从仓库构建：首页和关于页的插画放在 src/assets/local/（gitignore，
 * 不进公开仓库），只有本机构建时才有。直接上传 dist，图片随站点一起上线，但永远不进 git。
 *
 * 需要先登录一次：cd ../worker && npx wrangler login
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPublishInputs, unpublishedMedia, verifyRelease } from './release.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const wrangler = fileURLToPath(new URL('../../worker/node_modules/wrangler/bin/wrangler.js', import.meta.url));
const config = path.join(site, 'wrangler.jsonc');

if (!existsSync(wrangler)) {
  console.error('找不到 wrangler：先在 worker/ 里运行一次 npm install。');
  process.exit(1);
}
for (const name of ['home', 'about']) {
  const found = ['png', 'jpg', 'jpeg', 'webp', 'avif'].some((ext) => existsSync(new URL(`../src/assets/local/${name}.${ext}`, import.meta.url)));
  if (!found) console.warn(`提示：src/assets/local/ 里没有 ${name} 插画，这次部署会用仓库里的默认插画。`);
}

try {
  const before = await checkPublishInputs(site);
  // 直接调用此脚本也必须构建，避免拿当前工作树的回执去签一份旧 dist。
  const build = spawnSync('npm run build', { cwd: site, shell: true, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
  const manifest = JSON.parse(readFileSync(path.join(site, 'dist/data/release.json'), 'utf8'));
  verifyRelease(before, await checkPublishInputs(site), manifest);
  console.log(`文章发布回执：${before.length} 篇，版本 ${manifest.version.slice(0, 12)}。`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

/*
 * 端程山的歌曲和 MV 不发布：版权原因，素材只留在本机（.gitignore 里同样排除）。
 * public/ 下的文件会被 astro build 原样拷进 dist，这里在上传前摘掉；本地曲库是构建期扫描
 * public/media/songs 生成的，线上置空，免得播放器挂着一首打不开的歌。
 */
for (const rel of unpublishedMedia) {
  rmSync(path.join(site, 'dist', rel), { recursive: true, force: true });
}
const localLibrary = path.join(site, 'dist', 'data', 'local-songs.json');
if (existsSync(localLibrary)) writeFileSync(localLibrary, 'null', 'utf8');
console.log('部署：已排除端程山的歌曲、MV 与 MV 截图，线上本地曲库为空。');

// wrangler 在没有配置文件的 Astro 项目目录里会尝试「自动配置」：往 package.json 里装 @astrojs/cloudflare 和 wrangler。
// 这里始终显式传配置文件，并从系统临时目录调用，避免它碰项目文件。
const result = spawnSync(process.execPath, [wrangler, 'deploy', '--config', config], { cwd: tmpdir(), stdio: 'inherit' });
process.exit(result.status ?? 1);
