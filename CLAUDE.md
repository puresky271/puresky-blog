# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 仓库概览

个人技术博客「puresky」第二版。三块：

- `site/` — Astro 7 静态站（TypeScript + Svelte 5 岛屿 + Tailwind 4），纯静态无 SSR。
- `worker/` — Cloudflare Worker 后端（Hono）。评论、GitHub OAuth、浏览数/点赞、审核、GitHub 与网易云代理、R2 媒体直出。
- `shared/` — site 构建期和 worker 运行时共用的数据抓取与归一化（GitHub、网易云、天气）。改这里两边同时生效。
- `archive/hydrogen-v1/` — 第一版（Hydrogen 主题）的完整归档，只读参考，不参与构建。

全部代码注释是中文的，沿用这个惯例。界面文案不用破折号「——」。
文章正文不要分号，不要顿号，不要直角引号，引号统一用中文双引号“”。

## 常用命令

仓库根目录的 package.json 只转发命令、不装依赖：`npm run dev`（就是 site 的 dev）、`npm run dev:worker` / `dev:worker:offline`、
`npm run check`（site 的 check 加 worker 的 typecheck）、`npm test`（站点与编辑器测试，再跑 Worker 的临时 D1 测试）、`npm run setup`（两边各自 npm install）。

### site（Node ≥ 22.12）

```bash
npm run dev       # astro dev，本地 :4321。.env.development 让 API 指向本地 worker :8787
npm run build     # astro build && pagefind（生成搜索索引；开发模式下没有搜索）
npm run check     # astro check + svelte-check，两者都应 0 错误 0 警告
npm test          # 正文统计、草稿链接、KaTeX、模型目录和发布回执
npm run icons     # 改了 scripts/gen-icons.mjs 的图标列表后重新生成 src/lib/icons.generated.ts
npm run deploy    # 构建 + 搜索索引 + 把 dist/ 上传到 Cloudflare（需先 npx wrangler login；先停掉 dev server）
```

**dev server 开着的时候不要跑 `npm run build` / `npm run deploy`**：构建会改写和 dev 共用的依赖缓存，
正在运行的 dev server 之后有两种坏法。一是加载不了 sharp，所有经 astro:assets 的图片都 500（日志里是 MissingSharp）；
二是 `/node_modules/.vite/deps/*` 全部 504 Outdated Optimize Dep，CodeMirror 这类重依赖的页面（也就是编辑器）
直接水合失败打不开。重启 dev server 就好，还不行就删掉 `site/node_modules/.vite` 再重启。

本地文章编辑器：`npm run dev` 后打开 http://localhost:4321/__editor/（导航栏的笔形按钮、文章页底部的「在编辑器中打开」也能进）。
它由 `site/editor/integration.mjs` 只在 `astro dev` 时注入，构建产物里没有页面也没有接口。

构建时可设 `GITHUB_TOKEN`：有它 GitHub 快照走 GraphQL（精确贡献日历、个人状态），没有就走公开接口。
开发模式下 GitHub / 网易云快照缓存在 `node_modules/.cache/puresky/`（30 分钟），要强制刷新就删掉这个目录。
构建时也会写这份缓存，抓取失败时沿用里面上一次的结果。

### worker

```bash
npm run dev           # 需要先 npx wrangler login（Workers AI 绑定只能连远端）
npm run dev:offline   # 不登录也能跑，用 wrangler.offline.toml（去掉了 AI，审核 fail-closed）
npm run typecheck
npm run db:local      # 将普通与离线两套本地 D1 都升级至当前结构
npm run db:remote     # 部署需要新迁移的 Worker 前，应用尚未登记的线上迁移
npm run test:metrics  # 在临时 D1 验证浏览与点赞的事务回滚、重试及并发去重
npm run deploy
```

本地 secret 放 `worker/.dev.vars`（已 gitignore）；线上 `wrangler secret put GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET / SESSION_SECRET / GITHUB_TOKEN`。
GITHUB_TOKEN 对构建是可选的，对线上 worker 实际是必需的：未认证配额按出口 IP 计，Cloudflare 的出口 IP 和大量服务共用，基本总是用完的。
`wrangler.toml` 配置生产绑定，`wrangler.offline.toml` 保留独立的本地 D1 和 KV。版本化 SQL 位于 `worker/migrations/`，已应用的迁移保留原文，后续结构变化追加新文件。

