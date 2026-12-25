---
title: '树形结构高频计算全拆解：从点边守恒到红黑树与 B 树'
description: '按 408 数据结构知识体系拆解树形结构的七大高频计算母题，涵盖一般树，二叉树，森林，哈夫曼树以及 AVL，红黑树与 B 树。每一节兼顾核心结论，原理推导，配图与典型例题，文末附公式总表。'
pubDate: 2026-12-01
category: technology
subcategory: 'data-structures'
tags: ['树', '二叉树', '红黑树', 'B 树', '学习']
---

无论准备计算机专业基础综合（408）还是系统复习高校数据结构课程，树形结构都是定量计算与概念辨析最集中的章节。从一般树与二叉树，森林转换，哈夫曼树，一直延伸到查找章的平衡二叉树，红黑树与多路查找树，表面上看零散公式多达二三十条，孤立背诵极容易把 $2^h - 1$，$2^{h-1}$ 或取整方向记混。

但如果回到结构约束本身，整套树形计算其实由七类底层规律支撑。本文不再重复指针代码与旋转分裂步骤（具体实现可分别查阅站内既有的树与平衡树系列文章，文中已附直达链接），而是专注于**定量计算公式的归类，推导，图解与易错概念辨析**。

每个模块统一按相同节奏展开：先在**核心结论**卡片中列出可直接引用的公式与性质，再通过**原理推导与图解**说明公式来源，随后结合**典型例题**演示分析切入点与常见陷阱。文末附有一张全篇公式总表，便于集中查阅。

> [!NOTE]
> **约定树高与层数口径，避免整体偏移 1。**
> 408 与国内主流数据结构教材（严蔚敏版等）统一规定：**根结点位于第 1 层，空树高度为 0，单结点树高度为 1**。本文全部公式默认采用该口径。
> 若同时参考《算法导论》（CLRS）等外文教材，其习惯将根结点深度记为 0，空树高度记为 $-1$。在两套体系之间转换时，只需将本文各高度公式中的 $h$ 替换为 $h_{\text{CLRS}} + 1$ 即可。

---

## 1. 点，边，度与空指针守恒

树形结构中最基础，也是复用率最高的一组公式，本质上是对“结点数，边数与度数”做双重计数。掌握最顶层的两条守恒等式后，一般 $m$ 叉树叶子数，二叉树叶子数，链式存储空指针与线索二叉树空指针均可现场推演。

:::memo 点，边，度与空指针

- **任意非空树的两条基本等式**：设结点总数为 $n$，度为 $i$ 的结点有 $n_i$ 个，树的最大度为 $m$，则

  $$
  n = \sum_{i=0}^{m} n_i, \qquad n - 1 = \sum_{i=1}^{m} i \cdot n_i
  $$

- **一般 $m$ 叉树叶子数公式**（两式相减消去 $n$ 与 $n_1$）：

  $$
  n_0 = 1 + \sum_{i=2}^{m} (i - 1) n_i = 1 + n_2 + 2n_3 + 3n_4 + \dots + (m - 1)n_m
  $$

- **二叉树叶子特例**（取 $m = 2$）：

  $$
  n_0 = n_2 + 1
  $$

- **链式存储空指针域**：含 $n$ 个结点的二叉链表必有 **$n + 1$ 个空指针域**。推广至 $m$ 叉链表，空孩子指针域恒为 **$(m - 1)n + 1$**。
- **线索二叉树剩余空指针**：中序线索二叉树严格恒有 **2 个**空指针。先序与后序线索二叉树视根结点是否缺少对应孩子而定，有 **1 个或 2 个**空指针。

:::

### 原理推导与图解

树中边数恒等于 $n - 1$ 的证明来自两种计数视角：

1. **按入边计数**：除根结点没有父结点外，其余 $n - 1$ 个结点上方均恰好连着 1 条来自双亲的入边，因此总边数 $E = n - 1$。
2. **按出边计数**：度为 $i$ 的结点向下发出 $i$ 条分叉，所有结点出边之和即为 $\sum_{i=1}^{m} i \cdot n_i$。

令两个表达式相等，得到 $n - 1 = n_1 + 2n_2 + 3n_3 + \dots + m \cdot n_m$。用结点总数 $n = n_0 + n_1 + n_2 + \dots + n_m$ 与之相减，$n_1$ 恰好消去，移项即得一般 $m$ 叉树叶子数公式。

空指针域遵循同一逻辑。二叉链表中每个结点分配左右 2 个指针域（存储结构详见[二叉树（其二）：二叉树的存储](/posts/post-20261025-2/)），全树共 $2n$ 个指针槽位。全树仅有 $n - 1$ 条实边，每条边占用 1 个槽位，剩余空指针域必然为 $2n - (n - 1) = n + 1$。

