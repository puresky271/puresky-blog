---
title: '经典AI搜索算法（其零）：从迷宫建模到 A*'
description: '我知道你们很多人都希望我更一些 AI 的文章，但在正式进入神经网络之前，我们需要先补上经典 AI 的第一块底座：从 CS50AI 与 AIMA 的搜索五元组出发，用同一个 Frontier 循环串联 DFS，BFS，GBFS 与 A*，结合迷宫手算轨迹讲清可采纳性与一致性证明。'
pubDate: 2026-12-03
category: technology
tags: ['CS50AI', 'AI 搜索', '启发式搜索', '图', '堆']
series: '经典AI搜索算法'
seriesOrder: 1
subcategory: 'before-learning-ai'
---

如今打开任何一份现代 AI 学习路线，迎面而来的几乎全是 PyTorch，反向传播，Transformer 和微调，仿佛人工智能就等于“拿海量数据去喂神经网络”。但如果你真正翻开哈佛公开课 [CS50AI（Lecture 0: Search）](https://cs50.harvard.edu/ai/2024/notes/0/)，UC Berkeley 的 [CS188 在线教材](https://inst.eecs.berkeley.edu/~cs188/textbook/)，或者 Russell 与 Norvig 的经典教材 [《Artificial Intelligence: A Modern Approach》（第 4 版，简称 AIMA）](https://aima.cs.berkeley.edu/)，会发现它们不约而同把第一堂课留给了同一个看起来“一点也不深度学习”的主题：**搜索**。

原因其实很直接。现实里有一大类智能决策问题，难的并不是“找不到规律”，而是规则清清楚楚，摆在面前的却是一张大到数不过来的决策树：导航软件怎么在一秒内从成百上千万个路口里挑出最快路线？打乱的 15 数码滑块拼图怎么算出最少步数的还原序列？四名成员分配三项不同难度的任务，怎么保证总耗时最低？甚至后来的 AlphaGo 和今天带着显式思考链的推理模型，底层依然绕不开“在庞大的可能性里做展开，评估与剪枝”。

这就是“在正式学 AI 之前”先补搜索的原因。作为“经典AI搜索算法”系列的第零篇，我们不急着把各种算法名词背成清单，而是顺着**单智能体确定性环境**走完一条主线：怎么把具体问题翻译成统一的五元组状态空间，为什么深度优先（DFS）和广度优先（BFS）本质上是同一套循环里只差一行的两个容器，以及引入启发式以后，贪心为什么会踩进陷阱，A\* 又是怎么靠可采纳性与一致性把最优性在数学上钉死的。

> [!NOTE]
> 文中的概念框架与复杂度记号以 CS50AI 2024，UC Berkeley CS188 与 AIMA 第 4 版第 3 章为准。两张迷宫的逐帧追踪表都配有可直接运行的 Python 3，Java 与 C++17 三语言代码，方便一边读一边动手验算。

---

## 一，搜索问题建模：把现实难题翻译成状态空间

在写下第一行 DFS 或 A\* 之前，先得做一件看起来枯燥，实际上决定后面代码能不能复用的事：**把问题形式化（Problem Formulation）**。一旦把具体问题抽象成统一接口，同一套搜索引擎就不用改一行主循环，直接通吃迷宫寻路，滑块拼图，路径规划乃至任务分配。

先看四个表面上毫不相干的场景：

1. **迷宫寻路**：机器人在网格里从起点 `A` 走到终点 `B`，不能穿墙。
2. **15 数码滑块拼图**：把打乱的 15 块数字方格逐步滑动，恢复成 1 到 15 的有序排列。
3. **地图导航**：在城市路网中从家开往机场，找出耗时最短的行驶路线。
4. **最佳任务分配**：有 4 名成员和 3 项任务，每人最多承担 1 项任务，不同人做不同任务的费用不同，求总费用最小的分配方案（这也是本系列[其二篇](/posts/b5-optimal-task-assignment-bnb/)要落地的工程实战）。

它们背后共用同一副数学骨架。只要能把问题拆成下面这五个要素，它就成了一个标准的**搜索问题（Search Problem）**。

### 1. 智能体，状态与搜索五元组

先对齐几个后面会反复用到的词：

- **智能体（Agent）**：能够感知自身所处环境，并对环境采取行动的实体。例如迷宫里的探索者，自动驾驶汽车或负责分配任务的调度程序。
- **状态（State）**：对智能体及其所处环境在某一瞬间的完整快照配置。设计状态时要遵循“最小充分”原则：既要包含决定后续所有合法动作和目标判断所需的全部信息，又要剔除无关细节（比如迷宫里智能体的坐标 `(row, col)` 是状态，但今天天气不是）。

一个确定性，完全可观测的单智能体搜索问题由以下五元组完整刻画：

| 要素 | 英文与数学记号 | 精确含义 |
| :--- | :--- | :--- |
| **初始状态** | Initial State ($S_0$) | 智能体开始搜索时所处的状态。 |
| **动作集合** | Actions ($\text{Actions}(s)$) | 给定状态 $s$，返回在 $s$ 下所有合法可执行动作的集合。 |
| **转移模型** | Transition Model ($\text{Result}(s, a)$) | 给定状态 $s$ 与合法动作 $a$，返回执行该动作后到达的新状态 $s'$。 |
| **目标测试** | Goal Test ($\text{IsGoal}(s)$) | 判断给定状态 $s$ 是否满足目标条件，返回布尔值。 |
| **路径代价** | Path Cost ($c(s, a, s')$) | 给单步转移或整条路径赋予非负数值代价。整条路径的代价通常等于各步单步代价之和。 |

由初始状态 $S_0$ 出发，反复应用 $\text{Actions}$ 与 $\text{Result}$ 所能到达的所有状态的集合，称为**状态空间（State Space）**。

### 2. 解，最优解，以及“状态”与“节点”的区分

- **解（Solution）**：从初始状态 $S_0$ 出发，经过一系列合法动作最终抵达某个目标状态的动作序列。
- **最优解（Optimal Solution）**：在所有可行解中，总路径代价最小的那一条解。注意最优解未必唯一，但最小代价 $C^*$ 是唯一的。
- **节点（Node）与状态（State）的区别**：这是初学搜索最容易混淆的概念。**状态**只描述“我现在在哪里”（例如迷宫坐标 `(3, 4)`），而搜索过程中存储在数据结构里的**节点**是一个四元组包装：

$$
\text{Node} = (\text{state}, \text{parent}, \text{action}, \text{path\_cost}) 
$$

其中 `state` 记录当前状态，`parent` 指向生成当前节点的父节点，`action` 记录从父节点走到当前节点执行了哪个动作，`path_cost` 记录从起点一路累计至今的代价 $g(n)$。

> [!IMPORTANT]
> 为什么要把 `Node` 和 `State` 分开？因为在图结构中，**同一个状态可能经由多条不同路径到达**，对应多个不同的搜索节点（它们的 `parent` 与 `path_cost` 不同）。另外，如果没有 `parent` 指针留下的“面包屑”，即使算法撞上了终点 `B`，我们也只能回答“有解”，却无法回溯还原出完整路径。

### 3. 状态空间图与状态空间树

把状态画成顶点，把动作转移画成有向边，我们就得到了问题的拓扑视图。在写代码前必须分清两种结构：

![CS50AI 15 数码状态空间转移图：每个盘面是一个状态，双向箭头说明相邻盘面可以来回滑动，形成有环状态空间图](./images/ai-search-formulation-to-astar/cs50ai-statespace.png)

1. **状态空间图（State-Space Graph）**：每个唯一状态在图中**只出现一次**。迷宫与滑块拼图都是典型的有环状态空间图，因为你可以向右走一步再向左退回原点。
2. **状态空间树（State-Space Tree / Search Tree）**：树的每个节点代表一条“从起点出发的动作路径”。当状态空间图存在环路或多条路径汇合到同一状态时，如果不记录已访问状态，展开出来的搜索树会包含大量重复状态，甚至变成**深度无穷大的树**。

<figure class="figure">
<svg viewBox="0 0 680 314" width="100%" fill="currentColor" role="img" aria-label="状态空间图与无判环展开的状态空间树对比。左侧 4 个状态形成双向环路，右侧不判环展开后同一状态反复出现，树深趋于无穷。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<defs>
<marker id="svg1-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--line-strong)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="340" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">有环状态空间图 vs 无判环展开的搜索树</text>
<text x="142" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">状态空间图（4 个唯一状态）</text>
<line x1="112" y1="112" x2="176" y2="112" stroke="var(--line-strong)" stroke-width="1.8" marker-start="url(#svg1-arr)" marker-end="url(#svg1-arr)"/>
<line x1="112" y1="222" x2="176" y2="222" stroke="var(--line-strong)" stroke-width="1.8" marker-start="url(#svg1-arr)" marker-end="url(#svg1-arr)"/>
<line x1="82" y1="142" x2="82" y2="192" stroke="var(--line-strong)" stroke-width="1.8" marker-start="url(#svg1-arr)" marker-end="url(#svg1-arr)"/>
<line x1="206" y1="142" x2="206" y2="192" stroke="var(--line-strong)" stroke-width="1.8" marker-start="url(#svg1-arr)" marker-end="url(#svg1-arr)"/>
<g font-family="var(--font-mono)" font-size="12" font-weight="700" text-anchor="middle">
<circle cx="82" cy="112" r="24" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="82" y="116" fill="var(--accent-strong)">(1,1)</text>
<circle cx="206" cy="112" r="24" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="206" y="116" fill="var(--accent-strong)">(1,2)</text>
<circle cx="82" cy="222" r="24" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="82" y="226" fill="var(--accent-strong)">(2,1)</text>
<circle cx="206" cy="222" r="24" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="206" y="226" fill="var(--accent-strong)">(2,2)</text>
</g>
<text x="144" y="274" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">左右上下互逆，天然成环</text>
<line x1="286" y1="54" x2="286" y2="294" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/>
<text x="484" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">展开后的搜索树（无 explored 判环）</text>
<g stroke="var(--line-strong)" stroke-width="1.6" stroke-linecap="round">
<line x1="484" y1="106" x2="394" y2="148"/>
<line x1="484" y1="106" x2="574" y2="148"/>
<line x1="394" y1="184" x2="344" y2="220"/>
<line x1="394" y1="184" x2="444" y2="220"/>
<line x1="574" y1="184" x2="524" y2="220"/>
<line x1="574" y1="184" x2="624" y2="220"/>
</g>
<g font-family="var(--font-mono)" font-size="11.5" font-weight="700" text-anchor="middle">
<circle cx="484" cy="90" r="21" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="484" y="94" fill="var(--accent-strong)">(1,1)</text>
<circle cx="394" cy="166" r="21" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="394" y="170" fill="var(--accent-strong)">(1,2)</text>
<circle cx="574" cy="166" r="21" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="574" y="170" fill="var(--accent-strong)">(2,1)</text>
<circle cx="344" cy="240" r="21" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3"/><text x="344" y="244" fill="var(--danger)">(1,1)</text>
<circle cx="444" cy="240" r="21" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="444" y="244" fill="var(--accent-strong)">(2,2)</text>
<circle cx="524" cy="240" r="21" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3"/><text x="524" y="244" fill="var(--danger)">(1,1)</text>
<circle cx="624" cy="240" r="21" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3"/><text x="624" y="244" fill="var(--danger)">(2,2)</text>
</g>
<text x="344" y="275" text-anchor="middle" font-size="10.5" fill="var(--danger)">重复</text>
<text x="524" y="275" text-anchor="middle" font-size="10.5" fill="var(--danger)">重复</text>
<text x="624" y="275" text-anchor="middle" font-size="10.5" fill="var(--danger)">重复</text>
<text x="484" y="298" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">同一状态经由多条路径反复出现，不判环将无限向下展开</text>
</g>
</svg>
<figcaption>4 个格子构成的有环状态空间图（左），以及不加已探索集合展开后迅速膨胀的搜索树（右）。</figcaption>
</figure>

反过来，也有一类问题的状态空间**天生就是一棵有限深度的树**（既没有环路，也不存在两条不同路径汇到同一个状态）。例如按任务顺序逐层为每项任务指派人员的分配问题，每向下一层就多固定一项任务，状态单调推进，永远不会退回祖先状态。状态空间有没有环，会直接决定后面写代码时要不要专门维护已探索闭集。

### 4. 三个由浅入深的建模实战

#### 案例 1：5×7 二维网格迷宫

先看一张 5 行 7 列的字符迷宫（`#` 代表墙，空格代表通路，`A` 是起点，`B` 是终点）：

```text
#######
#A    #
# ### #
#   B #
#######
```

将其翻译为搜索五元组：

- **状态 $s$**：智能体当前所在的网格坐标 `(row, col)`。
- **初始状态 $S_0$**：`A` 所在的坐标 `(1, 1)`。
- **动作集合 $\text{Actions}(s)$**：从上下左右四个方向中，筛选出既不越界又不是墙 `#` 的合法移动方向。例如在 `(1, 1)`，合法动作仅有 `{down, right}`。
- **转移模型 $\text{Result}((r, c), a)$**：`up` 到 `(r - 1, c)`，`down` 到 `(r + 1, c)`，`left` 到 `(r, c - 1)`，`right` 到 `(r, c + 1)`。
- **目标测试**：判断当前坐标是否等于 `B` 的坐标 `(3, 4)`。
- **路径代价**：每移动一格代价为 `1`，总路径代价等于步数。
- **空间结构**：**有环状态空间图**。这个 5×7 迷宫里的通路格恰好围成一个环（上方绕远 7 步与下方直达 5 步都能到达 `B`），下一节我们就拿它逐格验算 DFS 和 BFS 的差别。

#### 案例 2：8 数码与 15 数码滑块拼图

CS50AI Lecture 0 用 15 数码拼图作为第一个非地图类的搜索案例，打破“搜索只能用来找路”的刻板印象：

![CS50AI 15 数码滑块拼图目标盘面：15 个数字按顺序排布，右下角为空格，搜索动作等价于让空格向上下左右滑动](./images/ai-search-formulation-to-astar/cs50ai-15puzzle.png)

以更易手算的 3×3 的 **8 数码拼图**为例：

```text
初始状态 S0          目标状态 Goal
+---+---+---+       +---+---+---+
| 7 | 2 | 4 |       | 1 | 2 | 3 |
+---+---+---+       +---+---+---+
| 5 |   | 6 |       | 4 | 5 | 6 |
+---+---+---+       +---+---+---+
| 8 | 3 | 1 |       | 7 | 8 |   |
+---+---+---+       +---+---+---+
```

将其翻译为搜索五元组：

- **状态 $s$**：9 个格子（含空格 `0`）的当前排布，可用长度为 9 的不可变元组表示，例如 `(7, 2, 4, 5, 0, 6, 8, 3, 1)`。
- **初始状态 $S_0$**：打乱后的初始盘面。
- **动作集合 $\text{Actions}(s)$**：把注意力放在**空格**而非 8 块数字上（CS50AI 特别强调的建模技巧）。空格最多有 4 个滑动方向 `{up, down, left, right}`，把邻格数字换进空格。
- **转移模型 $\text{Result}(s, a)$**：返回交换空格与目标方向邻格后的新盘面元组。
- **目标测试**：当前盘面是否等于 `(1, 2, 3, 4, 5, 6, 7, 8, 0)`。
- **路径代价**：每次滑动代价为 `1`。

> [!TIP]
> **为什么状态空间会迅速失控**：3×3 的 8 数码总排列数是 $9! = 362{,}880$，受逆序数奇偶性限制，从任意状态出发可达的状态空间恰好占一半，即 $9! / 2 = \mathbf{181{,}440}$ 个状态，普通 BFS 几百毫秒就能搜完。但棋盘只要扩大一圈变成 4×4 的 15 数码，可达状态数立刻涨到 $16! / 2 \approx \mathbf{1.046 \times 10^{13}}$（超过十万亿），任何盲目搜索都会瞬间耗尽内存。这也是第三节必须引入启发式函数的直接原因。

#### 案例 3：4×3 最佳任务分配（组合优化建模）

再看一个完全不像“走格子”的例子，也是本系列[其二篇](/posts/b5-optimal-task-assignment-bnb/)要落地的**矩形线性分配问题（Rectangular Linear Assignment Problem）**：

有 $n = 4$ 名人员与 $m = 3$ 项任务（满足 $n \ge m$）。每项任务必须分配给 1 名人员，每名人员最多承担 1 项任务。人员 $i$ 完成任务 $j$ 的费用记为 $C[i][j]$，求总费用最小的分配方案。样例费用矩阵如下（1 起始编号）：

| 人员 \ 任务 | 任务 1 | 任务 2 | 任务 3 |
| :--- | :---: | :---: | :---: |
| **人员 1** | 9 | **2** | 7 |
| **人员 2** | **6** | 4 | 3 |
| **人员 3** | 5 | 1 | **1** |
| **人员 4** | 8 | 7 | 6 |

即使这是一个纯粹的组合优化问题，照样可以一字不差地套进搜索五元组：

- **状态 $s$**：二元组 `(task_idx, assign)`，表示前 `task_idx` 项任务已经完成的分配序列（已指派的人员集合记为 $S$）。
- **初始状态 $S_0$**：`(0, [])`，还没有分配任何任务，已用人员集合 $S = \emptyset$。
- **动作集合 $\text{Actions}(s)$**：若 `task_idx < m`，可从所有尚未被占用的人员 $\{p \mid p \notin S\}$ 中选一人承担当前任务 `task_idx`。
- **转移模型 $\text{Result}(s, p)$**：进入状态 `(task_idx + 1, assign + [p])`。
- **目标测试**：`task_idx == m`（全部 3 项任务均已分配完毕）。
- **路径代价**：从状态 $s$ 选派人员 $p$ 执行任务 `task_idx` 的单步代价为 $C[p][\text{task\_idx}]$，到达目标叶节点的路径总代价就是该分配方案的总费用。

这棵状态空间树天然无环，规模也很容易数清：第 0 层 1 个根节点，第 1 层 4 个分支，第 2 层 $4 \times 3 = 12$ 个节点，第 3 层叶节点共 $P(4, 3) = 4 \times 3 \times 2 = \mathbf{24}$ 个完整方案，整棵树总共 $1 + 4 + 12 + 24 = \mathbf{41}$ 个节点（17 个内部节点加 24 个叶节点）。其中唯一最优解的最小总费用是 **9**（任务 1 交给人员 2 费用 6，任务 2 交给人员 1 费用 2，任务 3 交给人员 3 费用 1）。

如果做朴素回溯，算法得老老实实走完这 41 个节点。可一旦把第三节的 A\* 可采纳下界搬到这棵树上（也就是最佳优先分支限界），**只需要弹出 4 个节点**就能锁定全局最优解 9，这部分留到[其二篇](/posts/b5-optimal-task-assignment-bnb/)完整展开。

### 5. 架构启示：把问题定义和搜索引擎拆开

把迷宫，滑块拼图和任务分配并排放在一起，会看到一条在工程里同样好用的分界线：**把“问题定义”和“搜索算法”彻底拆成两层**。

- **问题定义层**：只负责回答起点是什么，当前有哪些合法动作，动作之后变成什么状态，单步代价是多少，以及是否到达目标。就像 CS50AI 的 [Project 0a（Degrees）](https://cs50.harvard.edu/ai/2024/projects/0/degrees/) 把演员关系图封装为 `neighbors_for_person`，对外只暴露状态转移接口。
- **搜索引擎层**：只依赖上面五个抽象接口，完全不关心底层是在走迷宫，拼滑块，找六度人脉还是分任务。

---

## 二，无信息搜索：一行代码切换 DFS 与 BFS

如果手头只有上一节那五个接口，完全不知道目标藏在哪个方向，能用的就是**无信息搜索（Uninformed Search，也称盲目搜索）**。CS50AI Lecture 0 这里最漂亮的处理，不是把深度优先搜索（DFS）和广度优先搜索（BFS）分开写两遍，而是用同一个 **Frontier（前沿容器）** 抽象把两者收进了同一套循环。

### 1. 统一骨架：Frontier 与已探索集

无论你在走迷宫，爬网页还是遍历图，所有经典搜索算法都共享同一套不到 15 行的核心循环：

1. **初始化前沿（Frontier）**：把只包含初始状态 $S_0$ 的根节点放进 Frontier。
2. **初始化已探索集合（Explored Set）**：创建一个空集合 `explored = set()`，记录所有已经弹出并展开过的状态。
3. **主循环**：
   - 若 Frontier 为空，说明所有可达状态都试过了，**无解**。
   - 按照 Frontier 的规则**弹出一个节点** `node`。
   - **目标测试**：若 `node.state` 是目标状态，沿 `node.parent` 一路回溯到起点，反转后返回完整路径。
   - **标记已探索**：把 `node.state` 加入 `explored`。
   - **展开邻居**：枚举当前状态的所有合法后继状态，若某个后继既不在 `explored` 中，也不在 Frontier 中，就包装成新节点（`parent = node`）压入 Frontier。

在有环状态空间图里（比如相邻的两个空地格子 `(1, 1)` 和 `(1, 2)` 可以互相来回走），如果没有 `explored` 集合记录“曾经来过”，搜索就会在两格之间来回横跳，陷入永不终止的死循环。AIMA 第 4 版据此区分了两种框架：

- **树搜索（Tree Search）**：不维护 `explored`，把状态空间当作展开的树，在有环图上可能死循环。
- **图搜索（Graph Search）**：维护 `explored` 闭集，保证有限状态空间里的每个状态最多被展开一次，彻底消除环路死循环。

### 2. 栈与队列：一行代码的分水岭

**DFS 和 BFS 并不是两套毫不相干的算法**，它们跑的是上面完全相同的循环，差别只在从 Frontier 里取节点的顺序：

- **深度优先搜索（DFS）**使用**栈（Stack，后进先出 LIFO）**：每次弹出最后压入的节点，沿着当前分支“一条路走到黑”，撞墙后再退回最近的岔路口。
- **广度优先搜索（BFS）**使用**队列（Queue，先进先出 FIFO）**：每次弹出最早入队的节点，像水波一样从起点一圈圈按步数由近及远向外扩散。

<figure class="figure">
<svg viewBox="0 0 680 288" width="100%" fill="currentColor" role="img" aria-label="StackFrontier 与 QueueFrontier 弹出规则对照图。左侧 StackFrontier 是底部封闭的竖直栈，从顶部压入并弹出最后入栈的节点。右侧 QueueFrontier 是双端开口的水平队列，右侧入队左侧出队，底部共用 explored 集合。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<defs>
<marker id="svg2-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--fg-muted)"/></marker>
<marker id="svg2-arr-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--accent)"/></marker>
<marker id="svg2-arr-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--success)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="340" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">同一个主循环，只换 Frontier 弹出方向</text>
<text x="156" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">StackFrontier（DFS · 后进先出 LIFO）</text>
<line x1="126" y1="68" x2="126" y2="104" stroke="var(--fg-muted)" stroke-width="1.8" marker-end="url(#svg2-arr-muted)"/>
<text x="122" y="64" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">add()</text>
<line x1="186" y1="104" x2="186" y2="68" stroke="var(--accent)" stroke-width="2" marker-end="url(#svg2-arr-accent)"/>
<text x="192" y="64" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">pop()</text>
<path d="M 94 102 L 94 206 L 218 206 L 218 102" fill="none" stroke="var(--line-strong)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="104" y="112" width="104" height="38" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="156" y="136" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">(1, 2)</text>
<rect x="104" y="158" width="104" height="38" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
<text x="156" y="182" text-anchor="middle" font-size="13" font-weight="600" font-family="var(--font-mono)" fill="var(--fg)">(2, 1)</text>
<text x="156" y="228" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">弹出栈顶最后压入的 (1, 2)</text>
<line x1="304" y1="54" x2="304" y2="232" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/>
<text x="494" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">QueueFrontier（BFS · 先进先出 FIFO）</text>
<line x1="398" y1="118" x2="590" y2="118" stroke="var(--line-strong)" stroke-width="2.2" stroke-linecap="round"/>
<line x1="398" y1="186" x2="590" y2="186" stroke="var(--line-strong)" stroke-width="2.2" stroke-linecap="round"/>
<rect x="408" y="128" width="82" height="48" rx="8" fill="color-mix(in oklab, var(--success) 16%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="449" y="157" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">(2, 1)</text>
<rect x="498" y="128" width="82" height="48" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
<text x="539" y="157" text-anchor="middle" font-size="13" font-weight="600" font-family="var(--font-mono)" fill="var(--fg)">(1, 2)</text>
<line x1="394" y1="152" x2="340" y2="152" stroke="var(--success)" stroke-width="2" marker-end="url(#svg2-arr-ok)"/>
<text x="364" y="140" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">popleft()</text>
<line x1="646" y1="152" x2="596" y2="152" stroke="var(--fg-muted)" stroke-width="1.8" marker-end="url(#svg2-arr-muted)"/>
<text x="624" y="140" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">append()</text>
<text x="494" y="228" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">弹出队首最早入队的 (2, 1)</text>
<rect x="118" y="248" width="444" height="30" rx="15" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
<text x="340" y="267" text-anchor="middle" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg-muted)">explored = { (1, 1) }  （记录已展开状态，彻底防止环路死循环）</text>
</g>
</svg>
<figcaption>同一张迷宫在第一步展开 (1, 1) 之后，StackFrontier 与 QueueFrontier 仅靠弹出方向不同就分出两条截然不同的路线。</figcaption>
</figure>

下面两个动画跑在同一棵树上，点开单步播放，留意右侧容器（栈 vs 队列）的变化怎样直接决定了左侧节点的展开顺序：

:::animation graph-dfs
:::

:::animation graph-bfs
:::

在 CS50AI 官方源码 [`src0/maze.py`](https://cdn.cs50.net/ai/2020/spring/lectures/0/) 中，`QueueFrontier` 直接继承 `StackFrontier`，复用 `add`，`contains_state` 与 `empty`，仅仅把 `remove()` 的弹出位置从尾部改成头部，整个算法就从 DFS 切换成了 BFS。

> [!TIP]
> **工程实现顺带提一句**：课堂脚本为了凸显 `-1` 与 `0` 的一行对比，常用 Python 的 `list.pop(0)`，但列表头部删除的时间复杂度是 $O(k)$（后面元素要整体前移），逐个遍历列表判重也是 $O(k)$。真正写工程代码时，Python 应该改用 `collections.deque` 的 `popleft()` 并配一个辅助 `set` 把判重与出队都压到严格 $O(1)$，Java 用 `ArrayDeque`，C++ 用 `std::deque` 搭配状态标记表。下文三语言代码均直接按工业级写法实现。

### 3. 5×7 迷宫逐帧手算验证

光看树图还不够，回到第一节那张 5×7 迷宫，我们把邻居枚举顺序固定为 `up`，`down`，`left`，`right`，一步步手算一遍（坐标从 0 开始，起点 `A = (1, 1)`，终点 `B = (3, 4)`）：

```text
列: 0123456
0:  #######
1:  #A    #
2:  # ### #
3:  #   B #
4:  #######
```

肉眼一眼就能看出从 `A(1, 1)` 到 `B(3, 4)` 有两条截然不同的路线：

- **下方近路（最优解，5 步）**：`(1,1) -> (2,1) -> (3,1) -> (3,2) -> (3,3) -> (3,4)`。
- **上方绕远路（次优解，7 步）**：`(1,1) -> (1,2) -> (1,3) -> (1,4) -> (1,5) -> (2,5) -> (3,5) -> (3,4)`。

#### DFS（`StackFrontier`，LIFO）完整追踪表

由于邻居按 `up`，`down`，`left`，`right` 顺序压栈，`right` 总是最后入栈从而位于栈顶。DFS 一头扎进上方通道，一路走到终点：

| 步数 | 弹出节点 | 本步压栈的邻居 | 本步结束后的栈（左底右顶） | 已探索状态数 |
| :---: | :---: | :--- | :--- | :---: |
| 1 | `(1, 1)` | `(2, 1)`，`(1, 2)` | `[(2, 1), (1, 2)]` | 1 |
| 2 | `(1, 2)` | `(1, 3)` | `[(2, 1), (1, 3)]` | 2 |
| 3 | `(1, 3)` | `(1, 4)` | `[(2, 1), (1, 4)]` | 3 |
| 4 | `(1, 4)` | `(1, 5)` | `[(2, 1), (1, 5)]` | 4 |
| 5 | `(1, 5)` | `(2, 5)` | `[(2, 1), (2, 5)]` | 5 |
| 6 | `(2, 5)` | `(3, 5)` | `[(2, 1), (3, 5)]` | 6 |
| 7 | `(3, 5)` | `(3, 4)` | `[(2, 1), (3, 4)]` | 7 |
| 8 | `(3, 4)` | **命中目标 B** | `[(2, 1)]` | 7 |

#### BFS（`QueueFrontier`，FIFO）完整追踪表

只把 `pop()` 换成 `popleft()`，上下两条通路开始交替齐头并进：

| 步数 | 弹出节点 | 当前距离起点的步数 | 本步入队的邻居 | 本步结束后的队列（左队首右队尾） | 已探索状态数 |
| :---: | :---: | :---: | :--- | :--- | :---: |
| 1 | `(1, 1)` | 0 | `(2, 1)`，`(1, 2)` | `[(2, 1), (1, 2)]` | 1 |
| 2 | `(2, 1)` | 1 | `(3, 1)` | `[(1, 2), (3, 1)]` | 2 |
| 3 | `(1, 2)` | 1 | `(1, 3)` | `[(3, 1), (1, 3)]` | 3 |
| 4 | `(3, 1)` | 2 | `(3, 2)` | `[(1, 3), (3, 2)]` | 4 |
| 5 | `(1, 3)` | 2 | `(1, 4)` | `[(3, 2), (1, 4)]` | 5 |
| 6 | `(3, 2)` | 3 | `(3, 3)` | `[(1, 4), (3, 3)]` | 6 |
| 7 | `(1, 4)` | 3 | `(1, 5)` | `[(3, 3), (1, 5)]` | 7 |
| 8 | `(3, 3)` | 4 | `(3, 4)` | `[(1, 5), (3, 4)]` | 8 |
| 9 | `(1, 5)` | 4 | `(2, 5)` | `[(3, 4), (2, 5)]` | 9 |
| 10 | `(3, 4)` | 5 | **命中目标 B** | `[(2, 5)]` | 9 |

<figure class="figure">
<svg viewBox="0 0 680 300" width="100%" fill="currentColor" role="img" aria-label="5 乘 7 迷宫 DFS 与 BFS 结果对照图。左图 DFS 仅弹出 8 个节点但走出 7 步次优路径，右图 BFS 弹出 10 个节点并在上方通道留下已探索脚印，但锁定 5 步全局最优路径。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="171" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">DFS（StackFrontier）</text>
<text x="171" y="46" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">路径 7 步（次优）· 弹出 8 个节点</text>
<rect x="40" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="78" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="116" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="154" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="192" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="230" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="268" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="40" y="106" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="78" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
<text x="95.0" y="127.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">A</text>
<rect x="116" y="106" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="133.0" y="127.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">1</text>
<rect x="154" y="106" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="171.0" y="127.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">2</text>
<rect x="192" y="106" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="209.0" y="127.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">3</text>
<rect x="230" y="106" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="247.0" y="127.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">4</text>
<rect x="268" y="106" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="40" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="78" y="144" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="116" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="154" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="192" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="230" y="144" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="247.0" y="165.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">5</text>
<rect x="268" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="40" y="182" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="78" y="182" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="116" y="182" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="154" y="182" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="192" y="182" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="209.0" y="203.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">B</text>
<rect x="230" y="182" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="247.0" y="203.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">6</text>
<rect x="268" y="182" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="40" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="78" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="116" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="154" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="192" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="230" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="268" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<text x="509" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">BFS（QueueFrontier）</text>
<text x="509" y="46" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">路径 5 步（最优）· 弹出 10 个节点</text>
<rect x="378" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="416" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="454" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="492" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="530" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="568" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="606" y="68" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="106" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="416" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
<text x="433.0" y="127.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">A</text>
<rect x="454" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="471.0" y="127.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">·</text>
<rect x="492" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="509.0" y="127.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">·</text>
<rect x="530" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="547.0" y="127.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">·</text>
<rect x="568" y="106" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="585.0" y="127.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">·</text>
<rect x="606" y="106" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="416" y="144" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="433.0" y="165.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">1</text>
<rect x="454" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="492" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="530" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="568" y="144" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="606" y="144" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="182" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="416" y="182" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="433.0" y="203.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">2</text>
<rect x="454" y="182" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="471.0" y="203.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">3</text>
<rect x="492" y="182" width="34" height="34" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="509.0" y="203.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">4</text>
<rect x="530" y="182" width="34" height="34" rx="5" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="547.0" y="203.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">B</text>
<rect x="568" y="182" width="34" height="34" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<rect x="606" y="182" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="416" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="454" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="492" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="530" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="568" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="606" y="220" width="34" height="34" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="98" y="270" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.4"/>
<text x="116" y="280" font-size="11" fill="var(--fg-muted)">起点 A</text>
<rect x="194" y="270" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.4"/>
<text x="212" y="280" font-size="11" fill="var(--fg-muted)">终点 B</text>
<rect x="290" y="270" width="12" height="12" rx="3" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/>
<text x="308" y="280" font-size="11" fill="var(--fg-muted)">选中路径</text>
<rect x="386" y="270" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.4" stroke-dasharray="3 2"/>
<text x="404" y="280" font-size="11" fill="var(--fg-muted)">已探索未入选</text>
<rect x="506" y="270" width="12" height="12" rx="3" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1.4"/>
<text x="524" y="280" font-size="11" fill="var(--fg-muted)">墙体 #</text>
</g>
</svg>
<figcaption>5×7 迷宫 DFS 与 BFS 搜索结果对照：路径格内数字为步序，右图 BFS 多探索了上方 4 格，但锁定 5 步全局最优路径。</figcaption>
</figure>

> [!IMPORTANT]
> **DFS 与 BFS 到底在拿什么换什么**：在这张 5×7 迷宫上，DFS 运气好时弹出节点更少（8 vs 10），却交出了一条 7 步次优解。BFS 多花了一些探索开销（10 个节点），换来的是数学保证：只要每步代价相等，BFS 第一次撞到目标时一定是全局最短路径。

### 4. 复杂度与性质全景对照（AIMA 第 4 版标准）

设 $b$ 为最大分支因子，$d$ 为最浅目标节点的深度，$m$ 为状态空间的最大深度（可能为 $\infty$），$C^*$ 为最优路径总代价，$\epsilon > 0$ 为最小单步代价。我们把处理**非等权边**的统一代价搜索（UCS，即图论中的 Dijkstra 算法）也放进来对照：

| 算法 | Frontier 结构 | 完备性 | 最优性 | 时间复杂度 | 空间复杂度 |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **DFS** | 栈（LIFO） | 有限图判环**是**，否则**否** | **否** | $O(b^m)$ | $O(bm)$ |
| **BFS** | 队列（FIFO） | **是**（$b$ 有限） | **是**（等权边） | $O(b^d)$ 或 $O(b^{d+1})$ | $O(b^d)$ 或 $O(b^{d+1})$ |
| **UCS / Dijkstra** | 最小堆（按 $g$） | **是**（步长 $\ge \epsilon > 0$） | **是** | $O(b^{1 + \lfloor C^*/\epsilon \rfloor})$ | $O(b^{1 + \lfloor C^*/\epsilon \rfloor})$ |

原理本身只有十几行，真正落到代码里，有四个地方最容易写错：

1. **图搜索忘加判环，或判环时机写错**：在 BFS 中，应当在节点**入队时**（或同时检查 `explored` 与 `in_frontier`）就标记已见，否则同一个节点会被多个父节点反复塞进队列，导致队列长度在网格图上呈指数膨胀。注意：**UCS 和 A\* 不能在入队时直接永久封死状态**，因为后续可能发现更短路径到达同一状态（需要比较新旧 `g(n)`）。
2. **BFS 的空间爆炸远比时间更早击穿机器**：假设 $b = 10$，$d = 12$，每个节点占 1 KB 内存，BFS 需要把整层前沿全部留在内存里，$10^{12}$ 个节点就是 **1 PB 内存**，算力还没跑到头，内存就先被撑爆了。而纯回溯 DFS 只需要记住当前路径及沿途未展开兄弟，空间复杂度仅为线性 $O(bm)$。
3. **AIMA 第 4 版强调的“早测目标 vs 晚测目标”**：对于 BFS，如果在生成子节点时立刻检查是否到达目标（Early Goal Test），时间与空间都是 $O(b^d)$。如果像通用模板那样等到弹出节点时再测目标（Late Goal Test），在弹出深度 $d$ 的目标之前，深度 $d$ 这一层已经把深度 $d+1$ 的节点塞进队列了，所以复杂度是 $O(b^{d+1})$。**但 UCS 和 A\* 必须采用晚测目标（弹出时判断）**，因为第一次生成目标节点时未必是代价最低的那条路径。
4. **把 BFS 误用在带权图上**：如果地图上一条边是 1 公里高速，另一条边是 100 公里山路，BFS 只数“经过几条边”，会把 1 条 100 公里的边当成比 2 条 1 公里的边更好。带权最短路必须把队列换成按累计代价 $g(n)$ 排序的优先队列（UCS）。

### 5. 三语言统一 Frontier 实现

下面三份代码共用“同一套主循环 + 可切换前沿容器”的 $O(1)$ 实现，直接运行即可复现上面 5×7 迷宫的输出（DFS 7 步 8 弹出，BFS 5 步 10 弹出）：

:::tabs

```python
from collections import deque


class Node:
    """搜索节点：把状态，父节点指针与动作打包在一起，便于回溯路径。"""

    def __init__(self, state, parent=None, action=None):
        self.state = state
        self.parent = parent
        self.action = action


class StackFrontier:
    """后进先出前沿容器，对应深度优先搜索（DFS）。"""

    def __init__(self):
        self.frontier = []
        self.states = set()  # 辅助哈希集合，把 contains_state 从 O(n) 降到 O(1)

    def add(self, node):
        self.frontier.append(node)
        self.states.add(node.state)

    def contains_state(self, state):
        return state in self.states

    def empty(self):
        return len(self.frontier) == 0

    def remove(self):
        if self.empty():
            raise RuntimeError("前沿容器为空，无法继续弹出")
        node = self.frontier.pop()  # LIFO：弹出最后入栈的节点
        self.states.remove(node.state)
        return node


class QueueFrontier(StackFrontier):
    """先进先出前沿容器，对应广度优先搜索（BFS），仅改底层出队方向。"""

    def __init__(self):
        super().__init__()
        self.frontier = deque()

    def remove(self):
        if self.empty():
            raise RuntimeError("前沿容器为空，无法继续弹出")
        node = self.frontier.popleft()  # FIFO：弹出最先入队的节点
        self.states.remove(node.state)
        return node


def solve_maze(maze, frontier_cls):
    rows, cols = len(maze), len(maze[0])
    start = next((r, c) for r in range(rows) for c in range(cols) if maze[r][c] == "A")
    goal = next((r, c) for r in range(rows) for c in range(cols) if maze[r][c] == "B")

    frontier = frontier_cls()
    frontier.add(Node(start))
    explored = set()
    pop_count = 0

    while not frontier.empty():
        node = frontier.remove()
        pop_count += 1

        # 命中目标后沿 parent 链表回溯完整路径
        if node.state == goal:
            path = []
            while node.parent is not None:
                path.append(node.state)
                node = node.parent
            path.reverse()
            return path, pop_count

        explored.add(node.state)
        r, c = node.state
        for action, nr, nc in (("up", r - 1, c), ("down", r + 1, c), ("left", r, c - 1), ("right", r, c + 1)):
            if 0 <= nr < rows and 0 <= nc < cols and maze[nr][nc] != "#":
                nxt = (nr, nc)
                if nxt not in explored and not frontier.contains_state(nxt):
                    frontier.add(Node(nxt, parent=node, action=action))

    return None, pop_count


if __name__ == "__main__":
    MAZE = [
        "#######",
        "#A    #",
        "# ### #",
        "#   B #",
        "#######",
    ]
    for label, cls in (("DFS", StackFrontier), ("BFS", QueueFrontier)):
        path, popped = solve_maze(MAZE, cls)
        print(f"{label}: 路径长度={len(path)}, 弹出节点数={popped}, 路径={path}")
```

```java
import java.util.*;

public class UninformedMazeSearch {
    // 不可变坐标状态
    record State(int r, int c) {}

    // 搜索节点：保存状态，父节点与动作
    static class Node {
        final State state;
        final Node parent;
        final String action;

        Node(State state, Node parent, String action) {
            this.state = state;
            this.parent = parent;
            this.action = action;
        }
    }

    // 统一前沿接口：DFS 与 BFS 只差 remove() 的弹出位置
    interface Frontier {
        void add(Node node);
        boolean containsState(State state);
        boolean isEmpty();
        Node remove();
    }

    static class StackFrontier implements Frontier {
        protected final Deque<Node> deque = new ArrayDeque<>();
        protected final Set<State> states = new HashSet<>();

        @Override
        public void add(Node node) {
            deque.addLast(node);
            states.add(node.state);
        }

        @Override
        public boolean containsState(State state) {
            return states.contains(state);
        }

        @Override
        public boolean isEmpty() {
            return deque.isEmpty();
        }

        @Override
        public Node remove() {
            Node node = deque.removeLast(); // LIFO：栈顶弹出（DFS）
            states.remove(node.state);
            return node;
        }
    }

    static class QueueFrontier extends StackFrontier {
        @Override
        public Node remove() {
            Node node = deque.removeFirst(); // FIFO：队首弹出（BFS）
            states.remove(node.state);
            return node;
        }
    }

    record SearchResult(List<State> path, int popped) {}

    public static SearchResult solve(String[] maze, Frontier frontier) {
        int rows = maze.length, cols = maze[0].length();
        State start = null, goal = null;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (maze[r].charAt(c) == 'A') start = new State(r, c);
                if (maze[r].charAt(c) == 'B') goal = new State(r, c);
            }
        }

        frontier.add(new Node(start, null, null));
        Set<State> explored = new HashSet<>();
        int popped = 0;

        int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        String[] names = {"up", "down", "left", "right"};

        while (!frontier.isEmpty()) {
            Node node = frontier.remove();
            popped++;

            if (node.state.equals(goal)) {
                List<State> path = new ArrayList<>();
                for (Node cur = node; cur.parent != null; cur = cur.parent) {
                    path.add(cur.state);
                }
                Collections.reverse(path);
                return new SearchResult(path, popped);
            }

            explored.add(node.state);
            for (int i = 0; i < 4; i++) {
                int nr = node.state.r() + dirs[i][0];
                int nc = node.state.c() + dirs[i][1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && maze[nr].charAt(nc) != '#') {
                    State nxt = new State(nr, nc);
                    if (!explored.contains(nxt) && !frontier.containsState(nxt)) {
                        frontier.add(new Node(nxt, node, names[i]));
                    }
                }
            }
        }
        return new SearchResult(List.of(), popped);
    }

    public static void main(String[] args) {
        String[] maze = {
            "#######",
            "#A    #",
            "# ### #",
            "#   B #",
            "#######"
        };
        SearchResult dfs = solve(maze, new StackFrontier());
        SearchResult bfs = solve(maze, new QueueFrontier());
        System.out.println("DFS: 步数=" + dfs.path().size() + ", 弹出=" + dfs.popped());
        System.out.println("BFS: 步数=" + bfs.path().size() + ", 弹出=" + bfs.popped());
    }
}
```

```cpp
#include <algorithm>
#include <deque>
#include <iostream>
#include <string>
#include <utility>
#include <vector>

struct Node {
    int r;
    int c;
    int parent_idx; // 用节点池下标充当父指针，避免裸指针内存管理
};

struct SearchResult {
    std::vector<std::pair<int, int>> path;
    int popped = 0;
};

// 统一搜索骨架：通过 use_bfs 一键切换栈顶弹出（DFS）与队首弹出（BFS）
SearchResult solve_maze(const std::vector<std::string>& maze, bool use_bfs) {
    int rows = static_cast<int>(maze.size());
    int cols = static_cast<int>(maze[0].size());
    int sr = -1, sc = -1, gr = -1, gc = -1;

    for (int r = 0; r < rows; ++r) {
        for (int c = 0; c < cols; ++c) {
            if (maze[r][c] == 'A') { sr = r; sc = c; }
            if (maze[r][c] == 'B') { gr = r; gc = c; }
        }
    }

    std::vector<Node> pool;
    std::deque<int> frontier;
    std::vector<std::vector<bool>> explored(rows, std::vector<bool>(cols, false));
    std::vector<std::vector<bool>> in_frontier(rows, std::vector<bool>(cols, false));

    pool.push_back({sr, sc, -1});
    frontier.push_back(0);
    in_frontier[sr][sc] = true;

    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int popped = 0;

    while (!frontier.empty()) {
        int idx = 0;
        if (use_bfs) {
            idx = frontier.front();
            frontier.pop_front(); // FIFO：队首弹出（BFS）
        } else {
            idx = frontier.back();
            frontier.pop_back();  // LIFO：栈顶弹出（DFS）
        }

        Node cur = pool[idx];
        in_frontier[cur.r][cur.c] = false;
        ++popped;

        if (cur.r == gr && cur.c == gc) {
            std::vector<std::pair<int, int>> path;
            for (int p = idx; pool[p].parent_idx != -1; p = pool[p].parent_idx) {
                path.push_back({pool[p].r, pool[p].c});
            }
            std::reverse(path.begin(), path.end());
            return {path, popped};
        }

        explored[cur.r][cur.c] = true;
        for (int k = 0; k < 4; ++k) {
            int nr = cur.r + dr[k];
            int nc = cur.c + dc[k];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && maze[nr][nc] != '#') {
                if (!explored[nr][nc] && !in_frontier[nr][nc]) {
                    int next_idx = static_cast<int>(pool.size());
                    pool.push_back({nr, nc, idx});
                    frontier.push_back(next_idx);
                    in_frontier[nr][nc] = true;
                }
            }
        }
    }
    return {{}, popped};
}

int main() {
    std::vector<std::string> maze = {
        "#######",
        "#A    #",
        "# ### #",
        "#   B #",
        "#######"
    };
    auto dfs = solve_maze(maze, false);
    auto bfs = solve_maze(maze, true);
    std::cout << "DFS: 步数=" << dfs.path.size() << ", 弹出=" << dfs.popped << "\n";
    std::cout << "BFS: 步数=" << bfs.path.size() << ", 弹出=" << bfs.popped << "\n";
    return 0;
}
```

:::

---

## 三，启发式搜索：从 GBFS 到 A\* 最优性

BFS 能兜住最短路径，代价是毫无方向感：哪怕终点就在正东，它也要把正西边的空房间一圈圈摸干净。想让搜索少走冤枉路，就得给 Frontier 的排序规则添一点关于目标方向的线索。

### 1. 启发式函数 $h(n)$：给搜索装上指南针

**有信息搜索（Informed Search，也称启发式搜索）**在通用搜索循环的基础上，引入了一个与具体问题相关的估计函数 $h(n)$：

$$
h(n) = \text{从节点 } n \text{ 到达目标状态的预计剩余代价}
$$

它不是精确答案（如果已经知道精确答案，就不需要搜索了），而是一个**算得足够快，又能大致指明方向的指南针**。

![CS50AI 曼哈顿距离示意图：无视迷宫墙体，仅沿横纵方向统计节点 C 与 D 到终点 B 的最少网格步数](./images/ai-search-formulation-to-astar/cs50ai-manhattan.png)

设当前格坐标为 $(r_1, c_1)$，目标格 `B` 坐标为 $(r_2, c_2)$，网格问题里最常用两类距离启发式：

1. **曼哈顿距离（Manhattan Distance，$L_1$ 距离）**：假设迷宫里没有墙，只允许上下左右四方向移动时的最少步数：

$$
h_{\text{manhattan}}(n) = |r_1 - r_2| + |c_1 - c_2|
$$

2. **欧几里得距离（Euclidean Distance，$L_2$ 距离）**：两点之间的直线距离：

$$
h_{\text{euclidean}}(n) = \sqrt{(r_1 - r_2)^2 + (c_1 - c_2)^2}
$$

两者的适用边界非常明确：

- **四方向网格迷宫**：真实移动只能横平竖直，因此曼哈顿距离永远不会高估真实步数，而且它比欧几里得距离更贴近真实步数（数值更大更紧致），引导效果更强，并且全程只做整数加减法，没有开方开销。
- **任意角度连续平面移动（如机器人自由导航或城市 GPS 直线下界）**：真实移动可以走斜线，此时曼哈顿距离会高估真实距离，必须改用欧几里得距离。
- **八方向网格（允许走对角线，对角代价为 $\sqrt{2}$）**：常用**八角距离（Octile Distance）**，若对角代价也为 `1`，则改用**切比雪夫距离（Chebyshev Distance）** $\max(|r_1 - r_2|, |c_1 - c_2|)$。

### 2. 贪心最佳优先搜索（GBFS）与 7×8 贪心陷阱迷宫

把通用搜索循环里的 Frontier 换成**按 $h(n)$ 从小到大排序的最小优先队列**，每次只挑“看起来离终点最近”的节点展开，就得到了**贪心最佳优先搜索（Greedy Best-First Search，简称 GBFS）**。

听上去很合直觉，问题在于它太短视：**GBFS 只盯着眼前的估计距离 $h(n)$，完全不管自己已经绕了多少路 $g(n)$**。

来看下面这张 7 行 8 列的迷宫，起点 `A = (2, 1)`，终点 `B = (3, 6)`。我们先在每个通路格子里标上它到 `B(3, 6)` 的曼哈顿距离 $h(r, c) = |r - 3| + |c - 6|$：

```text
原始迷宫 (7x8)            叠加曼哈顿距离 h(n)（# 为墙）
列: 01234567              列: 0  1  2  3  4  5  6  7
0:  ########              0:  #  #  #  #  #  #  #  #
1:  #      #              1:  #  7  6  5  4  3  2  #
2:  #A#### #              2:  # A6  #  #  #  #  1  #
3:  # ####B#              3:  #  5  #  #  #  # B0  #
4:  #  ### #              4:  #  6  5  #  #  #  1  #
5:  ##     #              5:  #  #  6  5  4  3  2  #
6:  ########              6:  #  #  #  #  #  #  #  #
```

起点 `A(2, 1)` 一出门就面临分岔：

- **向上走一步到 `(1, 1)`**：$h = 7$，表面上离终点反而更远了，但上方是一条畅通无阻的笔直通道，走完只需 **8 步**。
- **向下走一步到 `(3, 1)`**：$h = 5$，表面上立刻拉近了距离，但紧接着会被墙体逼着绕一个大弯，总长度高达 **10 步**。

看看 GBFS 在这张图上的真实弹出轨迹（代码实测验证）：

| 步数 | 弹出节点 | 累计步数 $g$ | 启发值 $h$ | 入队的新邻居 | 优先队列中剩余节点（按 $h$ 升序） |
| :---: | :---: | :---: | :---: | :--- | :--- |
| 1 | `(2, 1)` | 0 | 6 | `(1, 1)`($h=7$)，`(3, 1)`($h=5$) | `(3, 1)[5]`，`(1, 1)[7]` |
| 2 | `(3, 1)` | 1 | 5 | `(4, 1)`($h=6$) | `(4, 1)[6]`，`(1, 1)[7]` |
| 3 | `(4, 1)` | 2 | 6 | `(4, 2)`($h=5$) | `(4, 2)[5]`，`(1, 1)[7]` |
| 4 | `(4, 2)` | 3 | 5 | `(5, 2)`($h=6$) | `(5, 2)[6]`，`(1, 1)[7]` |
| 5 | `(5, 2)` | 4 | 6 | `(5, 3)`($h=5$) | `(5, 3)[5]`，`(1, 1)[7]` |
| 6 | `(5, 3)` | 5 | 5 | `(5, 4)`($h=4$) | `(5, 4)[4]`，`(1, 1)[7]` |
| 7 | `(5, 4)` | 6 | 4 | `(5, 5)`($h=3$) | `(5, 5)[3]`，`(1, 1)[7]` |
| 8 | `(5, 5)` | 7 | 3 | `(5, 6)`($h=2$) | `(5, 6)[2]`，`(1, 1)[7]` |
| 9 | `(5, 6)` | 8 | 2 | `(4, 6)`($h=1$) | `(4, 6)[1]`，`(1, 1)[7]` |
| 10 | `(4, 6)` | 9 | 1 | `(3, 6)`($h=0$) | `(3, 6)[0]`，`(1, 1)[7]` |
| 11 | `(3, 6)` | **10** | 0 | **命中目标 B（次优解）** | `(1, 1)[7]` 自始至终没被看过一眼 |

下方绕路上每一格的 $h$ 都不超过 6，始终小于上方入口 `(1, 1)` 的 $h = 7$。结果 GBFS 一路顺着更小的 $h$ 往前冲，自始至终没回头看过队列里的 `(1, 1)` 一眼，弹出 11 个节点后交出一条 **10 步的次优路线**。

### 3. A\* 搜索：第 6 步如何完成逆转

1968 年，Peter Hart，Nils Nilsson 与 Bertram Raphael 在 IEEE 发表了奠基论文 *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*（DOI: `10.1109/TSSC.1968.300136`），正式提出 **A\* 算法**。解决 GBFS 短视的方法出奇简单，把“已经走过的路”和“预计还要走的路”加在一起就行：

$$
f(n) = g(n) + h(n)
$$

- $g(n)$：从起点走到节点 $n$ **已经付出的真实路径代价**。
- $h(n)$：从节点 $n$ 到终点的**启发式估计剩余代价**。
- $f(n)$：经过节点 $n$ 到达终点的**预计总路径代价**。

A\* 依然沿用同一套通用搜索循环，只是把最小优先队列的排序键从 $h(n)$ 换成 $f(n) = g(n) + h(n)$。把同一张 7×8 迷宫原封不动交给 A\*（同 $f$ 值按先入队者优先），留意**第 6 步**发生的变化：

| 步数 | 弹出节点 | $g$ | $h$ | $f = g + h$ | 入队的新邻居 | 优先队列剩余状态（按 $f$ 升序） |
| :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| 1 | `(2, 1)` | 0 | 6 | 6 | `(1, 1)`($f=8$)，`(3, 1)`($f=6$) | `(3, 1)[6]`，`(1, 1)[8]` |
| 2 | `(3, 1)` | 1 | 5 | 6 | `(4, 1)`($f=8$) | `(1, 1)[8]`，`(4, 1)[8]` |
| 3 | `(1, 1)` | 1 | 7 | 8 | `(1, 2)`($f=8$) | `(4, 1)[8]`，`(1, 2)[8]` |
| 4 | `(4, 1)` | 2 | 6 | 8 | `(4, 2)`($f=8$) | `(1, 2)[8]`，`(4, 2)[8]` |
| 5 | `(1, 2)` | 2 | 6 | 8 | `(1, 3)`($f=8$) | `(4, 2)[8]`，`(1, 3)[8]` |
| **6** | `(4, 2)` | 3 | 5 | 8 | **`(5, 2)`($g=4, h=6, f=10$)** | **`(1, 3)[8]`，`(5, 2)[10]`（掉队）** |
| 7 | `(1, 3)` | 3 | 5 | 8 | `(1, 4)`($f=8$) | `(1, 4)[8]`，`(5, 2)[10]` |
| 8 | `(1, 4)` | 4 | 4 | 8 | `(1, 5)`($f=8$) | `(1, 5)[8]`，`(5, 2)[10]` |
| 9 | `(1, 5)` | 5 | 3 | 8 | `(1, 6)`($f=8$) | `(1, 6)[8]`，`(5, 2)[10]` |
| 10 | `(1, 6)` | 6 | 2 | 8 | `(2, 6)`($f=8$) | `(2, 6)[8]`，`(5, 2)[10]` |
| 11 | `(2, 6)` | 7 | 1 | 8 | `(3, 6)`($f=8$) | `(3, 6)[8]`，`(5, 2)[10]` |
| 12 | `(3, 6)` | **8** | 0 | **8** | **命中目标 B（最优解）** | `(5, 2)[10]` 根本无需展开 |

下方走到 `(4, 2)` 再往 `(5, 2)` 探一步时，已走步数 $g = 4$ 加上剩余估计 $h = 6$ 把总估价推到了 $f = 10 > 8$，超过了上方通道一直维持的 $f = 8$。此时优先队列堆顶立刻切回 `(1, 3)`，A\* 顺着 $f = 8$ 的等值线直抵终点，弹出 12 个节点拿到 **8 步全局最优解**。

<figure class="figure">
<svg viewBox="0 0 680 374" width="100%" fill="currentColor" role="img" aria-label="7 乘 8 贪心陷阱迷宫 GBFS 与 A* 搜索结果对照图。格内数字为曼哈顿距离 h，左图 GBFS 掉进下方 10 步绕路，右图 A* 在第 6 步红虚框处算出 f 等于 10 大于 8 后止损，沿上方 8 步直达终点。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="168" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">GBFS（仅按曼哈顿距离 h）</text>
<text x="168" y="46" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">路径 10 步（贪心陷阱）· 弹出 11 个节点</text>
<rect x="34" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="102" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="136" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="170" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="204" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="238" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="272" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="102" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="83.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">7</text>
<rect x="102" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="117.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">6</text>
<rect x="136" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="151.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">5</text>
<rect x="170" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="185.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">4</text>
<rect x="204" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="219.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">3</text>
<rect x="238" y="102" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="253.0" y="121.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">2</text>
<rect x="272" y="102" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="136" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
<text x="83.0" y="155.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">A</text>
<rect x="102" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="136" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="170" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="204" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="238" y="136" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="253.0" y="155.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">1</text>
<rect x="272" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="170" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="83.0" y="189.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">5</text>
<rect x="102" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="136" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="170" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="204" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="238" y="170" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="253.0" y="189.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">B</text>
<rect x="272" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="204" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="83.0" y="223.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">6</text>
<rect x="102" y="204" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="117.0" y="223.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">5</text>
<rect x="136" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="170" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="204" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="238" y="204" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="253.0" y="223.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">1</text>
<rect x="272" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="102" y="238" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="117.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">6</text>
<rect x="136" y="238" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="151.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">5</text>
<rect x="170" y="238" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="185.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">4</text>
<rect x="204" y="238" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="219.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">3</text>
<rect x="238" y="238" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="253.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">2</text>
<rect x="272" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="34" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="68" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="102" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="136" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="170" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="204" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="238" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="272" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<text x="512" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">A*（按 f = g + h）</text>
<text x="512" y="46" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">路径 8 步（全局最优）· 弹出 12 个节点</text>
<rect x="378" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="446" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="480" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="514" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="548" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="582" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="616" y="68" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="102" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="427.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">7</text>
<rect x="446" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="461.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">6</text>
<rect x="480" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="495.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">5</text>
<rect x="514" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="529.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">4</text>
<rect x="548" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="563.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">3</text>
<rect x="582" y="102" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="597.0" y="121.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">2</text>
<rect x="616" y="102" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="136" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/>
<text x="427.0" y="155.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">A</text>
<rect x="446" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="480" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="514" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="548" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="582" y="136" width="30" height="30" rx="5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="597.0" y="155.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">1</text>
<rect x="616" y="136" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="170" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="427.0" y="189.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">5</text>
<rect x="446" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="480" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="514" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="548" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="582" y="170" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="597.0" y="189.5" text-anchor="middle" font-size="13" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">B</text>
<rect x="616" y="170" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="204" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="427.0" y="223.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">6</text>
<rect x="446" y="204" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.3" stroke-dasharray="3 2"/>
<text x="461.0" y="223.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">5</text>
<rect x="480" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="514" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="548" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="582" y="204" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="597.0" y="223.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">1</text>
<rect x="616" y="204" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="446" y="238" width="30" height="30" rx="5" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="4 2"/>
<text x="461.0" y="257.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">6</text>
<rect x="480" y="238" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="495.0" y="257.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">5</text>
<rect x="514" y="238" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="529.0" y="257.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">4</text>
<rect x="548" y="238" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="563.0" y="257.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">3</text>
<rect x="582" y="238" width="30" height="30" rx="5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1"/>
<text x="597.0" y="257.5" text-anchor="middle" font-size="12" font-weight="500" font-family="var(--font-mono)" fill="var(--fg-muted)">2</text>
<rect x="616" y="238" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="378" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="412" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="446" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="480" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="514" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="548" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="582" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<rect x="616" y="272" width="30" height="30" rx="5" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1"/>
<text x="340" y="324" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--danger)">右图红虚框 (5, 2) 在第 6 步算出 f = 4 + 6 = 10 > 8，A* 果断止损改走上方走廊</text>
<rect x="98" y="336" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--danger) 16%, var(--surface))" stroke="var(--danger)" stroke-width="1.4"/>
<text x="116" y="346" font-size="11" fill="var(--fg-muted)">起点 A</text>
<rect x="194" y="336" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--success) 18%, var(--surface))" stroke="var(--success)" stroke-width="1.4"/>
<text x="212" y="346" font-size="11" fill="var(--fg-muted)">终点 B</text>
<rect x="290" y="336" width="12" height="12" rx="3" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/>
<text x="308" y="346" font-size="11" fill="var(--fg-muted)">选中路径</text>
<rect x="386" y="336" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.4" stroke-dasharray="3 2"/>
<text x="404" y="346" font-size="11" fill="var(--fg-muted)">已探索未入选</text>
<rect x="506" y="336" width="12" height="12" rx="3" fill="var(--surface-3)" stroke="var(--line)" stroke-width="1.4"/>
<text x="524" y="346" font-size="11" fill="var(--fg-muted)">墙体 #</text>
</g>
</svg>
<figcaption>7×8 贪心陷阱迷宫 GBFS 与 A* 对照：格内数字均为曼哈顿距离 h(n)，右图 A* 借 g+h 在第 6 步果断放弃下方绕路。</figcaption>
</figure>

