---
title: '经典AI搜索算法（其二）：最佳任务分配，分支限界与 A* 如何殊途同归'
description: '以 4 人 3 任务费用矩阵为例，展开状态空间树并穷举核对全部 24 种可行方案，对比朴素回溯，上界剪枝，分支限界与树上 A* 的搜索开销，最后讨论 C++ 中用一维 std::vector 封装二维矩阵的内存布局。'
pubDate: 2026-12-04
category: technology
tags: ['AI 搜索', '启发式搜索', '分支限界', '堆', '性能']
series: '经典AI搜索算法'
seriesOrder: 3
subcategory: 'before-learning-ai'
---

前两篇分别在迷宫和棋盘上讨论了搜索算法：从[其零篇](/posts/ai-search-formulation-to-astar/)的状态空间五元组与 A\*，到[其一篇](/posts/ai-search-minimax-to-mcts/)的 Minimax，Alpha-Beta 剪枝与蒙特卡洛树搜索（MCTS）。这一篇把同一套搜索框架放到一道常见的组合优化工程题上：**最佳任务分配问题**。

给定一张 4 名人员对 3 项任务的费用矩阵，每人最多承担 1 项任务，每项任务恰好由 1 人完成，目标是使总费用最小。顺着这道题往下推演，重点看两件事：

1. **算法层面**：运筹学中的**最佳优先分支限界（Best-First Branch-and-Bound）**其实就是状态空间树上的 **A\***。在同一张 4×3 矩阵上，随着下界函数逐步收紧并改用最小堆，搜索规模可以从朴素回溯的 41 个节点压到 4 次出队。
2. **实现层面**：在 C++ 里基于 `std::vector` 构造二维费用矩阵时，嵌套 `std::vector<std::vector<int>>` 与一维展平 `std::vector<int>` 在堆分配次数，寻址开销与缓存局部性上的具体差异。

---

## 一，问题形式化：任务分配的状态空间建模

先给出**矩形线性指派问题（Rectangular Linear Assignment Problem）**的数学定义：

- **输入**：人员数量 $n$ 与任务数量 $m$，满足 $n \ge m \ge 1$，以及一张 $n \times m$ 的非负费用矩阵 $C$，其中 $C[i][j]$（$0 \le i < n$，$0 \le j < m$）表示第 $i$ 名人员完成第 $j$ 项任务的费用。
- **可行解约束**：每项任务恰好分给 1 名人员，每名人员最多承担 1 项任务（当 $n > m$ 时，有 $n - m$ 名人员空闲）。
- **优化目标**：寻找一个单射映射 $\pi: \{0, \dots, m-1\} \to \{0, \dots, n-1\}$，最小化总费用：

$$
Z^* = \min_{\pi \text{ 为单射}} \sum_{j=0}^{m-1} C[\pi(j)][j] 
$$

第 1 项任务有 $n$ 人可选，第 2 项有 $n - 1$ 人可选，直到第 $m$ 项有 $n - m + 1$ 人可选，可行分配方案总数等于排列数：

$$
P(n, m) = \frac{n!}{(n - m)!}
$$

对照[其零篇](/posts/ai-search-formulation-to-astar/)的搜索五元组，这道题可以直接表示为一棵状态空间树：

| AI 搜索五要素 | 最佳任务分配问题的对应定义 |
| :--- | :--- |
| **状态（State）** | 四元组 `(task_idx, assign_prefix, used_set, g)`：前 `task_idx` 项任务已完成分配，已占用人员集合为 `used_set`，累计费用为 `g` |
| **初始状态（Initial State）** | `task_idx = 0`，前缀 `[]`，`used_set = ∅`，`g = 0`（根节点） |
| **合法动作（Actions）** | 为当前任务 `task_idx` 选一名尚未占用的空闲人员 $p \in \{0, \dots, n-1\} \setminus \text{used\_set}$ |
| **转移模型（Transition Model）** | 把 $p$ 加入 `used_set`，前缀末尾追加 $p$，层数推进到 `task_idx + 1`，单步代价为 $C[p][\text{task\_idx}]$，累计费用变为 $g + C[p][\text{task\_idx}]$ |
| **目标测试与路径代价** | 当 `task_idx == m` 时到达完整可行解叶节点，根到叶路径的总代价 $g$ 即为该方案总费用，目标是求所有目标叶节点中的最小值 |

> [!TIP]
> **为什么这里不需要维护 `explored` 判重集合？**
> 迷宫搜索里可以向右走一步再向左退回原点，状态空间图有环，必须靠 `explored` 闭集避免死循环。而在任务分配里，树每向下一层固定多分配一项新任务，不同分支对应不同的人员排列前缀，状态空间**本身就是一棵深度固定为 $m$ 的有限无环树**，不会回到已访问状态。

---

## 二，4×3 基准算例：24 种可行方案穷举核对

下文统一使用这组 4 人 × 3 任务的费用矩阵（1 起始编号，加粗单元格对应唯一最优解）：

| 人员 \ 任务 | 任务 1（列 0） | 任务 2（列 1） | 任务 3（列 2） |
| :--- | :---: | :---: | :---: |
| **人员 1（行 0）** | 9 | **2** | 7 |
| **人员 2（行 1）** | **6** | 4 | 3 |
| **人员 3（行 2）** | 5 | 1 | **1** |
| **人员 4（行 3）** | 8 | 7 | 6 |

小规模算例的好处是可以先把全部 $P(4, 3) = 4 \times 3 \times 2 = \mathbf{24}$ 个叶节点列出来，方便后面逐项核对剪枝过程（`[p1, p2, p3]` 表示任务 1，2，3 依次交给人员 `p1`，`p2`，`p3`）：

| 序号 | 分配方案 `[T1, T2, T3]` | 费用算式 | 总费用 | 序号 | 分配方案 `[T1, T2, T3]` | 费用算式 | 总费用 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | `[1, 2, 3]` | `9 + 4 + 1` | 14 | 13 | `[3, 1, 2]` | `5 + 2 + 3` | **10**（次优） |
| 2 | `[1, 2, 4]` | `9 + 4 + 6` | 19 | 14 | `[3, 1, 4]` | `5 + 2 + 6` | 13 |
| 3 | `[1, 3, 2]` | `9 + 1 + 3` | 13 | 15 | `[3, 2, 1]` | `5 + 4 + 7` | 16 |
| 4 | `[1, 3, 4]` | `9 + 1 + 6` | 16 | 16 | `[3, 2, 4]` | `5 + 4 + 6` | 15 |
| 5 | `[1, 4, 2]` | `9 + 7 + 3` | 19 | 17 | `[3, 4, 1]` | `5 + 7 + 7` | 19 |
| 6 | `[1, 4, 3]` | `9 + 7 + 1` | 17 | 18 | `[3, 4, 2]` | `5 + 7 + 3` | 15 |
| 7 | **`[2, 1, 3]`** | **`6 + 2 + 1`** | **9（唯一最优）** | 19 | `[4, 1, 2]` | `8 + 2 + 3` | 13 |
| 8 | `[2, 1, 4]` | `6 + 2 + 6` | 14 | 20 | `[4, 1, 3]` | `8 + 2 + 1` | 11 |
| 9 | `[2, 3, 1]` | `6 + 1 + 7` | 14 | 21 | `[4, 2, 1]` | `8 + 4 + 7` | 19 |
| 10 | `[2, 3, 4]` | `6 + 1 + 6` | 13 | 22 | `[4, 2, 3]` | `8 + 4 + 1` | 13 |
| 11 | `[2, 4, 1]` | `6 + 7 + 7` | 20 | 23 | `[4, 3, 1]` | `8 + 1 + 7` | 16 |
| 12 | `[2, 4, 3]` | `6 + 7 + 1` | 14 | 24 | `[4, 3, 2]` | `8 + 1 + 3` | 12 |

全表最小总费用为 **9**，唯一最优方案是 **任务 1 交给人员 2（费用 6），任务 2 交给人员 1（费用 2），任务 3 交给人员 3（费用 1）**，人员 4 空闲。次优方案为 `[3, 1, 2]`，总费用 10。

---

## 三，从朴素回溯到分支限界：把 41 个节点压到 4 次出队

在同一张 4×3 矩阵上逐步收紧剪枝条件，可以清楚看到节点访问量是如何一步步降下来的。

### 1. 朴素 DFS 回溯（41 个节点）

不加任何剪枝时，朴素 DFS 需要遍历整棵排列树，各层节点数之和为：

$$
\sum_{j=0}^{m} P(n, j) = P(4, 0) + P(4, 1) + P(4, 2) + P(4, 3) = 1 + 4 + 12 + 24 = \mathbf{41}
$$

包含 **17 个内部节点**（1 个根，4 个一层节点，12 个二层节点）和 **24 个叶节点**，剪枝次数为 0。

### 2. 上界剪枝 DFS（27 次进入，14 次剪枝）

由于矩阵中所有费用非负，若搜索中途累计费用 `cur_cost` 已经大于或等于当前已知最优解 `best_cost`，继续向下分配只会使费用更高，可直接回溯。

