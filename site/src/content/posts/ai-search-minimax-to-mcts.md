---
title: '经典AI搜索算法（其一）：当环境开始反击，从 Minimax 到 MCTS'
description: '当搜索环境里加入理性对手，目标就从找一条静态路径变成找一套应对策略。本文从零和博弈建模讲到 Minimax 与 Alpha-Beta 剪枝，再拆解围棋的高分支因子如何推动蒙特卡洛树搜索（MCTS）与 UCB1 的诞生。'
pubDate: 2026-12-04
category: technology
tags: ['CS50AI', 'AI 搜索', '对抗搜索', '蒙特卡洛树搜索', '强化学习']
series: '经典AI搜索算法'
seriesOrder: 2
subcategory: 'before-learning-ai'
---

在[上一篇](/posts/ai-search-formulation-to-astar/)里，我们用同一套 Frontier 循环从迷宫建模走到了 A\*。那套模型默认环境里只有一个行动者，转移结果完全由自己的动作决定，因此只要在出发前算好一条代价最低的路径，按顺序执行即可。

棋类博弈打破了这个前提。对手同样在观察盘面并针对你的每一步做最优回应，搜索不再输出一条固定动作序列，而是要给出在对手最优应对下仍能保住最高收益的**策略（Strategy）**。

沿着这个问题往下走，经典博弈搜索大致分出两代路线：面对井字棋或国际象棋这类分支适中，终局或盘面优劣容易量化的棋种，**Minimax 与 Alpha-Beta 剪枝**靠上下界窗口裁掉冗余分支。而面对围棋这种分支因子接近 $250$，且很难写出可靠静态评估函数的局面，搜索范式转向基于随机采样与置信上界的**蒙特卡洛树搜索（MCTS）与 UCB1**，并最终与深度神经网络结合成后来的 AlphaGo 与 AlphaZero。

---

## 一，对抗搜索：把对手放进状态空间

先把博弈问题形式化。按照 [AIMA 第 4 版](https://aima.cs.berkeley.edu/) 与 [CS50AI Lecture 0](https://cs50.harvard.edu/ai/2024/notes/0/) 的定义，我们先讨论最基础的一类博弈：**双人，零和，完美信息，确定性，轮流行动博弈**（井字棋，国际象棋，黑白棋与围棋都属于这一类）。

相比单智能体的搜索五元组，博弈建模需要六个要素：

| 博弈要素 | 符号表示 | 含义说明 |
| :--- | :--- | :--- |
| **初始状态** | $S_0$ | 开局时的棋盘局面，以及先手是谁 |
| **当前行动方** | $\text{PLAYER}(s)$ | 返回在状态 $s$ 下轮到哪一方落子（`MAX` 或 `MIN`） |
| **合法动作集** | $\text{ACTIONS}(s)$ | 返回状态 $s$ 下所有符合规则的落子集合 |
| **转移模型** | $\text{RESULT}(s, a)$ | 返回在状态 $s$ 执行动作 $a$ 后得到的新棋盘状态 |
| **终局判定** | $\text{TERMINAL}(s)$ | 判断状态 $s$ 是否已经分出胜负或和棋 |
| **效用函数** | $\text{UTILITY}(s, p)$ | 对终局状态 $s$ 给出玩家 $p$ 的最终得分 |

**零和（Zero-Sum）**是指任意终局状态 $s$ 下双方得分之和恒为零：

$$
\text{UTILITY}(s, \text{MAX}) + \text{UTILITY}(s, \text{MIN}) = 0
$$

一方的收益恰好等于另一方的损失，因此可以省去玩家参数，只用一个标量 $\text{UTILITY}(s)$ 表示终局分值：先手或己方记为 **`MAX`**，目标是最大化分值，对手记为 **`MIN`**，目标是最小化分值。

### 1. 井字棋的状态空间规模

井字棋是对抗搜索最常用的入门算例，也是 CS50AI [Project 0b（Tic-Tac-Toe）](https://cs50.harvard.edu/ai/2024/projects/0/tictactoe/) 的课程作业。约定先手 `X` 为 `MAX`，后手 `O` 为 `MIN`，终局效用取 `X` 胜 `+1`，平局 `0`，`O` 胜 `-1`。

它的状态空间可以从三个口径估算：

1. **排列上界**：空棋盘有 9 个格子，依次落子共有 $9! = 362{,}880$ 种填法。
2. **博弈树叶节点数**：扣除中途提前连成三子结束的对局后，完整博弈树共有 **255,168** 个终局叶节点（`X` 胜 131,184 局，`O` 胜 77,904 局，平局 46,080 局）。
3. **去重后的合法局面**：不同落子次序会到达同一盘面，合并重复状态后共有 **5,478** 个可达合法局面（再扣除旋转与镜像对称后不足 800 个）。

这个规模在现代计算机上几毫秒即可穷举完毕，因此井字棋已被**完全求解（Strongly Solved）**：双方都不失误时，开局无论 `X` 落子何处，结果都是平局 `0`。

### 2. Minimax 极小极大递推

Minimax 假设对手每一步都按最优策略应对。轮到 `MAX` 行动时，算法枚举当前所有合法动作 $a$，假定下一步 `MIN` 一定会挑出使返回分值最小的应手，`MAX` 再从这些保底结果里选出分值最高的一步。轮到 `MIN` 时完全对称。

![CS50AI 井字棋 Minimax 博弈树：轮到 X（MAX）行动，顶层节点在三个后继分支的极小极大返回值 0，-1，1 中挑出能确保获胜的最右分支](./images/ai-search-minimax-to-mcts/cs50ai-minimax-tictactoe.png)

写成递推式只有三行：

$$
\text{MINIMAX}(s) = \begin{cases} \text{UTILITY}(s) & \text{if } \text{TERMINAL}(s) \\ \displaystyle\max_{a \in \text{ACTIONS}(s)} \text{MINIMAX}(\text{RESULT}(s, a)) & \text{if } \text{PLAYER}(s) = \text{MAX} \\ \displaystyle\min_{a \in \text{ACTIONS}(s)} \text{MINIMAX}(\text{RESULT}(s, a)) & \text{if } \text{PLAYER}(s) = \text{MIN} \end{cases} 
$$

对应到代码就是一对互递归函数：`MAX-VALUE` 初值设为 $-\infty$ 并逐个取 $\max$，`MIN-VALUE` 初值设为 $+\infty$ 并逐个取 $\min$。

设博弈树平均分支因子为 $b$，最大深度为 $m$：

- **完备性与最优性**：在有限博弈树上必然终止，面对理性对手给出最优策略（若对手失误，实际得分不会低于 Minimax 估值）。
- **时间复杂度**：$O(b^m)$，需要遍历全部终局叶节点。
- **空间复杂度**：采用深度优先递归，内存只需保存当前路径栈，空间开销为 $O(bm)$（流式生成动作时为 $O(m)$）。

### 3. 手算一棵 3 层 8 叶子博弈树

先在一棵 3 层二叉博弈树（从左到右 8 个叶值为 `[3, 5, 6, 9, 1, 2, 0, -1]`）上手算一遍。按深度优先从左到右后序回传，标准 Minimax 需要遍历全部 8 个叶子：

| 计算步骤 | 节点与角色 | 子节点返回值 | 聚合运算 | 节点最终值 |
| :---: | :--- | :--- | :---: | :---: |
| 1 | `D`（`MAX`） | 叶节点 `3`，`5` | $\max(3, 5)$ | **5** |
| 2 | `E`（`MAX`） | 叶节点 `6`，`9` | $\max(6, 9)$ | **9** |
| 3 | `B`（`MIN`） | `D = 5`，`E = 9` | $\min(5, 9)$ | **5** |
| 4 | `F`（`MAX`） | 叶节点 `1`，`2` | $\max(1, 2)$ | **2** |
| 5 | `G`（`MAX`） | 叶节点 `0`，`-1` | $\max(0, -1)$ | **0** |
| 6 | `C`（`MIN`） | `F = 2`，`G = 0` | $\min(2, 0)$ | **0** |
| 7 | `A`（`MAX`） | `B = 5`，`C = 0` | $\max(5, 0)$ | **5**（选择走向 `B`） |

回看上面的求值顺序，其中有两步其实不必继续往下算：

1. `B (MIN)` 算完左子树 `D = 5` 后，其最终值至多为 `5`。随后进入 `E (MAX)`，刚读到左叶 `6`，由于 `E` 取最大值，可以断定 `E >= 6`。既然 `E` 必然大于 `5`，取最小值的 `B` 不会选 `E`，`E` 的右叶 `9` 无需访问。
2. 根节点 `A (MAX)` 从左枝 `B` 拿到 `5` 后，保底得分已是 `5`。再进入右枝 `C (MIN)`，算完 `F = 2` 后可知 `C <= 2`。无论 `G` 子树取何值，`C` 都不可能超过 `2`，也就不会被 `A` 选中，整棵 `G` 子树（`0` 和 `-1`）可以直接跳过。

把这两类提前终止条件写成通用规则，就是 **Alpha-Beta 剪枝**。

---

## 二，Alpha-Beta 剪枝：不改变最优解的上下界裁剪

Alpha-Beta 剪枝在向下递归时维护两个界限参数 $(\alpha, \beta)$，组成当前路径的搜索窗口 $[\alpha, \beta]$：

- **$\alpha$（Alpha）**：从根到当前节点的路径上，`MAX` 已经确保的**最低得分（下界）**，初值为 $-\infty$，在 `MAX` 节点按 $\alpha = \max(\alpha, v)$ 更新。
- **$\beta$（Beta）**：从根到当前节点的路径上，`MIN` 已经确保的**最高失分（上界）**，初值为 $+\infty$，在 `MIN` 节点按 $\beta = \min(\beta, v)$ 更新。

![CS50AI Alpha-Beta 剪枝示意图：顶层 MAX 拿到左枝 4 后，中间 MIN 看到 3 就知道最多 ≤3，右侧 MIN 看到 2 就知道最多 ≤2，灰色三角形对应的剩余分支全部跳过](./images/ai-search-minimax-to-mcts/cs50ai-alphabeta.png)

一旦某个节点更新后出现 **$\alpha \ge \beta$**，即可停止展开该节点的剩余子节点：

- **Beta 剪枝（发生在 `MAX` 节点）**：当前 `MAX` 节点的 $v \ge \beta$（更新后 $\alpha \ge \beta$），说明上层某个 `MIN` 祖先已有不超过 $\beta$ 的分支可选，不会走入当前子树。
- **Alpha 剪枝（发生在 `MIN` 节点）**：当前 `MIN` 节点的 $v \le \alpha$（更新后 $\beta \le \alpha$），说明上层某个 `MAX` 祖先已有不低于 $\alpha$ 的分支可选，不会走入当前子树。

> [!IMPORTANT]
> Alpha-Beta 剪枝属于**精确剪枝（Exact）**：被跳过的分支在双方理性决策下不可能成为主变例，因此根节点返回的最终分值与最优动作和完整 Minimax 完全一致。

### 1. 同一棵 3 层树的逐节点追踪

对照前面的 8 叶子树，完整记录 $(\alpha, \beta)$ 的传递与两次剪枝：

| 步序 | 节点与事件 | 进入前 $(\alpha, \beta)$ | 更新后 $v$ 与 $(\alpha, \beta)$ | 决策与剪枝说明 |
| :---: | :--- | :---: | :---: | :--- |
| 1 | 进入 `A (MAX)` -> `B (MIN)` -> `D (MAX)` | $(-\infty, +\infty)$ | $v=-\infty$ | 沿最左路径下探 |
| 2 | 访问 `D` 的左叶 `3` | $(-\infty, +\infty)$ | $v=3$, $\alpha=3, \beta=+\infty$ | 未触发剪枝，继续看右叶 |
| 3 | 访问 `D` 的右叶 `5` | $(3, +\infty)$ | $v=5$, $\alpha=5, \beta=+\infty$ | `D` 返回 `5` 给 `B` |
| 4 | `B (MIN)` 收到 `D = 5` | $(-\infty, +\infty)$ | $v=5$, $\alpha=-\infty, \beta=5$ | `B` 压低上界至 `5`，进入 `E` |
| 5 | 进入 `E (MAX)`，访问左叶 `6` | $(-\infty, 5)$ | $v=6$, $\alpha=6, \beta=5$ | **触发 Beta 剪枝**：$\alpha(6) \ge \beta(5)$，剪掉叶节点 `9` |
| 6 | `B (MIN)` 收到 `E = 6` | $(-\infty, 5)$ | $v=\min(5, 6)=5$ | `B` 返回 `5` 给根节点 `A` |
| 7 | `A (MAX)` 收到 `B = 5` | $(-\infty, +\infty)$ | $v=5$, $\alpha=5, \beta=+\infty$ | `A` 抬高下界至 `5`，进入 `C` |
| 8 | 进入 `C (MIN)` -> `F (MAX)`，依次访问叶 `1`，`2` | $(5, +\infty)$ | `F` 返回 `2` | 在 `F` 内 $v=2 < \beta(+\infty)$，无剪枝 |
| 9 | `C (MIN)` 收到 `F = 2` | $(5, +\infty)$ | $v=2$, $\alpha=5, \beta=2$ | **触发 Alpha 剪枝**：$\beta(2) \le \alpha(5)$，整棵子树 `G`（`0` 与 `-1`）被剪掉 |
| 10 | `A (MAX)` 收到 `C = 2` | $(5, +\infty)$ | $v=\max(5, 2)=5$ | 搜索结束，最优值 **5**，最优动作 `B` |

把整棵树的回传值和两次剪枝画在同一张图上：

<figure class="figure">
<svg viewBox="0 0 680 338" width="100%" fill="currentColor" role="img" aria-label="3 层 8 叶子博弈树的 Alpha-Beta 双剪枝图解。根节点 A 最优值为 5。在 E 节点看到左叶 6 时满足 alpha 大于等于 beta 触发 Beta 剪枝剪掉叶 9，在 C 节点收到 F 返回 2 后满足 beta 小于等于 alpha 触发 Alpha 剪枝剪掉整棵子树 G 及其叶 0 和负 1。总共只访问 5 个叶子。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="340" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">3 层 8 叶子博弈树：Alpha-Beta 双剪枝轨迹</text>
<line x1="340" y1="68" x2="180" y2="122" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
<line x1="340" y1="68" x2="500" y2="122" stroke="var(--line-strong)" stroke-width="1.8" stroke-linecap="round"/>
<line x1="180" y1="154" x2="100" y2="202" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
<line x1="180" y1="154" x2="260" y2="202" stroke="var(--line-strong)" stroke-width="1.8" stroke-linecap="round"/>
<line x1="500" y1="154" x2="420" y2="202" stroke="var(--line-strong)" stroke-width="1.8" stroke-linecap="round"/>
<line x1="500" y1="154" x2="580" y2="202" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.7"/>
<line x1="100" y1="234" x2="62" y2="274" stroke="var(--line-strong)" stroke-width="1.6"/>
<line x1="100" y1="234" x2="138" y2="274" stroke="var(--accent)" stroke-width="2.2"/>
<line x1="260" y1="234" x2="222" y2="274" stroke="var(--line-strong)" stroke-width="1.6"/>
<line x1="260" y1="234" x2="298" y2="274" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.7"/>
<line x1="420" y1="234" x2="382" y2="274" stroke="var(--line-strong)" stroke-width="1.6"/>
<line x1="420" y1="234" x2="458" y2="274" stroke="var(--line-strong)" stroke-width="1.6"/>
<g opacity="0.3">
<line x1="580" y1="234" x2="542" y2="274" stroke="var(--line-strong)" stroke-width="1.5" stroke-dasharray="3 3"/>
<line x1="580" y1="234" x2="618" y2="274" stroke="var(--line-strong)" stroke-width="1.5" stroke-dasharray="3 3"/>
</g>
<g stroke="var(--danger)" stroke-width="2.6" stroke-linecap="round">
<line x1="274" y1="258" x2="284" y2="244"/>
<line x1="281" y1="262" x2="291" y2="248"/>
<line x1="534" y1="184" x2="544" y2="168"/>
<line x1="542" y1="188" x2="552" y2="172"/>
</g>
<text x="320" y="256" text-anchor="start" font-size="10.5" font-weight="700" fill="var(--danger)">Beta 剪枝</text>
<text x="562" y="176" text-anchor="start" font-size="10.5" font-weight="700" fill="var(--danger)">Alpha 剪枝</text>
<polygon points="340,38 362,72 318,72" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="340" y="66" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">A=5</text>
<text x="372" y="56" text-anchor="start" font-size="10.5" font-family="var(--font-mono)" fill="var(--accent-strong)">MAX · α=5</text>
<polygon points="158,122 202,122 180,156" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.8"/>
<text x="180" y="138" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--warning)">B=5</text>
<text x="148" y="138" text-anchor="end" font-size="10.5" font-family="var(--font-mono)" fill="var(--warning)">MIN · β=5</text>
<polygon points="478,122 522,122 500,156" fill="color-mix(in oklab, var(--warning) 16%, var(--surface))" stroke="var(--warning)" stroke-width="1.8"/>
<text x="500" y="138" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--warning)">C=2</text>
<text x="530" y="138" text-anchor="start" font-size="10.5" font-family="var(--font-mono)" fill="var(--danger)">β=2 ≤ α=5</text>
<polygon points="100,202 120,234 80,234" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="100" y="229" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">D=5</text>
<polygon points="260,202 280,234 240,234" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="260" y="229" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">E=6</text>
<text x="286" y="218" text-anchor="start" font-size="10" font-family="var(--font-mono)" fill="var(--danger)">α=6 ≥ β=5</text>
<polygon points="420,202 440,234 400,234" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="420" y="229" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">F=2</text>
<g opacity="0.32">
<polygon points="580,202 600,234 560,234" fill="var(--surface-2)" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="3 2"/>
<text x="580" y="229" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">G</text>
</g>
<g font-family="var(--font-mono)" font-size="13" font-weight="700" text-anchor="middle">
<rect x="44" y="274" width="36" height="28" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/><text x="62" y="293" fill="var(--fg)">3</text>
<rect x="120" y="274" width="36" height="28" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/><text x="138" y="293" fill="var(--accent-strong)">5</text>
<rect x="204" y="274" width="36" height="28" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/><text x="222" y="293" fill="var(--fg)">6</text>
<g opacity="0.34"><rect x="280" y="274" width="36" height="28" rx="6" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="3 2"/><text x="298" y="293" fill="var(--danger)">9</text></g>
<rect x="364" y="274" width="36" height="28" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/><text x="382" y="293" fill="var(--fg)">1</text>
<rect x="440" y="274" width="36" height="28" rx="6" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/><text x="458" y="293" fill="var(--fg)">2</text>
<g opacity="0.34"><rect x="524" y="274" width="36" height="28" rx="6" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="3 2"/><text x="542" y="293" fill="var(--danger)">0</text></g>
<g opacity="0.34"><rect x="600" y="274" width="36" height="28" rx="6" fill="color-mix(in oklab, var(--danger) 10%, var(--surface))" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="3 2"/><text x="618" y="293" fill="var(--danger)">-1</text></g>
</g>
<text x="340" y="324" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">访问叶子 5 / 8（剪掉 9，0，-1），根节点 A 最优值仍严格等于 5</text>
</g>
</svg>
<figcaption>向上三角为 MAX 节点，向下三角为 MIN 节点。红色双斜线处触发剪枝，被剪子树直接跳过且不影响最终决策。</figcaption>
</figure>