### 视觉验证（本地工具，不入库）

`_scratch/shoot2.mjs` 截图并收集控制台报错与失败请求：
`MSYS_NO_PATHCONV=1 node shoot2.mjs home=/ post=/posts/x/ --vp=desktop,mobile --themes=light,dark --full`。
路径参数里用 `~` 代替 `&`（shell 会吃掉 &）。`_scratch/sheet.mjs` 把多张截图拼成对照图。

## 架构

### 配置唯一入口

`site/src/config.ts`：作者信息、GitHub 账号与仓库、网易云歌单 id、天气地点（固定沈阳）、导航、分类。
页面和组件不写死任何个人信息。worker 侧对应的是 `wrangler.toml` 的 `[vars]`（GITHUB_USERNAME、MUSIC_PLAYLISTS 要和 config.ts 一致）。

### 内容

`site/src/content/` 四个集合：`posts`（md，新文章一律 .md；MDX 会把正文里的 { } < 当语法）、`illustrations`（md + `src/assets/illustrations` 里的图）、`projects`、`friends`（json）。
每篇文章选一个一级分类和属于它的二级分类。标签建议三到五个，最多六个。词表在 `config.ts` 的 `CATEGORIES`、`SUBCATEGORIES`、`TAG_GROUPS`、`TAGS` 中。
摘要长度由 `POST_DESCRIPTION_LENGTH` 定义，内容集合与编辑器共用。修改范围时同步验证编辑器的上下限提示和保存检查。
写了词表外的分类或标签，整个 posts 集合会加载失败（dev 下所有文章 404），新增标签先在 `TAGS` 里登记，slug 只增不改。
算法题解技法（`algo` 组）和数据结构概念（`dsa` 组）是分开的两组标签，别混用。
系列名是自由字符串，但 `SERIES` 里登记的名字会进编辑器的自动补全，开新系列先登记更稳妥。
算法解题文章用 frontmatter 的 `leetcodeSlugs` 关联力扣题目，可以关联多道；文章页顶部的提示条按顺序列出，`scripts/sync-leetcode.mjs` 按它刷新 `src/data/leetcode/questions.json` 快照。
页面一律通过 `src/lib/content.ts` 查内容（草稿过滤、排序、统计只在这一处），不直接调 `getCollection`。
开发模式允许预览草稿。正式站会保留正文里指向草稿的标题和格式，暂时去掉链接。目标发布后重新构建即可恢复跳转。归档文章保留原链接。
Markdown 走 `unified()` 处理器：`remark-cjk-friendly`（中文全角标点旁的加粗）、`remark-cjk-lines`（去掉汉字间软换行）、
`remark-callout`（`> [!NOTE]`）、`remark-code-tabs`（`:::tabs` 容器里的相邻围栏代码块合成多语言选项卡，纯 CSS 切换）、`remark-terminal`（`:::terminal [linux|bash|powershell|...] [title]` 终端块，走 micromark 词法扩展保留原文，区分提示符/命令/输出日志，一键只复制命令，超长自动折叠，由 `lib/terminal.ts` 在文章页和编辑器预览共用增强）、`remark-ruby`（`{基文|旁注}` 与逐字 `{端程山|はる|か|やま}` 振假名，生成 `<ruby>`）、`rehype-heading-anchors`（保留中文的锚点，跳过 `<rt>`/`<rp>`）、`rehype-external-links`。
论文解读的中英对照由 `remark-paper.mjs` 处理。`:::bi` 和 `:::figure` 用单独一行的 `:::zh` 分隔英文原文和中文译文，输出 `.bi-en` 和 `.bi-zh` 两个块。`PaperLangToggle.astro` 通过 `<html data-paper-lang>` 切换显示语言。`:::annotation` 复用提示卡片，带青绿色铅笔图标，`:::source` 是原文出处卡片。
站点、编辑器状态栏和文章列表共用 `src/lib/markdown/text-stats.mjs`，双语段落只统计默认显示的译文，旁注只统计基文。站点阅读量包含代码和终端输出，编辑器的写作字数排除这两类内容。阅读速度取自 `config.ts`。
数学公式由本地 `src/lib/markdown/rehype-katex.mjs` 渲染，`prose.css` 使用同一份 KaTeX 的样式。如遇公式字体 404，先在 `site/` 运行 `npm test` 核对安装包中的字体文件。
把外部文章做成精选收录、把外部论文做成论文解读的完整流程（抓原文、提原图、分包翻译、拼装、验证）见项目 skill `.agents/skills/curation-post/SKILL.md` 和 `.agents/skills/paper-reading/SKILL.md`。
交互动画用 `:::animation <type>` + YAML 配置，`remark-animation.mjs` 只放行内置类型；`components/animation/mount.ts` 按类型懒加载 Svelte 组件，正式文章和编辑器预览共用挂载逻辑。当前内置 `kmp`、`tree-traversal`（`order: preorder | inorder | postorder`，`method: recursive | iterative`）、`tree-levelorder`（无配置）、`tree-reconstruction`（`order: preorder | postorder`）、`expression-tree`（无配置）、`rpn-eval`（可选 `tokens`，默认 `3 4 2 * +`，演示逆波兰表达式求值：数字入栈、运算符弹右再弹左、算完压回）、`min-stack`（可选 `mode: sync | compressed | diff | inline` 与 `ops` 操作序列，演示最小栈的同步辅助栈、压缩辅助栈、单栈差值编码与单栈内联备份四种实现，支持界面内切换模式与自定义操作重跑）、`path-sum`（可选 `mode: rec | bfs | dfs-iter | bfs-parent | backtrack | copy-257`，`target: -1000..1000` 与 `bug: boolean`，联动演示力扣 112 递归/BFS/迭代栈、力扣 113 BFS 父指针还原与 DFS 引用回溯及漏写 `pop_back()` 污染对照、力扣 257 值拷贝对照）、`lowerbit`（`value: 1..255`）、`fenwick-query`（`index: 1..14`）、`fenwick-update`（`index: 1..14`，`delta: -9..9` 且非零）、`circular-queue`（`method: flag | count | sacrifice`，演示循环队列的三种判空判满方法）和 `avl-rotate`（`kind: left | right | lr | rl`，演示 AVL 树单旋与双旋）、`b-tree`（`mode: search | insert | delete`，演示 B 树查找、上溢分裂与删除借键合并塌缩）、`thread-build`（`order: inorder | preorder | postorder`，演示线索化时 `pre` 前驱指针的移动和虚线线索的生成过程）和 `thread-traverse`（`order: inorder | preorder | postorder`，演示三种线索树的遍历，`p` 指针在结点间跳、走过的边或线索高亮，后序演示倒序收集再翻转）、`graph-dfs`（无配置，沿用二叉树那套树图，用主色实线标当前路径、虚线标走过又退回的边，配合调用栈演示“一条路走到黑”）、`graph-bfs`（无配置，在同一棵树上用发现边、队列和访问序列演示“先近后远，层层推进”）、`relation-anatomy`（无配置，用 Artist(id, name, year, country) 表演示 relation、tuple、attribute、domain、schema、instance 和 primary key 七个概念）、`sqlite-internals`（`mode: vdbe | btree-lookup | wal`，演示 SQLite 的 SQL 编译与 VDBE 字节码单步执行、二级索引与主表两棵 B 树协同回表及 Pager 页缓存、Rollback Journal 断电恢复与 WAL 快照隔离并发）、`sorting-trace`（`algo: selection | insertion | bubble | shell | heap | merge | quick`，用同一组数据演示七种比较排序的推进，带柱子、指针标签、有序区着色、比较与移动计数，冒泡演示相邻交换和提前退出，希尔在侧栏显示当前增量，堆排序标出有效堆区间，归并排序多一行辅助数组输出，快速排序标出基准和左右指针）、`panorama-lyrics`（《端程山》日文原文与双版本中译对照、实时音频联动与 MV 分镜展示）、`cassiopeia-stars`（《仙后座五曜》三维光年纵深、北天极周日寻星与恒星天体物理交互观测台）、`tempura`（《天妇罗：水与油的四百年》的 lieflat 风四卡数据图版，按 lieflat-charts 的 porcelain 青瓷蓝绘制油温区间、衣的水油交替、八种食材的旬期弧线矩阵与脂质对照，滚入视野才播，可重播）。精选收录里复刻原站交互的两套组件也在这里注册：`ws-*`（《Sparks of Weight-Space Programming》，数据在 `public/data/weight-space/`）和 `bigym-film` / `bigym-board` / `bigym-tasks` / `bigym-cost` / `bigym-explorer`（《BiGym 2.0》，数据在 `public/data/bigym2/`，视频和任务缩略图在 `public/media/bigym2/`）。《Geist 设计系统》收录也复刻了一整套：`geist-gallery`（`group: actions | inputs | choices | data | feedback | overlays | containers`，渲染原站组件示例快照，数据在 `public/data/geist/<group>.json`，交互版组件在 `components/animation/geist/interactive/`）和 `geist-palette` / `geist-type` / `geist-materials` / `geist-terminal` / `geist-grid` 五个基础演示（数据在 `public/data/geist/foundations/`，设计令牌与工具类在 `components/animation/geist/`，Geist 字体在 `public/fonts/geist/`，OFL 授权）。这套复刻里可复用的部分已经抽成公共层：快照的加载、自闭合标签展开、空示例过滤、交互状态模拟和可交互版本挂载在 `site/src/lib/snapshot.ts`，挡住文章正文排版外溢的样式在 `components/animation/snapshot/base.css`（演示根节点带 `snapshot-root` 类）；复刻外部站点示例的完整流程见 skill `.agents/skills/external-snapshot-replica/SKILL.md`。新增或嵌入动画见项目 skill `.agents/skills/article-animations/SKILL.md`。
代码块语言的别名（`python3`、`golang` 等）在 `astro.config.mjs` 的 `shikiConfig.langAlias` 里，shiki 不认识的写法会静默退成纯文本，新增别名加在那里。
长代码块（超过 24 行）在文章页和编辑器预览里都收成前 16 行，底部给一条「展开全部」，结构和状态在 `lib/code-collapse.ts`（PostEnhance 和 Writer 共用，样式在 prose.css 的长代码块一段）。
代码块标题栏左侧的三颗圆点是 macOS 窗口的红黄绿，三颗都点亮，不跟主题强调色走。
正文排版在 `styles/prose.css`，必须在页面 frontmatter 里全局 import，不能放进作用域 `<style>`（Markdown 输出没有作用域属性）。
正文图片靠 `remark-figure.mjs` 排版：单独成段的一张图（`![图注](src)` 前后空行）包成 `figure`，`alt` 就是看得见的图注（`image`、图片、哈希文件名这类占位 alt 只包 figure 不出图注）。`:::photo` 容器控制图片怎么摆，参数是 `left` / `right` / `wide` / `row` 加可选的 `25%` 到 `60%` 宽度（宽度只对 left / right 生效），容器里图片后面再写一段话就是整组图注：

