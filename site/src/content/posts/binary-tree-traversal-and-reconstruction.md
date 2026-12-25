---
title: '要怎么最轮椅地搞定二叉树遍历与重构'
description: '死背“根左右，左根右”很容易在考场上绕晕。其实看图写序列和拿序列画树本质上是一对互逆的物理动作：前者把二维的树向下拍扁或绕圈打卡，后者把中序当横坐标，靠另一条序列把节点逐个向上提溜。配全套 SVG 图解与双语代码，一次打穿四种遍历与三种组合重构。'
pubDate: 2026-12-24
category: technology
subcategory: 'data-structures'
tags: ['树', '二叉树', '递归', '学习', '方法论']
leetcodeSlugs: ['construct-binary-tree-from-preorder-and-inorder-traversal', 'construct-binary-tree-from-inorder-and-postorder-traversal']
---

> 这一篇不绕弯子，直接给结论。
>
> 学二叉树遍历和重构，最容易把自己绕进死胡同的做法，就是捧着递归定义硬背“先左再根再右”，然后一边在草稿纸上数左子树有几个节点，一边算数组下标。其实“看图写序列”和“拿序列画树”根本不是两套无关的套路，它们是一对互逆的物理动作：
>
> * **看图写序列** = 把一棵立体的树**向下拍扁**成一条线，或者让一只蚂蚁贴着外轮廓**绕圈打卡**。
> * **拿序列画树** = 把中序序列摊平当成**横坐标**，再拿着另一条序列把珠子一颗一颗**向上提溜**，补回它们的**纵坐标**。
>
> 看图约定：图里**实心高亮圆圈**表示当前正在提起或重点关注的节点，**浅蓝圆圈**是普通节点，**竖直虚线**表示向下拍扁的重力投影线或向上提溜的区间切刀。涉及三序打卡时，统一用**蓝代表先序，绿代表中序，橙代表后序**。

先把整篇文章最核心的画面钉死在下面这张对照图里。左边是把树拍成一条线，右边是把同一条线重新提回一棵树：

<svg viewBox="0 0 860 326" width="100%" role="img" aria-label="二叉树遍历与重构互逆动作总览：左侧把五节点树沿竖直虚线向下拍扁得到中序序列 B C A E D，右侧以同一条中序横轴为基准，按另一条序列依次向上提溜节点还原整棵树" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt1-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="bt1-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">看图写序列与拿序列画树，本质是一对互逆的二维坐标操作</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<line x1="430" y1="58" x2="430" y2="314" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧：向下拍扁 -->
<text x="215" y="74" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent)">① 看图写序列：向下拍扁</text>
<!-- 左树边 -->
<line x1="215" y1="110" x2="95" y2="156" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="215" y1="110" x2="335" y2="156" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="95" y1="156" x2="155" y2="202" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="335" y1="156" x2="275" y2="202" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<!-- 向下重力投影线 -->
<line x1="95" y1="174" x2="95" y2="246" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#bt1-acc)"/>
<line x1="155" y1="220" x2="155" y2="246" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#bt1-acc)"/>
<line x1="215" y1="128" x2="215" y2="246" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#bt1-acc)"/>
<line x1="275" y1="220" x2="275" y2="246" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#bt1-acc)"/>
<line x1="335" y1="174" x2="335" y2="246" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#bt1-acc)"/>
<!-- 左树节点 -->
<circle cx="215" cy="110" r="16" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="215" y="115" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-fg)">A</text>
<circle cx="95" cy="156" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="95" y="161" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="335" cy="156" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="335" y="161" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="155" cy="202" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="155" y="207" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="275" cy="202" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="275" y="207" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">E</text>
<!-- 地面水平线与中序落点 -->
<line x1="60" y1="252" x2="370" y2="252" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="80" y="258" width="30" height="24" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="95" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">B</text>
<rect x="140" y="258" width="30" height="24" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="155" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">C</text>
<rect x="200" y="258" width="30" height="24" rx="6" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.4"/>
<text x="215" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">A</text>
<rect x="260" y="258" width="30" height="24" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="275" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">E</text>
<rect x="320" y="258" width="30" height="24" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="335" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">D</text>
<text x="215" y="306" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">丢掉纵坐标 y，只保留横坐标 x 就是中序</text>
<!-- 右侧：向上提溜 -->
<text x="645" y="74" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--success)">② 拿序列画树：向上提溜</text>
<!-- 地面中序横轴 -->
<line x1="490" y1="252" x2="800" y2="252" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="510" y="258" width="30" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="525" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">B</text>
<rect x="570" y="258" width="30" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="585" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">C</text>
<rect x="630" y="258" width="30" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="645" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">A</text>
<rect x="690" y="258" width="30" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="705" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">E</text>
<rect x="750" y="258" width="30" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="765" y="274" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<!-- 向上提溜虚线箭头 -->
<line x1="525" y1="250" x2="525" y2="176" style="stroke:var(--success);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt1-suc)"/>
<line x1="585" y1="250" x2="585" y2="222" style="stroke:var(--success);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt1-suc)"/>
<line x1="645" y1="250" x2="645" y2="130" style="stroke:var(--success);stroke-width:2" stroke-dasharray="4 3" marker-end="url(#bt1-suc)"/>
<line x1="705" y1="250" x2="705" y2="222" style="stroke:var(--success);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt1-suc)"/>
<line x1="765" y1="250" x2="765" y2="176" style="stroke:var(--success);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt1-suc)"/>
<!-- 右树边与节点 -->
<line x1="645" y1="110" x2="525" y2="156" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="645" y1="110" x2="765" y2="156" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="525" y1="156" x2="585" y2="202" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<line x1="765" y1="156" x2="705" y2="202" style="stroke:currentColor;opacity:0.55" stroke-width="1.6"/>
<circle cx="645" cy="110" r="16" style="fill:var(--success);stroke:var(--success);stroke-width:2"/>
<text x="645" y="115" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-fg)">A</text>
<circle cx="525" cy="156" r="16" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="525" y="161" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="765" cy="156" r="16" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="765" y="161" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="585" cy="202" r="16" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="585" y="207" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="705" cy="202" r="16" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="705" y="207" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">E</text>
<text x="645" y="306" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">中序钉死横坐标 x，另一序列按辈分补回纵坐标 y</text>
</svg>

下面我们把这套“向下拍扁”和“向上提溜”彻底拆开，先练看图写序列，再练拿序列画树，最后直接把草稿纸动作翻译成二十来行代码。

## 第一部分：看图写序列，两个画面感秒杀法

