---
title: '群智能算法（其一）：从双桥实验到蚁群算法（ACO）'
description: '从 Grassé 的痕记通信与 1989 年阿根廷蚁双桥实验出发，逐步推导基础蚁群系统（AS）的状态转移概率与信息素挥发闭环，手算 4 城市完全图第一轮演化，进而拆解现代主流改进 ACS 与 MMAS 如何在 TSPLIB berlin52 上突破早熟停滞并命中 7542 全局最优解。'
pubDate: 2026-12-04
category: technology
tags: ['群智能', '蚁群算法', '元启发式优化', '图', 'Python']
series: '群智能算法'
seriesOrder: 2
draft: true
subcategory: 'before-learning-ai'
---

:::photo right 40%

![行军蚁在地面沿无形的信息素干线高密度列队行进（图源 Wikimedia Commons）](./images/swarm-aco-from-double-bridge-to-mmas/wiki-safari-ants-trail.jpg)

单只工蚁几乎双目失明，脑神经元仅约 25 万个，但整个蚁巢却能凭借化学气味在复杂地面自发收束出近似最短的搬运干线（摄影：Geoff Gallice，Wikimedia Commons，CC BY 2.0）。

:::

在前面的“经典AI搜索算法”系列里，无论是网格迷宫上的 [A\* 搜索](/posts/ai-search-formulation-to-astar/)，还是 4 人 3 任务矩阵上的[最佳优先分支限界](/posts/b5-optimal-task-assignment-bnb/)，底层目标都是**精确求解（Exact Optimization）**：依靠可采纳下界剪除劣质分支，在数学上严格担保返回全局最优解。

然而一旦组合规模跨过某个临界点，精确搜索就会撞上指数级组合爆炸的高墙。以最经典的对称**旅行商问题（Traveling Salesman Problem，简称 TSP）**为例：给定 $n$ 座城市及两两之间的距离，要求访问每座城市恰好一次并回到起点，使总路程最短。扣除起点平移与顺逆时针等价性后，可行哈密顿回路总数等于 $(n - 1)! / 2$。当 $n = 15$ 时，回路数约为 $4.36 \times 10^{10}$。而当城市数仅仅涨到后面实战要跑的柏林 52 城（`berlin52`），可行回路数便飙升至：

$$
\frac{51!}{2} \approx 7.75 \times 10^{65}
$$

这个数字和可观测宇宙的原子总数处在相近量级。面对无法在多项式时间内精确穷尽的 NP-hard 组合空间，工程界的诉求从“执意给出 100% 精确最优证明”转向了**元启发式优化（Metaheuristics）**：放弃全局完备性担保，换取在几百毫秒到几秒的有限算力预算内，稳定逼近甚至直接命中全局最优解。

自然界早在数千万年前就给出了这样一套去中心化的分布式寻优方案。单只蚂蚁视力极弱，既没有俯瞰全图的二维坐标系，也没有发号施令的中央调度器，但成百上千只盲眼工蚁释放与感知化学气味，却能在巢穴与食物源之间绕开障碍，精准锁定最短搬运路线。1991 至 1992 年，意大利学者 Marco Dorigo 在博士论文中将这一生物现象提炼为**蚁群算法（Ant Colony Optimization，简称 ACO）**，开创了离散组合空间群智能计算的先河。

这篇文章顺着历史脉络与数学直觉把整条演化链条推透：从昆虫学家的双桥实验讲起，看真实蚂蚁为什么既能找到近道又会被旧习惯锁死，再一步步推导出基础**蚁群系统（Ant System，简称 AS）**的概率转移与信息素更新方程，在 4 城市完全图上逐笔手算第一轮演化，最后直面基础模型在大规模问题上的“早熟停滞”顽疾，拆解现代工业界真正好用的两大主流变体 **ACS** 与 **MMAS**，并在标准基准 `berlin52` 上用纯 Python 与 NumPy 向量化代码实测验证。

---

## 一，从白蚁筑巢到双桥实验：蚁群算法的三次关键跨越

蚁群算法并不是凭空拍脑袋凑出来的启发式公式，它的每一项数学设计，几乎都能在二十世纪下半叶的昆虫行为学实验里找到直接对应的物理原型。

### 1. 1959 年 Grassé 与痕记通信（Stigmergy）

很长一段时间里，生物学家困惑于社会性昆虫的协同之谜：白蚁能够建造出内部遍布拱廊，通风道与育幼室的数米高土丘，单只白蚁的神经系统却连整座土丘蓝图的万分之一都装不下。

1959 年，法国昆虫学家 Pierre-Paul Grassé 在研究白蚁筑巢行为时提出了群智能领域最核心的底层概念：**痕记通信（Stigmergy，又称间接通信）**。这个词由希腊语词根 *stigma*（印记，刺激）与 *ergon*（工作，行动）拼合而成，刻画了一种**以环境本身作为共享内存**的异步协作机制：

1. 个体 A 并不直接向个体 B 发送点对点消息，而是在执行动作时改变局部环境状态（例如白蚁衔起沾有分泌物的泥球粘在凸起处，或蚂蚁在走过的地面涂抹挥发性碳氢化合物**信息素 Pheromone**）。
2. 个体 B 路过同一片区域时，感官接收到环境里留存的物理或化学印记，印记强度直接改变个体 B 采取特定动作的概率。
3. 个体 B 的动作进一步强化或改写该处的环境印记，从而在群体层面形成自催化正反馈闭环。

在计算机科学的视角下，痕记通信相当于解耦了所有工作线程：每只蚂蚁都是极度轻量的无状态或弱状态探索算子，而整张图上的信息素矩阵则充当了持久化的全局分布式黑板。

### 2. 1989 年 Deneubourg 与 Goss 的阿根廷蚁双桥实验

白蚁筑巢解释了“如何协作”，但真正揭示痕记通信“如何实现最短路径优化”的，是比利时布鲁塞尔自由大学 Jean-Louis Deneubourg，Serge Goss 与合作者在 1989 至 1990 年间发表的经典**阿根廷蚁（*Iridomyrmex humilis*，现归类为 *Linepithema humile*）双桥实验**。

实验装置非常精巧：研究者在蚁巢（Nest）与食物源（Food）之间架设由上下两条分支通道组成的“双桥”，迫使觅食工蚁在分岔口二选一。Marco Dorigo 后来在 [Scholarpedia 的蚁群优化词条](http://www.scholarpedia.org/article/Ant_colony_optimization)中专门收录了当年两套核心装置的原始几何结构图：

:::photo row

![Goss 等人 1989 年等长双桥实验装置原图：巢穴与食物之间架设夹角 60 度且跨度 15 厘米的对称等长菱形通道](./images/swarm-aco-from-double-bridge-to-mmas/scholarpedia-equal-bridge.png)

![Deneubourg 与 Goss 不等长双桥实验装置原图：上方分支平直短促，下方分支向下大幅绕远，两桥长度比设为 2 比 1](./images/swarm-aco-from-double-bridge-to-mmas/scholarpedia-diff-bridge.png)

![Wikimedia Commons 双桥觅食三阶段演化示意图：从初期双向试探到往返时间差拉开浓度，最终整支蚁群收束到右侧近道](./images/swarm-aco-from-double-bridge-to-mmas/wiki-aco-branches.png)

双桥实验的三组经典图解：左一为等长对称双桥（$r = 1$），中间为长短分支比 $r = 2$ 的非对称双桥（前两图引自 Marco Dorigo 撰写的 Scholarpedia 词条，CC BY-NC-SA 3.0），右一为不等长通道从初期试探到锁定近道的三阶段浓度演化（图源 Wikimedia Commons，CC BY-SA 3.0）。

:::

围绕这两套装置，昆虫学家观测到了三个直接决定后来人工蚁群算法生死的实验结论：

#### 实验一：等长双桥（$L_1 = L_2$）与自发对称破缺

当上下两座桥长度完全相等时，起初巢穴涌出的蚂蚁面对空无一物的分岔口，以各 $50\%$ 的等概率随机迈入上桥或下桥。但由于有限样本下的随机统计涨落，总有一侧（假设是上桥）在某几秒内偶然多走了几只蚂蚁。这几只蚂蚁多涂抹的一丁点信息素，让紧随其后的同伴偏向选择上桥，上桥流量随之进一步增大。短短十几分钟后，原本势均力敌的对称局面彻底瓦解，**超过 $80\%$ 的蚂蚁自发汇聚到同一座桥上**。如果把桥刷洗干净重做几十次实验，上桥胜出与下桥胜出的次数大约各占一半。物理学与非线性动力学把这种现象称为**对称破缺（Symmetry Breaking）**。

#### 实验二：不等长双桥（$L_{\text{long}} = 2 L_{\text{short}}$）与最短路涌现

接着研究者把下桥拉长到上桥的 $2$ 倍。开局第一批离开巢穴的蚂蚁依然不知道哪条路更短，在分岔口照旧一半走上桥，一半走下桥。为什么没有尺子的蚁群最终几乎每次都能把流量锁死在短桥上？关键在于**行进速率相同前提下的往返相位差**：

<figure class="figure">
<svg viewBox="0 0 810 232" width="100%" fill="currentColor" role="img" aria-label="不等长双桥实验三阶段演化图解：第一阶段 t 等于 Δt 时短桥先锋已抵食物源 F 而长桥蚂蚁刚走一半，第二阶段 t 等于 2Δt 时短桥完成往返积累 2 份气味使巢口浓度率先拉开 2 比 1，第三阶段稳态下逾九成蚁流锁定短桥而长桥挥发荒废" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:810px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="130" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--fg)">① t = Δt · 盲目分流</text>
<text x="405" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--accent-strong)">② t = 2Δt · 往返错位</text>
<text x="680" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--success)">③ 稳态 · 自催化锁定</text>
<line x1="270" y1="16" x2="270" y2="218" stroke="var(--line)" stroke-width="1"/>
<line x1="540" y1="16" x2="540" y2="218" stroke="var(--line)" stroke-width="1"/>
<path d="M 66 113 Q 130 66 194 113" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 3" stroke-linecap="round"/>
<path d="M 63 133 L 92 174 L 168 174 L 197 133" fill="none" stroke="var(--fg-muted)" stroke-width="1.8" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="52" cy="122" r="16" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/><text x="52" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">N</text>
<circle cx="208" cy="122" r="16" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/><text x="208" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">F</text>
<circle cx="188" cy="108" r="4.5" fill="var(--accent)"/>
<circle cx="130" cy="174" r="4.5" fill="var(--fg-muted)"/>
<text x="130" y="74" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--accent-strong)">短桥 d（已抵 F）</text>
<text x="130" y="194" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">长桥 2d（刚走一半）</text>
<text x="130" y="218" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">开局各 50% 等概率试探</text>
<path d="M 341 113 Q 405 66 469 113" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>
<path d="M 338 133 L 367 174 L 443 174 L 472 133" fill="none" stroke="var(--fg-muted)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="327" cy="122" r="16" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/><text x="327" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">N</text>
<circle cx="483" cy="122" r="16" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/><text x="483" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">F</text>
<circle cx="350" cy="106" r="4.5" fill="var(--accent)"/>
<circle cx="468" cy="139" r="4.5" fill="var(--fg-muted)"/>
<text x="405" y="74" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-mono)" fill="var(--accent-strong)">去 + 回 = 2 份气味</text>
<text x="405" y="194" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">刚到 F（N 口仅 1 份）</text>
<text x="405" y="218" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--accent-strong)">岔口浓度率先拉开 2 : 1</text>
<path d="M 616 113 Q 680 66 744 113" fill="none" stroke="var(--success)" stroke-width="5.6" stroke-linecap="round"/>
<path d="M 613 133 L 642 174 L 718 174 L 747 133" fill="none" stroke="var(--line-strong)" stroke-width="1.4" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="602" cy="122" r="16" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/><text x="602" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-strong)">N</text>
<circle cx="758" cy="122" r="16" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/><text x="758" y="126.5" text-anchor="middle" font-size="12" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">F</text>
<circle cx="634" cy="99" r="4" fill="var(--surface)" stroke="var(--success)" stroke-width="2"/>
<circle cx="664" cy="91" r="4" fill="var(--surface)" stroke="var(--success)" stroke-width="2"/>
<circle cx="696" cy="91" r="4" fill="var(--surface)" stroke="var(--success)" stroke-width="2"/>
<circle cx="726" cy="99" r="4" fill="var(--surface)" stroke="var(--success)" stroke-width="2"/>
<text x="680" y="74" text-anchor="middle" font-size="11" font-weight="600" font-family="var(--font-mono)" fill="var(--success)">&gt; 90% 蚁流走近道</text>
<text x="680" y="194" text-anchor="middle" font-size="11" fill="var(--fg-subtle)">旧气味挥发殆尽而荒废</text>
<text x="680" y="218" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--success)">全局最短路自发涌现</text>
</g>
</svg>
<figcaption>不等长双桥实验的物理本质：相同速率下的往返相位差直接转化为巢口信息素浓度增速比。</figcaption>
</figure>

