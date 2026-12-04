---
title: 'B 树：把树压矮一点'
description: 'B 树是一种面向磁盘页读写的多路平衡查找树，也是关系数据库索引的直接基石。本文从磁盘 I/O 鸿沟与真实 SQL 查询出发，系统讲清 B 树的结点结构，扇出估算，查找，上溢分裂，下溢借键合并，2-3-4 树与红黑树的对应关系，以及它在 SQLite 等数据库里的真实行为与多语言实现。'
pubDate: 2026-10-30
category: technology
tags: ['树', 'B 树', '数据库', 'SQL', 'SQLite']
series: '平衡树与索引笔记'
seriesOrder: 4
subcategory: 'data-structures'
---

在上一篇[《红黑树前传（其一）：AVL树》](/posts/post-20261029-avl/)的末尾，我们定下了一条从基础平衡树推进到红黑树的路线：

```text
AVL → B 树 → B+ 树 → 红黑树
```

另一方面，如果你正在跟着读[《Python 数据库编程（其三）：多表建模，外键约束与复杂查询》](/posts/post-20261202-2/)，应该还记得那个立竿见影的实验：给一张 5 万行的表执行一句 `CREATE INDEX idx_events_user_id ON events(user_id)`，原本耗时 `663.76 ms` 的查询立刻降到 `4.50 ms`，`EXPLAIN QUERY PLAN` 里的输出也从 `SCAN events` 变成了 `SEARCH events USING INDEX`。

SQL 里轻飘飘的一句 `CREATE INDEX`，数据库底层到底建出了一棵什么样的树？为什么建完之后 `WHERE`，`BETWEEN` 甚至 `ORDER BY` 都能变快，而 `INSERT` 和 `DELETE` 又要付出什么代价？

答案的核心就是 **B 树（B-tree）**。它一头连着磁盘与数据库的真实存储引擎，另一头通过四阶 B 树（2-3-4 树）直接连着红黑树的本质。本文从工程与 SQL 视角把 B 树的全部核心机制一次讲透。

## 为什么需要把树压矮：从内存到磁盘页的 I/O 鸿沟

AVL 树已经把查找，插入和删除的最坏时间复杂度压到了 $O(\log_2 n)$。如果数据全部躺在内存（RAM）里，这个数字非常漂亮：哪怕存 1000 万条记录，$\log_2(10^7) \approx 24$，沿着指针往下跳 24 次，内存随机访问每次不过几十到上百纳秒，整次查找几微秒就结束了。

可一旦数据落到数据库文件（磁盘 / SSD）上，性能瓶颈就不再是 CPU 比较几次大小，而是两道硬件约束：

1. **延迟相差几个数量级**：一次内存随机访问大约在 100 纳秒量级，一块 NVMe 固态硬盘的随机页读在几十微秒量级，传统机械硬盘一次寻道加旋转延迟更是要 5 到 10 毫秒，比内存慢上几万到几十万倍。
2. **读写粒度是“整页（Page）”而不是单个字节**：操作系统和数据库引擎从磁盘读数据，最小单位都是固定大小的页。你可以直接在 SQLite 里执行 `PRAGMA page_size;` 看到它的默认页大小就是 **4096 字节（4 KB）**，PostgreSQL 默认是 8 KB，MySQL InnoDB 默认是 16 KB。哪怕一条 `SELECT` 只需要一个 8 字节的 `id`，磁盘控制器也必须把整整一页搬进内存。

如果在数据库文件里直接存一棵 AVL 树，每个结点只放 1 个关键字和 2 个孩子指针，总共几十字节，却分散在不同的磁盘页上。查找一条记录要沿树高跳 24 次，最坏就要触发 24 次随机磁盘读页。把 4 KB 整页搬进内存只看了一个整数就扔掉，绝大多数 I/O 带宽都在空转。

1970 年，波音科学实验室（Boeing Scientific Research Laboratories）的 Rudolf Bayer 和 Edward M. McCreight 提出了 **B 树**，并在 1972 年发表于《Acta Informatica》[^1]。他们的想法极其直接：**既然磁盘每次必然读一整页，那就让树的每一个结点恰好对齐一个磁盘页的大小，把几百甚至上千个有序关键字和孩子指针塞进同一个结点里。**

每个结点的分叉数（扇出，Fan-out）一旦从 2 暴涨到几百甚至上千，树就会被彻底压矮：同样是 1000 万条记录，2 叉平衡树需要约 24 层，而一棵扇出为 1000 的 B 树只需要 **3 层**（$1000^3 = 10^9$），查找一次最多读 3 个磁盘页，根页常驻内存缓冲池后甚至只需要 1 到 2 次磁盘 I/O。

<div style="overflow-x:auto; margin:1.25rem 0;">
<svg viewBox="0 0 880 340" width="100%" fill="currentColor" role="img" aria-label="二叉平衡树与多路 B 树在千万级数据量下的树高与磁盘读页次数对比：左边二叉树每结点仅 1 个键，2 路分叉，1000 万条记录需要约 24 层和最多 24 次磁盘 I/O；右边 B 树每结点对齐一个磁盘页装满数百个键，1000 路分叉，1000 万条记录仅需 3 层和最多 3 次磁盘 I/O" style="display:block; min-width:660px; max-width:880px; width:100%; height:auto; margin:0 auto;">
  <g font-family="var(--font-sans)">
    <text x="200" y="28" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--danger)">二叉平衡树（AVL / 红黑树）</text>
    <text x="200" y="48" text-anchor="middle" font-size="12" fill="var(--fg-muted)">每结点 1 个键，2 路分叉，高瘦结构</text>
    <text x="640" y="28" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--accent-strong)">多路平衡树（B 树，如 m = 1000）</text>
    <text x="640" y="48" text-anchor="middle" font-size="12" fill="var(--fg-muted)">每结点对齐 1 个磁盘页，数百路分叉，矮胖结构</text>
  </g>
  <line x1="400" y1="20" x2="400" y2="324" stroke="var(--line)" stroke-width="1"/>

  <!-- 左侧：瘦高二叉树 -->
  <g stroke="var(--line-strong)" stroke-width="1.6" stroke-linecap="round">
    <line x1="200" y1="84" x2="148" y2="124"/>
    <line x1="200" y1="84" x2="252" y2="124"/>
    <line x1="148" y1="124" x2="120" y2="164"/>
    <line x1="148" y1="124" x2="176" y2="164"/>
    <line x1="252" y1="124" x2="224" y2="164"/>
    <line x1="252" y1="124" x2="280" y2="164"/>
    <line x1="176" y1="164" x2="162" y2="202" stroke-dasharray="3 3"/>
    <line x1="176" y1="164" x2="190" y2="202" stroke-dasharray="3 3"/>
  </g>
  <g font-family="var(--font-mono)" text-anchor="middle" font-size="11" font-weight="700">
    <circle cx="200" cy="84" r="13" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
    <text x="200" y="84" dy="0.35em">K</text>
    <circle cx="148" cy="124" r="13" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
    <text x="148" y="124" dy="0.35em">K</text>
    <circle cx="252" cy="124" r="13" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
    <text x="252" y="124" dy="0.35em">K</text>
    <circle cx="120" cy="164" r="13" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
    <text x="120" y="164" dy="0.35em">K</text>
    <circle cx="176" cy="164" r="13" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
    <text x="176" y="164" dy="0.35em">K</text>
    <circle cx="224" cy="164" r="13" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
    <text x="224" y="164" dy="0.35em">K</text>
    <circle cx="280" cy="164" r="13" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
    <text x="280" y="164" dy="0.35em">K</text>
    <text x="200" y="226" font-family="var(--font-sans)" font-size="13" fill="var(--fg-muted)">⋮ （往下继续展开约 20 层）</text>
    <circle cx="176" cy="256" r="13" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
    <text x="176" y="256" dy="0.35em">K</text>
  </g>
  <text x="200" y="294" text-anchor="middle" font-family="var(--font-sans)" font-size="12.5" font-weight="700" fill="var(--danger)">n = 10⁷ 时树高约 24 层</text>
  <text x="200" y="314" text-anchor="middle" font-family="var(--font-sans)" font-size="12" fill="var(--fg-muted)">最坏约 24 次随机磁盘读页</text>

  <!-- 右侧：矮胖 B 树 -->
  <g stroke="var(--line-strong)" stroke-width="1.6" stroke-linecap="round">
    <line x1="566" y1="108" x2="496" y2="156"/>
    <line x1="640" y1="108" x2="640" y2="156" stroke="var(--accent)" stroke-width="2.1"/>
    <line x1="714" y1="108" x2="784" y2="156"/>
    <line x1="600" y1="184" x2="544" y2="232"/>
    <line x1="640" y1="184" x2="640" y2="232" stroke="var(--accent)" stroke-width="2.1"/>
    <line x1="680" y1="184" x2="736" y2="232"/>
  </g>
  <rect x="530" y="80" width="220" height="28" rx="6" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/>
  <text x="640" y="94" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11.5" font-weight="700" fill="var(--fg)">K₁ | K₂ | K₃ | … | K₉₉₉</text>
  <text x="762" y="94" dy="0.35em" font-family="var(--font-sans)" font-size="11" fill="var(--accent-strong)" font-weight="600">第 1 层（常驻缓冲池）</text>

  <rect x="436" y="156" width="120" height="28" rx="6" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
  <text x="496" y="170" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" fill="var(--fg-muted)">999 个键</text>
  <rect x="576" y="156" width="128" height="28" rx="6" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/>
  <text x="640" y="170" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" font-weight="700" fill="var(--fg)">999 个键（第 2 页）</text>
  <rect x="724" y="156" width="120" height="28" rx="6" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
  <text x="784" y="170" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" fill="var(--fg-muted)">999 个键</text>

  <rect x="492" y="232" width="102" height="28" rx="6" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
  <text x="543" y="246" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" fill="var(--fg-muted)">叶页</text>
  <rect x="602" y="232" width="76" height="28" rx="6" fill="color-mix(in oklab, var(--success) 16%, var(--surface))" stroke="var(--success)" stroke-width="1.9"/>
  <text x="640" y="246" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" font-weight="700" fill="var(--success)">命中页</text>
  <rect x="686" y="232" width="102" height="28" rx="6" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
  <text x="737" y="246" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11" fill="var(--fg-muted)">叶页</text>

  <text x="640" y="294" text-anchor="middle" font-family="var(--font-sans)" font-size="12.5" font-weight="700" fill="var(--success)">n = 10⁷ 时树高仅需 3 层（1000³ = 10⁹）</text>
  <text x="640" y="314" text-anchor="middle" font-family="var(--font-sans)" font-size="12" fill="var(--fg-muted)">最多 3 次读页，根页缓存后只需 2 次磁盘 I/O</text>