考场上给你一棵画好的二叉树，让你写先序，中序，后序和层序。大脑去模拟递归调用栈是最容易漏节点的，换两个带物理画面感的办法，眼睛一扫就能出答案。

### ① 中序专属绝招：“重力拍扁法”

把整棵二叉树想象成挂在墙上的一串珠子，现在突然打开重力开关，让所有珠子垂直往下掉，拍扁到同一条水平地面上。掉完以后，从左往右把珠子念一遍，就是**中序序列（左根右）**。

为什么这么准？因为中序遍历的规矩就是“左子树全部排在根节点左边，右子树全部排在根节点右边”，并且每一棵子树内部都递归遵守同一条规矩。把二维平面直接往横轴做正交投影，每个节点的横向先后顺序，天然就是中序遍历的先后顺序。

拿一棵 9 个节点的经典例题树直接拍扁试试（整篇文章都会复用这棵树做对照）：

<svg viewBox="0 0 860 396" width="100%" role="img" aria-label="九节点二叉树重力拍扁图：A 为根，左支 B 挂右子 C，右支 D 挂左子 E 与右子 F，F 挂左子 G 与右子 I，G 挂右子 H。九个节点沿各自竖直虚线垂直落到水平地面上，从左往右读出中序序列 B C A E D G H F I" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt2-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">重力拍扁法：打开重力开关，九颗珠子垂直落地就是中序序列</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧说明 -->
<text x="16" y="84" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">① 左子偏左，右子偏右</text>
<text x="16" y="106" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">每棵左子树严格待在父节点左侧</text>
<text x="16" y="126" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">每棵右子树严格待在父节点右侧</text>
<text x="16" y="170" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--accent)">② 垂直落到同一水平线</text>
<text x="16" y="192" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">所有节点只消去高度，不换左右</text>
<text x="16" y="212" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">九条竖线互不相交，一一对应</text>
<text x="16" y="256" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">③ 从左到右直读答案</text>
<text x="16" y="280" text-anchor="start" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">B C A E D G H F I</text>
<text x="16" y="304" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">不用在脑子里开任何递归栈</text>
<!-- 树边（列坐标 270, 336, 402, 468, 534, 600, 666, 732, 798） -->
<line x1="402" y1="84" x2="270" y2="134" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="402" y1="84" x2="534" y2="134" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="270" y1="134" x2="336" y2="184" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="534" y1="134" x2="468" y2="184" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="534" y1="134" x2="732" y2="184" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="732" y1="184" x2="600" y2="234" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="732" y1="184" x2="798" y2="234" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="600" y1="234" x2="666" y2="284" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<!-- 九条垂直坠落虚线 -->
<line x1="270" y1="152" x2="270" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="336" y1="202" x2="336" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="402" y1="102" x2="402" y2="330" style="stroke:var(--accent);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="468" y1="202" x2="468" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="534" y1="152" x2="534" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="600" y1="252" x2="600" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="666" y1="302" x2="666" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="732" y1="202" x2="732" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<line x1="798" y1="252" x2="798" y2="330" style="stroke:var(--accent);opacity:0.75;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt2-acc)"/>
<!-- 九个节点 -->
<circle cx="402" cy="84" r="16" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="402" y="89" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-fg)">A</text>
<circle cx="270" cy="134" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="270" y="139" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="534" cy="134" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="534" y="139" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="336" cy="184" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="336" y="189" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="468" cy="184" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="468" y="189" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">E</text>
<circle cx="732" cy="184" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="732" y="189" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">F</text>
<circle cx="600" cy="234" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="600" y="239" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">G</text>
<circle cx="798" cy="234" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="798" y="239" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">I</text>
<circle cx="666" cy="284" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="666" y="289" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">H</text>
<!-- 地面水平线与落地序列 -->
<line x1="238" y1="336" x2="830" y2="336" style="stroke:var(--line-strong);stroke-width:1.6"/>
<rect x="254" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="270" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">B</text>
<rect x="320" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="336" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">C</text>
<rect x="386" y="344" width="32" height="26" rx="6" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.4"/>
<text x="402" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">A</text>
<rect x="452" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="468" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">E</text>
<rect x="518" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="534" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">D</text>
<rect x="584" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="600" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">G</text>
<rect x="650" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="666" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">H</text>
<rect x="716" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="732" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">F</text>
<rect x="782" y="344" width="32" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="798" y="362" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">I</text>
</svg>

拍扁后从左到右直读：`B C A E D G H F I`，一秒出答案。

> [!TIP]
> **注意一个小前提**：重力拍扁要求这棵树画得足够舒展，也就是任何一棵左子树都没有为了省纸而向右歪过祖先的竖直线。如果试卷上遇到画得很挤的歪树，比如左子树的右孙子被硬画到了根节点的正下方，心里先把那截分枝往左拨回祖先竖线以内，或者用下面的“蚂蚁绕圈法”复核一遍，就不会看花眼。

### ② 先中后序通杀：“蚂蚁绕圈法”

重力拍扁专治中序，那先序和后序怎么办？轮到第二招出场：**蚂蚁绕圈法**。

想象一只蚂蚁从根节点的左上角出发，像贴着树影子的外轮廓走钢丝一样，逆时针把整棵树完整绕一圈。给每个圆圈周围贴上 3 个打卡点，分别是**正左侧，正下方，正右侧**。蚂蚁这一趟走下来，刚好把每个节点都路过整整 3 次：

- **第 1 次路过（贴着节点左侧，蓝点）**：记录下来就是**先序（根左右）**。手感上像“一条路往左下扎到底，撞墙就回退拐右边”。
- **第 2 次路过（钻过节点正下方，绿点）**：记录下来就是**中序（左根右）**。这其实就是蚂蚁在树底下沿着横轴把节点挨个摸了一遍，和重力拍扁完全等价。
- **第 3 次路过（贴着节点右侧，橙点）**：记录下来就是**后序（左右根）**。也可以换个更好记的画面叫**“剪葡萄法”**：想剪掉某颗节点，必须先把挂在它底下的左串和右串全剪光，最后才轮到剪它自己。

至于**层序遍历**，甚至不需要蚂蚁跑腿，直接拿菜刀**“切千层蛋糕”**就行：按深度水平切开，从最顶层一路切到最底层，每一层从左往右念出来，这就是队列驱动的 BFS（广度优先搜索，一种按层向外扩散的遍历方式）。