按人员编号 `1 -> 4` 依次搜索时：

1. 首先走到叶节点 `[1, 2, 3]`，得到初始上界 `best_cost = 14`。
2. 随后的 `[1, 2, 4]`（19 >= 14）被剪掉，接着在 `[1, 3, 2]` 将上界更新为 `13`，后续 `[1, 3, 4]`（16）和二层节点 `[1, 4]`（16）均被跳过。
3. 进入人员 2 分支后到达叶节点 **`[2, 1, 3]`**，上界收紧至 **`best_cost = 9`**。
4. 此后 `[2, 1, 4] (14)`，`[2, 3, 1] (14)`，`[2, 3, 4] (13)`，`[2, 4] (13)`，`[3, 1, 2] (10)`，`[3, 1, 4] (13)`，`[3, 2] (9)`，`[3, 4] (12)`，`[4, 1] (10)`，`[4, 2] (12)`，`[4, 3] (9)` 全部因不小于 `9` 被提前截断。

> [!NOTE]
> **统计口径说明**：若在进入递归函数后判断 `cur_cost >= best_cost`，总调用次数为 **27**（其中 **14** 次在入口直接返回，实际展开 **10** 个内部节点并到达 **3** 个叶节点）。若在递归调用前预先判断，入栈节点数为 **13**（10 内 + 3 叶），同样剪去 **14** 条分支。下文统一采用“进入函数时判定”的口径，便于与代码中的计数器直接对照。

### 3. 分支限界与树上 A\* 的等价关系

单纯比较 `cur_cost >= best_cost` 默认未分配任务的最小可能费用为 `0`（即 $h_0 \equiv 0$）。例如当 `best_cost = 9` 时，算法走到第一层 `[4]`（`g = 8`），由于 `8 < 9`，仍会继续进入 `[4, 1]`，`[4, 2]`，`[4, 3]` 三个子节点。但查看矩阵第 2，3 列可知，任务 2 和任务 3 的最低费用各为 `1`，`[4]` 往下至少需要 `8 + 1 + 1 = 10 >= 9`，在第一层即可剪掉。

[分支限界法（Branch-and-Bound）](https://en.wikipedia.org/wiki/Branch_and_bound)的做法正是为每个中间状态 $u = (j, S)$ 估算一个**可采纳下界（Admissible Lower Bound）** $\text{LB}(u) = g(u) + h(u)$。常用两个松紧程度不同的下界函数：

1. **静态列最小下界 $h_{\text{static}}(j)$**：对每个未分配任务列 $k \in \{j, \dots, m-1\}$，取整列所有人员的最小费用相加：

$$
h_{\text{static}}(j) = \sum_{k=j}^{m-1} \min_{0 \le i < n} C[i][k]
$$

在本算例中，三列最小值分别为 `[5, 1, 1]`，根节点 $h_{\text{static}}(0) = 5 + 1 + 1 = 7$。

2. **动态剩余人员列最小下界 $h_{\text{avail}}(j, S)$**：仅在**尚未被占用的人员** $i \notin S$ 中取每个未分配任务列的最小值相加：

$$
h_{\text{avail}}(j, S) = \sum_{k=j}^{m-1} \min_{i \notin S} C[i][k]
$$

套用[其零篇](/posts/ai-search-formulation-to-astar/)中 A\* 的分析方法，可以直接验证 $h_{\text{avail}}$ 满足三条性质：

- **可采纳性**：任意合法补全方案都必须为剩余任务 $k \ge j$ 指派互不相同的空闲人员。去掉“互不相同”的约束，允许同一名空闲人员在多列重复取最小值，所得总和不会超过真实最优剩余费用：

$$
h^*(j, S) = \min_{\substack{i_j, \dots, i_{m-1} \notin S \\ \text{两两不同}}} \sum_{k=j}^{m-1} C[i_k][k] \ge \sum_{k=j}^{m-1} \min_{i \notin S} C[i][k] = h_{\text{avail}}(j, S)
$$

- **一致性**：将空闲人员 $p \notin S$ 分给任务 $j$（步长代价 $C[p][j]$）到达子节点 $v = (j+1, S \cup \{p\})$ 时，一方面 $\min_{i \notin S} C[i][j] \le C[p][j]$，另一方面对每个后续任务 $k > j$，候选集合缩小不会使最小值变小（$\min_{i \notin S} C[i][k] \le \min_{i \notin S \cup \{p\}} C[i][k]$）。两式相加即得一致性不等式：

$$
h_{\text{avail}}(u) \le C[p][j] + h_{\text{avail}}(v)
$$

- **支配关系**：由于空闲人员集合是全体人员的子集，恒有 $h_{\text{avail}}(j, S) \ge h_{\text{static}}(j) \ge 0$。由启发式支配性质可知，$h_{\text{avail}}$ 展开的节点数不会多于 $h_{\text{static}}$。

若再将 DFS 的栈替换为**最小优先队列（Min-Heap）**，每次弹出 $f(u) = \text{LB}(u) = g(u) + h(u)$ 最小的节点，并在**首次弹出叶节点（`task_idx == m`）时终止**：

> [!IMPORTANT]
> **Best-First Branch-and-Bound 就是状态空间树上的 A\* 算法**。令 $g(u)$ 为已分配任务的累计费用，$h(u)$ 为未分配任务的可采纳下界，$f(u) = g(u) + h(u)$，其主循环，优先队列排序准则以及“首个出队目标必为全局最优”的反证过程，均与其零篇中的 A\* 完全一致。运筹学中的“最佳优先分支限界”与人工智能中的“A\* 搜索”只是不同学科对同一算法的命名。

下面是 A\*（配 $h_{\text{avail}}$）在该 4×3 矩阵上的 4 次出队记录：

| 出队序号 | 弹出状态 `assign` | 已用费用 $g$ | 动态下界 $h_{\text{avail}}$ | $f = \text{LB}$ | 展开生成的子节点及其 $f$ 值 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **Pop 1** | `[]`（根） | 0 | $5+1+1=7$ | **7** | `[1](g=9, h=2, f=11)`，`[2](g=6, h=2, f=8)`，`[3](g=5, h=5, f=10)`，`[4](g=8, h=2, f=10)` |
| **Pop 2** | `[2]` | 6 | $1+1=2$ | **8** | `[2,1](g=8, h=1, f=9)`，`[2,3](g=7, h=6, f=13)`，`[2,4](g=13, h=1, f=14)` |
| **Pop 3** | `[2, 1]` | 8 | $1$ | **9** | `[2,1,3](g=9, h=0, f=9)`，`[2,1,4](g=14, h=0, f=14)` |
| **Pop 4** | **`[2, 1, 3]`** | **9** | **0** | **9** | **到达目标叶节点，最小总费用 = 9，搜索终止** |

注意 Pop 1 展开后的节点排序：单看第一列，把任务 1 交给人员 3 当前费用最低（`g = 5`），但一旦占用人员 3，任务 2 和任务 3 就都失去了费用为 `1` 的人选，动态下界升至 `2 + 3 = 5`，总下界变为 `f([3]) = 10`。相比之下，`[2]` 当前虽花 `g = 6`，却将人员 3 留给了后续任务，总下界仅为 `f([2]) = 8`。优先队列据此优先展开 `[2]`，总共**出队 4 次，生成 10 个节点**即命中唯一最优解。

<figure class="figure">
<div style="overflow-x:auto;padding-bottom:0.2rem">
<svg viewBox="0 0 880 500" width="100%" fill="currentColor" role="img" aria-label="Best-First 分支限界（树上 A*）在 4 乘 3 任务分配树上的 4 步直达最优解过程。根节点空前缀 f 等于 7，第 1 层展开 [1] f 等于 11，[2] f 等于 8，[3] f 等于 10，[4] f 等于 10。优先队列第 2 次弹出 [2]，生成 [2,1] f 等于 9，[2,3] f 等于 13，[2,4] f 等于 14。第 3 次弹出 [2,1]，生成 [2,1,3] f 等于 9 与 [2,1,4] f 等于 14。第 4 次弹出目标叶节点 [2,1,3]，总费用 9 即全局唯一最优解。" xmlns="http://www.w3.org/2000/svg" style="display:block;min-width:660px;max-width:880px;width:100%;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<g font-size="12" font-weight="600" fill="var(--fg-subtle)" text-anchor="middle">
<text x="40" y="54">初始</text>
<text x="40" y="184">任务 1</text>
<text x="40" y="314">任务 2</text>
<text x="40" y="444">任务 3</text>
</g>
<g stroke="var(--line-strong)" stroke-width="1.6" stroke-linecap="round">
<line x1="520" y1="76" x2="250" y2="154"/>
<line x1="520" y1="76" x2="430" y2="154" stroke="var(--accent)" stroke-width="2.8"/>
<line x1="520" y1="76" x2="610" y2="154" stroke="var(--warning)" stroke-width="1.8" stroke-dasharray="5 4"/>
<line x1="520" y1="76" x2="790" y2="154"/>
<line x1="430" y1="206" x2="250" y2="284" stroke="var(--accent)" stroke-width="2.8"/>
<line x1="430" y1="206" x2="430" y2="284"/>
<line x1="430" y1="206" x2="610" y2="284"/>
<line x1="250" y1="336" x2="160" y2="414" stroke="var(--success)" stroke-width="3"/>
<line x1="250" y1="336" x2="340" y2="414"/>
</g>
<g font-family="var(--font-mono)" font-size="11" font-weight="700" text-anchor="middle">
<rect x="443" y="105" width="64" height="20" rx="6" fill="var(--bg)"/><text x="475" y="119" fill="var(--accent-strong)">P2 (+6)</text>
<rect x="308" y="235" width="64" height="20" rx="6" fill="var(--bg)"/><text x="340" y="249" fill="var(--accent-strong)">P1 (+2)</text>
<rect x="173" y="365" width="64" height="20" rx="6" fill="var(--bg)"/><text x="205" y="379" fill="var(--success)">P3 (+1)</text>
</g>
<g font-family="var(--font-mono)" text-anchor="middle">
<rect x="454" y="24" width="132" height="52" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
<text x="520" y="46" font-size="14" font-weight="700" fill="var(--accent-strong)">[]</text>
<text x="520" y="65" font-size="11.5" fill="var(--fg)">g=0  h=7  f=7</text>
<circle cx="586" cy="24" r="11" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="586" y="28" font-size="11" font-weight="700" fill="var(--accent-strong)">1</text>
<rect x="187" y="154" width="126" height="52" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="250" y="176" font-size="13.5" font-weight="600" fill="var(--fg)">[1]</text>
<text x="250" y="195" font-size="11" fill="var(--fg-muted)">g=9  h=2  f=11</text>
<rect x="367" y="154" width="126" height="52" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
<text x="430" y="176" font-size="14" font-weight="700" fill="var(--accent-strong)">[2]</text>
<text x="430" y="195" font-size="11.5" fill="var(--fg)">g=6  h=2  f=8</text>
<circle cx="493" cy="154" r="11" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="493" y="158" font-size="11" font-weight="700" fill="var(--accent-strong)">2</text>
<rect x="547" y="154" width="126" height="52" rx="12" fill="color-mix(in oklab, var(--warning) 11%, var(--surface))" stroke="var(--warning)" stroke-width="1.6" stroke-dasharray="5 3"/>
<text x="610" y="176" font-size="13.5" font-weight="700" fill="var(--warning)">[3]</text>
<text x="610" y="195" font-size="11" fill="var(--warning)">g=5  h=5  f=10</text>
<rect x="727" y="154" width="126" height="52" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="790" y="176" font-size="13.5" font-weight="600" fill="var(--fg)">[4]</text>
<text x="790" y="195" font-size="11" fill="var(--fg-muted)">g=8  h=2  f=10</text>
<rect x="187" y="284" width="126" height="52" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2"/>
<text x="250" y="306" font-size="14" font-weight="700" fill="var(--accent-strong)">[2, 1]</text>
<text x="250" y="325" font-size="11.5" fill="var(--fg)">g=8  h=1  f=9</text>
<circle cx="313" cy="284" r="11" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="313" y="288" font-size="11" font-weight="700" fill="var(--accent-strong)">3</text>
<rect x="367" y="284" width="126" height="52" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="430" y="306" font-size="13.5" font-weight="600" fill="var(--fg)">[2, 3]</text>
<text x="430" y="325" font-size="11" fill="var(--fg-muted)">g=7  h=6  f=13</text>
<rect x="547" y="284" width="126" height="52" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="610" y="306" font-size="13.5" font-weight="600" fill="var(--fg)">[2, 4]</text>
<text x="610" y="325" font-size="11" fill="var(--fg-muted)">g=13  h=1  f=14</text>
<rect x="94" y="414" width="132" height="52" rx="12" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="2.2"/>
<text x="160" y="436" font-size="14" font-weight="700" fill="var(--success)">[2, 1, 3]</text>
<text x="160" y="455" font-size="11.5" font-weight="700" fill="var(--success)">g=9  h=0  Z*=9</text>
<circle cx="226" cy="414" r="11" fill="var(--surface)" stroke="var(--success)" stroke-width="2"/>
<text x="226" y="418" font-size="11" font-weight="700" fill="var(--success)">4</text>
<rect x="274" y="414" width="132" height="52" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="340" y="436" font-size="13.5" font-weight="600" fill="var(--fg)">[2, 1, 4]</text>
<text x="340" y="455" font-size="11" fill="var(--fg-muted)">g=14  h=0  f=14</text>
</g>
<g font-size="12" fill="var(--fg-muted)">
<circle cx="478" cy="408" r="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="494" y="412">右上角 1–3 为最小堆按最低 f 依次弹出的内部节点</text>
<circle cx="478" cy="436" r="6" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="494" y="440">第 4 次弹出叶节点 [2, 1, 3]，即为唯一最优解 Z* = 9</text>
<rect x="472" y="458" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--warning) 11%, var(--surface))" stroke="var(--warning)" stroke-width="1.4" stroke-dasharray="3 2"/>
<text x="494" y="468">[3] 虽 g=5 最低，但占用 P3 推高 h=5（f=10），排在 [2] 之后</text>
</g>
</g>
</svg>
</div>
<figcaption>Best-First 分支限界（A*）配动态列最小下界，在完整 41 节点树上仅生成 10 个节点，出队 4 次即命中唯一最优解。</figcaption>
</figure>