如上图所示，设蚂蚁恒定爬行速度为 $v$，短桥长为 $d$，长桥长为 $2d$，单趟走完短桥耗时 $\Delta t = d / v$：

- 在 $t = \Delta t$ 时，走短桥的先锋蚂蚁已经抵达食物源 $F$ 掉头返程，而走长桥的蚂蚁才刚刚爬到半途。
- 在 $t = 2\Delta t$ 时，短桥蚂蚁已经完成“去程 + 返程”回到巢穴 $N$，整条短桥涂上了 **2 层**信息素，而长桥蚂蚁才刚刚摸到食物源 $F$，巢穴分岔口的长桥入口仍然只有去程留下的 **1 层**信息素。
- 此时新出巢的蚂蚁站在分岔口嗅探，短桥气味浓度已经是长桥的 $2$ 倍，更多新蚂蚁偏向涌入短桥，把浓度比迅速滚雪球般推向压倒性优势。

#### 实验三：“延迟架设短桥”暴露的致命盲区

如果故事只讲到这里，真实蚂蚁看起来简直无所不能。但 Goss 与 Deneubourg 紧接着做了一组堪称神来之笔的对照实验：**先只开放长桥运行 30 分钟，等蚁群在长桥上建立起浓郁稳固的信息素走廊后，再把短一倍的近道架上去**。

结果令人大跌眼镜：超过八成实验里，**真实蚁群没能切换到新架设的短桥，而是执拗地排着长队继续绕远路**！原因在于阿根廷蚁分泌的真实信息素在室温下自然挥发极慢（半衰期长达数十分钟），30 分钟攒下的庞大存量浓度形成了一道不可逾越的化学壁垒，偶有一两只走上新短桥的探索蚁留下的微弱气味，在分岔口完全被旧长桥淹没。

> [!IMPORTANT]
> **从昆虫学到计算机算法的第一条铁律**：真实蚂蚁靠正反馈找近道，但也正因为正反馈过强且自然挥发太慢，极易被先入为主的次优路径锁死。把蚁群迁移为通用优化算法时，**必须人为引入可控且显著的信息素挥发率 $\rho$（负反馈遗忘机制）**，主动削弱历史存量包袱，给后来发现的更优路径留出翻盘窗口。

### 3. 1991 至 1992 年 Dorigo 博士论文与早期三模型决战

受到双桥实验启发，米兰理工大学的 Marco Dorigo 与导师 Alberto Colorni，Vittorio Maniezzo 合作，在 1991 年技术报告与 1992 年博士论文中首次提出了求解 TSP 的人工**蚁群系统（Ant System，简称 AS）**（经典综述版于 1996 年发表在 *IEEE Transactions on Systems, Man, and Cybernetics*）。

在最初把双桥搬到多城市完全图时，Dorigo 团队其实并行测试了**三种不同的信息素释放模型**，核心分歧在于：**人工蚂蚁到底应该“每迈出一步就立刻洒信息素”，还是“走完一整圈回路后再回头按总成绩洒信息素”？**

| 早期模型名称 | 释放时机 | 第 $k$ 只蚂蚁在边 $(i, j)$ 的单次释放量 $\Delta \tau_{ij}^k$ | 实测表现与结局 |
| :--- | :--- | :---: | :--- |
| **Ant-Density（蚁密模型）** | 局部每步即时释放 | 恒定常数 $Q$ | 表现最差：连当前这步有多长都不看，长边短边一视同仁 |
| **Ant-Quantity（蚁量模型）** | 局部每步即时释放 | $Q / d_{ij}$（与单步边长成反比） | 表现平庸：极度短视，只奖励局部短边，容易诱使蚁群钻进最后不得不连超长回程边的贪心陷阱 |
| **Ant-Cycle（蚁周模型）** | **走完完整回路后全局回传** | **$Q / L_k$（与完整回路总长 $L_k$ 成反比）** | **大幅胜出**：把整条全局解的优劣评价编码进每条组成边，成为现代 ACO 唯一保留的标准范式 |

<figure class="figure">
<svg viewBox="0 0 760 228" width="100%" fill="currentColor" role="img" aria-label="Ant-Quantity 局部即时释放与 Ant-Cycle 全局回路回传对比图：左侧 Ant-Quantity 边走边按 Q 除以 d_ij 重奖局部短边，收尾被迫连长度为 20 的长边却已误涂浓短边。右侧 Ant-Cycle 走完闭合回路后统一按 Q 除以 L_k 回传给四条组成边，实现跨步全局信用分配" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:760px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="185" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--danger)">Ant-Quantity · 边走边按 Q / dᵢⱼ 释放（淘汰）</text>
<text x="575" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--success)">Ant-Cycle · 走完全程按 Q / Lₖ 释放（胜出）</text>
<line x1="380" y1="16" x2="380" y2="214" stroke="var(--line)" stroke-width="1"/>
<line x1="66" y1="112" x2="146" y2="82" stroke="var(--danger)" stroke-width="4.2" stroke-linecap="round"/>
<line x1="146" y1="82" x2="226" y2="112" stroke="var(--danger)" stroke-width="4.2" stroke-linecap="round"/>
<line x1="226" y1="112" x2="304" y2="146" stroke="var(--line-strong)" stroke-width="1.8" stroke-dasharray="5 3" stroke-linecap="round"/>
<path d="M 294 152 Q 180 184 76 120" fill="none" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round"/>
<g font-family="var(--font-mono)" font-size="11" font-weight="600" text-anchor="middle">
<circle cx="66" cy="112" r="12" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.7"/>
<circle cx="146" cy="82" r="12" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.7"/>
<circle cx="226" cy="112" r="12" fill="color-mix(in oklab, var(--danger) 12%, var(--surface))" stroke="var(--danger)" stroke-width="1.7"/>
<circle cx="304" cy="146" r="12" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.6"/>
<text x="98" y="78" fill="var(--danger)">d=1 重奖</text>
<text x="194" y="78" fill="var(--danger)">d=1 重奖</text>
<text x="274" y="120" fill="var(--fg-muted)">d=3</text>
<text x="185" y="186" fill="var(--fg-muted)">被迫连超长封口边 d = 20（总长 L = 25）</text>
</g>
<text x="185" y="212" text-anchor="middle" font-size="12" fill="var(--fg-muted)">踩雷前局部短边已被涂浓，误导后蚁重复掉坑</text>
<polygon points="475,84 675,84 675,152 475,152" fill="color-mix(in oklab, var(--success) 6%, transparent)" stroke="var(--success)" stroke-width="3.6" stroke-linejoin="round"/>
<g font-family="var(--font-mono)" font-size="11" font-weight="600" text-anchor="middle">
<circle cx="475" cy="84" r="12" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<circle cx="675" cy="84" r="12" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<circle cx="675" cy="152" r="12" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<circle cx="475" cy="152" r="12" fill="color-mix(in oklab, var(--success) 14%, var(--surface))" stroke="var(--success)" stroke-width="1.8"/>
<text x="575" y="72" fill="var(--fg-muted)">d = 4</text>
<text x="575" y="172" fill="var(--fg-muted)">d = 4</text>
<text x="448" y="122" fill="var(--fg-muted)">d=2</text>
<text x="702" y="122" fill="var(--fg-muted)">d=2</text>
<text x="575" y="122" font-size="11.5" font-weight="700" fill="var(--success)">闭合总长 Lₖ = 12 → Δτ = Q / 12</text>
</g>
<text x="575" y="212" text-anchor="middle" font-size="12" fill="var(--fg-muted)">整圈最短才整体获益，完成跨步全局信用分配</text>
</g>
</svg>
<figcaption>早期信息素模型决战：单步边长已由静态启发因子 ηᵢⱼ 表征，信息素必须按完整回路总长 Lₖ 延迟回传。</figcaption>
</figure>

为什么 `Ant-Quantity` 会惨败给 `Ant-Cycle`？因为在真实蚂蚁走双桥时，路径只有两条无分叉走廊，走得快天然等价于总路程短。但在多城市图结构里，“当前这一步最近”远不等于“整圈回路最短”（正如我们在搜索篇见过的贪心最佳优先搜索 GBFS 陷阱）。单步边长 $d_{ij}$ 原本就是静态已知的局部信息，完全不需要再用动态信息素重复表征一次。**信息素真正不可替代的价值，是把走完全程才能算出来的全局回路质量 $1 / L_k$，反向分摊回构成这条回路的每一条边上**。理解了这一点，下面整套数学公式就水到渠成了。

---

## 二，基础蚁群系统（Ant System）的数学建模与逐步推导

现在我们以 $n$ 城市对称旅行商问题（TSP）为载体，从零组装基础蚁群系统（AS）。

### 1. 构造图与人工蚂蚁的三项改造

将 $n$ 座城市记为顶点集合 $V = \{0, 1, \dots, n-1\}$，任意两座不同城市之间的无向边构成边集 $E$，边权 $d_{ij} = d_{ji} > 0$ 表示城市 $i$ 与 $j$ 的距离，由此得到完全赋权**构造图（Construction Graph）** $G = (V, E)$。图上每条边 $(i, j)$ 同时挂载两个量：

1. **启发式可见度（Heuristic Visibility）$\eta_{ij}$**：由问题先验距离直接决定的静态常数，固定取距离倒数 $\eta_{ij} = 1 / d_{ij}$。距离越近，$\eta_{ij}$ 越大，代表“眼前这一步看起来越诱人”。
2. **信息素浓度（Pheromone Trail）$\tau_{ij}(t)$**：随迭代轮次 $t$ 动态演化的正实数，开局统一初始化为小正数 $\tau_0$。$\tau_{ij}(t)$ 越高，代表“过去几轮有越多走出短回路的前辈蚂蚁经过这条边”。

为了让盲眼蚂蚁能够生成合法哈密顿回路，人工蚂蚁在模拟真实蚂蚁之外，增加了三项面向计算的工程改造：

- **自带私有记忆（禁忌表 $\text{tabu}_k$）**：真实蚂蚁没有记忆，在复杂图上会原地转圈。每只人工蚂蚁 $k$ 随身维护一个有序列表 $\text{tabu}_k$，记录本轮已访问过的城市序列，确保每步只从**未访问候选集** $\text{allowed}_k = V \setminus \text{tabu}_k$ 中挑选下一站。
- **兼具嗅觉与近视眼**：选路时不只看历史气味 $\tau_{ij}(t)$，还同时参考局部启发度 $\eta_{ij}$。
- **离散轮次同步**：全部 $m$ 只蚂蚁各自独立走完 $n$ 步闭合回路后，统一执行一次全局信息素挥发与叠加。

### 2. 第一步推导：状态转移概率方程与轮盘赌采样

假设在第 $t$ 轮迭代中，第 $k$ 只蚂蚁当前停在城市 $i$，尚未访问的城市集合为 $\text{allowed}_k$。它该如何评估候选城市 $j \in \text{allowed}_k$ 的吸引力？

我们手里有两个正向指标：代表群体历史经验的 $\tau_{ij}(t)$，以及代表局部贪心直觉的 $\eta_{ij}$。把两者融合为一个非负评分函数 $w_{ij}(t)$ 时，Dorigo 采用了**带指数权重的幂乘积形式**而非线性加权和：

