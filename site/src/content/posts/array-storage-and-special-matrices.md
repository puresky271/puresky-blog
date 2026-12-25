---
title: '稀疏矩阵的压缩与运算优化（其零）：数组的顺序存储与特殊矩阵压缩'
description: '从多维数组为什么只采用顺序存储出发，推导任意上下界的行优先与列优先寻址公式并实现通用多维顺序数组，再用统一的“前驱元素计数法”打穿对称矩阵，上下三角矩阵与三对角矩阵的压缩存储实现及正反向下标核心公式。'
pubDate: 2026-12-14
category: technology
subcategory: 'data-structures'
tags: ['数组', '学习', '方法论']
series: '稀疏矩阵笔记'
seriesOrder: 1
---

在进入[《稀疏矩阵的压缩与运算优化（其一）：稀疏矩阵转置》](/posts/post-20261018/)的三元组顺序表之前，我们需要先把地基补齐：计算机究竟是怎样在一根一维的物理内存条上安放二维乃至多维数组的？当矩阵里出现成片的重复值或零元素时，我们又凭什么能把空间砍掉一半甚至降到线性规模，却依然保留 $O(1)$ 的随机读写能力？

很多人在复习数据结构第五章“数组与广义表”时，最头疼的就是铺天盖地的下标换算公式：一会儿行优先，一会儿列优先，一会儿矩阵下标从 $1$ 开始而一维数组从 $0$ 开始，正三角刚背熟又在倒梯形和三对角反推公式里差了一个 $1$。

其实整章内容从头到尾只做了一件事：**把多维坐标拉平为一维偏移量，靠“数目标元素前面已经排了多少个元素”直接算出内存落点**。本文作为稀疏矩阵系列的前置总纲（其零），从数组的顺序存储表示一路推演到四类特殊矩阵的压缩存储与双向公式，所有实现均给出完整的 **C++** 与 **Java** 双语可运行代码。

## 数组的存储结构与线性寻址

### 多维数组的本质与为什么不做链式存储

从逻辑结构上看，一维数组就是定长的线性表，而多维数组则是**线性表的递归扩展**。以 $m$ 行 $n$ 列的二维数组 $A_{m \times n}$ 为例，完全可以把它看作一张长度为 $m$ 的定长线性表，只不过表里的每一个“数据元素”本身又是一张长度为 $n$ 的一维数组：

$$A = (\alpha_0, \alpha_1, \dots, \alpha_{m-1}), \qquad \alpha_i = (a_{i,0}, a_{i,1}, \dots, a_{i,n-1})$$

在线性表，栈和队列的章节里，每一种结构都同时拥有“顺序存储”和“链式存储”两套实现，唯独到了数组这里，几乎所有编程语言和数据结构教材都**只采用顺序存储结构**，不给数组配链表指针。原因直接来自数组的操作契约：

1. **结构固定，不发生增删**：数组一旦初始化建立，它的维数和每一维的长度就彻底锁死。运行期只对已有位置做读取（`Value`）和修改（`Assign`），不存在插入一整行或删除某一个元素引发的批量搬移，链表“局部改指针免搬移”的优势在这里毫无用武之地。
2. **核心诉求是严格 $O(1)$ 随机存取**：如果用指针去串多维元素，不仅每个单元要额外背负指针开销，访问 $a_{i,j}$ 还得顺着链逐跳遍历，彻底丧失按坐标一步直达的能力。

物理内存本质上是一条按字节连续编号的一维长带，不存在真正的“二维平面内存”。要想把二维甚至更高维的数组塞进一维内存，就必须事先约定一套**拉平次序**。

### 二维数组的行优先与列优先寻址公式

把二维网格拆成一维长条，最自然的切法只有两种：

- **以行为主序（Row-Major Order，行优先）**：先存完第 $1$ 行的全部元素，紧接着存第 $2$ 行，第 $3$ 行，依此类推。C，C++，Java，Python（NumPy 默认）均采用行优先存储。
- **以列为主序（Column-Major Order，列优先）**：先存完第 $1$ 列的全部元素，紧接着存第 $2$ 列，第 $3$ 列，依此类推。Fortran，MATLAB，R 语言以及线性代数底层库 BLAS/LAPACK（基础线性代数与矩阵求解库）默认采用列优先存储。

<svg viewBox="0 0 760 356" width="100%" role="img" aria-label="二维数组 3 乘 4 网格按行优先与按列优先展开为一维连续内存的对比图，标出同一个元素 A(1,2) 在两种主序下分别落在线性偏移 6 和 7" style="max-width:760px;height:auto;margin:1.4rem auto;display:block">
  <defs>
    <marker id="s0-rm-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/>
    </marker>
    <marker id="s0-rm-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/>
    </marker>
  </defs>
  <g font-size="13" fill="currentColor">
    <text x="26" y="30" font-size="13" font-weight="600">逻辑视角：3 × 4 二维网格（0 起点）</text>
    <text x="296" y="30" font-size="13" font-weight="600">物理视角：一维连续内存条（定位目标元素 a₁,₂）</text>
    <text x="74" y="60" text-anchor="middle" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">j=0</text>
    <text x="124" y="60" text-anchor="middle" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">j=1</text>
    <text x="174" y="60" text-anchor="middle" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">j=2</text>
    <text x="224" y="60" text-anchor="middle" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">j=3</text>
    <text x="40" y="99" text-anchor="end" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">i=0</text>
    <text x="40" y="147" text-anchor="end" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">i=1</text>
    <text x="40" y="195" text-anchor="end" font-size="11.5" opacity="0.55" style="font-family:var(--font-mono)">i=2</text>
    <rect x="49" y="70" width="200" height="144" fill="none" style="stroke:var(--line-strong)"/>
    <line x1="99" y1="70" x2="99" y2="214" style="stroke:var(--line-strong)"/>
    <line x1="149" y1="70" x2="149" y2="214" style="stroke:var(--line-strong)"/>
    <line x1="199" y1="70" x2="199" y2="214" style="stroke:var(--line-strong)"/>
    <line x1="49" y1="118" x2="249" y2="118" style="stroke:var(--line-strong)"/>
    <line x1="49" y1="166" x2="249" y2="166" style="stroke:var(--line-strong)"/>
    <rect x="149" y="118" width="50" height="48" style="fill:var(--accent-soft);stroke:var(--accent)" stroke-width="2"/>
    <g text-anchor="middle" font-size="12.5" style="font-family:var(--font-mono)">
      <text x="74" y="99" opacity="0.75">a00</text>
      <text x="124" y="99" opacity="0.75">a01</text>
      <text x="174" y="99" opacity="0.75">a02</text>
      <text x="224" y="99" opacity="0.75">a03</text>
      <text x="74" y="147" opacity="0.75">a10</text>
      <text x="124" y="147" opacity="0.75">a11</text>
      <text x="174" y="147" font-weight="700" style="fill:var(--accent-strong)">a12</text>
      <text x="224" y="147" opacity="0.75">a13</text>
      <text x="74" y="195" opacity="0.75">a20</text>
      <text x="124" y="195" opacity="0.75">a21</text>
      <text x="174" y="195" opacity="0.75">a22</text>
      <text x="224" y="195" opacity="0.75">a23</text>
    </g>
    <text x="296" y="58" font-size="12.5" font-weight="600" style="fill:var(--accent-strong)">1. 按行优先：偏移 = i × n + j = 1 × 4 + 2 = 6</text>
    <line x1="298" y1="76" x2="438" y2="76" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <line x1="298" y1="76" x2="298" y2="83" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <line x1="438" y1="76" x2="438" y2="83" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <text x="368" y="71" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">跨过前 1 整行（4 格）</text>
    <line x1="444" y1="76" x2="510" y2="76" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <line x1="444" y1="76" x2="444" y2="83" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <line x1="510" y1="76" x2="510" y2="83" style="stroke:var(--accent)" stroke-opacity="0.65"/>
    <text x="477" y="71" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">+本行 2 格</text>
    <rect x="296" y="88" width="144" height="38" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="440" y="88" width="72" height="38" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="512" y="88" width="36" height="38" style="fill:var(--accent-soft);stroke:var(--accent)" stroke-width="2"/>
    <rect x="548" y="88" width="180" height="38" fill="none" style="stroke:var(--line-strong)"/>
    <g style="stroke:var(--line-strong)">
      <line x1="332" y1="88" x2="332" y2="126"/><line x1="368" y1="88" x2="368" y2="126"/><line x1="404" y1="88" x2="404" y2="126"/>
      <line x1="476" y1="88" x2="476" y2="126"/><line x1="584" y1="88" x2="584" y2="126"/><line x1="620" y1="88" x2="620" y2="126"/>
      <line x1="656" y1="88" x2="656" y2="126"/><line x1="692" y1="88" x2="692" y2="126"/>
    </g>
    <g text-anchor="middle" font-size="11" style="font-family:var(--font-mono)">
      <text x="314" y="111">a00</text><text x="350" y="111">a01</text><text x="386" y="111">a02</text><text x="422" y="111">a03</text>
      <text x="458" y="111">a10</text><text x="494" y="111">a11</text>
      <text x="530" y="111" font-weight="700" style="fill:var(--accent-strong)">a12</text>
      <text x="566" y="111" opacity="0.55">a13</text><text x="602" y="111" opacity="0.55">a20</text><text x="638" y="111" opacity="0.55">a21</text><text x="674" y="111" opacity="0.55">a22</text><text x="710" y="111" opacity="0.55">a23</text>
      <text x="314" y="142" font-size="10" opacity="0.45">0</text><text x="350" y="142" font-size="10" opacity="0.45">1</text><text x="386" y="142" font-size="10" opacity="0.45">2</text><text x="422" y="142" font-size="10" opacity="0.45">3</text>
      <text x="458" y="142" font-size="10" opacity="0.45">4</text><text x="494" y="142" font-size="10" opacity="0.45">5</text>
      <text x="530" y="142" font-size="10.5" font-weight="700" style="fill:var(--accent-strong)">6</text>
      <text x="566" y="142" font-size="10" opacity="0.45">7</text><text x="602" y="142" font-size="10" opacity="0.45">8</text><text x="638" y="142" font-size="10" opacity="0.45">9</text><text x="674" y="142" font-size="10" opacity="0.45">10</text><text x="710" y="142" font-size="10" opacity="0.45">11</text>
    </g>
    <text x="296" y="182" font-size="12.5" font-weight="600" style="fill:var(--success)">2. 按列优先：偏移 = j × m + i = 2 × 3 + 1 = 7</text>
    <line x1="298" y1="200" x2="510" y2="200" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <line x1="298" y1="200" x2="298" y2="207" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <line x1="510" y1="200" x2="510" y2="207" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <text x="404" y="195" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">跨过前 2 整列（2 × 3 = 6 格）</text>
    <line x1="514" y1="200" x2="546" y2="200" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <line x1="514" y1="200" x2="514" y2="207" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <line x1="546" y1="200" x2="546" y2="207" style="stroke:var(--success)" stroke-opacity="0.7"/>
    <text x="530" y="195" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">+1 格</text>
    <rect x="296" y="212" width="216" height="38" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="512" y="212" width="36" height="38" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="548" y="212" width="36" height="38" style="fill:color-mix(in oklab, var(--success) 16%, var(--surface));stroke:var(--success)" stroke-width="2"/>
    <rect x="584" y="212" width="144" height="38" fill="none" style="stroke:var(--line-strong)"/>
    <g style="stroke:var(--line-strong)">
      <line x1="332" y1="212" x2="332" y2="250"/><line x1="368" y1="212" x2="368" y2="250"/><line x1="404" y1="212" x2="404" y2="250"/>
      <line x1="440" y1="212" x2="440" y2="250"/><line x1="476" y1="212" x2="476" y2="250"/><line x1="620" y1="212" x2="620" y2="250"/>
      <line x1="656" y1="212" x2="656" y2="250"/><line x1="692" y1="212" x2="692" y2="250"/>
    </g>
    <g text-anchor="middle" font-size="11" style="font-family:var(--font-mono)">
      <text x="314" y="235">a00</text><text x="350" y="235">a10</text><text x="386" y="235">a20</text>
      <text x="422" y="235">a01</text><text x="458" y="235">a11</text><text x="494" y="235">a21</text>
      <text x="530" y="235">a02</text>
      <text x="566" y="235" font-weight="700" style="fill:var(--success)">a12</text>
      <text x="602" y="235" opacity="0.55">a22</text><text x="638" y="235" opacity="0.55">a03</text><text x="674" y="235" opacity="0.55">a13</text><text x="710" y="235" opacity="0.55">a23</text>
      <text x="314" y="266" font-size="10" opacity="0.45">0</text><text x="350" y="266" font-size="10" opacity="0.45">1</text><text x="386" y="266" font-size="10" opacity="0.45">2</text><text x="422" y="266" font-size="10" opacity="0.45">3</text>
      <text x="458" y="266" font-size="10" opacity="0.45">4</text><text x="494" y="266" font-size="10" opacity="0.45">5</text><text x="530" y="266" font-size="10" opacity="0.45">6</text>
      <text x="566" y="266" font-size="10.5" font-weight="700" style="fill:var(--success)">7</text>
      <text x="602" y="266" font-size="10" opacity="0.45">8</text><text x="638" y="266" font-size="10" opacity="0.45">9</text><text x="674" y="266" font-size="10" opacity="0.45">10</text><text x="710" y="266" font-size="10" opacity="0.45">11</text>
    </g>
    <path d="M199 134 C 248 118, 268 107, 290 107" fill="none" style="stroke:var(--accent)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#s0-rm-acc)"/>
    <path d="M199 152 C 248 184, 268 231, 290 231" fill="none" style="stroke:var(--success)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#s0-rm-suc)"/>
    <text x="26" y="308" font-size="12.5" style="fill:var(--fg-muted)">行优先把每一行切成长度为 n=4 的连续片段依次拼接，找 (i, j) 就是先跨过 i 整行，再往右走 j 格。</text>
    <text x="26" y="332" font-size="12.5" style="fill:var(--fg-muted)">列优先把每一列切成长度为 m=3 的连续片段依次拼接，找 (i, j) 则是先跨过 j 整列，再往下走 i 格。</text>
  </g>