<svg viewBox="0 0 860 526" width="100%" role="img" aria-label="蚂蚁绕圈法三色打卡图与层序切千层蛋糕图：上半部分左侧放大展示单个节点的左蓝先序，下绿中序，右橙后序三个打卡点，右侧展示蚂蚁沿六节点树逆时针绕行的虚线轨迹，下半部分展示九节点树按五层水平切分得到的层序序列 A B D C E F G I H" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt3-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">一只蚂蚁绕树逆时针走一圈，把先中后序全收齐（下方附层序切蛋糕）</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 第一行左侧：单节点三色打卡放大图 -->
<text x="16" y="78" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">① 单节点的 3 个打卡点</text>
<text x="16" y="98" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">逆时针绕行，每个节点恰好路过 3 次</text>
<!-- 放大节点 X -->
<path d="M 88 126 Q 76 156 90 182 Q 124 206 158 182 Q 172 156 160 126" fill="none" style="stroke:currentColor;opacity:0.45" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#bt3-cur)"/>
<circle cx="124" cy="156" r="24" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="124" y="162" text-anchor="middle" font-size="16" font-weight="600" style="fill:currentColor">X</text>
<!-- 蓝绿橙三点 -->
<circle cx="88" cy="156" r="5" style="fill:var(--accent)"/>
<circle cx="124" cy="192" r="5" style="fill:var(--success)"/>
<circle cx="160" cy="156" r="5" style="fill:var(--warning)"/>
<text x="74" y="160" text-anchor="end" font-size="11.5" font-weight="600" style="fill:var(--accent)">第 1 次</text>
<text x="124" y="212" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--success)">第 2 次</text>
<text x="174" y="160" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--warning)">第 3 次</text>
<!-- 图例 -->
<circle cx="24" cy="240" r="4.5" style="fill:var(--accent)"/>
<text x="36" y="244" text-anchor="start" font-size="11.5" style="fill:currentColor">左侧：先序（根左右）</text>
<circle cx="24" cy="264" r="4.5" style="fill:var(--success)"/>
<text x="36" y="268" text-anchor="start" font-size="11.5" style="fill:currentColor">正下：中序（左根右）</text>
<circle cx="24" cy="288" r="4.5" style="fill:var(--warning)"/>
<text x="36" y="292" text-anchor="start" font-size="11.5" style="fill:currentColor">右侧：后序（左右根）</text>
<!-- 第一行右侧：6 节点树蚂蚁绕圈轨迹 -->
<text x="366" y="78" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--accent)">起点（根左上角出发）</text>
<!-- 蚂蚁外轮廓逆时针虚线轨迹 -->
<path d="M 488 86 L 372 142 Q 354 162 374 182 L 424 238 Q 452 268 480 238 L 434 176 L 520 132 L 604 176 L 558 238 Q 586 268 614 238 L 650 198 L 686 238 Q 714 268 742 238 L 688 152 Q 674 134 654 128 L 554 86" fill="none" style="stroke:currentColor;opacity:0.42" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#bt3-cur)"/>
<!-- 6 节点树边 -->
<line x1="520" y1="98" x2="394" y2="162" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="520" y1="98" x2="650" y2="162" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="394" y1="162" x2="452" y2="232" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="650" y1="162" x2="586" y2="232" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="650" y1="162" x2="714" y2="232" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<!-- 6 个节点及各自蓝绿橙打卡点 -->
<!-- A(520, 98) -->
<circle cx="520" cy="98" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="520" y="103" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">A</text>
<circle cx="497" cy="98" r="3.8" style="fill:var(--accent)"/>
<circle cx="520" cy="121" r="3.8" style="fill:var(--success)"/>
<circle cx="543" cy="98" r="3.8" style="fill:var(--warning)"/>
<!-- B(394, 162) -->
<circle cx="394" cy="162" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="394" y="167" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="371" cy="162" r="3.8" style="fill:var(--accent)"/>
<circle cx="394" cy="185" r="3.8" style="fill:var(--success)"/>
<circle cx="417" cy="162" r="3.8" style="fill:var(--warning)"/>
<!-- D(650, 162) -->
<circle cx="650" cy="162" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="650" y="167" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="627" cy="162" r="3.8" style="fill:var(--accent)"/>
<circle cx="650" cy="185" r="3.8" style="fill:var(--success)"/>
<circle cx="673" cy="162" r="3.8" style="fill:var(--warning)"/>
<!-- C(452, 232) -->
<circle cx="452" cy="232" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="452" y="237" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="429" cy="232" r="3.8" style="fill:var(--accent)"/>
<circle cx="452" cy="255" r="3.8" style="fill:var(--success)"/>
<circle cx="475" cy="232" r="3.8" style="fill:var(--warning)"/>
<!-- E(586, 232) -->
<circle cx="586" cy="232" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="586" y="237" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">E</text>
<circle cx="563" cy="232" r="3.8" style="fill:var(--accent)"/>
<circle cx="586" cy="255" r="3.8" style="fill:var(--success)"/>
<circle cx="609" cy="232" r="3.8" style="fill:var(--warning)"/>
<!-- F(714, 232) -->
<circle cx="714" cy="232" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="714" y="237" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:currentColor">F</text>
<circle cx="691" cy="232" r="3.8" style="fill:var(--accent)"/>
<circle cx="714" cy="255" r="3.8" style="fill:var(--success)"/>
<circle cx="737" cy="232" r="3.8" style="fill:var(--warning)"/>
<!-- 三序读数条 -->
<text x="556" y="294" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">先序 A B C D E F</text>
<text x="380" y="314" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">中序 B C A E D F</text>
<text x="710" y="314" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">后序 C B E F D A</text>
<!-- 分隔线 -->
<line x1="0" y1="330" x2="860" y2="330" style="stroke:var(--line);stroke-width:1"/>
<!-- 第二行：层序切千层蛋糕 -->
<text x="16" y="366" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">② 层序：切千层蛋糕</text>
<text x="16" y="390" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">按深度水平切 5 刀</text>
<text x="16" y="410" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">每层从左往右读完再进下一层</text>
<text x="16" y="442" text-anchor="start" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">A B D C E F G I H</text>
<text x="16" y="468" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">代码里就是标准队列 BFS 出队顺序</text>
<!-- 五层水平切片线 -->
<line x1="274" y1="358" x2="834" y2="358" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="4 3"/>
<line x1="274" y1="392" x2="834" y2="392" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="4 3"/>
<line x1="274" y1="426" x2="834" y2="426" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="4 3"/>
<line x1="274" y1="460" x2="834" y2="460" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="4 3"/>
<line x1="274" y1="494" x2="834" y2="494" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="4 3"/>
<text x="266" y="362" text-anchor="end" font-size="11" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L1</text>
<text x="266" y="396" text-anchor="end" font-size="11" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L2</text>
<text x="266" y="430" text-anchor="end" font-size="11" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L3</text>
<text x="266" y="464" text-anchor="end" font-size="11" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L4</text>
<text x="266" y="498" text-anchor="end" font-size="11" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L5</text>
<!-- 9 节点树边 -->
<line x1="424" y1="358" x2="300" y2="392" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="424" y1="358" x2="548" y2="392" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="300" y1="392" x2="362" y2="426" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="548" y1="392" x2="486" y2="426" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="548" y1="392" x2="734" y2="426" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="734" y1="426" x2="610" y2="460" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="734" y1="426" x2="796" y2="460" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<line x1="610" y1="460" x2="672" y2="494" style="stroke:currentColor;opacity:0.45" stroke-width="1.5"/>
<!-- 9 节点 -->
<circle cx="424" cy="358" r="12.5" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.8"/>
<text x="424" y="362.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--accent-fg)">A</text>
<circle cx="300" cy="392" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="300" y="396.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="548" cy="392" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="548" y="396.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="362" cy="426" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="362" y="430.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="486" cy="426" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="486" y="430.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">E</text>
<circle cx="734" cy="426" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="734" y="430.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">F</text>
<circle cx="610" cy="460" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="610" y="464.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">G</text>
<circle cx="796" cy="460" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="796" y="464.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">I</text>
<circle cx="672" cy="494" r="12.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="672" y="498.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:currentColor">H</text>
</svg>