$$
w_{ij}(t) = [\tau_{ij}(t)]^\alpha \cdot [\eta_{ij}]^\beta
$$

为什么乘积形式远比 $\alpha \tau_{ij} + \beta \eta_{ij}$ 合理？原因有二：

1. **量纲无关与尺度不变性**：距离 $d_{ij}$ 可能是几米，也可能是几千公里，导致 $\eta_{ij} = 1 / d_{ij}$ 与 $\tau_{ij}$ 往往相差好几个数量级。在线性加法下，数值小的一项会被彻底吞没，城市坐标一旦整体乘 $1000$（千米改米），权重就全部失效。而在幂乘积结构中，给所有 $\eta_{ij}$ 同乘任意正常数 $c$，在下一步归一化做除法时分子分母的 $c^\beta$ 会**完全约掉**！
2. **双因子协同否决**：乘积结构意味着只有“历史口碑尚可”且“物理距离不至于离谱远”的边才能拿到高分。指数 $\alpha \ge 0$（**信息素启发因子**）与 $\beta \ge 0$（**期望启发因子**）则精准控制两者的相对话语权。

把所有合法候选城市 $s \in \text{allowed}_k$ 的评分加起来作为归一化分母，就得到了基础蚁群算法著名的**随机比例状态转移规则（Random Proportional Rule）**：

$$
P_{ij}^k(t) = \begin{cases} \dfrac{[\tau_{ij}(t)]^\alpha \cdot [\eta_{ij}]^\beta}{\displaystyle\sum_{s \in \text{allowed}_k} [\tau_{is}(t)]^\alpha \cdot [\eta_{is}]^\beta} & \text{若 } j \in \text{allowed}_k \\[14pt] 0 & \text{其他情况} \end{cases}
$$

算出概率分布 $\{P_{ij}^k(t)\}_{j \in \text{allowed}_k}$ 后，蚂蚁**并不是直接挑概率最大的城市走**，而是执行**轮盘赌选择（Roulette Wheel Selection）**：把区间 $[0, 1]$ 按各候选城市的概率切成紧挨着的子区间，生成均匀随机数 $r \sim U(0, 1)$，看指针 $r$ 落在哪一块扇区就前往哪座城市。这样既让高分边在统计上占据主流，又为潜力未知的次优边保留了被抽中试探的窗口。

### 3. 第二步推导：信息素挥发与多蚁叠加方程

当全部 $m$ 只蚂蚁都走完 $n$ 座城市并连回各自起点后，第 $k$ 只蚂蚁走出了一条完整哈密顿回路 $T_k(t)$，记其回路总长度为 $L_k(t)$。此时进入全局信息素更新阶段，分两步完成：

1. **全局挥发（负反馈）**：图上所有边的信息素统一乘上残留比例 $(1 - \rho)$，其中 $\rho \in (0, 1)$ 称为**信息素挥发系数（Evaporation Rate）**。一条边如果本轮没有任何蚂蚁光顾，它的气味就会按指数规律逐轮衰减。
2. **路径释放叠加（正反馈）**：每只蚂蚁 $k$ 在自己本轮走过的回路边上释放浓度增量 $\Delta \tau_{ij}^k(t) = Q / L_k(t)$（$Q > 0$ 为信息素强度常数，通常直接取 $Q = 1$ 或与最优路长同量级的常数）。

合写成一步迭代更新方程即为：

$$
\tau_{ij}(t + 1) = (1 - \rho)\,\tau_{ij}(t) + \sum_{k=1}^{m} \Delta \tau_{ij}^k(t), \qquad \Delta \tau_{ij}^k(t) = \begin{cases} \dfrac{Q}{L_k(t)} & \text{若边 } (i, j) \in T_k(t) \\[8pt] 0 & \text{其他情况} \end{cases}
$$

> [!NOTE]
> **无向对称 TSP 的边更新细节**：在对称 TSP 中，边 $\{i, j\}$ 没有方向区分。蚂蚁 $k$ 无论是从 $i$ 走到 $j$，还是另一只蚂蚁从 $j$ 走到 $i$，踩中的都是同一条物理道路，因此代码实现时应当同步把 $\Delta \tau_{ij}^k(t)$ 累加到矩阵对称位置 `tau[i][j]` 与 `tau[j][i]` 上。

:::photo row

![Wikimedia Commons 多分支图蚁群寻路收敛图：多条彩色试探路径经过反复挥发与叠加后汇聚到灰色高亮最短主干](./images/swarm-aco-from-double-bridge-to-mmas/wiki-aco-shortpath.png)

![Wikimedia Commons 法国城市 TSP 四阶段信息素提纯演化：从单次连线与稠密紫网逐步蒸发旁支并结晶出红色闭合最短环](./images/swarm-aco-from-double-bridge-to-mmas/wiki-aco-tsp.png)

多节点图结构上的信息素提纯过程：左图展示从起点 A 到终点 B 多条彩色探索轨迹如何向最短主干靠拢，右图展示 TSP 完全图从初期稠密探索网（阶段 2）经挥发剔除长对角边（阶段 3）到最终锁定红色闭合回路（阶段 4）的四步演化（图源 Wikimedia Commons，CC BY-SA 3.0）。

:::

把公式里的五个核心控制旋钮放在一起，就能看清每个参数失衡时会把系统推向哪种极端：

| 参数符号 | 物理角色 | 常用经验区间 | 取值失衡时的退化行为 |
| :---: | :--- | :---: | :--- |
| $m$ | 蚂蚁种群数量 | $m \approx n$（与城市数相当） | $m$ 过小则单轮采样稀疏极易早熟，$m$ 过大则单轮计算开销线性膨胀 |
| $\alpha$ | 信息素启发指数 | $[1, 2]$ | **$\alpha = 0$ 时完全无视信息素**，算法退化为无记忆的多起点随机贪心构造 |
| $\beta$ | 距离可见度指数 | $[2, 5]$ | **$\beta = 0$ 时完全无视边长先验**，纯靠盲目气味正反馈，在完全图上迅速收敛到糟糕劣解 |
| $\rho$ | 信息素挥发率 | AS 常取 $0.5$，MMAS 常取 $0.02 \sim 0.2$ | $\rho \to 0$ 时历史包袱不消散导致收敛极慢，$\rho \to 1$ 时抹除跨轮记忆导致剧烈震荡或早熟 |
| $Q$ | 信息素释放常数 | $1$（或回路长度量级） | 在初值 $\tau_0$ 按比例联动缩放时，$Q$ 仅作全局比例因子，不影响相对概率 |

---

## 三，4 城市完全图第 1 轮完整手算推演

公式看再多遍，不如拿一张小图亲手算完一整轮。我们构造一张满足严格三角不等式的 **4 城市对称完全图**（顶点 `A, B, C, D` 恰好对应 $2 \times 4$ 矩形的四个顶点，四条外框边长分别为 $2, 4, 2, 4$，两条交叉对角线长为 $5$）：

| 出发 \ 到达 | 城市 `A` | 城市 `B` | 城市 `C` | 城市 `D` |
| :---: | :---: | :---: | :---: | :---: |
| **城市 `A`** | — | **2**（$\eta = 0.50$） | 5（$\eta = 0.20$） | **4**（$\eta = 0.25$） |
| **城市 `B`** | **2**（$\eta = 0.50$） | — | **4**（$\eta = 0.25$） | 5（$\eta = 0.20$） |
| **城市 `C`** | 5（$\eta = 0.20$） | **4**（$\eta = 0.25$） | — | **2**（$\eta = 0.50$） |
| **城市 `D`** | **4**（$\eta = 0.25$） | 5（$\eta = 0.20$） | **2**（$\eta = 0.50$） | — |

4 座城市的完全图共有 $(4 - 1)! / 2 = \mathbf{3}$ 条本质不同的无向哈密顿回路，长度互不相同：

1. **外框顺行回路 `A - B - C - D - A`**：$2 + 4 + 2 + 4 = \mathbf{12}$（**唯一全局最优解**）。
2. **蝴蝶交叉回路 `A - B - D - C - A`**：$2 + 5 + 2 + 5 = \mathbf{14}$（走了两条对角线，次优解）。
3. **长边交叉回路 `A - D - B - C - A`**：$4 + 5 + 4 + 5 = \mathbf{18}$（最差解）。

设定超参数为：**蚂蚁数 $m = 3$（均从起点 `A` 出发以便横向对比），初值 $\tau_{ij}(0) = 1.0$，$\alpha = 1$，$\beta = 2$，挥发率 $\rho = 0.5$，常数 $Q = 12$**。由于这组边长的倒数全是精确有限小数，平方项 $\eta_{ij}^2$ 也完全没有舍入误差：

- 短外框边（`AB`，`CD`，$d = 2$）：$\eta = 0.50 \implies \eta^2 = \mathbf{0.2500}$。
- 长外框边（`BC`，`AD`，$d = 4$）：$\eta = 0.25 \implies \eta^2 = \mathbf{0.0625}$。
- 对角线边（`AC`，`BD`，$d = 5$）：$\eta = 0.20 \implies \eta^2 = \mathbf{0.0400}$。

### 1. 逐步计算状态转移概率与 3 只蚂蚁的选路轨迹

**第 1 步（从起点 `A` 出发，禁忌表 $\text{tabu} = [A]$，候选集 $\text{allowed} = \{B, C, D\}$）**：

此时所有边的 $\tau_{ij}(0) = 1.0$，分子 $[\tau_{Aj}(0)]^1 \cdot \eta_{Aj}^2$ 直接等于 $\eta_{Aj}^2$：

- 候选 `B`：$w_{AB} = 1.0 \times 0.2500 = 0.2500$
- 候选 `C`：$w_{AC} = 1.0 \times 0.0400 = 0.0400$
- 候选 `D`：$w_{AD} = 1.0 \times 0.0625 = 0.0625$
- 归一化分母总和：$0.2500 + 0.0400 + 0.0625 = \mathbf{0.3525}$

由此算出起点 `A` 的轮盘赌概率分布（按 `B, C, D` 顺序排成累计区间）：

$$
P_{AB} = \frac{0.2500}{0.3525} \approx \mathbf{70.92\%}, \quad P_{AC} = \frac{0.0400}{0.3525} \approx \mathbf{11.35\%}, \quad P_{AD} = \frac{0.0625}{0.3525} \approx \mathbf{17.73\%}
$$

累计轮盘区间依次为：`B` 占 $[0, 0.7092]$，`C` 占 $(0.7092, 0.8227]$，`D` 占 $(0.8227, 1.0]$。

**第 2 步（若第 1 步选中 `B`，禁忌表 $\text{tabu} = [A, B]$，候选集仅剩 $\{C, D\}$）**：

- 候选 `C`（外框边 $d_{BC} = 4$）：$w_{BC} = 1.0 \times 0.0625 = 0.0625$
- 候选 `D`（对角线 $d_{BD} = 5$）：$w_{BD} = 1.0 \times 0.0400 = 0.0400$
- 分母总和：$0.0625 + 0.0400 = \mathbf{0.1025}$，对应概率为：

$$
P_{BC} = \frac{0.0625}{0.1025} \approx \mathbf{60.98\%}, \qquad P_{BD} = \frac{0.0400}{0.1025} \approx \mathbf{39.02\%}
$$

**第 3 步与封口返程**：只剩最后一座未访问城市，概率恒为 $100\%$，走完后再闭合回到起点 `A`。

对照后面标准库代码在固定随机种子 `seed=9` 下的真实均匀随机数序列，3 只蚂蚁的第 1 轮选边过程如下表所示：