把视野从 7×8 小网格放大到二维障碍物平面和加权城市路网，A\* 的行为特征依然如出一辙：

:::photo row
![Wikimedia Commons 经典 A* 绕障演示：面对 L 形障碍墙时，前沿沿 f=g+h 等值线贴障外扩并最终收敛到黄绿最短路径](./images/ai-search-formulation-to-astar/wiki-astar-progress.png)

![Wikimedia Commons 加权路网 A* 演示：以直线距离为启发式 h(n)，左侧路径估价 f(c)=6.5+4 超出后被划掉，A* 转向右侧更优路线](./images/ai-search-formulation-to-astar/wiki-astar-cities.png)

A\* 在不同空间形态下的搜索行为：左图为二维平面遇障绕行的探索梯度与最短路径，右图为加权路网在估价超标后放弃次优分支转向更优路线（图源 Wikimedia Commons）。如果想亲手拖动障碍物体验 BFS，Dijkstra，GBFS 与 A\* 的实时对比，强烈推荐 [Red Blob Games 的 A\* 交互式图解](https://www.redblobgames.com/pathfinding/a-star/introduction.html)。
:::

### 4. 什么时候 A\* 一定最优：可采纳性与一致性

A\* 并不是随便塞一个 $h(n)$ 进去就能保证最优。如果 $h(n)$ 把真正最优那条路的估价吹得虚高，A\* 照样会绕开它。按照 AIMA 第 4 版第 3.5.2 节的框架，想把最优性钉死，需要分清两个条件。

令 $h^*(n)$ 表示从节点 $n$ 到任意目标状态的**真实最短剩余代价**（目标节点 $G$ 满足 $h^*(G) = 0$），$C^*$ 表示全局最优路径总代价。

#### 1. 可采纳性：保证树搜索最优

**定义（可采纳性，Admissibility）**：若对所有节点 $n$ 都有

$$
0 \le h(n) \le h^*(n) \quad \text{且对所有目标 } G \text{ 有 } h(G) = 0
$$

则称启发式函数 $h$ 是**可采纳的**。直觉上，可采纳就是“乐观估计”：你可以低估剩下的路有多远，但**绝对不能高估**。

**定理 1（可采纳性推导出 A\* 树搜索最优性）**：在采用弹出时目标测试（Late Goal Test）的 A\* 树搜索中，只要 $h$ 可采纳，第一次弹出的目标节点必为最优解。

**反证法证明**：

1. 假设 A\* 抢在最优目标 $G^*$（代价 $C^*$）之前，先弹出了一个次优目标 $G_2$，其代价 $g(G_2) > C^*$。
2. 由于 $G^*$ 尚未弹出，从起点到 $G^*$ 的某条最优路径上，必然存在至少一个尚未展开的祖先节点 $n$ 正躺在当前的 Frontier 里。
3. 因为 $n$ 位于最优路径上，从起点到 $n$ 的代价 $g(n)$ 加上 $n$ 到终点的真实最短代价 $h^*(n)$ 恰好等于 $C^*$。
4. 由可采纳性 $h(n) \le h^*(n)$ 以及 $h(G_2) = 0$，立刻得到：

$$
f(n) = g(n) + h(n) \le g(n) + h^*(n) = C^* < g(G_2) = g(G_2) + 0 = f(G_2)
$$

5. 既然 $f(n) < f(G_2)$，而 A\* 每次必然弹出 Frontier 中 $f$ 值最小的节点，那么 $n$ 一定早于 $G_2$ 被弹出，与假设矛盾。因此第一个弹出的目标节点必然最优。证毕。

#### 2. 一致性：保证图搜索无需重开闭集

在**图搜索（带 `explored` 闭集且不重新打开已关闭节点）**中，光有可采纳性还不够，我们需要稍强一点的条件：**一致性（Consistency，又称单调性 Monotonicity）**。

**定义**：若对所有目标 $G$ 有 $h(G) = 0$，且对任意节点 $n$ 及其经动作 $a$ 到达的任意后继 $n'$ 都满足三角不等式：

$$
h(n) \le c(n, a, n') + h(n')
$$

则称 $h$ 是**一致的（或单调的）**。它的几何直觉非常朴素：从 $n$ 直接估算到终点的距离，不能比“先花一步走到邻居 $n'$，再从 $n'$ 估算到终点”还要大。迷宫里的曼哈顿距离与欧几里得距离都天然满足三角不等式，因此两者既一致又可采纳。

**定理 2（一致性蕴含可采纳性，反之不成立）**：沿任意最优路径 $n = n_0 \to n_1 \to \dots \to n_k = G$ 反复套用一致性不等式：

$$
h(n_0) \le c(n_0, a_0, n_1) + h(n_1) \le \dots \le \sum_{t=0}^{k-1} c(n_t, a_t, n_{t+1}) + h(G) = h^*(n)
$$

故一致必可采纳。

**定理 3（一致性推导出 $f$ 单调不减与图搜索最优性）**：

1. 沿任意边 $n \xrightarrow{a} n'$，有：

$$
f(n') = g(n') + h(n') = g(n) + c(n, a, n') + h(n') \ge g(n) + h(n) = f(n)
$$

因此沿任何路径，$f$ 值单调不减，A\* 弹出节点的序列按 $f$ 值从小到大形成层层外扩的等值圈（$f$-contours）。

2. 假设某状态 $n$ 第一次被弹出时走的是次优路径 $P_2$（代价 $g_2(n)$），而存在更优路径 $P_1$（代价 $g_1(n) < g_2(n)$）。那么 $P_1$ 上必有某个未展开祖先 $u$ 还在 Frontier 里，由路径单调性：

$$
f(u) \le f_{P_1}(n) = g_1(n) + h(n) < g_2(n) + h(n) = f_{P_2}(n)
$$

这意味着 $u$ 必定先于 $n$ 的次优拷贝被弹出，矛盾。

3. **工程结论**：当 $h$ 一致时，**任意状态第一次从优先队列弹出时，就已经找到了到达它的全局最短路径**，放进 `explored` 闭集后永远不需要再重新打开它。

#### 3. 反例：仅可采纳为何会算错

为什么不能只凭可采纳性就放心地永不重开闭集？看下面这个仅有 5 个顶点的小图：起点 $S$，中间节点 $A, B, C$，终点 $G$。边权为 $c(S, A) = 1$，$c(A, C) = 3$，$c(S, B) = 2$，$c(B, C) = 1$，$c(C, G) = 3$。

<figure class="figure">
<svg viewBox="0 0 640 296" width="100%" fill="currentColor" role="img" aria-label="可采纳但不一致的 5 节点反例图。最优路径是 S 到 B 到 C 到 G，总代价 6，但边 B 到 C 违反三角不等式 h(B) 等于 4 大于 1 加 0，导致不重开闭集时提前关闭 C 并错误返回代价 7。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:640px;height:auto;margin:0 auto">
<defs>
<marker id="svg5-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--line-strong)"/></marker>
<marker id="svg5-arr-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--success)"/></marker>
<marker id="svg5-arr-bad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--danger)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="320" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">可采纳但不一致的 5 节点反例（绿边为最优路径，总代价 6）</text>
<line x1="103" y1="145" x2="214" y2="99" stroke="var(--line-strong)" stroke-width="1.8" marker-end="url(#svg5-arr-muted)"/>
<line x1="264" y1="98" x2="389" y2="145" stroke="var(--line-strong)" stroke-width="1.8" marker-end="url(#svg5-arr-muted)"/>
<line x1="103" y1="165" x2="214" y2="211" stroke="var(--success)" stroke-width="2.2" marker-end="url(#svg5-arr-ok)"/>
<line x1="264" y1="212" x2="389" y2="165" stroke="var(--danger)" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#svg5-arr-bad)"/>
<line x1="440" y1="155" x2="537" y2="155" stroke="var(--success)" stroke-width="2.2" marker-end="url(#svg5-arr-ok)"/>
<text x="150" y="114" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--fg-muted)">c=1</text>
<text x="332" y="114" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--fg-muted)">c=3</text>
<text x="148" y="206" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">c=2</text>
<text x="352" y="214" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">c=1 · h(B)=4 > 1+0</text>
<text x="490" y="144" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">c=3</text>
<g font-family="var(--font-mono)" font-size="15" font-weight="700" text-anchor="middle">
<circle cx="80" cy="155" r="24" fill="color-mix(in oklab, var(--accent) 10%, var(--surface))" stroke="var(--accent)" stroke-width="1.8"/><text x="80" y="160" fill="var(--accent-strong)">S</text>
<circle cx="240" cy="88" r="24" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.6"/><text x="240" y="93" fill="var(--fg)">A</text>
<circle cx="240" cy="222" r="24" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.8"/><text x="240" y="227" fill="var(--danger)">B</text>
<circle cx="415" cy="155" r="24" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.6"/><text x="415" y="160" fill="var(--fg)">C</text>
<circle cx="565" cy="155" r="24" fill="color-mix(in oklab, var(--success) 16%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/><text x="565" y="160" fill="var(--success)">G</text>
</g>
<g font-family="var(--font-mono)" font-size="11" text-anchor="middle">
<text x="80" y="198" fill="var(--accent-strong)">h=5, h*=6</text>
<text x="240" y="54" fill="var(--fg-muted)">h=1, h*=6</text>
<text x="240" y="264" fill="var(--danger)">h=4, h*=4</text>
<text x="415" y="120" fill="var(--fg-muted)">h=0, h*=3</text>
<text x="565" y="198" fill="var(--success)">h=0, h*=0</text>
</g>
<text x="320" y="286" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">A 提前把 C 以次优 g=4 关闭后，B -> C 更短路径（g=3）被闭集挡在门外</text>
</g>
</svg>
<figcaption>5 节点可采纳但不一致反例：红虚线边 B -> C 违反三角不等式，不重开闭集时 A* 错误返回代价 7。</figcaption>
</figure>