```md
:::photo right 40%
![图注](图片)
这里可以再写一段整组图注，不写就用图片的 alt。
:::
```

不带参数是居中的普通图，多张图自动排成 `row`；`row` 是一条可横滑的等高图片条，两侧有左右切换按钮（逻辑在 `lib/photo-strip.ts`，由 PostEnhance 初始化），滚动条隐藏，触摸滑动和键盘照样能翻。
文章页头部的阅读偏好（非衬线/衬线、A-/标准/A+）存在 localStorage，由 Base.astro 的内联脚本在首次绘制前写到 `<html data-read-font data-read-size>`，
prose.css 按这两个属性换字体字号；控件在 `components/post/ReadingPrefs.astro`（选中块是 CSS transform 滑过去的）。衬线正文用 Noto Serif SC 的 webfont（正文 500、导语 600、加粗和标题 800，
按 unicode-range 分片，只在开衬线时按需下载用到的分片）。
文章页版式参考 claude.dev 的博客：hero 里从上到下是方形题材图标（`components/ui/CategoryIcon.astro`，六种 16x16 像素图标，底色取 `--cat-<题材>`）、标题、标签 + 原文语言/阅读偏好开关、导语、事实栏（作者 / 分类 / 发布 / 阅读），
一条全宽分隔线收住 hero，目录侧边栏（`components/post/Toc.astro`）只在分隔线下方出现并粘住。目录按 h2 分组、h3 收进可折叠容器，当前阅读位置的组展开、其余收起，无 JS 时全部展开；卡片视觉保持原来的编号 1 / 1.1 与当前高亮。
精选收录和论文解读的作者是原文作者（frontmatter 可选 `author`，页面显示为「原文作者」），站内文章回落到 `AUTHOR.name`。
文章页版式按分类分两套（`pages/posts/[slug].astro` 里按 `category` 切换）：默认的文档版式和随笔的「手记」，其余分类（含文学创作）都走默认版式。随笔版式在 `components/post/EssayLayout.astro`：正文压在一张带撕边的纸上，左上角贴分类书签，左栏是系列或同分类的篇目流，右栏是目录和字号；衬线、首行缩进、首字下沉、不两端对齐，图片可以用 `:::photo` 浮动、加宽、横排。1100px 以下两栏收起，篇目流和字号开关折进正文上方。正文排版在 `styles/essay.css`，挂 `.prose-essay` 修饰类。