| 蚂蚁编号 | 第 1 步（在 `A` 抽 $r_1$） | 第 2 步（在 `B` 抽 $r_2$） | 第 3 步与返程 | 完整回路与总长 $L_k$ | 单边释放量 $Q / L_k$ |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **蚂蚁 1** | $r_1 = 0.4630 \le 0.7092 \to \mathbf{B}$ | $r_2 = 0.3733 \le 0.6098 \to \mathbf{C}$ | 唯一余项 $\to \mathbf{D} \to A$ | `A-B-C-D-A`（**$L_1 = 12$**） | $12 / 12 = \mathbf{1.0000}$ |
| **蚂蚁 2** | $r_1 = 0.1385 \le 0.7092 \to \mathbf{B}$ | $r_2 = 0.8666 > 0.6098 \to \mathbf{D}$ | 唯一余项 $\to \mathbf{C} \to A$ | `A-B-D-C-A`（$L_2 = 14$） | $12 / 14 \approx \mathbf{0.8571}$ |
| **蚂蚁 3** | $r_1 = 0.0064 \le 0.7092 \to \mathbf{B}$ | $r_2 = 0.5028 \le 0.6098 \to \mathbf{C}$ | 唯一余项 $\to \mathbf{D} \to A$ | `A-B-C-D-A`（**$L_3 = 12$**） | $12 / 12 = \mathbf{1.0000}$ |

### 2. 挥发叠加与第 2 轮概率跃升验证

3 只蚂蚁全部回到 `A` 后，全图 6 条无向边先统一挥发剩 $(1 - 0.5) \times 1.0 = \mathbf{0.5000}$，再按各自被踩中的情况叠加增量：

1. **短外框边 `{A, B}` 与 `{C, D}`**（被全部 3 只蚂蚁踩中）：
   $$\tau(1) = 0.5 + 1.0000 + 0.8571 + 1.0000 = \mathbf{3.3571}$$
2. **长外框边 `{B, C}` 与 `{A, D}`**（仅被走出最优解的蚂蚁 1 和蚂蚁 3 踩中）：
   $$\tau(1) = 0.5 + 1.0000 + 0 + 1.0000 = \mathbf{2.5000}$$
3. **对角绕路边 `{A, C}` 与 `{B, D}`**（仅被误入歧途的蚂蚁 2 踩中一次）：
   $$\tau(1) = 0.5 + 0 + 0.8571 + 0 = \mathbf{1.3571}$$

<figure class="figure">
<svg viewBox="0 0 820 236" width="100%" fill="currentColor" role="img" aria-label="4 城市完全图第 1 轮手算闭环：左栏展示初始等浓度构造图与起点 A 的轮盘赌概率分布，中栏展示 3 只蚂蚁采样的两条 L 等于 12 最优外框回路和一条 L 等于 14 对角回路及挥发叠加算式，右栏展示更新后 τ(1) 浓度分布与第 2 轮节点 B 选最优边 BC 概率升至 74.21%" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:820px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="132" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--fg)">① 初始图 τ(0)=1 与 A 点轮盘</text>
<text x="410" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--accent-strong)">② 三只蚂蚁采样与挥发叠加</text>
<text x="686" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--success)">③ 更新后 τ(1) 与概率跃升</text>
<line x1="268" y1="16" x2="268" y2="224" stroke="var(--line)" stroke-width="1"/>
<line x1="552" y1="16" x2="552" y2="224" stroke="var(--line)" stroke-width="1"/>
<line x1="74" y1="76" x2="190" y2="76" stroke="var(--line-strong)" stroke-width="1.7"/>
<line x1="74" y1="148" x2="190" y2="148" stroke="var(--line-strong)" stroke-width="1.7"/>
<line x1="74" y1="76" x2="74" y2="148" stroke="var(--accent)" stroke-width="2.3"/>
<line x1="190" y1="76" x2="190" y2="148" stroke="var(--accent)" stroke-width="2.3"/>
<line x1="74" y1="76" x2="115.8" y2="101.9" stroke="var(--line-strong)" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="148.2" y1="122.1" x2="190" y2="148" stroke="var(--line-strong)" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="74" y1="148" x2="115.8" y2="122.1" stroke="var(--line-strong)" stroke-width="1.3" stroke-dasharray="4 3"/>
<line x1="148.2" y1="101.9" x2="190" y2="76" stroke="var(--line-strong)" stroke-width="1.3" stroke-dasharray="4 3"/>
<g font-family="var(--font-mono)" font-size="12" font-weight="600" text-anchor="middle">
<circle cx="74" cy="76" r="14" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.6"/><text x="74" y="80.5" fill="var(--accent-fg)">A</text>
<circle cx="74" cy="148" r="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/><text x="74" y="152.5" fill="var(--fg)">B</text>
<circle cx="190" cy="148" r="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/><text x="190" y="152.5" fill="var(--fg)">C</text>
<circle cx="190" cy="76" r="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/><text x="190" y="80.5" fill="var(--fg)">D</text>
</g>
<g font-family="var(--font-mono)" font-size="10.5" text-anchor="middle">
<text x="48" y="116" fill="var(--accent-strong)">d=2</text>
<text x="216" y="116" fill="var(--accent-strong)">d=2</text>
<text x="132" y="66" fill="var(--fg-muted)">d=4</text>
<text x="132" y="166" fill="var(--fg-muted)">d=4</text>
<text x="132" y="115.5" fill="var(--fg-subtle)">d=5</text>
</g>
<rect x="42" y="182" width="128" height="12" rx="3" fill="var(--accent)"/>
<rect x="170" y="182" width="20" height="12" fill="var(--danger)"/>
<rect x="190" y="182" width="32" height="12" rx="3" fill="var(--warning)"/>
<text x="132" y="216" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">B 70.9% · C 11.4% · D 17.7%</text>
<circle cx="300" cy="74" r="4" fill="var(--success)"/>
<text x="312" y="78" text-anchor="start" font-size="12" font-weight="600" fill="var(--success)">蚂蚁 1 与 蚂蚁 3（外框最优解）</text>
<text x="312" y="99" text-anchor="start" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg)">A→B→C→D→A   L = 12   Δτ = +1.00</text>
<line x1="296" y1="114" x2="524" y2="114" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 3"/>
<circle cx="300" cy="132" r="4" fill="var(--warning)"/>
<text x="312" y="136" text-anchor="start" font-size="12" font-weight="600" fill="var(--warning)">蚂蚁 2（r₂=0.8666 落入对角线）</text>
<text x="312" y="157" text-anchor="start" font-size="11.5" font-family="var(--font-mono)" fill="var(--fg)">A→B→D→C→A   L = 14   Δτ = +0.86</text>
<line x1="296" y1="172" x2="524" y2="172" stroke="var(--line)" stroke-width="1"/>
<text x="410" y="194" text-anchor="middle" font-size="11.5" font-weight="600" font-family="var(--font-mono)" fill="var(--accent-strong)">τ(1) = (1 − 0.5)·τ(0) + ΣΔτₖ</text>
<text x="410" y="216" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">全图先挥发留 0.50，再双向叠加回路</text>
<line x1="628" y1="76" x2="744" y2="76" stroke="var(--success)" stroke-width="3.6" stroke-linecap="round"/>
<line x1="628" y1="148" x2="744" y2="148" stroke="var(--success)" stroke-width="3.6" stroke-linecap="round"/>
<line x1="628" y1="76" x2="628" y2="148" stroke="var(--accent-strong)" stroke-width="5" stroke-linecap="round"/>
<line x1="744" y1="76" x2="744" y2="148" stroke="var(--accent-strong)" stroke-width="5" stroke-linecap="round"/>
<line x1="628" y1="76" x2="669.8" y2="101.9" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="3 3"/>
<line x1="702.2" y1="122.1" x2="744" y2="148" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="3 3"/>
<line x1="628" y1="148" x2="669.8" y2="122.1" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="3 3"/>
<line x1="702.2" y1="101.9" x2="744" y2="76" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="3 3"/>
<g font-family="var(--font-mono)" font-size="12" font-weight="600" text-anchor="middle">
<circle cx="628" cy="76" r="14" fill="var(--surface)" stroke="var(--accent-strong)" stroke-width="1.8"/><text x="628" y="80.5" fill="var(--fg)">A</text>
<circle cx="628" cy="148" r="14" fill="var(--surface)" stroke="var(--accent-strong)" stroke-width="1.8"/><text x="628" y="152.5" fill="var(--fg)">B</text>
<circle cx="744" cy="148" r="14" fill="var(--surface)" stroke="var(--accent-strong)" stroke-width="1.8"/><text x="744" y="152.5" fill="var(--fg)">C</text>
<circle cx="744" cy="76" r="14" fill="var(--surface)" stroke="var(--accent-strong)" stroke-width="1.8"/><text x="744" y="80.5" fill="var(--fg)">D</text>
</g>
<g font-family="var(--font-mono)" font-size="10.5" font-weight="600" text-anchor="middle">
<text x="598" y="116" fill="var(--accent-strong)">3.36</text>
<text x="774" y="116" fill="var(--accent-strong)">3.36</text>
<text x="686" y="65" fill="var(--success)">τ = 2.50</text>
<text x="686" y="167" fill="var(--success)">τ = 2.50</text>
<text x="686" y="115.5" fill="var(--danger)">1.36</text>
</g>
<text x="686" y="194" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">P(B→C) : 60.98% ↗ 74.21%</text>
<text x="686" y="216" text-anchor="middle" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">P(B→D) : 39.02% ↘ 25.79%</text>
</g>
</svg>
<figcaption>4 城市完全图第 1 轮数值闭环（α=1，β=2，ρ=0.5，Q=12，seed=9）：线宽按更新后真实信息素浓度绘制。</figcaption>
</figure>

看一眼第 2 轮开始时的立竿见影变化：当下一代蚂蚁再次从 `A` 走到 `B` 面临“走外框 `BC` 还是走对角线 `BD`”的关键抉择时，两者的评分变为：

- 外框边 `BC`：$\tau_{BC}(1) \cdot \eta_{BC}^2 = 2.5000 \times 0.0625 = \mathbf{0.15625}$
- 对角边 `BD`：$\tau_{BD}(1) \cdot \eta_{BD}^2 = 1.3571 \times 0.0400 \approx \mathbf{0.05429}$

于是选择最优外框边 `BC` 的概率立刻从第 1 轮的 **$60.98\%$ 跃升至 $74.21\%$**，而从起点 `A` 直接误走对角线 `AC` 的概率更是从 **$11.35\%$ 腰斩至 $5.17\%$**。仅仅一次迭代，群体记忆就已经把最优回路的轮廓清晰地刻在了图上。

---

## 四，突破早熟停滞：从基础 AS 到现代主流变体 ACS 与 MMAS

4 城市或 20 城市的小图上，基础蚁群系统（AS）跑得风生水起。但当 Dorigo 团队在九十年代中期尝试把 AS 推向 50 城乃至上百城的 TSPLIB 标准测试集时，两个结构性瓶颈暴露无遗：

1. **全员民主发声稀释了精英信号**：每轮结束时，哪怕走了大弯路的劣质蚂蚁也照样往图上洒信息素。在完全图 $O(n^2)$ 条边上，大量平庸回路交叉污染，导致前期收敛缓慢。
2. **正反馈失控引发早熟停滞（Stagnation Behavior）**：一旦某条局部次优回路偶然率先攒够信息素优势，后续蚂蚁大概率集体跟风复读这条路，其边浓度被成倍推高，而其余潜在更优边连年无人问津，浓度随 $(1 - \rho)^t$ 指数衰减逼近 $0$。一旦所有蚂蚁在每一步都以接近 $100\%$ 的概率复制同一条次优路径，算法便彻底丧失探索能力，提前“脑死亡”。

为了打破“前期太慢，后期锁死”的两难困境，研究者在 1997 至 2000 年间提出了两款统治至今的现代标准改进型：**蚁群系统（ACS）** 与 **最大最小蚂蚁系统（MMAS）**。

### 1. 蚁群系统（Ant Colony System，ACS，1997）

Marco Dorigo 与 Luca Maria Gambardella 在 1997 年发表的 **ACS** 对基础 AS 动了三处精准手术，把“加速利用”与“强制分散探索”拆成两套互补机制：

#### 手术一：伪随机比例规则（显式切分开发与探索）

基础 AS 每一步都必须走轮盘赌，哪怕某条边已经明显最优，也常因随机抽样而走偏。ACS 引入确定性开发阈值 $q_0 \in [0, 1)$（工程上常取 $q_0 = 0.9$）。蚂蚁在城市 $i$ 选下一站前，先抽一个均匀随机数 $q \sim U(0, 1)$：