</svg>

在考试与部分通用教材中，数组的每一维未必固定从 $0$ 或 $1$ 起算，而是允许指定**任意上下界** $A[l_1..u_1][l_2..u_2]$（例如 `A[-2..5][1..6]`）。此时先算出该矩阵的实际行数 $m = u_1 - l_1 + 1$ 与实际列数 $n = u_2 - l_2 + 1$，再用“目标下标减去起始下界”即可自然兼容 $0$ 起点，$1$ 起点乃至负数起点：

- **按行优先**访问 $A[i][j]$ 时，排在它前面的有 $(i - l_1)$ 整行（每行 $n$ 个元素），外加当前第 $i$ 行里排在它前面的 $(j - l_2)$ 个元素。设每个元素占 $L$ 个存储单元，起始地址为 $\text{LOC}(l_1, l_2)$，则：

  $$\text{LOC}(i, j) = \text{LOC}(l_1, l_2) + \big[(i - l_1) \times n + (j - l_2)\big] \times L$$

- **按列优先**访问 $A[i][j]$ 时，排在它前面的有 $(j - l_2)$ 整列（每列 $m$ 个元素），外加当前第 $j$ 列里排在它前面的 $(i - l_1)$ 个元素，因此：

  $$\text{LOC}(i, j) = \text{LOC}(l_1, l_2) + \big[(j - l_2) \times m + (i - l_1)\big] \times L$$

把 $(l_1, l_2) = (1, 1)$ 或 $(l_1, l_2) = (0, 0)$ 代入上式，就能立刻退化出熟悉的 $1$ 起点公式与 $0$ 起点公式，完全不必死记三套独立式子。

### 推广到 n 维数组的通用映像函数

继续往高维走。假设有一个 $0$ 起点的 $d$ 维数组，各维长度（维界）依次为 $b_0, b_1, \dots, b_{d-1}$。以三维数组 $A[b_0][b_1][b_2]$（可想象成 $b_0$ 页，每页 $b_1$ 行，每行 $b_2$ 列）按行优先（字典序优先，越靠右的下标变化越快）存放为例：

- 第 $0$ 维下标 $j_0$ 每加 $1$，相当于翻过整整一页，需要跳过 $b_1 \times b_2$ 个元素
- 第 $1$ 维下标 $j_1$ 每加 $1$，相当于在本页内跨过一整行，需要跳过 $b_2$ 个元素
- 第 $2$ 维下标 $j_2$ 每加 $1$，只在本行内移动 $1$ 个元素

由此直接推广到任意 $d$ 维数组：给定下标 $(j_0, j_1, \dots, j_{d-1})$，它相对于首元素 $\text{LOC}(0, 0, \dots, 0)$ 的元素线性偏移量是一个标准的线性组合，称为数组的**映像函数（Mapping Function）**：

$$\text{offset}(j_0, j_1, \dots, j_{d-1}) = \sum_{t=0}^{d-1} c_t \cdot j_t, \qquad \text{LOC}(j_0, \dots, j_{d-1}) = \text{LOC}(0, \dots, 0) + \text{offset} \times L$$

其中 $c_t$ 表示**第 $t$ 维下标每递增 $1$ 所跨越的元素个数**（即步长常量）。它只需在数组初始化时从最后一维往前做一次后缀连乘预计算：

$$c_{d-1} = 1, \qquad c_t = b_{t+1} \times c_{t+1} \quad (0 \le t \le d - 2)$$

若题目要求直接把单元素字节数 $L$ 乘进步长常量里，只需把末项初值换成 $c_{d-1} = L$，递推式 $c_t = b_{t+1} \times c_{t+1}$ 原封不动。由于初始化完成后 $c_0 \dots c_{d-1}$ 全部是现成的常数，后续任意一次 $d$ 维坐标寻址都只需要做 $d$ 次乘法和 $d - 1$ 次加法，严格在 $O(1)$ 时间内（视维数 $d$ 为固定常数）算出物理地址。

:::memo 一维，二维与多维数组顺序寻址公式

- **一维数组** $A[l..u]$：$\text{LOC}(i) = \text{LOC}(l) + (i - l) \times L$
- **二维数组** $A[l_1..u_1][l_2..u_2]$（行数 $m = u_1 - l_1 + 1$，列数 $n = u_2 - l_2 + 1$）：
  - **按行优先**：$\text{LOC}(i, j) = \text{LOC}(l_1, l_2) + \big[(i - l_1)n + (j - l_2)\big] \times L$（$1$ 起点即 $[(i-1)n + (j-1)]L$，$0$ 起点即 $(in + j)L$）
  - **按列优先**：$\text{LOC}(i, j) = \text{LOC}(l_1, l_2) + \big[(j - l_2)m + (i - l_1)\big] \times L$（$1$ 起点即 $[(j-1)m + (i-1)]L$，$0$ 起点即 $(jm + i)L$）
- **$d$ 维数组通用映像函数**（各维长度 $b_0 \dots b_{d-1}$，任意下界 $l_0 \dots l_{d-1}$）：

  $$\text{LOC}(j_0, \dots, j_{d-1}) = \text{LOC}(l_0, \dots, l_{d-1}) + \left(\sum_{t=0}^{d-1} c_t (j_t - l_t)\right) \times L, \quad c_{d-1} = 1,\ c_t = b_{t+1} c_{t+1}$$

:::

## 数组的顺序表示和实现

有了上面的映像函数，我们就可以在代码层面完整落地数据结构教材里经典的**通用多维顺序数组 ADT（抽象数据类型）**。不管用户声明的是二维，三维还是五维数组，底层的数据结构表示都统一只维护四个核心成员：

1. `base`：真正存放全体数据元素的一维连续内存空间，总容量为 $\prod_{t=0}^{d-1} b_t$
2. `dim`：数组的维数 $d$
3. `bounds`：长度为 $d$ 的维界数组，记录每一维的合法上界长度 $b_t$，每次存取时用于越界检查
4. `constants`：长度为 $d$ 的映像函数常量数组，预存各维跨度步长 $c_t$，每次定位时与传入坐标做内积

<svg viewBox="0 0 780 356" width="100%" role="img" aria-label="通用多维顺序数组 SeqArray 的内部结构与寻址机制：以三维数组 A[2][3][4] 访问 A(1,2,1) 为例，展示 bounds 递推生成 constants 步长 [12, 4, 1] 并与坐标做内积得到线性偏移 21" style="max-width:780px;height:auto;margin:1.4rem auto;display:block">
  <defs>
    <marker id="s0-nd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/>
    </marker>
  </defs>
  <g font-size="13" fill="currentColor">
    <text x="16" y="34" font-size="13.5" font-weight="600">SeqArray 控制块（A[2][3][4]）</text>
    <line x1="16" y1="46" x2="240" y2="46" style="stroke:var(--line);stroke-width:1"/>
    <text x="16" y="72" font-size="12.5" style="font-family:var(--font-mono)">dim       = 3</text>
    <text x="16" y="98" font-size="12.5" style="font-family:var(--font-mono)">bounds    = [2, 3, 4]</text>
    <text x="16" y="124" font-size="12.5" font-weight="600" style="fill:var(--accent-strong);font-family:var(--font-mono)">constants = [12, 4, 1]</text>
    <text x="16" y="150" font-size="12.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">base      → 24 格连续内存</text>
    <line x1="256" y1="16" x2="256" y2="174" style="stroke:var(--line);stroke-width:1"/>
    <text x="276" y="34" font-size="13" font-weight="600">步骤一：自右向左后缀连乘预计算步长</text>
    <rect x="276" y="48" width="136" height="32" rx="6" style="fill:var(--surface);stroke:var(--line-strong)"/>
    <text x="344" y="69" text-anchor="middle" font-size="12" style="font-family:var(--font-mono)">c2 = 1</text>
    <rect x="436" y="48" width="144" height="32" rx="6" style="fill:var(--surface);stroke:var(--line-strong)"/>
    <text x="508" y="69" text-anchor="middle" font-size="12" style="font-family:var(--font-mono)">c1 = b2·c2 = 4</text>
    <rect x="604" y="48" width="152" height="32" rx="6" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <text x="680" y="69" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--accent-strong);font-family:var(--font-mono)">c0 = b1·c1 = 12</text>
    <line x1="412" y1="64" x2="432" y2="64" style="stroke:var(--accent)" stroke-width="1.5" marker-end="url(#s0-nd-arrow)"/>
    <line x1="580" y1="64" x2="600" y2="64" style="stroke:var(--accent)" stroke-width="1.5" marker-end="url(#s0-nd-arrow)"/>
    <text x="276" y="108" font-size="13" font-weight="600">步骤二：访问 A(1, 2, 1) 时做坐标与步长内积</text>
    <rect x="276" y="120" width="480" height="36" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
    <text x="516" y="143" text-anchor="middle" font-size="13" font-weight="600" style="font-family:var(--font-mono)">offset = 1 × 12 + 2 × 4 + 1 × 1 = 12 + 8 + 1 = 21</text>
    <line x1="0" y1="184" x2="780" y2="184" style="stroke:var(--line);stroke-width:1"/>
    <text x="24" y="210" font-size="12" style="fill:var(--fg-muted)">一维物理内存 base[0..23]（共 2 页 × 3 行 × 4 列 = 24 格）：</text>
    <line x1="26" y1="242" x2="370" y2="242" stroke="currentColor" stroke-opacity="0.4"/>
    <text x="198" y="234" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">第 0 页（base[0..11]，共 12 格）</text>
    <line x1="378" y1="242" x2="718" y2="242" style="stroke:var(--accent)" stroke-opacity="0.7"/>
    <text x="504" y="234" text-anchor="middle" font-size="11" style="fill:var(--accent-strong)">第 1 页（base[12..23]：行0 / 行1 / 行2）</text>
    <rect x="24" y="250" width="348" height="36" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="372" y="250" width="232" height="36" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
    <rect x="604" y="250" width="29" height="36" fill="none" style="stroke:var(--line-strong)"/>
    <rect x="633" y="250" width="29" height="36" style="fill:var(--accent-soft);stroke:var(--accent)" stroke-width="2"/>
    <rect x="662" y="250" width="58" height="36" fill="none" style="stroke:var(--line-strong)"/>
    <g style="stroke:var(--line-strong)" stroke-opacity="0.7">
      <line x1="53" y1="250" x2="53" y2="286"/><line x1="82" y1="250" x2="82" y2="286"/><line x1="111" y1="250" x2="111" y2="286"/>
      <line x1="140" y1="250" x2="140" y2="286"/><line x1="169" y1="250" x2="169" y2="286"/><line x1="198" y1="250" x2="198" y2="286"/>
      <line x1="227" y1="250" x2="227" y2="286"/><line x1="256" y1="250" x2="256" y2="286"/><line x1="285" y1="250" x2="285" y2="286"/>
      <line x1="314" y1="250" x2="314" y2="286"/><line x1="343" y1="250" x2="343" y2="286"/>
      <line x1="401" y1="250" x2="401" y2="286"/><line x1="430" y1="250" x2="430" y2="286"/><line x1="459" y1="250" x2="459" y2="286"/>
      <line x1="488" y1="250" x2="488" y2="286"/><line x1="517" y1="250" x2="517" y2="286"/><line x1="546" y1="250" x2="546" y2="286"/>
      <line x1="575" y1="250" x2="575" y2="286"/><line x1="691" y1="250" x2="691" y2="286"/>
    </g>
    <rect x="227" y="250" width="29" height="36" style="fill:var(--surface);stroke:var(--line-strong)"/>
    <text x="241.5" y="273" text-anchor="middle" font-size="11.5" font-weight="600" style="font-family:var(--font-mono)">19</text>
    <text x="647.5" y="273" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">42</text>
    <g text-anchor="middle" font-size="10" style="font-family:var(--font-mono)">
      <text x="38.5" y="301" opacity="0.45">0</text>
      <text x="241.5" y="301" opacity="0.7">7</text>
      <text x="357.5" y="301" opacity="0.45">11</text>
      <text x="386.5" y="301" opacity="0.55">12</text>
      <text x="502.5" y="301" opacity="0.55">16</text>
      <text x="618.5" y="301" opacity="0.55">20</text>
      <text x="647.5" y="301" font-weight="700" style="fill:var(--accent-strong)">21</text>
      <text x="705.5" y="301" opacity="0.45">23</text>
    </g>
    <path d="M647.5 156 L 647.5 244" fill="none" style="stroke:var(--accent)" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#s0-nd-arrow)"/>
    <text x="24" y="334" font-size="12.5" style="fill:var(--fg-muted)">constants 只在构造时算一次：之后每次 locate 只需把各维下标与对应步长相乘累加，直接命中 base[21]。</text>
  </g>
</svg>

下面用 C++ 的 `std::initializer_list` 与 Java 的 `int...` 可变参数，把这套支持任意维数的顺序数组完整写出来，并用上图的三维数组 $A[2][3][4]$ 验证线性偏移量：