</svg>
</div>

> [!NOTE]
> **B 树里的“B”到底代表什么？**
> 两位发明人在原始论文里从未解释过字母 B 的含义。Douglas Comer 在 1979 年发表的经典综述《The Ubiquitous B-Tree》里专门写了一条脚注调侃过这件事：从结构上看它可以是 Balanced（平衡的），Broad（宽阔的）或者 Bushy（茂密的），也有人猜是两位作者所在的 Boeing（波音），还有人建议干脆理解为发明人 Rudolf Bayer 的姓氏[^2]。Bayer 后来在采访中笑着说：“你越去琢磨 B 代表什么，就越能理解 B 树。”

## 结点长什么样，以及 B 树的严格定义

在二叉搜索树里，一个结点只有 1 个关键字 $K$ 和左右 2 棵子树，构成 `左子树 < K < 右子树` 的大小划分。B 树把这个结构直接推广到了 $k$ 个关键字。

如果一个 B 树内部结点存放了 $k$ 个严格递增的关键字 $K_1 < K_2 < \dots < K_k$，那么它就会对应 $k + 1$ 个孩子指针（在数据库文件里就是子页的页号 `PageID`）$P_0, P_1, \dots, P_k$，把整个键空间严格切成 $k + 1$ 个互不相交的区间：

$$
\text{subtree}(P_0) < K_1 < \text{subtree}(P_1) < K_2 < \dots < K_k < \text{subtree}(P_k)
$$

在经典 B 树中，**每一个关键字 $K_i$ 旁边都带着它自己的数据负载（整行记录，或者指向主表记录的行号 `rowid` / 物理地址指针）$D_i$**，不管这个关键字住在根结点，中间层还是叶子层。记住这个细节，它直接决定了后面 B 树的扇出大小，也是它与 B+ 树最核心的分水岭。

<div style="overflow-x:auto; margin:1.25rem 0;">
<svg viewBox="0 0 820 220" width="100%" fill="currentColor" role="img" aria-label="经典 B 树单个结点的内部布局示意图：交替排列子页指针 P0，关键字与数据对 (K1, D1)，子页指针 P1，(K2, D2)，子页指针 P2，一直到 (Kk, Dk) 与 Pk。下方标注每个子指针指向的子树关键字取值范围" style="display:block; min-width:640px; max-width:820px; width:100%; height:auto; margin:0 auto;">
  <text x="410" y="24" text-anchor="middle" font-family="var(--font-sans)" font-size="14" font-weight="700" fill="var(--accent-strong)">经典 B 树结点的内部布局（对应磁盘上的一个数据页 / 索引页）</text>
  <rect x="40" y="48" width="740" height="62" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.9"/>
  <g font-family="var(--font-mono)" text-anchor="middle">
    <rect x="48" y="56" width="44" height="46" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="70" y="79" dy="0.35em" font-size="12.5" font-weight="700" fill="var(--accent-strong)">P₀</text>
    <rect x="98" y="56" width="110" height="46" rx="6" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.3"/>
    <text x="153" y="73" font-size="13" font-weight="700" fill="var(--fg)">K₁</text>
    <text x="153" y="92" font-size="10.5" fill="var(--fg-muted)">数据 / rowid D₁</text>
    <rect x="214" y="56" width="44" height="46" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="236" y="79" dy="0.35em" font-size="12.5" font-weight="700" fill="var(--accent-strong)">P₁</text>
    <rect x="264" y="56" width="110" height="46" rx="6" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.3"/>
    <text x="319" y="73" font-size="13" font-weight="700" fill="var(--fg)">K₂</text>
    <text x="319" y="92" font-size="10.5" fill="var(--fg-muted)">数据 / rowid D₂</text>
    <rect x="380" y="56" width="44" height="46" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="402" y="79" dy="0.35em" font-size="12.5" font-weight="700" fill="var(--accent-strong)">P₂</text>
    <text x="474" y="79" dy="0.35em" font-size="18" font-weight="700" fill="var(--fg-muted)">…</text>
    <rect x="520" y="56" width="54" height="46" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="547" y="79" dy="0.35em" font-size="12" font-weight="700" fill="var(--accent-strong)">Pₖ₋₁</text>
    <rect x="580" y="56" width="110" height="46" rx="6" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.3"/>
    <text x="635" y="73" font-size="13" font-weight="700" fill="var(--fg)">Kₖ</text>
    <text x="635" y="92" font-size="10.5" fill="var(--fg-muted)">数据 / rowid Dₖ</text>
    <rect x="696" y="56" width="76" height="46" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="734" y="79" dy="0.35em" font-size="12.5" font-weight="700" fill="var(--accent-strong)">Pₖ</text>
  </g>
  <g stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round">
    <line x1="70" y1="110" x2="70" y2="152"/>
    <line x1="236" y1="110" x2="236" y2="152"/>
    <line x1="402" y1="110" x2="402" y2="152"/>
    <line x1="547" y1="110" x2="547" y2="152"/>
    <line x1="734" y1="110" x2="734" y2="152"/>
  </g>
  <g font-family="var(--font-mono)" text-anchor="middle" font-size="11.5">
    <rect x="28" y="152" width="84" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.2"/>
    <text x="70" y="168" dy="0.35em" fill="var(--fg)">&lt; K₁</text>
    <rect x="180" y="152" width="112" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.2"/>
    <text x="236" y="168" dy="0.35em" fill="var(--fg)">(K₁, K₂)</text>
    <rect x="346" y="152" width="112" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.2"/>
    <text x="402" y="168" dy="0.35em" fill="var(--fg)">(K₂, K₃)</text>
    <rect x="488" y="152" width="118" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.2"/>
    <text x="547" y="168" dy="0.35em" fill="var(--fg)">(Kₖ₋₁, Kₖ)</text>
    <rect x="690" y="152" width="88" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.2"/>
    <text x="734" y="168" dy="0.35em" fill="var(--fg)">&gt; Kₖ</text>
  </g>
  <text x="410" y="208" text-anchor="middle" font-family="var(--font-sans)" font-size="12" fill="var(--fg-muted)">叶结点的全部子指针 P₀ … Pₖ 均为空指针（NULL），其余结构与内部结点完全一致</text>
</svg>
</div>

有了结点结构，就可以写出 Donald Knuth 在《计算机程序设计艺术》第 3 卷里确立的 **$m$ 阶 B 树（Order-$m$ B-tree）** 严格定义[^3]（约定 $m \ge 3$，因为 $m = 2$ 时每结点最多 1 个键，退化回普通二叉树）：

:::memo m 阶 B 树的五条核心性质

一棵 $m$ 阶（$m \ge 3$）的 B 树要么为空树，要么同时满足以下五条性质：

1. **分叉与关键字上限**：树中每个结点至多有 $m$ 棵子树，因此至多含有 $m - 1$ 个关键字。
2. **根结点下限**：若根结点不是叶结点，则它至少有 2 棵子树（至少 1 个关键字）。如果整棵树只有根一个结点，它至少含有 1 个关键字。
3. **非根结点半满约束**：除根结点外，所有非叶结点至少有 $\lceil m/2 \rceil$ 棵子树，因此所有非根结点（包括非根内部结点与所有叶结点）至少含有 $\lceil m/2 \rceil - 1$ 个关键字。
4. **结点内有序与区间划分**：每个结点内的关键字按升序排列 $K_1 < K_2 < \dots < K_k$，且子指针 $P_i$ 所指子树中的全部关键字严格落在 $(K_i, K_{i+1})$ 之间。
5. **绝对高度平衡**：所有叶结点都出现在同一层上。从根结点到任意一个叶结点的路径长度完全相同。

:::

### 读论文与开源代码时的两个常见记号：阶数 $m$ 与最小度数 $t$

查阅不同书籍或数据库实现源码时，你会碰到两套参数记法：Knuth 等人用**阶数 $m$（order，单结点最大孩子数）**[^3]，而《算法导论》（CLRS）第 18 章用**最小度数 $t$（minimum degree，非根结点最小孩子数）**[^4]。把两套记号放在一起对照一下，以后看任何资料都不会串台：

| 维度 | Knuth 阶数记法（$m \ge 3$） | CLRS 最小度数记法（$t \ge 2$） | 说明 |
| :--- | :--- | :--- | :--- |
| **非根结点关键字数** | $[\lceil m/2 \rceil - 1,\; m - 1]$ | $[t - 1,\; 2t - 1]$ | 当 $m = 2t$ 时两者完全等价（如 $m = 4 \Leftrightarrow t = 2$） |
| **非根内部结点孩子数** | $[\lceil m/2 \rceil,\; m]$ | $[t,\; 2t]$ | 最小度数 $t$ 正好是满孩子数的一半 |
| **根结点关键字数** | $[1,\; m - 1]$ | $[1,\; 2t - 1]$ | 根结点不受半满下限约束 |
| **奇数阶支持** | 支持（如 3 阶 2-3 树，5 阶 B 树） | 仅覆盖偶数阶（$2t$ 恒为偶数） | 本文推导与代码采用更通用的 $m$ 阶记法 |