- **真实剩余代价 $h^*$**：$h^*(G)=0$，$h^*(C)=3$，$h^*(B)=4$，$h^*(A)=6$，$h^*(S)=6$（最优路径 $S \to B \to C \to G$，总代价 **6**）。
- **启发式 $h$**：$h(S)=5$，$h(A)=1$，$h(B)=4$，$h(C)=0$，$h(G)=0$。
  - 逐点核验**可采纳性**：每个点都满足 $h \le h^*$，完全可采纳。
  - 核验**一致性**：在边 $B \to C$ 上，$h(B) = 4 > c(B, C) + h(C) = 1 + 0 = 1$，违反三角不等式，**不一致**。

如果实现里不重开已关闭节点，A\* 图搜索会一步步走到错误结果：

1. 弹出 $S$，压入 $A(g=1, h=1, f=2)$ 与 $B(g=2, h=4, f=6)$。
2. 弹出 $A(f=2)$，压入 $C(g=4, h=0, f=4)$。
3. 弹出 $C(f=4)$，此时 $C$ 的路径是次优的 $g=4$，算法把 $C$ 标记为**已关闭**，并压入 $G(g=7, h=0, f=7)$。
4. 弹出 $B(f=6)$，发现通过 $B \to C$ 只需 $g=3 < 4$。但由于 $C$ 已经在闭集里且拒绝重开，这条更短的路径被直接丢弃，最终算法弹出 $G(f=7)$，**错误地返回代价 7 而不是最优代价 6**。