<svg viewBox="0 0 760 300" width="100%" role="img" aria-label="点边度守恒与二叉链表 n 加 1 个空指针原理对比图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<defs>
<marker id="f1-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--accent)"/></marker>
<marker id="f1-warn" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="185.0" y="24.0" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">视角一：按入边计数，除根外每点恰有 1 条入边</text>
<text x="575.0" y="24.0" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">视角二：二叉链表共 2n 个指针域，必剩 n+1 个空</text>
<line x1="380" y1="36" x2="380" y2="274" style="stroke:var(--line);stroke-width:1"/>
<line x1="171.8" y1="88.3" x2="123.9" y2="133.0" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#f1-acc)"/>
<line x1="198.2" y1="88.3" x2="246.1" y2="133.0" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#f1-acc)"/>
<line x1="100.5" y1="161.3" x2="75.1" y2="201.9" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#f1-acc)"/>
<line x1="119.5" y1="161.3" x2="144.9" y2="201.9" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#f1-acc)"/>
<line x1="260.0" y1="164.0" x2="260.0" y2="199.0" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#f1-acc)"/>
<text x="185.0" y="48.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">根无入边</text>
<circle cx="185.0" cy="76.0" r="18" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="185.0" y="80.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="110.0" cy="146.0" r="18" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="110.0" y="150.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="260.0" cy="146.0" r="18" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="260.0" y="150.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">C</text>
<circle cx="65.0" cy="218.0" r="18" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="65.0" y="222.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">D</text>
<circle cx="155.0" cy="218.0" r="18" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="155.0" y="222.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">E</text>
<circle cx="260.0" cy="218.0" r="18" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="260.0" y="222.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">F</text>
<text x="185.0" y="266.0" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">n = 6 个结点，实边数 E = n - 1 = 5</text>
<line x1="562.0" y1="85.0" x2="508.7" y2="130.3" style="stroke:var(--accent);stroke-width:2.0" marker-end="url(#f1-acc)"/>
<line x1="588.0" y1="85.0" x2="641.3" y2="130.3" style="stroke:var(--accent);stroke-width:2.0" marker-end="url(#f1-acc)"/>
<line x1="485.6" y1="156.2" x2="459.9" y2="195.0" style="stroke:var(--accent);stroke-width:2.0" marker-end="url(#f1-acc)"/>
<line x1="441.2" y1="224.5" x2="428.2" y2="245.7" style="stroke:var(--warning);stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#f1-warn)"/>
<rect x="411.0" y="247.0" width="22" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="422.0" y="260.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="458.8" y1="224.5" x2="471.8" y2="245.7" style="stroke:var(--warning);stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#f1-warn)"/>
<rect x="467.0" y="247.0" width="22" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="478.0" y="260.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="504.4" y1="156.2" x2="533.4" y2="200.0" style="stroke:var(--warning);stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#f1-warn)"/>
<rect x="529.0" y="201.0" width="22" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="540.0" y="214.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="647.6" y1="157.3" x2="627.2" y2="199.2" style="stroke:var(--warning);stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#f1-warn)"/>
<rect x="611.0" y="201.0" width="22" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="622.0" y="214.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="662.4" y1="157.3" x2="682.8" y2="199.2" style="stroke:var(--warning);stroke-width:1.4" stroke-dasharray="4 3" marker-end="url(#f1-warn)"/>
<rect x="677.0" y="201.0" width="22" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="688.0" y="214.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<circle cx="575.0" cy="74.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="575.0" y="78.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="495.0" cy="142.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="495.0" y="146.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="655.0" cy="142.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="655.0" y="146.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">C</text>
<circle cx="450.0" cy="210.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="450.0" y="214.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">D</text>
<text x="575.0" y="286.0" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">n = 4，总指针 2n = 8，用掉 3 条实边，空链域 = 5 = n + 1</text>
</svg>

将这 $n + 1$ 个空指针改造成指向前驱或后继的线索，便得到线索二叉树（构造方法详见[二叉树（番外）：线索二叉树](/posts/post-20261031/)）。线索化完成后仍会残留空指针，但三种遍历的结果并不完全相同：

- **中序线索二叉树**：中序首结点（最左下结点）既无左孩子又无前驱，左指针必为空。中序尾结点（最右下结点）既无右孩子又无后继，右指针必为空。因此严格恒有 **2 个空指针**。
- **先序线索二叉树**：先序尾结点必为叶子，无后继，右指针一定为空（至少 1 个空）。先序首结点是根结点，根虽无前驱，但若根拥有左孩子，其左指针已被占用，不再为空。仅当根无左孩子时左指针才为空，因此先序线索树残留 **1 个或 2 个空指针**。
- **后序线索二叉树**：与先序对称。后序首结点必为叶子，左指针无前驱必为空。后序尾结点是根，仅当根无右孩子时右指针为空，因此同样残留 **1 个或 2 个空指针**。

### 典型例题拆解

> **例题 1（多叉树度与叶子计数）**：一棵度为 4 的树中，度为 4，3，2，1 的结点个数分别为 2，3，3，0，求该树的叶子结点数。

**解析**：直接套用一般 $m$ 叉树叶子数公式，注意度为 1 的结点数不参与结果：

$$
n_0 = 1 + (2 - 1)n_2 + (3 - 1)n_3 + (4 - 1)n_4 = 1 + 1 \times 3 + 2 \times 3 + 3 \times 2 = 16
$$

若需复核，可用两条基本等式交叉验算：总结点数 $n = n_0 + 0 + 3 + 3 + 2 = n_0 + 8$，总边数 $n - 1 = 2 \times 3 + 3 \times 3 + 4 \times 2 = 23$，解得 $n = 24$，从而 $n_0 = 24 - 8 = 16$。

> [!WARNING]
> **易错提示**
> 1. **度为 1 的结点不影响叶子数**：在任意边上插入度为 1 的结点只会增加路径长度，不会增加分叉数，因此 $n_0$ 与 $n_1$ 无关。
> 2. **三叉链表空指针**：若二叉链表额外增加指向双亲的 `parent` 指针域，除原本的 $n + 1$ 个空孩子指针外，根结点的 `parent` 指针也为空，空指针总数变为 $n + 2$。

---

## 2. 层数，树高与结点数上下界

本类问题集中考察结点总数 $n$，树高 $h$ 与单层结点数之间的极值换算，并结合“满”与“完全”两类强结构约束形成大量经典题型。

:::memo 树高，满 m 叉树与完全二叉树

- **满 $m$ 叉树**（$m \ge 2$，高度为 $h$，$1 \le k \le h$）：第 $k$ 层结点数为 $m^{k-1}$，前 $h$ 层总结点数为

  $$
  S_h = \frac{m^h - 1}{m - 1} \qquad (\text{当 } m = 2 \text{ 时，第 } k \text{ 层为 } 2^{k-1}\text{，总数为 } 2^h - 1)
  $$

- **含 $n$ 个结点的普通二叉树树高范围**：

  $$
  \lfloor \log_2 n \rfloor + 1 \le h \le n \qquad (\text{下界等价于 } \lceil \log_2(n + 1) \rceil)
  $$

- **$m$ 叉树与“度为 $m$ 的树”的树高对比**（$m \ge 2$，含 $n$ 个结点，其中度为 $m$ 的树满足 $n \ge m + 1$）：
  - 最小高度相同，均按满 $m$ 叉树铺满计算：$h_{\min} = \left\lceil \log_m\big(n(m - 1) + 1\big) \right\rceil$。
  - 最大高度取决于约束：**$m$ 叉树**允许所有结点度均不超过 1，最大高度为 **$n$**。**度为 $m$ 的树**要求至少存在一个度恰好为 $m$ 的结点，其余拉成单链，最大高度为 **$n - m + 1$**。
- **含 $n$ 个结点的完全二叉树核心结论**（按层从 1 编号）：
  - 树高恒为 $h = \lfloor \log_2 n \rfloor + 1$。
  - 由 $n$ 的奇偶性直接确定 $n_1$，$n_0$ 与 $n_2$：

  $$
  n_1 = \begin{cases} 0, & n \text{ 为奇数} \\ 1, & n \text{ 为偶数} \end{cases}, \qquad n_0 = \left\lceil \frac{n}{2} \right\rceil = \left\lfloor \frac{n + 1}{2} \right\rfloor, \qquad n_2 = n_0 - 1
  $$

  - 下标换算：结点 $i$ 的双亲为 $\lfloor i/2 \rfloor$，左孩子为 $2i$（当 $2i \le n$），右孩子为 $2i + 1$（当 $2i + 1 \le n$）。最后一个非叶结点编号为 **$\lfloor n/2 \rfloor$**，编号大于 $\lfloor n/2 \rfloor$ 的结点均为叶子。

:::

### 原理推导与图解

先分析树高的上下界。给定 $n$ 个结点，树高取最小值时应当尽量填满每一层，即退化为完全二叉树形态。高度为 $h$ 的完全二叉树，前 $h - 1$ 层必为满二叉树（$2^{h-1} - 1$ 个结点），前 $h$ 层至多容纳 $2^h - 1$ 个结点，因此满足：

$$
2^{h-1} - 1 < n \le 2^h - 1 \iff 2^{h-1} \le n < 2^h
$$

两边取以 2 为底的对数，得到 $h - 1 \le \log_2 n < h$。由于 $h$ 为整数，故 $h = \lfloor \log_2 n \rfloor + 1$。树高取最大值时每层仅放 1 个结点，整棵树退化为单链，高度等于 $n$。

<svg viewBox="0 0 760 286" width="100%" role="img" aria-label="1025 个结点的二叉树树高最小值 11 与最大值 1025 极值形态图解" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<text x="215.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">最小高度：前 10 层铺满 + 第 11 层 2 个结点</text>
<text x="585.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">最大高度：每层仅 1 个结点（退化为单链）</text>
<line x1="435" y1="36" x2="435" y2="258" style="stroke:var(--line);stroke-width:1"/>
<polygon points="215,52 95,188 335,188" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/>
<text x="215.0" y="118.0" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--accent-strong)">前 10 层满二叉树</text>
<text x="215.0" y="142.0" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">共 2¹⁰ - 1 = 1023 个结点</text>
<line x1="68" y1="52" x2="68" y2="188" style="stroke:var(--fg-muted);stroke-width:1.3"/>
<line x1="62" y1="52" x2="74" y2="52" style="stroke:var(--fg-muted);stroke-width:1.3"/>
<line x1="62" y1="188" x2="74" y2="188" style="stroke:var(--fg-muted);stroke-width:1.3"/>
<text x="40.0" y="124.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">10层</text>
<line x1="120.0" y1="188.0" x2="107.6" y2="214.3" style="stroke:var(--warning);stroke-width:1.8"/>
<line x1="120.0" y1="188.0" x2="135.5" y2="214.7" style="stroke:var(--warning);stroke-width:1.8"/>
<circle cx="102.0" cy="226.0" r="13" style="fill:color-mix(in oklab, var(--warning) 18%, var(--surface));stroke:var(--warning);stroke-width:1.8"/><text x="102.0" y="230.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--warning)">1</text>
<circle cx="142.0" cy="226.0" r="13" style="fill:color-mix(in oklab, var(--warning) 18%, var(--surface));stroke:var(--warning);stroke-width:1.8"/><text x="142.0" y="230.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--warning)">2</text>
<text x="245.0" y="230.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--warning)">余下 2 个结点落入第 11 层</text>
<text x="215.0" y="268.0" text-anchor="middle" font-size="12.5" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">h_min = ⌊log₂1025⌋ + 1 = 11</text>
<line x1="546.9" y1="74.2" x2="558.1" y2="93.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="571.9" y1="118.2" x2="583.1" y2="137.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="596.9" y1="162.2" x2="625.1" y2="211.8" style="stroke:var(--line-strong);stroke-width:1.6" stroke-dasharray="4 4"/>
<circle cx="540.0" cy="62.0" r="14" style="fill:var(--surface-2);stroke:var(--fg-muted);stroke-width:1.8"/><text x="540.0" y="66.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">1</text>
<circle cx="565.0" cy="106.0" r="14" style="fill:var(--surface-2);stroke:var(--fg-muted);stroke-width:1.8"/><text x="565.0" y="110.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">2</text>
<circle cx="590.0" cy="150.0" r="14" style="fill:var(--surface-2);stroke:var(--fg-muted);stroke-width:1.8"/><text x="590.0" y="154.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">3</text>
<circle cx="632.0" cy="224.0" r="17" style="fill:var(--surface-2);stroke:var(--fg-muted);stroke-width:1.8"/><text x="632.0" y="227.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--fg)">1025</text>
<text x="585.0" y="268.0" text-anchor="middle" font-size="12.5" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg)">h_max = n = 1025</text>
</svg>

再推导完全二叉树按奇偶求叶子数的规律。完全二叉树按层从左到右连续排布，全树最多只有最后一个非叶结点可能出现“仅有左孩子而无右孩子”的情形，因此 $n_1 \in \{0, 1\}$。联立第一类的两条关系式：

$$
n = n_0 + n_1 + n_2 = (n_2 + 1) + n_1 + n_2 = 2n_2 + 1 + n_1
$$

等式右端的 $2n_2 + 1$ 恒为奇数，于是 $n_1$ 完全由 $n$ 的奇偶性唯一决定：

- 当 $n$ 为**奇数**时，$n_1$ 必为 **0**，此时 $n = 2n_0 - 1$，解得 $n_0 = \frac{n + 1}{2}$。
- 当 $n$ 为**偶数**时，$n_1$ 必为 **1**，此时 $n = 2n_0$，解得 $n_0 = \frac{n}{2}$。

合并两种情形，无论 $n$ 是奇是偶，完全二叉树的叶子数恒等于 $\lceil n / 2 \rceil$。

<svg viewBox="0 0 760 268" width="100%" role="img" aria-label="完全二叉树按总结点数奇偶判断度 1 结点与叶子结点数量图解" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<text x="185.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">n = 6（偶数）：末位非叶结点仅有左孩子</text>
<text x="575.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">n = 7（奇数）：全部非叶结点均有双孩子</text>
<line x1="380" y1="36" x2="380" y2="252" style="stroke:var(--line);stroke-width:1"/>
<line x1="172.2" y1="79.2" x2="122.8" y2="122.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="197.8" y1="79.2" x2="247.2" y2="122.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="101.5" y1="148.7" x2="80.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="118.5" y1="148.7" x2="139.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="251.5" y1="148.7" x2="230.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="268.5" y1="148.7" x2="289.5" y2="185.3" style="stroke:var(--line);stroke-width:1.3" stroke-dasharray="4 3"/>
<circle cx="298" cy="200" r="16" style="fill:none;stroke:var(--line);stroke-width:1.3" stroke-dasharray="4 3"/>
<text x="298.0" y="204.0" text-anchor="middle" font-size="11" font-weight="500" style="fill:var(--fg-subtle)">空</text>
<circle cx="185.0" cy="68.0" r="17" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="185.0" y="72.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">1</text>
<circle cx="110.0" cy="134.0" r="17" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="110.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">2</text>
<circle cx="260.0" cy="134.0" r="17" style="fill:color-mix(in oklab, var(--warning) 18%, var(--surface));stroke:var(--warning);stroke-width:1.8"/><text x="260.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--warning)">3</text>
<circle cx="72.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="72.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">4</text>
<circle cx="148.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="148.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">5</text>
<circle cx="222.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="222.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">6</text>
<text x="302.0" y="138.0" text-anchor="start" font-size="11.5" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">n1 = 1</text>
<text x="185.0" y="246.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">n0 = 3，n1 = 1，n2 = 2（叶子占一半）</text>
<line x1="562.2" y1="79.2" x2="512.8" y2="122.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="587.8" y1="79.2" x2="637.2" y2="122.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="491.5" y1="148.7" x2="470.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="508.5" y1="148.7" x2="529.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="641.5" y1="148.7" x2="620.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="658.5" y1="148.7" x2="679.5" y2="185.3" style="stroke:var(--line-strong);stroke-width:1.7"/>
<circle cx="575.0" cy="68.0" r="17" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="575.0" y="72.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">1</text>
<circle cx="500.0" cy="134.0" r="17" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="500.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">2</text>
<circle cx="650.0" cy="134.0" r="17" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="650.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">3</text>
<circle cx="462.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="462.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">4</text>
<circle cx="538.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="538.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">5</text>
<circle cx="612.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="612.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">6</text>
<circle cx="688.0" cy="200.0" r="17" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="688.0" y="204.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">7</text>
<text x="575.0" y="246.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">n0 = 4，n1 = 0，n2 = 3（叶子为 (7+1)/2）</text>
</svg>