:::tabs
```cpp
// seq_array_demo.cpp：通用多维数组的顺序存储表示与实现
#include <initializer_list>
#include <iostream>
#include <stdexcept>
#include <vector>

class SeqArray {
private:
    std::vector<int> base;      // 连续一维内存空间
    int dim;                    // 数组维数
    std::vector<int> bounds;    // 各维长度 b_0, b_1, ..., b_{dim-1}
    std::vector<int> constants; // 映像函数步长常量 c_0, c_1, ..., c_{dim-1}

    // 由多维下标计算一维线性偏移量：offset = sum(constants[t] * idx[t])
    int locate(std::initializer_list<int> indices) const {
        if (static_cast<int>(indices.size()) != dim) {
            throw std::invalid_argument("下标维数与数组定义不匹配");
        }
        int offset = 0;
        int t = 0;
        for (int idx : indices) {
            if (idx < 0 || idx >= bounds[t]) {
                throw std::out_of_range("数组下标越界");
            }
            offset += constants[t] * idx;
            t++;
        }
        return offset;
    }

public:
    // 初始化多维数组并预计算各维步长常量
    SeqArray(std::initializer_list<int> dims)
        : dim(static_cast<int>(dims.size())), bounds(dims), constants(dim, 1) {
        if (dim <= 0) {
            throw std::invalid_argument("数组维数必须为正整数");
        }
        int totalElements = 1;
        for (int b : bounds) {
            if (b <= 0) throw std::invalid_argument("各维长度必须为正整数");
            totalElements *= b;
        }
        base.assign(totalElements, 0);

        // 从最后一维向前递推步长：c_{dim-1} = 1, c_t = b_{t+1} * c_{t+1}
        for (int t = dim - 2; t >= 0; t--) {
            constants[t] = bounds[t + 1] * constants[t + 1];
        }
    }

    void assign(std::initializer_list<int> indices, int val) {
        base[locate(indices)] = val;
    }

    int value(std::initializer_list<int> indices) const {
        return base[locate(indices)];
    }

    int offsetOf(std::initializer_list<int> indices) const {
        return locate(indices);
    }

    void printMeta() const {
        std::cout << "维数 dim = " << dim << "，总容量 = " << base.size() << "\n";
        std::cout << "维界 bounds    = [";
        for (int t = 0; t < dim; t++) {
            std::cout << bounds[t] << (t + 1 < dim ? ", " : "");
        }
        std::cout << "]\n步长 constants = [";
        for (int t = 0; t < dim; t++) {
            std::cout << constants[t] << (t + 1 < dim ? ", " : "");
        }
        std::cout << "]\n";
    }
};

int main() {
    // 构造三维数组 A[2][3][4]：2 页，每页 3 行 4 列
    SeqArray A({2, 3, 4});
    A.printMeta();

    A.assign({0, 1, 3}, 19);
    A.assign({1, 2, 1}, 42);

    std::cout << "A(0, 1, 3) 线性偏移 = " << A.offsetOf({0, 1, 3})
              << "，读取值 = " << A.value({0, 1, 3}) << "\n";
    std::cout << "A(1, 2, 1) 线性偏移 = " << A.offsetOf({1, 2, 1})
              << "，读取值 = " << A.value({1, 2, 1}) << "\n";
    return 0;
}
```

```java
// SeqArrayDemo.java：通用多维数组的顺序存储表示与实现
import java.util.Arrays;

class SeqArray {
    private final int[] base;      // 连续一维内存空间
    private final int dim;         // 数组维数
    private final int[] bounds;    // 各维长度 b_0, b_1, ..., b_{dim-1}
    private final int[] constants; // 映像函数步长常量 c_0, c_1, ..., c_{dim-1}

    public SeqArray(int... dims) {
        if (dims == null || dims.length == 0) {
            throw new IllegalArgumentException("数组维数必须为正整数");
        }
        this.dim = dims.length;
        this.bounds = dims.clone();
        this.constants = new int[dim];

        int totalElements = 1;
        for (int b : bounds) {
            if (b <= 0) throw new IllegalArgumentException("各维长度必须为正整数");
            totalElements *= b;
        }
        this.base = new int[totalElements];

        // 从最后一维向前递推步长：c_{dim-1} = 1, c_t = b_{t+1} * c_{t+1}
        constants[dim - 1] = 1;
        for (int t = dim - 2; t >= 0; t--) {
            constants[t] = bounds[t + 1] * constants[t + 1];
        }
    }

    // 由多维下标计算一维线性偏移量：offset = sum(constants[t] * indices[t])
    public int offsetOf(int... indices) {
        if (indices.length != dim) {
            throw new IllegalArgumentException("下标维数与数组定义不匹配");
        }
        int offset = 0;
        for (int t = 0; t < dim; t++) {
            if (indices[t] < 0 || indices[t] >= bounds[t]) {
                throw new IndexOutOfBoundsException("数组下标越界");
            }
            offset += constants[t] * indices[t];
        }
        return offset;
    }

    public void assign(int val, int... indices) {
        base[offsetOf(indices)] = val;
    }

    public int value(int... indices) {
        return base[offsetOf(indices)];
    }

    public void printMeta() {
        System.out.println("维数 dim = " + dim + "，总容量 = " + base.length);
        System.out.println("维界 bounds    = " + Arrays.toString(bounds));
        System.out.println("步长 constants = " + Arrays.toString(constants));
    }
}

public class SeqArrayDemo {
    public static void main(String[] args) {
        // 构造三维数组 A[2][3][4]：2 页，每页 3 行 4 列
        SeqArray A = new SeqArray(2, 3, 4);
        A.printMeta();

        A.assign(19, 0, 1, 3);
        A.assign(42, 1, 2, 1);

        System.out.println("A(0, 1, 3) 线性偏移 = " + A.offsetOf(0, 1, 3)
                + "，读取值 = " + A.value(0, 1, 3));
        System.out.println("A(1, 2, 1) 线性偏移 = " + A.offsetOf(1, 2, 1)
                + "，读取值 = " + A.value(1, 2, 1));
    }
}
```
:::

运行结果：

```text
维数 dim = 3，总容量 = 24
维界 bounds    = [2, 3, 4]
步长 constants = [12, 4, 1]
A(0, 1, 3) 线性偏移 = 7，读取值 = 19
A(1, 2, 1) 线性偏移 = 21，读取值 = 42
```

> [!NOTE]
> **Java 原生 `int[][]` 与真正连续二维数组的一点区别。**
> C 与 C++ 中的静态多维数组 `int a[2][3][4]` 在内存里就是上面这种严格单块连续排布，而 Java 原生的 `int[][]` 本质是“装有一维数组引用的数组”（交错数组），各行可以散落在堆的不同位置，长度甚至不必相等。上面的 `SeqArray` 手动把多维空间压进同一个 `int[] base`，才是在内存布局上真正连续的顺序表示。

## 矩阵压缩存储的总纲与前驱计数心法

当高阶矩阵中存在大量**值相同的元素**或者**零元素**时，继续老老实实开 $n \times n$ 的全量数组会浪费成片的内存。所谓**压缩存储**，原则只有两条：

- **多个值相同的元素只分配一个存储空间**
- **对零元素不分配存储空间**

如果这些相同元素或零元素在矩阵里的分布**服从某种固定的几何规律**，我们就称之为**特殊矩阵**（典型代表是对称矩阵，上/下三角矩阵和三对角带状矩阵）。特殊矩阵最大的红利在于：**因为形状规律事先已知，我们根本不需要存元素的行列坐标，只靠一条闭合数学公式就能在 $O(1)$ 时间内把二维坐标 $(i, j)$ 换算成一维压缩数组 `sa[k]` 的下标 $k$**。

> [!TIP]
> **彻底告别死背公式的“前驱元素计数法”与双口径约定。**
> 无论题目怎么变主序，怎么改下标起点，一维数组下标 $k$ 永远等于：
>
> $$k = \text{一维数组起始下标} + \text{排在 } a_{i,j} \text{ 前面的已存储元素总个数}$$
>
> 数据结构教材与考研 408（计算机学科专业基础）考题最常考的口径是**“矩阵行列从 $1$ 开始（$1 \le i, j \le n$），压缩一维数组 `sa` 从 $0$ 开始（`sa[0..]`）”**，下文正文推导统一采用这一主流口径。为了和 C++ / Java 代码无缝对齐，每节的核心结论卡与文末总表都会**并列给出“矩阵 $0$ 起点（$0 \le i, j < n$）$\to$ `sa[0..]`”的对照公式**。假如遇到题目规定一维数组从 `sa[1]` 开始存放，只需在本文 `sa[0..]` 的结果后面整体 **$+1$** 即可。

## 对称矩阵的压缩存储

若 $n$ 阶方阵 $A$ 满足 $a_{i,j} = a_{j,i}$（$1 \le i, j \le n$），则称为**对称矩阵**。沿着主对角线把方阵分成三块：主对角线（$i = j$），下三角区（$i > j$）和上三角区（$i < j$）。既然上下三角关于主对角线完全镜像相等，每一对对称元素 $(a_{i,j}, a_{j,i})$ 只需要存一份，工业界与教材默认**只存下三角区与主对角线**（即满足 $i \ge j$ 的部分）。

先算需要开多大的一维数组 `sa`：第 $1$ 行存 $1$ 个，第 $2$ 行存 $2$ 个，……，第 $n$ 行存 $n$ 个，总容量恰好是等差数列求和：

$$N = 1 + 2 + \dots + n = \frac{n(n + 1)}{2}$$

占用空间从 $n^2$ 直接砍到了约一半，压缩数组下标范围为 `sa[0 .. n(n+1)/2 - 1]`。

<svg viewBox="0 0 760 384" width="100%" role="img" aria-label="4 阶对称矩阵的下三角行优先压缩映射图：上三角沿主对角线对称翻折到下三角，下三角按 1 格，2 格，3 格，4 格阶梯展开为一维数组 sa[0..9]" style="max-width:760px;height:auto;margin:1.4rem auto;display:block">
  <defs>
    <marker id="s0-sym-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/>
    </marker>
  </defs>
  <g font-size="13" fill="currentColor">
    <text x="48" y="28" font-size="13" font-weight="600">4 × 4 对称矩阵（1 起点，仅存 i ≥ j）</text>
    <text x="94" y="52" text-anchor="middle" font-size="11.5" opacity="0.55">1</text>
    <text x="146" y="52" text-anchor="middle" font-size="11.5" opacity="0.55">2</text>
    <text x="198" y="52" text-anchor="middle" font-size="11.5" opacity="0.55">3</text>
    <text x="250" y="52" text-anchor="middle" font-size="11.5" opacity="0.55">4</text>
    <text x="56" y="88" text-anchor="end" font-size="11.5" opacity="0.55">1</text>
    <text x="56" y="134" text-anchor="end" font-size="11.5" opacity="0.55">2</text>
    <text x="56" y="180" text-anchor="end" font-size="11.5" opacity="0.55">3</text>
    <text x="56" y="226" text-anchor="end" font-size="11.5" opacity="0.55">4</text>
    <rect x="68" y="60" width="208" height="184" fill="none" style="stroke:var(--line-strong)"/>
    <rect x="68" y="60" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="68" y="106" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="120" y="106" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="68" y="152" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="120" y="152" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="172" y="152" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="68" y="198" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="120" y="198" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)" stroke-width="2.2"/>
    <rect x="172" y="198" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="224" y="198" width="52" height="46" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <g style="stroke:var(--line-strong)" stroke-opacity="0.6">
      <line x1="172" y1="60" x2="172" y2="152"/><line x1="224" y1="60" x2="224" y2="198"/>
      <line x1="120" y1="106" x2="276" y2="106"/><line x1="172" y1="152" x2="276" y2="152"/>
    </g>
    <line x1="68" y1="60" x2="276" y2="244" style="stroke:var(--accent)" stroke-opacity="0.4" stroke-dasharray="5 4"/>
    <g text-anchor="middle" font-size="14" style="font-family:var(--font-mono)">
      <text x="94" y="88" font-weight="600">1</text>
      <text x="146" y="88" opacity="0.38">2</text><text x="198" y="88" opacity="0.38">4</text><text x="250" y="88" opacity="0.55">7</text>
      <text x="94" y="134" font-weight="600">2</text><text x="146" y="134" font-weight="600">3</text>
      <text x="198" y="134" opacity="0.38">5</text><text x="250" y="134" opacity="0.38">8</text>
      <text x="94" y="180" font-weight="600">4</text><text x="146" y="180" font-weight="600">5</text><text x="198" y="180" font-weight="600">6</text>
      <text x="250" y="180" opacity="0.38">9</text>
      <text x="94" y="226" font-weight="600">7</text>
      <text x="146" y="226" font-weight="700" style="fill:var(--accent-strong)">8</text>
      <text x="198" y="226" font-weight="600">9</text><text x="250" y="226" font-weight="600">10</text>
    </g>
    <path d="M250 72 C 296 44, 304 176, 106 216" fill="none" style="stroke:var(--accent)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#s0-sym-arrow)"/>
    <text x="284" y="102" font-size="11.5" style="fill:var(--accent-strong)">i &lt; j 镜像翻折</text>
    <text x="284" y="120" font-size="11" style="fill:var(--fg-muted);font-family:var(--font-mono)">a(1,4)→a(4,1)</text>
    <line x1="386" y1="20" x2="386" y2="246" style="stroke:var(--line);stroke-width:1"/>
    <text x="404" y="54" font-size="13" font-weight="600">前驱计数推导（以定位 a(4, 2) = 8 为例）</text>
    <line x1="404" y1="68" x2="736" y2="68" style="stroke:var(--line);stroke-width:1"/>
    <text x="404" y="96" font-size="12.5" style="fill:var(--fg-muted)">1. 先数前 i-1 = 3 行一共存了多少格：</text>
    <text x="420" y="122" font-size="13" font-weight="600" style="font-family:var(--font-mono)">1 + 2 + 3 = 4 × (4 - 1) / 2 = 6 格</text>
    <text x="404" y="156" font-size="12.5" style="fill:var(--fg-muted)">2. 再数第 4 行里排在第 2 列前面的个数：</text>
    <text x="420" y="182" font-size="13" font-weight="600" style="font-family:var(--font-mono)">j - 1 = 2 - 1 = 1 格</text>
    <text x="404" y="218" font-size="13" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">⇒ 下标 k = 0 + 6 + 1 = 7（即 sa[7] = 8）</text>
    <line x1="0" y1="256" x2="760" y2="256" style="stroke:var(--line);stroke-width:1"/>
    <g font-size="11" text-anchor="middle" style="fill:var(--fg-muted)">
      <line x1="82" y1="282" x2="134" y2="282" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="108" y="276">行1 (1)</text>
      <line x1="142" y1="282" x2="254" y2="282" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="198" y="276">行2 (2格)</text>
      <line x1="262" y1="282" x2="434" y2="282" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="348" y="276">行3 (3格)</text>
      <line x1="442" y1="282" x2="674" y2="282" style="stroke:var(--accent)" stroke-opacity="0.75"/>
      <text x="558" y="276" style="fill:var(--accent-strong)">行4 (4格)</text>
    </g>
    <g>
      <rect x="78" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="138" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="198" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="258" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="318" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="378" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="438" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="498" y="290" width="60" height="40" style="fill:var(--surface);stroke:var(--accent)" stroke-width="2.4"/>
      <rect x="558" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="618" y="290" width="60" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    </g>
    <g text-anchor="middle" font-size="13.5" font-weight="600" style="font-family:var(--font-mono)">
      <text x="108" y="315">1</text><text x="168" y="315">2</text><text x="228" y="315">3</text><text x="288" y="315">4</text><text x="348" y="315">5</text>
      <text x="408" y="315">6</text><text x="468" y="315">7</text>
      <text x="528" y="315" font-weight="700" style="fill:var(--accent-strong)">8</text>
      <text x="588" y="315">9</text><text x="648" y="315">10</text>
    </g>
    <g text-anchor="middle" font-size="10.5" opacity="0.55" style="font-family:var(--font-mono)">
      <text x="108" y="346">sa[0]</text><text x="168" y="346">sa[1]</text><text x="228" y="346">sa[2]</text><text x="288" y="346">sa[3]</text><text x="348" y="346">sa[4]</text>
      <text x="408" y="346">sa[5]</text><text x="468" y="346">sa[6]</text>
      <text x="528" y="346" opacity="1" font-weight="700" style="fill:var(--accent-strong)">sa[7]</text>
      <text x="588" y="346">sa[8]</text><text x="648" y="346">sa[9]</text>
    </g>
    <text x="48" y="372" font-size="12.5" style="fill:var(--fg-muted)">前 i-1 行的元素数恰好拼成正三角形阶梯 1+2+…+(i-1) = i(i-1)/2，访问上三角时先交换 i 与 j 即可复用同一公式。</text>
  </g>