$$
j = \begin{cases} \displaystyle\arg\max_{s \in \text{allowed}_k} \left\{ \tau_{is} \cdot [\eta_{is}]^\beta \right\} & \text{若 } q \le q_0 \quad\text{（90\% 概率直接走当前最优边）} \\[12pt] J \sim P_{ij}^k & \text{若 } q > q_0 \quad\text{（10\% 概率按原轮盘赌有偏探索）} \end{cases}
$$

这就像给每只蚂蚁装上了类似强化学习 $\varepsilon$-greedy 的双档变速箱：$90\%$ 的步数毫不犹豫沿着已知最优骨架狂奔，迅速拼出高质量回路，剩下 $10\%$ 的步数做受控变异。

#### 手术二：局部信息素磨损更新（防同代蚂蚁扎堆）

既然 $90\%$ 的步数都挑最高分边走，岂不是会让同代 50 只蚂蚁排出 50 条一模一样的路线？ACS 的妙招在于**在线局部磨损（Local Pheromone Update）**：每当一只蚂蚁刚刚跨过边 $(i, j)$，不等本轮结束，立刻当场削减这条边的浓度，把它往极小的基准底噪 $\tau_0 = \frac{1}{n \cdot C^{\text{nn}}}$（$C^{\text{nn}}$ 为贪心最近邻回路长）拉近一点：

$$
\tau_{ij} \leftarrow (1 - \xi)\,\tau_{ij} + \xi\,\tau_0, \qquad \xi \in (0, 1)\text{ 常取 } 0.1
$$

直观上，前一只蚂蚁刚踩过的路，气味会被它当场“踩淡”一截。紧随其后的同伴来到同一个路口时，刚才那条第一名边的吸引力有所下降，第二名候选边就有机会浮上来被选中，从而强迫同一轮内的多只蚂蚁在最优骨架周围呈扇形散开搜索。

#### 手术三：唯独历史全局最优蚂蚁离线强化

一轮结束时，ACS 彻底取消全员洒信息素的“大锅饭”，**只对截至当前的历史全局最优回路 $T^{\text{gb}}$（长度 $L^{\text{gb}}$）所包含的 $n$ 条边执行挥发与浓缩**：

$$
\tau_{ij}(t + 1) = (1 - \rho)\,\tau_{ij}(t) + \rho \cdot \frac{1}{L^{\text{gb}}}, \qquad \forall (i, j) \in T^{\text{gb}}
$$

不仅指向性极强，还把每轮离线更新的时间复杂度从遍历全图的 $O(n^2)$ 直接压到了 $O(n)$。

### 2. 最大最小蚂蚁系统（MAX-MIN Ant System，MMAS，2000）

几乎在同一时期，德国学者 Thomas Stützle 与加拿大教授 Holger H. Hoos 沿着另一条极简而深刻的数学思路提出了 **MMAS**。他们追问了一个根本问题：**早熟停滞的直接病因是什么？是强边与弱边的信息素比值拉大到了无穷大，导致弱边概率下溢归零。那如果直接用硬边界把所有边的浓度钳制在闭区间 $[\tau_{\min}, \tau_{\max}]$ 内呢？**

MMAS 由三项互相咬合的设计构成：

1. **单只精英蚂蚁更新（本轮最优与全局最优交替）**：每轮挥发全部边后，仅允许**一只**蚂蚁释放增量 $1 / L^{\text{best}}$。为了防止开局立刻被第一条偶然算出的路线框死，搜索前期优先用**本轮迭代最优解** $T^{\text{ib}}$（Iteration-Best）更新以保持流动性，中后期逐步提高**历史全局最优解** $T^{\text{gb}}$（Global-Best）的更新频率以精细收口。
2. **严格推导并动态钳制 $[\tau_{\min}, \tau_{\max}]$**：
   当单只最优蚂蚁轮轮都在同一条边上释放 $1 / L^{\text{gb}}$ 时，由无穷等比级数求和可知，任意边信息素在理论上不可能超过渐近不动点上界：
   $$\tau_{\max} = \lim_{t \to \infty} \sum_{k=1}^{t} (1 - \rho)^{t - k} \frac{1}{L^{\text{gb}}} = \frac{1}{\rho \cdot L^{\text{gb}}}$$
   在此基础上，指定在算法完全收敛时蚂蚁完整复现最优回路的目标概率 $p_{\text{best}}$（常取 $0.05$），令单步选中最优边的概率为 $\sqrt[n]{p_{\text{best}}}$，平均候选分支数记为 $\text{avg} = n / 2$，即可反推出保障任意冷门边永不断绝生机的下界：
   $$\tau_{\min} = \frac{\tau_{\max} \cdot \left(1 - \sqrt[n]{p_{\text{best}}}\right)}{(\text{avg} - 1) \cdot \sqrt[n]{p_{\text{best}}}}$$
   每轮更新完毕后执行一次硬截断 $\tau_{ij} \leftarrow \min(\max(\tau_{ij}, \tau_{\min}), \tau_{\max})$。哪怕某条关键捷径前 100 轮一次都没被走过，它的浓度也稳稳托在 $\tau_{\min}$ 上，随时保留被重新发掘的可能。
3. **满格高初值配合慢挥发**：MMAS 在第 0 轮将所有边统一初始化在上界 $\tau(0) = \tau_{\max}$，并搭配较小的挥发率（如 $\rho = 0.02 \sim 0.05$）。开局所有边同处高水位，前几十轮相对差距温和拉开，相当于自动内置了一段宽广平滑的全局热身探索期。

<figure class="figure">
<svg viewBox="0 0 820 226" width="100%" fill="currentColor" role="img" aria-label="基础 AS，蚁群系统 ACS 与最大最小蚂蚁系统 MMAS 三代机制对照图：左栏 AS 浓度无上下界导致强边飙升弱边归零，中栏 ACS 在路口用 q0 等于 0.9 直取最优并对刚走过的边施加局部磨损防扎堆，右栏 MMAS 将全部边浓度钳制在 tau_min 与 tau_max 安全带内" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:820px;height:auto;margin:0 auto">
<defs>
<marker id="m4-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="var(--accent)"/></marker>
<marker id="m4-mut" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="var(--fg-muted)"/></marker>
</defs>
<g font-family="var(--font-sans)">
<text x="132" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--danger)">基础 AS（1992）· 无界极化</text>
<text x="410" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--accent-strong)">ACS（1997）· 双档分流与局部磨损</text>
<text x="686" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--success)">MMAS（2000）· 硬上下界安全带</text>
<line x1="268" y1="16" x2="268" y2="216" stroke="var(--line)" stroke-width="1"/>
<line x1="552" y1="16" x2="552" y2="216" stroke="var(--line)" stroke-width="1"/>
<line x1="40" y1="56" x2="40" y2="166" stroke="var(--line-strong)" stroke-width="1.3"/>
<line x1="40" y1="166" x2="232" y2="166" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="30" y="62" text-anchor="end" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">τ</text>
<text x="240" y="170" text-anchor="start" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">t</text>
<path d="M 44 138 C 104 132, 148 70, 226 58" fill="none" stroke="var(--danger)" stroke-width="2.5" stroke-linecap="round"/>
<path d="M 44 138 Q 102 158 158 163 L 226 165" fill="none" stroke="var(--fg-muted)" stroke-width="1.7" stroke-dasharray="4 3" stroke-linecap="round"/>
<text x="118" y="60" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--danger)">次优热边 → ∞</text>
<text x="166" y="153" text-anchor="middle" font-size="10.5" font-family="var(--font-mono)" fill="var(--fg-muted)">冷门好边 → 0</text>
<text x="132" y="194" text-anchor="middle" font-size="11.5" fill="var(--fg)">全员释放 + 浓度无上下界</text>
<text x="132" y="214" text-anchor="middle" font-size="11.5" fill="var(--danger)">后期弱边归零，锁死局部次优</text>
<line x1="326" y1="104" x2="464" y2="74" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round" marker-end="url(#m4-acc)"/>
<line x1="326" y1="115" x2="466" y2="133" stroke="var(--fg-muted)" stroke-width="1.5" stroke-dasharray="4 3" stroke-linecap="round" marker-end="url(#m4-mut)"/>
<line x1="324" y1="120" x2="466" y2="152" stroke="var(--fg-muted)" stroke-width="1.5" stroke-dasharray="4 3" stroke-linecap="round" marker-end="url(#m4-mut)"/>
<circle cx="312" cy="111" r="14" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
<text x="312" y="115.5" text-anchor="middle" font-size="12" font-weight="600" font-family="var(--font-mono)" fill="var(--fg)">i</text>
<circle cx="482" cy="72" r="12" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.6"/>
<text x="482" y="76" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--accent-fg)">j*</text>
<circle cx="482" cy="134" r="8.5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
<circle cx="482" cy="154" r="8.5" fill="var(--surface)" stroke="var(--line-strong)" stroke-width="1.5"/>
<text x="388" y="59" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-mono)" fill="var(--accent-strong)">q ≤ q₀ (90%) 直取 argmax</text>
<text x="426" y="107" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--warning)">走过即磨损 (1−ξ)τ + ξτ₀</text>
<text x="392" y="170" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--fg-muted)">q &gt; q₀ (10%) 轮盘探索</text>
<text x="410" y="194" text-anchor="middle" font-size="11.5" fill="var(--fg)">离线仅全局最优 T_gb 强化</text>
<text x="410" y="214" text-anchor="middle" font-size="11.5" fill="var(--accent-strong)">开局快速压低路长，同代不扎堆</text>
<line x1="584" y1="56" x2="584" y2="166" stroke="var(--line-strong)" stroke-width="1.3"/>
<line x1="584" y1="166" x2="778" y2="166" stroke="var(--line-strong)" stroke-width="1.3"/>
<text x="574" y="62" text-anchor="end" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">τ</text>
<text x="786" y="170" text-anchor="start" font-size="11" font-family="var(--font-mono)" fill="var(--fg-muted)">t</text>
<rect x="585" y="76" width="190" height="70" fill="color-mix(in oklab, var(--success) 8%, transparent)"/>
<line x1="585" y1="76" x2="775" y2="76" stroke="var(--success)" stroke-width="1.5" stroke-dasharray="5 3"/>
<line x1="585" y1="146" x2="775" y2="146" stroke="var(--warning)" stroke-width="1.5" stroke-dasharray="5 3"/>
<path d="M 588 76 Q 636 86 676 76 L 772 76" fill="none" stroke="var(--success)" stroke-width="2.5" stroke-linecap="round"/>
<path d="M 588 76 Q 642 130 688 146 L 772 146" fill="none" stroke="var(--warning)" stroke-width="2.1" stroke-linecap="round"/>
<text x="684" y="66" text-anchor="middle" font-size="10.5" font-weight="600" font-family="var(--font-mono)" fill="var(--success)">τ_max = 1 / (ρ·L_gb)</text>
<text x="684" y="160" text-anchor="middle" font-size="10" font-weight="600" font-family="var(--font-mono)" fill="var(--warning)">τ_min &gt; 0（托底不断流）</text>
<text x="686" y="194" text-anchor="middle" font-size="11.5" fill="var(--fg)">满初值热身 + T_ib / T_gb 交替</text>
<text x="686" y="214" text-anchor="middle" font-size="11.5" fill="var(--success)">根除概率下溢，长轮次精度最高</text>
</g>
</svg>
<figcaption>基础 AS，ACS 与 MMAS 的机制演进：从放任正反馈极化，走向局部磨损分流与硬上下界保护。</figcaption>
</figure>

将三代代表算法的关键差异汇总在一张速查表里，实现代码时只需切换这四列规则：

| 算法维度 | 基础蚁群系统（AS，1992） | 蚁群系统（ACS，1997） | 最大最小蚂蚁系统（MMAS，2000） |
| :--- | :--- | :--- | :--- |
| **选边策略** | 纯轮盘赌随机比例规则 | $q_0$ 伪随机比例（贪心 + 轮盘） | 纯轮盘赌随机比例规则 |
| **在线局部更新** | 无 | **有**：每步走过立刻向 $\tau_0$ 磨损稀释 | 无 |
| **离线释放主体** | 全部 $m$ 只蚂蚁叠加释放 | **仅历史最优 $T^{\text{gb}}$** 释放 | **仅单只最优（$T^{\text{ib}}$ 与 $T^{\text{gb}}$ 交替）** |
| **浓度边界保护** | 无（可能趋于 $0$ 或无界增长） | 局部磨损天然抑制过高累积 | **显式硬钳制在 $[\tau_{\min}, \tau_{\max}]$** |