### 典型例题拆解

> **例题 2（普通二叉树树高范围）**：一个具有 1025 个结点的二叉树，其高度 $h$ 的取值范围是多少？

**解析**：题干未限定为完全二叉树，因此高度是一个区间而非定值。由于 $2^{10} - 1 = 1023 < 1025 \le 2^{11} - 1$，前 10 层铺满最多放 1023 个结点，多出的 2 个结点必须落入第 11 层，最小高度为 11。退化为单链时最大高度为 1025，故 $h$ 在 **11 至 1025 之间**。

> **例题 3（满 $m$ 叉树单层结点数）**：深度为 $h$ 的满 $m$ 叉树，第 $k$ 层（$1 \le k \le h$）有多少个结点？

**解析**：第 1 层为根结点，共 $m^0 = 1$ 个，此后每向下一层乘以 $m$，第 $k$ 层共有 **$m^{k-1}$** 个结点。注意深度 $h$ 仅为边界说明，不出现在单层公式中，代入 $k = 1$ 可快速检验避免与 $m^k - 1$ 混淆。

> **例题 4（完全二叉树叶子数）**：一棵完全二叉树共有 1001 个结点，求其中叶子结点的个数。

**解析**：$n = 1001$ 为奇数，故 $n_1 = 0$，叶子结点数 $n_0 = \lceil 1001 / 2 \rceil = (1001 + 1) / 2 = \mathbf{501}$。

> **例题 5（由指定层叶子数反推完全二叉树总结点数极值）**：一棵完全二叉树第 6 层（根为第 1 层）有 8 个叶子结点，求该树总结点数的最小值与最大值。

**解析**：第 6 层满编可容纳 $2^{6-1} = 32$ 个结点，该层出现叶子说明树高只可能是 6 或 7：

- **总结点数最少（树高为 6）**：前 5 层铺满共 $2^5 - 1 = 31$ 个结点，第 6 层恰好只有这 8 个叶子，不再向下延伸。最少总结点数为 $31 + 8 = \mathbf{39}$。
- **总结点数最多（树高为 7）**：前 6 层铺满共 $2^6 - 1 = 63$ 个结点。第 6 层的 32 个结点中，最右侧 8 个为叶子，其余 $32 - 8 = 24$ 个为非叶结点。为使总结点数最大，这 24 个非叶结点在第 7 层均带满 2 个孩子，新增 $24 \times 2 = 48$ 个结点。最多总结点数为 $63 + 48 = \mathbf{111}$。

> [!WARNING]
> **易错提示**
> 1. 审题时务必确认题干是“二叉树”还是“完全二叉树”，前者求高度给区间，后者给唯一确定值。
> 2. **完全二叉树的叶子判定**：若完全二叉树中某结点没有左孩子，则其必无右孩子，因此它**一定是叶子结点**。
> 3. **顺序存储空间估算**：将一棵高度为 $h$ 的普通二叉树按完全二叉树编号存入一维数组，最坏情况（单支斜树）仍需分配 **$2^h - 1$** 个存储单元。

---

## 3. 树，森林与二叉树的映射计数

树和森林通过“孩子兄弟表示法”（左孩子右兄弟）转换为二叉树后，原结构中的叶子数，非终端结点数以及树的棵数都会一一对应到二叉树的特定指针形态上。转换与遍历过程详见[二叉树（其四）：树&森林与二叉树的转换和遍历森林](/posts/post-20261026-2/)，本节专注其中的定量映射关系。

:::memo 树，森林与二叉树的映射关系

设森林 $F$ 包含 $k$ 棵树，共有 $n$ 个结点，$e$ 条边，经左孩子右兄弟法转换为唯一的二叉树 $B$，则：

- **森林的点边树守恒**：

  $$
  e = n - k \iff k = n - e
  $$

- **转换唯一性与单树根特征**：一棵有序树或一片森林对应的二叉树形态**唯一**。对于单棵树，转换后二叉树的**根结点右指针必为空**。
- **森林与二叉树的四条对应关系**：
  1. $B$ 中**左指针域为空**的结点数 $=$ $F$ 中的**叶子结点数**。
  2. $B$ 中**右指针域为空**的结点数 $=$ $F$ 中的**非终端结点数 $+ 1$**。
  3. $F$ 中**树的棵数 $k$** $=$ 从 $B$ 的根结点出发沿右指针链一直走到末端经过的结点数。
  4. **遍历等价关系**：森林先序 $=$ 二叉树先序，森林中序（各树后根遍历依次拼接）$=$ 二叉树中序。

:::

### 原理推导与图解

先看森林守恒式：每棵独立树均满足“边数等于点数减 1”，$k$ 棵互不连通的树共有 $k$ 个无入边的根结点，因此总边数 $e = n - k$。

再看两条空指针映射。孩子兄弟表示法的两条规则分别是“左指针指向第一个孩子（长子）”与“右指针指向下一个右兄弟（各树根视作彼此的兄弟）”。直接按定义对应即可得到结论：

- **左指针域为空**：意味着该结点没有长子，即没有任何孩子，在原森林 $F$ 中必为**叶子结点**。因此左空指针数等于森林的叶子数。
- **右指针域为空**：意味着该结点没有右兄弟。在森林 $F$ 中，不具有右兄弟的结点恰好分为互不相交的两类：
  1. **每个非终端结点的最右孩子**：凡是拥有孩子的非终端结点，其孩子列表中最右侧的那个孩子必然没有右兄弟。若 $F$ 中有 $m$ 个非终端结点，则此类结点恰有 $m$ 个。
  2. **最后一棵树的根结点**：森林中各棵树的根按兄弟关系串联在 $B$ 的根右链上，排在最末尾的那棵树的根没有右兄弟，额外贡献 **1 个**。

两类合计不重不漏，故 $B$ 中右指针域为空的结点数严格等于 **$F$ 中非终端结点数 $+ 1$**。