### 4. 五档策略节点数对照

汇总五档策略在同一张 4×3 矩阵上的统计数据：

| 搜索策略 | 使用的下界启发函数 | 入栈判定 / 出队次数 | 有效展开与叶子 | 剪枝拦截 / 生成总数 | 最优解 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **1. 朴素 DFS 回溯** | 无 | **41** 次调用 | 17 内 + 24 叶 = **41** | 0 剪枝 | 9 (`[2, 1, 3]`) |
| **2. DFS 上界剪枝（`g >= best`）** | $h_0 \equiv 0$ | **27** 次调用 | 10 内 + 3 叶 = **13** | 14 剪枝 | 9 (`[2, 1, 3]`) |
| **3. DFS 分支限界（静态列最小）** | $h_{\text{static}}$ | **24** 次调用 | 9 内 + 3 叶 = **12** | 12 剪枝 | 9 (`[2, 1, 3]`) |
| **4. DFS 分支限界（动态列最小）** | $h_{\text{avail}}$ | **17** 次调用 | 6 内 + 3 叶 = **9** | 8 剪枝 | 9 (`[2, 1, 3]`) |
| **5a. Best-First B&B（= A\*）** | $h_{\text{static}}$ | **7** 次出队 | 6 内 + 1 叶 = **7** | 17 生成 | 9 (`[2, 1, 3]`) |
| **5b. Best-First B&B（= A\*）** | $h_{\text{avail}}$（支配） | **4** 次出队 | 3 内 + 1 叶 = **4** | 10 生成 | 9 (`[2, 1, 3]`) |

