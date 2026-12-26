// @ts-check
import './scripts/patch-fs-rename.mjs';

import { fileURLToPath } from 'node:url';

import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkMath from 'remark-math';

import editor from './editor/integration.mjs';
import { remarkAnimation } from './src/lib/markdown/remark-animation.mjs';
import { rehypeExternalLinks } from './src/lib/markdown/rehype-external-links.mjs';
import { rehypeHeadingAnchors } from './src/lib/markdown/rehype-heading-anchors.mjs';
import { rehypeKatex } from './src/lib/markdown/rehype-katex.mjs';
import { remarkCallout } from './src/lib/markdown/remark-callout.mjs';
import { remarkCjkLines } from './src/lib/markdown/remark-cjk-lines.mjs';
import { remarkCodeTabs } from './src/lib/markdown/remark-code-tabs.mjs';
import { remarkFigure } from './src/lib/markdown/remark-figure.mjs';
import { remarkLocalImages } from './src/lib/markdown/remark-local-images.mjs';
import { remarkMemo } from './src/lib/markdown/remark-memo.mjs';
import { remarkPaper } from './src/lib/markdown/remark-paper.mjs';
import { remarkRuby } from './src/lib/markdown/remark-ruby.mjs';
import { remarkTerminal } from './src/lib/markdown/remark-terminal.mjs';

/*
 * 同一份代码要同时能部署到 Cloudflare Pages（根路径）和 GitHub Pages（仓库子路径），
 * 所以 site/base 从构建环境推导，而不是写死。
 */
const REPO_BASE = '/puresky-blog/';
const isCloudflarePages = Boolean(process.env.CF_PAGES);
const isGitHubPages =
  Boolean(process.env.GITHUB_ACTIONS) || process.env.DEPLOY_TARGET === 'github-pages';
const isProduction = process.env.NODE_ENV === 'production';

const runtimeBase = isCloudflarePages ? '/' : isGitHubPages && isProduction ? REPO_BASE : '/';

/*
 * Markdown 管线。站点和本地编辑器的预览共用同一份，预览里看到的就是发布后的样子。
 * cjk-friendly：让「**依赖。**不是」这类全角标点紧贴定界符的加粗也能成立。
 * local-images：文章图片不进仓库，没有图的构建（CI、别人 clone）跳过缺的图，而不是构建失败。
 * code-tabs：:::tabs 容器里的相邻围栏代码块合成多语言选项卡（见 remark-code-tabs.mjs 头注释）。
 * animation：:::animation 容器里的 YAML 配置生成受限的内置动画挂载点。
 * math：$...$ 行内公式、$$...$$ 行间公式，渲染成 KaTeX（样式在 prose.css 顶部 @import）。
 * paper：:::bi / :::figure 是中英逐段对照，:::annotation 是注解、:::source 是原文出处（见 remark-paper.mjs）。
 * memo：:::memo [标题] 核心结论卡片，排在 paper 之后复用它的标记行规整（见 remark-memo.mjs）。
 * figure：单独成段的图包成 figure，alt 当图注；:::photo 控制图片浮动、加宽和横排（见 remark-figure.mjs）。
 *   排在 local-images 之后，缺图摘掉以后空出来的容器不输出。
 * ruby：{基文|旁注} 与逐字 {端程山|はる|か|やま} 转成 <ruby>（见 remark-ruby.mjs）。
 *   排在 math、cjk-lines、animation 之后，不碰公式与动画 YAML。
 * terminal：:::terminal [preset] [title] 终端块（见 remark-terminal.mjs），走 micromark 词法扩展保留原文。
 */
const remarkPlugins = [remarkCjkFriendly, remarkMath, remarkTerminal, remarkPaper, remarkMemo, remarkCjkLines, remarkCallout, remarkLocalImages, remarkFigure, remarkCodeTabs, remarkAnimation, remarkRuby];
const rehypePlugins = [rehypeKatex, rehypeHeadingAnchors, rehypeExternalLinks];
const shikiConfig = /** @type {const} */ ({
  themes: { light: 'github-light', dark: 'github-dark-dimmed' },
  wrap: false,
  // shiki 自带的别名表没有这几个常见写法，不写别名的话围栏会静默退成纯文本。
  langAlias: { python3: 'python', golang: 'go', 'c++': 'cpp', 'c#': 'csharp' },
});
const runtimeSite = process.env.PUBLIC_SITE_ORIGIN || 'https://pureskyblog.dpdns.org';

export default defineConfig({
  site: runtimeSite,
  base: runtimeBase,
  trailingSlash: 'always',
  output: 'static',
  // Astro 7 默认按 JSX 规则吞掉行内元素之间的空白，中英混排里会把「中文 <code>x</code> 中文」粘在一起。
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  integrations: [
    svelte(),
    mdx(),
    sitemap({
      filter: (page) => !/\/posts\/\d+\/$/.test(page),
    }),
    // 只在 astro dev 里生效，构建时什么都不注入。
    editor({ markdown: { remarkPlugins, rehypePlugins, shikiConfig } }),
  ],
  markdown: {
    processor: unified({ remarkPlugins, rehypePlugins }),
    shikiConfig,
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // 正文衬线档和公式的小字体也按需加载，导语用的 600 字重沿用原有打包策略。
      assetsInlineLimit: (file) => {
        if (/noto-serif-sc-.*-600-normal\./.test(file)) return;
        if (/\.woff2?$/i.test(file)) return false;
      },
    },
    resolve: {
      alias: {
        '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        /*
         * yaml 2.x 只提供 CJS 入口（package.json 的 exports 里只有 node 和 default，
         * 没有 import 条件）。构建期解析 Markdown frontmatter 时它会被内联进 Vite 的
         * SSR module runner，内联的 CJS 里 require 不存在，astro sync 和 build 会直接报
         * require is not defined。指到包内自带的 ESM 构建（browser 版本只做纯解析，
         * 不依赖 Node API）可以绕开这条内联路径。
         */
        yaml: fileURLToPath(new URL('./node_modules/yaml/browser/index.js', import.meta.url)),
      },
    },
    /*
     * 站点根目录之外只有 shared/ 需要 dev server 读取，所以只放开它一个目录。
     *
     * 不要写成 ['..']：那等于把整个仓库根挂到 Vite 的 /@fs/ 下（.git、worker 源码、
     * worker/.dev.vars 全在里面）。dev server 本身没有鉴权，编辑器接口那四层校验
     * 管不到 Vite 自己的文件服务，一旦按设想用 `astro dev --host` 暴露到局域网，
     * 同一网段任何人用 /@fs/<绝对路径> 就能把仓库读走。
     */
    server: {
      fs: {
        allow: [
          fileURLToPath(new URL('.', import.meta.url)),
          fileURLToPath(new URL('../shared', import.meta.url)),
        ],
      },
      watch: {
        // Astro 的内容缓存不需要被 Vite 再监听；Windows 上自己监听自己会导致
        // data-store.json 的原子 rename 偶发 EPERM。
        ignored: ['**/.astro/**', '**/node_modules/.astro/**'],
      },
    },
  },
});