<svg viewBox="0 0 760 308" width="100%" role="img" aria-label="森林转二叉树后右指针域为空的结点数等于非终端结点数加 1 的原理图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<defs>
<marker id="f4-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--accent)"/></marker>
<marker id="f4-suc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--success)"/></marker>
<marker id="f4-warn" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="175.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">原森林 F（3 个非终端结点：A B F）</text>
<text x="565.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">对应二叉树 B（左子右兄）：右空数 = 3 + 1</text>
<line x1="365" y1="36" x2="365" y2="294" style="stroke:var(--line);stroke-width:1"/>
<line x1="106.8" y1="89.7" x2="80.2" y2="134.3" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="123.5" y1="89.6" x2="151.5" y2="134.4" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="66.0" y1="162.8" x2="48.0" y2="207.2" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="78.4" y1="162.7" x2="97.6" y2="207.3" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="270.0" y1="92.0" x2="270.0" y2="132.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<circle cx="115.0" cy="76.0" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="115.0" y="80.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="72.0" cy="148.0" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="72.0" y="152.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="160.0" cy="148.0" r="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="160.0" y="152.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">C</text>
<circle cx="42.0" cy="222.0" r="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="42.0" y="226.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">D</text>
<circle cx="104.0" cy="222.0" r="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="104.0" y="226.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">E</text>
<circle cx="270.0" cy="76.0" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="270.0" y="80.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">F</text>
<circle cx="270.0" cy="148.0" r="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="270.0" y="152.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">G</text>
<circle cx="160" cy="148" r="21" style="fill:none;stroke:var(--warning);stroke-width:1.4" stroke-dasharray="3 2"/>
<circle cx="104" cy="222" r="21" style="fill:none;stroke:var(--warning);stroke-width:1.4" stroke-dasharray="3 2"/>
<circle cx="270" cy="148" r="21" style="fill:none;stroke:var(--warning);stroke-width:1.4" stroke-dasharray="3 2"/>
<circle cx="270" cy="76" r="21" style="fill:none;stroke:var(--warning);stroke-width:1.4" stroke-dasharray="3 2"/>
<text x="175.0" y="268.0" text-anchor="middle" font-size="11.2" font-weight="600" style="fill:var(--warning)">虚线圈为无右兄弟者：各非叶最右孩子(E C G) + 末树根(F)</text>
<text x="175.0" y="288.0" text-anchor="middle" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">蓝底是非终端结点（共 3 个），虚线圈恰好 3 + 1 = 4 个</text>
<line x1="458.5" y1="84.8" x2="432.1" y2="120.3" style="stroke:var(--fg-muted);stroke-width:1.8"/>
<line x1="415.8" y1="148.7" x2="401.6" y2="182.3" style="stroke:var(--fg-muted);stroke-width:1.8"/>
<line x1="602.9" y1="147.2" x2="577.6" y2="184.0" style="stroke:var(--fg-muted);stroke-width:1.8"/>
<line x1="482.7" y1="78.3" x2="596.4" y2="127.3" style="stroke:var(--accent);stroke-width:1.9" stroke-dasharray="5 3" marker-end="url(#f4-acc)"/>
<line x1="432.9" y1="145.7" x2="470.4" y2="185.6" style="stroke:var(--accent);stroke-width:1.9" stroke-dasharray="5 3" marker-end="url(#f4-acc)"/>
<line x1="405.4" y1="210.1" x2="433.9" y2="243.1" style="stroke:var(--accent);stroke-width:1.9" stroke-dasharray="5 3" marker-end="url(#f4-acc)"/>
<line x1="493.9" y1="208.7" x2="511.1" y2="224.0" style="stroke:var(--warning);stroke-width:1.5" stroke-dasharray="3 2" marker-end="url(#f4-warn)"/>
<rect x="509.0" y="223.5" width="22" height="17" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="520.0" y="236.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="459.0" y1="263.8" x2="477.5" y2="274.2" style="stroke:var(--warning);stroke-width:1.5" stroke-dasharray="3 2" marker-end="url(#f4-warn)"/>
<rect x="477.0" y="271.5" width="22" height="17" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="488.0" y="284.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="580.4" y1="208.1" x2="602.7" y2="226.4" style="stroke:var(--warning);stroke-width:1.5" stroke-dasharray="3 2" marker-end="url(#f4-warn)"/>
<rect x="601.0" y="225.5" width="22" height="17" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="612.0" y="238.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<line x1="624.8" y1="143.6" x2="655.4" y2="166.8" style="stroke:var(--warning);stroke-width:1.5" stroke-dasharray="3 2" marker-end="url(#f4-warn)"/>
<rect x="654.0" y="165.5" width="22" height="17" rx="5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.3" stroke-dasharray="3 2"/><text x="665.0" y="178.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">∅</text>
<circle cx="468.0" cy="72.0" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="468.0" y="76.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="422.0" cy="134.0" r="16" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="422.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="612.0" cy="134.0" r="16" style="fill:var(--accent-soft);stroke:var(--warning);stroke-width:1.8"/><text x="612.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">F</text>
<circle cx="395.0" cy="198.0" r="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8"/><text x="395.0" y="202.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">D</text>
<circle cx="482.0" cy="198.0" r="16" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="482.0" y="202.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">C</text>
<circle cx="445.0" cy="256.0" r="16" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="445.0" y="260.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">E</text>
<circle cx="568.0" cy="198.0" r="16" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="568.0" y="202.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)">G</text>
<text x="628.0" y="276.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">实线 = 左孩子</text>
<text x="628.0" y="294.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--accent)">蓝虚线 = 右兄弟</text>
</svg>

单棵树可视作 $k = 1$ 的森林特例：此时树根本身就是“最后一棵树的根”，右指针必为空，其余每个非终端结点的最右孩子右指针同样为空，公式依然成立。

### 典型例题拆解

> **例题 6（转换唯一性与单树根指针）**：将一棵树转换为二叉树后，该二叉树的形态是否唯一？若利用二叉链表存储一棵树，根结点的右指针指向哪里？

**解析**：左孩子右兄弟规则对每个结点的左，右指针指向均有确定定义，因此转换后的二叉树形态是**唯一**的。由于单棵树的根结点不存在兄弟，其右指针恒为**空**。

> **例题 7（森林非终端结点与右空指针计数）**：设 $F$ 是一个森林，$B$ 是由 $F$ 转换得到的二叉树。若 $F$ 中有 $n$ 个非终端结点，则 $B$ 中右指针域为空的结点有多少个？

**解析**：直接由上述映射得出答案 **$n + 1$**。若需要快速检验，可取最简特例：森林 $F$ 仅含 1 棵单结点树（非终端结点数 $n = 0$），转换后的二叉树 $B$ 仅有 1 个根结点，右指针为空，空右指针数为 1，与 $n + 1$ 完全吻合。

> **例题 8（由二叉树根右子树大小反推第一棵树规模）**：已知森林 $F$ 共有 $N$ 个结点，对应的二叉树 $B$ 中，根结点的右子树上有 $M$ 个结点，求森林 $F$ 第一棵树的结点数。

**解析**：在 $B$ 中，第一棵树的根即 $B$ 的根，第一棵树除根以外的全部子孙均落在 $B$ 根的**左子树**中。而 $B$ 根的**右子树**存放的是森林中第 2 棵树至最后一棵树的全部结点。因此第一棵树的结点数为 **$N - M$**。

> [!WARNING]
> **易错提示**
> 1. 区分“左空”与“右空”可记对应含义：无左孩子即无子女（叶子），无右孩子即无右兄弟（各非终端结点的末子加末树根）。
> 2. 森林的中序遍历等价于各树后根遍历的拼接，它对应转换后二叉树的**中序遍历**，而非后序遍历。

---

## 4. 形态计数与遍历序列反推

本类问题将组合计数中的卡特兰数，与二叉树前，中，后序遍历的结构约束结合考察。遍历与重建算法本身见[二叉树（其三）：二叉树的遍历和还原二叉树](/posts/post-20261026/)，这里聚焦“形态计数”与“由遍历关系反推树结构”。

:::memo 卡特兰数与遍历形态

- **卡特兰数公式**（$n$ 个无标号结点可构成的不同形态二叉树数量）：

  $$
  C_n = \frac{1}{n + 1}\binom{2n}{n} = \frac{(2n)!}{(n + 1)!\, n!}
  $$

  常用前 6 项建议熟记：**$C_0 = 1,\; C_1 = 1,\; C_2 = 2,\; C_3 = 5,\; C_4 = 14,\; C_5 = 42$**。
- **卡特兰数在数据结构中的四个等价问题**（答案均为 $C_n$）：
  1. $n$ 个结点能构成的不同形态二叉树个数。
  2. 给定固定先序序列（长度 $n$），能构造的不同二叉树个数。
  3. $n$ 个互异关键字能构造的不同二叉搜索树（BST）个数。
  4. $n$ 个元素依次入栈，合法的不同出栈序列个数。
- **特殊形态与遍历序列对照表**（非空二叉树）：

| 遍历序列满足的关系 | 对应的二叉树结构特征 | 关键依据 |
| :--- | :--- | :--- |
| 先序 $=$ 中序 | 所有结点均无左孩子（全右偏） | 根-左-右 与 左-根-右 一致，左子树必空 |
| 后序 $=$ 中序 | 所有结点均无右孩子（全左偏） | 左-右-根 与 左-根-右 一致，右子树必空 |
| 先序 $=$ 后序 | 仅有 1 个结点 | 根同时位于首尾，无其他结点 |
| 先序与后序**正好相反** | 树高等于结点数（**仅有一个叶子结点**） | 树中无度为 2 的结点，整体退化为单链 |

- **按遍历顺序连续递增编号的约束对应**：
  - 每个结点编号 $<$ 左右孩子，且左 $<$ 右 $\Rightarrow$ **先序**（若还要求按层递增则为层序）。
  - 左孩子 $<$ 根 $<$ 右孩子 $\Rightarrow$ **中序**。
  - 每个结点编号 $>$ 左右孩子，且左 $<$ 右 $\Rightarrow$ **后序**。

:::

### 原理推导与图解

卡特兰数之所以同时对应“给定先序的二叉树种数”与“合法出栈序列种数”，源于中序遍历的栈模拟机制：沿根与左链依次压栈的顺序恰好是**先序序列**，而从栈顶弹出访问的顺序恰好是**中序序列**。先序序列固定时，每一个合法出栈序列（中序）都能与之唯一确定一棵二叉树，因此两者构成严格的一一对应。

再分析“先序与后序正好相反”的充要条件。先序按“根，左，右”访问，后序按“左，右，根”访问。如果树中存在任意一个同时拥有左，右孩子的结点（度为 2），那么左子树在先序中位于右子树之前，在后序中**依然**位于右子树之前，两个序列绝不可能完全互逆。

因此，先序与后序互逆当且仅当树中**不存在度为 2 的结点**（$n_2 = 0$）。代入 $n_0 = n_2 + 1$ 立即可得 $n_0 = 1$，即整棵树**有且只有一个叶子结点**（退化为每层仅含 1 个结点的单链）。无论路径上每个结点选择左分支还是右分支，先序均为自顶向下读取，后序均为自底向上读取，必然完全相反。

<svg viewBox="0 0 780 326" width="100%" role="img" aria-label="3 个结点的 5 种二叉树形态与单链二叉树前后序互逆规律图解" style="max-width:780px;height:auto;margin:1.25rem auto;display:block">
<text x="380.0" y="22.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">上：n = 3 时的 5 种不同形态二叉树（卡特兰数 C₃ = 5）</text>
<line x1="105.6" y1="62.9" x2="92.4" y2="81.1" style="stroke:var(--accent);stroke-width:1.6"/>
<line x1="79.6" y1="98.9" x2="66.4" y2="117.1" style="stroke:var(--accent);stroke-width:1.6"/>
<circle cx="112.0" cy="54.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="112.0" y="58.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="86.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="86.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="60.0" cy="126.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="60.0" y="130.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="92.0" y="152.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">① 全左偏</text>
<line x1="236.9" y1="63.2" x2="225.1" y2="80.8" style="stroke:var(--accent);stroke-width:1.6"/>
<line x1="225.1" y1="99.2" x2="236.9" y2="116.8" style="stroke:var(--accent);stroke-width:1.6"/>
<circle cx="243.0" cy="54.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="243.0" y="58.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="219.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="219.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="243.0" cy="126.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="243.0" y="130.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="235.0" y="152.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">② 左再右</text>
<line x1="373.2" y1="62.7" x2="358.8" y2="81.3" style="stroke:var(--accent);stroke-width:1.6"/>
<line x1="386.8" y1="62.7" x2="401.2" y2="81.3" style="stroke:var(--accent);stroke-width:1.6"/>
<circle cx="380.0" cy="54.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="380.0" y="58.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="352.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="352.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="408.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="408.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="380.0" y="152.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">③ 满双孩</text>
<line x1="523.1" y1="63.2" x2="534.9" y2="80.8" style="stroke:var(--accent);stroke-width:1.6"/>
<line x1="534.9" y1="99.2" x2="523.1" y2="116.8" style="stroke:var(--accent);stroke-width:1.6"/>
<circle cx="517.0" cy="54.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="517.0" y="58.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="541.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="541.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="517.0" cy="126.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="517.0" y="130.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="525.0" y="152.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">④ 右再左</text>
<line x1="654.4" y1="62.9" x2="667.6" y2="81.1" style="stroke:var(--accent);stroke-width:1.6"/>
<line x1="680.4" y1="98.9" x2="693.6" y2="117.1" style="stroke:var(--accent);stroke-width:1.6"/>
<circle cx="648.0" cy="54.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="648.0" y="58.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="674.0" cy="90.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="674.0" y="94.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="700.0" cy="126.0" r="11" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/><text x="700.0" y="130.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="668.0" y="152.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">⑤ 全右偏</text>
<line x1="24" y1="170" x2="736" y2="170" style="stroke:var(--line);stroke-width:1"/>
<text x="380.0" y="194.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">下：单链形态（只有 1 个叶子）的遍历规律</text>
<line x1="140.1" y1="231.9" x2="119.9" y2="252.1" style="stroke:var(--accent);stroke-width:1.8"/>
<line x1="119.9" y1="271.9" x2="140.1" y2="292.1" style="stroke:var(--accent);stroke-width:1.8"/>
<circle cx="150.0" cy="222.0" r="14" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.8"/><text x="150.0" y="226.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="110.0" cy="262.0" r="14" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.8"/><text x="110.0" y="266.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="150.0" cy="302.0" r="14" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.8"/><text x="150.0" y="306.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">C</text>
<text x="215.0" y="244.0" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--fg)">先序（根-子）：A B C</text>
<text x="215.0" y="268.0" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--accent-strong)">后序（子-根）：C B A</text>
<text x="215.0" y="294.0" text-anchor="start" font-size="11.2" font-weight="500" style="fill:var(--fg-muted)">无论左右分支如何切换，单链均满足先序与后序互逆</text>
<line x1="457.4" y1="232.4" x2="474.6" y2="251.6" style="stroke:var(--warning);stroke-width:1.8"/>
<line x1="493.4" y1="272.4" x2="510.6" y2="291.6" style="stroke:var(--warning);stroke-width:1.8"/>
<circle cx="448.0" cy="222.0" r="14" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="448.0" y="226.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">A</text>
<circle cx="484.0" cy="262.0" r="14" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="484.0" y="266.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">B</text>
<circle cx="520.0" cy="302.0" r="14" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.8"/><text x="520.0" y="306.3" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">C</text>
<text x="556.0" y="244.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--warning)">全右偏特例：</text>
<text x="556.0" y="268.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg)">先序 A B C 与中序 A B C 相同</text>
<text x="556.0" y="292.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">后序 C B A 与先序正好相反</text>
</svg>

### 典型例题拆解

> **例题 9（二叉树形态计数）**：由 3 个结点可以构造出多少种不同形态的二叉树？

**解析**：直接代入 $C_3 = \frac{1}{4}\binom{6}{3} = \mathbf{5}$，对应上图中的 5 种形态。注意该题问的是无标号形态。若题目改为“由 A，B，C 三个互异结点构造二叉树”，则还需乘上标号全排列，共 $3! \times C_3 = 30$ 种。

> **例题 10（先序与后序互逆的结构判定）**：
> 1. 一棵非空二叉树的先序遍历序列与后序遍历序列正好相反，该二叉树一定满足什么条件？
> 2. 判断：若一棵二叉树中每个结点最多只有右孩子而无左孩子，则其先序遍历与后序遍历结果相同。

**解析**：第 1 问的充要条件为**只有一个叶子结点**（或树高等于结点数）。仅无左孩子或仅无右孩子只是充分条件而非必要条件，左右交替延伸的单链同样满足前后序互逆。第 2 问**错误**：全右偏二叉树的先序与**中序**相同，而先序与后序**正好相反**。

> **例题 11（按大小约束反推遍历方式）**：对二叉树结点从 1 开始连续编号，要求每个结点的编号大于其左，右孩子的编号，且同一结点的左孩子编号小于右孩子编号，应采用哪种遍历方式？

**解析**：连续递增编号意味着越早被访问的结点编号越小。题目要求“左孩子 $<$ 右孩子 $<$ 父结点”，对应访问顺序为“左，右，根”，即**后序遍历**。

> [!WARNING]
> **易错提示**
> 1. **先序加后序的信息边界**：仅凭先序与后序**无法**唯一还原二叉树（单孩子结点无法区分左右），但可以唯一确定任意两结点的祖先关系：若 $X$ 在先序中先于 $Y$ 出现，且在后序中晚于 $Y$ 出现，则 $X$ 必为 $Y$ 的祖先。
> 2. **区分是否带标号**：无标号形态，固定先序序列或固定关键字集合的 BST 均为 $C_n$，允许任意分配不同标号才乘以 $n!$。

---

## 5. 哈夫曼树与带权路径长度（WPL）

哈夫曼树（最优二叉树）的构造过程与前缀编码详见[二叉树（番外）哈夫曼树](/posts/post-20261103/)。定量计算主要围绕严格二叉树的结点关系，WPL 的等价速算以及 $k$ 叉哈夫曼树的虚段补齐展开。

:::memo 哈夫曼树与带权路径长度（WPL）

- **二叉哈夫曼树结点守恒**：树中**不存在度为 1 的结点**（$n_1 = 0$）。若有 $n_0$ 个带权叶子，需经过 $n_0 - 1$ 次两两合并，生成 $n_2 = n_0 - 1$ 个非叶结点，总结点数恒为

  $$
  n = 2n_0 - 1 \iff n_0 = \frac{n + 1}{2}
  $$

- **带权路径长度（WPL）的两种等价算法**：

  $$
  \text{WPL} = \sum_{i=1}^{n_0} w_i \cdot l_i = \sum_{j \in \text{非叶结点}} W_j
  $$

  其中 $l_i$ 为叶子到根的**边数**（等于所在层数减 1），$W_j$ 为每次合并生成的非叶结点权值。按非叶结点权值直接累加，无需绘制整棵树即可快速求得 WPL。
- **$k$ 叉哈夫曼树补 0 虚段公式**：每次 $k$ 合 1 使树的数量净减 $k - 1$，恰好合并成单根的条件为 $(n_0 - 1) \bmod (k - 1) = 0$。若余数 $r = (n_0 - 1) \bmod (k - 1) \neq 0$，则需补入

  $$
  u = (k - 1) - r
  $$

  个权值为 0 的虚结点，并在**第一轮合并**中与权值最小的真实叶子一并合并。

:::

### 原理推导与图解

为何“全部非叶结点权值之和”恒等于“各叶子权值与路径长度乘积之和”？观察任意一片权值为 $w$，路径长度为 $l$ 的叶子：从该叶子向上通往根结点的路径上，共有 $l$ 个非叶祖先结点。每经历一次合并生成其中一个祖先，该叶子的权值 $w$ 都会被完整加进祖先结点的权值之中。因此，这片叶子在所有非叶结点权值总和里恰好被累加了 **$l$ 次**，总贡献为 $w \cdot l$。对全部叶子求和，两式严格相等。

<svg viewBox="0 0 760 296" width="100%" role="img" aria-label="哈夫曼树带权路径长度 WPL 叶子深度算法与非叶结点权值相加等价图解" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<text x="200.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">权值 {2, 3, 5, 7} 构造的哈夫曼树</text>
<text x="565.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">为什么非叶权值之和一定等于 WPL？</text>
<line x1="395" y1="36" x2="395" y2="276" style="stroke:var(--line);stroke-width:1"/>
<line x1="201.7" y1="80.1" x2="158.3" y2="119.9" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="228.3" y1="80.1" x2="271.7" y2="119.9" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="133.9" y1="146.2" x2="106.1" y2="181.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="156.1" y1="146.2" x2="183.9" y2="181.8" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="85.0" y1="211.0" x2="65.0" y2="241.0" style="stroke:var(--line-strong);stroke-width:1.7"/>
<line x1="105.0" y1="211.0" x2="125.0" y2="241.0" style="stroke:var(--line-strong);stroke-width:1.7"/>
<circle cx="215.0" cy="68.0" r="18" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="215.0" y="72.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">17</text>
<circle cx="145.0" cy="132.0" r="18" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="145.0" y="136.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">10</text>
<circle cx="95.0" cy="196.0" r="18" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="95.0" y="200.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--accent-strong)">5</text>
<rect x="268.0" y="115.0" width="34" height="34" rx="8" style="fill:var(--surface);stroke:var(--success);stroke-width:2"/><text x="285.0" y="137.0" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--success)">7</text>
<rect x="178.0" y="179.0" width="34" height="34" rx="8" style="fill:var(--surface);stroke:var(--success);stroke-width:2"/><text x="195.0" y="201.0" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--success)">5</text>
<rect x="38.0" y="239.0" width="34" height="34" rx="8" style="fill:var(--surface);stroke:var(--success);stroke-width:2"/><text x="55.0" y="261.0" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--success)">2</text>
<rect x="118.0" y="239.0" width="34" height="34" rx="8" style="fill:var(--surface);stroke:var(--success);stroke-width:2"/><text x="135.0" y="261.0" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--success)">3</text>
<text x="320.0" y="240.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--accent-strong)">蓝圆 = 非叶合并结点</text>
<text x="320.0" y="260.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--success)">绿方 = 原始叶子结点</text>
<text x="420.0" y="66.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--success)">叶子深度法（按定义）</text>
<text x="432.0" y="88.0" text-anchor="start" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">2×3 + 3×3 + 5×2 + 7×1 = 32</text>
<text x="420.0" y="118.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--fg-muted)">合并贡献拆解</text>
<text x="432.0" y="140.0" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--fg)">第 1 次合并：5 = (2 + 3)  各计 1 次</text>
<text x="432.0" y="170.0" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--fg)">第 2 次合并：10 = (2 + 3 + 5)  再计 1 次</text>
<text x="432.0" y="194.0" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--fg)">第 3 次合并：17 = (2 + 3 + 5 + 7)  再计 1 次</text>
<text x="420.0" y="218.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--accent-strong)">非叶累加（等价速算）</text>
<text x="432.0" y="240.0" text-anchor="start" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">WPL = 5 + 10 + 17 = 32</text>
<text x="420.0" y="276.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">深度为 d 的叶子被合并 d 次，恰好被累加 d 遍</text>
</svg>

