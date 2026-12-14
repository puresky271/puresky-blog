---
name: dsa-svg-standard
description: 为 puresky-blog 的数据结构（subcategory: data-structures）和算法解题（category: algorithms）文章绘制、重构或审查内联 SVG 原理图时使用。规定裸透明画布、无卡片细线分栏、OKLCH 语义令牌、统一节点与游标视觉语法、全篇唯一 marker ID 以及标点自检流程。
---

# 数据结构与算法内联 SVG 规范

本规范约束 `site/src/content/posts/` 下所有数据结构（`subcategory: 'data-structures'`）与算法解题（`category: algorithms`）文章里的静态内联 `<svg>` 原理图，保证全站图解在视觉语言、亮暗双主题适配与移动端缩放上高度统一。

**权威范例（动笔前先对照这两篇）：**

- 线性结构与指针拓扑：`site/src/content/posts/linked-stacks-and-queues.md`（总览多行图 + 单行操作对照图）
- 树形结构、双栏正反例与内存调用栈：`site/src/content/posts/post-20261215.md`（4 张裸内联 SVG）

## 1. 裸标签与透明画布

- **裸 `<svg>` 直接进正文**：前后各留一个空行，不套 `<figure>`、`<figure data-fig=...>`、`<figcaption>` 或 `<div style="overflow-x:auto;">` 卡片壳。
- **彻底透明，落在页面纸面上**：严禁画铺满画布的外层背景 `<rect>`、外边框 `<rect>`、点阵或网格 `<pattern>` 底纹，也严禁给 `<svg>` 写 `background` 样式。
- **拒绝大卡片套娃**：不用大面积圆角矩形包住整块步骤或子面板。仅在表达真实数据结构边界时（例如队列管道、水平单口栈、共享内存块、极简状态盒）才用细线或小容器框。

## 2. 根标签与骨架模板

推荐画布宽度 `860`（横向较窄或较密时可在 `640` 到 `880` 间微调），高度 `H` 贴合内容并在底部留 `16` 到 `24px` 留白，`style` 里的 `max-width` 与 `viewBox` 宽度一致：

```html
<svg viewBox="0 0 860 360" width="100%" role="img" aria-label="简洁准确描述图解内容与核心结论" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="pfx1-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="pfx1-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="pfx1-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="pfx1-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
<marker id="pfx1-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">顶部居中标题，概括本图要看清的核心机制</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 第一行：左侧文字说明 + 右侧图示 -->
<text x="16" y="80" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">① 步骤或方案标题</text>
<text x="16" y="102" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">keyStatement();</text>
<text x="16" y="124" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">一到两行简短补充说明</text>
<!-- 行间细分隔线 -->
<line x1="0" y1="200" x2="860" y2="200" style="stroke:var(--line);stroke-width:1"/>
<!-- 第二行 -->
</svg>
```

布局原则：

- **标题区**：居中标题 `y="28"`，`font-size="14"`（总览大图可用 `14.5`），`style="fill:currentColor"`；下方一条贯穿全宽的 `1px` `var(--line)` 细横线（`y="46"`）。
- **多块分隔**：多步骤、多状态、多方案对比优先采用**自上而下的水平行布局**，行间只画一条贯穿全宽的 `1px` `var(--line)` 细横线。做左右两栏正反例对照时，可在标题线下方用**单条 `1px` `var(--line)` 细竖线**分隔（参考 `post-20261215.md` 第一张图）。
- **信息分工**：水平行左侧（`x="16"`）放编号标题、关键代码行和短注，右侧放核心结构图与状态芯片，避免左右文字互相挤占。

## 3. OKLCH 语义色彩令牌

严禁在 `<svg>` 内出现任何十六进制色值（`#...`）、`rgb()`、`rgba()` 或硬编码命名色。所有颜色一律通过 `style="..."` 引用 `site/src/styles/global.css` 的语义令牌，自动适配亮暗双主题：

| 令牌 | 语义用途 |
| --- | --- |
| `currentColor` | 标题、节点内常规文字、代码主文字、普通结构边（配 `opacity:0.55` 或 `0.45`，弱化旧边配 `0.35`） |
| `var(--fg-muted)` | 辅助说明文字、哨兵符号、`null` 文字、跳过/已删节点文字 |
| `var(--line)` | 标题下全宽分隔线、行间分隔线、双栏竖线、层级虚线 |
| `var(--line-strong)` | 哨兵描边、空槽/跳过节点虚线描边、栈壁/队列管道线、中性小框描边 |
| `var(--surface)` | 指针/状态芯片底色、空槽圆圈底色、普通栈帧底色 |
| `var(--surface-2)` | 哨兵节点底色、`null` 胶囊底色、紧凑状态盒或共享容器底色 |
| `var(--accent)` | 核心强调色：当前/重点节点实心底、普通节点描边、关键改写边、主游标芯片 |
| `var(--accent-soft)` | 普通数据节点填充底、激活栈帧淡底 |
| `var(--accent-fg)` | 实心 `var(--accent)` / `var(--success)` / `var(--danger)` 节点或胶囊上的反色文字 |
| `var(--success)` | 命中目标、新入队/新入栈路径、正向/成功分支、第二游标 |
| `var(--warning)` | 哨兵游标、临时指针（如 `victim`/`dummy`）、未命中提醒 |
| `var(--danger)` | 错误反例、脏数据污染、越界警告 |