</svg>

### 按行优先与按列优先存下三角的双公式推导

用前驱元素计数法分别推演下三角区（$i \ge j$，$1 \le i, j \le n$）的两种存储次序：

1. **下三角按行优先存入 `sa[0..]`**：
   - 第 $1$ 行到第 $i - 1$ 行依次有 $1, 2, \dots, i - 1$ 个元素，合计 $\dfrac{i(i - 1)}{2}$ 个
   - 在当前第 $i$ 行内，列号从 $1$ 排到 $j - 1$，共有 $j - 1$ 个前驱元素
   - 当访问上三角（$i < j$）时，直接查询它的对称元 $a_{j,i}$，把上面式子里的 $i$ 与 $j$ 对调：

   $$k = \begin{cases} \dfrac{i(i - 1)}{2} + j - 1, & i \ge j \\[8pt] \dfrac{j(j - 1)}{2} + i - 1, & i < j \end{cases}$$

2. **下三角按列优先存入 `sa[0..]`**（考试高频变体）：
   - 竖着看下三角：第 $1$ 列最长，从 $a_{1,1}$ 到 $a_{n,1}$ 共 $n$ 个元素，第 $2$ 列从 $a_{2,2}$ 到 $a_{n,2}$ 共 $n - 1$ 个元素，……，第 $j - 1$ 列共有 $n - (j - 1) + 1 = n - j + 2$ 个元素
   - 前 $j - 1$ 列拼成一块**首项为 $n$，末项为 $n - j + 2$，项数为 $j - 1$ 的倒梯形**，总元素数为 $\dfrac{(j - 1)(2n - j + 2)}{2}$
   - 在第 $j$ 列内部，起始元素是主对角线上的 $a_{j,j}$，排在 $a_{i,j}$ 上方的元素个数为 $i - j$：

   $$k = \begin{cases} \dfrac{(j - 1)(2n - j + 2)}{2} + (i - j), & i \ge j \\[8pt] \dfrac{(i - 1)(2n - i + 2)}{2} + (j - i), & i < j \end{cases}$$

:::memo 对称矩阵压缩公式（仅存下三角，容量 n(n+1)/2）

- **按行优先**（令 $u = \max(i, j)$，$v = \min(i, j)$，无需写分段分支）：
  - **矩阵 $1$ 起点 $\to$ `sa[0..]`**：$k = \dfrac{u(u - 1)}{2} + v - 1$
  - **矩阵 $0$ 起点 $\to$ `sa[0..]`**：$k = \dfrac{u(u + 1)}{2} + v$
- **按列优先**（同样令 $u = \max(i, j)$，$v = \min(i, j)$）：
  - **矩阵 $1$ 起点 $\to$ `sa[0..]`**：$k = \dfrac{(v - 1)(2n - v + 2)}{2} + (u - v)$
  - **矩阵 $0$ 起点 $\to$ `sa[0..]`**：$k = \dfrac{v(2n - v + 1)}{2} + (u - v)$

:::

### 对称矩阵压缩存储实现

代码里直接采用 $0$ 起点公式 $k = \dfrac{u(u + 1)}{2} + v$，无论是写入还是读取，上三角坐标都会自动折射到对应的下三角槽位：

:::tabs
```cpp
// symmetric_matrix_demo.cpp：对称矩阵的下三角行优先压缩存储
#include <iostream>
#include <stdexcept>
#include <vector>

class SymmetricMatrix {
private:
    int n;
    std::vector<int> sa; // 仅存下三角与主对角线，共 n(n+1)/2 个元素

    int mapIndex(int i, int j) const {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw std::out_of_range("矩阵下标越界");
        }
        // 若落在上三角 (i < j)，利用对称性翻折到下三角 (j, i)
        if (i < j) {
            return j * (j + 1) / 2 + i;
        }
        return i * (i + 1) / 2 + j;
    }

public:
    explicit SymmetricMatrix(int n) : n(n), sa(n * (n + 1) / 2, 0) {}

    // 写入 (i, j) 即同步代表 (i, j) 与 (j, i) 这一对对称位置
    void set(int i, int j, int val) {
        sa[mapIndex(i, j)] = val;
    }

    int get(int i, int j) const {
        return sa[mapIndex(i, j)];
    }

    void printCompressed() const {
        std::cout << "压缩数组 sa[0.." << sa.size() - 1 << "]：";
        for (size_t k = 0; k < sa.size(); k++) {
            std::cout << sa[k] << (k + 1 < sa.size() ? " " : "\n");
        }
    }

    void printMatrix() const {
        std::cout << "还原完整 " << n << "x" << n << " 对称矩阵：\n";
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                std::cout << get(i, j) << (j + 1 < n ? "\t" : "\n");
            }
        }
    }
};

int main() {
    int raw[4][4] = {
        {1, 2, 4, 7},
        {2, 3, 5, 8},
        {4, 5, 6, 9},
        {7, 8, 9, 10}
    };

    SymmetricMatrix mat(4);
    // 只需遍历下三角即可装填整张对称矩阵
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j <= i; j++) {
            mat.set(i, j, raw[i][j]);
        }
    }

    mat.printCompressed();
    std::cout << "读取上三角 mat.get(0, 3) = " << mat.get(0, 3)
              << "，读取下三角 mat.get(3, 0) = " << mat.get(3, 0) << "\n";
    mat.printMatrix();
    return 0;
}
```

```java
// SymmetricMatrixDemo.java：对称矩阵的下三角行优先压缩存储
class SymmetricMatrix {
    private final int n;
    private final int[] sa; // 仅存下三角与主对角线，共 n(n+1)/2 个元素

    public SymmetricMatrix(int n) {
        this.n = n;
        this.sa = new int[n * (n + 1) / 2];
    }

    private int mapIndex(int i, int j) {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw new IndexOutOfBoundsException("矩阵下标越界");
        }
        // 若落在上三角 (i < j)，利用对称性翻折到下三角 (j, i)
        if (i < j) {
            return j * (j + 1) / 2 + i;
        }
        return i * (i + 1) / 2 + j;
    }

    public void set(int i, int j, int val) {
        sa[mapIndex(i, j)] = val;
    }

    public int get(int i, int j) {
        return sa[mapIndex(i, j)];
    }

    public void printCompressed() {
        System.out.print("压缩数组 sa[0.." + (sa.length - 1) + "]：");
        for (int k = 0; k < sa.length; k++) {
            System.out.print(sa[k] + (k + 1 < sa.length ? " " : "\n"));
        }
    }

    public void printMatrix() {
        System.out.println("还原完整 " + n + "x" + n + " 对称矩阵：");
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < n; j++) {
                System.out.print(get(i, j) + (j + 1 < n ? "\t" : "\n"));
            }
        }
    }
}

public class SymmetricMatrixDemo {
    public static void main(String[] args) {
        int[][] raw = {
            {1, 2, 4, 7},
            {2, 3, 5, 8},
            {4, 5, 6, 9},
            {7, 8, 9, 10}
        };

        SymmetricMatrix mat = new SymmetricMatrix(4);
        // 只需遍历下三角即可装填整张对称矩阵
        for (int i = 0; i < 4; i++) {
            for (int j = 0; j <= i; j++) {
                mat.set(i, j, raw[i][j]);
            }
        }

        mat.printCompressed();
        System.out.println("读取上三角 mat.get(0, 3) = " + mat.get(0, 3)
                + "，读取下三角 mat.get(3, 0) = " + mat.get(3, 0));
        mat.printMatrix();
    }
}
```
:::

运行结果：

```text
压缩数组 sa[0..9]：1 2 3 4 5 6 7 8 9 10
读取上三角 mat.get(0, 3) = 7，读取下三角 mat.get(3, 0) = 7
还原完整 4x4 对称矩阵：
1	2	4	7
2	3	5	8
4	5	6	9
7	8	9	10
```

## 下三角与上三角矩阵的压缩存储

在数据结构课程中，**三角矩阵（Triangular Matrix）**的定义比线性代数略宽半步：主对角线一侧是任意变化的有效元素，另一侧的 $\dfrac{n(n-1)}{2}$ 个位置**全部等于同一个常数 $c$**（当 $c = 0$ 时就是线性代数里的标准上/下三角矩阵）。

按照“多个相同值只存一份”的压缩原则，这一大片常数区不能丢着不管（因为 $c$ 未必是 $0$），也不需要存 $\dfrac{n(n-1)}{2}$ 遍，标准做法是在一维数组 `sa` 的末尾**多开 $1$ 个共享常数格**，总长度取：

$$N_{\text{tri}} = \frac{n(n + 1)}{2} + 1$$

其中前 $\dfrac{n(n+1)}{2}$ 格（下标 `0 .. n(n+1)/2 - 1`）按序存放有效三角区，**最后一格 `sa[n(n+1)/2]` 专门存放共享常数 $c$**。