在这棵 8 叶子小树上，Alpha-Beta 只看了 **5 / 8** 个叶节点（`3, 5, 6, 1, 2`），剪掉 3 个叶子（`9, 0, -1`），根节点结果依然精确等于 **5**。

### 2. 着法排序对剪枝效率的影响

Alpha-Beta 剪枝能省下多少计算量，很大程度取决于**子节点的展开顺序（Move Ordering）**：

- **最坏排序**：每次都按最差顺序展开子节点，$\alpha$ 与 $\beta$ 迟迟无法收紧，一个分支都剪不掉，时间复杂度退回 **$O(b^m)$**。
- **随机排序**：随机打乱着法顺序时，对于中等分支因子，平均时间复杂度可降至约 **$O(b^{3m/4})$**（Knuth 与 Moore，1975）。
- **理想排序**：每个节点都优先展开真实最优着法，第一条分支就把 $\alpha$ 或 $\beta$ 收紧，后续兄弟分支只需浅层验证即可剪断，叶节点访问量降至 **$O(b^{m/2})$**。

> [!TIP]
> 从 $O(b^m)$ 降到 $O(b^{m/2})$，等价于把有效分支因子从 $b$ 压到 $\sqrt{b}$。以国际象棋（$b \approx 35$）为例，每步等效只剩约 6 个分支，意味着**在相同算力预算下，搜索深度可以推进到原来的两倍**。

为了让着法顺序尽量接近理想情况，深蓝与 Stockfish 等传统棋类引擎普遍组合四项技术：

1. **迭代加深（Iterative Deepening）**：按深度 $1, 2, 3, \dots$ 逐层加深搜索，把上一轮得到的主变例着法排在下一轮首位。
2. **领域启发排序**：例如国际象棋优先尝试吃子着法（按“高价值目标，低价值攻击子”排序，即 MVV-LVA），将军着法与升变着法。
3. **杀手着法与历史启发**：记录同一深度其他分支中曾触发剪枝的着法，优先试探。
4. **置换表（Transposition Table）**：用 Zobrist 哈希（按棋子位置异或生成的增量盘面指纹）缓存已算过的盘面及其上下界，避免不同落子次序汇合到同一局面时重复搜索。

### 3. 深度受限评估与地平线效应