浅色态混合底色一律使用 **`color-mix(in oklab, ...)`**（严禁 `in oklch`，与无彩色混色会发生色相偏移）：

```css
fill:color-mix(in oklab, var(--success) 15%, var(--surface));
fill:color-mix(in oklab, var(--danger) 14%, var(--surface));
```

## 4. 统一视觉语法

| 图形元素 | 标准写法 |
| --- | --- |
| 普通数据节点 | `<circle r="20"|"22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>`（树较密时 `r="14"` 到 `18"`），文字 `fill:currentColor`、`font-weight="600"` |
| 强调/当前/命中节点 | 实心 `<circle style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>`（命中态可用 `var(--success)`），文字 `fill:var(--accent-fg)` |
| 哨兵/中性/未激活节点 | `<circle style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/>`，文字 `fill:var(--fg-muted)` 或 `currentColor` |
| 空槽/已删/跳过节点 | `<circle style="fill:none;stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/>`（或 `fill:var(--surface)`），文字 `fill:var(--fg-muted)` |
| `null` 终结符 | `<rect width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/>`，等宽字 `fill:var(--fg-muted)` |
| 指针/状态标签芯片 | `<rect height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/>` 配 `stroke-dasharray="4 3"` 虚线箭头指向目标 |
| 结构内部边（`next`/`prev`/树边） | **实线箭头**，常规 `stroke:currentColor;opacity:0.55` `stroke-width="1.6"`，当前改写或高亮路径加粗到 `2.2` 到 `2.4` |
| 游标指向/回溯/映射箭头 | **虚线箭头**，`stroke-dasharray="4 3"`，`stroke-width="1.6"` 到 `2.2` |
| 代码与变量字体 | 统一 `font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace"`；中文正文说明继承页面字体，不另设 `font-family` |

## 5. Marker ID 唯一性

同一篇文章里的多张内联 SVG 共用浏览器 DOM 的全局 ID 空间。每张图 `<defs>` 里的 `<marker id="...">` 必须带**全篇唯一前缀**（例如第 1 张图用 `ms1-cur` / `ms1-acc` / `ms1-suc`，第 2 张图用 `ms2-cur` / `ms2-acc`），且只定义该图实际用到的箭头颜色，避免死定义和跨图 ID 冲突。

## 6. 文案标点与提交前自检

- **正文与 SVG 文案标点一致**：`<text>` 和 `aria-label` 里**不用分号 `；`，不用顿号 `、`，不用直角引号 `「」「」`，也不用破折号 `——`**；引号统一用中文双引号 `“”`，并列项用中文逗号或空格分隔。
- **XML 转义**：代码片段里的 `<`、`>`、`&` 写成 `&lt;`、`&gt;`、`&amp;`。
- **排版可读性**：确保移动端缩放到 ~390px 宽时仍能看清（常规说明字号不低于 `11.5`，标签不低于 `11`），检查所有坐标保证文字不越出 `viewBox`、不被圆圈或箭头穿过。

编辑完文章后，可用下面的 PowerShell 命令快速自检（把 `$f` 替换为目标 `.md` 路径）：

```powershell
$f = 'site/src/content/posts/your-post.md'
$txt = Get-Content $f -Raw -Encoding UTF8
# 1. 检查所有 <svg> 块内是否含硬编码颜色、pattern 底纹、background 样式
[regex]::Matches($txt, '(?s)<svg\b.*?</svg>') | ForEach-Object {
  $s = $_.Value
  if ($s -match '(?<!url\()#[0-9a-fA-F]{3,8}\b|rgba?\(') { "HARDCODED_COLOR found" }
  if ($s -match '<pattern\b|background\s*:') { "PATTERN_OR_BG found" }
}
# 2. 检查同文件 marker / defs id 是否重复
$ids = [regex]::Matches($txt, '<marker\b[^>]*\bid="([^"]+)"') | ForEach-Object { $_.Groups[1].Value }
$ids | Group-Object | Where-Object { $_.Count -gt 1 } | ForEach-Object { "DUP_ID: $($_.Name)" }
# 3. 检查非代码块正文与 SVG 中是否出现禁用标点
$noCode = [regex]::Replace($txt, '(?s)```.*?```', '')
if ($noCode -match '[；、「」]|——') { "FORBIDDEN_PUNCT found" } else { "PUNCT_OK" }
```