CLRS 选择 $t$ 是为了工程推导顺手：满结点恰好有 $2t - 1$ 个关键字，拆开时左右严格对称各分 $t - 1$ 个。而现实数据库里，页的容量并不严格按“固定阶数 $m$”卡死，例如 SQLite 的表记录和变长字符串长度各不相同，每个页能塞多少个键取决于 **4096 字节的页空间何时写满**，而不是硬性规定键个数，但“有序拆分，半满下限，向上分裂，向下合并”的骨架与这里讲的 $m$ 阶 B 树完全一致。

> [!TIP]
> 关于**叶结点**与**外部失败结点**：本文把最底层实际存放关键字的结点称为**叶结点**，把它们下面指向空的槽位（`NULL`）称为**外部失败结点**。整棵树若有 $n$ 个关键字，它们把数轴切成 $n + 1$ 个区间，对应的空槽位正好有 $n + 1$ 个。树高 $h$ 统一只计包含关键字的结点层数，不计空槽位。

## 为什么必须规定“半满”下限，以及按 4 KB 页算一笔扇出账

第三条性质要求每个非根结点至少保持大约一半的填充率（$\lceil m/2 \rceil - 1$ 个键），这条约束同时守住了数据库存储里的两件事：

1. **避免磁盘页碎片化**：如果不设下限，经过大量删改后磁盘上会堆满只剩一两个键的空壳页，空间和缓存利用率都会崩盘。规定半满后，每次分裂产生的新页至少有 50% 的空间利用率。A. C. Yao 在 1978 年证明，在随机插入负载下，B 树页的平均填充率稳定在 $\ln 2 \approx 69\%$ 左右[^5]。
2. **锁死最坏情况下的读页次数**：有了 $\lceil m/2 \rceil$ 的最小分叉保证，每一层结点数都呈指数膨胀，树高被严格夹在对数区间内：

$$
\lceil \log_m(n + 1) \rceil \le h \le \left\lfloor \log_{\lceil m/2 \rceil}\!\left(\frac{n + 1}{2}\right) \right\rfloor + 1
$$