---

## 五，Python 双版本完整实现与 TSPLIB `berlin52` 基准实验

下面给出两份可直接独立运行的纯 Python 实现，点击上方选项卡即可切换：

- **`标准库教学版`**：零第三方依赖，面向对象逐行对应第 2 节数学公式，默认直接复现第 3 节 **4 城市完全图 `seed=9`** 的第 1 轮手算轨迹与信息素矩阵。
- **`NumPy向量化版`**：面向真实工程规模，利用三维坐标广播一次算出 TSPLIB `EUC_2D` 整数距离矩阵，借助二维布尔掩码 `visited` 与 `np.cumsum` 累加分布把 52 只蚂蚁的轮盘赌采样压缩成矩阵行运算，同一套函数支持切换 `AS`，`ACS` 与 `MMAS` 三种模式求解柏林 52 城标准基准。

:::tabs

```python 标准库教学版
import random


class AntSystem:
    """基础蚁群系统（Ant-Cycle 模型）：零第三方依赖教学实现。"""

    def __init__(self, dist, n_ants, alpha=1.0, beta=2.0, rho=0.5, q=12.0, tau0=1.0, seed=9):
        self.dist = dist
        self.n = len(dist)
        self.n_ants = n_ants
        self.alpha = alpha
        self.beta = beta
        self.rho = rho
        self.q = q
        self.rng = random.Random(seed)
        self.tau = [[0.0 if i == j else tau0 for j in range(self.n)] for i in range(self.n)]
        # 距离可见度的 beta 次方是静态常量，初始化时一次算好即可
        self.eta_beta = [
            [0.0 if i == j else (1.0 / dist[i][j]) ** beta for j in range(self.n)]
            for i in range(self.n)
        ]

    def _roulette_select(self, allowed, weights_row):
        """按随机比例概率分布执行轮盘赌采样。"""
        total = sum(weights_row[j] for j in allowed)
        r = self.rng.random() * total
        acc = 0.0
        for j in allowed:
            acc += weights_row[j]
            if r <= acc:
                return j
        return allowed[-1]

    def step_round(self, fixed_starts=None):
        """推进完整一轮：全体蚂蚁构造回路 -> 全局挥发 -> 按回路总长释放信息素。"""
        weights = [
            [0.0 if i == j else (self.tau[i][j] ** self.alpha) * self.eta_beta[i][j] for j in range(self.n)]
            for i in range(self.n)
        ]
        tours = []
        for k in range(self.n_ants):
            start = fixed_starts[k] if fixed_starts is not None else self.rng.randrange(self.n)
            tour = [start]
            allowed = [c for c in range(self.n) if c != start]
            while len(allowed) > 1:
                nxt = self._roulette_select(allowed, weights[tour[-1]])
                tour.append(nxt)
                allowed.remove(nxt)
            tour.append(allowed[0])
            length = sum(self.dist[tour[i]][tour[(i + 1) % self.n]] for i in range(self.n))
            tours.append((tour, length))

        # 1. 全局信息素挥发
        keep = 1.0 - self.rho
        for i in range(self.n):
            for j in range(self.n):
                if i != j:
                    self.tau[i][j] *= keep

        # 2. 按完整回路长度反比叠加增量（无向对称图双向同步更新）
        for tour, length in tours:
            deposit = self.q / length
            for i in range(self.n):
                u, v = tour[i], tour[(i + 1) % self.n]
                self.tau[u][v] += deposit
                self.tau[v][u] += deposit

        return tours


if __name__ == "__main__":
    names = ["A", "B", "C", "D"]
    dist_4 = [
        [0.0, 2.0, 5.0, 4.0],
        [2.0, 0.0, 4.0, 5.0],
        [5.0, 4.0, 0.0, 2.0],
        [4.0, 5.0, 2.0, 0.0],
    ]
    solver = AntSystem(dist_4, n_ants=3, alpha=1.0, beta=2.0, rho=0.5, q=12.0, tau0=1.0, seed=9)
    round1_tours = solver.step_round(fixed_starts=[0, 0, 0])
    print("=== 4 城市第 1 轮手算核验 ===")
    for idx, (t, length) in enumerate(round1_tours, 1):
        route = " -> ".join(names[c] for c in t) + f" -> {names[t[0]]}"
        print(f"蚂蚁 {idx}: {route} | 回路总长 L = {length:.0f}")
    print("第 1 轮更新后 A 行信息素:", [round(x, 4) for x in solver.tau[0]])
```

```python NumPy向量化版
import time
import numpy as np

# TSPLIB berlin52 标准数据集完整 52 座城市平面坐标（已知全局最优整数回路长度 = 7542）
BERLIN52 = np.array([
    (565, 575), (25, 185), (345, 750), (945, 685), (845, 655), (880, 660), (25, 230),
    (525, 1000), (580, 1175), (650, 1130), (1605, 620), (1220, 580), (1465, 200), (1530, 5),
    (845, 680), (725, 370), (145, 665), (415, 635), (510, 875), (560, 365), (300, 465),
    (520, 585), (480, 415), (835, 625), (975, 580), (1215, 245), (1320, 315), (1250, 400),
    (660, 180), (410, 250), (420, 555), (575, 665), (1150, 1160), (700, 580), (685, 595),
    (685, 610), (770, 610), (795, 645), (720, 635), (760, 650), (475, 960), (95, 260),
    (875, 920), (700, 500), (555, 815), (830, 485), (1170, 65), (830, 610), (605, 625),
    (595, 360), (1340, 725), (1740, 245),
], dtype=np.float64)


def build_euc2d_matrix(coords):
    """按 TSPLIB EUC_2D 规范计算四舍五入整数欧氏距离矩阵。"""
    diff = coords[:, None, :] - coords[None, :, :]
    dist = np.floor(np.hypot(diff[:, :, 0], diff[:, :, 1]) + 0.5)
    np.fill_diagonal(dist, np.inf)
    return dist


def nearest_neighbor_len(dist):
    """贪心最近邻启发式回路长度，用于标定初始信息素量级。"""
    n = dist.shape[0]
    visited = np.zeros(n, dtype=bool)
    curr, total = 0, 0.0
    visited[0] = True
    for _ in range(n - 1):
        nxt = int(np.argmin(np.where(visited, np.inf, dist[curr])))
        total += dist[curr, nxt]
        visited[nxt] = True
        curr = nxt
    return total + dist[curr, 0]


def solve_tsp_aco(dist, variant="MMAS", n_ants=52, n_iters=250, alpha=1.0, beta=4.0, rho=0.05, q0=0.9, xi=0.1, seed=42):
    """统一支持 AS，ACS 与 MMAS 三种模式的向量化蚁群求解器。"""
    rng = np.random.default_rng(seed)
    n = dist.shape[0]
    eta_beta = np.where(np.isinf(dist), 0.0, (1.0 / dist) ** beta)
    c_nn = nearest_neighbor_len(dist)

    tau0 = {"AS": n_ants / c_nn, "ACS": 1.0 / (n * c_nn), "MMAS": 1.0 / (rho * c_nn)}[variant]
    tau = np.full((n, n), tau0, dtype=np.float64)
    np.fill_diagonal(tau, 0.0)

    best_len, best_tour = float("inf"), None
    ant_ids = np.arange(n_ants)
    p_dec = 0.05 ** (1.0 / n)

    for it in range(n_iters):
        tours = np.empty((n_ants, n), dtype=np.int64)
        tours[:, 0] = rng.integers(0, n, size=n_ants)
        visited = np.zeros((n_ants, n), dtype=bool)
        visited[ant_ids, tours[:, 0]] = True

        if variant != "ACS":
            desirability = (tau ** alpha) * eta_beta

        for step in range(1, n):
            curr = tours[:, step - 1]
            raw = (tau[curr] ** alpha) * eta_beta[curr] if variant == "ACS" else desirability[curr]
            scores = np.where(visited, 0.0, raw)
            sums = scores.sum(axis=1, keepdims=True)
            probs = np.divide(scores, sums, out=np.zeros_like(scores), where=sums > 0)
            nxt = np.minimum((np.cumsum(probs, axis=1) < rng.random((n_ants, 1))).sum(axis=1), n - 1)

            if variant == "ACS":
                greedy = np.argmax(scores, axis=1)
                nxt = np.where(rng.random(n_ants) <= q0, greedy, nxt)

            # 浮点边界兜底：确保采样结果严格落在未访问集合内
            invalid = visited[ant_ids, nxt]
            if np.any(invalid):
                for idx in np.where(invalid)[0]:
                    nxt[idx] = np.where(~visited[idx])[0][0]

            if variant == "ACS":
                tau[curr, nxt] = (1.0 - xi) * tau[curr, nxt] + xi * tau0
                tau[nxt, curr] = tau[curr, nxt]

            tours[:, step] = nxt
            visited[ant_ids, nxt] = True

        nxt_cities = np.roll(tours, -1, axis=1)
        lengths = dist[tours, nxt_cities].sum(axis=1)
        ib_idx = int(np.argmin(lengths))
        if lengths[ib_idx] < best_len:
            best_len = float(lengths[ib_idx])
            best_tour = tours[ib_idx].copy()

        if variant == "AS":
            tau *= 1.0 - rho
            for k in range(n_ants):
                u, v = tours[k], nxt_cities[k]
                tau[u, v] += 1.0 / lengths[k]
                tau[v, u] += 1.0 / lengths[k]
        elif variant == "ACS":
            u, v = best_tour, np.roll(best_tour, -1)
            tau[u, v] = (1.0 - rho) * tau[u, v] + rho * (1.0 / best_len)
            tau[v, u] = tau[u, v]
        elif variant == "MMAS":
            tau *= 1.0 - rho
            use_ib = it < 50 or it % 5 != 0
            ref_tour = tours[ib_idx] if use_ib else best_tour
            ref_len = float(lengths[ib_idx]) if use_ib else best_len
            u, v = ref_tour, np.roll(ref_tour, -1)
            tau[u, v] += 1.0 / ref_len
            tau[v, u] += 1.0 / ref_len
            tau_max = 1.0 / (rho * best_len)
            tau_min = min(tau_max * (1.0 - p_dec) / ((n / 2.0 - 1.0) * p_dec), tau_max * 0.5)
            np.clip(tau, tau_min, tau_max, out=tau)
        np.fill_diagonal(tau, 0.0)

    return best_len, best_tour


if __name__ == "__main__":
    dist_52 = build_euc2d_matrix(BERLIN52)
    for mode, rho_val in [("AS", 0.5), ("ACS", 0.1), ("MMAS", 0.05)]:
        t0 = time.perf_counter()
        best_val, _ = solve_tsp_aco(dist_52, variant=mode, rho=rho_val, seed=42)
        ms = (time.perf_counter() - t0) * 1000
        gap = (best_val - 7542) / 7542 * 100
        print(f"{mode:4s} | 最优回路长度: {best_val:.0f} (距全局最优 7542 误差 {gap:.2f}%) | 耗时: {ms:.1f} ms")
```

:::

> [!TIP]
> **为什么要把内层幂运算移出循环并做向量化？**
> 在 `berlin52` 上跑 250 轮（每轮 52 只蚂蚁，每只走 51 步，平均每步考察 26 座候选城），如果在 Python 双重循环内逐次现算 `tau[i][j] ** alpha * eta[i][j] ** beta`，总共要触发约 **1750 万次** Python 浮点幂运算，纯标准库跑完 250 轮耗时约 **74.6 秒**。而将每轮静态权重提取并用 NumPy 矩阵化同时推进 52 只蚂蚁后，完整 250 轮（评估 13,000 条哈密顿回路）仅需 **0.37 秒**，提速接近 **200 倍**。

### 1. TSPLIB `berlin52` 三代模型实测收敛对比