### 典型例题拆解

> **例题 12（哈夫曼树结点数反推）**：若一棵二叉哈夫曼树共有 199 个结点，求其中叶子结点的个数。

**解析**：由 $n = 2n_0 - 1 = 199$，直接解得 $n_0 = (199 + 1) / 2 = \mathbf{100}$。

> **例题 13（二叉与三叉哈夫曼树 WPL 计算）**：给定权值集合 $\{2, 3, 5, 7, 11\}$，分别求其对应二叉哈夫曼树与三叉哈夫曼树的 WPL。

**解析**：
- **二叉版本**（采用非叶权值累加法）：
  1. 合并最小两项 $2 + 3 = 5$，剩余 $\{5, 5, 7, 11\}$，累加非叶权 **5**。
  2. 合并 $5 + 5 = 10$，剩余 $\{7, 10, 11\}$，累加非叶权 **10**。
  3. 合并 $7 + 10 = 17$，剩余 $\{11, 17\}$，累加非叶权 **17**。
  4. 合并 $11 + 17 = 28$，累加非叶权 **28**。
  合并结束，$\text{WPL}_2 = 5 + 10 + 17 + 28 = \mathbf{60}$。
- **三叉版本（$k = 3$）**：
  先检查整除条件：$(n_0 - 1) \bmod (k - 1) = (5 - 1) \bmod 2 = 0$，无需补 0 虚结点。
  1. 合并最小三项 $2 + 3 + 5 = 10$，剩余 $\{7, 10, 11\}$，累加非叶权 **10**。
  2. 合并剩余三项 $7 + 10 + 11 = 28$，累加非叶权 **28**。
  从而 $\text{WPL}_3 = 10 + 28 = \mathbf{38}$。若初始有 6 个权值，因 $(6 - 1) \bmod 2 = 1 \neq 0$，需先补入 $2 - 1 = 1$ 个权值为 0 的虚结点参与首轮合并，使其落于最深层而不占用根附近的浅层位置。