如果想看这套树高上下界公式的完整数学推导与例题，可以参考本站的[《树形结构高频计算全拆解》](/posts/tree-calculations-408-guide/#64-m-阶-b-树与-b-树)。这里我们直接拿真实的 4 KB 数据库页来算一笔扇出账。

假设页大小 `PRAGMA page_size = 4096` 字节，页头元数据（页类型标记，自由空间偏移，单元计数等）占 64 字节，剩余 **4032 字节**用来存键，数据和子页号。每个主键（64 位整数）占 8 字节，每个子页号（`PageID`）占 8 字节：

- **场景 A：二级索引页（只存 `Key 8B + 主表 rowid 8B + 子页号 8B`）**

  $$
  16(m - 1) + 8m \le 4032 \implies 24m \le 4048 \implies m = 168
  $$

  一棵 168 阶的索引树，满 3 层就能容纳 $168^3 - 1 \approx 474$ 万条索引项，满 4 层接近 **8 亿条**。即使只按半满（$k = 84$）估算，4 层依然能覆盖百万级数据，5 层轻松过亿。

- **场景 B：把整行业务记录（例如 128 字节的订单行）直接内联在每个键旁边**

  $$
  136(m - 1) + 8m \le 4032 \implies 144m \le 4168 \implies m = 28
  $$

  扇出瞬间从 **168 暴跌到 28**！满 3 层只能装下 $28^3 - 1 = 21{,}951$ 行，装 1000 万行需要 5 到 6 层，每次查询多出两三次随机读页。**这就是为什么现实数据库极少把整行大记录留在经典 B 树的内部结点里**：要么在内部结点只存轻量索引键加行号指针，要么像 B+ 树那样干脆把全部整行数据赶到叶页里。

## 查找操作：一条 `SELECT` 如何在 B 树里落页定位

给定目标关键字 `target`，B 树的查找流程非常干净：

1. **读入根页并做页内查找**：在当前结点有序数组 `node.keys` 中，用二分查找定位第一个大于等于 `target` 的下标 `i`。
2. **命中即返回**：若 `node.keys[i] == target`，直接命中，取出对应的数据或行号指针返回。
3. **沿区间子页号下降**：若当前已经是叶结点，说明目标落进了空槽位，整棵树不存在该记录，返回空。否则读入子页 `node.children[i]`，重复第 1 步。

可以单步播放下面这个 4 阶 B 树的查找演示，顶部可以切换“命中路径（查找 27）”和“失败路径（查找 16）”两个场景：

:::animation b-tree
mode: search
:::

留意一个容易被忽略的复杂度真相：

- **磁盘读页次数**：每层读 1 页，最坏为 $O(h) = O(\log_m n)$。
- **CPU 关键字比较次数**：若页内做二分查找，每层最多比较 $\lceil \log_2 m \rceil$ 次，乘以树高 $O(\log_m n)$，由换底公式得：

$$
\log_m n \cdot \log_2 m = \frac{\ln n}{\ln m} \cdot \frac{\ln m}{\ln 2} = \log_2 n
$$

**B 树并没有把总比较次数降到 $O(\log_2 n)$ 以下，它真正做的交易是把随机磁盘 I/O 换成了 CPU 缓存内的连续内存比较**，把原本要跨页跳十几次的指针追逐，折叠进了一次 4 KB 页读入之后的页内二分查找。

### 联动 SQL：把 `WHERE`，`BETWEEN` 和 `ORDER BY` 放进 `EXPLAIN QUERY PLAN` 里看

光看示意图还不够，我们直接拿 SQLite 建一张 5 万行的 `orders` 表（`id INTEGER PRIMARY KEY, user_id, amount, note`），在本机真实跑一遍 `EXPLAIN QUERY PLAN`，亲眼看看有索引和没索引时数据库执行计划到底发生了什么变化：

:::terminal powershell SQLite 5 万行订单表建索引前后的页数与执行计划实测
PS> python .\probe_sqlite_btree.py
page_size: 4096
page_count before index: 459

NO IDX | SELECT * FROM orders WHERE id = 25000              -> ['SEARCH orders USING INTEGER PRIMARY KEY (rowid=?)']
NO IDX | SELECT * FROM orders WHERE user_id = 42            -> ['SCAN orders']
NO IDX | SELECT * FROM orders WHERE user_id BETWEEN 40 AND 45 -> ['SCAN orders']
NO IDX | SELECT * FROM orders ORDER BY user_id LIMIT 10     -> ['SCAN orders', 'USE TEMP B-TREE FOR ORDER BY']

# 执行 CREATE INDEX idx_orders_user_id ON orders(user_id) 之后：
page_count after index: 586

W/ IDX | SELECT * FROM orders WHERE id = 25000              -> ['SEARCH orders USING INTEGER PRIMARY KEY (rowid=?)']
W/ IDX | SELECT * FROM orders WHERE user_id = 42            -> ['SEARCH orders USING INDEX idx_orders_user_id (user_id=?)']
W/ IDX | SELECT * FROM orders WHERE user_id BETWEEN 40 AND 45 -> ['SEARCH orders USING INDEX idx_orders_user_id (user_id>? AND user_id<?)']
W/ IDX | SELECT * FROM orders ORDER BY user_id LIMIT 10     -> ['SCAN orders USING INDEX idx_orders_user_id']
W/ IDX | SELECT user_id FROM orders WHERE user_id = 42      -> ['SEARCH orders USING COVERING INDEX idx_orders_user_id (user_id=?)']
:::

把这五条输出和前面刚学的 B 树结构逐条对上号，SQL 索引的底层逻辑瞬间就透明了：

1. **为什么 `WHERE id = 25000` 天生走 `SEARCH`？**
   在 SQLite 里，`INTEGER PRIMARY KEY` 就是表的内置主键（`rowid`），整张表的数据行本身就是按 `id` 组织在一棵 B+ 树里的（这 5 万行一共占了 459 个 4 KB 页，约 1.84 MB）。按主键查就是直接从根页顺着区间下降定位。
2. **执行 `CREATE INDEX` 到底干了什么？**
   文件总页数从 **459 页涨到了 586 页**，多出来的 127 个 4 KB 页（约 508 KB），就是 SQLite 为 `user_id` 单独建出来的一棵**二级索引 B 树**（平均每页塞进了约 393 条 `(user_id, rowid)` 索引项）。以后查 `WHERE user_id = 42`，引擎先在这棵只有 3 层左右的小索引树里做 `SEARCH` 拿到目标行的 `rowid`，再拿 `rowid` 回主表取整行数据（这一步在数据库里叫**回表**）。
3. **为什么 `BETWEEN 40 AND 45` 也能用上索引？**
   因为 B 树结点内和子树间都严格保持关键字有序，引擎只要沿索引树找到 `40` 的起点，接着按中序顺序往后读到 `45` 为止即可。如果是哈希表索引，区间查询就彻底抓瞎了。
4. **为什么 `ORDER BY user_id LIMIT 10` 里的 `USE TEMP B-TREE FOR ORDER BY` 消失了？**
   没建索引前，SQLite 必须把 5 万行全扫一遍，在内存或临时文件里**现场临时建一棵 B 树排序**才能拿出前 10 条。建完索引后，`idx_orders_user_id` 这棵 B 树里的关键字天然就是按 `user_id` 排好序的，引擎直接顺着索引最左端取前 10 条就收工，连排序都省了。
5. **为什么最后一条只查 `SELECT user_id` 时多出了 `COVERING INDEX`？**
   因为查询要的列 `user_id` 已经完整躺在索引 B 树的结点里了，引擎查完索引树直接交卷，连回表读主表页的步骤都省掉了，这就是数据库优化里常说的**覆盖索引（Covering Index）**。

## 插入与分裂：一条 `INSERT` 如何让树“向上长高”

学完二叉搜索树和 AVL 树，人很容易形成“新结点挂在叶子下面，树是向下长的”的直觉。**B 树恰恰相反：它永远先往叶结点写数据，却只靠根结点分裂“向上长高”。**

因为 B 树要求所有叶结点严格齐平。如果在某个叶子下面私自挂出一层，那一条路径就会比别的路径深，平衡立刻破坏。所以 B 树的插入采用自底向上（Bottom-Up）的分裂机制：

1. **下降到叶结点**：像查找一样从根一路走到最底层的目标叶结点。**无论途经什么内部结点，新关键字永远先写进叶结点。**
2. **有序插入并判断是否上溢**：把新键插进叶结点的有序数组。若关键字数仍 $\le m - 1$，插入直接结束。
3. **发生上溢（Overflow，关键字数达到 $m$）就页分裂（Page Split）**：
   - 取分裂中心下标（0-based）：`mid = floor((m - 1) / 2)`。
   - **左半留原页**：保留 `0 .. mid - 1` 的 $\lceil m/2 \rceil - 1$ 个关键字。
   - **中间键上提（Promote）**：把 `keys[mid]` 抽出来，插入父结点的对应位置，充当新裂开的两个子页的分界线。
   - **右半建新页**：新分配一个页作为右兄弟，拿走 `mid + 1 .. m - 1` 的 $\lfloor m/2 \rfloor$ 个关键字，挂到父结点刚上提关键字的右侧。
   - 如果上溢的是**内部结点**（下层上提传导上来），它原本带着 $m + 1$ 个子页指针，按 `mid + 1` 一刀两断：前 `mid + 1` 个归左页，剩余的归右页。
4. **连锁传导与根分裂**：如果父结点吸收上提键后也达到了 $m$ 个键，就继续向上分裂。若一路传导到**根结点自身上溢**，就把根拆成左右两半，再为上提的中间键新建一个**全新的根页**指向它们。**此时整棵树高加 1，全部叶结点同时下沉一层，天然保持齐平。**

验证一下分裂下标 `mid = floor((m - 1) / 2)` 对奇数阶和偶数阶都严丝合缝：
- **$m = 5$（键数范围 `[2, 4]`）**：溢出有 5 个键 `[10, 20, 25, 30, 40]`，`mid = 2` -> 左 `[10, 20]`（2 键），上提 `25`，右 `[30, 40]`（2 键），完全对称。
- **$m = 4$（键数范围 `[1, 3]`）**：溢出有 4 个键 `[10, 20, 30, 40]`，`mid = 1` -> 左 `[10]`（1 键），上提 `20`，右 `[30, 40]`（2 键），两边都满足下限。

下面用 3 阶 B 树（每结点 1 到 2 个键，3 个键触发上溢）把插入分裂动态走一遍。建议切到第二个场景“级联分裂”，看一次叶子写入怎样把满父结点和满根结点一路顶裂：

:::animation b-tree
mode: insert
:::

### 联动 SQL：为什么数据库表更偏爱单调递增主键而不是随机 UUID

理解了页分裂，就能立刻看懂数据库建模里一条著名的工程建议：**为什么表的主键（或聚簇索引键）往往优先选单调递增的整数（如 `INTEGER PRIMARY KEY` 或雪花算法 ID），而尽量避免无序的随机 UUID v4？**

- **单调递增键 `INSERT`**：每一条新记录永远比现有最大键更大，永远落到最右侧的那个叶页尾部。只有最右叶写满时才追加新页，历史老页几乎不再改动，页填充率极高，而且磁盘写入高度顺序化，CPU 缓存与缓冲池命中率极佳。
- **随机 UUID `INSERT`**：新键值随机散落在整个键空间的任意位置，每一条 `INSERT` 都可能把一个已经写满的中间老页硬生生劈成两半（Page Split）。不仅要分配新页，搬运半页字节，更新父页并写入更多 WAL 日志（写放大），还会把大量原本装满的页劈成半空，让整个数据库文件凭空膨胀 30% 以上，同时拉低缓存命中率。

> [!NOTE]
> **工程里的另一种分裂策略：CLRS 主动分裂**
> 除了上面先写叶子再回溯的自底向上分裂，《算法导论》第 18 章还介绍过**自顶向下主动分裂（Top-Down Proactive Split）**[^4]：下降途中只要碰到满结点（$2t - 1$ 个键）就立刻预先拆开，保证到达叶子时父结点一定有空位，从而一趟下降走完无需回溯，也避免了并发加锁时的反向加锁死锁。不过它只适用于偶数阶（$m = 2t$），并且会引入一些原本不必发生的提前分裂，所以单机存储引擎里最主流的依然是自底向上分裂配锁耦合（Latch Crabbing）。

## 删除与下溢修复：一条 `DELETE` 如何让树“向下变矮”

删除是 B 树里分支最多，最容易漏改指针的操作。只要拆成清晰的两步，全部情况就能收束成极规整的逻辑。

### 第一步：把内部结点的删除统一归约为叶结点的删除

假设要删除的关键字 $K_i$ 住在**内部结点**里。它左右两边各挂着一棵非空子树 $P_i$ 和 $P_{i+1}$，不能直接挖掉留个空洞。解法和二叉搜索树删双孩子结点完全一样，就是**找替身**：

- 取 $K_i$ 的**直接前驱**：沿左子指针 $P_i$ 下去，一直贴着最右边走到叶结点，拿出它的最大关键字。
- 或者取 $K_i$ 的**直接后继**：沿右子指针 $P_{i+1}$ 下去，一直贴着最左边走到叶结点，拿出它的最小关键字。

用替身覆盖内部结点里的 $K_i$，整棵树的有序性丝毫不变，任务就被归约为**“删除那个叶结点里的替身关键字”**。

### 第二步：处理叶结点删后的下溢（Underflow）

从叶结点删掉一个关键字后，检查它还剩几个键：

1. **剩余键数仍 $\ge \lceil m/2 \rceil - 1$（或是非空根结点）**：完全合法，删除直接结束。
2. **发生下溢（键数掉到 $\lceil m/2 \rceil - 2$），但相邻兄弟“够借”**：
   只要左兄弟或右兄弟的关键字数**严格大于下限**（$> \lceil m/2 \rceil - 1$），就可以向它借一个键来补位。注意**不能把兄弟的键直接横着搬过来**（会打破与父分隔键的大小关系），必须绕父结点转一圈：
   - **向右兄弟借（左旋）**：父分隔键 `parent.keys[idx]` 下沉到当前结点末尾，右兄弟最小键 `right.keys[0]` 上提顶替父分隔键。**如果发生在向上回溯的内部结点上，右兄弟最左边的子指针 `right.children[0]` 必须同步过继给当前结点当最右孩子。**
   - **向左兄弟借（右旋）**：完全对称，父分隔键 `parent.keys[idx - 1]` 下沉到当前结点头部，左兄弟最大键 `left.keys[-1]` 上提顶替父分隔键。若是内部结点，左兄弟最右边的子指针同步过继给当前结点当最左孩子。
   借键后父结点键数不变，下溢当场终结。
3. **发生下溢，且相邻兄弟都“刚好卡在下限”（不够借），执行合并（Merge）**：
   把当前结点，一个相邻兄弟，以及夹在中间的那个父分隔键**三合一**并成一个结点，同时把两者的孩子指针列表首尾拼接。
   合并后的结点会不会反过来上溢？算一下总键数：

   $$
   (\lceil m/2 \rceil - 2) + 1 + (\lceil m/2 \rceil - 1) = 2\lceil m/2 \rceil - 2 \le m - 1
   $$

   偶数阶时 $2k - 2 < 2k - 1 = m - 1$，奇数阶时 $2k - 2 = m - 1$，**合并结果永远不会上溢**。真正变少的是父结点（交出了 1 个分隔键），所以对父结点递归执行同样的下溢检查。
4. **合并的终点：根结点塌缩（Root Collapse）**：
   如果下溢一路传导到根结点，且根结点原本只剩 1 个键，把这个唯一键拉下来合并两个孩子之后，根结点变成 **0 个键，仅剩 1 个合并后的孩子**。直接摘除空根，让唯一孩子成为新根。**此时整棵 B 树高度减 1，且所有叶结点依然齐平。** 这是 B 树变矮的唯一方式。

<div style="overflow-x:auto; margin:1.25rem 0;">
<svg viewBox="0 0 880 310" width="100%" fill="currentColor" role="img" aria-label="B 树删除下溢修复的两种核心机制对照图：左边展示向右兄弟借键旋转，父分隔键 20 下沉，右兄弟最小键 50 上提，同时右兄弟最左子树 T3 过继给左结点；右边展示兄弟不够借时的合并，拉下父分隔键 30 与左右兄弟拼成新结点，父结点少一个键并向上传导检查" style="display:block; min-width:680px; max-width:880px; width:100%; height:auto; margin:0 auto;">
  <g font-family="var(--font-sans)">
    <text x="215" y="26" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">① 兄弟够借：父子旋转借键（含子树过继）</text>
    <text x="660" y="26" text-anchor="middle" font-size="14" font-weight="700" fill="var(--warning)">② 兄弟不够借：拉下父键三合一合并</text>
  </g>
  <line x1="440" y1="16" x2="440" y2="298" stroke="var(--line)" stroke-width="1"/>

  <defs>
    <marker id="bt-arr-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)"/>
    </marker>
    <marker id="bt-arr-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--warning)"/>
    </marker>
  </defs>

  <rect x="172" y="54" width="86" height="32" rx="7" fill="color-mix(in oklab, var(--accent) 12%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/>
  <text x="215" y="70" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">20</text>
  <text x="215" y="47" text-anchor="middle" font-family="var(--font-sans)" font-size="10.5" fill="var(--accent-strong)">父分隔键</text>

  <line x1="184" y1="86" x2="112" y2="148" stroke="var(--line-strong)" stroke-width="1.5"/>
  <line x1="246" y1="86" x2="318" y2="148" stroke="var(--line-strong)" stroke-width="1.5"/>

  <rect x="72" y="148" width="80" height="32" rx="7" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="5 3"/>
  <text x="112" y="164" dy="0.35em" text-anchor="middle" font-family="var(--font-sans)" font-size="12" font-weight="700" fill="var(--danger)">下溢结点</text>

  <rect x="266" y="148" width="104" height="32" rx="7" fill="color-mix(in oklab, var(--warning) 12%, var(--surface))" stroke="var(--warning)" stroke-width="1.8"/>
  <line x1="318" y1="152" x2="318" y2="176" stroke="var(--line)" stroke-width="1.1"/>
  <text x="292" y="164" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--warning)">50</text>
  <text x="344" y="164" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">70</text>

  <path d="M 176 74 Q 112 88 112 142" fill="none" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#bt-arr-accent)"/>
  <text x="114" y="102" text-anchor="middle" font-family="var(--font-sans)" font-size="11" font-weight="700" fill="var(--accent-strong)">1. 父键下沉</text>

  <path d="M 292 144 Q 290 88 262 72" fill="none" stroke="var(--warning)" stroke-width="1.8" marker-end="url(#bt-arr-warn)"/>
  <text x="326" y="102" text-anchor="middle" font-family="var(--font-sans)" font-size="11" font-weight="700" fill="var(--warning)">2. 兄弟最小键上提</text>

  <line x1="274" y1="180" x2="254" y2="226" stroke="var(--warning)" stroke-width="1.5" stroke-dasharray="4 3"/>
  <rect x="228" y="226" width="52" height="28" rx="6" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.4"/>
  <text x="254" y="240" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="11.5" font-weight="700">T₃</text>

  <path d="M 224 238 Q 160 236 142 184" fill="none" stroke="var(--accent)" stroke-width="1.7" stroke-dasharray="4 3" marker-end="url(#bt-arr-accent)"/>
  <text x="164" y="268" text-anchor="middle" font-family="var(--font-sans)" font-size="11" font-weight="700" fill="var(--accent-strong)">3. 若为内部结点：T₃ 过继作右孩子</text>
  <text x="215" y="294" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" fill="var(--fg-muted)">父结点键数不变，下溢当场终结</text>

  <rect x="594" y="54" width="132" height="32" rx="7" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.6"/>
  <line x1="660" y1="58" x2="660" y2="82" stroke="var(--line)" stroke-width="1.1"/>
  <rect x="600" y="58" width="54" height="24" rx="4" fill="color-mix(in oklab, var(--warning) 20%, var(--surface))"/>
  <text x="627" y="70" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--warning)">30</text>
  <text x="693" y="70" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">80</text>

  <rect x="498" y="136" width="84" height="30" rx="7" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
  <text x="540" y="151" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="12.5" font-weight="700">15</text>
  <text x="540" y="128" text-anchor="middle" font-family="var(--font-sans)" font-size="10.5" fill="var(--fg-muted)">左兄卡下限</text>

  <rect x="668" y="136" width="84" height="30" rx="7" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="5 3"/>
  <text x="710" y="151" dy="0.35em" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" font-weight="700" fill="var(--danger)">下溢结点</text>

  <path d="M 627 88 L 627 204" fill="none" stroke="var(--warning)" stroke-width="1.9" marker-end="url(#bt-arr-warn)"/>
  <path d="M 548 168 Q 560 198 590 212" fill="none" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#bt-arr-accent)"/>
  <path d="M 702 168 Q 690 198 662 212" fill="none" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#bt-arr-accent)"/>
  <text x="748" y="108" text-anchor="middle" font-family="var(--font-sans)" font-size="11" font-weight="700" fill="var(--warning)">拉下分隔键 30</text>

  <rect x="556" y="210" width="142" height="34" rx="7" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.9"/>
  <line x1="627" y1="214" x2="627" y2="240" stroke="var(--line)" stroke-width="1.1"/>
  <text x="592" y="227" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">15</text>
  <text x="662" y="227" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--warning)">30</text>

  <text x="660" y="268" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" font-weight="700" fill="var(--success)">合并结果总键数 ≤ m − 1，永不上溢</text>
  <text x="660" y="294" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" fill="var(--fg-muted)">父结点少 1 个键，需向上递归检查是否下溢或根塌缩</text>