### 设计令牌

`styles/global.css`：全部颜色是 OKLCH 语义令牌（`--bg/--surface/--fg/--accent…`），亮暗各一套，组件只用 `bg-surface`、`text-fg-muted` 这类名字。
混色一律 `color-mix(in oklab, …)`，不要用 `in oklch`（和近乎无彩色混时会按色相插值，红色混出来偏蓝）。
圆角：卡片 18px、控件 10px、按钮/胶囊全圆角。z-index 只用文件头列出的几档。
主题三态（系统/亮/暗）在 `lib/theme.ts`；首屏主题由 Base.astro 的内联脚本在绘制前设定。
切主题的圆形揭示靠 `<html class="theme-vt">` 期间冻结过渡、去掉 view-transition-name 和毛玻璃（global.css），新增带 transition:name 的元素不需要额外处理。

- 组件里的自定义类名不能和 Tailwind 工具类重名（`outline`、`ring`、`container`、`shadow`…），否则会平白多出线框和阴影。
- 原生滚动条全部隐藏：页面级由 `layout/PageScrollbar.astro` 画，滚动容器用 global.css 的 `::-webkit-scrollbar`。
  组件里不要写 `scrollbar-width: thin`，Chromium 见到它就会忽略全局的滚动条样式，变回原生外观。
