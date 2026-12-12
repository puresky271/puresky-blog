# puresky

青空的个人博客。

[访问博客](https://pureskyblog.dpdns.org/) · [文章归档](https://pureskyblog.dpdns.org/archive/) · [关于我](https://pureskyblog.dpdns.org/about/) · [RSS](https://pureskyblog.dpdns.org/rss.xml)

在这里记录学习与思考，写技术文章，读论文，偶尔也写些音乐、文学和生活。

博客本身也随着写作的需要不断生长。

## 特性

- **阅读**　文档与随笔两种版式，中英双语对照，全文搜索与阅读偏好。
- **写作**　基于 Markdown，支持数学公式、多语言代码块、终端记录与交互式演示。
- **氛围**　随当地时间和天气变化的天空，跨页面连续播放的音乐。
- **编辑器**　本地写作、实时预览、内容管理与 Git 集成。

## 技术栈

| 模块 | 技术 |
| --- | --- |
| 站点 | Astro 7 · Svelte 5 · TypeScript · Tailwind CSS 4 |
| 后端 | Cloudflare Workers · Hono |
| 存储 | D1 · KV · R2（可选） |
| 内容 | Markdown · KaTeX · Shiki · Pagefind |
| 编辑器 | CodeMirror 6 |

站点采用静态生成，交互组件按需加载。动态数据在构建时保存快照，运行时由 Worker 刷新。

## 仓库结构

```text
site/                   站点与本地编辑器
  src/content/          文章、项目与其他内容
  src/components/       页面组件与交互演示
  src/lib/              内容处理与公共逻辑
  src/config.ts         站点配置
worker/                 后端服务
shared/                 共享数据模块
archive/hydrogen-v1/    第一版博客归档
```

## 本地开发

需要 Node.js ≥ 22.12。在仓库根目录运行以下命令。

```sh
npm run setup
npm run dev
```

站点运行于 [localhost:4321](http://localhost:4321/)，[本地编辑器](http://localhost:4321/__editor/) 仅在开发模式下可用。

需要后端服务时，在另一个终端初始化数据库并启动本地 Worker。

```sh
npm run db:local --prefix worker
npm run dev:worker:offline
```

停掉站点开发服务后，再运行检查与构建。

```sh
npm run check
npm run build
```

## 历史

- **2026.07**　Hydrogen，第一版。
- **2026.10**　puresky，第二版，持续维护中。