`berlin52` 取自德国柏林市区的 52 处真实打卡点坐标，按国际标准库 TSPLIB 的 `EUC_2D` 整数距离度量，其经过严格数学分支切割法证明的**全局唯一最优回路长度为 `7542`**，而从 0 号点出发的贪心最近邻回路长度为 `8980`（偏劣 $19.07\%$）。

在统一固定随机种子 `seed=42`，种群规模 $m = 52$，$\alpha = 1$，$\beta = 4$，总预算 250 轮且**不附加任何外部局部搜索（如 2-opt）**的纯粹条件下，三代算法交出了教科书般的演化曲线：

| 算法模型 | 第 1 轮 | 第 20 轮 | 第 50 轮 | 第 100 轮 | 最终最优解 | 相对误差 | 250 轮耗时 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 贪心最近邻基线 | 8980 | — | — | — | 8980 | $+19.07\%$ | $< 1\text{ ms}$ |
| **基础 AS**（$\rho=0.5$） | 9929 | 7768 | 7679 | 7679 | 7676 | $+1.78\%$ | 436 ms |
| **ACS**（$q_0=0.9, \rho=0.1$） | **8078** | **7752** | 7752 | 7715 | 7669 | $+1.68\%$ | 634 ms |
| **MMAS**（$\rho=0.05$） | 9929 | 8525 | 8264 | **7662** | **7542（第 118 轮命中）** | **0.00%（全局最优）** | **367 ms** |

<figure class="figure">
<svg viewBox="0 0 820 268" width="100%" fill="currentColor" role="img" aria-label="TSPLIB berlin52 实测双联图：左栏为 AS，ACS 与 MMAS 在 250 轮内的历史最优路长收敛曲线，MMAS 在第 118 轮命中 7542 全局最优解。右栏为 MMAS 锁定的 52 座柏林城市零自交叉最优闭合回路拓扑" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:820px;height:auto;margin:0 auto">
<g font-family="var(--font-sans)">
<text x="218" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--fg)">250 轮历史最优回路长度收敛曲线</text>
<text x="624" y="24" text-anchor="middle" font-size="13" font-weight="600" fill="var(--success)">MMAS 锁定的最优闭合回路（L* = 7542）</text>
<line x1="426" y1="16" x2="426" y2="256" stroke="var(--line)" stroke-width="1"/>
<g font-size="10.5" font-family="var(--font-mono)" font-weight="600">
<line x1="68" y1="44" x2="86" y2="44" stroke="var(--danger)" stroke-width="2.2" stroke-linecap="round"/><text x="92" y="48" fill="var(--danger)">AS 7676</text>
<line x1="168" y1="44" x2="186" y2="44" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/><text x="192" y="48" fill="var(--accent-strong)">ACS 7669</text>
<line x1="278" y1="44" x2="296" y2="44" stroke="var(--success)" stroke-width="2.5" stroke-linecap="round"/><text x="302" y="48" fill="var(--success)">MMAS 7542*</text>
</g>
<text x="624" y="47" text-anchor="middle" font-size="11.5" fill="var(--fg-muted)">52 座柏林城市 EUC_2D 拓扑（红点为 0 号起点）</text>
<g stroke="var(--line)" stroke-width="1">
<line x1="58" y1="66.0" x2="396" y2="66.0"/>
<line x1="58" y1="100.4" x2="396" y2="100.4"/>
<line x1="58" y1="134.8" x2="396" y2="134.8"/>
<line x1="58" y1="169.2" x2="396" y2="169.2"/>
<line x1="58" y1="203.6" x2="396" y2="203.6"/>
<line x1="58" y1="238.0" x2="396" y2="238.0"/>
</g>
<line x1="58" y1="66.0" x2="58" y2="238.0" stroke="var(--line-strong)" stroke-width="1.2"/>
<line x1="58" y1="238.0" x2="396" y2="238.0" stroke="var(--line-strong)" stroke-width="1.2"/>
<line x1="58" y1="136.2" x2="396" y2="136.2" stroke="var(--fg-subtle)" stroke-width="1.1" stroke-dasharray="3 3"/>
<text x="394" y="131" text-anchor="end" font-size="9.5" font-family="var(--font-mono)" fill="var(--fg-subtle)">贪心最近邻 8980</text>
<line x1="58" y1="235.1" x2="396" y2="235.1" stroke="var(--success)" stroke-width="1.2" stroke-dasharray="4 3"/>
<polyline points="58.0,70.9 59.4,90.2 60.7,109.1 62.1,152.7 63.4,152.7 64.8,173.7 66.1,173.7 67.5,181.2 68.9,186.3 71.6,186.3 72.9,191.8 74.3,191.8 75.6,219.6 93.3,219.6 94.7,225.7 225.0,225.7 226.3,225.9 396.0,225.9" fill="none" stroke="var(--danger)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
<polyline points="58.0,198.2 59.4,201.2 60.7,204.1 62.1,218.3 67.5,218.3 68.9,220.7 153.0,220.7 154.4,222.5 166.6,222.5 168.0,223.2 347.1,223.2 348.5,226.4 396.0,226.4" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
<polyline points="58.0,70.9 59.4,70.9 60.7,82.0 62.1,97.3 63.4,97.3 64.8,97.9 66.1,125.8 67.5,167.5 96.0,167.5 97.4,170.8 98.7,170.8 100.1,179.0 102.8,179.0 104.2,185.2 113.7,185.2 115.0,185.4 131.3,185.4 132.7,187.4 140.8,187.4 142.2,208.8 144.9,208.8 146.2,214.7 151.7,214.7 153.0,215.0 162.5,215.0 163.9,224.0 176.1,224.0 177.5,226.0 180.2,226.0 181.5,226.9 196.5,226.9 197.8,234.7 215.5,234.7 216.8,235.1 396.0,235.1" fill="none" stroke="var(--success)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="216.8" cy="235.1" r="4" fill="var(--success)" stroke="var(--surface)" stroke-width="1.4"/>
<text x="292" y="216" text-anchor="middle" font-size="9.5" font-weight="700" font-family="var(--font-mono)" fill="var(--success)">↓ 第 118 轮命中全局最优 7542</text>
<g font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-muted)" text-anchor="end">
<text x="52" y="69.5">10000</text>
<text x="52" y="103.9">9500</text>
<text x="52" y="138.3">9000</text>
<text x="52" y="172.7">8500</text>
<text x="52" y="207.1">8000</text>
<text x="52" y="241.5">7500</text>
</g>
<g font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-muted)" text-anchor="middle">
<text x="58.0" y="255">1</text>
<text x="124.5" y="255">50</text>
<text x="192.4" y="255">100</text>
<text x="260.3" y="255">150</text>
<text x="328.1" y="255">200</text>
<text x="396.0" y="255">250</text>
</g>
<polyline points="581.3,192.8 575.8,192.0 563.4,184.2 552.5,209.9 492.6,220.0 492.6,213.0 503.5,208.3 535.4,176.4 511.3,145.3 542.4,132.1 553.3,150.0 554.1,162.4 569.6,157.8 576.6,159.3 582.8,151.6 578.2,145.3 575.1,122.0 568.1,112.7 562.6,99.4 570.4,93.2 578.9,66.0 589.8,73.0 624.8,105.7 667.6,68.3 697.2,136.0 738.4,152.3 759.4,210.7 726.7,248.0 716.6,217.7 670.7,238.7 677.7,210.7 694.1,199.8 683.2,186.6 678.5,158.6 640.4,158.6 635.7,142.2 625.6,146.1 620.2,143.0 620.2,146.9 618.6,151.6 617.8,153.9 612.4,148.4 608.5,153.9 606.9,147.7 600.7,150.0 595.3,153.9 595.3,156.2 597.6,158.6 597.6,171.0 617.8,173.3 601.5,191.2 591.4,220.8 581.3,192.8" fill="color-mix(in oklab, var(--success) 6%, transparent)" stroke="var(--success)" stroke-width="2" stroke-linejoin="round"/>
<g fill="var(--accent-strong)" stroke="var(--surface)" stroke-width="0.9">
<circle cx="576.6" cy="159.3" r="3.4" fill="var(--danger)"/><circle cx="492.6" cy="220.0" r="2.5"/><circle cx="542.4" cy="132.1" r="2.5"/><circle cx="635.7" cy="142.2" r="2.5"/><circle cx="620.2" cy="146.9" r="2.5"/><circle cx="625.6" cy="146.1" r="2.5"/><circle cx="492.6" cy="213.0" r="2.5"/><circle cx="570.4" cy="93.2" r="2.5"/><circle cx="578.9" cy="66.0" r="2.5"/><circle cx="589.8" cy="73.0" r="2.5"/><circle cx="738.4" cy="152.3" r="2.5"/><circle cx="678.5" cy="158.6" r="2.5"/><circle cx="716.6" cy="217.7" r="2.5"/><circle cx="726.7" cy="248.0" r="2.5"/><circle cx="620.2" cy="143.0" r="2.5"/><circle cx="601.5" cy="191.2" r="2.5"/><circle cx="511.3" cy="145.3" r="2.5"/><circle cx="553.3" cy="150.0" r="2.5"/><circle cx="568.1" cy="112.7" r="2.5"/><circle cx="575.8" cy="192.0" r="2.5"/><circle cx="535.4" cy="176.4" r="2.5"/><circle cx="569.6" cy="157.8" r="2.5"/><circle cx="563.4" cy="184.2" r="2.5"/><circle cx="618.6" cy="151.6" r="2.5"/><circle cx="640.4" cy="158.6" r="2.5"/><circle cx="677.7" cy="210.7" r="2.5"/><circle cx="694.1" cy="199.8" r="2.5"/><circle cx="683.2" cy="186.6" r="2.5"/><circle cx="591.4" cy="220.8" r="2.5"/><circle cx="552.5" cy="209.9" r="2.5"/><circle cx="554.1" cy="162.4" r="2.5"/><circle cx="578.2" cy="145.3" r="2.5"/><circle cx="667.6" cy="68.3" r="2.5"/><circle cx="597.6" cy="158.6" r="2.5"/><circle cx="595.3" cy="156.2" r="2.5"/><circle cx="595.3" cy="153.9" r="2.5"/><circle cx="608.5" cy="153.9" r="2.5"/><circle cx="612.4" cy="148.4" r="2.5"/><circle cx="600.7" cy="150.0" r="2.5"/><circle cx="606.9" cy="147.7" r="2.5"/><circle cx="562.6" cy="99.4" r="2.5"/><circle cx="503.5" cy="208.3" r="2.5"/><circle cx="624.8" cy="105.7" r="2.5"/><circle cx="597.6" cy="171.0" r="2.5"/><circle cx="575.1" cy="122.0" r="2.5"/><circle cx="617.8" cy="173.3" r="2.5"/><circle cx="670.7" cy="238.7" r="2.5"/><circle cx="617.8" cy="153.9" r="2.5"/><circle cx="582.8" cy="151.6" r="2.5"/><circle cx="581.3" cy="192.8" r="2.5"/><circle cx="697.2" cy="136.0" r="2.5"/><circle cx="759.4" cy="210.7" r="2.5"/>
</g>
</g>
</svg>
<figcaption>向量化求解器在 berlin52 上的真实输出（seed=42）：ACS 赢在首轮爆发力，MMAS 凭借 τ_min 托底反超并命中 7542 全局最优环。</figcaption>
</figure>

左图的三条折线把三代模型的脾性展现得淋漓尽致：

- **蓝线 ACS** 第 1 轮就直接从 `8078` 起步（比贪心最近邻 `8980` 还短近千米），因为 $q_0 = 0.9$ 让蚂蚁在第一轮就执行了带局部扰动的高质量贪心搜索，极其适合毫秒级在线响应场景。
- **红线 AS** 前 30 轮降得很快，但到第 50 轮（`7679`）后边权极化完毕，后 200 轮几乎拉成一条死水般的水平线，定格在 `7676`。
- **绿线 MMAS** 前 50 轮看似“慢半拍”（第 50 轮仍在 `8264`），实则是高初值 $\tau_{\max}$ 配合 $\tau_{\min}$ 托底正在广泛摸排市中心密集点群的不同串联拓扑，第 60 轮后迎来阶梯式跳水，在第 100 轮反超前两者，最终在第 118 轮分毫不差地命中 `7542` 全局最优解。