</svg>
</div>

下面这个交互演示准备了三个完整场景，分别是“借键旋转”，“内部删除与合并（含内部结点带子树指针借键）”，以及“级联合并与根塌缩（树高 3 降为 2）”，建议逐个切过去单步走一遍：

:::animation b-tree
mode: delete
:::

### 联动 SQL：为什么 `DELETE` 掉 80% 的数据后 `.db` 文件体积一点没变

刚才那张 5 万行，占了 586 个 4 KB 页的 `orders` 表，如果我们直接删掉 4 万行（80% 的数据），再看 SQLite 的页统计，会得到一组非常有意思的实测数字：

:::terminal powershell SQLite 大批量 DELETE 后的页数，空闲页链表与 VACUUM 实测
# 执行 DELETE FROM orders WHERE id > 10000 之后：
after DELETE 40000 rows -> page_count: 586   freelist_count: 438

# 执行 VACUUM 之后：
after VACUUM            -> page_count: 118   freelist_count: 0
:::

这个现象正好解释了生产级 B 树存储引擎在删除时的两个工程权衡：

1. **空出来的页先挂进空闲链表（Freelist），不立刻截断文件**：大量删除引发页合并后，整整 438 个 4 KB 页被释放成了空页，但 SQLite 并没有立刻把 `.db` 文件从 586 页缩小，而是把这些空页登记到内部空闲链表（`freelist_count = 438`）里留给后续的 `INSERT` 复用，避免操作系统频繁缩放文件带来的开销。只有当你主动执行 `VACUUM` 重建整棵 B 树时，文件才会真正压回 118 页。
2. **现实引擎往往会放宽“严格半满合并”**：在高频增删的并发数据库里，如果刚在 50% 阈值处把两个页合并，下一毫秒新 `INSERT` 进来又把它们劈开，就会陷入来回抖动（Thrashing）。因此 PostgreSQL，MySQL InnoDB 等引擎在删除时常常允许页短暂低于 50% 甚至等到整页清空再统一回收，或者把回收动作交给后台清理线程完成。

## 低阶特例与红黑树的隐秘桥梁：2-3 树与 2-3-4 树

把目光从几百阶的磁盘 B 树拉回内存，看看两种阶数最低的 B 树：

- **3 阶 B 树（2-3 树）**：每个内部结点有 2 个或 3 个孩子（存 1 个或 2 个关键字）。它是 John Hopcroft 在 1970 年独立提出的结构，也是前面动画里演示分裂与合并时最清爽的模型。
- **4 阶 B 树（2-3-4 树）**：每个内部结点有 2 个，3 个或 4 个孩子（存 1 个，2 个或 3 个关键字），按孩子数分别叫 **2-结点**，**3-结点** 和 **4-结点**。

1972 年，正是 B 树的发明人之一 Rudolf Bayer 提出了一种把 4 阶 B 树装进普通二叉树里的表示法，叫“对称二叉 B 树（Symmetric Binary B-Tree）”[^6]。1978 年，Leo J. Guibas 和 Robert Sedgewick 给这套表示法加上了“红”与“黑”两种颜色标记，**红黑树（Red-Black Tree）**就此诞生[^7]。

把 2-3-4 树的三种结点翻译成红黑树，规则只有三行：

- **2-结点 `[B]`** $\longleftrightarrow$ 1 个**黑色**结点 `B`。
- **3-结点 `[A | B]`** $\longleftrightarrow$ 1 个**黑色**父结点带 1 个**红色**孩子（`B` 黑 `A` 红左倾，或者 `A` 黑 `B` 红右倾，两种拆法都合法）。
- **4-结点 `[A | B | C]`** $\longleftrightarrow$ 中间键 `B` 做**黑色**父结点，左右 `A` 和 `C` 两个都做**红色**孩子。