> [!WARNING]
> **易错提示**
> 1. **哈夫曼树不一定是完全二叉树**：若权值呈指数拉大（如 $\{1, 2, 4, 8\}$），生成的哈夫曼树呈单侧倾斜形态，它只保证没有度为 1 的结点，不保证平衡或完全。
> 2. **路径长度按边计数**：根结点到自身的路径长度为 0，第 2 层叶子的路径长度为 1，切勿误用层数直接相乘。
> 3. **形态与 WPL 的唯一性**：同一组权值构造出的哈夫曼树形态未必唯一（左右子树可交换，等权合并顺序可选），但最小 WPL 必然唯一。

---

## 6. 查找，平衡与多路树计算专题

进入查找章节后，树形计算的重心转向“在平衡或多路约束下求结点数与树高的上下界”，涵盖二叉搜索树（BST），AVL 树，红黑树以及 $m$ 阶 B 树与 B+ 树。

### 6.1 二叉搜索树（BST）

BST 本身没有引入新的平衡约束，其定量性质直接沿用前述结论：

:::memo 二叉搜索树（BST）

- **不同形态棵数**：给定 $n$ 个互异关键字，中序序列唯一确定为升序序列，因此可构造的不同 BST 棵数等于卡特兰数 **$C_n$**。
- **树高范围**：在有序插入的最坏情形下会退化为单链，故树高范围与普通二叉树一致：

  $$
  \lfloor \log_2 n \rfloor + 1 \le h \le n
  $$

:::

### 6.2 AVL 树（平衡二叉树）

AVL 树的平衡因子与四种旋转操作详见[红黑树前传（其一）：AVL树](/posts/post-20261029-avl/)。计算题的核心问题是：高度为 $h$ 的 AVL 树最少需要多少个结点，以及给定结点数 $n$ 时 AVL 树的最大高度是多少。

:::memo AVL 树最少结点递推

设高度为 $h$ 的 AVL 树所需的最少结点数为 $N_h$，则满足递推关系（通项等于斐波那契数 $F_{h+2} - 1$）：

$$
N_0 = 0, \qquad N_1 = 1, \qquad N_2 = 2, \qquad N_h = N_{h-1} + N_{h-2} + 1 \quad (h \ge 3)
$$

| 树高 $h$ | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **最少结点数 $N_h$** | **1** | **2** | **4** | **7** | **12** | **20** | **33** | **54** |

- **逆向求最大高度 $h_{\max}$**：给定结点数 $n$，查找满足 $N_h \le n < N_{h+1}$ 的整数 $h$ 即为最大高度。
- **最小高度**：最多结点形态为满二叉树（$2^h - 1$），故给定 $n$ 时的最小高度仍为 $\lfloor \log_2 n \rfloor + 1$。

:::

#### 原理推导与图解

要使高度为 $h$ 的 AVL 树消耗最少结点，每个非叶结点的平衡因子（Balance Factor，简称 BF）均须取到合法边界 $|BF| = 1$。对根结点而言，一侧子树高度必为 $h - 1$ 以撑起总高度 $h$，另一侧子树高度压至允许的最低值 $h - 2$，且两棵子树自身也须为最少结点形态。计入根结点本身，即得 $N_h = N_{h-1} + N_{h-2} + 1$。

<svg viewBox="0 0 760 274" width="100%" role="img" aria-label="AVL 树高度 h 最少结点数斐波那契递归拼装原理图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<text x="380.0" y="22.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">AVL 树最少结点数递推构造：N(h) = N(h-1) + N(h-2) + 1</text>
<circle cx="56.0" cy="108.0" r="13" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="56.0" y="112.1" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">1</text>
<text x="56.0" y="226.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">h = 1</text>
<text x="56.0" y="246.0" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">N₁ = 1</text>
<line x1="151.2" y1="103.1" x2="138.8" y2="122.9" style="stroke:var(--line-strong);stroke-width:1.6"/>
<circle cx="158.0" cy="92.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="158.0" y="96.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="132.0" cy="134.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="132.0" y="138.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="146.0" y="226.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">h = 2</text>
<text x="146.0" y="246.0" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">N₂ = 2</text>
<line x1="277.3" y1="85.2" x2="257.7" y2="108.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="292.7" y1="85.2" x2="312.3" y2="108.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="244.0" y1="128.4" x2="232.0" y2="149.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<circle cx="285.0" cy="76.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="285.0" y="80.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="250.0" cy="118.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="250.0" y="122.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="320.0" cy="118.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="320.0" y="122.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="226.0" cy="160.0" r="12" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="226.0" y="164.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="278.0" y="226.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">h = 3</text>
<text x="278.0" y="246.0" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">N₃ = 4</text>
<line x1="362" y1="125" x2="402" y2="125" style="stroke:var(--fg-muted);stroke-width:1.6" stroke-dasharray="4 3"/>
<text x="382.0" y="116.0" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">拼装</text>
<rect x="426" y="96" width="152" height="116" rx="10" style="fill:color-mix(in oklab, var(--accent) 8%, transparent);stroke:var(--accent);stroke-width:1.3" stroke-dasharray="4 3"/>
<rect x="612" y="96" width="114" height="82" rx="10" style="fill:color-mix(in oklab, var(--success) 8%, transparent);stroke:var(--success);stroke-width:1.3" stroke-dasharray="4 3"/>
<text x="502.0" y="204.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--accent-strong)">左子树 T₃（高 3，4 点）</text>
<text x="669.0" y="170.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--success)">右子树 T₂（高 2，2 点）</text>
<line x1="585.8" y1="68.0" x2="524.2" y2="108.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="604.2" y1="68.0" x2="664.8" y2="108.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="506.4" y1="120.9" x2="483.6" y2="139.1" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="523.1" y1="121.4" x2="541.9" y2="138.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="468.3" y1="154.7" x2="458.7" y2="167.3" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="666.5" y1="122.0" x2="653.5" y2="136.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<circle cx="595.0" cy="62.0" r="13" style="fill:color-mix(in oklab, var(--warning) 18%, var(--surface));stroke:var(--warning);stroke-width:1.8"/><text x="595.0" y="66.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--warning)">根</text>
<circle cx="515.0" cy="114.0" r="10" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="515.0" y="118.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="475.0" cy="146.0" r="10" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="475.0" y="150.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="550.0" cy="146.0" r="10" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="550.0" y="150.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="452.0" cy="176.0" r="10" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.8"/><text x="452.0" y="180.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="674.0" cy="114.0" r="10" style="fill:color-mix(in oklab, var(--success) 16%, var(--surface));stroke:var(--success);stroke-width:1.8"/><text x="674.0" y="118.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<circle cx="646.0" cy="144.0" r="10" style="fill:color-mix(in oklab, var(--success) 16%, var(--surface));stroke:var(--success);stroke-width:1.8"/><text x="646.0" y="148.9" text-anchor="middle" font-size="13.5" font-weight="600" style="fill:var(--fg)"></text>
<text x="578.0" y="236.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">h = 4（平衡因子取极值 BF = +1）</text>
<text x="578.0" y="256.0" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-strong)">N₄ = N₃ + N₂ + 1 = 4 + 2 + 1 = 7</text>
</svg>

#### 典型例题拆解

> **例题 14（AVL 树高度上下界）**：一棵含有 20 个结点的平衡二叉树（AVL 树），其最小高度与最大高度分别是多少？

**解析**：最小高度按完全二叉树计算，为 $\lfloor \log_2 20 \rfloor + 1 = \mathbf{5}$。最大高度对照递推表：$N_6 = 20$ 恰好满足，而 $N_7 = 33 > 20$，因此最大高度为 **6**。若结点数改为 19，因 $12 \le 19 < 20$，最大高度则降为 **5**。

### 6.3 红黑树（Red-Black Tree）

红黑树的五条定义与插入删除修复见[有谁能告诉我什么是红黑树吗](/posts/post-20261029-1/)。定量分析全部围绕**黑高 $bh$** 建立夹逼不等式。

:::memo 红黑树黑高与树高界

设红黑树的**黑高 $bh$** 为从根结点到任一外部空叶（NIL）的路径上包含的**内部黑结点数**（由于根必黑且外部 NIL 必黑，该数值与 CLRS“不含根但含外部 NIL”的定义严格相等）。对于含 $n$ 个内部结点的红黑树：

- **由黑高 $bh$ 夹逼内部结点总数 $n$**：

  $$
  2^{bh} - 1 \le n \le 2^{2bh} - 1
  $$

- **由黑高 $bh$ 夹逼树高 $h$**（仅计内部结点层数）：

  $$
  bh \le h \le 2bh
  $$

- **由结点数 $n$ 推导树高上界**：

  $$
  h \le 2 \log_2(n + 1)
  $$

- **极值推论**：含 $n$ 个内部结点的红黑树最大黑高为 $\lfloor \log_2(n + 1) \rfloor$。从根到叶子的最长简单路径长度不超过最短简单路径长度的 **2 倍**。

:::

#### 原理推导与图解

两条夹逼不等式分别对应红黑树的两种极端构造：

1. **结点数下界（全黑满树）**：树中不放置任何红结点。因根到所有外部叶子的黑高均为 $bh$，前 $bh$ 层必须完全填满黑结点，形成高度 $h = bh$ 的满二叉树，内部结点数至少为 $2^{bh} - 1$。
2. **树高与结点数上界（红黑交替）**：由于红黑树不允许两个红结点相邻，在 $bh$ 个黑结点之间最多交替插入 $bh$ 个红结点。因此任意根到叶子的路径最多含 $2bh$ 个内部结点，即 $h \le 2bh$。若这 $2bh$ 层全部铺满，内部结点数至多为 $2^{2bh} - 1$。

由 $n \ge 2^{bh} - 1$ 得 $bh \le \log_2(n + 1)$，代入 $h \le 2bh$ 消去 $bh$，即推出核心上界 $h \le 2\log_2(n + 1)$。