<figure class="figure">
<div style="overflow-x:auto;padding-bottom:0.2rem">
<svg viewBox="0 0 860 412" width="100%" fill="currentColor" role="img" aria-label="五档搜索策略节点访问量对比图。上方为深度优先回溯族：朴素 DFS 41 次调用，上界剪枝 27 次，静态列最小分支限界 24 次，动态列最小分支限界 17 次。下方为最佳优先分支限界（树上 A*）：配静态下界出队 7 次，配动态列最小下界仅出队 4 次，零废步直达最优。" xmlns="http://www.w3.org/2000/svg" style="display:block;min-width:640px;max-width:860px;width:100%;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="20" y="24" font-size="12.5" font-weight="700" fill="var(--fg-muted)">深度优先搜索（栈 · 先探底拿上界，再回头剪枝）</text>
<text x="692" y="24" font-size="11.5" font-weight="600" fill="var(--fg-subtle)">剪枝与缩减比例</text>
<g stroke="var(--line)" stroke-width="1" stroke-dasharray="3 4">
<line x1="256" y1="40" x2="256" y2="222"/>
<line x1="346" y1="40" x2="346" y2="222"/>
<line x1="436" y1="40" x2="436" y2="222"/>
<line x1="526" y1="40" x2="526" y2="222"/>
<line x1="616" y1="40" x2="616" y2="222"/>
<line x1="256" y1="292" x2="256" y2="376"/>
<line x1="346" y1="292" x2="346" y2="376"/>
<line x1="436" y1="292" x2="436" y2="376"/>
<line x1="526" y1="292" x2="526" y2="376"/>
<line x1="616" y1="292" x2="616" y2="376"/>
</g>
<g font-size="13" fill="var(--fg)" text-anchor="end">
<text x="238" y="63">1. 朴素 DFS 回溯</text>
<text x="238" y="111">2. DFS 上界剪枝 (g ≥ best)</text>
<text x="238" y="159">3. DFS 分支限界 (h_static)</text>
<text x="238" y="207">4. DFS 分支限界 (h_avail)</text>
<text x="238" y="315">5a. Best-First A* (h_static)</text>
<text x="238" y="363" font-weight="700" fill="var(--success)">5b. Best-First A* (h_avail)</text>
</g>
<rect x="256" y="46" width="369" height="24" rx="6" fill="var(--surface-3)" stroke="var(--line-strong)" stroke-width="1.2"/>
<rect x="256" y="94" width="243" height="24" rx="6" fill="color-mix(in oklab, var(--warning) 22%, var(--surface))" stroke="var(--warning)" stroke-width="1.4"/>
<rect x="256" y="142" width="216" height="24" rx="6" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.4"/>
<rect x="256" y="190" width="153" height="24" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/>
<line x1="20" y1="244" x2="840" y2="244" stroke="var(--line)" stroke-width="1"/>
<text x="20" y="276" font-size="12.5" font-weight="700" fill="var(--accent-strong)">最佳优先分支限界（最小优先队列 = 树上 A* · 始终挑全局最低 f = g + h 展开）</text>
<rect x="256" y="298" width="63" height="24" rx="6" fill="color-mix(in oklab, var(--accent) 36%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>
<rect x="256" y="346" width="36" height="24" rx="6" fill="color-mix(in oklab, var(--success) 24%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<g font-family="var(--font-mono)" font-size="12.5" font-weight="700">
<text x="636" y="63" fill="var(--fg)">41</text>
<text x="510" y="111" fill="var(--warning)">27</text>
<text x="483" y="159" fill="var(--warning)">24</text>
<text x="420" y="207" fill="var(--accent-strong)">17</text>
<text x="330" y="315" fill="var(--accent-strong)">7 次出队</text>
<text x="303" y="363" fill="var(--success)">4 次出队</text>
</g>
<g font-size="12" fill="var(--fg-muted)">
<text x="692" y="63">全树基准（0 剪枝）</text>
<text x="692" y="111">剪枝 14  ·  -34%</text>
<text x="692" y="159">剪枝 12  ·  -41%</text>
<text x="692" y="207">剪枝 8   ·  -59%</text>
<text x="692" y="315">生成 17  ·  -83%</text>
<text x="692" y="363" font-weight="700" fill="var(--success)">生成 10  ·  -90%</text>
</g>
<g font-family="var(--font-mono)" font-size="11" fill="var(--fg-subtle)" text-anchor="middle">
<text x="256" y="398">0</text>
<text x="346" y="398">10</text>
<text x="436" y="398">20</text>
<text x="526" y="398">30</text>
<text x="616" y="398">40</text>
</g>
</g>
</svg>
</div>
<figcaption>随着下界函数从 0 收紧到静态列最小，再收紧到动态剩余列最小并切换最小堆，节点开销逐档下降一个数量级。</figcaption>
</figure>

---

## 四，规模扩大后的算法边界：分支限界，匈牙利算法与 MCTS

`4×3` 适合手算追踪，当问题规模扩大到 `20×20` 乃至数千维时，不同求解范式的适用范围会拉开明显差距：