<svg viewBox="0 0 780 392" width="100%" role="img" aria-label="4 阶下三角矩阵与上三角矩阵的行优先压缩对比图：下三角按 1,2,3,4 正阶梯排入前 10 格，上三角按 4,3,2,1 倒梯形排入前 10 格，两侧的常数区 c 全部汇聚指向最后一格 sa[10]" style="max-width:780px;height:auto;margin:1.4rem auto;display:block">
  <defs>
    <marker id="s0-tri-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/>
    </marker>
  </defs>
  <g font-size="13" fill="currentColor">
    <text x="32" y="28" font-size="13" font-weight="600">下三角矩阵（上三角全为常数 c）</text>
    <text x="418" y="28" font-size="13" font-weight="600">上三角矩阵（下三角全为常数 c）</text>
    <line x1="390" y1="16" x2="390" y2="334" style="stroke:var(--line)"/>
    <g transform="translate(88, 48)">
      <rect x="0" y="0" width="176" height="160" fill="none" style="stroke:var(--line-strong)"/>
      <rect x="0" y="0" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="0" y="40" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="40" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="0" y="80" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="80" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="88" y="80" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="0" y="120" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="120" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="88" y="120" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="132" y="120" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="0" width="132" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <rect x="88" y="40" width="88" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <rect x="132" y="80" width="44" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <g style="stroke:var(--line-strong)" stroke-opacity="0.55">
        <line x1="88" y1="0" x2="88" y2="40"/><line x1="132" y1="0" x2="132" y2="80"/>
      </g>
      <g text-anchor="middle" font-size="12.5" style="font-family:var(--font-mono)">
        <text x="22" y="25" font-weight="600">1</text>
        <text x="66" y="25" style="fill:var(--success)">c</text><text x="110" y="25" style="fill:var(--success)">c</text><text x="154" y="25" style="fill:var(--success)">c</text>
        <text x="22" y="65" font-weight="600">2</text><text x="66" y="65" font-weight="600">3</text>
        <text x="110" y="65" style="fill:var(--success)">c</text><text x="154" y="65" style="fill:var(--success)">c</text>
        <text x="22" y="105" font-weight="600">4</text><text x="66" y="105" font-weight="600">5</text><text x="110" y="105" font-weight="600">6</text>
        <text x="154" y="105" style="fill:var(--success)">c</text>
        <text x="22" y="145" font-weight="600">7</text><text x="66" y="145" font-weight="600">8</text><text x="110" y="145" font-weight="600">9</text><text x="154" y="145" font-weight="600">10</text>
      </g>
      <g font-size="11" text-anchor="end" style="fill:var(--fg-muted)">
        <text x="-10" y="25">行1: 1格</text>
        <text x="-10" y="65">行2: 2格</text>
        <text x="-10" y="105">行3: 3格</text>
        <text x="-10" y="145">行4: 4格</text>
      </g>
      <path d="M176 60 C 254 60, 266 164, 261 216" fill="none" style="stroke:var(--success)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#s0-tri-suc)"/>
    </g>
    <g transform="translate(26, 272)">
      <text x="6" y="-12" font-size="11.5" style="fill:var(--fg-muted)">sa[0..9] 存下三角（正阶梯） + sa[10] 存共享常数 c</text>
      <rect x="0" y="0" width="300" height="36" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="306" y="0" width="34" height="36" rx="4" style="fill:color-mix(in oklab, var(--success) 18%, var(--surface));stroke:var(--success)" stroke-width="2"/>
      <g style="stroke:var(--accent)" stroke-opacity="0.45">
        <line x1="30" y1="0" x2="30" y2="36"/><line x1="60" y1="0" x2="60" y2="36"/><line x1="90" y1="0" x2="90" y2="36"/>
        <line x1="120" y1="0" x2="120" y2="36"/><line x1="150" y1="0" x2="150" y2="36"/><line x1="180" y1="0" x2="180" y2="36"/>
        <line x1="210" y1="0" x2="210" y2="36"/><line x1="240" y1="0" x2="240" y2="36"/><line x1="270" y1="0" x2="270" y2="36"/>
      </g>
      <g text-anchor="middle" font-size="11.5" font-weight="600" style="font-family:var(--font-mono)">
        <text x="15" y="23">1</text><text x="45" y="23">2</text><text x="75" y="23">3</text><text x="105" y="23">4</text><text x="135" y="23">5</text>
        <text x="165" y="23">6</text><text x="195" y="23">7</text><text x="225" y="23">8</text><text x="255" y="23">9</text><text x="285" y="23">10</text>
        <text x="323" y="23" style="fill:var(--success)">c</text>
      </g>
      <text x="15" y="51" text-anchor="middle" font-size="10" opacity="0.5" style="font-family:var(--font-mono)">0</text>
      <text x="285" y="51" text-anchor="middle" font-size="10" opacity="0.5" style="font-family:var(--font-mono)">9</text>
      <text x="323" y="51" text-anchor="middle" font-size="10.5" font-weight="700" style="fill:var(--success);font-family:var(--font-mono)">10</text>
    </g>
    <g transform="translate(432, 48)">
      <rect x="0" y="0" width="176" height="160" fill="none" style="stroke:var(--line-strong)"/>
      <rect x="0" y="0" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="0" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="88" y="0" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="132" y="0" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="44" y="40" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="88" y="40" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="132" y="40" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="88" y="80" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="132" y="80" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="132" y="120" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="0" y="40" width="44" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <rect x="0" y="80" width="88" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <rect x="0" y="120" width="132" height="40" style="fill:color-mix(in oklab, var(--success) 10%, var(--surface));stroke:var(--line-strong)"/>
      <g style="stroke:var(--line-strong)" stroke-opacity="0.55">
        <line x1="44" y1="80" x2="44" y2="160"/><line x1="88" y1="120" x2="88" y2="160"/>
      </g>
      <g text-anchor="middle" font-size="12.5" style="font-family:var(--font-mono)">
        <text x="22" y="25" font-weight="600">11</text><text x="66" y="25" font-weight="600">12</text><text x="110" y="25" font-weight="600">13</text><text x="154" y="25" font-weight="600">14</text>
        <text x="22" y="65" style="fill:var(--success)">c</text>
        <text x="66" y="65" font-weight="600">15</text><text x="110" y="65" font-weight="600">16</text><text x="154" y="65" font-weight="600">17</text>
        <text x="22" y="105" style="fill:var(--success)">c</text><text x="66" y="105" style="fill:var(--success)">c</text>
        <text x="110" y="105" font-weight="600">18</text><text x="154" y="105" font-weight="600">19</text>
        <text x="22" y="145" style="fill:var(--success)">c</text><text x="66" y="145" style="fill:var(--success)">c</text><text x="110" y="145" style="fill:var(--success)">c</text>
        <text x="154" y="145" font-weight="600">20</text>
      </g>
      <g font-size="11" style="fill:var(--fg-muted)">
        <text x="188" y="25">行1：4 格 (n)</text>
        <text x="188" y="65">行2：3 格 (n-1)</text>
        <text x="188" y="105">行3：2 格 (n-2)</text>
        <text x="188" y="145">行4：1 格 (1)</text>
      </g>
      <path d="M44 160 C 44 204, 298 182, 303 218" fill="none" style="stroke:var(--success)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#s0-tri-suc)"/>
    </g>
    <g transform="translate(414, 272)">
      <text x="6" y="-12" font-size="11.5" style="fill:var(--fg-muted)">sa[0..9] 存上三角（倒梯形） + sa[10] 存共享常数 c</text>
      <rect x="0" y="0" width="300" height="36" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="306" y="0" width="34" height="36" rx="4" style="fill:color-mix(in oklab, var(--success) 18%, var(--surface));stroke:var(--success)" stroke-width="2"/>
      <g style="stroke:var(--accent)" stroke-opacity="0.45">
        <line x1="30" y1="0" x2="30" y2="36"/><line x1="60" y1="0" x2="60" y2="36"/><line x1="90" y1="0" x2="90" y2="36"/>
        <line x1="120" y1="0" x2="120" y2="36"/><line x1="150" y1="0" x2="150" y2="36"/><line x1="180" y1="0" x2="180" y2="36"/>
        <line x1="210" y1="0" x2="210" y2="36"/><line x1="240" y1="0" x2="240" y2="36"/><line x1="270" y1="0" x2="270" y2="36"/>
      </g>
      <g text-anchor="middle" font-size="11" font-weight="600" style="font-family:var(--font-mono)">
        <text x="15" y="23">11</text><text x="45" y="23">12</text><text x="75" y="23">13</text><text x="105" y="23">14</text><text x="135" y="23">15</text>
        <text x="165" y="23">16</text><text x="195" y="23">17</text><text x="225" y="23">18</text><text x="255" y="23">19</text><text x="285" y="23">20</text>
        <text x="323" y="23" font-size="11.5" style="fill:var(--success)">c</text>
      </g>
      <text x="15" y="51" text-anchor="middle" font-size="10" opacity="0.5" style="font-family:var(--font-mono)">0</text>
      <text x="285" y="51" text-anchor="middle" font-size="10" opacity="0.5" style="font-family:var(--font-mono)">9</text>
      <text x="323" y="51" text-anchor="middle" font-size="10.5" font-weight="700" style="fill:var(--success);font-family:var(--font-mono)">10</text>
    </g>
    <text x="26" y="354" font-size="12.5" style="fill:var(--fg-muted)">下三角与对称矩阵的区别只在另一半：对称矩阵翻折回去查镜像值，三角矩阵则统一路由到末尾常数格 sa[n(n+1)/2]。</text>
    <text x="26" y="376" font-size="12.5" style="fill:var(--fg-muted)">上三角按行优先与下三角按列优先拥有完全相同的“倒梯形求和”结构，把公式里的 i 与 j 互换就能互相转化。</text>
  </g>
</svg>

### 下三角与上三角的倒梯形求和推导

以 $1$ 起点矩阵（$1 \le i, j \le n$）存入 `sa[0 .. n(n+1)/2]` 为准：

1. **下三角矩阵（$i \ge j$ 为有效区，$i < j$ 全为常数 $c$）**：
   - 有效区与对称矩阵的下三角一模一样：按行优先为 $k = \dfrac{i(i - 1)}{2} + j - 1$，按列优先为 $k = \dfrac{(j - 1)(2n - j + 2)}{2} + (i - j)$
   - 一旦落入上三角常数区（$i < j$），不再交换 $i$ 与 $j$，而是统一指向末尾常数格 $k = \dfrac{n(n + 1)}{2}$

2. **上三角矩阵（$i \le j$ 为有效区，$i > j$ 全为常数 $c$）**：
   - **按行优先**时，各行有效元素个数从上到下递减：第 $1$ 行有 $n$ 个，第 $2$ 行有 $n - 1$ 个，……，第 $i - 1$ 行有 $n - (i - 1) + 1 = n - i + 2$ 个
   - 前 $i - 1$ 行的倒梯形元素总数为：

     $$\frac{\big[n + (n - i + 2)\big] \times (i - 1)}{2} = \frac{(i - 1)(2n - i + 2)}{2}$$

   - 在第 $i$ 行内部，有效元素从主对角线 $a_{i,i}$ 起步，因此排在 $a_{i,j}$ 左边的有效元素个数不是 $j - 1$，而是 **$j - i$**（这是考场上漏减 $i$ 的头号重灾区）
   - 两者相加即得上三角行优先公式，而当 $i > j$ 时直接返回末尾常数格 $\dfrac{n(n + 1)}{2}$
   - **按列优先**时反倒格外轻松：第 $1$ 列只有 $1$ 个有效元素 $a_{1,1}$，第 $2$ 列有 $2$ 个，……，第 $j - 1$ 列有 $j - 1$ 个，第 $j$ 列内部从第 $1$ 行排到第 $i - 1$ 行共 $i - 1$ 个，直接化为正阶梯公式 $k = \dfrac{j(j - 1)}{2} + i - 1$

对比对称矩阵那一节，这里藏着一条极好用的**转置同构律**：上三角按行优先的公式，就是把下三角按列优先公式里的 $i$ 和 $j$ 互换，上三角按列优先的公式，则是把下三角按行优先公式里的 $i$ 和 $j$ 互换。记住“正阶梯”与“倒梯形”两个积木，四个公式瞬间全部打通。

:::memo 下三角与上三角矩阵压缩公式（容量 n(n+1)/2 + 1，末格存常数 c）

- **下三角矩阵**（常数区 $i < j$ 恒取 $k = \dfrac{n(n + 1)}{2}$，有效区 $i \ge j$ 如下）：
  - **按行优先**：$1$ 起点 $k = \dfrac{i(i - 1)}{2} + j - 1$，$0$ 起点 $k = \dfrac{i(i + 1)}{2} + j$
  - **按列优先**：$1$ 起点 $k = \dfrac{(j - 1)(2n - j + 2)}{2} + (i - j)$，$0$ 起点 $k = \dfrac{j(2n - j + 1)}{2} + (i - j)$
- **上三角矩阵**（常数区 $i > j$ 恒取 $k = \dfrac{n(n + 1)}{2}$，有效区 $i \le j$ 如下）：
  - **按行优先**：$1$ 起点 $k = \dfrac{(i - 1)(2n - i + 2)}{2} + (j - i)$，$0$ 起点 $k = \dfrac{i(2n - i + 1)}{2} + (j - i)$
  - **按列优先**：$1$ 起点 $k = \dfrac{j(j - 1)}{2} + i - 1$，$0$ 起点 $k = \dfrac{j(j + 1)}{2} + i$

:::

### 下三角与上三角矩阵合璧实现

在工程实现中有一个不可忽视的细节：所有常数区坐标在调用 `mapIndex` 时都会指向同一个 `sa[constSlot]`。如果允许外部直接通过 `set(0, 3, 99)` 改写 `sa[constSlot]`，整片常数区都会被连坐污染。因此 `set` 方法应当对常数区施加**写保护**：写入值等于既有常数 $c$ 时静默放行，试图写入其他值时直接抛出异常阻止破坏三角矩阵结构。

:::tabs
```cpp
// triangular_matrix_demo.cpp：下三角与上三角矩阵压缩存储（含末尾 +1 共享常数格）
#include <iostream>
#include <stdexcept>
#include <vector>

// 下三角矩阵：i >= j 存于前 n(n+1)/2 格，i < j 路由至末尾常数格 sa[constSlot]
class LowerTriangularMatrix {
private:
    int n;
    int constSlot;
    std::vector<int> sa;

public:
    LowerTriangularMatrix(int n, int constantVal = 0)
        : n(n), constSlot(n * (n + 1) / 2), sa(n * (n + 1) / 2 + 1, 0) {
        sa[constSlot] = constantVal;
    }

    int mapIndex(int i, int j) const {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw std::out_of_range("矩阵下标越界");
        }
        return (i >= j) ? (i * (i + 1) / 2 + j) : constSlot;
    }

    void set(int i, int j, int val) {
        if (i < j) {
            if (val != sa[constSlot]) {
                throw std::logic_error("上三角常数区禁止写入非常数值");
            }
            return;
        }
        sa[mapIndex(i, j)] = val;
    }

    int get(int i, int j) const {
        return sa[mapIndex(i, j)];
    }

    void printCompressed(const char* label) const {
        std::cout << label << " sa[0.." << constSlot << "]（末格为共享常数 c）：";
        for (size_t k = 0; k < sa.size(); k++) {
            if (static_cast<int>(k) == constSlot) std::cout << "[" << sa[k] << "]";
            else std::cout << sa[k];
            std::cout << (k + 1 < sa.size() ? " " : "\n");
        }
    }
};

// 上三角矩阵：i <= j 按倒梯形行优先存于前 n(n+1)/2 格，i > j 路由至末尾常数格
class UpperTriangularMatrix {
private:
    int n;
    int constSlot;
    std::vector<int> sa;

public:
    UpperTriangularMatrix(int n, int constantVal = 0)
        : n(n), constSlot(n * (n + 1) / 2), sa(n * (n + 1) / 2 + 1, 0) {
        sa[constSlot] = constantVal;
    }

    int mapIndex(int i, int j) const {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw std::out_of_range("矩阵下标越界");
        }
        return (i <= j) ? (i * (2 * n - i + 1) / 2 + (j - i)) : constSlot;
    }

    void set(int i, int j, int val) {
        if (i > j) {
            if (val != sa[constSlot]) {
                throw std::logic_error("下三角常数区禁止写入非常数值");
            }
            return;
        }
        sa[mapIndex(i, j)] = val;
    }

    int get(int i, int j) const {
        return sa[mapIndex(i, j)];
    }

    void printCompressed(const char* label) const {
        std::cout << label << " sa[0.." << constSlot << "]（末格为共享常数 c）：";
        for (size_t k = 0; k < sa.size(); k++) {
            if (static_cast<int>(k) == constSlot) std::cout << "[" << sa[k] << "]";
            else std::cout << sa[k];
            std::cout << (k + 1 < sa.size() ? " " : "\n");
        }
    }
};

int main() {
    // 1. 下三角矩阵（常数区 c = 0）
    LowerTriangularMatrix lower(4, 0);
    int v = 1;
    for (int i = 0; i < 4; i++) {
        for (int j = 0; j <= i; j++) lower.set(i, j, v++);
    }
    lower.printCompressed("下三角");
    std::cout << "lower(2, 1) -> 下标 " << lower.mapIndex(2, 1) << "，值 = " << lower.get(2, 1) << "\n";
    std::cout << "lower(0, 3) -> 下标 " << lower.mapIndex(0, 3) << "（常数格），值 = " << lower.get(0, 3) << "\n";

    // 2. 上三角矩阵（常数区 c = -1）
    UpperTriangularMatrix upper(4, -1);
    v = 10;
    for (int i = 0; i < 4; i++) {
        for (int j = i; j < 4; j++) upper.set(i, j, v += 1);
    }
    upper.printCompressed("上三角");
    std::cout << "upper(1, 3) -> 下标 " << upper.mapIndex(1, 3) << "，值 = " << upper.get(1, 3) << "\n";
    std::cout << "upper(3, 0) -> 下标 " << upper.mapIndex(3, 0) << "（常数格），值 = " << upper.get(3, 0) << "\n";
    return 0;
}
```