> [!WARNING]
> 写代码时避开这个坑只有两种办法：要么证明自己设计的启发式满足一致性（如曼哈顿距离，欧几里得距离，以及[其二篇](/posts/b5-optimal-task-assignment-bnb/)任务分配里的列最小值下界），要么维护 `best_g[state]` 字典，只要发现更小的 `new_g < best_g[state]` 就允许重新入堆（Lazy Reopening），这样即便 $h$ 仅仅可采纳，图搜索照样最优。

#### 4. 启发式支配关系（Dominance）

若两个可采纳启发式对所有状态满足 $h_2(n) \ge h_1(n)$，则称 $h_2$ **支配** $h_1$。在不计 $f(n) = C^*$ 平局顺序的情况下，用 $h_2$ 的 A\* 展开的节点数**绝不会多于**用 $h_1$ 的 A\*。极端情况下 $h \equiv 0$ 退化为盲目的 UCS（Dijkstra），而 $h \equiv h^*$ 则直奔终点零浪费。设计启发式其实一直在做两件事的权衡：尽量逼近真实剩余代价 $h^*$，同时保持单次计算足够便宜（到本系列其二篇的任务分配里，换一个更紧致的下界就能把弹出节点数从 7 压到 4）。

### 5. 三语言 GBFS 与 A\* 实现