| 算法范式 | 时间复杂度 | 空间复杂度 | 最优性保证 | 适用场景与边界 |
| :--- | :--- | :--- | :---: | :--- |
| **朴素 DFS 回溯** | $O(P(n, m))$ | $O(m)$ | 严格最优 | 仅适合 $n \le 10$ 的教学演示或小规模穷举验算 |
| **DFS 分支限界** | 最坏指数级，实测明显缩减 | $O(m)$ | 严格最优 | 内存占用低，适合中小规模（$n \approx 12 \sim 20$）及带附加业务约束的指派问题 |
| **Best-First B&B（A\*）** | 最坏指数级，扩展节点最少 | 优先队列可能指数级 | 严格最优 | 下界越紧越快，但大规模时内存开销高于 DFS 分支限界 |
| **[匈牙利算法（Kuhn-Munkres）](https://en.wikipedia.org/wiki/Hungarian_algorithm)** | **$O(n^3)$ 多项式时间** | $O(n^2)$ | 严格最优 | **纯线性指派问题的标准多项式解法**。矩形 $n > m$ 时补 $n - m$ 列费用为 0 的虚拟任务即可化为方阵，可在毫秒级求解千维规模实例 |
| **蒙特卡洛与 MCTS** | 随预算可控（Anytime） | 与模拟次数线性相关 | 渐近最优 | 适合**大规模，任务在线动态到达，带随机耗时或强耦合约束**的调度场景（如网约车派单，多机器人调度），可通过随时可停与滚动模拟给出近似决策 |

补充一点：纯[线性指派问题（Assignment Problem）](https://en.wikipedia.org/wiki/Assignment_problem)虽有 $O(n^3)$ 的多项式精确算法，但一旦加入常见现实约束（如任务间的先后依赖，人员间的协同成本形成二次指派 QAP，或资源容量上限），问题往往退化为 NP-hard。此时用线性松弛或列最小作为下界启发函数的分支限界，依然是常用的精确求解手段。

---

## 五，C++ 实现细节：二维费用矩阵的两种 `std::vector` 布局

落到 C++ 代码中，二维费用矩阵通常基于 `std::vector` 构建。常见有两种写法，二者调用语法相近，但堆内存排布与缓存局部性差异明显。

### 方案 A：嵌套向量 `std::vector<std::vector<int>>`

最直接的写法是令外层 `std::vector` 的元素类型为 `std::vector<int>`：

```cpp
std::vector<std::vector<int>> cost(n, std::vector<int>(m, 0));
int c = cost[person][task];
```

64 位平台上，每个 `std::vector` 控制头占 24 字节（`begin`，`end`，`cap` 三个指针）。外层向量先申请 1 块堆内存存放 $n$ 个控制头，每一行再各自单独向堆申请 1 块内存，共产生 **$1 + n$ 次堆分配**，各行数据块在堆上通常并不相邻。

### 方案 B：一维展平 `std::vector<int>` + `CostMatrix` 封装

另一种常见做法是在封装类内部只维护**单个连续的一维 `std::vector<int>`**，按行主序（Row-Major）用 `idx = row * cols_ + col` 将二维坐标映射到一维下标：

```cpp
class CostMatrix {
public:
    CostMatrix() = default;
    CostMatrix(std::size_t rows, std::size_t cols, int init = 0)
        : rows_(rows), cols_(cols), data_(rows * cols, init) {}

    int& at(std::size_t r, std::size_t c) {
        if (r >= rows_ || c >= cols_) throw std::out_of_range("矩阵下标越界");
        return data_[r * cols_ + c];
    }
    int at(std::size_t r, std::size_t c) const {
        if (r >= rows_ || c >= cols_) throw std::out_of_range("矩阵下标越界");
        return data_[r * cols_ + c];
    }
    std::size_t rows() const noexcept { return rows_; }
    std::size_t cols() const noexcept { return cols_; }

private:
    std::size_t rows_ = 0;
    std::size_t cols_ = 0;
    std::vector<int> data_; // 单块连续堆内存，长度恒为 rows_ * cols_
};
```

两种方案在栈与堆上的真实排布对照如下：

<figure class="figure">
<div style="overflow-x:auto;padding-bottom:0.2rem">
<svg viewBox="0 0 880 454" width="100%" fill="currentColor" role="img" aria-label="C++ STL 嵌套二维向量与展平一维向量内存布局对照图。上半部分方案 A 嵌套 vector 从栈对象经过外层控制头数组再指向 4 块散落在堆各处的行数组，共 5 次堆分配与两次指针解引用。下半部分方案 B 展平一维 vector 从栈对象一次解引用直达单块连续的 12 格行主序数组，整块 48 字节落入单条 64 字节缓存行。" xmlns="http://www.w3.org/2000/svg" style="display:block;min-width:660px;max-width:880px;width:100%;height:auto;margin:0 auto">
<defs>
<marker id="b5-m-warn" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--warning)"/></marker>
<marker id="b5-m-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--accent)"/></marker>
<marker id="b5-m-mut" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--line-strong)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="24" y="24" font-size="13" font-weight="700" fill="var(--fg)">方案 A · 嵌套 <tspan font-family="var(--font-mono)">std::vector&lt;std::vector&lt;int&gt;&gt;</tspan></text>
<text x="856" y="24" text-anchor="end" font-size="12" font-weight="600" fill="var(--warning)">1 + 4 = 5 次堆分配  ·  两次指针解引用</text>
<g font-size="11" fill="var(--fg-subtle)" text-anchor="middle">
<text x="80" y="52">栈变量 (24B)</text>
<text x="290" y="52">外层堆块（4 × 24B 控制头）</text>
<text x="634" y="52">4 块散落在堆各处的行内存（互不相邻）</text>
</g>
<rect x="24" y="116" width="112" height="56" rx="9" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<text x="80" y="140" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--fg)">cost</text>
<text x="80" y="158" text-anchor="middle" font-family="var(--font-mono)" font-size="10" fill="var(--fg-muted)">begin · end · cap</text>
<line x1="136" y1="144" x2="208" y2="144" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#b5-m-acc)"/>
<text x="172" y="135" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--accent-strong)">① 解引用</text>
<rect x="214" y="64" width="152" height="160" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<line x1="214" y1="184" x2="366" y2="184" stroke="var(--line)" stroke-width="1"/>
<rect x="214" y="104" width="152" height="40" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<g font-family="var(--font-mono)" font-size="11.5" text-anchor="middle">
<text x="290" y="88" fill="var(--fg-muted)">row[0] 头 (24B)</text>
<text x="290" y="128" font-weight="700" fill="var(--accent-strong)">row[1] 头 (24B)</text>
<text x="290" y="168" fill="var(--fg-muted)">row[2] 头 (24B)</text>
<text x="290" y="208" fill="var(--fg-muted)">row[3] 头 (24B)</text>
</g>
<line x1="366" y1="84" x2="474" y2="84" stroke="var(--line-strong)" stroke-width="1.4" marker-end="url(#b5-m-mut)"/>
<line x1="366" y1="124" x2="614" y2="124" stroke="var(--accent)" stroke-width="2" marker-end="url(#b5-m-acc)"/>
<text x="490" y="116" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--accent-strong)">② 解引用</text>
<line x1="366" y1="164" x2="446" y2="164" stroke="var(--line-strong)" stroke-width="1.4" marker-end="url(#b5-m-mut)"/>
<line x1="366" y1="204" x2="570" y2="204" stroke="var(--line-strong)" stroke-width="1.4" marker-end="url(#b5-m-mut)"/>
<g font-family="var(--font-mono)" text-anchor="middle">
<rect x="480" y="66" width="138" height="36" rx="6" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.3"/>
<line x1="526" y1="66" x2="526" y2="102" stroke="var(--line)"/><line x1="572" y1="66" x2="572" y2="102" stroke="var(--line)"/>
<text x="503" y="89" font-size="14" font-weight="600" fill="var(--fg)">9</text><text x="549" y="89" font-size="14" font-weight="600" fill="var(--fg)">2</text><text x="595" y="89" font-size="14" font-weight="600" fill="var(--fg)">7</text>
<text x="630" y="88" text-anchor="start" font-size="11" fill="var(--warning)">0x1a00</text>
<rect x="620" y="106" width="138" height="36" rx="6" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.3"/>
<line x1="666" y1="106" x2="666" y2="142" stroke="var(--line)"/>
<path d="M 712 106 H 752 A 6 6 0 0 1 758 112 V 136 A 6 6 0 0 1 752 142 H 712 Z" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="643" y="129" font-size="14" font-weight="600" fill="var(--fg)">6</text><text x="689" y="129" font-size="14" font-weight="600" fill="var(--fg)">4</text><text x="735" y="129" font-size="14" font-weight="700" fill="var(--accent-strong)">3</text>
<text x="770" y="128" text-anchor="start" font-size="11" fill="var(--warning)">0x4c20</text>
<rect x="452" y="146" width="138" height="36" rx="6" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.3"/>
<line x1="498" y1="146" x2="498" y2="182" stroke="var(--line)"/><line x1="544" y1="146" x2="544" y2="182" stroke="var(--line)"/>
<text x="475" y="169" font-size="14" font-weight="600" fill="var(--fg)">5</text><text x="521" y="169" font-size="14" font-weight="600" fill="var(--fg)">1</text><text x="567" y="169" font-size="14" font-weight="600" fill="var(--fg)">1</text>
<text x="602" y="168" text-anchor="start" font-size="11" fill="var(--warning)">0x8f10</text>
<rect x="576" y="186" width="138" height="36" rx="6" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.3"/>
<line x1="622" y1="186" x2="622" y2="222" stroke="var(--line)"/><line x1="668" y1="186" x2="668" y2="222" stroke="var(--line)"/>
<text x="599" y="209" font-size="14" font-weight="600" fill="var(--fg)">8</text><text x="645" y="209" font-size="14" font-weight="600" fill="var(--fg)">7</text><text x="691" y="209" font-size="14" font-weight="600" fill="var(--fg)">6</text>
<text x="726" y="208" text-anchor="start" font-size="11" fill="var(--warning)">0xb340</text>
</g>
<line x1="20" y1="254" x2="860" y2="254" stroke="var(--line)" stroke-width="1"/>
<text x="24" y="286" font-size="13" font-weight="700" fill="var(--fg)">方案 B · <tspan font-family="var(--font-mono)">CostMatrix</tspan>（单块一维 <tspan font-family="var(--font-mono)">std::vector&lt;int&gt;</tspan> 按行主序展平）</text>
<text x="856" y="286" text-anchor="end" font-size="12" font-weight="600" fill="var(--success)">仅 1 次连续堆分配  ·  1 次指针解引用</text>
<rect x="24" y="338" width="112" height="58" rx="9" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<text x="80" y="362" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="var(--fg)">matrix</text>
<text x="80" y="381" text-anchor="middle" font-family="var(--font-mono)" font-size="10" fill="var(--fg-muted)">4×3 · data_ 头</text>
<line x1="136" y1="367" x2="208" y2="367" stroke="var(--accent)" stroke-width="2" marker-end="url(#b5-m-acc)"/>
<text x="172" y="358" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--accent-strong)">① 解引用</text>
<g font-family="var(--font-mono)" font-size="11" fill="var(--fg-muted)" text-anchor="middle">
<text x="292" y="332">行 0 · P1</text>
<text x="448" y="332" font-weight="700" fill="var(--accent-strong)">行 1 · P2</text>
<text x="604" y="332">行 2 · P3</text>
<text x="760" y="332">行 3 · P4</text>
</g>
<rect x="214" y="344" width="624" height="46" rx="8" fill="var(--surface-2)" stroke="var(--success)" stroke-width="1.6"/>
<rect x="474" y="344" width="52" height="46" fill="var(--accent-soft)"/>
<g stroke="var(--line)" stroke-width="1">
<line x1="266" y1="344" x2="266" y2="390"/><line x1="318" y1="344" x2="318" y2="390"/>
<line x1="422" y1="344" x2="422" y2="390"/><line x1="474" y1="344" x2="474" y2="390" stroke="var(--accent)" stroke-width="1.8"/>
<line x1="578" y1="344" x2="578" y2="390"/><line x1="630" y1="344" x2="630" y2="390"/>
<line x1="734" y1="344" x2="734" y2="390"/><line x1="786" y1="344" x2="786" y2="390"/>
</g>
<g stroke="var(--success)" stroke-width="1.6">
<line x1="370" y1="344" x2="370" y2="390"/>
<line x1="526" y1="344" x2="526" y2="390" stroke="var(--accent)" stroke-width="1.8"/>
<line x1="682" y1="344" x2="682" y2="390"/>
</g>
<rect x="474" y="344" width="52" height="46" fill="none" stroke="var(--accent)" stroke-width="2"/>
<g font-family="var(--font-mono)" font-size="15" font-weight="600" fill="var(--fg)" text-anchor="middle">
<text x="240" y="373">9</text><text x="292" y="373">2</text><text x="344" y="373">7</text>
<text x="396" y="373">6</text><text x="448" y="373">4</text><text x="500" y="373" font-weight="700" fill="var(--accent-strong)">3</text>
<text x="552" y="373">5</text><text x="604" y="373">1</text><text x="656" y="373">1</text>
<text x="708" y="373">8</text><text x="760" y="373">7</text><text x="812" y="373">6</text>
</g>
<g font-family="var(--font-mono)" font-size="10.5" fill="var(--fg-subtle)" text-anchor="middle">
<text x="240" y="408">0</text><text x="292" y="408">1</text><text x="344" y="408">2</text>
<text x="396" y="408">3</text><text x="448" y="408">4</text><text x="500" y="408" font-weight="700" fill="var(--accent-strong)">5</text>
<text x="552" y="408">6</text><text x="604" y="408">7</text><text x="656" y="408">8</text>
<text x="708" y="408">9</text><text x="760" y="408">10</text><text x="812" y="408">11</text>
</g>
<text x="526" y="436" text-anchor="middle" font-family="var(--font-mono)" font-size="11.5" fill="var(--accent-strong)">at(1, 2) -> data_[1 × 3 + 2] = data_[5] = 3（整块 48B 装入单条 64B L1 缓存行）</text>
</g>
</svg>
</div>
<figcaption>嵌套 vector 会产生 1 + n 次堆分配与二次指针解引用，而展平一维 vector 在单块连续内存上严格保住矩形不变量。</figcaption>
</figure>