```java
// TriangularMatrixDemo.java：下三角与上三角矩阵压缩存储（含末尾 +1 共享常数格）
class LowerTriangularMatrix {
    private final int n;
    private final int constSlot;
    private final int[] sa;

    public LowerTriangularMatrix(int n, int constantVal) {
        this.n = n;
        this.constSlot = n * (n + 1) / 2;
        this.sa = new int[constSlot + 1];
        this.sa[constSlot] = constantVal;
    }

    public int mapIndex(int i, int j) {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw new IndexOutOfBoundsException("矩阵下标越界");
        }
        return (i >= j) ? (i * (i + 1) / 2 + j) : constSlot;
    }

    public void set(int i, int j, int val) {
        if (i < j) {
            if (val != sa[constSlot]) {
                throw new IllegalStateException("上三角常数区禁止写入非常数值");
            }
            return;
        }
        sa[mapIndex(i, j)] = val;
    }

    public int get(int i, int j) {
        return sa[mapIndex(i, j)];
    }

    public void printCompressed(String label) {
        System.out.print(label + " sa[0.." + constSlot + "]（末格为共享常数 c）：");
        for (int k = 0; k < sa.length; k++) {
            System.out.print(k == constSlot ? "[" + sa[k] + "]" : String.valueOf(sa[k]));
            System.out.print(k + 1 < sa.length ? " " : "\n");
        }
    }
}

class UpperTriangularMatrix {
    private final int n;
    private final int constSlot;
    private final int[] sa;

    public UpperTriangularMatrix(int n, int constantVal) {
        this.n = n;
        this.constSlot = n * (n + 1) / 2;
        this.sa = new int[constSlot + 1];
        this.sa[constSlot] = constantVal;
    }

    public int mapIndex(int i, int j) {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw new IndexOutOfBoundsException("矩阵下标越界");
        }
        return (i <= j) ? (i * (2 * n - i + 1) / 2 + (j - i)) : constSlot;
    }

    public void set(int i, int j, int val) {
        if (i > j) {
            if (val != sa[constSlot]) {
                throw new IllegalStateException("下三角常数区禁止写入非常数值");
            }
            return;
        }
        sa[mapIndex(i, j)] = val;
    }

    public int get(int i, int j) {
        return sa[mapIndex(i, j)];
    }

    public void printCompressed(String label) {
        System.out.print(label + " sa[0.." + constSlot + "]（末格为共享常数 c）：");
        for (int k = 0; k < sa.length; k++) {
            System.out.print(k == constSlot ? "[" + sa[k] + "]" : String.valueOf(sa[k]));
            System.out.print(k + 1 < sa.length ? " " : "\n");
        }
    }
}

public class TriangularMatrixDemo {
    public static void main(String[] args) {
        // 1. 下三角矩阵（常数区 c = 0）
        LowerTriangularMatrix lower = new LowerTriangularMatrix(4, 0);
        int v = 1;
        for (int i = 0; i < 4; i++) {
            for (int j = 0; j <= i; j++) lower.set(i, j, v++);
        }
        lower.printCompressed("下三角");
        System.out.println("lower(2, 1) -> 下标 " + lower.mapIndex(2, 1) + "，值 = " + lower.get(2, 1));
        System.out.println("lower(0, 3) -> 下标 " + lower.mapIndex(0, 3) + "（常数格），值 = " + lower.get(0, 3));

        // 2. 上三角矩阵（常数区 c = -1）
        UpperTriangularMatrix upper = new UpperTriangularMatrix(4, -1);
        v = 10;
        for (int i = 0; i < 4; i++) {
            for (int j = i; j < 4; j++) upper.set(i, j, v += 1);
        }
        upper.printCompressed("上三角");
        System.out.println("upper(1, 3) -> 下标 " + upper.mapIndex(1, 3) + "，值 = " + upper.get(1, 3));
        System.out.println("upper(3, 0) -> 下标 " + upper.mapIndex(3, 0) + "（常数格），值 = " + upper.get(3, 0));
    }
}
```
:::

运行结果：

```text
下三角 sa[0..10]（末格为共享常数 c）：1 2 3 4 5 6 7 8 9 10 [0]
lower(2, 1) -> 下标 4，值 = 5
lower(0, 3) -> 下标 10（常数格），值 = 0
上三角 sa[0..10]（末格为共享常数 c）：11 12 13 14 15 16 17 18 19 20 [-1]
upper(1, 3) -> 下标 6，值 = 17
upper(3, 0) -> 下标 10（常数格），值 = -1
```

## 三对角（带状）矩阵的压缩存储与双向公式

在数值微分方程求解与三次样条插值中，最常打交道的是**三对角矩阵（Tridiagonal Matrix，又称半带宽为 $1$ 的对角带状矩阵）**：所有非零元素都紧紧簇拥在主对角线以及紧贴它的上下两条次对角线上，即只有满足 $|i - j| \le 1$ 的位置才可能有非零值，其余 $|i - j| > 1$ 的区域恒为 $0$。

数一下整张 $n \times n$ 三对角矩阵一共有多少个带内元素：

- 首行（第 $1$ 行）缺少左邻居，只有 $a_{1,1}$ 和 $a_{1,2}$ 共 **$2$ 个**元素
- 末行（第 $n$ 行）缺少右邻居，只有 $a_{n,n-1}$ 和 $a_{n,n}$ 共 **$2$ 个**元素
- 中间第 $2$ 行到第 $n - 1$ 行（共 $n - 2$ 行），每行都有左，中，右完整的 **$3$ 个**元素

合计总存储长度为：

$$N_{\text{band}} = 2 + 3(n - 2) + 2 = 3n - 2$$

压缩效果比三角矩阵还要猛烈：空间复杂度直接从 $O(n^2)$ 降维成了线性的 **$O(n)$**（例如 $1000 \times 1000$ 的百万格三对角矩阵，只需存 $2998$ 个数）。按“零元素不分配空间”的约定，带外恒为零的区域直接不存（若个别题目要求像三角矩阵那样在末尾补一格存 $0$，容量记为 $3n - 1$，不影响前面带内元素的任何下标）。

<svg viewBox="0 0 800 412" width="100%" role="img" aria-label="5 阶三对角矩阵的带状压缩与首格补 1 除 3 分组图：5 行依次有 2,3,3,3,2 个元素，在 sa[0] 左侧补 1 个虚拟空位后，每 3 格严丝合缝对应矩阵的一行，直观解释正向 2i+j-3 与逆向整除反推公式" style="max-width:800px;height:auto;margin:1.4rem auto;display:block">
  <g font-size="13" fill="currentColor">
    <text x="36" y="28" font-size="13" font-weight="600">5 × 5 三对角矩阵（1 起点，|i - j| ≤ 1）</text>
    <g text-anchor="middle" font-size="11" opacity="0.55">
      <text x="93" y="48">1</text><text x="137" y="48">2</text><text x="181" y="48">3</text><text x="225" y="48">4</text><text x="269" y="48">5</text>
    </g>
    <g text-anchor="end" font-size="11" opacity="0.55">
      <text x="19" y="80">1</text><text x="62" y="120">2</text><text x="62" y="160">3</text><text x="62" y="200">4</text><text x="62" y="240">5</text>
    </g>
    <rect x="71" y="56" width="220" height="200" fill="none" style="stroke:var(--line-strong)"/>
    <rect x="27" y="56" width="44" height="40" rx="4" fill="none" style="stroke:var(--warning)" stroke-dasharray="4 3"/>
    <text x="49" y="80" text-anchor="middle" font-size="11" style="fill:var(--warning)">虚格</text>
    <rect x="71" y="56" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="115" y="56" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="71" y="96" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="115" y="96" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="159" y="96" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="115" y="136" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="159" y="136" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="203" y="136" width="44" height="40" style="fill:var(--surface);stroke:var(--accent)" stroke-width="2.2"/>
    <rect x="159" y="176" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="203" y="176" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="247" y="176" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="203" y="216" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <rect x="247" y="216" width="44" height="40" style="fill:var(--accent-soft);stroke:var(--accent)"/>
    <g text-anchor="middle" font-size="12.5" style="font-family:var(--font-mono)">
      <text x="93" y="81" font-weight="600">11</text><text x="137" y="81" font-weight="600">12</text>
      <text x="181" y="81" opacity="0.3">0</text><text x="225" y="81" opacity="0.3">0</text><text x="269" y="81" opacity="0.3">0</text>
      <text x="93" y="121" font-weight="600">21</text><text x="137" y="121" font-weight="600">22</text><text x="181" y="121" font-weight="600">23</text>
      <text x="225" y="121" opacity="0.3">0</text><text x="269" y="121" opacity="0.3">0</text>
      <text x="93" y="161" opacity="0.3">0</text>
      <text x="137" y="161" font-weight="600">32</text><text x="181" y="161" font-weight="600">33</text>
      <text x="225" y="161" font-weight="700" style="fill:var(--accent-strong)">34</text>
      <text x="269" y="161" opacity="0.3">0</text>
      <text x="93" y="201" opacity="0.3">0</text><text x="137" y="201" opacity="0.3">0</text>
      <text x="181" y="201" font-weight="600">43</text><text x="225" y="201" font-weight="600">44</text><text x="269" y="201" font-weight="600">45</text>
      <text x="93" y="241" opacity="0.3">0</text><text x="137" y="241" opacity="0.3">0</text><text x="181" y="241" opacity="0.3">0</text>
      <text x="225" y="241" font-weight="600">54</text><text x="269" y="241" font-weight="600">55</text>
    </g>
    <g font-size="11" style="fill:var(--fg-muted)">
      <text x="301" y="81">2 格 (+1 虚)</text>
      <text x="301" y="121">3 格</text>
      <text x="301" y="161">3 格</text>
      <text x="301" y="201">3 格</text>
      <text x="301" y="241">2 格</text>
    </g>
    <line x1="376" y1="20" x2="376" y2="256" style="stroke:var(--line);stroke-width:1"/>
    <text x="394" y="46" font-size="13" font-weight="600">“首行补 1 颗虚拟格”一次打通正反双公式</text>
    <line x1="394" y1="60" x2="784" y2="60" style="stroke:var(--line);stroke-width:1"/>
    <text x="394" y="86" font-size="12" style="fill:var(--fg-muted)">假想在 a₁,₁ 左侧补一颗虚拟元素 a₁,₀，则前 i 行全部对齐为每行 3 格，</text>
    <text x="394" y="106" font-size="12" style="fill:var(--fg-muted)">且第 i 行的三颗元素统一对应列号 i-1，i，i+1：</text>
    <text x="394" y="140" font-size="12.5" font-weight="600" style="fill:var(--accent-strong);font-family:var(--font-mono)">正向：k = 3(i-1) + [j-(i-1)] - 1 = 2i + j - 3</text>
    <text x="394" y="162" font-size="11.5" style="fill:var(--fg-muted)">例：a₃,₄ = 34 ⇒ k = 2×3 + 4 - 3 = 7（直接免除 i=1 的分段讨论）</text>
    <text x="394" y="198" font-size="12.5" font-weight="600" style="fill:var(--accent-strong);font-family:var(--font-mono)">逆向：i = ⌊(k + 1) / 3⌋ + 1， j = k - 2i + 3</text>
    <text x="394" y="220" font-size="11.5" style="fill:var(--fg-muted)">例：sa[7] ⇒ i = ⌊8/3⌋ + 1 = 3，j = 7 - 6 + 3 = 4 ⇒ 还原 a₃,₄</text>
    <line x1="0" y1="268" x2="800" y2="268" style="stroke:var(--line);stroke-width:1"/>
    <g font-size="11" text-anchor="middle">
      <line x1="36" y1="296" x2="174" y2="296" style="stroke:var(--warning)" stroke-opacity="0.8"/>
      <text x="105" y="289" style="fill:var(--fg-muted)">第 1 组(补虚格) → 行1</text>
      <line x1="182" y1="296" x2="320" y2="296" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="251" y="289" style="fill:var(--fg-muted)">第 2 组(3格) → 行2</text>
      <line x1="328" y1="296" x2="466" y2="296" style="stroke:var(--accent)" stroke-opacity="0.8"/>
      <text x="397" y="289" style="fill:var(--accent-strong)">第 3 组(3格) → 行3</text>
      <line x1="474" y1="296" x2="612" y2="296" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="543" y="289" style="fill:var(--fg-muted)">第 4 组(3格) → 行4</text>
      <line x1="620" y1="296" x2="710" y2="296" stroke="currentColor" stroke-opacity="0.45"/>
      <text x="665" y="289" style="fill:var(--fg-muted)">第 5 组 → 行5</text>
    </g>
    <g transform="translate(34, 304)">
      <rect x="0" y="0" width="46" height="38" rx="4" fill="none" style="stroke:var(--warning)" stroke-dasharray="4 3"/>
      <text x="23" y="24" text-anchor="middle" font-size="11" style="fill:var(--warning)">虚(-1)</text>
      <rect x="48" y="0" width="94" height="38" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="146" y="0" width="141" height="38" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="291" y="0" width="94" height="38" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="385" y="0" width="47" height="38" style="fill:var(--surface);stroke:var(--accent)" stroke-width="2.4"/>
      <rect x="436" y="0" width="141" height="38" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <rect x="581" y="0" width="94" height="38" style="fill:var(--accent-soft);stroke:var(--accent)"/>
      <g style="stroke:var(--accent)" stroke-opacity="0.45">
        <line x1="95" y1="0" x2="95" y2="38"/><line x1="193" y1="0" x2="193" y2="38"/><line x1="240" y1="0" x2="240" y2="38"/>
        <line x1="338" y1="0" x2="338" y2="38"/><line x1="483" y1="0" x2="483" y2="38"/><line x1="530" y1="0" x2="530" y2="38"/>
        <line x1="628" y1="0" x2="628" y2="38"/>
      </g>
      <g text-anchor="middle" font-size="12" font-weight="600" style="font-family:var(--font-mono)">
        <text x="71.5" y="24">11</text><text x="118.5" y="24">12</text>
        <text x="169.5" y="24">21</text><text x="216.5" y="24">22</text><text x="263.5" y="24">23</text>
        <text x="314.5" y="24">32</text><text x="361.5" y="24">33</text>
        <text x="408.5" y="24" font-weight="700" style="fill:var(--accent-strong)">34</text>
        <text x="459.5" y="24">43</text><text x="506.5" y="24">44</text><text x="553.5" y="24">45</text>
        <text x="604.5" y="24">54</text><text x="651.5" y="24">55</text>
      </g>
      <g text-anchor="middle" font-size="10" opacity="0.55" style="font-family:var(--font-mono)">
        <text x="71.5" y="53">0</text><text x="118.5" y="53">1</text>
        <text x="169.5" y="53">2</text><text x="216.5" y="53">3</text><text x="263.5" y="53">4</text>
        <text x="314.5" y="53">5</text><text x="361.5" y="53">6</text>
        <text x="408.5" y="53" opacity="1" font-weight="700" style="fill:var(--accent-strong)">k=7</text>
        <text x="459.5" y="53">8</text><text x="506.5" y="53">9</text><text x="553.5" y="53">10</text>
        <text x="604.5" y="53">11</text><text x="651.5" y="53">12</text>
      </g>
    </g>
    <text x="36" y="394" font-size="12.5" style="fill:var(--fg-muted)">补上那 1 颗虚拟格之后，“首行只有 2 个元素”的不整齐边界彻底消失，正向计数和逆向除 3 取整都化成了零分支闭式。</text>
  </g>