- 页脚：首页是幕布式的 `layout/CurtainFooter.astro`（`<Base footer="curtain">`，sticky 在 `.page-sheet` 后面），其他页面是普通的 `Footer.astro`。

### 数据结构与算法内联 SVG 规范

适用于数据结构（`subcategory: 'data-structures'`）与算法解题（`category: algorithms`）系列正文里的静态原理图，标准范例见 `site/src/content/posts/linked-stacks-and-queues.md` 与 `site/src/content/posts/post-20261215.md`，完整绘制模板与自检清单见项目 skill `.agents/skills/dsa-svg-standard/SKILL.md`：

- **裸标签透明画布**：裸 `<svg>` 直接写入 Markdown 正文，不套 `<figure>` / `<figcaption>` / 滚动容器卡片壳，不画覆盖画布的外层背景 `<rect>`、外边框或点阵 `<pattern>` 底纹，也不要给 `<svg>` 写 `background` 样式，画布完全透明落在页面纸面上。
- **尺寸与属性**：推荐 `viewBox="0 0 860 H"`（可按需微调宽度 640 到 880），统一携带 `width="100%"`、`role="img"`、`aria-label="..."`、`style="max-width:860px;height:auto;margin:1.4rem auto;display:block"`（`max-width` 与 `viewBox` 宽度一致）。
- **标题与无卡分栏**：顶部居中标题（`font-size="14"`，`style="fill:currentColor"`）配一条贯穿全宽的 `1px` 细分隔线 `var(--line)`（通常 `y="46"`）。多步骤或多方案对比优先采用水平行布局，行间只用 `1px` `var(--line)` 细横线（双栏对照必要时用单条细竖线）分隔，不套大面积子卡片底框。
- **纯 OKLCH 语义令牌**：严禁硬编码十六进制色值或 `rgb()`/`rgba()`。一律在 `style` 中使用 `global.css` 令牌（`currentColor`、`var(--fg-muted)`、`var(--line)`、`var(--line-strong)`、`var(--surface)`、`var(--surface-2)`、`var(--accent)`、`var(--accent-soft)`、`var(--accent-fg)`、`var(--success)`、`var(--warning)`、`var(--danger)`），淡色混色一律 `color-mix(in oklab, ...)`，确保亮暗双主题自动适配。
- **统一视觉语法**：普通节点用圆圈 `fill:var(--accent-soft);stroke:var(--accent)`，强调/当前节点用实心 `fill:var(--accent)`（成功命中可用 `var(--success)`）配 `fill:var(--accent-fg)` 文字，哨兵/中性节点用 `fill:var(--surface-2);stroke:var(--line-strong)`，空槽/已删/跳过节点用虚线空心圆（`stroke-dasharray="4 3"`）。指针或状态标签用小圆角矩形芯片（`rx="7"`，`fill:var(--surface)`）配虚线箭头指向目标；数据结构的 `next`/`prev`/树边用实线箭头。代码与变量名统一 `ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace`。每个 SVG 的 `<defs>` `<marker>` id 必须带全篇唯一前缀（如 `ps1-acc`、`st-cur`）防止同页碰撞。
- **标点与可读性**：SVG 内的 `<text>` 与 `aria-label` 同样遵守文章正文标点规范，不用分号、顿号、直角引号和破折号，引号统一用中文双引号“”。XML 特殊字符（`<`、`>`、`&`）正常转义，确保文字不裁切、不与节点或箭头重叠。