<svg viewBox="0 0 760 294" width="100%" role="img" aria-label="红黑树按黑高夹逼推出结点数下界与树高上界原理图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<text x="185.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">下界：全黑满树（h = bh = 3）</text>
<text x="570.0" y="24.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">上界：红黑交替，不许红红相连（h = 2bh）</text>
<line x1="380" y1="36" x2="380" y2="278" style="stroke:var(--line);stroke-width:1"/>
<line x1="173.9" y1="78.1" x2="123.1" y2="123.9" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="196.1" y1="78.1" x2="246.9" y2="123.9" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="104.8" y1="147.2" x2="83.2" y2="186.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="119.2" y1="147.2" x2="140.8" y2="186.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="250.8" y1="147.2" x2="229.2" y2="186.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="265.2" y1="147.2" x2="286.8" y2="186.8" style="stroke:var(--line-strong);stroke-width:1.6"/>
<circle cx="185.0" cy="68.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="185.0" y="72.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="112.0" cy="134.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="112.0" y="138.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="258.0" cy="134.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="258.0" y="138.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="76.0" cy="200.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="76.0" y="204.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="148.0" cy="200.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="148.0" y="204.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="222.0" cy="200.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="222.0" y="204.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="294.0" cy="200.0" r="15" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="294.0" y="204.0" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--bg)">黑</text>
<text x="185.0" y="246.0" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">至少含 2ᵇʰ - 1 = 7 个内部结点</text>
<text x="185.0" y="268.0" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong)">因此任意红黑树必有 n ≥ 2ᵇʰ - 1</text>
<line x1="480.3" y1="73.4" x2="494.7" y2="86.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="515.3" y1="105.4" x2="529.7" y2="118.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="550.3" y1="137.4" x2="564.7" y2="150.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="585.3" y1="169.4" x2="599.7" y2="182.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="620.3" y1="201.4" x2="634.7" y2="214.6" style="stroke:var(--line-strong);stroke-width:1.6"/>
<line x1="656.0" y1="232.7" x2="668.6" y2="242.6" style="stroke:var(--line-strong);stroke-width:1.4" stroke-dasharray="3 2"/>
<rect x="670.0" y="247.0" width="32" height="18" rx="5" style="fill:var(--surface-2);stroke:var(--fg-muted);stroke-width:1.3" stroke-dasharray="3 2"/><text x="686.0" y="260.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">NIL</text>
<circle cx="470.0" cy="64.0" r="14" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="470.0" y="67.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="505.0" cy="96.0" r="14" style="fill:var(--danger);stroke:var(--danger);stroke-width:1.8"/><text x="505.0" y="99.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--accent-fg)">红</text>
<circle cx="540.0" cy="128.0" r="14" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="540.0" y="131.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="575.0" cy="160.0" r="14" style="fill:var(--danger);stroke:var(--danger);stroke-width:1.8"/><text x="575.0" y="163.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--accent-fg)">红</text>
<circle cx="610.0" cy="192.0" r="14" style="fill:var(--fg);stroke:var(--fg);stroke-width:1.8"/><text x="610.0" y="195.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--bg)">黑</text>
<circle cx="645.0" cy="224.0" r="14" style="fill:var(--danger);stroke:var(--danger);stroke-width:1.8"/><text x="645.0" y="227.8" text-anchor="middle" font-size="10.5" font-weight="600" style="fill:var(--accent-fg)">红</text>
<text x="620.0" y="92.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--fg)">黑高 bh = 3</text>
<text x="620.0" y="114.0" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--danger)">最多插 3 个红</text>
<text x="620.0" y="136.0" text-anchor="start" font-size="12" font-weight="700" style="fill:var(--accent-strong)">树高 h ≤ 2bh</text>
<text x="570.0" y="274.0" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong)">联立消去 bh：h ≤ 2 log₂(n + 1)</text>
</svg>

#### 典型例题拆解

> **例题 15（红黑树最大黑高与最大树高）**：一棵含有 20 个内部结点的红黑树，其黑高最大可能是多少？树高最大可能是多少？

**解析**：先求最大黑高。由 $2^{bh} - 1 \le 20 \Rightarrow 2^{bh} \le 21$，解得 **$bh_{\max} = 4$**（$bh = 4$ 至少需 15 个结点，$bh = 5$ 至少需 31 个结点）。

再求精确最大树高。松弛上界公式 $2\log_2(20 + 1) \approx 8.78$ 给出的仅是理论宽松界，实际上高度为 7 的合法红黑树最少需要 22 个内部结点（见下方精确对照表），20 个结点无法达到第 7 层。而取 $bh = 3$ 时仅需 14 个结点即可构造高度为 6 的合法红黑树，余下 6 个结点可填入浅层空位，因此精确最大树高为 **6**。

> [!TIP]
> **红黑树按高度查最少内部结点数（精确界）**
> 考察一般理论界时直接给出 $h \le 2\log_2(n + 1)$。若针对具体小规模 $n$ 求**精确最大高度**，可对照合法红黑树（根为黑）达到高度 $h$ 所需的最少内部结点数：
>
> | 树高 $h$ | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
> | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
> | **最少内部结点数** | **1** | **2** | **4** | **6** | **10** | **14** | **22** | **30** |
>
> 其规律简洁明了：偶数高度 $h = 2k$ 最少需要 $2^{k+1} - 2$ 个结点，奇数高度 $h = 2k + 1$（$k \ge 1$）最少需要 $3 \cdot 2^k - 2$ 个结点。

### 6.4 $m$ 阶 B 树与 B+ 树

B 树与 B+ 树的分裂合并细节见[B 树：把树压矮一点](/posts/post-20261030-b-tree/)与[B+ 树：把数据都放到叶子上](/posts/post-20261031-b-plus-tree/)。计算题高频聚焦于单结点关键字/子树范围，以及给定阶数 $m$ 与关键字总数 $n$ 反推树高上下界。

:::memo m 阶 B 树与 B+ 树

**单结点关键字数与分叉数范围**（408 与严蔚敏教材口径）：

| 结构与结点位置 | 关键字个数范围 | 分叉（子树）个数范围 |
| :--- | :---: | :---: |
| **B 树：根结点**（树高 $\ge 2$） | $[1,\; m - 1]$ | $[2,\; m]$ |
| **B 树：非根内部结点** | $[\lceil m/2 \rceil - 1,\; m - 1]$ | $[\lceil m/2 \rceil,\; m]$ |
| **B+ 树：根结点**（树高 $\ge 2$） | $[2,\; m]$ | $[2,\; m]$ |
| **B+ 树：非根结点** | $[\lceil m/2 \rceil,\; m]$ | $[\lceil m/2 \rceil,\; m]$ |

**含 $n$ 个关键字的 $m$ 阶 B 树核心公式**（树高 $h$ 不计外部失败结点层）：

- **失败结点守恒**：外部失败结点（叶结点下方的空指针）总数恒等于 **$n + 1$**。
- **树高上下界公式**：

  $$
  \lceil \log_m(n + 1) \rceil \le h \le \left\lfloor \log_{\lceil m/2 \rceil}\!\left(\frac{n + 1}{2}\right) \right\rfloor + 1
  $$

- **固定树高 $h$ 时的关键字总数极值**：最多 $n_{\max} = m^h - 1$，最少 $n_{\min} = 2 \cdot \lceil m/2 \rceil^{h-1} - 1$。

:::

#### 原理推导与图解

推导 B 树最大高度无需死记括号形式，借道**第 $h + 1$ 层的外部失败结点**即可两步导出。

首先，整棵 B 树中的 $n$ 个有序关键字将实数轴划分为 **$n + 1$ 个互不相交的开区间**，任何一次查找失败必定落入这 $n + 1$ 个区间之一，因此外部失败结点总数恒等于 $n + 1$。

随后考虑使树高达到最大的“最少分叉形态”，令 $k = \lceil m / 2 \rceil$，逐层统计结点下界：
- 第 1 层（根）：至少 1 个结点，至少伸出 2 棵子树。
- 第 2 层：至少 2 个结点，每个结点至少伸出 $k$ 棵子树。
- 第 3 层：至少 $2k$ 个结点。
- 第 $h + 1$ 层（外部失败结点层）：至少 **$2k^{h-1}$** 个失败结点。

联立失败结点总数 $n + 1$，立即得到：

$$
n + 1 \ge 2 \cdot \lceil m/2 \rceil^{h-1} \implies \frac{n + 1}{2} \ge \lceil m/2 \rceil^{h-1}
$$

两边取以 $\lceil m/2 \rceil$ 为底的对数并移项，即得 $h \le \log_{\lceil m/2 \rceil}\!\left(\frac{n + 1}{2}\right) + 1$。