下面三份代码直接运行在 7×8 贪心陷阱迷宫上，堆元素均带自增入队序号 `order / counter` 以严格打破同优先级平局，三语言实测输出完全一致：**GBFS 步数 = 10（弹出 11 次），A\* 步数 = 8（弹出 12 次）**。

:::tabs

```python
import heapq


def manhattan(a, b):
    """曼哈顿距离：四方向网格的可采纳且一致启发式。"""
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def solve_informed(maze, use_astar=True):
    rows, cols = len(maze), len(maze[0])
    start = next((r, c) for r in range(rows) for c in range(cols) if maze[r][c] == "A")
    goal = next((r, c) for r in range(rows) for c in range(cols) if maze[r][c] == "B")

    # 堆元素：(优先级 f 或 h, 入队序号打破平局, 已走步数 g, 当前状态)
    counter = 0
    h0 = manhattan(start, goal)
    heap = [(h0, counter, 0, start)]
    parent = {start: None}
    best_g = {start: 0}
    explored = set()
    popped = 0

    while heap:
        _, _, g, state = heapq.heappop(heap)
        if state in explored:
            continue  # 跳过堆中过时的旧条目（惰性删除）

        popped += 1
        if state == goal:
            path = []
            cur = state
            while parent[cur] is not None:
                path.append(cur)
                cur = parent[cur]
            path.reverse()
            return path, popped

        explored.add(state)
        r, c = state
        for nr, nc in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
            if 0 <= nr < rows and 0 <= nc < cols and maze[nr][nc] != "#":
                nxt = (nr, nc)
                ng = g + 1
                if nxt in explored:
                    continue
                if use_astar:
                    # A*：仅在发现更短 g 时更新并入堆
                    if ng < best_g.get(nxt, float("inf")):
                        best_g[nxt] = ng
                        parent[nxt] = state
                        counter += 1
                        heapq.heappush(heap, (ng + manhattan(nxt, goal), counter, ng, nxt))
                else:
                    # GBFS：只看 h(n)，首次发现时入堆
                    if nxt not in best_g:
                        best_g[nxt] = ng
                        parent[nxt] = state
                        counter += 1
                        heapq.heappush(heap, (manhattan(nxt, goal), counter, ng, nxt))

    return None, popped


if __name__ == "__main__":
    TRAP_MAZE = [
        "########",
        "#      #",
        "#A#### #",
        "# ####B#",
        "#  ### #",
        "##     #",
        "########",
    ]
    for label, is_astar in (("GBFS", False), ("A*  ", True)):
        path, popped = solve_informed(TRAP_MAZE, use_astar=is_astar)
        print(f"{label}: 路径步数={len(path)}, 弹出节点数={popped}, 路径={path}")
```