### 2. 超参数消融实验：当某一项机制缺失会发生什么

固定基础 AS 在 `berlin52` 上跑 250 轮，单独把 $\alpha, \beta, \rho$ 推向极端，可以直观看到每一项乘子存在的必要性：

| 消融配置组 | 第 1 轮最优 | 第 50 轮最优 | 第 250 轮最终解 | 现象诊断 |
| :--- | :---: | :---: | :---: | :--- |
| **$\alpha = 0, \beta = 4, \rho = 0.5$**（砍掉信息素记忆） | `9929` | `8975` | `8658` | 跨轮次完全失忆，每轮都在独立重跑随机贪心采样，250 轮也进不了 `8500` |
| **$\alpha = 1, \beta = 0, \rho = 0.5$**（砍掉距离可见度） | `26728` | `22574` | `22563` | 彻底变成瞎子乱撞，在全图乱拉远郊对角线并原地自我强化，路长是正解的 **3 倍** |
| **$\alpha = 3, \beta = 4, \rho = 0.85$**（过强正反馈 + 猛烈挥发） | `9929` | `8092` | `8092` | 前十几轮内迅速坍缩到一条局部劣解，此后 200 多轮全员复读纹丝不动 |
| **$\alpha = 1, \beta = 4, \rho = 0.5$**（均衡基础配置） | `9929` | `7679` | **`7676`** | 先验距离引导方向，信息素稳步沉淀全局结构 |

---

## 六，走出 TSP：三大工业级应用场景与算法选型边界

掌握了 TSP 上的构造图框架后，把蚁群算法迁移到真实业务系统其实只需要回答三个建模问题：**顶点和边代表什么决策？禁忌表怎么拦住违规方案？启发因子 $\eta_{ij}$ 塞入什么业务先验？**

### 1. 物流配送与带容量车辆路径规划（CVRP / VRPTW）

京东，顺丰与冷链城配每天面临的**带容量约束车辆路径问题（Capacitated Vehicle Routing Problem，CVRP）**是 TSP 的直接工业升级版：中心仓库（顶点 $0$）有若干辆最大载重为 $W$ 的货车，需要为周边 $n$ 个客户点送货，每个客户点需求货量为 $q_i$（部分场景还附带硬收货时间窗 $[e_i, l_i]$），求总行驶里程与发车成本最低的多车回路集合。

- **构造图与禁忌表改造**：蚂蚁从仓库 $0$ 出发，随身多维护一个实时剩余载重 `rem_cap`（初始等于 $W$）。在挑选下一站时，除了过滤已送达客户外，还要动态过滤所有满足 $q_j > \text{rem\_cap}$（装不下）或赶过去会超时（违反时间窗）的客户。一旦当前剩余载重连任何一个未送达客户都塞不下，蚂蚁就**强制返回中心仓库 $0$ 补满容量**（仓库 $0$ 允许重入），原地开启下一辆车的子回路，直到所有客户全部清零。
- **启发因子改造**：不再单看 $1 / d_{ij}$，常融合 Clarke-Wright 节约值（合并两点顺路送货相比单独往返仓库省下的里程 $d_{i0} + d_{0j} - d_{ij}$）与时间窗紧迫度，让快到截止时间的顺路订单优先被抽中。

### 2. 通信网络自适应分组路由（AntNet）

:::photo right 36%

![红火蚁在倾斜木桥两侧形成高通量双向觅食与返巢分流通道（图源 Wikimedia Commons）](./images/swarm-aco-from-double-bridge-to-mmas/wiki-fire-ants-trail.jpg)

红火蚁在木质通道上自发形成双向高通量交通流。Di Caro 与 Dorigo 正是受此类动态分流启发设计了分组交换网自适应路由协议 AntNet（摄影：Stephen Ausmus，USDA ARS 公有领域）。

:::

在互联网分组交换路由器里，传统最短路路由协议（如基于 Dijkstra 的 OSPF）依赖全网定期广播链路状态，一旦某条主干光纤突发拥塞，静态距离最短的节点反而会排起长龙丢包。

1998 年 Gianni Di Caro 与 Marco Dorigo 提出的 **AntNet** 将蚁群变成了真正活在线上生产网里的分布式控制面：

- 每台路由器 $i$ 维护一张信息素路由表 $\mathcal{T}_i[d][n]$，记录“发往目的节点 $d$ 的数据包，下一跳交给邻居路由器 $n$ 的推荐概率”。
- 网络每隔几毫秒按真实业务流量分布异步发射极其轻量的探测控制包**“前向蚁（Forward Ant）”**。前向蚁与普通业务数据包排在同一个物理网卡队列里转发，沿途在包头栈里忠实记下经过每跳路由器的真实毫秒级排队耗时。
- 一旦前向蚁抵达目的节点 $d$，立刻调转方向化身走高优先级控制通道的**“后向蚁（Backward Ant）”**，沿原路倒退回源点。每退回一台路由器，就拿刚测出来的端到端鲜活时延与本地历史统计均值做比对：如果这条路畅通飞快，就大幅调高对应下一跳端口的信息素概率，反之如果刚刚遭遇拥塞排队，概率当场下调，后续业务流量毫秒级自动分流到空闲旁路。

### 3. 仓储 AGV 多机避障与车间作业调度（JSP）

- **车间作业调度（Job-Shop Scheduling）**：将“工序先后依赖 + 同台机床互斥占用”画成析取图（Disjunctive Graph），蚂蚁每一步从当前所有前置工序已就绪的候选工序集合里按 $\tau \cdot \eta^\beta$ 排定加工次序（$\eta$ 取最短加工时间 SPT 或最长剩余工期 MWKR 启发规则），走完即得一张无死锁甘特图，按最大完工时间 $C_{\max}$ 的倒数更新信息素。
- **多 AGV 动态栅格/拓扑规划**：在大型电商无人仓里，当场地临时堆放托盘或窄巷道出现多车对向会车拥堵时，将转向角惩罚（直行优于 90 度急转）与终点欧氏距离倒数写入 $\eta_{ij}$，再借局部信息素磨损天然把多台同向 AGV 疏导到相邻平行巷道。

### 4. 工程选型清醒指南：什么时候不该用蚁群算法？

初学群智能最容易犯的工程通病，是拿着蚁群算法到处硬套**本来存在快速精确算法**的简单问题（比如在静态二维空网格上拿 50 只蚂蚁跑 100 轮去求单起点 `A` 到单终点 `B` 的最短路）。把本系列学过的精确搜索与蚁群算法放在同一张坐标系下，工程选型边界其实非常分明：

| 问题结构与工程约束 | 首选推荐算法 | 为什么选它（与不选另一方的原因） |
| :--- | :--- | :--- |
| **静态图单起点到单终点最短路**（地图导航，单机网格寻路） | **Dijkstra / A\*** | 边权非负且具一致性启发函数时，A\* 在多项式时间内**一次遍历精确返回最优解**。用蚁群跑几百轮既慢十几倍又不保最优，纯属误用 |
| **中小规模精确组合优化**（$n \le 20$ 指派，小规模排班，需严格最优证书） | **最佳优先分支限界 / 整数线性规划（MILP）** | 状态树配合紧下界可在毫秒到秒级剪掉 $99\%$ 分支并给出数学最优证明 |
| **大规模 NP-hard 离散组合爆炸**（$n \ge 40$ 的 TSP，多车带时间窗 VRP，复杂车间调度 JSP） | **MMAS / ACS（工业界常挂载 2-opt / 3-opt 局部搜索）** | 精确搜索状态树彻底撑爆内存与时间上限，而蚁群能在百毫秒至数秒内稳定给出误差 $< 1\%$ 乃至 $0\%$ 的高质量可行解 |
| **去中心化，拓扑与负载高频剧变的在线网络**（自组网 MANET，动态流量路由） | **AntNet 类在线蚁群协议** | 不需要任何中心节点汇总全网快照，前向/后向探测包天然适应链路断连与毫秒级拥塞漂移 |

> [!TIP]
> **工业刷榜黄金组合（ACO + Local Search）**：在真实运筹优化竞赛与工业求解器中，极少让蚂蚁单打独斗去抠最后那 $0.5\%$ 的局部交叉边。标准工程套路是**“MMAS 负责宏观全局骨架探索 + `2-opt` / `3-opt` / Lin-Kernighan 负责局部边交换抛光”**：每轮仅对本轮最优蚂蚁走出的回路做一次毫秒级 `2-opt` 消除局部交叉，再把抛光后的低路长喂回信息素矩阵，几百城乃至上千城规模也能迅速逼近理论下界。

---

## 小结与下一篇预告

回望从 1989 年布鲁塞尔实验室里那座 15 厘米长的塑料双桥，到 2000 年在柏林 52 城完全图上精准命中 `7542` 全局最优解的 MMAS，蚁群算法之所以能成为群智能领域的开山经典，靠的是把四个看似简单的部件严丝合缝地拧成了一个自组织动力学系统：

1. **问题离散化为构造图 + 禁忌表**：保证每只盲眼算子每一步都在合法解流形上推进。
2. **先验局部可见度 $\eta_{ij}^\beta$ 与后验群体记忆 $\tau_{ij}^\alpha$ 幂乘积融合**：兼顾冷启动方向感与跨轮次经验沉淀。
3. **全局回路延迟回传（Ant-Cycle）+ 周期性挥发 $\rho$**：既把全局目标函数拆解到局部边，又防止像真实蚂蚁那样被过往长桥永久锁死。
4. **局部磨损（ACS）或上下界钳制 $[\tau_{\min}, \tau_{\max}]$（MMAS）**：在工程尺度上驯服正反馈失控，守住探索与利用的动态平衡。

不过，请留意蚁群算法得以运转的一个隐含前提：**待求解的问题必须能拆成有限个离散决策步（选城市，选工序，选下一跳端口），好让信息素有所附着**。

倘若今天摆在面前的不是离散城市排列，而是在连续实数空间 $\mathbb{R}^d$ 里寻找一个未知复杂非凸函数 $f(\mathbf{x})$ 的全局极小值点（比如校准物理仿真器参数，整定 PID 控制器增益，或者优化天线阵列连续相位），连“边”和“顶点”都不复存在，群智能又该如何登场？

1995 年，社会心理学家 James Kennedy 与电气工程师 Russell Eberhart 把目光从地面的蚁穴移向了天空盘旋觅食的鸟群，用极其精炼的“个体历史最优 + 群体历史最优”速度向量迭代给出了答案。下一篇**《群智能算法（其二）：粒子群算法（PSO）》**，我们继续沿着历史与数学推导走进连续空间里的群体寻优。

---

### 参考资料

1. Grassé, P.-P. (1959). *La reconstruction du nid et les coordinations interindividuelles chez Bellicositermes natalensis et Cubitermes sp. La théorie de la stigmergie*. Insectes Sociaux, 6(1), 41–80.
2. Goss, S., Aron, S., Deneubourg, J.-L., & Pasteels, J. M. (1989). *Self-organized shortcuts in the Argentine ant*. Naturwissenschaften, 76(12), 579–581.
3. Dorigo, M., Maniezzo, V., & Colorni, A. (1996). *Ant system: optimization by a colony of cooperating agents*. IEEE Transactions on Systems, Man, and Cybernetics, Part B, 26(1), 29–41.
4. Dorigo, M., & Gambardella, L. M. (1997). *Ant colony system: a cooperative learning approach to the traveling salesman problem*. IEEE Transactions on Evolutionary Computation, 1(1), 53–66.
5. Stützle, T., & Hoos, H. H. (2000). *MAX–MIN Ant System*. Future Generation Computer Systems, 16(8), 889–914.
6. Dorigo, M., & Stützle, T. (2004). *Ant Colony Optimization*. MIT Press.
7. Dorigo, M. (2007). [Ant colony optimization](http://www.scholarpedia.org/article/Ant_colony_optimization). *Scholarpedia*, 2(3):1461.