> [!TIP]
> **C++23 标准演进**：C++23 标准库新增了 [`std::mdspan`](https://en.cppreference.com/w/cpp/container/mdspan)（`<mdspan>`），可以在单个一维 [`std::vector<int>`](https://en.cppreference.com/w/cpp/container/vector) 缓冲区上直接架起零开销多维视图 `mat[r, c]`，相当于把方案 B 的工程惯例直接收进了语言标准。

| 评估维度 | 方案 A：嵌套 `std::vector<std::vector<int>>` | 方案 B：展平 1D `std::vector<int>` 封装 `CostMatrix` |
| :--- | :--- | :--- |
| **堆分配次数** | $1 + n$ 次（1 次外层加 $n$ 次逐行申请） | **仅 1 次**连续分配 |
| **内存连续性** | 仅行内连续，各行分散在堆的不同区域 | **100% 全局连续**（行主序） |
| **元数据开销** | 额外占 $n \times 24$ 字节控制头与分配器头 | 仅 1 个 24 字节头加 16 字节行列数 |
| **CPU 缓存局部性** | 需两次指针解引用，跨行扫描易触发 Cache Miss | 极佳空间局部性，64 字节缓存行与预取器高效命中 |
| **矩形结构不变量** | 弱，代码失误可能长出每行不等长的锯齿数组 | **构造即保证**，恒满足 `data_.size() == rows_ * cols_` |

工程上无论内部采用方案 A 还是方案 B，都应把底层容器封装在 `CostMatrix` 内部，对外仅暴露 `rows()`，`cols()` 与 `at(person, task)`。只要输入，求解与输出层只依赖这三个接口，后续调整矩阵存储方式时就不需要改动其他模块。

---

## 六，代码实现（DFS 分支限界 + Best-First A\*）

下面三份代码内置 `4×3` 算例与 `n >= m` 输入检查，同时实现动态列最小下界的 DFS 分支限界与 Best-First 分支限界（A\*），其中 C++17 版本直接采用一维展平的 `CostMatrix` 封装。三语言运行输出一致：**`[DFS 分支限界] 费用=9, 进入=17, 剪枝=8`** 与 **`[Best-First A*] 费用=9, 出队=4, 生成=10`**。

:::tabs
```python
from __future__ import annotations
import heapq
import math
from typing import Dict, List, Tuple


def lower_bound_avail(cost: List[List[int]], task: int, used: List[bool]) -> int:
    """计算动态剩余人员列最小下界 h_avail(task, used)"""
    n = len(cost)
    m = len(cost[0])
    lb = 0
    for j in range(task, m):
        lb += min(cost[i][j] for i in range(n) if not used[i])
    return lb


def solve_dfs_bnb(cost: List[List[int]]) -> Tuple[int, List[int], Dict[str, int]]:
    """DFS 分支限界求解器（使用动态列最小下界 h_avail）"""
    n = len(cost)
    m = len(cost[0])
    if n < m:
        raise ValueError("人数 n 必须大于等于任务数 m")

    best_cost = math.inf
    best_assign: List[int] = []
    used = [False] * n
    current_assign = [-1] * m
    stats = {"entered": 0, "pruned": 0, "leaves": 0}

    def dfs(task: int, cur_cost: int) -> None:
        nonlocal best_cost, best_assign
        stats["entered"] += 1

        # 计算当前节点可采纳下界 LB = g + h_avail
        lb = cur_cost + lower_bound_avail(cost, task, used)
        if lb >= best_cost:
            stats["pruned"] += 1
            return

        # 全部任务分配完毕，刷新最优解
        if task == m:
            stats["leaves"] += 1
            best_cost = cur_cost
            best_assign = list(current_assign)
            return

        # 枚举当前任务所有空闲人员
        for person in range(n):
            if not used[person]:
                used[person] = True
                current_assign[task] = person
                dfs(task + 1, cur_cost + cost[person][task])
                used[person] = False

    dfs(0, 0)
    return int(best_cost), best_assign, stats


def solve_astar_bnb(cost: List[List[int]]) -> Tuple[int, List[int], Dict[str, int]]:
    """Best-First 分支限界（等价于状态空间树上的 A* 搜索）"""
    n = len(cost)
    m = len(cost[0])
    if n < m:
        raise ValueError("人数 n 必须大于等于任务数 m")

    init_used = tuple([False] * n)
    init_h = lower_bound_avail(cost, 0, list(init_used))
    # 堆元素：(f = g + h, 序号防比较冲突, g, 分配前缀, 人员占用元组)
    pq: List[Tuple[int, int, int, Tuple[int, ...], Tuple[bool, ...]]] = [
        (init_h, 0, 0, (), init_used)
    ]
    counter = 1
    stats = {"popped": 0, "generated": 1}

    while pq:
        f, _, g, assign, used = heapq.heappop(pq)
        stats["popped"] += 1
        task = len(assign)

        # 首个弹出的完整叶节点即全局最优解
        if task == m:
            return g, list(assign), stats

        for person in range(n):
            if not used[person]:
                nxt_used = list(used)
                nxt_used[person] = True
                nxt_g = g + cost[person][task]
                nxt_h = lower_bound_avail(cost, task + 1, nxt_used)
                heapq.heappush(
                    pq,
                    (nxt_g + nxt_h, counter, nxt_g, assign + (person,), tuple(nxt_used)),
                )
                counter += 1
                stats["generated"] += 1

    raise RuntimeError("未找到可行分配方案")


if __name__ == "__main__":
    # 4x3 费用矩阵样例
    matrix = [
        [9, 2, 7],
        [6, 4, 3],
        [5, 1, 1],
        [8, 7, 6],
    ]

    dfs_cost, dfs_assign, dfs_stats = solve_dfs_bnb(matrix)
    print(f"[DFS 分支限界] 最小总费用 = {dfs_cost}, 统计 = {dfs_stats}")
    for j, p in enumerate(dfs_assign):
        print(f"  任务 {j + 1} -> 人员 {p + 1} (费用 {matrix[p][j]})")

    astar_cost, astar_assign, astar_stats = solve_astar_bnb(matrix)
    print(f"[Best-First A*] 最小总费用 = {astar_cost}, 统计 = {astar_stats}")
    for j, p in enumerate(astar_assign):
        print(f"  任务 {j + 1} -> 人员 {p + 1} (费用 {matrix[p][j]})")
```

```java
import java.util.Arrays;
import java.util.PriorityQueue;

public class B5AssignmentSolver {

    // 求解结果封装
    static class Result {
        final int minCost;
        final int[] taskToPerson;
        final int visitedOrPopped;
        final int prunedOrGenerated;

        Result(int minCost, int[] taskToPerson, int visitedOrPopped, int prunedOrGenerated) {
            this.minCost = minCost;
            this.taskToPerson = taskToPerson;
            this.visitedOrPopped = visitedOrPopped;
            this.prunedOrGenerated = prunedOrGenerated;
        }
    }

    // 计算动态剩余人员列最小下界 h_avail
    static int lowerBoundAvail(int[][] cost, int task, boolean[] used) {
        int n = cost.length;
        int m = cost[0].length;
        int lb = 0;
        for (int j = task; j < m; j++) {
            int colMin = Integer.MAX_VALUE;
            for (int i = 0; i < n; i++) {
                if (!used[i] && cost[i][j] < colMin) {
                    colMin = cost[i][j];
                }
            }
            lb += colMin;
        }
        return lb;
    }

    // 模式一：DFS 分支限界求解器
    static class DfsBnB {
        private final int[][] cost;
        private final int n, m;
        private int bestCost = Integer.MAX_VALUE;
        private int[] bestAssign;
        private final int[] currentAssign;
        private final boolean[] used;
        private int entered = 0;
        private int pruned = 0;

        DfsBnB(int[][] cost) {
            this.cost = cost;
            this.n = cost.length;
            this.m = cost[0].length;
            if (n < m) throw new IllegalArgumentException("人数 n 必须大于等于任务数 m");
            this.bestAssign = new int[m];
            this.currentAssign = new int[m];
            this.used = new boolean[n];
        }

        Result solve() {
            dfs(0, 0);
            return new Result(bestCost, bestAssign, entered, pruned);
        }

        private void dfs(int task, int curCost) {
            entered++;
            int lb = curCost + lowerBoundAvail(cost, task, used);
            if (lb >= bestCost) {
                pruned++;
                return;
            }
            if (task == m) {
                bestCost = curCost;
                bestAssign = Arrays.copyOf(currentAssign, m);
                return;
            }
            for (int person = 0; person < n; person++) {
                if (!used[person]) {
                    used[person] = true;
                    currentAssign[task] = person;
                    dfs(task + 1, curCost + cost[person][task]);
                    used[person] = false;
                }
            }
        }
    }

    // 模式二：Best-First 分支限界（等价于 A*）
    static class AStarNode implements Comparable<AStarNode> {
        final int f;
        final int seq;
        final int g;
        final int[] assign;
        final boolean[] used;

        AStarNode(int f, int seq, int g, int[] assign, boolean[] used) {
            this.f = f;
            this.seq = seq;
            this.g = g;
            this.assign = assign;
            this.used = used;
        }

        @Override
        public int compareTo(AStarNode other) {
            if (this.f != other.f) return Integer.compare(this.f, other.f);
            return Integer.compare(this.seq, other.seq);
        }
    }

    static Result solveAStar(int[][] cost) {
        int n = cost.length;
        int m = cost[0].length;
        if (n < m) throw new IllegalArgumentException("人数 n 必须大于等于任务数 m");

        PriorityQueue<AStarNode> pq = new PriorityQueue<>();
        boolean[] initUsed = new boolean[n];
        int initH = lowerBoundAvail(cost, 0, initUsed);
        int seq = 0;
        pq.offer(new AStarNode(initH, seq++, 0, new int[0], initUsed));

        int popped = 0;
        int generated = 1;
        while (!pq.isEmpty()) {
            AStarNode cur = pq.poll();
            popped++;
            int task = cur.assign.length;
            if (task == m) {
                return new Result(cur.g, cur.assign, popped, generated);
            }
            for (int person = 0; person < n; person++) {
                if (!cur.used[person]) {
                    boolean[] nxtUsed = Arrays.copyOf(cur.used, n);
                    nxtUsed[person] = true;
                    int[] nxtAssign = Arrays.copyOf(cur.assign, task + 1);
                    nxtAssign[task] = person;
                    int nxtG = cur.g + cost[person][task];
                    int nxtH = lowerBoundAvail(cost, task + 1, nxtUsed);
                    pq.offer(new AStarNode(nxtG + nxtH, seq++, nxtG, nxtAssign, nxtUsed));
                    generated++;
                }
            }
        }
        throw new IllegalStateException("未找到可行分配方案");
    }

    public static void main(String[] args) {
        int[][] matrix = {
            {9, 2, 7},
            {6, 4, 3},
            {5, 1, 1},
            {8, 7, 6}
        };

        Result r1 = new DfsBnB(matrix).solve();
        System.out.printf("[DFS 分支限界] 最小总费用=%d, 进入节点=%d, 剪枝=%d%n",
            r1.minCost, r1.visitedOrPopped, r1.prunedOrGenerated);
        for (int j = 0; j < r1.taskToPerson.length; j++) {
            int p = r1.taskToPerson[j];
            System.out.printf("  任务 %d -> 人员 %d (费用 %d)%n", j + 1, p + 1, matrix[p][j]);
        }

        Result r2 = solveAStar(matrix);
        System.out.printf("[Best-First A*] 最小总费用=%d, 出队=%d, 生成=%d%n",
            r2.minCost, r2.visitedOrPopped, r2.prunedOrGenerated);
    }
}
```

```cpp
#include <cstddef>
#include <iostream>
#include <limits>
#include <queue>
#include <stdexcept>
#include <vector>

// 采用一维 STL vector 构造连续内存的二维费用矩阵
class CostMatrix {
public:
    CostMatrix(std::size_t rows, std::size_t cols, int init = 0)
        : rows_(rows), cols_(cols), data_(rows * cols, init) {}

    int& at(std::size_t person, std::size_t task) {
        if (person >= rows_ || task >= cols_) {
            throw std::out_of_range("费用矩阵下标越界");
        }
        return data_[person * cols_ + task];
    }

    int at(std::size_t person, std::size_t task) const {
        if (person >= rows_ || task >= cols_) {
            throw std::out_of_range("费用矩阵下标越界");
        }
        return data_[person * cols_ + task];
    }

    std::size_t rows() const noexcept { return rows_; }
    std::size_t cols() const noexcept { return cols_; }

private:
    std::size_t rows_ = 0;
    std::size_t cols_ = 0;
    std::vector<int> data_; // 单块连续一维存储：idx = person * cols_ + task
};

struct AssignmentResult {
    int minCost = std::numeric_limits<int>::max();
    std::vector<std::size_t> taskToPerson;
    int metricA = 0; // DFS 为进入节点数，A* 为出队节点数
    int metricB = 0; // DFS 为剪枝次数，A* 为生成节点数
};

// 计算动态剩余人员列最小下界 h_avail
int lowerBoundAvail(const CostMatrix& cost, std::size_t task, const std::vector<bool>& used) {
    int lb = 0;
    for (std::size_t j = task; j < cost.cols(); ++j) {
        int colMin = std::numeric_limits<int>::max();
        for (std::size_t i = 0; i < cost.rows(); ++i) {
            if (!used[i] && cost.at(i, j) < colMin) {
                colMin = cost.at(i, j);
            }
        }
        lb += colMin;
    }
    return lb;
}

// 模式一：DFS 分支限界求解
AssignmentResult solveDfsBnB(const CostMatrix& cost) {
    if (cost.rows() < cost.cols()) {
        throw std::invalid_argument("人数 n 必须大于等于任务数 m");
    }
    AssignmentResult result;
    std::vector<bool> used(cost.rows(), false);
    std::vector<std::size_t> current(cost.cols(), 0);

    auto dfs = [&](auto&& self, std::size_t task, int curCost) -> void {
        ++result.metricA;
        int lb = curCost + lowerBoundAvail(cost, task, used);
        if (lb >= result.minCost) {
            ++result.metricB;
            return;
        }
        if (task == cost.cols()) {
            result.minCost = curCost;
            result.taskToPerson = current;
            return;
        }
        for (std::size_t person = 0; person < cost.rows(); ++person) {
            if (!used[person]) {
                used[person] = true;
                current[task] = person;
                self(self, task + 1, curCost + cost.at(person, task));
                used[person] = false;
            }
        }
    };

    dfs(dfs, 0, 0);
    return result;
}

// 模式二：Best-First 分支限界（等价于 A*）
AssignmentResult solveAStarBnB(const CostMatrix& cost) {
    if (cost.rows() < cost.cols()) {
        throw std::invalid_argument("人数 n 必须大于等于任务数 m");
    }

    struct Node {
        int f;
        int seq;
        int g;
        std::vector<std::size_t> assign;
        std::vector<bool> used;
        // 最小堆比较器（priority_queue 默认最大堆，需反向比较）
        bool operator>(const Node& other) const {
            if (f != other.f) return f > other.f;
            return seq > other.seq;
        }
    };

    std::priority_queue<Node, std::vector<Node>, std::greater<Node>> pq;
    std::vector<bool> initUsed(cost.rows(), false);
    int initH = lowerBoundAvail(cost, 0, initUsed);
    int seq = 0;
    pq.push(Node{initH, seq++, 0, {}, initUsed});

    AssignmentResult result;
    result.metricB = 1; // 生成总数含根节点

    while (!pq.empty()) {
        Node cur = pq.top();
        pq.pop();
        ++result.metricA;

        std::size_t task = cur.assign.size();
        if (task == cost.cols()) {
            result.minCost = cur.g;
            result.taskToPerson = std::move(cur.assign);
            return result;
        }
        for (std::size_t person = 0; person < cost.rows(); ++person) {
            if (!cur.used[person]) {
                Node nxt;
                nxt.used = cur.used;
                nxt.used[person] = true;
                nxt.assign = cur.assign;
                nxt.assign.push_back(person);
                nxt.g = cur.g + cost.at(person, task);
                int h = lowerBoundAvail(cost, task + 1, nxt.used);
                nxt.f = nxt.g + h;
                nxt.seq = seq++;
                pq.push(std::move(nxt));
                ++result.metricB;
            }
        }
    }
    throw std::runtime_error("未找到可行分配方案");
}

int main() {
    // 填充 4x3 费用矩阵样例
    const int raw[4][3] = {
        {9, 2, 7},
        {6, 4, 3},
        {5, 1, 1},
        {8, 7, 6}
    };
    CostMatrix cost(4, 3);
    for (std::size_t i = 0; i < 4; ++i) {
        for (std::size_t j = 0; j < 3; ++j) {
            cost.at(i, j) = raw[i][j];
        }
    }

    auto rDfs = solveDfsBnB(cost);
    std::cout << "[DFS 分支限界] 最小总费用=" << rDfs.minCost
              << ", 进入节点=" << rDfs.metricA
              << ", 剪枝=" << rDfs.metricB << "\n";
    for (std::size_t j = 0; j < rDfs.taskToPerson.size(); ++j) {
        std::size_t p = rDfs.taskToPerson[j];
        std::cout << "  任务 " << (j + 1) << " -> 人员 " << (p + 1)
                  << " (费用 " << cost.at(p, j) << ")\n";
    }

    auto rAStar = solveAStarBnB(cost);
    std::cout << "[Best-First A*] 最小总费用=" << rAStar.minCost
              << ", 出队=" << rAStar.metricA
              << ", 生成=" << rAStar.metricB << "\n";
    return 0;
}
```
:::

---

## 七，C++ 工程模块划分

若把上述代码扩展为独立的 C++ 命令行项目，不宜将文件读取，输入校验，分支限界求解与格式化输出全部写进 `main.cpp`。沿用“问题模型与求解算法分离”的做法，可以按职责拆为五个模块：

<figure class="figure">
<div style="overflow-x:auto;padding-bottom:0.2rem">
<svg viewBox="0 0 860 390" width="100%" fill="currentColor" role="img" aria-label="最佳任务分配 C++ 工程五层解耦架构图。顶层 app/main.cpp 通过正交调用总线依次驱动 input/cost_input，solver/assignment_solver 与 output/assignment_output。中间三层穿过抽象契约边界，单向依赖底层的 CostMatrix 与 AssignmentResult 模型结构。" xmlns="http://www.w3.org/2000/svg" style="display:block;min-width:640px;max-width:860px;width:100%;height:auto;margin:0 auto">
<defs>
<marker id="b5-a-mut" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--line-strong)"/></marker>
<marker id="b5-a-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--accent)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<rect x="260" y="16" width="340" height="58" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="430" y="41" text-anchor="middle" font-size="13.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">app/main.cpp（入口编排层）</text>
<text x="430" y="61" text-anchor="middle" font-size="12" fill="var(--fg-muted)">解析参数 -> 串联读取，求解与输出</text>
<g stroke="var(--line-strong)" stroke-width="1.6" fill="none">
<line x1="430" y1="74" x2="430" y2="104"/>
<line x1="148" y1="104" x2="712" y2="104"/>
<line x1="148" y1="104" x2="148" y2="142" marker-end="url(#b5-a-mut)"/>
<line x1="430" y1="104" x2="430" y2="142" marker-end="url(#b5-a-mut)"/>
<line x1="712" y1="104" x2="712" y2="142" marker-end="url(#b5-a-mut)"/>
</g>
<g font-size="11.5" font-weight="600" fill="var(--fg-muted)">
<text x="160" y="128">① 读流校验</text>
<text x="442" y="128">② 执行求解</text>
<text x="724" y="128">③ 格式化输出</text>
</g>
<rect x="32" y="148" width="232" height="84" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<text x="148" y="174" text-anchor="middle" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--fg)">input/cost_input</text>
<text x="148" y="197" text-anchor="middle" font-size="12" fill="var(--fg-muted)">流式读取与五类脏输入拦截</text>
<text x="148" y="218" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-subtle)">load_matrix() · n ≥ m</text>
<rect x="314" y="148" width="232" height="84" rx="12" fill="color-mix(in oklab, var(--success) 12%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="430" y="174" text-anchor="middle" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">solver/assignment_solver</text>
<text x="430" y="197" text-anchor="middle" font-size="12" fill="var(--fg)">多模式交叉校验求解引擎</text>
<text x="430" y="218" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">DFS 分支限界 · Best-First A*</text>
<rect x="596" y="148" width="232" height="84" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<text x="712" y="174" text-anchor="middle" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--fg)">output/assignment_output</text>
<text x="712" y="197" text-anchor="middle" font-size="12" fill="var(--fg-muted)">最优分配明细与剪枝统计</text>
<text x="712" y="218" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-subtle)">format_result() · stats</text>
<g stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4" fill="none">
<line x1="148" y1="232" x2="148" y2="302" marker-end="url(#b5-a-acc)"/>
<path d="M 430 232 L 430 268 M 340 268 L 520 268"/>
<line x1="340" y1="268" x2="340" y2="302" marker-end="url(#b5-a-acc)"/>
<line x1="520" y1="268" x2="520" y2="302" marker-end="url(#b5-a-acc)"/>
<line x1="712" y1="232" x2="712" y2="302" marker-end="url(#b5-a-acc)"/>
</g>
<text x="244" y="272" text-anchor="middle" font-size="11" font-weight="600" fill="var(--accent-strong)">单向依赖抽象模型契约</text>
<text x="616" y="272" text-anchor="middle" font-size="11" font-weight="600" fill="var(--accent-strong)">隔离底层矩阵存储实现</text>
<rect x="32" y="308" width="382" height="70" rx="12" fill="color-mix(in oklab, var(--accent) 6%, var(--surface))" stroke="var(--accent)" stroke-width="1.6"/>
<text x="223" y="336" text-anchor="middle" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">model/cost_matrix.hpp · CostMatrix</text>
<text x="223" y="359" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg-muted)">一维连续 vector&lt;int&gt;  ·  rows() / cols() / at(r, c)</text>
<rect x="446" y="308" width="382" height="70" rx="12" fill="color-mix(in oklab, var(--accent) 6%, var(--surface))" stroke="var(--accent)" stroke-width="1.6"/>
<text x="637" y="336" text-anchor="middle" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">model/assignment_result.hpp · AssignmentResult</text>
<text x="637" y="359" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg-muted)">feasible  ·  min_cost  ·  task_to_person  ·  stats</text>
</g>
</svg>
</div>
<figcaption>依赖只从上往下指向 model 层，输入解析，算法策略与矩阵底层存储互不牵连。</figcaption>
</figure>