<div style="overflow-x:auto; margin:1.25rem 0;">
<svg viewBox="0 0 860 280" width="100%" fill="currentColor" role="img" aria-label="2-3-4 树（4 阶 B 树）与红黑树子树的等价映射图：2-结点 [B] 对应单个黑结点 B；3-结点 [A, B] 对应黑父配一个红子（左倾或右倾皆可）；4-结点 [A, B, C] 对应中间黑父 B 配左右两个红子 A 和 C" style="display:block; min-width:660px; max-width:860px; width:100%; height:auto; margin:0 auto;">
  <text x="430" y="24" text-anchor="middle" font-family="var(--font-sans)" font-size="14.5" font-weight="700" fill="var(--accent-strong)">4 阶 B 树（2-3-4 树）结点与红黑树子树的严格等价映射</text>
  <line x1="220" y1="44" x2="220" y2="262" stroke="var(--line)" stroke-width="1"/>
  <line x1="560" y1="44" x2="560" y2="262" stroke="var(--line)" stroke-width="1"/>
  <text x="110" y="54" text-anchor="middle" font-family="var(--font-sans)" font-size="13" font-weight="700">2-结点（1 键 2 叉）</text>
  <rect x="82" y="72" width="56" height="30" rx="7" fill="var(--surface-2)" stroke="var(--accent)" stroke-width="1.7"/>
  <text x="110" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">B</text>
  <text x="110" y="130" text-anchor="middle" font-family="var(--font-sans)" font-size="16" fill="var(--fg-muted)">↕</text>
  <circle cx="110" cy="176" r="18" fill="var(--fg)" stroke="var(--fg)" stroke-width="1.8"/>
  <text x="110" y="176" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--bg)">B</text>
  <text x="110" y="244" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" fill="var(--fg-muted)">单个黑色结点</text>
  <text x="390" y="54" text-anchor="middle" font-family="var(--font-sans)" font-size="13" font-weight="700">3-结点（2 键 3 叉）</text>
  <rect x="344" y="72" width="92" height="30" rx="7" fill="var(--surface-2)" stroke="var(--accent)" stroke-width="1.7"/>
  <line x1="390" y1="76" x2="390" y2="98" stroke="var(--line)" stroke-width="1.1"/>
  <text x="367" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">A</text>
  <text x="413" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">B</text>
  <text x="390" y="130" text-anchor="middle" font-family="var(--font-sans)" font-size="16" fill="var(--fg-muted)">↕</text>
  <line x1="322" y1="168" x2="284" y2="210" stroke="var(--danger)" stroke-width="2.2"/>
  <circle cx="322" cy="168" r="17" fill="var(--fg)" stroke="var(--fg)" stroke-width="1.8"/>
  <text x="322" y="168" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--bg)">B</text>
  <circle cx="284" cy="210" r="17" fill="var(--danger)" stroke="var(--danger)" stroke-width="1.8"/>
  <text x="284" y="210" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--accent-fg)">A</text>
  <text x="390" y="192" text-anchor="middle" font-family="var(--font-sans)" font-size="12" fill="var(--fg-muted)">或</text>
  <line x1="454" y1="168" x2="492" y2="210" stroke="var(--danger)" stroke-width="2.2"/>
  <circle cx="454" cy="168" r="17" fill="var(--fg)" stroke="var(--fg)" stroke-width="1.8"/>
  <text x="454" y="168" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--bg)">A</text>
  <circle cx="492" cy="210" r="17" fill="var(--danger)" stroke="var(--danger)" stroke-width="1.8"/>
  <text x="492" y="210" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--accent-fg)">B</text>
  <text x="390" y="244" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" fill="var(--fg-muted)">黑父配 1 个红子（左右倾均可）</text>
  <text x="710" y="54" text-anchor="middle" font-family="var(--font-sans)" font-size="13" font-weight="700">4-结点（3 键 4 叉）</text>
  <rect x="646" y="72" width="128" height="30" rx="7" fill="var(--surface-2)" stroke="var(--accent)" stroke-width="1.7"/>
  <line x1="689" y1="76" x2="689" y2="98" stroke="var(--line)" stroke-width="1.1"/>
  <line x1="732" y1="76" x2="732" y2="98" stroke="var(--line)" stroke-width="1.1"/>
  <text x="668" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">A</text>
  <text x="710" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">B</text>
  <text x="753" y="87" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700">C</text>
  <text x="710" y="130" text-anchor="middle" font-family="var(--font-sans)" font-size="16" fill="var(--fg-muted)">↕</text>
  <line x1="710" y1="168" x2="660" y2="210" stroke="var(--danger)" stroke-width="2.2"/>
  <line x1="710" y1="168" x2="760" y2="210" stroke="var(--danger)" stroke-width="2.2"/>
  <circle cx="710" cy="168" r="17" fill="var(--fg)" stroke="var(--fg)" stroke-width="1.8"/>
  <text x="710" y="168" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--bg)">B</text>
  <circle cx="660" cy="210" r="17" fill="var(--danger)" stroke="var(--danger)" stroke-width="1.8"/>
  <text x="660" y="210" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--accent-fg)">A</text>
  <circle cx="760" cy="210" r="17" fill="var(--danger)" stroke="var(--danger)" stroke-width="1.8"/>
  <text x="760" y="210" dy="0.35em" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--accent-fg)">C</text>
  <text x="710" y="244" text-anchor="middle" font-family="var(--font-sans)" font-size="11.5" fill="var(--fg-muted)">中间键做黑父，左右两键做红子</text>
</svg>
</div>

拿这张映射图去对照红黑树那些看似神秘的规则，每一条瞬间都有了直白的几何解释：

| 2-3-4 树（4 阶 B 树）里的事实 | 翻译成红黑树里的规则或操作 |
| :--- | :--- |
| 每个 B 树结点里恰好有 **1 个黑色代表键** | 2-3-4 树的层高 = 红黑树的**黑高（Black Height）** |
| 所有叶结点处在同一层 | 根到任意空叶的路径经过的**黑结点数量完全相同** |
| 一个结点最多 3 个键（黑父 + 红左 + 红右） | **不能有两个红色结点父子相连**（否则等价于出现了违法的 5-结点） |
| 4-结点满后分裂，中间键上提并入父结点 | 红黑树的**变色（Color Flip）**：两红子变黑，黑父变红向上融进上一层 |
| 往 3-结点插新键时插在了歪斜的一侧 | 红黑树的**左旋或右旋**：把一字排开的红红父子拧成“一黑带两红”的 4-结点 |

看到这里，前面 AVL 树结尾留下的伏笔就彻底接上了：红黑树本质上就是**用二叉树指针模拟 4 阶 B 树**，把“多键结点”藏在了红边里，把“分裂与合并”翻译成了染色与旋转。

## 完整代码实现（Python / C++ / Java）

下面三份代码实现同一套**任意 $m$ 阶 B 树（$m \ge 3$）**：

- 结点内查找统一用二分查找（Python `bisect_left`，C++ `std::lower_bound`，Java 手写 `lowerBound`）。
- 插入采用自底向上分裂，分裂中心固定为 `mid = (m - 1) // 2`，根分裂时新建根结点长高。
- 删除统一把内部结点替换成左子树最右端的直接前驱，归约到叶子删除后回溯调用 `fix_underflow`：优先向左兄弟借，其次向右兄弟借（内部结点同步过继边界子树），两边都卡在下限时拉下父分隔键合并，最后检查空根塌缩。

三份代码均已在 $m = 3, 4, 5, 6, 7$ 下跑通随机乱序与顺序增删测试，每一步都校验满足全部五条 B 树性质。

:::tabs
```python
from __future__ import annotations
from bisect import bisect_left
import math


class BTreeNode:
    def __init__(self, leaf: bool = True) -> None:
        self.keys: list[int] = []
        self.children: list[BTreeNode] = []
        self.leaf: bool = leaf


class BTree:
    """m 阶 B 树（m >= 3，非根结点键数范围 [ceil(m/2)-1, m-1]）。"""

    def __init__(self, order: int = 5) -> None:
        if order < 3:
            raise ValueError("B 树的阶数 m 必须大于等于 3")
        self.m = order
        self.max_keys = order - 1
        self.min_keys = math.ceil(order / 2) - 1
        self.root = BTreeNode(leaf=True)

    # 1. 查找：命中返回 (结点, 键下标)，否则返回 None
    def search(self, key: int) -> tuple[BTreeNode, int] | None:
        node = self.root
        while True:
            i = bisect_left(node.keys, key)
            if i < len(node.keys) and node.keys[i] == key:
                return (node, i)
            if node.leaf:
                return None
            node = node.children[i]

    # 2. 插入：自顶向下落到叶结点，再自底向上处理上溢分裂
    def insert(self, key: int) -> None:
        promoted = self._insert(self.root, key)
        if promoted is not None:
            mid_key, right = promoted
            new_root = BTreeNode(leaf=False)
            new_root.keys = [mid_key]
            new_root.children = [self.root, right]
            self.root = new_root

    def _insert(self, node: BTreeNode, key: int) -> tuple[int, BTreeNode] | None:
        i = bisect_left(node.keys, key)
        if i < len(node.keys) and node.keys[i] == key:
            return None  # 已存在相同关键字，忽略重复插入

        if node.leaf:
            node.keys.insert(i, key)
        else:
            promoted = self._insert(node.children[i], key)
            if promoted is None:
                return None
            mid_key, right = promoted
            node.keys.insert(i, mid_key)
            node.children.insert(i + 1, right)

        if len(node.keys) <= self.max_keys:
            return None
        return self._split(node)

    def _split(self, node: BTreeNode) -> tuple[int, BTreeNode]:
        mid = (self.m - 1) // 2
        mid_key = node.keys[mid]

        right = BTreeNode(leaf=node.leaf)
        right.keys = node.keys[mid + 1 :]
        node.keys = node.keys[:mid]

        if not node.leaf:
            right.children = node.children[mid + 1 :]
            node.children = node.children[: mid + 1]

        return mid_key, right

    # 3. 删除：内部键用直接前驱替换，再统一按叶子删除并回溯修复下溢
    def delete(self, key: int) -> None:
        self._delete(self.root, key)
        # 根结点被掏空且还有唯一孩子时，摘除空根，树高减 1
        if not self.root.leaf and len(self.root.keys) == 0:
            self.root = self.root.children[0]

    def _delete(self, node: BTreeNode, key: int) -> None:
        i = bisect_left(node.keys, key)

        if i < len(node.keys) and node.keys[i] == key:
            if node.leaf:
                node.keys.pop(i)
            else:
                # 内部结点：取左子树最右端的直接前驱顶替，再删叶子里的前驱
                pred = self._max_key(node.children[i])
                node.keys[i] = pred
                self._delete(node.children[i], pred)
                self._fix_underflow(node, i)
            return

        if node.leaf:
            return  # 关键字不存在

        self._delete(node.children[i], key)
        self._fix_underflow(node, i)

    def _max_key(self, node: BTreeNode) -> int:
        while not node.leaf:
            node = node.children[-1]
        return node.keys[-1]

    def _fix_underflow(self, parent: BTreeNode, idx: int) -> None:
        child = parent.children[idx]
        if len(child.keys) >= self.min_keys:
            return

        # 优先向左兄弟借键（右旋：父分隔键下沉，左兄弟最大键上提）
        if idx > 0 and len(parent.children[idx - 1].keys) > self.min_keys:
            left = parent.children[idx - 1]
            child.keys.insert(0, parent.keys[idx - 1])
            parent.keys[idx - 1] = left.keys.pop()
            if not left.leaf:
                child.children.insert(0, left.children.pop())
            return

        # 其次向右兄弟借键（左旋：父分隔键下沉，右兄弟最小键上提）
        if idx + 1 < len(parent.children) and len(parent.children[idx + 1].keys) > self.min_keys:
            right = parent.children[idx + 1]
            child.keys.append(parent.keys[idx])
            parent.keys[idx] = right.keys.pop(0)
            if not right.leaf:
                child.children.append(right.children.pop(0))
            return

        # 左右兄弟都卡在下限：拉下父分隔键合并
        if idx > 0:
            self._merge(parent, idx - 1)
        else:
            self._merge(parent, idx)

    def _merge(self, parent: BTreeNode, left_idx: int) -> None:
        left = parent.children[left_idx]
        right = parent.children[left_idx + 1]
        sep = parent.keys.pop(left_idx)
        left.keys.append(sep)
        left.keys.extend(right.keys)
        if not left.leaf:
            left.children.extend(right.children)
        parent.children.pop(left_idx + 1)
```