```java
import java.util.*;

public class InformedMazeSearch {
    record State(int r, int c) {}

    record Entry(int priority, int order, int g, State state) implements Comparable<Entry> {
        @Override
        public int compareTo(Entry other) {
            if (this.priority != other.priority) {
                return Integer.compare(this.priority, other.priority);
            }
            return Integer.compare(this.order, other.order); // 先入堆者优先，保证轨迹确定性
        }
    }

    record SearchResult(List<State> path, int popped) {}

    private static int manhattan(State a, State b) {
        return Math.abs(a.r() - b.r()) + Math.abs(a.c() - b.c());
    }

    public static SearchResult solve(String[] maze, boolean useAStar) {
        int rows = maze.length, cols = maze[0].length();
        State start = null, goal = null;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (maze[r].charAt(c) == 'A') start = new State(r, c);
                if (maze[r].charAt(c) == 'B') goal = new State(r, c);
            }
        }

        PriorityQueue<Entry> pq = new PriorityQueue<>();
        Map<State, State> parent = new HashMap<>();
        Map<State, Integer> bestG = new HashMap<>();
        Set<State> explored = new HashSet<>();

        int seq = 0;
        pq.offer(new Entry(manhattan(start, goal), seq, 0, start));
        parent.put(start, null);
        bestG.put(start, 0);

        int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        int popped = 0;

        while (!pq.isEmpty()) {
            Entry cur = pq.poll();
            if (explored.contains(cur.state())) continue;

            popped++;
            if (cur.state().equals(goal)) {
                List<State> path = new ArrayList<>();
                for (State s = cur.state(); parent.get(s) != null; s = parent.get(s)) {
                    path.add(s);
                }
                Collections.reverse(path);
                return new SearchResult(path, popped);
            }

            explored.add(cur.state());
            for (int[] d : dirs) {
                int nr = cur.state().r() + d[0];
                int nc = cur.state().c() + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && maze[nr].charAt(nc) != '#') {
                    State nxt = new State(nr, nc);
                    if (explored.contains(nxt)) continue;
                    int ng = cur.g() + 1;
                    int h = manhattan(nxt, goal);

                    if (useAStar) {
                        if (ng < bestG.getOrDefault(nxt, Integer.MAX_VALUE)) {
                            bestG.put(nxt, ng);
                            parent.put(nxt, cur.state());
                            pq.offer(new Entry(ng + h, ++seq, ng, nxt));
                        }
                    } else if (!bestG.containsKey(nxt)) {
                        bestG.put(nxt, ng);
                        parent.put(nxt, cur.state());
                        pq.offer(new Entry(h, ++seq, ng, nxt));
                    }
                }
            }
        }
        return new SearchResult(List.of(), popped);
    }

    public static void main(String[] args) {
        String[] trapMaze = {
            "########",
            "#      #",
            "#A#### #",
            "# ####B#",
            "#  ### #",
            "##     #",
            "########"
        };
        SearchResult gbfs = solve(trapMaze, false);
        SearchResult astar = solve(trapMaze, true);
        System.out.println("GBFS: 步数=" + gbfs.path().size() + ", 弹出=" + gbfs.popped());
        System.out.println("A*  : 步数=" + astar.path().size() + ", 弹出=" + astar.popped());
    }
}
```