### 天色（时间 + 天气）

`lib/sky/ambient.ts` 把沈阳此刻的时段（按日出日落分破晓/白天/黄昏/夜晚）和天气（Open-Meteo，浏览器直连）写到 `<html data-phase data-weather>`，并广播 `ambient:change`。
驱动：hero 天空底色（global.css 的 `--sky-*`，注册为 @property 可过渡）、粒子形态（`lib/sky/field.ts`：风/星/雨/雪 + 云层）、插画昼夜版本、时钟卡、终端。
亮暗主题只决定这些元素的深浅，和天色是两个独立维度。`?sky=dusk&weather=rain` 可预览任意组合，`?sky=auto` 恢复。

### 首页舞台（横版多功能区）

`components/home/stage/HomeStage.svelte`：插画 / 天空 / 音乐（过载）三种模式；过载里有 MV 时可进入第二层视频过载。规则参照 mygo_chat：
播放器是全局单例（`lib/player/store.svelte.ts`，持有唯一的 `<audio>`，跨页面不断）；在别处开始播放回到首页即为过载；
从停到播的瞬间自动进入过载，手动切走则尊重选择；过载里的 × 是硬退出（停止播放）。舞台处于过载并可见时右下角浮动播放器让位（`dockSuppressed`）。

### 播放器与曲库

两个来源统一成 `lib/player/types.ts` 的 `MediaTrack`：
- 本地曲库：构建期扫描 `site/public/media/songs/`（约定同 mygo_chat 的 `lyrics_songs`，见该目录 README），生成 `/data/local-songs.json`。大文件放 R2，用 `MEDIA_DIR` + `PUBLIC_MEDIA_BASE`。
- 网易云：构建期快照 `/data/playlist.json`，运行时经 worker 刷新；歌词和 MV 地址（带时效签名）经 worker 现取。
  音频由访客浏览器直接请求网易云外链（版权按请求方 IP 判断，经 worker 代理会变成海外 IP）。

### 快照 + 刷新

GitHub 与网易云数据在构建期抓一份快照渲染进页面（`lib/snapshots.ts`），运行时再由 worker 刷新（`lib/github-live.svelte.ts`、播放器 store）。
worker 挂了页面上仍是上次构建的数据，不会是一片骨架屏。构建不能因第三方接口失败而失败。
GitHub 的几块（资料、状态、日历、仓库、动态）各自失败：没拉到的用上一次的值补上，补不上的记进 `missing`，
前端合并时这几块保留自己手里的旧值；一块都没拉到就抛错，交给缓存兜底，不缓存空壳。

### 模型榜单

`/activity/models/` 展示五档个人评测和待评模型，入口在关于页和页脚。