</svg>

### 正向坐标映射与逆向“补 1 除 3”反推

三对角矩阵不仅考正向 $(i, j) \to k$，还极爱反过来考**“已知一维数组下标 $k$，求它对应原矩阵的第几行第几列”**。如果按“第 $1$ 行 $2$ 个，后面每行 $3$ 个”硬凑分段讨论，很容易在整除边界上翻车。借助上图的**虚拟首格补齐法**，两条公式都能一气呵成：

1. **按行优先正向公式 $(i, j) \to k$**（$1$ 起点矩阵 $\to$ `sa[0..]`，$|i - j| \le 1$）：
   - 想象在首元素 $a_{1,1}$ 左边虚设一格 $a_{1,0}$。补齐后，第 $1$ 行到第 $i - 1$ 行整整齐齐每行都有 $3$ 个元素，共 $3(i - 1)$ 个
   - 在第 $i$ 行内部，带状区统一从列号 $i - 1$ 开始（依次是 $i - 1, i, i + 1$），所以 $a_{i,j}$ 在本行内排在前面的元素个数是 $j - (i - 1)$
   - 最后把开头借来的那 $1$ 个虚拟格扣掉：

     $$k = 3(i - 1) + \big[j - (i - 1)\big] - 1 = 2i + j - 3$$

   - 代入 $i = 1, j = 1$ 得 $k = 0$，代入 $i = 1, j = 2$ 得 $k = 1$，连第 $1$ 行都严丝合缝，完全不需要分段。
   - 若切换到 **$0$ 起点矩阵**（$0 \le i, j < n$），把 $i + 1$ 与 $j + 1$ 代入，$+2 + 1 - 3$ 刚好全部抵消，化简成极其清爽的 **$k = 2i + j$**。
   - 若改为**按列优先**存储，由于带状条件 $|i - j| \le 1$ 关于行列完全对称，直接交换 $i$ 与 $j$ 即得 $k = 2j + i - 3$（$0$ 起点为 $k = 2j + i$）。

2. **按行优先逆向公式 $k \to (i, j)$**（已知 `sa[k]` 的 $0$ 起点下标 $k \in [0, 3n - 3]$）：
   - 先给 $k$ **加 $1$**，相当于把开头那颗虚拟格补进队伍，此时第 $0$ 组（编号 $0, 1, 2$）对应第 $1$ 行，第 $1$ 组（编号 $3, 4, 5$）对应第 $2$ 行，每 $3$ 格严丝合缝代表一行
   - 因此只需对 $(k + 1)$ 除以 $3$ 向下取整，就能一步锁定行号 $i$，再把求出的 $i$ 代回正向等式 $k = 2i + j - 3$ 反解列号 $j$：

     $$i = \left\lfloor \frac{k + 1}{3} \right\rfloor + 1, \qquad j = k - 2i + 3 \quad (1\text{ 起点矩阵})$$

   - 若还原为 **$0$ 起点矩阵坐标**，则是：

     $$i = \left\lfloor \frac{k + 1}{3} \right\rfloor, \qquad j = k - 2i \quad (0\text{ 起点矩阵})$$

   - 注意辨析一个高频陷阱：如果题目明确说压缩数组是从 **`sa[1]`** 开始存放的（$k' \in [1, 3n - 2]$），那 $k'$ 本身就已经相当于补过 $1$ 的编号（$k' = k + 1$），此时 $1$ 起点行号直接就是 $i = \lfloor k' / 3 \rfloor + 1$，$j = k' - 2i + 2$。看清 `sa` 是 `0` 起点还是 `1` 起点，永远不会掉坑。

:::memo 三对角矩阵正反向压缩公式（|i - j| ≤ 1，容量 3n - 2）

- **按行优先正向 $(i, j) \to k$**：
  - **矩阵 $1$ 起点 $\to$ `sa[0..]`**：$k = 2i + j - 3$（若存入 `sa[1..]` 则为 $2i + j - 2$）
  - **矩阵 $0$ 起点 $\to$ `sa[0..]`**：$k = 2i + j$
- **按列优先正向 $(i, j) \to k$**：
  - **矩阵 $1$ 起点 $\to$ `sa[0..]`**：$k = 2j + i - 3$，**矩阵 $0$ 起点 $\to$ `sa[0..]`**：$k = 2j + i$
- **按行优先逆向 $k \to (i, j)$**（给定 `sa[0..3n-3]` 中的下标 $k$）：
  - **还原 $1$ 起点坐标**：$i = \lfloor (k + 1) / 3 \rfloor + 1$，$j = k - 2i + 3$
  - **还原 $0$ 起点坐标**：$i = \lfloor (k + 1) / 3 \rfloor$，$j = k - 2i$

:::

### 三对角矩阵压缩与双向坐标互转实现

下面的 C++ 与 Java 实现同时封装了正向寻址 `coordToIndex` 与逆向反推 `indexToCoord`，并用上图的 $5 \times 5$ 三对角矩阵跑通正反向互转校验：

:::tabs
```cpp
// tridiagonal_matrix_demo.cpp：三对角矩阵的压缩存储与正反向坐标互转
#include <cmath>
#include <iostream>
#include <stdexcept>
#include <utility>
#include <vector>

class TridiagonalMatrix {
private:
    int n;
    std::vector<int> sa; // 仅存带状区 |i - j| <= 1，共 3n - 2 个元素

public:
    explicit TridiagonalMatrix(int n) : n(n), sa(3 * n - 2, 0) {}

    // 正向映射 (i, j) -> k（0 起点矩阵映射到 0 起点一维数组）：k = 2i + j
    int coordToIndex(int i, int j) const {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw std::out_of_range("矩阵下标越界");
        }
        if (std::abs(i - j) > 1) {
            return -1; // 带状区之外恒为 0，不占用 sa 空间
        }
        return 2 * i + j;
    }

    // 逆向映射 k -> (i, j)（0 起点一维下标反推 0 起点行列号）：首格补 1 除 3 分组
    std::pair<int, int> indexToCoord(int k) const {
        if (k < 0 || k >= static_cast<int>(sa.size())) {
            throw std::out_of_range("压缩数组下标越界");
        }
        int i = (k + 1) / 3;
        int j = k - 2 * i;
        return {i, j};
    }

    void set(int i, int j, int val) {
        int k = coordToIndex(i, j);
        if (k == -1) {
            if (val != 0) throw std::logic_error("三对角带状区外只能为 0");
            return;
        }
        sa[k] = val;
    }

    int get(int i, int j) const {
        int k = coordToIndex(i, j);
        return (k == -1) ? 0 : sa[k];
    }

    void printCompressed() const {
        std::cout << "压缩数组 sa[0.." << sa.size() - 1 << "]：";
        for (size_t k = 0; k < sa.size(); k++) {
            std::cout << sa[k] << (k + 1 < sa.size() ? " " : "\n");
        }
    }
};

int main() {
    int raw[5][5] = {
        {11, 12,  0,  0,  0},
        {21, 22, 23,  0,  0},
        { 0, 32, 33, 34,  0},
        { 0,  0, 43, 44, 45},
        { 0,  0,  0, 54, 55}
    };

    TridiagonalMatrix mat(5);
    for (int i = 0; i < 5; i++) {
        for (int j = 0; j < 5; j++) {
            if (raw[i][j] != 0) mat.set(i, j, raw[i][j]);
        }
    }

    mat.printCompressed();

    // 验证正反向互转校验
    int testIndices[] = {0, 1, 2, 7, 12};
    for (int k : testIndices) {
        auto [r, c] = mat.indexToCoord(k);
        std::cout << "sa[" << k << "] -> 0起点(" << r << ", " << c << ")"
                  << " / 1起点(" << r + 1 << ", " << c + 1 << ")"
                  << "，值 = " << mat.get(r, c) << "\n";
    }
    return 0;
}
```

```java
// TridiagonalMatrixDemo.java：三对角矩阵的压缩存储与正反向坐标互转
class TridiagonalMatrix {
    private final int n;
    private final int[] sa; // 仅存带状区 |i - j| <= 1，共 3n - 2 个元素

    public TridiagonalMatrix(int n) {
        this.n = n;
        this.sa = new int[3 * n - 2];
    }

    // 正向映射 (i, j) -> k（0 起点矩阵映射到 0 起点一维数组）：k = 2i + j
    public int coordToIndex(int i, int j) {
        if (i < 0 || i >= n || j < 0 || j >= n) {
            throw new IndexOutOfBoundsException("矩阵下标越界");
        }
        if (Math.abs(i - j) > 1) {
            return -1; // 带状区之外恒为 0，不占用 sa 空间
        }
        return 2 * i + j;
    }

    // 逆向映射 k -> (i, j)（0 起点一维下标反推 0 起点行列号）：首格补 1 除 3 分组
    public int[] indexToCoord(int k) {
        if (k < 0 || k >= sa.length) {
            throw new IndexOutOfBoundsException("压缩数组下标越界");
        }
        int i = (k + 1) / 3;
        int j = k - 2 * i;
        return new int[]{i, j};
    }

    public void set(int i, int j, int val) {
        int k = coordToIndex(i, j);
        if (k == -1) {
            if (val != 0) throw new IllegalStateException("三对角带状区外只能为 0");
            return;
        }
        sa[k] = val;
    }

    public int get(int i, int j) {
        int k = coordToIndex(i, j);
        return (k == -1) ? 0 : sa[k];
    }

    public void printCompressed() {
        System.out.print("压缩数组 sa[0.." + (sa.length - 1) + "]：");
        for (int k = 0; k < sa.length; k++) {
            System.out.print(sa[k] + (k + 1 < sa.length ? " " : "\n"));
        }
    }
}

public class TridiagonalMatrixDemo {
    public static void main(String[] args) {
        int[][] raw = {
            {11, 12,  0,  0,  0},
            {21, 22, 23,  0,  0},
            { 0, 32, 33, 34,  0},
            { 0,  0, 43, 44, 45},
            { 0,  0,  0, 54, 55}
        };

        TridiagonalMatrix mat = new TridiagonalMatrix(5);
        for (int i = 0; i < 5; i++) {
            for (int j = 0; j < 5; j++) {
                if (raw[i][j] != 0) mat.set(i, j, raw[i][j]);
            }
        }

        mat.printCompressed();

        // 验证正反向互转校验
        int[] testIndices = {0, 1, 2, 7, 12};
        for (int k : testIndices) {
            int[] rc = mat.indexToCoord(k);
            System.out.println("sa[" + k + "] -> 0起点(" + rc[0] + ", " + rc[1] + ")"
                    + " / 1起点(" + (rc[0] + 1) + ", " + (rc[1] + 1) + ")"
                    + "，值 = " + mat.get(rc[0], rc[1]));
        }
    }
}
```
:::

运行结果：

```text
压缩数组 sa[0..12]：11 12 21 22 23 32 33 34 43 44 45 54 55
sa[0] -> 0起点(0, 0) / 1起点(1, 1)，值 = 11
sa[1] -> 0起点(0, 1) / 1起点(1, 2)，值 = 12
sa[2] -> 0起点(1, 0) / 1起点(2, 1)，值 = 21
sa[7] -> 0起点(2, 3) / 1起点(3, 4)，值 = 34
sa[12] -> 0起点(4, 4) / 1起点(5, 5)，值 = 55
```

## 高频下标计算典型母题拆解

考场上的数组与特殊矩阵客观题，十道有九道都在以下四个变体上设陷阱。用“数前驱元素个数”当场验算，比套任何现成公式都稳。