国际象棋平均分支因子 $b \approx 35$，平均对局长度 $m \approx 80$，完整博弈树规模约 $10^{120}$（香农数），即便在理想排序下也无法从开局一直搜到终局。

实际系统采用**深度受限 Minimax（Depth-Limited Minimax）**：到达预设最大深度 `max_depth` 时停止展开，改用**启发式评估函数 `EVAL(s)`** 估算非终局盘面的优劣。评估函数常写成特征的加权线性组合：

$$
\text{EVAL}(s) = w_1 f_1(s) + w_2 f_2(s) + \dots + w_k f_k(s)
$$

例如国际象棋中的子力差（后 9，车 5，象与马 3，兵 1），中心控制，王的安全度与子力活动性。一个可用的评估函数通常要满足三点：终局打分与真实胜负一致，计算开销足够低，且与盘面真实胜率正相关。

> [!WARNING]
> **地平线效应（Horizon Effect）**：固定深度截断会引入一个典型偏差。假设搜索深度上限为 6 步，而某一方在第 7 步必丢皇后，算法可能会在第 5，6 步用弃兵将军等手段强行拖延回合，把丢后推迟到第 8 步，使其落在 `max_depth` 视野之外，导致 `EVAL` 误判局面安全。常见改进是加入**静态搜索（Quiescence Search）**：到达深度上限后，若盘面仍处于吃子或将军等剧烈交换中，继续沿着战术分支算到局面平稳再调用 `EVAL`。

### 4. 代码实现（Minimax + Alpha-Beta）

下面三份代码包含两部分验证：一是复现前文 3 层 8 叶子树的手算结果（Minimax 返回 `5` 并访问 `8` 个叶子，Alpha-Beta 返回 `5`，访问 `5` 个叶子并剪枝 `2` 次），二是在井字棋残局 `["X", "O", "X", ".", "O", ".", ".", ".", "."]` 上求最优落子，三语言一致输出：**推荐落子 `7`，理论得分 `0`（双方最优应对下和棋），展开节点 `100`**。

:::tabs
```python
from __future__ import annotations
from dataclasses import dataclass, field
import math
from typing import Dict, List, Optional, Tuple


# =========================
# 第一部分：3 层博弈树剪枝验证
# =========================
@dataclass
class TreeNode:
    """博弈树节点：内部节点包含子节点列表，叶节点保存终局分值"""
    name: str
    value: Optional[int] = None
    children: List["TreeNode"] = field(default_factory=list)


def minimax_tree(node: TreeNode, is_max: bool, counter: Dict[str, int]) -> int:
    """标准 Minimax 递归求值，并统计访问的叶节点数"""
    if node.value is not None:
        counter["leaves"] += 1
        return node.value

    if is_max:
        return max(minimax_tree(child, False, counter) for child in node.children)
    return min(minimax_tree(child, True, counter) for child in node.children)


def alphabeta_tree(
    node: TreeNode,
    alpha: float,
    beta: float,
    is_max: bool,
    counter: Dict[str, int],
) -> int:
    """带 Alpha-Beta 剪枝的极小极大求值"""
    if node.value is not None:
        counter["leaves"] += 1
        return node.value

    if is_max:
        best = -math.inf
        for child in node.children:
            best = max(best, alphabeta_tree(child, alpha, beta, False, counter))
            alpha = max(alpha, best)
            # Beta 剪枝：上层 MIN 已经有更小的保底上界 beta
            if alpha >= beta:
                counter["cutoffs"] += 1
                break
        return int(best)
    else:
        best = math.inf
        for child in node.children:
            best = min(best, alphabeta_tree(child, alpha, beta, True, counter))
            beta = min(beta, best)
            # Alpha 剪枝：上层 MAX 已经有更高的保底下界 alpha
            if beta <= alpha:
                counter["cutoffs"] += 1
                break
        return int(best)


# =========================
# 第二部分：井字棋 Alpha-Beta 求解器
# =========================
WIN_LINES = (
    (0, 1, 2), (3, 4, 5), (6, 7, 8),  # 三行
    (0, 3, 6), (1, 4, 7), (2, 5, 8),  # 三列
    (0, 4, 8), (2, 4, 6),             # 两条对角线
)


def evaluate_winner(board: List[str]) -> Optional[int]:
    """判定终局效用：X 胜返回 +1，O 胜返回 -1，平局返回 0，未结束返回 None"""
    for a, b, c in WIN_LINES:
        if board[a] != "." and board[a] == board[b] == board[c]:
            return 1 if board[a] == "X" else -1
    if "." not in board:
        return 0
    return None


def alphabeta_ttt(
    board: List[str],
    is_max: bool,
    alpha: int,
    beta: int,
    stats: Dict[str, int],
) -> int:
    """井字棋 Alpha-Beta 搜索核心"""
    stats["nodes"] += 1
    score = evaluate_winner(board)
    if score is not None:
        return score

    if is_max:
        best = -2
        for idx in range(9):
            if board[idx] == ".":
                board[idx] = "X"
                val = alphabeta_ttt(board, False, alpha, beta, stats)
                board[idx] = "."
                best = max(best, val)
                alpha = max(alpha, best)
                if alpha >= beta:
                    break
        return best
    else:
        best = 2
        for idx in range(9):
            if board[idx] == ".":
                board[idx] = "O"
                val = alphabeta_ttt(board, True, alpha, beta, stats)
                board[idx] = "."
                best = min(best, val)
                beta = min(beta, best)
                if beta <= alpha:
                    break
        return best


def best_move_ttt(board: List[str], is_max: bool) -> Tuple[int, int, int]:
    """返回当前局面的 (最优落子下标, 期望得分, 搜索节点数)"""
    stats = {"nodes": 0}
    best_idx = -1
    best_score = -2 if is_max else 2
    alpha, beta = -2, 2

    for idx in range(9):
        if board[idx] == ".":
            board[idx] = "X" if is_max else "O"
            val = alphabeta_ttt(board, not is_max, alpha, beta, stats)
            board[idx] = "."
            if is_max and val > best_score:
                best_score, best_idx = val, idx
                alpha = max(alpha, best_score)
            elif not is_max and val < best_score:
                best_score, best_idx = val, idx
                beta = min(beta, best_score)

    return best_idx, best_score, stats["nodes"]


if __name__ == "__main__":
    # 构造手工推演的 3 层博弈树
    root = TreeNode("A", children=[
        TreeNode("B", children=[
            TreeNode("D", children=[TreeNode("L1", 3), TreeNode("L2", 5)]),
            TreeNode("E", children=[TreeNode("L3", 6), TreeNode("L4", 9)]),
        ]),
        TreeNode("C", children=[
            TreeNode("F", children=[TreeNode("L5", 1), TreeNode("L6", 2)]),
            TreeNode("G", children=[TreeNode("L7", 0), TreeNode("L8", -1)]),
        ]),
    ])

    c_mm = {"leaves": 0}
    c_ab = {"leaves": 0, "cutoffs": 0}
    print("Minimax 结果:", minimax_tree(root, True, c_mm), "访问叶子:", c_mm["leaves"])
    print("Alpha-Beta 结果:", alphabeta_tree(root, -math.inf, math.inf, True, c_ab),
          "访问叶子:", c_ab["leaves"], "剪枝次数:", c_ab["cutoffs"])

    # 井字棋残局演示（轮到 X 落子）
    sample_board = ["X", "O", "X", ".", "O", ".", ".", ".", "."]
    move, score, visited = best_move_ttt(sample_board, True)
    print(f"井字棋推荐落子位置: {move}, 理论结果: {score}, 展开节点: {visited}")
```

```java
import java.util.Arrays;
import java.util.List;

public class AdversarialSearchDemo {

    // 博弈树节点定义
    static class TreeNode {
        final String name;
        final Integer value; // 非空表示叶节点分值
        final List<TreeNode> children;

        TreeNode(String name, int value) {
            this.name = name;
            this.value = value;
            this.children = List.of();
        }

        TreeNode(String name, TreeNode... children) {
            this.name = name;
            this.value = null;
            this.children = Arrays.asList(children);
        }
    }

    // 统计计数器
    static class Stats {
        int leaves = 0;
        int cutoffs = 0;
        int nodes = 0;
    }

    // 标准 Minimax 递归
    static int minimaxTree(TreeNode node, boolean isMax, Stats stats) {
        if (node.value != null) {
            stats.leaves++;
            return node.value;
        }
        if (isMax) {
            int best = Integer.MIN_VALUE;
            for (TreeNode child : node.children) {
                best = Math.max(best, minimaxTree(child, false, stats));
            }
            return best;
        } else {
            int best = Integer.MAX_VALUE;
            for (TreeNode child : node.children) {
                best = Math.min(best, minimaxTree(child, true, stats));
            }
            return best;
        }
    }

    // Alpha-Beta 剪枝递归
    static int alphaBetaTree(TreeNode node, int alpha, int beta, boolean isMax, Stats stats) {
        if (node.value != null) {
            stats.leaves++;
            return node.value;
        }
        if (isMax) {
            int best = Integer.MIN_VALUE;
            for (TreeNode child : node.children) {
                best = Math.max(best, alphaBetaTree(child, alpha, beta, false, stats));
                alpha = Math.max(alpha, best);
                // Beta 剪枝：无需继续展开剩余分支
                if (alpha >= beta) {
                    stats.cutoffs++;
                    break;
                }
            }
            return best;
        } else {
            int best = Integer.MAX_VALUE;
            for (TreeNode child : node.children) {
                best = Math.min(best, alphaBetaTree(child, alpha, beta, true, stats));
                beta = Math.min(beta, best);
                // Alpha 剪枝：无需继续展开剩余分支
                if (beta <= alpha) {
                    stats.cutoffs++;
                    break;
                }
            }
            return best;
        }
    }

    // 井字棋胜利连线下标
    static final int[][] WIN_LINES = {
        {0, 1, 2}, {3, 4, 5}, {6, 7, 8},
        {0, 3, 6}, {1, 4, 7}, {2, 5, 8},
        {0, 4, 8}, {2, 4, 6}
    };

    // 返回 null 表示未终局，+1 表示 X 胜，-1 表示 O 胜，0 表示平局
    static Integer evaluateWinner(char[] board) {
        for (int[] line : WIN_LINES) {
            char a = board[line[0]];
            if (a != '.' && a == board[line[1]] && a == board[line[2]]) {
                return a == 'X' ? 1 : -1;
            }
        }
        for (char c : board) {
            if (c == '.') return null;
        }
        return 0;
    }

    // 井字棋 Alpha-Beta 搜索
    static int alphaBetaTtt(char[] board, boolean isMax, int alpha, int beta, Stats stats) {
        stats.nodes++;
        Integer terminal = evaluateWinner(board);
        if (terminal != null) {
            return terminal;
        }
        if (isMax) {
            int best = -2;
            for (int i = 0; i < 9; i++) {
                if (board[i] == '.') {
                    board[i] = 'X';
                    best = Math.max(best, alphaBetaTtt(board, false, alpha, beta, stats));
                    board[i] = '.';
                    alpha = Math.max(alpha, best);
                    if (alpha >= beta) break;
                }
            }
            return best;
        } else {
            int best = 2;
            for (int i = 0; i < 9; i++) {
                if (board[i] == '.') {
                    board[i] = 'O';
                    best = Math.min(best, alphaBetaTtt(board, true, alpha, beta, stats));
                    board[i] = '.';
                    beta = Math.min(beta, best);
                    if (beta <= alpha) break;
                }
            }
            return best;
        }
    }

    public static void main(String[] args) {
        // 构造 3 层验证树
        TreeNode root = new TreeNode("A",
            new TreeNode("B",
                new TreeNode("D", new TreeNode("L1", 3), new TreeNode("L2", 5)),
                new TreeNode("E", new TreeNode("L3", 6), new TreeNode("L4", 9))
            ),
            new TreeNode("C",
                new TreeNode("F", new TreeNode("L5", 1), new TreeNode("L6", 2)),
                new TreeNode("G", new TreeNode("L7", 0), new TreeNode("L8", -1))
            )
        );

        Stats mm = new Stats();
        Stats ab = new Stats();
        int mmVal = minimaxTree(root, true, mm);
        int abVal = alphaBetaTree(root, Integer.MIN_VALUE, Integer.MAX_VALUE, true, ab);
        System.out.printf("Minimax=%d (叶子 %d), Alpha-Beta=%d (叶子 %d, 剪枝 %d)%n",
            mmVal, mm.leaves, abVal, ab.leaves, ab.cutoffs);

        // 井字棋残局求最优着法
        char[] board = {'X', 'O', 'X', '.', 'O', '.', '.', '.', '.'};
        Stats tttStats = new Stats();
        int bestMove = -1;
        int bestScore = -2;
        int alpha = -2;
        for (int i = 0; i < 9; i++) {
            if (board[i] == '.') {
                board[i] = 'X';
                int val = alphaBetaTtt(board, false, alpha, 2, tttStats);
                board[i] = '.';
                if (val > bestScore) {
                    bestScore = val;
                    bestMove = i;
                    alpha = Math.max(alpha, bestScore);
                }
            }
        }
        System.out.printf("井字棋推荐落子: %d, 理论结果: %d, 展开节点: %d%n",
            bestMove, bestScore, tttStats.nodes);
    }
}
```