拿同一棵 9 节点例题树把四种遍历的结果收进一张速查表，后面拿序列反推画树时可以直接对照验算：

| 遍历方式 | 传统口诀 | 物理画面与打卡时机 | 9 节点例题序列 |
| :--- | :--- | :--- | :--- |
| 先序 | 根左右 | 蚂蚁第 1 次路过（贴着节点左侧） | `A B C D E F G H I` |
| 中序 | 左根右 | 重力垂直拍扁落地，或蚂蚁第 2 次路过（节点正下方） | `B C A E D G H F I` |
| 后序 | 左右根 | 蚂蚁第 3 次路过（贴着节点右侧），或左右葡萄剪光再剪自己 | `C B E H G I F D A` |
| 层序 | 逐层从左到右 | 切千层蛋糕，从上往下逐层横扫 | `A B D C E F G I H` |

## 第二部分：拿序列画树，一招通杀的“提珠子法”

考场上真正让人抓狂的，往往不是看图写序列，而是反过来给你两条序列让你把树画回去。课本上的标准教法是“找到根，数一数左子树有几个节点，再拿着这个个数去切先序或后序数组”。步骤一多，只要数歪一个下标，整棵子树就会跟着全盘错位。

其实根本不用数节点个数。只要把前面的物理直觉倒着放一遍，所有组合都会塌缩成同一句话：**中序序列决定了每个节点的横坐标（左右位置），另一条序列决定了谁先被往上提（纵坐标高低辈分）。**

### 为什么重构二叉树一定离不开中序

很多同学背过“先序加后序不能唯一确定一棵二叉树”，但一被问为什么就只能干背结论。放进坐标系里看，理由直白得像小学几何：想在二维平面上把一棵树画出来，每个节点必须同时知道横坐标 $x$ 和纵坐标 $y$。先序，后序和层序提供的都是上下辈分信息，谁都没告诉你子节点长在左边还是右边。

最极端的反例只需要两个节点 `A` 和 `B`：

<svg viewBox="0 0 860 288" width="100%" role="img" aria-label="没有中序无法唯一重构二叉树的双栏反例图：左侧 B 是 A 的左孩子，右侧 B 是 A 的右孩子，两棵树形态不同但先序都是 A B，后序都是 B A，层序都是 A B，只有中序分别是 B A 与 A B" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt4-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">没有中序为什么画不唯一：两棵不同的树，先序后序层序全撞车</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<line x1="430" y1="58" x2="430" y2="236" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧：树 1 -->
<text x="215" y="76" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">树 1：B 挂在 A 左边</text>
<line x1="158" y1="126" x2="115" y2="175" style="stroke:currentColor;opacity:0.55" stroke-width="1.8" marker-end="url(#bt4-cur)"/>
<circle cx="172" cy="112" r="20" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="172" y="117" text-anchor="middle" font-size="14" font-weight="600" style="fill:currentColor">A</text>
<circle cx="100" cy="192" r="20" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="100" y="197" text-anchor="middle" font-size="14" font-weight="600" style="fill:currentColor">B</text>
<!-- 左侧序列标签 -->
<text x="242" y="116" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">先序：A B</text>
<text x="242" y="140" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">后序：B A</text>
<text x="242" y="164" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">层序：A B</text>
<rect x="236" y="178" width="114" height="28" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="293" y="197" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">中序：B A</text>
<!-- 右侧：树 2 -->
<text x="645" y="76" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">树 2：B 挂在 A 右边</text>
<line x1="538" y1="126" x2="581" y2="175" style="stroke:currentColor;opacity:0.55" stroke-width="1.8" marker-end="url(#bt4-cur)"/>
<circle cx="524" cy="112" r="20" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="524" y="117" text-anchor="middle" font-size="14" font-weight="600" style="fill:currentColor">A</text>
<circle cx="596" cy="192" r="20" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/>
<text x="596" y="197" text-anchor="middle" font-size="14" font-weight="600" style="fill:currentColor">B</text>
<!-- 右侧序列标签 -->
<text x="672" y="116" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">先序：A B</text>
<text x="672" y="140" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">后序：B A</text>
<text x="672" y="164" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">层序：A B</text>
<rect x="666" y="178" width="114" height="28" rx="7" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:1.5"/>
<text x="723" y="197" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">中序：A B</text>
<!-- 底部总结 -->
<line x1="0" y1="246" x2="860" y2="246" style="stroke:var(--line);stroke-width:1"/>
<text x="430" y="272" text-anchor="middle" font-size="12" style="fill:var(--fg-muted)">三序撞车只说明 A 在 B 上面，唯有中序决定 B 落在 A 左侧（B A）还是右侧（A B）</text>
</svg>

顺带补一条考题默认前提：**所有节点的值必须互不相同。** 一旦树里出现两个一模一样的字母，拿着先序里的字母去中序里找落点时就会撞出两个候选位置，那一刀也就不知道该往哪儿落。

### 三种组合的统一操作口诀

把中序序列拉开间距水平写在草稿纸上，接着拿起另一条序列，按固定方向逐个念字母。每念到一个字母，就去中序横轴上找到它，把它垂直往上提起来当所在区间的根，同时在原地竖着划一刀，把当前小区间劈成“左半块”和“右半块”。