各模块接口契约与测试边界建议如下：

- **`model/cost_matrix.hpp` 与 `assignment_result.hpp`**：封装矩阵存取接口 `rows()`，`cols()`，`at(person, task)` 与统一结果结构体（含 `feasible`，`min_cost`，`task_to_person` 及可选节点计数器）。
- **`input/cost_input.hpp`**：严格拦截五类脏输入（文件不可读，`n <= 0` 或 `m <= 0`，`n < m`，元素个数不足 `n * m` 或含非整数，以及负费用检查）。
- **`solver/assignment_solver.hpp`**：用枚举 `SolveMode { NaiveDfs, CostPrunedDfs, BranchAndBoundDfs, BestFirstAStar }` 同时保留多档求解器，平时默认跑内存 $O(m)$ 的 `BranchAndBoundDfs`，测试时用四种模式互相交叉校验结果一致。
- **核心单元测试集**：至少覆盖 5 组边界用例：官方 `4×3` 基准（总费用 9，方案 `[2, 1, 3]`），`3×3` 方阵全员分配，`1×1` 与 `4×1` 单任务退化，全等费用多最优解，以及 `n < m` / 缺行缺列非法输入拦截。

---

## 八，阶段小结与下一篇预告

至此，“经典AI搜索算法”系列前三篇的算法底座全部搭完。把迷宫，滑块拼图，井字棋，围棋与任务分配里用到的七种经典算法放在一起，它们的区别主要落在容器推进顺序，评估信息来源与最优性保证三处：