<svg viewBox="0 0 820 308" width="100%" role="img" aria-label="m 阶 B 树最少分叉结点分布与通过失败结点推导最大树高原理图" style="max-width:820px;height:auto;margin:1.25rem auto;display:block">
<text x="380.0" y="22.0" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">m = 5 阶 B 树最少分叉形态（k = ⌈m/2⌉ = 3 叉）：由失败结点推导最大树高</text>
<rect x="317.0" y="49.0" width="36" height="26" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="335.0" y="66.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<text x="636.0" y="66.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">第 1 层：至少 1 结点</text>
<line x1="335.0" y1="75.0" x2="185.0" y2="117.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<rect x="158.0" y="117.0" width="54" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/>
<text x="171.5" y="134.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="185.0" y1="117.0" x2="185.0" y2="143.0" style="stroke:var(--accent);stroke-width:1.1"/>
<text x="198.5" y="134.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="335.0" y1="75.0" x2="485.0" y2="117.0" style="stroke:var(--line-strong);stroke-width:1.6"/>
<rect x="458.0" y="117.0" width="54" height="26" rx="6" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/>
<text x="471.5" y="134.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="485.0" y1="117.0" x2="485.0" y2="143.0" style="stroke:var(--accent);stroke-width:1.1"/>
<text x="498.5" y="134.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<text x="636.0" y="134.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">第 2 层：至少 2 结点</text>
<line x1="185.0" y1="143.0" x2="85.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="62.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="73.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="85.0" y1="185.0" x2="85.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="96.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="185.0" y1="143.0" x2="185.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="162.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="173.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="185.0" y1="185.0" x2="185.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="196.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="185.0" y1="143.0" x2="285.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="262.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="273.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="285.0" y1="185.0" x2="285.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="296.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="485.0" y1="143.0" x2="385.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="362.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="373.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="385.0" y1="185.0" x2="385.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="396.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="485.0" y1="143.0" x2="485.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="462.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="473.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="485.0" y1="185.0" x2="485.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="496.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="485.0" y1="143.0" x2="585.0" y2="185.0" style="stroke:var(--line-strong);stroke-width:1.4"/>
<rect x="562.0" y="185.0" width="46" height="26" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.6"/>
<text x="573.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<line x1="585.0" y1="185.0" x2="585.0" y2="211.0" style="stroke:var(--line-strong);stroke-width:1.1"/>
<text x="596.5" y="202.5" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg)">K</text>
<text x="636.0" y="202.0" text-anchor="start" font-size="11.5" font-weight="500" style="fill:var(--fg-muted)">第 3 层：2×3 = 6 结点</text>
<line x1="85.0" y1="211.0" x2="68.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="62.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="85.0" y1="211.0" x2="85.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="79.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="85.0" y1="211.0" x2="102.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="96.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="185.0" y1="211.0" x2="168.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="162.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="185.0" y1="211.0" x2="185.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="179.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="185.0" y1="211.0" x2="202.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="196.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="285.0" y1="211.0" x2="268.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="262.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="285.0" y1="211.0" x2="285.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="279.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="285.0" y1="211.0" x2="302.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="296.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="385.0" y1="211.0" x2="368.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="362.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="385.0" y1="211.0" x2="385.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="379.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="385.0" y1="211.0" x2="402.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="396.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="485.0" y1="211.0" x2="468.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="462.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="485.0" y1="211.0" x2="485.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="479.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="485.0" y1="211.0" x2="502.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="496.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="585.0" y1="211.0" x2="568.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="562.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="585.0" y1="211.0" x2="585.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="579.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<line x1="585.0" y1="211.0" x2="602.0" y2="246.0" style="stroke:var(--warning);stroke-width:1.1" stroke-dasharray="2 2"/>
<rect x="596.5" y="246" width="11" height="12" rx="2.5" style="fill:var(--surface-2);stroke:var(--warning);stroke-width:1.2"/>
<text x="636.0" y="256.0" text-anchor="start" font-size="11.5" font-weight="700" style="fill:var(--warning)">第 4 层：2×3² = 18 失败点</text>
<text x="410.0" y="290.0" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong)">守恒桥梁：总失败结点数 = 关键字总数 n + 1 ≥ 2 · ⌈m/2⌉ʰ⁻¹  ⇒  h ≤ log_⌈m/2⌉((n+1)/2) + 1</text>
</svg>

最小高度的推导同样直接：每个结点均放满 $m - 1$ 个关键字与 $m$ 棵子树时，第 $h + 1$ 层至多有 $m^h$ 个失败结点，故 $n + 1 \le m^h$，取对数并向上取整即得 $h_{\min} = \lceil \log_m(n + 1) \rceil$。

#### 典型例题拆解

> **例题 16（B 树高度范围计算）**：一棵 5 阶 B 树（$m = 5$）共有 53 个关键字，求该 B 树的最小高度与最大高度。

**解析**：先算出最小分叉数 $k = \lceil 5 / 2 \rceil = 3$。
- **最小高度**：检查 $5^h - 1 \ge 53$。因为 $5^2 - 1 = 24 < 53$ 且 $5^3 - 1 = 124 \ge 53$，故 $h_{\min} = \mathbf{3}$。
- **最大高度**：代入失败结点不等式 $2 \cdot 3^{h-1} \le 53 + 1 = 54 \Rightarrow 3^{h-1} \le 27 = 3^3 \Rightarrow h - 1 \le 3$，解得 $h_{\max} = \mathbf{4}$。实战中直接用不等式 $2 \cdot k^{h-1} \le n + 1$ 试代整数 $h$，往往比直接计算对数更稳妥。

> [!WARNING]
> **易错提示**
> 1. **确认树高是否计入失败结点层**：408 默认**不计入**外部失败结点层。若具体题目明确说明计入失败结点层，将所得 $h$ 加 1 即可。
> 2. **B 树根结点的下限例外**：非根内部结点至少含 $\lceil m/2 \rceil - 1$ 个关键字，而根结点只要树非空，最少允许仅含 **1 个关键字**。

---

## 7. 高频概念辨析与反例速查

除定量计算外，概念判断中的细微措辞同样是常见失分点。下表集中汇总了树形结构最易混淆的 11 个高频命题及其判定依据。

| 高频命题 | 结论 | 核心依据或反例 |
| :--- | :---: | :--- |
| **二叉树是一般树的特殊情形** | **×** | 二叉树允许为空且严格区分左右子树次序（即使仅有单个孩子也分左右），一般树（非空，单孩子不分左右）与它属于两种独立定义 |
| **度为 2 的有序树就是二叉树** | **×** | 同上：度为 2 的有序树至少包含 3 个结点（必存在度为 2 的结点），且单孩子结点不区分左右 |
| **完全二叉树中，若一个结点没有左子女，则它一定是叶结点** | **√** | 完全二叉树按层从左至右连续排布，不可能跳过左孩子直接生成右孩子 |
| **树中任意两个结点一定存在最近共同祖先** | **√** | 树连通且无环，任意两结点向上追溯最坏情况下会在根结点汇合（注意：森林不具备此性质） |
| **满二叉树一定是完全二叉树，反之不成立** | **√** | 满二叉树是完全二叉树各层全满的特例，而完全二叉树允许最底层右侧存在空缺 |
| **哈夫曼树一定是完全二叉树** | **×** | 反例：权值 $\{1, 2, 4, 8\}$ 构造出的哈夫曼树呈单侧倾斜链状，只保证无度为 1 的结点 |
| **哈夫曼树中两个权值最小的结点一定是兄弟结点** | **√** | 权值互异时，贪心构造首步必将权值最小的两个叶子合并为同一父结点的左右孩子（存在并列最小值时，其中必有一对互为兄弟） |
| **哈夫曼树中任一非叶结点的权值不小于下一层任一结点的权值** | **√** | 非负权值条件下，贪心合并按权值从小到大逐次向上推进，层次越浅权值越大 |
| **只有右子女没有左子女的二叉树，先序和后序结果相同** | **×** | 全右偏二叉树的先序与**中序**相同，而先序与后序**正好相反** |
| **由先序序列和后序序列可以唯一确定一棵二叉树** | **×** | 无法区分单孩子的左右方向，必须结合**中序序列**（或给出空结点占位标记）方可唯一还原 |
| **B 树的所有叶结点（以及外部失败结点）一定在同一层** | **√** | B 树是绝对平衡的多路查找树，根到任意叶结点的路径长度完全一致 |

---

## 附录：公式速查总表

临近复习收尾时，可对照下表自顶向下逐条过一遍，确认每一条公式都能通过右栏的推导线索还原出来。

| 问题类型 | 核心公式或结论 | 推导依据 |
| :--- | :--- | :--- |
| 一般树点边度守恒 | $n = \sum n_i,\quad n - 1 = \sum i \cdot n_i$ | 除根外每个结点恰有 1 条入边 |
| 一般 $m$ 叉树叶子数 | $n_0 = 1 + n_2 + 2n_3 + \dots + (m - 1)n_m$ | 点式减边式，自动消去 $n_1$ |
| 二叉树叶子数 | $n_0 = n_2 + 1$ | 上式取 $m = 2$ |
| 链式存储空指针数 | 二叉链表 $n + 1$，$m$ 叉链表 $(m - 1)n + 1$ | 总槽位 $mn$ 减去 $n - 1$ 条实边 |
| 线索二叉树剩余空指针 | 中序恒为 2，先序与后序为 1 或 2 | 检查首尾结点对应指针是否已被孩子占用 |
| 满 $m$ 叉树层数与总数 | 第 $k$ 层 $m^{k-1}$，前 $h$ 层 $\dfrac{m^h - 1}{m - 1}$ | 等比数列，代入 $k = 1$ 校验指数 |
| $n$ 结点二叉树高度范围 | $\lfloor \log_2 n \rfloor + 1 \le h \le n$ | 最矮为完全二叉树，最高为单链 |
| 度为 $m$ 的树最大高度 | $n - m + 1$（$m$ 叉树仍为 $n$） | 度为 $m$ 至少须保留一个 $m$ 叉结点 |
| 完全二叉树 $n_1$ 与叶子数 | $n$ 奇 $n_1=0$，$n$ 偶 $n_1=1$，$n_0 = \lceil n/2 \rceil$ | 由 $n = 2n_2 + 1 + n_1$ 判奇偶 |
| 完全二叉树下标（从 1 起） | 父 $\lfloor i/2 \rfloor$，左 $2i$，右 $2i+1$，末非叶 $\lfloor n/2 \rfloor$ | 按层连续编号，层宽逐倍递增 |
| 森林点边树守恒 | $e = n - k$ | $k$ 棵树共有 $k$ 个无入边的根结点 |
| 森林转二叉树空指针 | 左空 $=$ 森林叶子数，右空 $=$ 非终端数 $+ 1$ | 无长子为叶，无右兄为各非叶末子加末树根 |
| $n$ 结点二叉树 / BST 种数 | $C_n = \frac{1}{n+1}\binom{2n}{n}$（前 5 项：1，2，5，14，42） | 等价于 $n$ 元素合法出栈序列数 |
| 先序与后序正好相反 | 仅有一个叶子结点（单链，$n_2 = 0$） | 存在度为 2 的结点则左右相对顺序不变 |
| 二叉哈夫曼树总结点数 | $n = 2n_0 - 1$（$n_1 = 0$） | 共执行 $n_0 - 1$ 次两两合并 |
| 哈夫曼树 WPL 速算 | $\text{WPL} = \sum w_i l_i =$ 所有非叶结点权值和 | 深度为 $l$ 的叶子在合并中被累加 $l$ 次 |
| $k$ 叉哈夫曼树补 0 虚叶 | $(n_0 - 1) \bmod (k - 1) = r \neq 0$ 时补 $k - 1 - r$ 个 | 每次 $k$ 合 1 净减 $k - 1$，虚叶最先合并 |
| AVL 树高 $h$ 最少结点数 | $N_h = N_{h-1} + N_{h-2} + 1$（1，2，4，7，12，20，33，54） | 根加左右最省子树 $T_{h-1}$ 与 $T_{h-2}$ |
| 红黑树黑高与树高界 | $2^{bh} - 1 \le n \le 2^{2bh} - 1$，$h \le 2\log_2(n + 1)$ | 全黑满树定下界，红黑交替定上界 |
| $m$ 阶 B 树树高范围 | $\lceil \log_m(n + 1) \rceil \le h \le \lfloor \log_{\lceil m/2 \rceil}\frac{n+1}{2} \rfloor + 1$ | 外部失败结点总数恒等于 $n + 1$ |