只要某个小区间里只剩下 1 个孤零零的字母，它就已经是叶子了，直接挂在刚才那一刀的对应侧，轮到它出场时直接跳过就行。三种经典组合的唯一差别，只在于“念另一条序列的方向”：

| 已知组合 | 念字母（提珠子）的方向 | 背后的直觉 |
| :--- | :--- | :--- |
| 先序 + 中序 | 先序**从左往右**念 | 先序是“根左右”，辈分最大的老大永远排在最前面 |
| 后序 + 中序 | 后序**从右往左倒着**念 | 后序倒过来是“根右左”，老大永远压在最后面 |
| 层序 + 中序 | 层序**从左往右**念 | 层序自顶向下按层排兵，辈分高的一定先出场 |

## 第三部分：实战演练，同一棵树把三种组合全提一遍

纸上谈兵不如直接上手。不管题目给的是哪一种组合，第一步动作完全一致：在草稿纸上把中序 `B C A E D G H F I` 拉开间距水平摊平。下面分别用先序，后序，层序去提这串珠子，看看它们怎么殊途同归提回同一棵 9 节点树。

### ① 先序 + 中序：从左往右念

这一组拿先序 `ABCDEFGHI` 配中序 `BCAEDGHFI`。拿着先序从左往右念，每念到一个字母，只看它掉进了哪个还没切完的小区间里，把它垂直提起来就行：

1. 念到 `A`：提起来当整棵树的总根，原地落刀把中序劈成 `[B C]` 和 `[E D G H F I]` 两块。
2. 念到 `B`：它落在 `A` 左边的 `[B C]` 里，提起来当 `A` 的左孩子，把左块劈成 `空` 和 `[C]`。此时 `C` 已经孤立，直接挂到 `B` 右边，下一拍念到 `C` 直接跳过。
3. 念到 `D`：它落在 `A` 右边的 `[E D G H F I]` 里，提起来当 `A` 的右孩子，劈成 `[E]` 和 `[G H F I]`。`E` 孤立直接挂 `D` 左边，下一拍念到 `E` 跳过。
4. 念到 `F`：它落在 `D` 右边的 `[G H F I]` 里，提起来当 `D` 的右孩子，劈成 `[G H]` 和 `[I]`，`I` 孤立直接挂 `F` 右边。
5. 念到 `G`：它落在 `F` 左边的 `[G H]` 里，提起来当 `F` 的左孩子，把 `H` 甩到自己右边。后面念到已经孤立归位的 `H` 和 `I` 直接跳过，整棵树完工，全程一次下标都没数过。

<svg viewBox="0 0 860 562" width="100%" role="img" aria-label="先序 ABCDEFGHI 加中序 BCAEDGHFI 分步提珠子图解：第一行先提 A 劈出左右区间，第二行再提 B 与 D 同时确定孤立叶子 C 与 E，第三行提 F 与 G 收尾还原完整九节点树" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt5-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">先序 ABCDEFGHI + 中序 BCAEDGHFI：从左往右念，落哪格提哪格</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 第一行：提 A -->
<text x="16" y="80" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--accent)">① 念到 A：定总根</text>
<text x="16" y="102" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">[B C] | A | [E D G H F I]</text>
<text x="16" y="124" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">原地落第一刀，分出左右两块</text>
<!-- 第一行图示（9 列：296, 360, 424, 488, 552, 616, 680, 744, 808） -->
<line x1="424" y1="164" x2="424" y2="106" style="stroke:var(--accent);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#bt5-acc)"/>
<circle cx="424" cy="86" r="15" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="424" y="91" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-fg)">A</text>
<rect x="276" y="134" width="104" height="30" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4" stroke-dasharray="4 3"/>
<text x="296" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">B</text>
<text x="360" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">C</text>
<rect x="468" y="134" width="360" height="30" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4" stroke-dasharray="4 3"/>
<text x="488" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">E</text>
<text x="552" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">D</text>
<text x="616" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">G</text>
<text x="680" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">H</text>
<text x="744" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">F</text>
<text x="808" y="154" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">I</text>
<line x1="0" y1="184" x2="860" y2="184" style="stroke:var(--line);stroke-width:1"/>
<!-- 第二行：提 B 与 D -->
<text x="16" y="218" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--accent)">② 念到 B，D（跳过 C，E）</text>
<text x="16" y="240" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">B 提起后 C 孤立，直接挂 B 右</text>
<text x="16" y="260" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">D 提起后 E 孤立，直接挂 D 左</text>
<text x="16" y="280" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">未切完的区间只剩 [G H F I]</text>
<!-- 第二行树与切刀 -->
<line x1="424" y1="234" x2="424" y2="338" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<line x1="552" y1="274" x2="552" y2="338" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<line x1="424" y1="218" x2="296" y2="258" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="424" y1="218" x2="552" y2="258" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="296" y1="258" x2="360" y2="300" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="552" y1="258" x2="488" y2="300" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<circle cx="424" cy="218" r="14" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="424" y="222.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">A</text>
<circle cx="296" cy="258" r="14" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.8"/>
<text x="296" y="262.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--accent-fg)">B</text>
<circle cx="552" cy="258" r="14" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.8"/>
<text x="552" y="262.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--accent-fg)">D</text>
<circle cx="360" cy="300" r="14" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.8"/>
<text x="360" y="304.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="488" cy="300" r="14" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.8"/>
<text x="488" y="304.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">E</text>
<rect x="594" y="308" width="234" height="30" rx="7" style="fill:var(--surface-2);stroke:var(--accent);stroke-width:1.4" stroke-dasharray="4 3"/>
<text x="616" y="328" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">G</text>
<text x="680" y="328" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">H</text>
<text x="744" y="328" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">F</text>
<text x="808" y="328" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">I</text>
<line x1="0" y1="354" x2="860" y2="354" style="stroke:var(--line);stroke-width:1"/>
<!-- 第三行：提 F 与 G 收尾 -->
<text x="16" y="390" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--success)">③ 念到 F，G：全树收尾</text>
<text x="16" y="412" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">F 劈出 [G H] 与孤立的 I</text>
<text x="16" y="432" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">G 提起后 H 自动挂在 G 右边</text>
<text x="16" y="456" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">九个节点归位，全程零下标换算</text>
<!-- 完整 9 节点树 -->
<line x1="424" y1="384" x2="296" y2="420" style="stroke:currentColor;opacity:0.5" stroke-width="1.7"/>
<line x1="424" y1="384" x2="552" y2="420" style="stroke:currentColor;opacity:0.5" stroke-width="1.7"/>
<line x1="296" y1="420" x2="360" y2="456" style="stroke:currentColor;opacity:0.5" stroke-width="1.7"/>
<line x1="552" y1="420" x2="488" y2="456" style="stroke:currentColor;opacity:0.5" stroke-width="1.7"/>
<line x1="552" y1="420" x2="744" y2="456" style="stroke:var(--success)" stroke-width="2.2"/>
<line x1="744" y1="456" x2="616" y2="492" style="stroke:var(--success)" stroke-width="2.2"/>
<line x1="744" y1="456" x2="808" y2="492" style="stroke:var(--success)" stroke-width="2.2"/>
<line x1="616" y1="492" x2="680" y2="528" style="stroke:var(--success)" stroke-width="2.2"/>
<circle cx="424" cy="384" r="13.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="424" y="388.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">A</text>
<circle cx="296" cy="420" r="13.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="296" y="424.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">B</text>
<circle cx="552" cy="420" r="13.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="552" y="424.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">D</text>
<circle cx="360" cy="456" r="13.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="360" y="460.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">C</text>
<circle cx="488" cy="456" r="13.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="488" y="460.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">E</text>
<circle cx="744" cy="456" r="13.5" style="fill:var(--success);stroke:var(--success);stroke-width:1.8"/>
<text x="744" y="460.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--accent-fg)">F</text>
<circle cx="616" cy="492" r="13.5" style="fill:var(--success);stroke:var(--success);stroke-width:1.8"/>
<text x="616" y="496.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--accent-fg)">G</text>
<circle cx="808" cy="492" r="13.5" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:1.8"/>
<text x="808" y="496.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">I</text>
<circle cx="680" cy="528" r="13.5" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:1.8"/>
<text x="680" y="532.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:currentColor">H</text>
</svg>