```cpp
#include <algorithm>
#include <array>
#include <iostream>
#include <limits>
#include <optional>
#include <string>
#include <vector>

// 博弈树节点结构
struct TreeNode {
    std::string name;
    std::optional<int> value; // 有值表示为终局叶节点
    std::vector<TreeNode> children;
};

struct SearchStats {
    int leaves = 0;
    int cutoffs = 0;
    int nodes = 0;
};

// 标准 Minimax 递归求值
int minimaxTree(const TreeNode& node, bool isMax, SearchStats& stats) {
    if (node.value.has_value()) {
        ++stats.leaves;
        return *node.value;
    }
    if (isMax) {
        int best = std::numeric_limits<int>::min();
        for (const auto& child : node.children) {
            best = std::max(best, minimaxTree(child, false, stats));
        }
        return best;
    } else {
        int best = std::numeric_limits<int>::max();
        for (const auto& child : node.children) {
            best = std::min(best, minimaxTree(child, true, stats));
        }
        return best;
    }
}

// Alpha-Beta 剪枝递归求值
int alphaBetaTree(const TreeNode& node, int alpha, int beta, bool isMax, SearchStats& stats) {
    if (node.value.has_value()) {
        ++stats.leaves;
        return *node.value;
    }
    if (isMax) {
        int best = std::numeric_limits<int>::min();
        for (const auto& child : node.children) {
            best = std::max(best, alphaBetaTree(child, alpha, beta, false, stats));
            alpha = std::max(alpha, best);
            // Beta 剪枝：当前值已突破上层 MIN 的保底上界
            if (alpha >= beta) {
                ++stats.cutoffs;
                break;
            }
        }
        return best;
    } else {
        int best = std::numeric_limits<int>::max();
        for (const auto& child : node.children) {
            best = std::min(best, alphaBetaTree(child, alpha, beta, true, stats));
            beta = std::min(beta, best);
            // Alpha 剪枝：当前值已跌破上层 MAX 的保底下界
            if (beta <= alpha) {
                ++stats.cutoffs;
                break;
            }
        }
        return best;
    }
}

// 井字棋终局判定：X 胜返回 +1，O 胜返回 -1，平局返回 0，未结束返回 nullopt
std::optional<int> evaluateWinner(const std::array<char, 9>& board) {
    static constexpr int kWinLines[8][3] = {
        {0, 1, 2}, {3, 4, 5}, {6, 7, 8},
        {0, 3, 6}, {1, 4, 7}, {2, 5, 8},
        {0, 4, 8}, {2, 4, 6}
    };
    for (const auto& line : kWinLines) {
        char a = board[line[0]];
        if (a != '.' && a == board[line[1]] && a == board[line[2]]) {
            return (a == 'X') ? 1 : -1;
        }
    }
    for (char cell : board) {
        if (cell == '.') return std::nullopt;
    }
    return 0;
}

// 井字棋 Alpha-Beta 搜索
int alphaBetaTtt(std::array<char, 9>& board, bool isMax, int alpha, int beta, SearchStats& stats) {
    ++stats.nodes;
    if (auto res = evaluateWinner(board); res.has_value()) {
        return *res;
    }
    if (isMax) {
        int best = -2;
        for (int i = 0; i < 9; ++i) {
            if (board[i] == '.') {
                board[i] = 'X';
                best = std::max(best, alphaBetaTtt(board, false, alpha, beta, stats));
                board[i] = '.';
                alpha = std::max(alpha, best);
                if (alpha >= beta) break;
            }
        }
        return best;
    } else {
        int best = 2;
        for (int i = 0; i < 9; ++i) {
            if (board[i] == '.') {
                board[i] = 'O';
                best = std::min(best, alphaBetaTtt(board, true, alpha, beta, stats));
                board[i] = '.';
                beta = std::min(beta, best);
                if (beta <= alpha) break;
            }
        }
        return best;
    }
}

int main() {
    // 构造 3 层博弈树验证案例
    TreeNode root{"A", std::nullopt, {
        {"B", std::nullopt, {
            {"D", std::nullopt, {{"L1", 3, {}}, {"L2", 5, {}}}},
            {"E", std::nullopt, {{"L3", 6, {}}, {"L4", 9, {}}}}
        }},
        {"C", std::nullopt, {
            {"F", std::nullopt, {{"L5", 1, {}}, {"L6", 2, {}}}},
            {"G", std::nullopt, {{"L7", 0, {}}, {"L8", -1, {}}}}
        }}
    }};

    SearchStats mmStats;
    SearchStats abStats;
    int mmVal = minimaxTree(root, true, mmStats);
    int abVal = alphaBetaTree(root, std::numeric_limits<int>::min(),
                              std::numeric_limits<int>::max(), true, abStats);
    std::cout << "Minimax=" << mmVal << " (叶子 " << mmStats.leaves << "), "
              << "Alpha-Beta=" << abVal << " (叶子 " << abStats.leaves
              << ", 剪枝 " << abStats.cutoffs << ")\n";

    // 井字棋残局求最优落子
    std::array<char, 9> board = {'X', 'O', 'X', '.', 'O', '.', '.', '.', '.'};
    SearchStats tttStats;
    int bestMove = -1;
    int bestScore = -2;
    int alpha = -2;
    for (int i = 0; i < 9; ++i) {
        if (board[i] == '.') {
            board[i] = 'X';
            int val = alphaBetaTtt(board, false, alpha, 2, tttStats);
            board[i] = '.';
            if (val > bestScore) {
                bestScore = val;
                bestMove = i;
                alpha = std::max(alpha, bestScore);
            }
        }
    }
    std::cout << "井字棋推荐落子: " << bestMove
              << ", 理论结果: " << bestScore
              << ", 展开节点: " << tttStats.nodes << "\n";
    return 0;
}
```
:::

---

## 三，蒙特卡洛树搜索（MCTS）：应对高分支与难评估局面

深度受限 Minimax 加 Alpha-Beta 剪枝在国际象棋上非常成功，1997 年深蓝击败卡斯帕罗夫靠的正是这一路线。但把同一套方法搬到 19×19 的**围棋（Go）**上，程序棋力曾长期停留在业余低段，原因主要出在两处：

| 对比维度 | 井字棋（3×3） | 国际象棋（8×8） | 围棋（19×19） |
| :--- | :---: | :---: | :--- |
| 平均分支因子 $b$ | $\approx 4$ | $\approx 35$ | $\approx 250$ |
| 平均对局深度 $m$ | $\le 9$ | $\approx 80$ | $\approx 150$ |
| 博弈树复杂度 | $2.55 \times 10^5$ | $\approx 10^{120}$ | $\approx 10^{360}$ |
| 静态评估函数难度 | 无需（可直接搜到底） | 较容易（子力与棋型清晰） | **极难**（全局死活牵连，差一气结果全反） |

一是**分支因子过高**。即便着法排序达到理想下界 $\sqrt{b}$，围棋每层仍有 $\sqrt{250} \approx 16$ 个分支，往后算 10 步就接近 $16^{10} \approx 10^{12}$ 个局面，而一盘棋通常超过 150 步。

二是**很难手工构造可靠的静态评估函数 $\text{EVAL}(s)$**。国际象棋里棋子分值明确，子力差就能给出不错的粗略估计，而围棋每颗子本身没有差别，厚薄，外势，劫材与死活高度依赖全局结构，局部差一口气就可能整块棋被提。

既然静态打分难以写准，另一种思路是绕开人工特征，改用**快速随机模拟**，用大量终局采样统计出的胜率来估计局面好坏。

### 1. 从随机采样估算 $\pi$ 到平坦蒙特卡洛

先看一个熟悉的统计采样例子。在边长为 $1$ 的正方形内画一个半径为 $1$ 的四分之一圆，均匀随机投点 $N$ 次，统计落在圆内（$x^2 + y^2 \le 1$）的点数 $K$。由于面积比为 $\pi / 4$，由大数定律可得：

$$
\hat{\pi} = 4 \cdot \frac{K}{N} \xrightarrow{N \to \infty} \pi
$$

估计误差按 $O(1 / \sqrt{N})$ 收敛。蒙特卡洛方法的核心思路就在于此：当直接解析求值不可行时，通过大量独立随机采样，用样本均值逼近真实期望。