```cpp
#include <algorithm>
#include <cmath>
#include <iostream>
#include <limits>
#include <queue>
#include <string>
#include <utility>
#include <vector>

struct Entry {
    int priority; // GBFS 存 h，A* 存 g + h
    int order;    // 入堆序号，保证同优先级确定性弹出
    int g;
    int r;
    int c;

    // priority_queue 默认是大根堆，重载 > 让最小优先级位于堆顶
    bool operator>(const Entry& other) const {
        if (priority != other.priority) return priority > other.priority;
        return order > other.order;
    }
};

struct SearchResult {
    std::vector<std::pair<int, int>> path;
    int popped = 0;
};

int manhattan(int r1, int c1, int r2, int c2) {
    return std::abs(r1 - r2) + std::abs(c1 - c2);
}

SearchResult solve_informed(const std::vector<std::string>& maze, bool use_astar) {
    int rows = static_cast<int>(maze.size());
    int cols = static_cast<int>(maze[0].size());
    int sr = -1, sc = -1, gr = -1, gc = -1;

    for (int r = 0; r < rows; ++r) {
        for (int c = 0; c < cols; ++c) {
            if (maze[r][c] == 'A') { sr = r; sc = c; }
            if (maze[r][c] == 'B') { gr = r; gc = c; }
        }
    }

    const int INF = std::numeric_limits<int>::max();
    std::vector<std::vector<int>> best_g(rows, std::vector<int>(cols, INF));
    std::vector<std::vector<bool>> explored(rows, std::vector<bool>(cols, false));
    std::vector<std::vector<std::pair<int, int>>> parent(
        rows, std::vector<std::pair<int, int>>(cols, {-1, -1})
    );

    std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> pq;
    int seq = 0;
    best_g[sr][sc] = 0;
    pq.push({manhattan(sr, sc, gr, gc), seq, 0, sr, sc});

    const int dr[4] = {-1, 1, 0, 0};
    const int dc[4] = {0, 0, -1, 1};
    int popped = 0;

    while (!pq.empty()) {
        Entry cur = pq.top();
        pq.pop();
        if (explored[cur.r][cur.c]) continue;

        ++popped;
        if (cur.r == gr && cur.c == gc) {
            std::vector<std::pair<int, int>> path;
            int r = cur.r, c = cur.c;
            while (!(r == sr && c == sc)) {
                path.push_back({r, c});
                auto [pr, pc] = parent[r][c];
                r = pr;
                c = pc;
            }
            std::reverse(path.begin(), path.end());
            return {path, popped};
        }

        explored[cur.r][cur.c] = true;
        for (int k = 0; k < 4; ++k) {
            int nr = cur.r + dr[k];
            int nc = cur.c + dc[k];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && maze[nr][nc] != '#') {
                if (explored[nr][nc]) continue;
                int ng = cur.g + 1;
                int h = manhattan(nr, nc, gr, gc);

                if (use_astar) {
                    if (ng < best_g[nr][nc]) {
                        best_g[nr][nc] = ng;
                        parent[nr][nc] = {cur.r, cur.c};
                        pq.push({ng + h, ++seq, ng, nr, nc});
                    }
                } else if (best_g[nr][nc] == INF) {
                    best_g[nr][nc] = ng;
                    parent[nr][nc] = {cur.r, cur.c};
                    pq.push({h, ++seq, ng, nr, nc});
                }
            }
        }
    }
    return {{}, popped};
}

int main() {
    std::vector<std::string> trap_maze = {
        "########",
        "#      #",
        "#A#### #",
        "# ####B#",
        "#  ### #",
        "##     #",
        "########"
    };
    auto gbfs = solve_informed(trap_maze, false);
    auto astar = solve_informed(trap_maze, true);
    std::cout << "GBFS: 步数=" << gbfs.path.size() << ", 弹出=" << gbfs.popped << "\n";
    std::cout << "A*  : 步数=" << astar.path.size() << ", 弹出=" << astar.popped << "\n";
    return 0;
}
```