### ② 后序 + 中序：从右往左倒着念

这一组拿后序 `CBEHGIFDA` 配中序 `BCAEDGHFI`。把后序从右往左倒过来念，得到的顺序是 `A → D → F → I → G → H → E → B → C`。因为后序原本是“左右根”，倒着读就变成了“根右左”，和先序的“根左右”刚好是左右镜像。

所以操作手感完全一样，只是先沿着右半边一路提完，再回来收左半边：

- 倒数第 1 个 `A` 提起来当总根，劈出 `[B C]` 和 `[E D G H F I]`。
- 倒数第 2 个 `D` 落在右边区间，当 `A` 的右孩子，劈出 `[E]` 和 `[G H F I]`。
- 倒数第 3 个 `F` 落在 `[G H F I]`，当 `D` 的右孩子，劈出 `[G H]` 和 `[I]`。
- 接着 `I` 挂 `F` 右边，`G` 落在 `[G H]` 当 `F` 左孩子并把 `H` 甩到右边，`E` 挂 `D` 左边，最后 `B` 落在 `[B C]` 当 `A` 左孩子并把 `C` 甩到右边。

下面这张图直接把每个节点被提起来的先后次序 `①` 到 `⑨` 标在旁边，一眼就能看出“先提右链，再收左支”的节奏：

<svg viewBox="0 0 860 398" width="100%" role="img" aria-label="后序 CBEHGIFDA 倒序读取配合中序 BCAEDGHFI 提珠子过程图：顶部展示从右往左倒读的后序序列，下方九节点树旁标注 1 到 9 的提起次序，蓝色为主干右链 A D F，绿色为右支细部 I G H E，橙色为最后收尾的左支 B C" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt6-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">后序 CBEHGIFDA 倒着念 + 中序 BCAEDGHFI：先提右半边，再收左半边</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 顶部倒序读取带 -->
<text x="16" y="82" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--warning)">后序从右往左念</text>
<line x1="818" y1="62" x2="288" y2="62" style="stroke:var(--warning);stroke-width:1.8" marker-end="url(#bt6-wrn)"/>
<rect x="282" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.4"/>
<text x="298" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">C</text>
<rect x="346" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.4"/>
<text x="362" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">B</text>
<rect x="410" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--success);stroke-width:1.4"/>
<text x="426" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">E</text>
<rect x="474" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--success);stroke-width:1.4"/>
<text x="490" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">H</text>
<rect x="538" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--success);stroke-width:1.4"/>
<text x="554" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">G</text>
<rect x="602" y="72" width="32" height="24" rx="6" style="fill:var(--surface);stroke:var(--success);stroke-width:1.4"/>
<text x="618" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">I</text>
<rect x="666" y="72" width="32" height="24" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="682" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">F</text>
<rect x="730" y="72" width="32" height="24" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="746" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">D</text>
<rect x="794" y="72" width="32" height="24" rx="6" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.5"/>
<text x="810" y="88" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">A</text>
<line x1="0" y1="108" x2="860" y2="108" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧步骤说明 -->
<text x="16" y="144" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--accent)">① 到 ③：沿右链抬起</text>
<text x="16" y="166" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">A 定总根，再依次提 D 与 F</text>
<text x="16" y="206" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--success)">④ 到 ⑦：收完右子树</text>
<text x="16" y="228" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">先填 I，G，H，再回填 E</text>
<text x="16" y="268" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--warning)">⑧ 到 ⑨：最后收左支</text>
<text x="16" y="290" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">B 提起后把 C 挂到自己右边</text>
<text x="16" y="336" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">节点旁数字即倒序出场的次序</text>
<!-- 右侧完整树（列坐标 296..808） -->
<line x1="424" y1="142" x2="296" y2="188" style="stroke:var(--warning)" stroke-width="1.8"/>
<line x1="424" y1="142" x2="552" y2="188" style="stroke:var(--accent)" stroke-width="2.2"/>
<line x1="296" y1="188" x2="360" y2="234" style="stroke:var(--warning)" stroke-width="1.8"/>
<line x1="552" y1="188" x2="488" y2="234" style="stroke:var(--success)" stroke-width="1.8"/>
<line x1="552" y1="188" x2="744" y2="234" style="stroke:var(--accent)" stroke-width="2.2"/>
<line x1="744" y1="234" x2="616" y2="280" style="stroke:var(--success)" stroke-width="1.8"/>
<line x1="744" y1="234" x2="808" y2="280" style="stroke:var(--success)" stroke-width="1.8"/>
<line x1="616" y1="280" x2="680" y2="326" style="stroke:var(--success)" stroke-width="1.8"/>
<!-- 节点与序号 -->
<circle cx="424" cy="142" r="15" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="424" y="147" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-fg)">A</text>
<text x="447" y="136" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--accent)">①</text>
<circle cx="552" cy="188" r="15" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="552" y="193" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-fg)">D</text>
<text x="575" y="182" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--accent)">②</text>
<circle cx="744" cy="234" r="15" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="744" y="239" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-fg)">F</text>
<text x="767" y="228" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--accent)">③</text>
<circle cx="808" cy="280" r="15" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="808" y="285" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">I</text>
<text x="831" y="274" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--success)">④</text>
<circle cx="616" cy="280" r="15" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="616" y="285" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">G</text>
<text x="592" y="274" text-anchor="end" font-size="11.5" font-weight="600" style="fill:var(--success)">⑤</text>
<circle cx="680" cy="326" r="15" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="680" y="331" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">H</text>
<text x="703" y="320" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--success)">⑥</text>
<circle cx="488" cy="234" r="15" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="488" y="239" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">E</text>
<text x="464" y="228" text-anchor="end" font-size="11.5" font-weight="600" style="fill:var(--success)">⑦</text>
<circle cx="296" cy="188" r="15" style="fill:var(--surface);stroke:var(--warning);stroke-width:2"/>
<text x="296" y="193" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">B</text>
<text x="272" y="182" text-anchor="end" font-size="11.5" font-weight="600" style="fill:var(--warning)">⑧</text>
<circle cx="360" cy="234" r="15" style="fill:var(--surface);stroke:var(--warning);stroke-width:2"/>
<text x="360" y="239" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">C</text>
<text x="383" y="228" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--warning)">⑨</text>
<!-- 底部中序横轴对照 -->
<line x1="274" y1="358" x2="830" y2="358" style="stroke:var(--line-strong);stroke-width:1.2"/>
<text x="296" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">B</text>
<text x="360" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">C</text>
<text x="424" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">A</text>
<text x="488" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">E</text>
<text x="552" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<text x="616" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">G</text>
<text x="680" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<text x="744" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">F</text>
<text x="808" y="378" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">I</text>
</svg>