- 主观数据只有一个文件：`src/data/leaderboard.json`（`updatedAt` + `models`）。条目只存人的判断：`id` 用 OpenRouter 的 model id，同时当价格匹配键和深链锚点；此外是名称、厂商、档位、档内顺序、标签、分项评分、blurb、点评、使用场景、上下榜状态。点评是纯文本，空行分段。
- `src/data/model-watchlist.json` 只存待评版本的 OpenRouter ID。已经评过的版本自动排除，包括已下榜的模型。更新清单不改变个人评测日期。
- 站点与编辑器共用 `src/lib/openrouter.mjs` 抓取目录，按完整 ID 读取报价、上下文、收录日期和 Artificial Analysis 智能指数。第三方指数与个人分项评分分开。构建期 `src/lib/models.ts` 缓存目录到 `node_modules/.cache/puresky`，开发模式复用 6 小时，构建总是重抓。失败时沿用旧快照，没有快照也能显示原有评测。
- 五档 id（`hang` / `elite` / `mid` / `npc` / `trash`）和档位名在 `lib/leaderboard.ts` 的 `TIERS` 里，只增不改；模型标签走 `config.ts` 的 TAGS（`model` 组），写词表外的标签校验直接失败。
- 页面主体是单个 Svelte 岛屿 `components/leaderboard/LeaderboardView.svelte`。切换分项只改变卡片显示的数值，保留档内顺序。详情抽屉支持 `anchorOf(model.id)` 深链，`#watchlist` 定位待评清单。编辑器预览复用同一个 `TierBoard.svelte`。
- 编辑器第四个模式「榜单」读写同一个 json：左边候选池（OpenRouter 最近 30 天新增且不在榜的模型）加五档拖拽列表，右边实时预览，保存走 `POST /__editor/api/leaderboard`，写文件前用和 `parseLeaderboard` 对齐的规则校验。候选池的数据源和构建期一致，但请求发生在编辑器接口里。
- 新增模型图标放 `public/models/icons/`，条目里 `icon` 写 `/models/icons/xxx.svg`；没填就按厂商色加首字母占位。

### Worker

改动时务必保持的设计约定：

- **CORS 只放行 `ALLOWED_ORIGINS` 白名单，不能用 `*`** — 接口带 credentials。
- **会话存在 KV，cookie 只放不透明 id**（`__Host-puresky_session`，`SameSite=Lax`：API 和前端是同一 site 的不同子域，跨子域 XHR 照常带 cookie）。服务端可随时吊销。
- **非 GET 的 `/api/*` 请求校验 Origin**（`lib/origins.ts` 同一份名单），作为 CSRF 的第二道防线；CORS 只管响应可读性，拦不住请求发出。
- **OAuth 绑定浏览器**：state 存 KV，同时写一份 httpOnly cookie（最多留最近 3 个，多标签页不互相覆盖），回调两处都要对上；`/start` 会写 KV，只接受顶层导航。
- **审核 fail-closed**（`lib/moderation.ts`）：规则拦不住的再问 Workers AI；模型不可用或输出无法解析一律送审。
- **被拒的评论返回 200 + pending**，不暴露「你是垃圾」。
- **admin 全部返回 404 而非 403**，OWNER 校验集中在中间件。站长按 GitHub 数值 id 判（`wrangler.toml` 的 `OWNER_GITHUB_ID`，会话里的 `github:<id>`，见 `lib/owner.ts`），不按登录名：登录名可以改，注销后还能被别人注册，按它判权等于把后台挂在一个能被抢注的字符串上。
- **浏览数/点赞去重不追踪用户**：按天加盐的 IP+UA 哈希，不设 cookie 不做指纹。
- **评论软删**（`deleted_at`）；楼中楼只有一层，回复回复时挂到根评论。
- **代理不做开放代理**：GitHub 只代理配置的账号，网易云歌单只代理白名单；第三方响应缓存在 KV（`lib/cache.ts`），只在缓存未命中时过 `PROXY_LIMITER`，过了新鲜期先返回旧值、在后台刷新，上游失败时继续用旧值（MV 除外）。
- **`/media/*` 支持 Range**，本地曲库放 R2 时音视频才能拖进度。

### 本地文章编辑器