<figure class="figure">
<svg viewBox="0 0 640 242" width="100%" fill="currentColor" role="img" aria-label="蒙特卡洛估算圆周率与迁移到博弈随机模拟的直觉图。左侧单位正方形与四分之一圆内均匀散布采样点，落在圆内点与总点数之比逼近四分之派。右侧展示这一采样思想迁移到博弈：用 K 次随机对局到终局的平均胜率代替静态评估函数。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:640px;height:auto;margin:0 auto">
<defs>
<marker id="mc-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--accent)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="320" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">从随机撒豆子算 π，到用随机模拟代替静态打分</text>
<rect x="44" y="46" width="164" height="164" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.5"/>
<path d="M 44 210 L 44 46 A 164 164 0 0 1 208 210 Z" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<g fill="var(--accent)">
<circle cx="62" cy="192" r="3.2"/><circle cx="78" cy="176" r="3.2"/><circle cx="96" cy="196" r="3.2"/><circle cx="118" cy="182" r="3.2"/>
<circle cx="142" cy="194" r="3.2"/><circle cx="172" cy="196" r="3.2"/><circle cx="66" cy="148" r="3.2"/><circle cx="92" cy="154" r="3.2"/>
<circle cx="122" cy="146" r="3.2"/><circle cx="152" cy="162" r="3.2"/><circle cx="184" cy="172" r="3.2"/><circle cx="58" cy="112" r="3.2"/>
<circle cx="88" cy="118" r="3.2"/><circle cx="118" cy="112" r="3.2"/><circle cx="144" cy="128" r="3.2"/><circle cx="64" cy="76" r="3.2"/>
<circle cx="94" cy="84" r="3.2"/><circle cx="120" cy="88" r="3.2"/><circle cx="76" cy="60" r="3.2"/>
</g>
<g fill="var(--warning)">
<circle cx="158" cy="68" r="3.2"/><circle cx="182" cy="82" r="3.2"/><circle cx="192" cy="60" r="3.2"/><circle cx="188" cy="102" r="3.2"/><circle cx="198" cy="134" r="3.2"/>
</g>
<text x="44" y="226" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">0</text>
<text x="208" y="226" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">1</text>
<text x="34" y="52" text-anchor="end" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">1</text>
<text x="126" y="228" text-anchor="middle" font-size="11" fill="var(--fg-muted)">圆内 K 颗 / 总数 N 颗</text>
<line x1="224" y1="128" x2="266" y2="128" stroke="var(--accent)" stroke-width="2" marker-end="url(#mc-arr)"/>
<rect x="276" y="46" width="326" height="72" rx="12" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
<text x="294" y="70" font-size="12.5" font-weight="700" fill="var(--fg)">1. 统计采样逼近未知期望</text>
<text x="294" y="92" font-size="11.5" font-family="var(--font-mono)" fill="var(--accent-strong)">π̂ = 4 · (K / N)，误差按 O(1 / √N) 收敛</text>
<text x="294" y="109" font-size="11" fill="var(--fg-muted)">不需要解析公式，只要能判定“点落在圆内还是圆外”</text>
<rect x="276" y="136" width="326" height="74" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/>
<text x="294" y="160" font-size="12.5" font-weight="700" fill="var(--accent-strong)">2. 迁移到博弈：平坦蒙特卡洛 Rollout</text>
<text x="294" y="182" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg)">Q̂(a) = (1 / K) Σ r_t （快速随机走到终局）</text>
<text x="294" y="199" font-size="11" fill="var(--fg-muted)">无需手写 EVAL(s)，仅靠游戏规则本身就能估出胜率</text>
</g>
</svg>
<figcaption>蒙特卡洛方法用随机采样均值代替解析求值，使无需手工编写静态评估函数的盘面估值成为可能。</figcaption>
</figure>

把这一思路直接用于博弈，就得到**平坦蒙特卡洛搜索（Flat Monte Carlo）**：对根局面下的每个合法动作 $a_1, a_2, \dots, a_k$，分别让双方随机落子直至终局（称为一次 **Rollout** 或 **Playout**），重复 $K$ 次并计算平均收益 $\hat{Q}(a) = \frac{1}{K}\sum_{t=1}^K r_t$。即使后续着法是随机的，整体占优的落子在足够多次模拟后通常仍会表现出更高的平均胜率。

平坦模拟的问题在于预算分配过于平均：大量明显劣势的动作分走了同样多的模拟次数，而真正胶着的关键变化却没能往深处展开。

如果一边做随机模拟，一边根据已有统计结果动态生长一棵**非对称搜索树**，把更多模拟预算投向胜率较高的分支，同时保留对低频分支的适度试探，就得到了 **蒙特卡洛树搜索（Monte Carlo Tree Search，简称 MCTS）**。

### 2. MCTS 四阶段循环与双人视角翻转

2006 年 Rémi Coulom 正式提出 MCTS 框架，同年 Levente Kocsis 与 Csaba Szepesvári 将多臂老虎机中的 UCB1 引入树搜索提出 **UCT（Upper Confidence Bounds for Trees，树上置信上界）**，Cameron Browne 等人（2012）随后在综述中将其归纳为标准的**四阶段循环**。

树中每个节点 $v$ 记录两个统计量：访问次数 $N(v)$ 与累计收益 $Q(v)$。单轮迭代依次执行以下四步：

1. **选择（Selection，树策略）**：从根节点 $v_0$ 出发，只要当前节点未终局且所有合法动作均已扩展为子节点，就按 **UCB1 公式**挑得分最高的子节点向下走，直到抵达仍含未尝试动作的节点或终局节点 $v_l$。
2. **扩展（Expansion）**：若 $v_l$ 未终局，从未尝试动作中取出一个 $a$，生成新子节点 $v_{\text{new}}$ 挂入树中。
3. **模拟（Simulation / Rollout，默认策略）**：从 $v_{\text{new}}$ 出发，不在树中新增节点，按轻量随机策略快速走完对局，得到终局收益 $\Delta \in [0, 1]$（胜 `1`，和 `0.5`，负 `0`）。
4. **反向传播（Backpropagation）**：沿父指针从 $v_{\text{new}}$ 回溯至根节点 $v_0$，依次更新路径上各节点的 $N(v) \leftarrow N(v) + 1$ 与 $Q(v) \leftarrow Q(v) + \Delta$。

<figure class="figure">
<svg viewBox="0 0 680 264" width="100%" fill="currentColor" role="img" aria-label="MCTS 四阶段循环全景图。从左到右依次为 01 选择，02 扩展，03 模拟，04 反向传播。反向传播沿父链向上回溯并在双人交替层翻转视角 delta 变为 1 减 delta。循环结束后选取根节点访问次数 N 最多的子节点。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<defs>
<marker id="mcts3-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--line-strong)"/></marker>
<marker id="mcts3-up" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 1 2 L 8 5 L 1 8 z" fill="var(--accent)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="340" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">MCTS 四阶段循环（重复直到时间或迭代预算耗尽）</text>
<rect x="14" y="42" width="146" height="164" rx="12" fill="var(--surface-2)" stroke="var(--accent)" stroke-width="1.5"/>
<text x="87" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-strong)">1. 选择 Selection</text>
<line x1="87" y1="88" x2="62" y2="122" stroke="var(--accent)" stroke-width="2.2"/>
<line x1="87" y1="88" x2="112" y2="122" stroke="var(--line-strong)" stroke-width="1.4"/>
<line x1="62" y1="122" x2="78" y2="156" stroke="var(--accent)" stroke-width="2.2"/>
<circle cx="87" cy="88" r="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<circle cx="62" cy="122" r="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<circle cx="112" cy="122" r="9" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.3"/>
<circle cx="78" cy="156" r="9" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="87" y="192" text-anchor="middle" font-size="10.5" fill="var(--fg-muted)">按 UCB1 向下选优</text>
<line x1="162" y1="124" x2="178" y2="124" stroke="var(--line-strong)" stroke-width="1.8" marker-end="url(#mcts3-arr)"/>
<rect x="182" y="42" width="146" height="164" rx="12" fill="var(--surface-2)" stroke="var(--success)" stroke-width="1.5"/>
<text x="255" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="var(--success)">2. 扩展 Expansion</text>
<line x1="255" y1="88" x2="230" y2="122" stroke="var(--line-strong)" stroke-width="1.5"/>
<line x1="255" y1="88" x2="280" y2="122" stroke="var(--line-strong)" stroke-width="1.4"/>
<line x1="230" y1="122" x2="246" y2="152" stroke="var(--line-strong)" stroke-width="1.5"/>
<line x1="246" y1="152" x2="268" y2="172" stroke="var(--success)" stroke-width="2.2" stroke-dasharray="3 2"/>
<circle cx="255" cy="88" r="8" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.3"/>
<circle cx="230" cy="122" r="8" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.3"/>
<circle cx="280" cy="122" r="8" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.3"/>
<circle cx="246" cy="152" r="8" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.3"/>
<circle cx="268" cy="172" r="9" fill="color-mix(in oklab, var(--success) 20%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="255" y="196" text-anchor="middle" font-size="10.5" fill="var(--fg-muted)">挂载新节点 v_new</text>
<line x1="330" y1="124" x2="346" y2="124" stroke="var(--line-strong)" stroke-width="1.8" marker-end="url(#mcts3-arr)"/>
<rect x="350" y="42" width="146" height="164" rx="12" fill="var(--surface-2)" stroke="var(--warning)" stroke-width="1.5"/>
<text x="423" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="var(--warning)">3. 模拟 Rollout</text>
<circle cx="423" cy="88" r="9" fill="color-mix(in oklab, var(--success) 20%, var(--surface))" stroke="var(--success)" stroke-width="1.6"/>
<path d="M 423 97 L 408 118 L 434 134 L 414 152 L 426 168" fill="none" stroke="var(--warning)" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>
<rect x="394" y="166" width="64" height="19" rx="5" fill="color-mix(in oklab, var(--warning) 18%, var(--surface))" stroke="var(--warning)" stroke-width="1.4"/>
<text x="426" y="179" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--warning)">Δ∈[0,1]</text>
<text x="423" y="198" text-anchor="middle" font-size="10.5" fill="var(--fg-muted)">快速随机走到终局</text>
<line x1="498" y1="124" x2="514" y2="124" stroke="var(--line-strong)" stroke-width="1.8" marker-end="url(#mcts3-arr)"/>
<rect x="518" y="42" width="148" height="164" rx="12" fill="var(--surface-2)" stroke="var(--accent-strong)" stroke-width="1.5"/>
<text x="592" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent-strong)">4. 反向传播 Backprop</text>
<line x1="576" y1="160" x2="564" y2="132" stroke="var(--accent)" stroke-width="2" marker-end="url(#mcts3-up)"/>
<line x1="564" y1="114" x2="584" y2="96" stroke="var(--accent)" stroke-width="2" marker-end="url(#mcts3-up)"/>
<circle cx="592" cy="88" r="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<circle cx="560" cy="122" r="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<circle cx="578" cy="166" r="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="630" y="92" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="var(--fg-muted)">+Δ</text>
<text x="616" y="126" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="var(--danger)">+(1-Δ)</text>
<text x="626" y="168" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="var(--fg-muted)">+Δ</text>
<text x="592" y="196" text-anchor="middle" font-size="10.5" fill="var(--fg-muted)">逐层更新 Q,N 并翻视角</text>
<path d="M 592 208 L 592 232 L 87 232 L 87 212" fill="none" stroke="var(--line-strong)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#mcts3-arr)"/>
<rect x="170" y="220" width="340" height="24" rx="12" fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>
<text x="340" y="236" text-anchor="middle" font-size="11" fill="var(--fg-muted)">预算耗尽即停（Anytime），选根节点访问数 N 最大者</text>
</g>
</svg>
<figcaption>MCTS 四阶段循环：只需游戏规则就能随时停止并给出稳健决策，双人零和博弈中反向传播必须逐层翻转视角。</figcaption>
</figure>