### ③ 层序 + 中序：从左往右按层念

这一组拿层序 `ABDCEFGIH` 配中序 `BCAEDGHFI`。很多同学一见到“层序 + 中序”就发怵，觉得层序里左右子树的节点都混在一起了，没法像先序那样一把切开。其实用提珠子法来看，层序反而是最好画的那一个。

你**根本不需要去切分层序数组**。只要沿着层序从左往右念 `A → B → D → C → E → F → G → I → H`，每念到一个字母，低头看一眼它落在中序横轴上哪个还没切完的小格子里，直接往上提就绝不会错：

- `A` 先落第一刀，劈开左区 `[B C]` 和右区 `[E D G H F I]`。
- `B` 落进左区，自然挂 `A` 左边。`D` 落进右区，自然挂 `A` 右边。
- 接下来 `C` 落进 `B` 右边的格子，`E` 落进 `D` 左边，`F` 落进 `D` 右边。
- 最后 `G` 和 `I` 分别落进 `F` 的左右两侧，`H` 落进 `G` 右边，五层齐整出图。

<svg viewBox="0 0 860 404" width="100%" role="img" aria-label="层序 ABDCEFGIH 配合中序 BCAEDGHFI 按层提珠子图：左侧按 L1 到 L5 列出每层出场节点，右侧九个节点沿各自中序竖直切线分别升至对应层级，最终还原同一棵九节点树" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="bt7-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">层序 ABDCEFGIH + 中序 BCAEDGHFI：不用切分层序，按层落格直接提</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧层级念珠序列 -->
<text x="16" y="78" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">从左往右念层序</text>
<text x="16" y="114" text-anchor="start" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">L1: A</text>
<text x="16" y="156" text-anchor="start" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">L2: B D</text>
<text x="16" y="198" text-anchor="start" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">L3: C E F</text>
<text x="16" y="240" text-anchor="start" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">L4: G I</text>
<text x="16" y="282" text-anchor="start" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">L5: H</text>
<text x="16" y="330" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">父节点一定先于子节点出现</text>
<text x="16" y="350" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">看它落进哪格就挂哪边</text>
<!-- 右侧五条水平层线 -->
<line x1="256" y1="110" x2="834" y2="110" style="stroke:var(--line);stroke-width:1" stroke-dasharray="3 3"/>
<line x1="256" y1="152" x2="834" y2="152" style="stroke:var(--line);stroke-width:1" stroke-dasharray="3 3"/>
<line x1="256" y1="194" x2="834" y2="194" style="stroke:var(--line);stroke-width:1" stroke-dasharray="3 3"/>
<line x1="256" y1="236" x2="834" y2="236" style="stroke:var(--line);stroke-width:1" stroke-dasharray="3 3"/>
<line x1="256" y1="278" x2="834" y2="278" style="stroke:var(--line);stroke-width:1" stroke-dasharray="3 3"/>
<!-- 竖直区间切刀参考线 -->
<line x1="296" y1="328" x2="296" y2="170" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<line x1="424" y1="328" x2="424" y2="128" style="stroke:var(--accent);opacity:0.65;stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#bt7-acc)"/>
<line x1="552" y1="328" x2="552" y2="170" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<line x1="616" y1="328" x2="616" y2="254" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<line x1="744" y1="328" x2="744" y2="212" style="stroke:var(--line);stroke-width:1.2" stroke-dasharray="3 3"/>
<!-- 树边 -->
<line x1="424" y1="110" x2="296" y2="152" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="424" y1="110" x2="552" y2="152" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="296" y1="152" x2="360" y2="194" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="552" y1="152" x2="488" y2="194" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="552" y1="152" x2="744" y2="194" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="744" y1="194" x2="616" y2="236" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="744" y1="194" x2="808" y2="236" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<line x1="616" y1="236" x2="680" y2="278" style="stroke:currentColor;opacity:0.55" stroke-width="1.8"/>
<!-- 按层着色的九节点 -->
<circle cx="424" cy="110" r="14.5" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/>
<text x="424" y="115" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-fg)">A</text>
<circle cx="296" cy="152" r="14.5" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="296" y="157" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">B</text>
<circle cx="552" cy="152" r="14.5" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/>
<text x="552" y="157" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">D</text>
<circle cx="360" cy="194" r="14.5" style="fill:var(--surface);stroke:var(--warning);stroke-width:2"/>
<text x="360" y="199" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">C</text>
<circle cx="488" cy="194" r="14.5" style="fill:var(--surface);stroke:var(--warning);stroke-width:2"/>
<text x="488" y="199" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">E</text>
<circle cx="744" cy="194" r="14.5" style="fill:var(--surface);stroke:var(--warning);stroke-width:2"/>
<text x="744" y="199" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">F</text>
<circle cx="616" cy="236" r="14.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="616" y="241" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">G</text>
<circle cx="808" cy="236" r="14.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="808" y="241" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">I</text>
<circle cx="680" cy="278" r="14.5" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="680" y="283" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">H</text>
<!-- 底部中序横轴 -->
<line x1="274" y1="330" x2="830" y2="330" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="282" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="296" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">B</text>
<rect x="346" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="360" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">C</text>
<rect x="410" y="338" width="28" height="24" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.3"/>
<text x="424" y="354" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">A</text>
<rect x="474" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="488" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">E</text>
<rect x="538" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="552" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">D</text>
<rect x="602" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="616" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">G</text>
<rect x="666" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="680" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">H</text>
<rect x="730" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="744" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">F</text>
<rect x="794" y="338" width="28" height="24" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="808" y="354" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">I</text>
<text x="552" y="388" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">中序横轴钉死左右区间，层序保证每个父节点都在子节点之前落刀</text>
</svg>