```cpp
#include <algorithm>
#include <cstddef>
#include <iterator>
#include <memory>
#include <optional>
#include <stdexcept>
#include <utility>
#include <vector>

class BTree {
public:
    struct Node {
        bool leaf;
        std::vector<int> keys;
        std::vector<std::unique_ptr<Node>> children;
        explicit Node(bool is_leaf) : leaf(is_leaf) {}
    };

    // m 阶 B 树（m >= 3，非根结点键数范围 [ceil(m/2)-1, m-1]）
    explicit BTree(int order = 5)
        : m_(order),
          max_keys_(order - 1),
          min_keys_((order + 1) / 2 - 1),
          root_(std::make_unique<Node>(true)) {
        if (order < 3) throw std::invalid_argument("order must be >= 3");
    }

    // 1. 查找
    bool contains(int key) const {
        const Node* node = root_.get();
        while (true) {
            auto it = std::lower_bound(node->keys.begin(), node->keys.end(), key);
            std::size_t idx = static_cast<std::size_t>(it - node->keys.begin());
            if (idx < node->keys.size() && node->keys[idx] == key) return true;
            if (node->leaf) return false;
            node = node->children[idx].get();
        }
    }

    // 2. 插入：先写叶子，再自底向上处理上溢分裂
    void insert(int key) {
        auto promoted = insert_rec(root_.get(), key);
        if (promoted.has_value()) {
            auto new_root = std::make_unique<Node>(false);
            new_root->keys.push_back(promoted->first);
            new_root->children.push_back(std::move(root_));
            new_root->children.push_back(std::move(promoted->second));
            root_ = std::move(new_root);
        }
    }

    // 3. 删除：内部键以前驱替换，统一按叶子删除并回溯修复下溢
    void erase(int key) {
        erase_rec(root_.get(), key);
        if (!root_->leaf && root_->keys.empty()) {
            root_ = std::move(root_->children[0]);
        }
    }

private:
    int m_;
    int max_keys_;
    int min_keys_;
    std::unique_ptr<Node> root_;

    using SplitResult = std::pair<int, std::unique_ptr<Node>>;

    std::optional<SplitResult> insert_rec(Node* node, int key) {
        auto it = std::lower_bound(node->keys.begin(), node->keys.end(), key);
        std::size_t idx = static_cast<std::size_t>(it - node->keys.begin());
        if (idx < node->keys.size() && node->keys[idx] == key) return std::nullopt;

        if (node->leaf) {
            node->keys.insert(it, key);
        } else {
            auto promoted = insert_rec(node->children[idx].get(), key);
            if (!promoted.has_value()) return std::nullopt;
            node->keys.insert(
                node->keys.begin() + static_cast<std::ptrdiff_t>(idx),
                promoted->first);
            node->children.insert(
                node->children.begin() + static_cast<std::ptrdiff_t>(idx + 1),
                std::move(promoted->second));
        }

        if (static_cast<int>(node->keys.size()) <= max_keys_) return std::nullopt;
        return split_node(node);
    }

    SplitResult split_node(Node* node) {
        std::size_t mid = static_cast<std::size_t>((m_ - 1) / 2);
        int mid_key = node->keys[mid];

        auto right = std::make_unique<Node>(node->leaf);
        right->keys.assign(
            node->keys.begin() + static_cast<std::ptrdiff_t>(mid + 1),
            node->keys.end());
        node->keys.resize(mid);

        if (!node->leaf) {
            auto split_it = node->children.begin() + static_cast<std::ptrdiff_t>(mid + 1);
            right->children.assign(
                std::make_move_iterator(split_it),
                std::make_move_iterator(node->children.end()));
            node->children.resize(mid + 1);
        }
        return {mid_key, std::move(right)};
    }

    static int max_key(const Node* node) {
        while (!node->leaf) node = node->children.back().get();
        return node->keys.back();
    }

    void erase_rec(Node* node, int key) {
        auto it = std::lower_bound(node->keys.begin(), node->keys.end(), key);
        std::size_t idx = static_cast<std::size_t>(it - node->keys.begin());

        if (idx < node->keys.size() && node->keys[idx] == key) {
            if (node->leaf) {
                node->keys.erase(it);
            } else {
                int pred = max_key(node->children[idx].get());
                node->keys[idx] = pred;
                erase_rec(node->children[idx].get(), pred);
                fix_underflow(node, idx);
            }
            return;
        }

        if (node->leaf) return;
        erase_rec(node->children[idx].get(), key);
        fix_underflow(node, idx);
    }

    void fix_underflow(Node* parent, std::size_t idx) {
        Node* child = parent->children[idx].get();
        if (static_cast<int>(child->keys.size()) >= min_keys_) return;

        // 优先向左兄弟借键
        if (idx > 0 && static_cast<int>(parent->children[idx - 1]->keys.size()) > min_keys_) {
            Node* left = parent->children[idx - 1].get();
            child->keys.insert(child->keys.begin(), parent->keys[idx - 1]);
            parent->keys[idx - 1] = left->keys.back();
            left->keys.pop_back();
            if (!left->leaf) {
                child->children.insert(child->children.begin(), std::move(left->children.back()));
                left->children.pop_back();
            }
            return;
        }

        // 其次向右兄弟借键
        if (idx + 1 < parent->children.size() &&
            static_cast<int>(parent->children[idx + 1]->keys.size()) > min_keys_) {
            Node* right = parent->children[idx + 1].get();
            child->keys.push_back(parent->keys[idx]);
            parent->keys[idx] = right->keys.front();
            right->keys.erase(right->keys.begin());
            if (!right->leaf) {
                child->children.push_back(std::move(right->children.front()));
                right->children.erase(right->children.begin());
            }
            return;
        }

        // 兄弟都卡在下限：拉下父分隔键合并
        if (idx > 0) merge_children(parent, idx - 1);
        else merge_children(parent, idx);
    }

    void merge_children(Node* parent, std::size_t left_idx) {
        Node* left = parent->children[left_idx].get();
        Node* right = parent->children[left_idx + 1].get();
        left->keys.push_back(parent->keys[left_idx]);
        left->keys.insert(left->keys.end(), right->keys.begin(), right->keys.end());
        if (!left->leaf) {
            left->children.insert(
                left->children.end(),
                std::make_move_iterator(right->children.begin()),
                std::make_move_iterator(right->children.end()));
        }
        parent->keys.erase(parent->keys.begin() + static_cast<std::ptrdiff_t>(left_idx));
        parent->children.erase(parent->children.begin() + static_cast<std::ptrdiff_t>(left_idx + 1));
    }
};
```