### 母题一：带负数下界的二维数组列优先寻址

**题干**：设二维数组 `A[-2..5][1..6]` 采用**以列为主序**存放，首元素 `A[-2][1]` 的起始地址为 $100$，每个元素占 $4$ 个字节，求元素 `A[3][4]` 的存储首地址。

**拆解**：
1. 先算行数与列数，注意上下界两端都包含在内，必须 $+1$：行数 $m = 5 - (-2) + 1 = 8$，列数 $n = 6 - 1 + 1 = 6$。
2. 按列优先数前驱元素：目标列号是 $4$，起始列下界是 $1$，前面完整跨过了 $4 - 1 = 3$ 整列，共 $3 \times 8 = 24$ 个元素。
3. 在第 $4$ 列内部，起始行下界是 $-2$，目标行号是 $3$，前面排着 $3 - (-2) = 5$ 个元素。
4. 前驱总数为 $24 + 5 = 29$ 个元素，故 $\text{LOC}(3, 4) = 100 + 29 \times 4 = 216$。

### 母题二：对称矩阵“存下三角但按列优先”且问上三角元素

**题干**：将 $10$ 阶对称矩阵 $A_{1..10, 1..10}$ 的**下三角部分（含主对角线）按列优先**存入一维数组 `B[0..54]` 中，求元素 $a_{3, 7}$ 在 `B` 中的下标 $k$。

**拆解**：
1. **第一道陷阱**：问的是 $a_{3, 7}$（$i = 3 < j = 7$，位于未存储的上三角），必须先利用对称性翻折成下三角的 **$a_{7, 3}$**（目标变为第 $7$ 行，第 $3$ 列）。
2. **第二道陷阱**：下三角按列优先，前 $2$ 列构成倒梯形：第 $1$ 列存 $10$ 个，第 $2$ 列存 $9$ 个，前两列共 $10 + 9 = 19$ 个元素。
3. 在第 $3$ 列中，首个存入的是主对角线元素 $a_{3, 3}$，从 $a_{3, 3}$ 往下数到 $a_{7, 3}$ 之前共有 $7 - 3 = 4$ 个元素（即 $a_{3,3}, a_{4,3}, a_{5,3}, a_{6,3}$）。
4. 数组 `B` 从 $0$ 开始，所以 $k = 0 + 19 + 4 = 23$。用小数值现场加总 $10 + 9 + 4$，比背 $(v-1)(2n-v+2)/2$ 还要快且零失误。

### 母题三：上三角矩阵存入 1 起点一维数组的双重偏移

**题干**：$8$ 阶上三角矩阵 $A_{1..8, 1..8}$（下三角全为常数 $c$）**按行优先**压缩存入一维数组 **`B[1..37]`**（注意 `B` 从下标 $1$ 开始），求 $a_{4, 6}$ 与 $a_{6, 2}$ 分别存放在 `B` 的哪个下标？

**拆解**：
1. 先看 $a_{4, 6}$（$4 \le 6$，落在有效上三角区）：前 $3$ 行的有效元素个数依次为第 $1$ 行 $8$ 个，第 $2$ 行 $7$ 个，第 $3$ 行 $6$ 个，共 $8 + 7 + 6 = 21$ 个。第 $4$ 行从 $a_{4, 4}$ 开始，排在 $a_{4, 6}$ 左边的有 $6 - 4 = 2$ 个（即 $a_{4,4}, a_{4,5}$）。前驱共 $21 + 2 = 23$ 个，**因为 `B` 从 $1$ 开始**，所以下标 $k = 1 + 23 = 24$。
2. 再看 $a_{6, 2}$（$6 > 2$，落在下三角常数区）：直接落入末尾共享常数格。有效区共 $\dfrac{8 \times 9}{2} = 36$ 个元素占满 `B[1..36]`，因此常数格位于 **`B[37]`**。

### 母题四：三对角矩阵已知 1 起点数组下标反推矩阵坐标

**题干**：$100$ 阶三对角矩阵 $A_{1..100, 1..100}$ 按行优先压缩存入 **`B[1..298]`**（从下标 $1$ 开始），求 `B[66]` 对应原矩阵中的哪个元素 $a_{i, j}$？

**拆解**：
1. **先对齐起点**：`B[66]` 是第 $66$ 个存入的元素，换算成 `0` 起点一维下标即为 $k = 66 - 1 = 65$。
2. **首格补 $1$ 除 $3$ 分组**：在 $a_{1,1}$ 左侧补上编号为 $0$ 的虚拟格后，平移位置为 $k + 1 = 66$。由于第 $1$ 行占补齐序列的 $0, 1, 2$ 号位（其中 $0$ 为虚拟格），第 $2$ 行占 $3, 4, 5$ 号位，每 $3$ 格为一组，故行号为：

   $$i = \left\lfloor \frac{65 + 1}{3} \right\rfloor + 1 = \left\lfloor \frac{66}{3} \right\rfloor + 1 = 22 + 1 = 23$$

3. **代回求列号并正向反验**：由 $k = 2i + j - 3$ 得 $j = 65 - 2 \times 23 + 3 = 22$，即对应 **$a_{23, 22}$**。考场上顺手做一次正向验算：前 $22$ 行共有 $2 + 21 \times 3 = 65$ 个元素，恰好占满 `B[1..65]`，因此第 $23$ 行的首个带内元素 $a_{23, 22}$ 必然落在 `B[66]`，双向严丝合缝。

## 全篇下标公式双轨速查总表

下表统一假设压缩目标一维数组为 **$0$ 起点的 `sa[0..]`**（若题目使用 $1$ 起点的 `sa[1..]`，在表中所有 $k$ 的表达式末尾直接 $+1$ 即可）：

| 存储对象与存储次序 | 存储容量 | 矩阵 1 起点 $(1 \le i, j \le n)$ 下标 $k$ | 矩阵 0 起点 $(0 \le i, j < n)$ 下标 $k$ |
| :--- | :--- | :--- | :--- |
| **二维数组**（$m \times n$，行优先） | $mn$ | $(i - 1)n + (j - 1)$ | $in + j$ |
| **二维数组**（$m \times n$，列优先） | $mn$ | $(j - 1)m + (i - 1)$ | $jm + i$ |
| **对称矩阵**（存下三角，行优先） | $\dfrac{n(n+1)}{2}$ | $\dfrac{u(u-1)}{2} + v - 1$ | $\dfrac{u(u+1)}{2} + v$ |
| **对称矩阵**（存下三角，列优先） | $\dfrac{n(n+1)}{2}$ | $\dfrac{(v-1)(2n-v+2)}{2} + u - v$ | $\dfrac{v(2n-v+1)}{2} + u - v$ |
| **下三角矩阵**（$i \ge j$，行优先） | $\dfrac{n(n+1)}{2} + 1$ | $\dfrac{i(i-1)}{2} + j - 1$（$i < j$ 取 $\frac{n(n+1)}{2}$） | $\dfrac{i(i+1)}{2} + j$（$i < j$ 取 $\frac{n(n+1)}{2}$） |
| **下三角矩阵**（$i \ge j$，列优先） | $\dfrac{n(n+1)}{2} + 1$ | $\dfrac{(j-1)(2n-j+2)}{2} + i - j$ | $\dfrac{j(2n-j+1)}{2} + i - j$ |
| **上三角矩阵**（$i \le j$，行优先） | $\dfrac{n(n+1)}{2} + 1$ | $\dfrac{(i-1)(2n-i+2)}{2} + j - i$（$i > j$ 取 $\frac{n(n+1)}{2}$） | $\dfrac{i(2n-i+1)}{2} + j - i$（$i > j$ 取 $\frac{n(n+1)}{2}$） |
| **上三角矩阵**（$i \le j$，列优先） | $\dfrac{n(n+1)}{2} + 1$ | $\dfrac{j(j-1)}{2} + i - 1$ | $\dfrac{j(j+1)}{2} + i$ |
| **三对角矩阵**（行优先正向） | $3n - 2$ | $2i + j - 3$ | $2i + j$ |
| **三对角矩阵**（列优先正向） | $3n - 2$ | $2j + i - 3$ | $2j + i$ |
| **三对角矩阵**（行优先逆向求 $i, j$） | $3n - 2$ | $i = \lfloor\frac{k+1}{3}\rfloor + 1,\ j = k - 2i + 3$ | $i = \lfloor\frac{k+1}{3}\rfloor,\ j = k - 2i$ |

（注：对称矩阵两行中，$u = \max(i, j)$，$v = \min(i, j)$。上/下三角矩阵落入另一半常数区时均固定取末尾常数格下标 $\dfrac{n(n+1)}{2}$。）

## 从特殊矩阵走向一般稀疏矩阵

最后退后一步，把整章的脉络串成一条线。为什么对称矩阵，三角矩阵和三对角矩阵全都能只用一个普通的一维数组 `int[] sa` 装下，连行号和列号都不用存，还能保持 $O(1)$ 随机访问？

答案就四个字：**位置规律**。正是因为非零元素（或独立元素）严丝合缝地铺在三角形或对角带里，“排在 $(i, j)$ 前面的有效元素有多少个”才是一个仅依赖 $i, j, n$ 的确定函数。数学公式替我们承担了记录坐标的工作。

<svg viewBox="0 0 820 264" width="100%" role="img" aria-label="从普通多维数组到特殊矩阵再到一般稀疏矩阵的三级演进图：对比零元分布规律，空间代价以及是否需要显式存储行列坐标" style="max-width:820px;height:auto;margin:1.4rem auto;display:block">
  <defs>
    <marker id="s0-evo-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/>
    </marker>
  </defs>
  <g font-size="12.5" fill="currentColor">
    <text x="410" y="26" text-anchor="middle" font-size="14" style="fill:currentColor">从普通多维数组到一般稀疏矩阵：位置规律决定是否需要显式存坐标</text>
    <line x1="0" y1="42" x2="820" y2="42" style="stroke:var(--line);stroke-width:1"/>
    <rect x="16" y="58" width="224" height="28" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/>
    <text x="128" y="77" text-anchor="middle" font-size="13" font-weight="600">1. 普通多维数组</text>
    <line x1="244" y1="72" x2="278" y2="72" style="stroke:var(--accent)" stroke-width="1.8" marker-end="url(#s0-evo-arrow)"/>
    <rect x="284" y="58" width="232" height="28" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
    <text x="400" y="77" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--accent-strong)">2. 特殊矩阵（本篇其零）</text>
    <line x1="520" y1="72" x2="554" y2="72" style="stroke:var(--accent)" stroke-width="1.8" marker-end="url(#s0-evo-arrow)"/>
    <rect x="560" y="58" width="244" height="28" rx="7" style="fill:color-mix(in oklab, var(--success) 14%, var(--surface));stroke:var(--success);stroke-width:1.5"/>
    <text x="682" y="77" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--success)">3. 一般稀疏矩阵（其一 / 其二）</text>
    <line x1="262" y1="98" x2="262" y2="210" style="stroke:var(--line);stroke-width:1"/>
    <line x1="538" y1="98" x2="538" y2="210" style="stroke:var(--line);stroke-width:1"/>
    <text x="20" y="116" style="fill:var(--fg-muted)">分布：全量有效，无大片零区</text>
    <text x="20" y="142" style="fill:var(--fg-muted)">空间：O(m × n) 全量连续分配</text>
    <text x="20" y="168" style="fill:var(--fg-muted)">坐标：隐含在固定步长 constants</text>
    <text x="20" y="196" font-weight="600">寻址：线性映像函数 O(1) 直达</text>
    <text x="288" y="116" style="fill:var(--fg-muted)">分布：对称，三角，三对角有规律</text>
    <text x="288" y="142" style="fill:var(--fg-muted)">空间：压缩至 n(n+1)/2 或 3n-2</text>
    <text x="288" y="168" style="fill:var(--fg-muted)">坐标：几何规律替代，免存坐标</text>
    <text x="288" y="196" font-weight="600" style="fill:var(--accent-strong)">寻址：前驱计数公式 O(1) 直达</text>
    <text x="564" y="116" style="fill:var(--fg-muted)">分布：非零元极少且位置毫无规律</text>
    <text x="564" y="142" style="fill:var(--fg-muted)">空间：O(t) 只存 t 个非零元</text>
    <text x="564" y="168" style="fill:var(--fg-muted)">坐标：公式失效，必须显式存 (i, j)</text>
    <text x="564" y="196" font-weight="600" style="fill:var(--success)">结构：三元组表 / 行单链 / 十字链</text>
    <line x1="0" y1="220" x2="820" y2="220" style="stroke:var(--line);stroke-width:1"/>
    <text x="16" y="246" font-size="12" style="fill:var(--fg-muted)">一旦非零元素的分布失去几何规律，“前面有多少个非零元”就只能靠运行时统计，这也正是后两节所有结构与算法优化的起点。</text>
  </g>
</svg>

可一旦非零元素在矩阵里**毫无规律地零星散落**（即稀疏因子 $\delta = \dfrac{t}{m \times n} \le 0.05$ 的一般**稀疏矩阵**），这套靠纯公式算下标的美梦就彻底醒了：站在坐标 $(i, j)$ 上，你根本算不出前面究竟藏着几个非零元。

于是我们不得不退一步，为每一个非零元素**显式附带它的行列坐标**，同时随之失去了二维数组的 $O(1)$ 随机定位，连“把矩阵转置一下”或者“沿列遍历一遍”都会引出全新的算法问题：

- 用顺序数组把 `(row, col, value)` 紧凑排成一张表，怎样在不反复全表扫描的前提下把转置复杂度从 $O(n \times t)$ 压到 $O(n + t)$？请接着往下读[《稀疏矩阵的压缩与运算优化（其一）：稀疏矩阵转置》](/posts/post-20261018/)。
- 如果矩阵非零元需要在运算中动态增删，或者需要同时沿着行方向与列方向快速穿行，怎样用指针把同一份非零节点织成双向网格？请继续看[《稀疏矩阵的压缩与运算优化（其二）：行单链表与十字链表》](/posts/post-20261019/)。