| 算法 | 所在篇章 | Frontier / 推进规则 | 启发式或估值 | 最优性 | 典型适用场景 |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **DFS** | 其零 | 栈（LIFO） | 无 | 否 | 内存受限的路径探查与图结构遍历 |
| **BFS** | 其零 | 队列（FIFO） | 无 | 等权边最优 | 无权图最短步数 |
| **GBFS** | 其零 | 最小堆按 $h(n)$ | $h(n)$ | 否 | 追求快速求可行解，不要求严格最短 |
| **A\*** | 其零 | 最小堆按 $g(n) + h(n)$ | 可采纳 / 一致 $h(n)$ | 严格最优 | 网格寻路，路网导航等确定性最短路 |
| **Minimax / Alpha-Beta** | 其一 | 深度优先 + $[\alpha, \beta]$ 裁枝 | 深度受限时用 `EVAL(s)` | 理性对手下最优 | 分支中等，估值较清晰的零和博弈 |
| **MCTS（UCB1 / PUCT）** | 其一 | 非对称建树 + 随机模拟 / 价值头 | 不依赖人工 `EVAL(s)` | 渐近最优 | 高分支博弈，随机在线调度与强化学习规划 |
| **分支限界（B&B）** | 其二 | DFS 剪枝或最小堆按 $g + \text{LB}$ | 可采纳下界（如 $h_{\text{avail}}$） | 严格最优 | 组合优化与带约束任务分配（最佳优先形态即树上 A\*） |

在系列收官篇[其三：深度学习时代，搜索去哪儿了？](/posts/ai-search-modern-applications/)里，我们会把视线拉回真实世界与当下 AI，沿着 A\*、Alpha-Beta、MCTS 与贪心图搜索四条谱系，拆解它们在火星车与自动驾驶、AlphaZero 与 MuZero、科学发现、大模型测试时计算及向量数据库 HNSW 中的具体形态。

---

## 参考资料

1. Stuart Russell, Peter Norvig (2020). *Artificial Intelligence: A Modern Approach* (4th ed.), Chapters 3-4. [官方配套站点](https://aima.cs.berkeley.edu/)
2. Harold W. Kuhn (1955). *The Hungarian Method for the Assignment Problem*. Naval Research Logistics Quarterly, 2(1-2), 83-97 (DOI: `10.1002/nav.3800020109`). [匈牙利算法百科与文献索引](https://en.wikipedia.org/wiki/Hungarian_algorithm)
3. James Munkres (1957). *Algorithms for the Assignment and Transportation Problems*. Journal of the Society for Industrial and Applied Mathematics, 5(1), 32-38 (DOI: `10.1137/0105003`). [指派问题与分支限界索引](https://en.wikipedia.org/wiki/Assignment_problem) | [Branch and Bound](https://en.wikipedia.org/wiki/Branch_and_bound)
4. cppreference.com. C++ 标准容器与多维视图文档：[std::vector](https://en.cppreference.com/w/cpp/container/vector) | [C++23 std::mdspan](https://en.cppreference.com/w/cpp/container/mdspan)