> [!WARNING]
> **实现双人 MCTS 时的常见易错点：视角翻转**。在双人轮流行动的零和博弈中，节点 $v$ 保存的胜率 $Q(v)/N(v)$ 应当对应**“刚落子进入节点 $v$ 的那一方”**，因为父节点在 Selection 阶段要站在父节点行动方的视角挑选对自己最有利的子节点。因此反向传播沿父链逐层上移时，每跨一层就要切换一次收益视角：若收益取 $[0, 1]$，则令 $\Delta \leftarrow 1 - \Delta$（或者像下文代码那样在节点上记录落子方 `mover`，按 `outcome == cur.mover` 累加）。

当时间或迭代次数达到上限时，MCTS 可以随时停止（**随时可停特性，Anytime Property**），并在根节点的子节点中选**访问次数 $N$ 最大**的动作（Robust Child），而非直接选经验胜率最高的动作。原因在于样本量过小的节点波动很大：仅访问 1 次恰巧获胜的分支胜率为 100%，但远不如访问 800 次，胜率 62% 的分支可靠。

### 3. UCB1 公式：平衡利用与探索

MCTS 能使高潜力分支不断加深，同时兼顾其余候选动作，关键在于选择阶段使用的 **UCB1（Upper Confidence Bound 1）** 公式（Auer 等，2002，Kocsis 与 Szepesvári，2006）：

$$
\text{UCB1}(v_i) = \underbrace{\frac{Q(v_i)}{N(v_i)}}_{\text{利用项 (Exploitation)}} + \underbrace{C \sqrt{\frac{\ln N(v_{\text{parent}})}{N(v_i)}}}_{\text{探索项 (Exploration)}}
$$

公式由两项相加组成：

1. **利用项 $Q(v_i) / N(v_i)$**：子节点当前的平均收益。历史表现越好的分支该项越高，引导搜索优先深入高胜率区域。
2. **探索项 $C \sqrt{\ln N(v_{\text{parent}}) / N(v_i)}$**：衡量当前均值估计的**置信上界宽度**。
   - 若某子节点尚未访问（$N(v_i) = 0$），记 $\text{UCB1} = +\infty$，确保每个合法动作至少被尝试一次。
   - 若某分支长期未被选中，分母 $N(v_i)$ 不变，而分子中的 $\ln N(v_{\text{parent}})$ 随父节点总访问数缓慢增大，探索项随之上升，使其在后续轮次中重新被抽中。
   - 若某分支被反复访问，分母线性增长而分子仅按对数增长，探索项逐渐衰减，总分收敛回真实胜率。
3. **探索常数 $C$**：当收益落在 $[0, 1]$ 时，由 Hoeffding 不等式给出的理论取值为 **$C = \sqrt{2} \approx 1.414$**。增大 $C$ 会偏向横向探索，减小 $C$ 则偏向纵向深挖。

Kocsis 与 Szepesvári（2006）证明了 UCT 具有**渐近一致性**：当根节点总迭代次数 $N(v_0) \to \infty$ 时，选中理论最优动作的概率收敛于 $1$。

### 4. 5 轮 MCTS 手算示例

下面用一棵小树手工推演 **5 轮**完整迭代，观察 UCB1 数值如何随访问次数变化。设根节点 `R` 有三个候选动作 `A`，`B`，`C`，统一采用根节点视角（$r \in \{0, 1\}$），取 $C = \sqrt{2} \approx 1.4142$，同分时优先取靠左分支：

| 迭代轮次 | 1. Selection（选择与 UCB1） | 2. Expansion | 3. Simulation | 4. Backpropagation 后状态 |
| :---: | :--- | :--- | :---: | :--- |
| **第 1 轮** | 停在 `R`（未扩展 `A, B, C`） | 扩展 `A` | $r = 1$ | `A(1,1)`，`R(1,1)` |
| **第 2 轮** | 停在 `R`（未扩展 `B, C`） | 扩展 `B` | $r = 0$ | `B(0,1)`，`R(1,2)` |
| **第 3 轮** | 停在 `R`（未扩展 `C`） | 扩展 `C` | $r = 1$ | `C(1,1)`，`R(2,3)` |
| **第 4 轮** | `R` 已全展开（$N_R = 3$），`A` 与 `C` 并列 `2.482`，选 `A` | 在 `A` 下扩 `A1` | $r = 0$ | `A1(0,1)`，`A(1,2)`，`R(2,4)` |
| **第 5 轮** | `R` 已全展开（$N_R = 4$），`C` 以 `2.665` 领先，选 `C` | 在 `C` 下扩 `C1` | $r = 1$ | `C1(1,1)`，`C(2,2)`，`R(3,5)` |

拆开看第 4 轮，第 5 轮以及第 6 轮前夕的精确数值：

#### 第 4 轮前（$N_R = 3$）

此时 $\ln 3 \approx 1.0986$：

| 子节点 | $(Q, N)$ | 利用项 $Q/N$ | 探索项 $\sqrt{2}\sqrt{\ln 3 / N}$ | UCB1 总分 | 结果 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `A` | $(1, 1)$ | `1.000` | `1.482` | **2.482** | **选中**（同分取左） |
| `B` | $(0, 1)$ | `0.000` | `1.482` | `1.482` | 未选 |
| `C` | $(1, 1)$ | `1.000` | `1.482` | **2.482** | 未选 |

#### 第 5 轮前（$N_R = 4$）

此时 $\ln 4 \approx 1.3863$：

| 子节点 | $(Q, N)$ | 利用项 $Q/N$ | 探索项 $\sqrt{2}\sqrt{\ln 4 / N}$ | UCB1 总分 | 结果 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `A` | $(1, 2)$ | `0.500` | `1.177` | `1.677` | 未选 |
| `B` | $(0, 1)$ | `0.000` | `1.665` | `1.665` | 未选 |
| `C` | $(1, 1)$ | `1.000` | `1.665` | **2.665** | **选中** |

#### 第 6 轮前夕（$N_R = 5$）

第 5 轮结束后 $\ln 5 \approx 1.6094$：

| 子节点 | $(Q, N)$ | 利用项 $Q/N$ | 探索项 $\sqrt{2}\sqrt{\ln 5 / N}$ | UCB1 总分 | 变化说明 |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `A` | $(1, 2)$ | `0.500` | `1.269` | `1.769` | 胜率降至 50%，探索项衰减 |
| `B` | $(0, 1)$ | `0.000` | `1.794` | `1.794` | **探索项把 0 胜的 `B` 推到 `A` 前面** |
| `C` | $(2, 2)$ | `1.000` | `1.269` | **2.269** | 保持 100% 胜率继续领跑 |

把第 5 轮结束时的搜索树形态和三个子节点的 UCB1 组成画成对照图：

<figure class="figure">
<svg viewBox="0 0 680 314" width="100%" fill="currentColor" role="img" aria-label="5 轮 MCTS 搜索树非对称生长与第 6 轮前夕 UCB1 堆叠条图解。左侧根节点 R 的统计为 Q 等于 3，N 等于 5，子节点 A 和 C 各自向下长出一层而 B 仍停在第一层。右侧水平堆叠条展示第 6 轮前夕 C 总分 2.269 领跑，而 0 胜的 B 靠 1.794 的探索项反超总分 1.769 的 A。" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:680px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="340" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--accent-strong)">5 轮迭代后的非对称树，以及第 6 轮前夕的 UCB1 拆解</text>
<text x="164" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">搜索树状态（N_R = 5）</text>
<g stroke="var(--line-strong)" stroke-width="1.8" stroke-linecap="round">
<line x1="164" y1="92" x2="72" y2="152"/>
<line x1="164" y1="92" x2="164" y2="152"/>
<line x1="164" y1="92" x2="256" y2="152" stroke="var(--success)" stroke-width="2.2"/>
<line x1="72" y1="194" x2="72" y2="236"/>
<line x1="256" y1="194" x2="256" y2="236" stroke="var(--success)" stroke-width="2.2"/>
</g>
<g font-family="var(--font-mono)" text-anchor="middle">
<rect x="112" y="60" width="104" height="36" rx="9" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="164" y="83" font-size="12" font-weight="700" fill="var(--accent-strong)">R (3 / 5)</text>
<rect x="34" y="152" width="76" height="40" rx="9" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.4"/>
<text x="72" y="169" font-size="12" font-weight="700" fill="var(--fg)">A</text>
<text x="72" y="185" font-size="10.5" fill="var(--fg-muted)">1 / 2</text>
<rect x="126" y="152" width="76" height="40" rx="9" fill="color-mix(in oklab, var(--warning) 14%, var(--surface))" stroke="var(--warning)" stroke-width="1.6"/>
<text x="164" y="169" font-size="12" font-weight="700" fill="var(--warning)">B</text>
<text x="164" y="185" font-size="10.5" fill="var(--warning)">0 / 1</text>
<rect x="218" y="152" width="76" height="40" rx="9" fill="color-mix(in oklab, var(--success) 16%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="256" y="169" font-size="12" font-weight="700" fill="var(--success)">C</text>
<text x="256" y="185" font-size="10.5" fill="var(--success)">2 / 2</text>
<rect x="36" y="236" width="72" height="34" rx="8" fill="var(--surface-2)" stroke="var(--line-strong)" stroke-width="1.2"/>
<text x="72" y="257" font-size="11" fill="var(--fg-muted)">A1 (0/1)</text>
<rect x="220" y="236" width="72" height="34" rx="8" fill="color-mix(in oklab, var(--success) 12%, var(--surface))" stroke="var(--success)" stroke-width="1.4"/>
<text x="256" y="257" font-size="11" fill="var(--success)">C1 (1/1)</text>
</g>
<line x1="316" y1="54" x2="316" y2="286" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/>
<text x="498" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="var(--fg-muted)">第 6 轮前夕 UCB1 堆叠拆解（ln 5 = 1.6094）</text>
<text x="342" y="96" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">C</text>
<rect x="364" y="78" width="100" height="26" rx="5" fill="var(--accent)"/>
<text x="414" y="95" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">1.000</text>
<rect x="466" y="78" width="127" height="26" rx="5" fill="color-mix(in oklab, var(--warning) 85%, var(--surface))"/>
<text x="529" y="95" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">1.269</text>
<text x="602" y="96" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">2.269</text>
<text x="342" y="156" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--warning)">B</text>
<rect x="364" y="138" width="179" height="26" rx="5" fill="color-mix(in oklab, var(--warning) 85%, var(--surface))"/>
<text x="453" y="155" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">探索项 1.794</text>
<text x="552" y="156" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--warning)">1.794 ↑反超 A</text>
<text x="342" y="216" font-size="12.5" font-weight="700" font-family="var(--font-mono)" fill="var(--fg)">A</text>
<rect x="364" y="198" width="50" height="26" rx="5" fill="var(--accent)"/>
<text x="389" y="215" text-anchor="middle" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">0.50</text>
<rect x="416" y="198" width="127" height="26" rx="5" fill="color-mix(in oklab, var(--warning) 85%, var(--surface))"/>
<text x="479" y="215" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">1.269</text>
<text x="552" y="216" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--fg-muted)">1.769</text>
<rect x="364" y="256" width="12" height="12" rx="3" fill="var(--accent)"/>
<text x="382" y="266" font-size="11" fill="var(--fg-muted)">利用项 Q / N</text>
<rect x="480" y="256" width="12" height="12" rx="3" fill="color-mix(in oklab, var(--warning) 85%, var(--surface))"/>
<text x="498" y="266" font-size="11" fill="var(--fg-muted)">探索项 √2 · √(ln N_R / N)</text>
<text x="340" y="300" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">C 凭 100% 胜率领跑，0 胜的 B 因长期未复查靠探索加分反超 A，防止坏运气错杀好分支</text>
</g>
</svg>
<figcaption>5 轮 MCTS 的非对称建树与 UCB1 堆叠条：利用项把算力送给高胜率分支，探索项替冷门分支保留翻身机会。</figcaption>
</figure>