:::

---

## 四，回头看这张统一骨架

回过头来，这四个经典单智能体搜索算法跑的其实是同一套 Frontier 循环，差别全在“下一次从前沿容器里弹出谁”：

| 算法 | Frontier 排序规则 | 是否用启发式 $h(n)$ | 最优性保证 | 典型短板 |
| :--- | :--- | :---: | :--- | :--- |
| **DFS** | 后进先出（栈） | 否 | 否 | 容易钻进深分支返回次优解，无环路检测会死循环 |
| **BFS** | 先进先出（队列） | 否 | 等权边最优 | 盲目向四周扩散，空间复杂度 $O(b^d)$ 极易爆内存 |
| **GBFS** | 最小堆按 $h(n)$ | 是 | 否 | 只看未来估价不记已走成本，易掉进局部贪心陷阱 |
| **A\*** | 最小堆按 $f(n) = g(n) + h(n)$ | 是 | 可采纳保树搜索最优，一致保图搜索不重开最优 | 启发式过弱时仍会退化为大面积展开，受内存上限约束 |

不过到这里为止，我们还守着一个很安静的前提：**环境不会主动和你作对**。只要把迷宫换成棋盘，对面坐下一个每一步都在拆你台的对手，或者面对围棋这种分支因子高达 $b \approx 250$，连启发式都写不出来的局面，单智能体搜索就得换一种思路了。

在[下一篇](/posts/ai-search-minimax-to-mcts/)我们接着往下走，看看对抗搜索里的 **Minimax 与 Alpha-Beta 剪枝**，以及后来走向 AlphaGo 的 **蒙特卡洛树搜索（MCTS）与 UCB1**。

---

## 参考资料

1. Harvard CS50AI (2024). *Lecture 0: Search Official Notes & Week 0 Materials*. [官方讲义](https://cs50.harvard.edu/ai/2024/notes/0/) | [Week 0 视频与幻灯片](https://cs50.harvard.edu/ai/2024/weeks/0/) | [官方源码 `src0/maze.py`](https://cdn.cs50.net/ai/2020/spring/lectures/0/)
2. Russell, S., & Norvig, P. (2020). *Artificial Intelligence: A Modern Approach* (4th ed.). Pearson, Chapter 3 (*Solving Problems by Searching*). [官方配套站点](https://aima.cs.berkeley.edu/)
3. UC Berkeley CS188. *Introduction to Artificial Intelligence Online Textbook (Search Unit)*. [在线教材](https://inst.eecs.berkeley.edu/~cs188/textbook/)
4. Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*. IEEE Transactions on Systems Science and Cybernetics, 4(2), 100-107 (DOI: `10.1109/TSSC.1968.300136`). [A\* 算法百科与文献索引](https://en.wikipedia.org/wiki/A*_search_algorithm)
5. Amit Patel (Red Blob Games). *Introduction to the A\* Algorithm*. [交互式路径搜索图解](https://www.redblobgames.com/pathfinding/a-star/introduction.html)