`site/editor/api.mjs`（Node 中间件）+ `site/src/editor/`（Svelte + CodeMirror 6）。改动时保持：
- 接口只认回环地址 + localhost 的 Host + 本机 Origin + 自定义头 `x-puresky-editor`，缺一不可（它能写文件、能跑 git）。
- slug 只允许 `[a-z0-9-]`，所有路径解析后必须落在 posts 目录里。
- 预览用 astro.config.mjs 里同一份 remark/rehype/shiki 配置，别另起一套。
- 写作区工具栏有一个常驻的「注解段」按钮（`CodeEditor.svelte` 的 `annotation()`）：一键插入 `:::annotation` 容器并选中内容区，选中几行时把它们包进去。论文对照文章的批注卡就用这个入口写，不用记容器语法。
- 写作区工具栏还有一组「图片容器」按钮（`Toolbar.svelte`）：左浮 / 右浮 / 加宽 / 横排 / 普通，一键把选中的图片行包进 `:::photo`，没选区时插骨架；光标已经在某个 `:::photo` 容器里时改成改写那个容器的参数而不是嵌套，旁边的宽度档位可调 25% 到 60%。编辑器预览里 `row` 的左右切换按钮同样可用（`Writer.svelte` 接 `lib/photo-strip.ts` 的 `setupPhotoStrip`）。
- 左边窄栏四个模式：文章 / 整理 / 提交 / 榜单。榜单模式（`src/editor/Leaderboard.svelte`）读写 `src/data/leaderboard.json`，接口在 `/__editor/api/leaderboard*`，保存前用和 `parseLeaderboard` 对齐的规则校验。它和候选池都要走同一套本机校验。
- 提交范围只有 posts 目录、`src/config.ts` 和 `src/data/leaderboard.json`（`git commit -- <勾选的文件>`），不带走工作区别的改动。
- `api.mjs` 在 dev server 启动时加载一次，改了它要重启 dev server 才生效。
- Vite 的 `server.fs.allow` 只放开站点根目录和 `shared/`（`shared/` 在站点根之外，`@shared` 的运行时 import 需要它）。不要写回 `['..']`，也不要用 `astro dev --host` 暴露到局域网：dev server 没有鉴权，编辑器那四层校验管不到 Vite 自己的 `/@fs/` 文件服务，放松 allow 等于把整个仓库（含 `.git`、`worker/.dev.vars`）读给同网段所有人。
- 页面只有 `/__editor/`（带斜杠）能打开，手输 `/__editor` 会 404（`trailingSlash: 'always'`，注入的路由不做跳转），站内入口都带斜杠。
  编辑器打不开先怀疑是不是 build 撞了 dev server（见上面依赖缓存那段），确认接口活着可以
  `curl -H 'x-puresky-editor: 1' -H 'Origin: http://localhost:4321' localhost:4321/__editor/api/ping`。

### 部署

正式站点：https://pureskyblog.dpdns.org （备用 https://pureskyblog.1601992191.workers.dev ）。
它是一个只有静态资源的 Cloudflare Worker `pureskyblog`（Pages 已并入 Workers），配置在 `site/wrangler.jsonc`，
自定义域名写在配置的 routes 里，wrangler 部署时自动建 DNS 记录和证书。从本机 `npm run deploy` 上传 dist。
wrangler 在没有配置文件的 Astro 目录里会「自动配置」（往 package.json 装 @astrojs/cloudflare），
所以 `scripts/deploy.mjs` 总是显式传 `--config` 并从临时目录调用它，别直接在 site/ 里跑裸的 wrangler 命令。
首页和关于页的插画放在 `site/src/assets/local/home.*`、`about.*`（已 gitignore，仓库是公开的，图不进仓库）：
本机构建会带上它们，没有这两张图的构建（CI、别人 clone）自动回退到仓库里的插画。所以要上线插画必须从本机部署。
同一份 site 也能部署到 GitHub Pages（`/puresky-blog/` 子路径），`astro.config.mjs` 从环境变量推导 base。
站内链接和 fetch 路径一律经 `src/lib/format.ts` 的 `withBase`，不手写绝对路径。
Cloudflare Pages 单文件上限 25MB：无损音频和视频不要放进 `public/`，放 R2。