### 5. 从 MCTS 到 AlphaZero

2006 至 2015 年间，基于随机 Rollout 的 MCTS 将电脑围棋提升到了业余高段水平，但纯随机落子在精细死活与复杂对杀上的估值方差依然偏大。

2016 年的 AlphaGo 与 2017 年的 **AlphaGo Zero**（Silver 等，[Nature 2017](https://doi.org/10.1038/nature24270)）保留了 MCTS 的树搜索骨架，用策略与价值双头深度神经网络替换了其中的先验权重与随机模拟：

1. **策略头引导选择（UCB1 改为 PUCT）**：神经网络接收盘面状态 $s$，直接输出各合法动作的先验概率分布 $P(s, a)$，选择阶段改用 **PUCT（带策略先验的多项式置信上界）** 公式：

$$
a_t = \arg\max_a \left( Q(s, a) + c_{\text{puct}} \cdot P(s, a) \cdot \frac{\sqrt{\sum_b N(s, b)}}{1 + N(s, a)} \right)
$$

先验概率较高的候选动作在搜索初期就能分到更高的探索权重，大幅减少在低质量分支上的无效展开。

2. **价值头替代随机 Rollout**：网络的价值头直接输出盘面胜率估计 $v_\theta(s) \in [-1, 1]$。到了 AlphaGo Zero 与 AlphaZero，随机走子到底的 Rollout 阶段被完全省去，扩展出新叶节点后直接做一次前向推理，将 $v_\theta(s)$ 反向传播回根节点。

3. **自我对弈与策略迭代**：MCTS 在训练循环中充当策略改进算子。以当前网络引导 MCTS 搜索数百次后，根节点各动作的访问频次分布 $\pi$ 比原始网络输出 $P$ 更准确，随后以 $\pi$ 和对局终局胜负作为监督信号更新网络参数，再用更新后的网络驱动下一轮自我对弈。AlphaZero 正是依靠这套“搜索改策略，策略再喂搜索”的迭代循环，在不依赖人类棋谱的前提下完成了围棋，国际象棋与日本将棋的通用训练（详见 [DeepMind AlphaGo 案例回顾](https://deepmind.google/research/case-studies/alphago-the-story-so-far)）。

### 6. 代码实现（双人零和 MCTS）

下面三份代码按选择，扩展，模拟，反向传播四阶段编写，并在节点上记录落子方 `mover` 以处理双人零和博弈的视角切换。在井字棋残局 `X=[0, 2], O=[1, 4]`（轮到 `X` 行动，需落子 `7` 阻挡 `O` 连成 `1-4-7`）上迭代 1200 轮，Python，Java 与 C++17 版本均会选出访问次数最多的位置 `7`。

:::tabs
```python
from __future__ import annotations
import math
import random
from typing import List, Optional, Tuple

WIN_LINES = (
    (0, 1, 2), (3, 4, 5), (6, 7, 8),
    (0, 3, 6), (1, 4, 7), (2, 5, 8),
    (0, 4, 8), (2, 4, 6),
)


class TicTacToeState:
    """井字棋状态：player = 1 表示 X 行动，player = -1 表示 O 行动"""
    def __init__(self, board: Optional[List[int]] = None, player: int = 1):
        self.board = list(board) if board is not None else [0] * 9
        self.player = player  # 下一步轮到谁走

    def legal_actions(self) -> List[int]:
        if self.winner() is not None:
            return []
        return [i for i, v in enumerate(self.board) if v == 0]

    def step(self, action: int) -> "TicTacToeState":
        nxt = list(self.board)
        nxt[action] = self.player
        return TicTacToeState(nxt, -self.player)

    def winner(self) -> Optional[int]:
        """返回 +1(X胜), -1(O胜), 0(平局), None(未结束)"""
        for a, b, c in WIN_LINES:
            if self.board[a] != 0 and self.board[a] == self.board[b] == self.board[c]:
                return self.board[a]
        if 0 not in self.board:
            return 0
        return None

    def is_terminal(self) -> bool:
        return self.winner() is not None


class MCTSNode:
    """MCTS 树节点：Q/N 始终表示“刚落子进入本节点那一方”的胜率"""
    def __init__(
        self,
        state: TicTacToeState,
        parent: Optional["MCTSNode"] = None,
        action: Optional[int] = None,
    ):
        self.state = state
        self.parent = parent
        self.action = action
        # 记录是谁执行了 action 才进入本节点（与当前 state.player 相反）
        self.mover = -state.player
        self.children: List["MCTSNode"] = []
        self.untried_actions: List[int] = state.legal_actions()
        self.visits: int = 0
        self.wins: float = 0.0

    def is_fully_expanded(self) -> bool:
        return len(self.untried_actions) == 0

    def best_child_ucb1(self, c: float = math.sqrt(2.0)) -> "MCTSNode":
        """根据 UCB1 公式选择最优子节点"""
        log_parent = math.log(self.visits)
        return max(
            self.children,
            key=lambda ch: (ch.wins / ch.visits) + c * math.sqrt(log_parent / ch.visits),
        )


def mcts_search(
    root_state: TicTacToeState,
    iterations: int = 1000,
    c: float = math.sqrt(2.0),
    seed: int = 42,
) -> Tuple[int, List[Tuple[int, float, int]]]:
    """执行指定轮数的 MCTS，返回 (最优动作, 各候选动作统计)"""
    rng = random.Random(seed)
    root = MCTSNode(root_state)

    for _ in range(iterations):
        node = root

        # 1. Selection（选择）：沿完全展开的节点按 UCB1 向下走
        while not node.state.is_terminal() and node.is_fully_expanded():
            node = node.best_child_ucb1(c)

        # 2. Expansion（扩展）：若未终局，扩展一个未尝试的合法动作
        if not node.state.is_terminal() and node.untried_actions:
            idx = rng.randrange(len(node.untried_actions))
            action = node.untried_actions.pop(idx)
            child = MCTSNode(node.state.step(action), parent=node, action=action)
            node.children.append(child)
            node = child

        # 3. Simulation（模拟 / Rollout）：快速随机走到终局
        sim_state = node.state
        while not sim_state.is_terminal():
            actions = sim_state.legal_actions()
            sim_state = sim_state.step(rng.choice(actions))
        outcome = sim_state.winner()  # +1, -1 或 0

        # 4. Backpropagation（反向传播）：按每个节点的 mover 视角累加收益
        cur: Optional[MCTSNode] = node
        while cur is not None:
            cur.visits += 1
            if outcome == 0:
                cur.wins += 0.5
            elif outcome == cur.mover:
                cur.wins += 1.0
            cur = cur.parent

    # 预算耗尽后选择访问次数 N 最多的稳健子节点（Robust Child）
    best = max(root.children, key=lambda ch: ch.visits)
    summary = sorted(
        [(ch.action, ch.wins / ch.visits, ch.visits) for ch in root.children],
        key=lambda x: x[2],
        reverse=True,
    )
    return int(best.action), summary


if __name__ == "__main__":
    # 残局演示：X 在 0, 2，O 在 1, 4，轮到 X 落子（必须堵 7 否则 O 连成 1-4-7）
    board = [1, -1, 1, 0, -1, 0, 0, 0, 0]
    state = TicTacToeState(board, player=1)
    best_action, stats = mcts_search(state, iterations=1200)
    print(f"MCTS 推荐动作: {best_action}")
    for act, rate, n in stats:
        print(f"  落子 {act}: 胜率 {rate:.3f}, 访问次数 N={n}")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

public class MCTSDemo {

    static final int[][] WIN_LINES = {
        {0, 1, 2}, {3, 4, 5}, {6, 7, 8},
        {0, 3, 6}, {1, 4, 7}, {2, 5, 8},
        {0, 4, 8}, {2, 4, 6}
    };

    // 井字棋状态类
    static class State {
        final int[] board;
        final int player; // +1 为 X，-1 为 O

        State(int[] board, int player) {
            this.board = Arrays.copyOf(board, 9);
            this.player = player;
        }

        Integer winner() {
            for (int[] line : WIN_LINES) {
                int a = board[line[0]];
                if (a != 0 && a == board[line[1]] && a == board[line[2]]) {
                    return a;
                }
            }
            for (int cell : board) {
                if (cell == 0) return null;
            }
            return 0;
        }

        boolean isTerminal() {
            return winner() != null;
        }

        List<Integer> legalActions() {
            List<Integer> actions = new ArrayList<>();
            if (isTerminal()) return actions;
            for (int i = 0; i < 9; i++) {
                if (board[i] == 0) actions.add(i);
            }
            return actions;
        }

        State step(int action) {
            int[] next = Arrays.copyOf(board, 9);
            next[action] = player;
            return new State(next, -player);
        }
    }

    // MCTS 搜索树节点
    static class Node {
        final State state;
        final Node parent;
        final int action;
        final int mover; // 落子进入本节点的玩家
        final List<Node> children = new ArrayList<>();
        final List<Integer> untriedActions;
        int visits = 0;
        double wins = 0.0;

        Node(State state, Node parent, int action) {
            this.state = state;
            this.parent = parent;
            this.action = action;
            this.mover = -state.player;
            this.untriedActions = state.legalActions();
        }

        boolean isFullyExpanded() {
            return untriedActions.isEmpty();
        }

        Node bestChildUCB1(double c) {
            double logParent = Math.log(this.visits);
            Node best = null;
            double bestScore = Double.NEGATIVE_INFINITY;
            for (Node ch : children) {
                double exploit = ch.wins / ch.visits;
                double explore = c * Math.sqrt(logParent / ch.visits);
                double score = exploit + explore;
                if (score > bestScore) {
                    bestScore = score;
                    best = ch;
                }
            }
            return best;
        }
    }

    // 执行 MCTS 主循环
    static Node search(State rootState, int iterations, double c, long seed) {
        Random rng = new Random(seed);
        Node root = new Node(rootState, null, -1);

        for (int iter = 0; iter < iterations; iter++) {
            Node node = root;

            // 1. Selection（选择）
            while (!node.state.isTerminal() && node.isFullyExpanded()) {
                node = node.bestChildUCB1(c);
            }

            // 2. Expansion（扩展）
            if (!node.state.isTerminal() && !node.untriedActions.isEmpty()) {
                int pick = rng.nextInt(node.untriedActions.size());
                int action = node.untriedActions.remove(pick);
                Node child = new Node(node.state.step(action), node, action);
                node.children.add(child);
                node = child;
            }

            // 3. Simulation（随机模拟到终局）
            State sim = node.state;
            while (!sim.isTerminal()) {
                List<Integer> acts = sim.legalActions();
                sim = sim.step(acts.get(rng.nextInt(acts.size())));
            }
            int outcome = sim.winner();

            // 4. Backpropagation（按各层 mover 视角反向传播）
            Node cur = node;
            while (cur != null) {
                cur.visits++;
                if (outcome == 0) {
                    cur.wins += 0.5;
                } else if (outcome == cur.mover) {
                    cur.wins += 1.0;
                }
                cur = cur.parent;
            }
        }
        return root;
    }

    public static void main(String[] args) {
        int[] board = {1, -1, 1, 0, -1, 0, 0, 0, 0};
        Node root = search(new State(board, 1), 1200, Math.sqrt(2.0), 42L);

        root.children.sort(Comparator.comparingInt((Node ch) -> ch.visits).reversed());
        System.out.println("MCTS 推荐动作: " + root.children.get(0).action);
        for (Node ch : root.children) {
            System.out.printf("  落子 %d: 胜率 %.3f, 访问次数 N=%d%n",
                ch.action, ch.wins / ch.visits, ch.visits);
        }
    }
}
```

```cpp
#include <algorithm>
#include <array>
#include <cmath>
#include <iostream>
#include <limits>
#include <memory>
#include <optional>
#include <random>
#include <vector>

// 井字棋状态
struct TicTacToeState {
    std::array<int, 9> board{};
    int player = 1; // +1 表示 X，-1 表示 O

    std::optional<int> winner() const {
        static constexpr int kLines[8][3] = {
            {0, 1, 2}, {3, 4, 5}, {6, 7, 8},
            {0, 3, 6}, {1, 4, 7}, {2, 5, 8},
            {0, 4, 8}, {2, 4, 6}
        };
        for (const auto& line : kLines) {
            int a = board[line[0]];
            if (a != 0 && a == board[line[1]] && a == board[line[2]]) {
                return a;
            }
        }
        for (int cell : board) {
            if (cell == 0) return std::nullopt;
        }
        return 0;
    }

    bool isTerminal() const { return winner().has_value(); }

    std::vector<int> legalActions() const {
        std::vector<int> actions;
        if (isTerminal()) return actions;
        for (int i = 0; i < 9; ++i) {
            if (board[i] == 0) actions.push_back(i);
        }
        return actions;
    }

    TicTacToeState step(int action) const {
        TicTacToeState next = *this;
        next.board[action] = player;
        next.player = -player;
        return next;
    }
};

// MCTS 树节点
struct MCTSNode {
    TicTacToeState state;
    MCTSNode* parent = nullptr;
    int action = -1;
    int mover = 0; // 刚刚执行 action 进入本节点的玩家
    std::vector<std::unique_ptr<MCTSNode>> children;
    std::vector<int> untriedActions;
    int visits = 0;
    double wins = 0.0;

    MCTSNode(const TicTacToeState& s, MCTSNode* p, int act)
        : state(s), parent(p), action(act), mover(-s.player),
          untriedActions(s.legalActions()) {}

    bool isFullyExpanded() const { return untriedActions.empty(); }

    MCTSNode* bestChildUCB1(double c) const {
        double logParent = std::log(static_cast<double>(visits));
        MCTSNode* best = nullptr;
        double bestScore = -std::numeric_limits<double>::infinity();
        for (const auto& ch : children) {
            double exploit = ch->wins / static_cast<double>(ch->visits);
            double explore = c * std::sqrt(logParent / static_cast<double>(ch->visits));
            double score = exploit + explore;
            if (score > bestScore) {
                bestScore = score;
                best = ch.get();
            }
        }
        return best;
    }
};

std::unique_ptr<MCTSNode> mctsSearch(const TicTacToeState& rootState, int iterations,
                                     double c = std::sqrt(2.0), unsigned seed = 42) {
    std::mt19937 rng(seed);
    auto root = std::make_unique<MCTSNode>(rootState, nullptr, -1);

    for (int iter = 0; iter < iterations; ++iter) {
        MCTSNode* node = root.get();

        // 1. Selection（选择）
        while (!node->state.isTerminal() && node->isFullyExpanded()) {
            node = node->bestChildUCB1(c);
        }

        // 2. Expansion（扩展）
        if (!node->state.isTerminal() && !node->untriedActions.empty()) {
            std::uniform_int_distribution<std::size_t> dist(0, node->untriedActions.size() - 1);
            std::size_t idx = dist(rng);
            int act = node->untriedActions[idx];
            node->untriedActions.erase(node->untriedActions.begin() + static_cast<std::ptrdiff_t>(idx));
            auto child = std::make_unique<MCTSNode>(node->state.step(act), node, act);
            MCTSNode* childPtr = child.get();
            node->children.push_back(std::move(child));
            node = childPtr;
        }

        // 3. Simulation（随机模拟到终局）
        TicTacToeState sim = node->state;
        while (!sim.isTerminal()) {
            auto acts = sim.legalActions();
            std::uniform_int_distribution<std::size_t> dist(0, acts.size() - 1);
            sim = sim.step(acts[dist(rng)]);
        }
        int outcome = sim.winner().value();

        // 4. Backpropagation（反向传播并按节点 mover 视角累计收益）
        for (MCTSNode* cur = node; cur != nullptr; cur = cur->parent) {
            ++cur->visits;
            if (outcome == 0) {
                cur->wins += 0.5;
            } else if (outcome == cur->mover) {
                cur->wins += 1.0;
            }
        }
    }
    return root;
}

int main() {
    TicTacToeState init{{1, -1, 1, 0, -1, 0, 0, 0, 0}, 1};
    auto root = mctsSearch(init, 1200);

    std::vector<MCTSNode*> list;
    for (const auto& ch : root->children) list.push_back(ch.get());
    std::sort(list.begin(), list.end(),
              [](const MCTSNode* a, const MCTSNode* b) { return a->visits > b->visits; });

    std::cout << "MCTS 推荐动作: " << list.front()->action << "\n";
    for (const MCTSNode* ch : list) {
        std::cout << "  落子 " << ch->action
                  << ": 胜率 " << (ch->wins / ch->visits)
                  << ", 访问次数 N=" << ch->visits << "\n";
    }
    return 0;
}
```
:::

---

## 四，小结与下一篇预告

把本文讨论的三类博弈搜索方法放在一起对照：

| 算法 | 搜索方式 | 是否需要静态评估 `EVAL(s)` | 随时可停 | 适用场景 |
| :--- | :--- | :---: | :---: | :--- |
| **Minimax** | 穷举整棵博弈树 | 搜到底时不需要 | 否 | 状态空间很小的确定性博弈（如井字棋） |
| **Alpha-Beta 剪枝** | 深度优先 + 上下界裁枝 | 深度受限时需要 | 配迭代加深时支持 | 分支中等，评估函数较易构造的博弈（如国际象棋） |
| **MCTS（UCB1）** | 非对称建树 + 随机模拟 | 不需要（仅依赖规则） | **支持** | 分支极大，静态估值难写的博弈或在线规划（如围棋，动态调度） |

前两篇分别在迷宫和棋盘上讨论了单智能体搜索与对抗搜索。[下一篇](/posts/b5-optimal-task-assignment-bnb/)回到一道具体的组合优化工程题：**4 人 3 任务最佳分配问题**，看看朴素回溯的 41 个状态节点如何通过上界剪枝与列最小下界一步步压到 4 次出队，为什么运筹学里的“最佳优先分支限界”本质上就是状态空间树上的 A\*，以及在 C++ 中用一维 `std::vector` 封装二维矩阵的内存布局考量。

---

## 参考资料

1. Stuart Russell, Peter Norvig (2020). *Artificial Intelligence: A Modern Approach* (4th ed.), Chapter 5 (*Adversarial Search and Games*). [官方配套站点](https://aima.cs.berkeley.edu/)
2. Harvard CS50AI (2024). *Lecture 0: Search & Project 0b: Tic-Tac-Toe*. [官方讲义](https://cs50.harvard.edu/ai/2024/notes/0/) | [井字棋项目说明](https://cs50.harvard.edu/ai/2024/projects/0/tictactoe/)
3. Donald E. Knuth, Ronald W. Moore (1975). *An Analysis of Alpha-Beta Pruning*. Artificial Intelligence, 6(4), 293-326 (DOI: `10.1016/0004-3702(75)90019-3`). [Alpha-Beta 剪枝百科与文献索引](https://en.wikipedia.org/wiki/Alpha%E2%80%93beta_pruning)
4. Cameron B. Browne et al. (2012). *A Survey of Monte Carlo Tree Search Methods*. IEEE Transactions on Computational Intelligence and AI in Games, 4(1), 1-43 (DOI: `10.1109/TCIAIG.2012.2186810`). [MCTS 百科与文献索引](https://en.wikipedia.org/wiki/Monte_Carlo_tree_search)
5. Levente Kocsis, Csaba Szepesvári (2006). *Bandit Based Monte-Carlo Planning*. ECML 2006, LNCS 4212, 282-293 (DOI: `10.1007/11871842_29`).
6. Peter Auer, Nicolò Cesa-Bianchi, Paul Fischer (2002). *Finite-time Analysis of the Multiarmed Bandit Problem*. Machine Learning, 47(2-3), 235-256 (DOI: `10.1023/A:1013689704352`).
7. David Silver et al. (2017). *Mastering the game of Go without human knowledge*. Nature, 550, 354-359. [Nature 论文主页](https://doi.org/10.1038/nature24270) | [DeepMind AlphaGo 案例回顾](https://deepmind.google/research/case-studies/alphago-the-story-so-far)