## 第四部分：把“提珠子”直接翻译成代码

这套在草稿纸上不用数节点个数的手艺，写进代码里同样干脆，而且能帮你避开最容易写错的 `leftSize` 下标算术。

先看最底层的结构洞察：**如果我们给每个节点标上它在中序数组里的下标 `pos[val]`，那整棵二叉树关于 `pos[val]` 这把尺子，天然就是一棵 BST（二叉搜索树，左子树所有键严格小于根，右子树所有键严格大于根）。** 只要父节点比子节点先出场，无论是先序，倒序的后序，还是层序，往这棵“按中序下标排序的 BST”里挨个插入，落进去的位置就一定是它唯一的归宿。

具体写代码时，把“先序 + 中序”和“后序 + 中序”写成单游标递归，平均时间复杂度能稳压在 $O(N)$，空间复杂度 $O(N)$（哈希表加递归栈）：

:::tabs

```cpp
// 先序 + 中序（力扣 105）：单游标 preIdx 从左往右念，不用算 leftSize
class Solution {
    unordered_map<int, int> pos;
    int preIdx = 0;

    TreeNode* build(vector<int>& pre, int inL, int inR) {
        if (inL > inR) return nullptr;
        int val = pre[preIdx++];           // 念到下一个字母，提起来当根
        int mid = pos[val];                // 查它的中序横坐标，原地落刀
        TreeNode* root = new TreeNode(val);
        root->left = build(pre, inL, mid - 1);   // 先收左半块
        root->right = build(pre, mid + 1, inR);  // 再收右半块
        return root;
    }
public:
    TreeNode* buildTree(vector<int>& preorder, vector<int>& inorder) {
        pos.clear();
        preIdx = 0;
        for (int i = 0; i < (int)inorder.size(); ++i) pos[inorder[i]] = i;
        return build(preorder, 0, (int)inorder.size() - 1);
    }
};
```

```java
// 先序 + 中序（力扣 105）：单游标 preIdx 从左往右念，不用算 leftSize
class Solution {
    private final Map<Integer, Integer> pos = new HashMap<>();
    private int preIdx = 0;

    public TreeNode buildTree(int[] preorder, int[] inorder) {
        pos.clear();
        preIdx = 0;
        for (int i = 0; i < inorder.length; i++) pos.put(inorder[i], i);
        return build(preorder, 0, inorder.length - 1);
    }

    private TreeNode build(int[] pre, int inL, int inR) {
        if (inL > inR) return null;
        int val = pre[preIdx++];           // 念到下一个字母，提起来当根
        int mid = pos.get(val);            // 查它的中序横坐标，原地落刀
        TreeNode root = new TreeNode(val);
        root.left = build(pre, inL, mid - 1);    // 先收左半块
        root.right = build(pre, mid + 1, inR);   // 再收右半块
        return root;
    }
}
```

:::

换成“后序 + 中序”（力扣 106）呢？照着上面的表，只需要改三处：游标 `postIdx` 从 `n - 1` 往 `0` 倒着念（`post[postIdx--]`），然后因为倒序后序是“根右左”，**必须先递归建 `root->right`，再建 `root->left`**。这两行顺序一反，游标就会把原本属于右子树的节点喂给左子树，直接串台：

:::tabs

```cpp
// 后序 + 中序（力扣 106）：游标从右往左倒念，先建右子树再建左子树
TreeNode* build(vector<int>& post, int inL, int inR) {
    if (inL > inR) return nullptr;
    int val = post[postIdx--];             // 倒着念下一个字母
    int mid = pos[val];                    // 查中序横坐标，原地落刀
    TreeNode* root = new TreeNode(val);
    root->right = build(post, mid + 1, inR); // 关键：先收右半块
    root->left = build(post, inL, mid - 1);  // 再收左半块
    return root;
}
```

```java
// 后序 + 中序（力扣 106）：游标从右往左倒念，先建右子树再建左子树
private TreeNode build(int[] post, int inL, int inR) {
    if (inL > inR) return null;
    int val = post[postIdx--];             // 倒着念下一个字母
    int mid = pos.get(val);                // 查中序横坐标，原地落刀
    TreeNode root = new TreeNode(val);
    root.right = build(post, mid + 1, inR);  // 关键：先收右半块
    root.left = build(post, inL, mid - 1);   // 再收左半块
    return root;
}
```

:::

至于“层序 + 中序”，如果只是想写最省脑子的代码，把层序数组按 `pos[val]` 作为键逐个插入一棵空 BST 就结束了：平衡树上耗时 $O(N \log N)$，退化成单链时最坏 $O(N^2)$。这恰好就是我们在草稿纸上“看它落进了哪个未切完的格子里就挂哪边”的直译版本。

## 关联练习与站内延伸

- [105. 从前序与中序遍历序列构造二叉树](https://leetcode.cn/problems/construct-binary-tree-from-preorder-and-inorder-traversal/)：直接套用第四部分的单游标 `preIdx++` 模板。
- [106. 从中序与后序遍历序列构造二叉树](https://leetcode.cn/problems/construct-binary-tree-from-inorder-and-postorder-traversal/)：把游标改成 `postIdx--`，并牢记“先建右子树，再建左子树”。
- 站内完整代码与双区间切分拆解，可以对照读[《二叉树（其三）：二叉树的遍历和还原二叉树》](/posts/post-20261026/)和[《力扣解题笔记：根据已知序列构建二叉树（前中序和中后序）》](/posts/post-20261123/)。

下次在卷子或者面试白板上再碰到二叉树遍历和重构，别再默念绕口令了。看图就拍扁绕圈，画树就铺平中序往上提，一把搞定。