```java
import java.util.ArrayList;
import java.util.List;

// m 阶 B 树（m >= 3，非根结点键数范围 [ceil(m/2)-1, m-1]）
public class BTree {

    static class Node {
        boolean leaf;
        List<Integer> keys = new ArrayList<>();
        List<Node> children = new ArrayList<>();

        Node(boolean leaf) {
            this.leaf = leaf;
        }
    }

    static class SplitResult {
        int midKey;
        Node right;

        SplitResult(int midKey, Node right) {
            this.midKey = midKey;
            this.right = right;
        }
    }

    private final int m;
    private final int maxKeys;
    private final int minKeys;
    private Node root;

    public BTree(int order) {
        if (order < 3) {
            throw new IllegalArgumentException("B 树的阶数 m 必须大于等于 3");
        }
        this.m = order;
        this.maxKeys = order - 1;
        this.minKeys = (order + 1) / 2 - 1;
        this.root = new Node(true);
    }

    // 1. 查找
    public boolean contains(int key) {
        Node node = root;
        while (true) {
            int i = lowerBound(node.keys, key);
            if (i < node.keys.size() && node.keys.get(i) == key) {
                return true;
            }
            if (node.leaf) {
                return false;
            }
            node = node.children.get(i);
        }
    }

    // 2. 插入：写入叶子后自底向上处理上溢分裂
    public void insert(int key) {
        SplitResult promoted = insertRec(root, key);
        if (promoted != null) {
            Node newRoot = new Node(false);
            newRoot.keys.add(promoted.midKey);
            newRoot.children.add(root);
            newRoot.children.add(promoted.right);
            root = newRoot;
        }
    }

    private SplitResult insertRec(Node node, int key) {
        int i = lowerBound(node.keys, key);
        if (i < node.keys.size() && node.keys.get(i) == key) {
            return null;
        }
        if (node.leaf) {
            node.keys.add(i, key);
        } else {
            SplitResult promoted = insertRec(node.children.get(i), key);
            if (promoted == null) {
                return null;
            }
            node.keys.add(i, promoted.midKey);
            node.children.add(i + 1, promoted.right);
        }
        if (node.keys.size() <= maxKeys) {
            return null;
        }
        return splitNode(node);
    }

    private SplitResult splitNode(Node node) {
        int mid = (m - 1) / 2;
        int midKey = node.keys.get(mid);

        Node right = new Node(node.leaf);
        right.keys.addAll(node.keys.subList(mid + 1, node.keys.size()));
        node.keys.subList(mid, node.keys.size()).clear();

        if (!node.leaf) {
            right.children.addAll(node.children.subList(mid + 1, node.children.size()));
            node.children.subList(mid + 1, node.children.size()).clear();
        }
        return new SplitResult(midKey, right);
    }

    // 3. 删除：内部键以前驱替换，统一按叶子删除并回溯修复下溢
    public void delete(int key) {
        deleteRec(root, key);
        if (!root.leaf && root.keys.isEmpty()) {
            root = root.children.get(0);
        }
    }

    private void deleteRec(Node node, int key) {
        int i = lowerBound(node.keys, key);
        if (i < node.keys.size() && node.keys.get(i) == key) {
            if (node.leaf) {
                node.keys.remove(i);
            } else {
                int pred = maxKey(node.children.get(i));
                node.keys.set(i, pred);
                deleteRec(node.children.get(i), pred);
                fixUnderflow(node, i);
            }
            return;
        }
        if (node.leaf) {
            return;
        }
        deleteRec(node.children.get(i), key);
        fixUnderflow(node, i);
    }

    private int maxKey(Node node) {
        while (!node.leaf) {
            node = node.children.get(node.children.size() - 1);
        }
        return node.keys.get(node.keys.size() - 1);
    }

    private void fixUnderflow(Node parent, int idx) {
        Node child = parent.children.get(idx);
        if (child.keys.size() >= minKeys) {
            return;
        }
        // 优先向左兄弟借键
        if (idx > 0 && parent.children.get(idx - 1).keys.size() > minKeys) {
            Node left = parent.children.get(idx - 1);
            child.keys.add(0, parent.keys.get(idx - 1));
            parent.keys.set(idx - 1, left.keys.remove(left.keys.size() - 1));
            if (!left.leaf) {
                child.children.add(0, left.children.remove(left.children.size() - 1));
            }
            return;
        }
        // 其次向右兄弟借键
        if (idx + 1 < parent.children.size() && parent.children.get(idx + 1).keys.size() > minKeys) {
            Node right = parent.children.get(idx + 1);
            child.keys.add(parent.keys.get(idx));
            parent.keys.set(idx, right.keys.remove(0));
            if (!right.leaf) {
                child.children.add(right.children.remove(0));
            }
            return;
        }
        // 兄弟都卡在下限：拉下父分隔键合并
        if (idx > 0) {
            mergeChildren(parent, idx - 1);
        } else {
            mergeChildren(parent, idx);
        }
    }

    private void mergeChildren(Node parent, int leftIdx) {
        Node left = parent.children.get(leftIdx);
        Node right = parent.children.get(leftIdx + 1);
        left.keys.add(parent.keys.remove(leftIdx));
        left.keys.addAll(right.keys);
        if (!left.leaf) {
            left.children.addAll(right.children);
        }
        parent.children.remove(leftIdx + 1);
    }

    private int lowerBound(List<Integer> list, int target) {
        int lo = 0, hi = list.size();
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (list.get(mid) < target) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }
}
```
:::

读代码时可以重点盯住四处最容易写错的边界：

1. **下限整数除法**：`(order + 1) // 2 - 1` 严格等价于 $\lceil m/2 \rceil - 1$，比浮点 `math.ceil` 更适合写进 C++ 和 Java 里。
2. **分裂时子指针切分点**：关键字切成 `[:mid]` 和 `[mid + 1:]`（丢掉上提的 `keys[mid]`），而孩子指针总数比关键字多 1，切分点是 `[:mid + 1]` 和 `[mid + 1:]`，左边拿走 `mid + 1` 个孩子，正好比左半键数 `mid` 多 1。
3. **删除内部键后也要调用 `fix_underflow`**：用左子树的前驱覆盖 `node.keys[i]` 并递归删掉叶子里的前驱后，回溯到当前 `node` 时 `node.children[i]` 可能已经下溢，绝不能在 `if` 分支里提前 `return` 跳过修复。
4. **空根判断要带 `not self.root.leaf`**：整棵树被删空时，根本身也是叶结点且 `keys` 为空，没有 `children[0]`，所以只有非叶根变空时才执行根塌缩。

## B 树在数据库与存储系统里的位置，以及为什么还要走向 B+ 树

最后把学过的几类核心查找结构放进同一张表里横向对比，各自适合站在什么位置一目了然：

| 数据结构 | 典型场景 | 树高（$n$ 条记录） | 单点查找 | 范围查询与 `ORDER BY` | 磁盘页友好度 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AVL 树** | 内存，读多写少 | $\le 1.44 \log_2 n$ | $O(\log n)$ | 中序遍历 | 差（单键一结点，指针跳转多） |
| **红黑树** | 内存通用有序容器（`std::map`，`TreeMap`） | $\le 2 \log_2(n + 1)$ | $O(\log n)$ | 中序遍历 | 差 |
| **哈希表** | 内存或等值点查索引 | 无树高 | 平均 $O(1)$ | **不支持** | 差（键序散乱） |
| **B 树** | 文件系统元数据，SQLite 二级索引 | $O(\log_m n)$ | $O(\log_m n)$ 次读页 | 需在内部结点间反复上下回溯 | 好（结点对齐磁盘页） |
| **B+ 树** | 绝大多数关系数据库主键与二级索引 | 更矮（内部不含整行） | 稳定 $O(\log_m n)$ 次读页 | **极快**（沿叶子链表顺序扫） | **极好** |

现实世界里，B 树家族几乎托起了所有持久化存储系统：文件系统里的 NTFS，APFS，Btrfs 和 XFS 用它管理目录与磁盘块分配。数据库里，SQLite 的单文件格式同时用到了两兄弟：主表是按 `rowid` 组织的 B+ 树（Table B-Tree），而 `CREATE INDEX` 建出的二级索引就是经典的 B 树（Index B-Tree）[^8]。PostgreSQL 使用的是面向高并发优化的 B-link 树，MySQL InnoDB 则是教科书级的 B+ 树。

但站在 SQL 查询引擎的角度回看经典 B 树，它还留着三个显眼的工程痛点：

1. **内部结点带数据负载，拉低了扇出**：前面 4 KB 页的实算已经看到，只要内部结点放了行记录，单页能装的关键字数会暴跌数倍，树被迫变高。
2. **范围查询代价高**：执行 `SELECT * FROM orders WHERE user_id BETWEEN 1000 AND 5000` 时，因为数据散落在不同层级的内部结点和叶结点里，经典 B 树必须做中序遍历，在父子页之间反复上下跳动，破坏顺序读的局部性。
3. **查询耗时不稳定**：运气好在根页命中只要 1 次读页，落在叶页需要 $h$ 次读页，尾延迟抖动明显。

把这三个痛点一起解决掉，只需要做一个看似简单却极其彻底的改动：**把所有数据记录全部沉到叶结点里，内部结点只留纯关键字指路，再把全部叶结点用双向链表串成一条有序长带。** 这就是下一篇的主角：[《B+ 树：把数据都放到叶子上》](/posts/post-20261031-b-plus-tree/)。

[^1]: Rudolf Bayer & Edward M. McCreight, *Organization and Maintenance of Large Ordered Indexes*, Mathematical and Information Sciences Report No. 20, Boeing Scientific Research Laboratories, July 1970; formally published in *Acta Informatica*, Vol. 1, Fasc. 3, pp. 173–189, 1972.
[^2]: Douglas Comer, *The Ubiquitous B-Tree*, ACM Computing Surveys, Vol. 11, No. 2, pp. 121–137, June 1979.
[^3]: Donald E. Knuth, *The Art of Computer Programming*, Vol. 3: Sorting and Searching (2nd ed.), Section 6.2.4 “Multiway Trees”, Addison-Wesley, 1998.
[^4]: Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest & Clifford Stein, *Introduction to Algorithms* (3rd / 4th ed.), Chapter 18 “B-Trees”, MIT Press.
[^5]: Andrew Chi-Chih Yao, *On Random 2-3 Trees*, Acta Informatica, Vol. 9, pp. 159–170, 1978.
[^6]: Rudolf Bayer, *Symmetric Binary B-Trees: Data Structure and Maintenance Algorithms*, Acta Informatica, Vol. 1, pp. 290–306, 1972.
[^7]: Leo J. Guibas & Robert Sedgewick, *A Dichromatic Framework for Balanced Trees*, Proceedings of the 19th Annual Symposium on Foundations of Computer Science (FOCS), pp. 8–21, 1978.
[^8]: SQLite Official Documentation, *Database File Format — Section 1.6 B-tree Pages*, <https://www.sqlite.org/fileformat2.html#b_tree_pages>.
