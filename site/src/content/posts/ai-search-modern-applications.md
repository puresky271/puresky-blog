---
title: '经典AI搜索算法（其三）：深度学习时代，搜索去哪儿了？'
description: '前三篇从迷宫 A* 讲到博弈 MCTS 与组合优化分支限界，这一篇把视线拉回真实世界与当下 AI：沿着 A*、Alpha-Beta、MCTS 与贪心图搜索四条谱系，拆解它们在火星车与自动驾驶、AlphaZero 与 MuZero、科学发现、大模型测试时计算及向量数据库 HNSW 中的具体形态。'
pubDate: 2026-12-05
category: technology
tags: ['AI 搜索', '启发式搜索', '蒙特卡洛树搜索', '推理模型', '检索', '强化学习']
series: '经典AI搜索算法'
seriesOrder: 4
subcategory: 'before-learning-ai'
---

走完前面三篇，我们已经把经典搜索的骨架摸了一遍：[其零篇](/posts/ai-search-formulation-to-astar/)从状态空间五元组走到 A\*，[其一篇](/posts/ai-search-minimax-to-mcts/)把对手放进棋盘讲了 Minimax、Alpha-Beta 与 MCTS，[其二篇](/posts/b5-optimal-task-assignment-bnb/)则在 4 人 3 任务的费用矩阵上拆解了分支限界与树上 A\* 的同构关系。

但写到这里，一个绕不开的问题自然会冒出来：**在 Transformer、扩散模型和大语言模型铺天盖地的今天，这些诞生于上世纪五六十年代的搜索算法，是不是早就退化成教科书里的历史遗迹了？**

恰恰相反。过去十年里，AI 领域最硬核的几次突破——从击败世界冠军的 AlphaGo，到改写 LLVM 标准库的 AlphaDev，从在火星砾石堆里自主绕障的毅力号，到用测试时算力（Test-Time Compute）冲击奥赛题的推理大模型，再到撑起 RAG 语义检索的向量数据库——底层全部挂着搜索算法的血脉。

真正发生变化的不是“要不要搜索”，而是**搜索里最难手写的那两块——启发式函数 $h(n)$ 与状态估值 $V(s)$——被神经网络接管了**。作为“经典AI搜索算法”系列的收官篇，我们沿着前几篇建立的算法谱系，看一看这几颗经典内核在现代 AI 里长成了什么模样。

<svg viewBox="0 0 760 318" width="100%" role="img" aria-label="经典搜索算法向现代 AI 应用演化的四条谱系对照图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<defs>
<marker id="evo-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--line-strong)"/></marker>
<marker id="evo-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--accent)"/></marker>
</defs>
<text x="95" y="20" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">经典搜索内核</text>
<text x="335" y="20" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">关键改造</text>
<text x="615" y="20" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">现代 AI 落地形态</text>
<line x1="16" y1="32" x2="744" y2="32" style="stroke:var(--line);stroke-width:1"/>

<rect x="20" y="52" width="150" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="95" y="71" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">A* 启发式搜索</text>
<text x="95" y="87" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">g(n) + h(n) 最优路径</text>
<line x1="172" y1="74" x2="236" y2="74" style="stroke:var(--accent);stroke-width:1.7" marker-end="url(#evo-acc)"/>
<text x="335" y="70" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">增量重规划 / 运动学连续化</text>
<text x="335" y="87" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">AND-OR 树 + 神经代价估计</text>
<line x1="436" y1="74" x2="492" y2="74" style="stroke:var(--line-strong);stroke-width:1.6" marker-end="url(#evo-arr)"/>
<rect x="496" y="52" width="240" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="616" y="71" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">Field D* / Hybrid A* / Retro*</text>
<text x="616" y="87" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">火星车、自动驾驶、化学逆合成</text>

<rect x="20" y="118" width="150" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="95" y="137" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">Alpha-Beta / MCTS</text>
<text x="95" y="153" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">博弈剪枝与 UCB1 建树</text>
<line x1="172" y1="140" x2="236" y2="140" style="stroke:var(--accent);stroke-width:1.7" marker-end="url(#evo-acc)"/>
<text x="335" y="136" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">策略先验 + 价值头 (PUCT)</text>
<text x="335" y="153" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">隐空间学习动力学世界模型</text>
<line x1="436" y1="140" x2="492" y2="140" style="stroke:var(--line-strong);stroke-width:1.6" marker-end="url(#evo-arr)"/>
<rect x="496" y="118" width="240" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="616" y="137" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">AlphaZero / MuZero / AlphaDev</text>
<text x="616" y="153" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">棋类规划、矩阵乘法与汇编优化</text>

<rect x="20" y="184" width="150" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="95" y="203" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">BFS / DFS / 束搜索</text>
<text x="95" y="219" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">受限宽度的多步前瞻</text>
<line x1="172" y1="206" x2="236" y2="206" style="stroke:var(--accent);stroke-width:1.7" marker-end="url(#evo-acc)"/>
<text x="335" y="202" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">步骤级验证器 / 形式化引擎</text>
<text x="335" y="219" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">或用 RL 内化为隐式回溯链</text>
<line x1="436" y1="206" x2="492" y2="206" style="stroke:var(--line-strong);stroke-width:1.6" marker-end="url(#evo-arr)"/>
<rect x="496" y="184" width="240" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="616" y="203" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">ToT / AlphaProof / 推理大模型</text>
<text x="616" y="219" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">测试时计算、Lean 证明与长思维链</text>

<rect x="20" y="250" width="150" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="95" y="269" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--fg)">GBFS 贪心图搜索</text>
<text x="95" y="285" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">只看局部距离快速逼近</text>
<line x1="172" y1="272" x2="236" y2="272" style="stroke:var(--accent);stroke-width:1.7" marker-end="url(#evo-acc)"/>
<text x="335" y="268" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg)">分层小世界跳表 + 底层束搜索</text>
<text x="335" y="285" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">高维空间近似 O(log N) 路由</text>
<line x1="436" y1="272" x2="492" y2="272" style="stroke:var(--line-strong);stroke-width:1.6" marker-end="url(#evo-arr)"/>
<rect x="496" y="250" width="240" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="616" y="269" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">HNSW 向量图索引</text>
<text x="616" y="285" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">现代向量数据库与 RAG 语义检索</text>
</svg>

---

## 一，A\* 的物理延伸：从 Shakey 机器人到火星车与自动驾驶

很多教材把 A\* 讲成一道纯粹的网格最短路题，其实 A\* 打从出生那天起就是为了**真实物理世界里的移动机器人**而写的。

### 1. 历史起点：1968 年的 Shakey 机器人

1966 年至 1972 年间，斯坦福研究所（SRI）造出了世界上第一台能够自主感知环境并规划行动的通用移动机器人 **Shakey**（因为底盘沉重、一动起来就剧烈晃动而得名）。Shakey 需要在摆满箱子和隔墙的房间里自己算出从 A 点推箱子或移动到 B 点的路线。当时摆在团队面前的是两难局面：Dijkstra 保证最短路但展开节点太多，在那个年代的计算机上慢到没法动；纯粹的贪心启发式够快，却经常绕远路。

1968 年，Peter Hart、Nils Nilsson 与 Bertram Raphael 正式发表了 A\* 算法，把已走代价 $g(n)$ 与可采纳启发式 $h(n)$ 合在一起，第一次在数学上同时保住了**最优性**与**极小展开量**。今天每一部手机里的地图导航、每一款 3A 游戏里的 NPC 寻路，源头都在这台晃晃悠悠的机器人身上。

![SRI Shakey 机器人结构标注原照（约 1969–1972 年）：顶部无线电天线连接外部主机，中部装有电视摄像头与光学测距仪，底部是防撞触须与驱动轮；A* 算法正是为它的自主路径规划而生（来源：SRI / Wikimedia Commons, CC BY-SA 3.0）](./images/ai-search-modern-applications/shakey-robot-sri.jpg)

但把 A\* 搬出实验室放进户外真实世界，很快会撞上两堵硬墙：**地图会变**，以及**车子不能原地直角拐弯**。

### 2. 火星车与 Field D\*：在未知砾石堆里“边开边算”

地火之间的无线电单程通信延迟在几分钟到二十多分钟之间，地面控制员不可能拿着手柄实时遥控火星车。NASA 喷气推进实验室（JPL）为火星车打造了机载自主导航系统 **AutoNav**。

这里第一个难题是**环境部分可观测**：火星车只能看清眼前双目导航相机拍到的几十米范围，每往前开几米，立体视觉就会重建出新的三维高程图，发现原先以为平坦的地方其实卧着一块锋利岩石或松软沙坑。如果每发现一块石头就从头跑一遍 A\*，星载抗辐射处理器的算力根本吃不消。

为此，搜索算法演化出了**增量重规划**一支：Sven Koenig 与 Maxim Likhachev 提出的 **D\* Lite** 允许在边权更新后，只局部修复受影响区域的代价估计，而不推倒整棵搜索树；随后 David Ferguson 与 Anthony Stentz 在此基础上提出 **Field D\***，通过在网格单元边界上做线性插值，打破了经典网格 A\* 只能沿 $45^\circ$ 或 $90^\circ$ 折线行走的限制，直接规划出任意角度的平滑路径。

在 2021 年着陆杰泽罗陨石坑的 **毅力号（Perseverance）** 上，新一代 AutoNav 配合专用视觉协处理器，把这套增量启发式规划做到了“边开边算（thinking while driving）”——前代好奇号必须停下拍照、算完再走，而毅力号可以在车轮不停转的情况下实时避开密集巨石群。

![NASA/JPL 毅力号火星车自主规划轨迹可视化（PIA26646）：白色网格为机载立体视觉实时重建的火星地形高程面，车体前方展开的深色曲线簇为规划器评估的候选行驶弧线（来源：NASA/JPL-Caltech, Public Domain）](./images/ai-search-modern-applications/mars-perseverance-ai-planned-drive.png)

### 3. 自动驾驶与 Hybrid A\*：把方向盘转角塞进状态空间

如果把搜索放到城市道路和地下停车场，标准网格 A\* 还会遇到第二个硬伤：**非完整运动学约束（Non-holonomic Constraints）**。汽车有最小转弯半径，不能像扫地机器人那样原地旋转 $90^\circ$，也不能横着平移。

2007 年 DARPA 城市挑战赛上，斯坦福车队的无人车 *Junior*（Dmitri Dolgov、Sebastian Thrun 等人）提出了至今仍在自动驾驶低速泊车与非结构化场景广泛使用的 **Hybrid A\***。它的设计非常优雅：

1. **连续状态 + 离散去重**：节点里保存的是连续三维位姿 $(x, y, \theta)$（横纵坐标与车头朝向），每一步展开不是向上下左右挪一格，而是按车辆自行车模型模拟几个离散方向盘转角（左满舵、直行、右满舵，含前进与倒车）向前积分一小段圆弧；同时把 $(x, y, \theta)$ 映射到粗粒度三维网格里做 `explored` 去重，防止搜索树爆炸。
2. **双启发式取最大值**：单靠直线距离会撞墙，单靠二维避障最短路又会忽略车头朝向（比如车尾贴墙必须先倒车调头）。Hybrid A\* 同时计算两项可采纳下界并取最大值：

$$
h(x, y, \theta) = \max\Big(h_{\text{RS}}(x, y, \theta),\; h_{\text{2D-obs}}(x, y)\Big)
$$

其中 $h_{\text{RS}}$ 是忽略障碍物但严格满足最小转弯半径的 Reeds-Shepp 曲线最短长度，$h_{\text{2D-obs}}$ 是忽略车头朝向、在二维障碍物栅格上跑出来的最短路长度。两个可采纳下界取 $\max$ 依然保持可采纳性，却把绝大多数死胡同提前挡在了队列之外。

> [!TIP]
> 当维度继续飙升——比如 6 自由度或 7 自由度的机械臂，哪怕每个关节只离散成 20 格，状态空间也是 $20^7 = 1.28 \times 10^9$——确定性网格 A\* 会彻底失灵。此时机器人规划转向基于概率采样的树搜索，代表算法是 **RRT\***（Karaman & Frazzoli, 2011）：在连续构型空间里随机撒点拉树，并不断对邻域节点做重连（rewire）压缩路径代价，以牺牲确定性换取高维空间的**渐近最优性**。

---

## 二，对抗搜索的范式跃迁：从深蓝的硬件剪枝到 AlphaZero 与 MuZero

如果说 A\* 在物理世界里是靠改造**状态表示**活下来的，那么[其一篇](/posts/ai-search-minimax-to-mcts/)讲过的博弈搜索，在现代 AI 里经历的是一场彻底的**估值革命**。

### 1. 历史巅峰：1997 年深蓝的 Alpha-Beta 算力美学

1997 年 5 月，IBM 的 **深蓝（Deep Blue）** 在六局标准赛制中以 3.5 比 2.5 击败国际象棋世界冠军加里·卡斯帕罗夫。这是符号主义经典搜索最耀眼的一座里程碑。

深蓝的算法内核正是我们在其一篇手算过的 **Alpha-Beta 剪枝**，配以迭代加深、置换表与奇异扩展（Singular Extensions）。为了让剪枝跑出恐怖深度，IBM 团队（许峰雄、Murray Campbell、Joseph Hoane 等人）在 RS/6000 SP 超级计算机里塞进了 30 颗 PowerPC 处理器和 **480 块定制 VLSI 国际象棋专用芯片**，使深蓝在常规局面下每秒能够评估约 **2 亿个棋局位置**，常规搜索深度达 12 层以上，在复杂兑子战术中甚至能延伸到 40 层。

![陈列于计算机历史博物馆的 IBM Deep Blue RS/6000 SP 机柜：内部搭载 480 块定制国际象棋芯片，把 Alpha-Beta 剪枝与手工特征评估推向了硬件算力的极致（来源：Jim Gardner / Wikimedia Commons, CC BY 2.0）](./images/ai-search-modern-applications/ibm-deep-blue-1997.jpg)

但深蓝的胜利同时也暴露了这条路线的天花板：它的静态评估函数包含数千项由人类特级大师与工程师反复手调的权重（子力价值、兵型结构、王的安全性、开放线控制）。一旦换到分支因子约 $250$、局面胜负高度依赖全局厚薄与大场感觉的**围棋**，手工估值和 Alpha-Beta 瞬间集体哑火。

### 2. AlphaGo 与 PUCT：神经网络接管宽度与深度

2016 年 3 月，DeepMind 的 **AlphaGo** 以 4 比 1 击败李世石，靠的不是抛弃搜索、让神经网络一步直出落子，而是把深度神经网络嵌进了蒙特卡洛树搜索（MCTS）的骨架里：

- **策略网络（Policy Network）** $P(s, a)$ 负责压缩搜索**宽度**：面对两百多个合法落子点，先给出每个点的先验概率，让搜索把算力集中在最有希望的少数候选着法上。
- **价值网络（Value Network）** $V_\theta(s)$ 负责压缩搜索**深度**：不再需要每一步都随机模拟（Rollout）到终局数子，直接预测当前盘面胜率。

对应到选择公式上，AlphaGo / AlphaZero 把其一篇里的经典 UCB1 改写成了 **PUCT（Polynomial Upper Confidence Trees）**：

$$
a_t = \arg\max_a \left( Q(s, a) + c_{\text{puct}} \cdot P(s, a) \cdot \frac{\sqrt{\sum_b N(s, b)}}{1 + N(s, a)} \right)
$$

第一项 $Q(s, a)$ 是历史模拟平均胜率（利用），第二项用神经网络给出的先验概率 $P(s, a)$ 加权探索项：访问次数 $N(s, a)$ 越少、网络直觉越看好的着法，越优先被展开；随着搜索深入，实际推演结果 $Q(s, a)$ 会逐渐压过初始直觉 $P(s, a)$。

这也是为什么 2016 年第四局李世石下出著名的**第 78 手“神之一手”**（白 78 挖）后，棋局出现了极具戏剧性的一幕：这一手在 AlphaGo 策略网络里的先验概率低于万分之一，几乎没有进入前期的搜索视野；等白 78 真正落盘、AlphaGo 被迫展开这一分支后，价值网络一度误判形势，直到十余手之后搜索树才反应过来大势已去。这恰恰说明：**纯直觉会有盲区，而搜索存在的意义就是不断用推演去校验和修正直觉。**

![2016 年李世石（白）对阵 AlphaGo（黑）第四局完整棋谱：白 78 手（J11 处）落在策略网络几乎忽略的低先验区域，成为人类棋手在五番棋中唯一扳回一局的转折点（来源：Wikimedia Commons, CC BY-SA 4.0）](./images/ai-search-modern-applications/alphago-match-2016.jpg)

### 3. 从 AlphaZero 到 MuZero：连转移规则都自己学出来

AlphaGo 之后，DeepMind 用两篇论文把“神经 + 搜索”推向了更彻底的通用化：

| 代表系统 | 发表年份与期刊 | 是否需要人类棋谱 | 是否需要环境规则 $\text{RESULT}(s,a)$ | 核心演进 |
| :--- | :---: | :---: | :---: | :--- |
| **Deep Blue** | 1997（IBM） | 开局库/手工特征 | 需要 | Alpha-Beta + 定制 VLSI 硬件剪枝 |
| **AlphaGo** | 2016（*Nature*） | 需要（监督预训练） | 需要 | 策略网络 + 价值网络嵌入 MCTS（PUCT） |
| **AlphaZero** | 2017/2018（*Science*） | **不需要**（纯自对弈） | 需要 | 单一双头网络从零自举，通吃围棋、国象与将棋 |
| **MuZero** | 2020（*Nature*） | **不需要** | **不需要**（学隐式模型） | 在隐空间里学出动力学模型再做 MCTS，横跨棋类与 Atari 视频游戏 |

**MuZero** 的跨度尤其值得停下来看一眼。回想其零篇的搜索五元组，过去所有搜索算法都有一个铁前提：**你必须先拿到精确的转移模型 $\text{RESULT}(s, a)$**——走完这一步，棋盘变成什么样，程序必须算得一清二楚。可现实世界里（视频帧、供应链、金融市场、物理操控），没人给你写好一套无误差的模拟器。

MuZero 的解法是：**既然规则太复杂，那就只学跟规划有关的隐空间动力学**。它用三个子网络支撑 MCTS：表征函数把原始观测压成隐状态 $s^0$；动力学函数 $g_\theta(s^{k-1}, a^k) \to (r^k, s^k)$ 预测在隐空间里执行动作 $a^k$ 后的即时奖励与下一隐状态；预测函数输出策略和价值。搜索树完全长在神经网络捏出来的隐状态空间里，却照样在围棋、国际象棋、将棋和 57 款 Atari 游戏上追平甚至刷新了当时的顶尖成绩。

---

## 三，科学发现与数学证明：把创造力翻译成搜索树

很多人以为搜索只适合“规则死板的游戏”，可近几年 **AI for Science** 领域最令人震撼的一批成果，恰恰是用搜索把“发现新算法”“证明奥数题”“设计药物合成路线”全部翻译成了**带形式化验证器的状态空间搜索**。

### 1. AlphaTensor 与 AlphaDev：在算子与汇编空间里搜出人类没见过的算法

- **AlphaTensor（*Nature*, 2022）**：矩阵乘法是图形学和深度学习的算力心脏。1969 年德国数学家 Volker Strassen 证明 $2 \times 2$ 矩阵只需要 7 次标量乘法（而不是朴素的 8 次），递归套用到 $4 \times 4$ 矩阵需要 **49 次乘法**，这个纪录保持了超过半个世纪。DeepMind 把矩阵乘法分解表述成了一个单人游戏 *TensorGame*：每一步选一组秩 1 张量消去目标张量，步数越少说明乘法次数越少。靠着改进版 AlphaZero 树搜索，AlphaTensor 在模 2 域上的 $4 \times 4$ 矩阵乘法里找到了仅需 **47 次乘法**的新算法，并在七十多种不同尺寸的矩阵上刷新了已知最优解。
- **AlphaDev（*Nature*, 2023）**：沿着同一思路，DeepMind 把目标直接拉到了计算机底层——**寻找更短的 x86 汇编排序指令序列**。状态是当前 CPU 寄存器和内存内容，动作是追加一条合法汇编指令（如 `mov`、`cmp`、`cmovg`），奖励由两项组成：算法正确性（通过全部输入排列测试）+ 指令延迟。AlphaDev 用 AlphaZero 搜索发现了人类工程师从未写出的无分支条件移动组合，将 3 元素排序（`sort3`）和 5 元素排序（`sort5`）的指令数进一步压短。这套序列被正式合入 **LLVM libc++ 标准排序库**后，短序列排序提速最高达 **70%**，超过 25 万元素的超长序列（因为递归到底层会海量调用小数组排序）也获得了约 **1.7%** 的全局加速。

### 2. AlphaProof 与 AlphaGeometry 2：神经直觉配符号搜索拿下 IMO 银牌

2024 年 7 月，DeepMind 宣布其数学推理系统在 **2024 年国际数学奥林匹克（IMO）** 的 6 道正式竞赛题中拿到 **28 / 42 分**（仅比当年金牌线 29 分低 1 分），成为首个达到 IMO 银牌水准的 AI 系统。它的内部结构完美诠释了“神经 + 搜索”的分工：

- **AlphaProof** 负责代数与数论题：它把微调后的 Gemini 语言模型接入 AlphaZero 风格的强化学习树搜索，但每一步动作不是棋盘落子，而是一条 **Lean 形式化证明策略（tactic）**。Lean 编译器充当零误差的裁判——只要证明步骤有哪怕一丝逻辑跳跃，编译器就会直接拒绝；一旦通过，树搜索就把这条经过数学铁证的轨迹反馈回去继续强化语言模型。
- **AlphaGeometry 2** 负责几何题：纯符号引擎擅长按定理做穷尽演绎，却不知道该在图上**添哪一条辅助线**；纯语言模型擅长猜辅助线，却极易在十几步推导里产生幻觉。AlphaGeometry 2 让神经语言模型只负责提议关键辅助点/辅助线，随后把局面交给高效的符号演绎与代数推理引擎（DDAR）做确定性搜索闭环——2024 年 IMO 第四题（几何题），这套神经-符号系统在 **19 秒**内就给出了完整证明。

### 3. Retro\*：把化学逆合成变成神经引导的 AND-OR 树 A\*

在药物研发中，化学家拿到一个目标分子后，需要倒推出一条由“市售廉价原料”经过若干步已知化学反应合成出目标分子的路线，这叫**逆合成规划（Retrosynthesis Planning）**。

如果把分子看作状态、把逆向化学反应看作动作，这里的状态空间不是普通图，而是一棵 **AND-OR 树**：
- 对一个目标分子，可能有多种不同的反应路线可以合成它，只要**任选一条**成功即可（**OR 节点**）；
- 但某一步反应往往需要同时用到两三种前体原料，这些前体**必须全部**能被合成或直接买到（**AND 节点**）。

Chen 等人在 ICML 2020 提出的 **Retro\*** 直接把 A\* 的思想搬进了这棵 AND-OR 树：用单步逆合成神经网络提议候选化学反应，再用一个价值神经网络估计每个中间分子的最低剩余合成代价（充当 $h(n)$），按照 $f = g + h$ 的最佳优先顺序展开最有希望的反应节点。

![Retro*（Chen et al., ICML 2020）在有机化学逆合成任务中搜出的一条真实多步合成路线：从左上角目标药物分子出发，经由神经引导 A* 的 AND-OR 树展开，逐步拆解为全部可市售的廉价前体原料（来源：arXiv:2006.15820）](./images/ai-search-modern-applications/retrostar-2020-synthesis-route.png)

---

## 四，大模型时代的搜索回归：从 Beam Search 到测试时计算

聊到大语言模型（LLM），一个很常见的误解是：“Transformer 只是在做下一个 Token 的概率采样，跟搜索没什么关系。”如果你把视角拉远一点，会发现搜索在大模型里经历了**从 Token 级解码、到显式思维树、再到内化隐式搜索**的三重演变。

### 1. Token 级起点：Beam Search（束搜索）

给定提示词 $x$，自回归语言模型要生成一段最优输出序列 $y = (y_1, y_2, \dots, y_T)$，目标是最大化联合对数概率：

$$
y^* = \arg\max_y \sum_{t=1}^{T} \log P_\theta(y_t \mid x, y_{<t})
$$

如果把词表大小 $|V|$（通常在 $3 \times 10^4$ 到 $1.5 \times 10^5$ 之间）当作分支因子，整棵生成树大到无法遍历。最偷懒的**贪心解码（Greedy Decoding）**每一步只挑概率最高的 1 个 Token，本质上是深度优先且不回头的单路贪心，很容易因为前面多选了一个高频词而把整句话带进死胡同。

**Beam Search（束搜索）**给了一个极简的折中：按层做广度优先展开，但**强行把每层的 Frontier 容量截断为常数 $B$（束宽，Beam Width）**，只保留累计对数概率最高的 $B$ 条部分序列继续往后展开。过去十几年里，神经机器翻译、语音识别与图像字幕生成几乎清一色站在 Beam Search 的肩膀上。

### 2. 思维级显式搜索：Tree of Thoughts 与测试时计算扩展律

进入 GPT-4 时代后，研究者发现：在数学、逻辑和规划任务上，按“单个 Token”做束搜索粒度太细了，人类思考不是在纠结下一个字怎么写，而是在**比较几条不同的解题思路，走不通就退回分叉口重来**。

2023 年，普林斯顿与 DeepMind 的研究者提出 **Tree of Thoughts（ToT, Yao et al., 2023）**，直接把其零篇的经典搜索框架套在了大模型推理之上：
- **状态**：已经写出的部分解题思路；
- **动作展开**：让 LLM 针对当前状态并行提出 $k$ 个候选的下一步“想法（thought）”；
- **启发式评估**：让 LLM 自己给每个候选状态打分（`sure / maybe / impossible`）或投票；
- **搜索引擎**：外层套上最朴素的 **BFS（保留 Top-$b$ 个候选状态）** 或 **DFS（遇到死路就剪枝回溯）**。

在经典的 **24 点（Game of 24）** 算术推理基准上，GPT-4 用标准思维链（CoT）一次生成的成功率只有 **4%**，换成 Tree of Thoughts 后直接跳升到了 **74%**。

![Tree of Thoughts（Yao et al., NeurIPS 2023）示意图：对比单步直出（IO）、线性思维链（CoT）、多路采样投票（CoT-SC）与允许前瞻估值和回溯剪枝的思维树搜索（ToT）（来源：arXiv:2305.10601 Figure 1）](./images/ai-search-modern-applications/tot-2023-framework.png)

2024 年 8 月，UC Berkeley 与 Google DeepMind 的 **Snell 等人**发表了影响深远的论文 *Scaling LLM Test-Time Compute Optimally*（`arXiv:2408.03314`），系统研究了**测试时计算（Test-Time Compute）**的扩展规律：在 MATH 数学竞赛数据集上，如果配上一个给中间步骤打分的过程奖励模型（PRM, Process Reward Model），并在推理阶段执行 **PRM 引导的束搜索（Beam Search）、前瞻搜索（Lookahead Search）** 或迭代自我修正（Revisions），小参数模型在额外推理算力加持下，能够在简单与中等难度题上反超参数量高达 14 倍的预训练大模型。

![Snell et al.（2024）对比测试时计算（Revisions 自我修正与 PRM Search 验证器树搜索，实线）与扩大预训练参数量（星标）在 MATH 1–5 级难度题上的准确率：在多数难度区间，推理期搜索的算力性价比明显优于单纯堆大基础模型（来源：arXiv:2408.03314）](./images/ai-search-modern-applications/snell-2024-test-time-compute.png)

### 3. 辩证转折：为什么 DeepSeek-R1 放弃了显式 MCTS，转向“隐式搜索”？

如果故事停在上面，听起来好像“给所有大模型外挂一个 MCTS 就能解决一切”。但工程与科研的真实演进远比口号深刻。

2025 年初发表的 **DeepSeek-R1** 论文（`arXiv:2501.12948`）在专门的一节 **4.2 节（Unsuccessful Attempts，失败尝试）** 里，非常坦诚地复盘了团队为什么最终**没有**在强化学习训练中采用 PRM + MCTS：

1. **自由文本的“动作粒度”无法定义**：围棋里落一子就是一步，Lean 里一条策略就是一步；但在自然语言推理里，一句话算一步还是一个公式算一步？粒度切不准，过程奖励模型（PRM）就很难准确标定对错，且极易被策略模型钻空子（Reward Hacking）。
2. **Token 搜索空间指数爆炸**：相比棋盘上几十到几百个合法动作，语言模型的动作空间大出几个数量级；即使人为限制每个节点的分支数，训练期靠 MCTS 自举也会陷入局部最优与算力雪崩。

因此，从 OpenAI o1/o3 到 DeepSeek-R1，当代推理大模型走出了一条极具启发性的新路线：**把显式树搜索“内化”进模型权重里**。通过在可自动验证的数学与代码题上做大规模基于结果的强化学习（Outcome-based RL），模型在单一的线性长思维链（Long CoT）内部，自发涌现出了**试探、自我怀疑、推翻重算、回溯验算**等行为——从外部看它只吐出一条文本流，从拓扑上看，这条文本流其实就是**把一棵 DFS 回溯搜索树的遍历轨迹线性序列化了出来**。

> [!NOTE]
> 这并不意味着显式搜索在 LLM 时代退休了。恰恰相反，**边界变得更清晰了**：在开放自由文本里，模型内化的隐式搜索更灵活、扩展性更好；而在**具备外部硬验证器**的场景（如代码 Agent 跑单元测试、形式化定理证明调用 Lean、SQL/工具调用沙盒），把长思维链推理模型与外部显式搜索/多分支验证结合，依然能稳定抬高解题上限。

---

## 五，被忽略的幕后功臣：向量数据库与 RAG 中的贪心图搜索（HNSW）

回看[其零篇](/posts/ai-search-formulation-to-astar/)，我们曾把 **GBFS（贪心最佳优先搜索）** 当作一个反面教材：它眼里只有到终点的估计距离 $h(n)$，完全不管已经走了多远 $g(n)$，所以既不保证最优解，也容易一头扎进死胡同。

但你每天在用的大模型知识库检索（RAG）、推荐系统召回、以图搜图，底层扛大梁的恰恰是贪心图搜索的现代化身——**HNSW（Hierarchical Navigable Small World，分层可导航小世界图）**。

### 1. 高维向量检索为什么非搜不可？

把一千万段文档用 Embedding 模型编码成 1536 维浮点数向量后，当用户提一个问题（编码成查询向量 $q$），系统必须在几十毫秒内找出与 $q$ 余弦相似度最高的 Top-$K$ 段文档。暴力全扫一遍（Brute Force）要做一千万次 1536 维内积，延迟根本无法接受；而传统空间划分树（如 KD-Tree）在维度超过 20 维后会遭遇“维度灾难”，退化成和全量扫描一样慢。

2016–2020 年间，Yu. A. Malkov 与 D. A. Yashunin 提出了 **HNSW**（`arXiv:1603.09320`，后发表于 *IEEE TPAMI 2020*）。它的天才之处在于把数据结构里的**概率跳表（Skip List）**搬进了高维近邻图：

- **第 0 层（Layer 0）**包含全部 $N$ 个数据向量，每个点只连向自己附近的若干近邻（短程边）；
- **越往上层，节点数按指数级衰减**（插入新节点时按几何分布随机决定它最高能出现在哪一层），因此顶层只剩极少数稀疏节点，它们之间的边天然是横跨整个向量空间的**长程高速路**。

![HNSW 分层近邻图搜索示意图：查询从最稀疏的顶层入口出发，靠贪心路由沿长程边大步逼近查询向量（红点），抵达局部极小后逐层下降，最终在全量稠密的 Layer 0 做精细邻域搜索（来源：Wikimedia Commons, CC BY 4.0）](./images/ai-search-modern-applications/hnsw-multilayer-graph.png)

### 2. 两段式搜索：高层纯贪心，底层束搜索

HNSW 的一次查询过程只有短短几行逻辑，一眼就能看出它和经典搜索的亲缘关系：

```text
function HNSW_SEARCH(query q, top_k K, beam_width efSearch):
    curr = entry_point at top_layer L
    # 阶段一：从顶层 L 降到第 1 层，每层只跑最轻量的纯贪心（束宽 = 1）
    for layer = L down to 1:
        curr = GREEDY_WALK(q, curr, layer)   # 只往离 q 更近的邻居跳，直到局部极小

    # 阶段二：落到全量稠密的 Layer 0，切换为宽度为 efSearch 的受限最佳优先搜索
    candidates = BEST_FIRST_BEAM_SEARCH(q, curr, layer=0, width=efSearch)
    return top K closest vectors in candidates
```

为什么经典 GBFS 怕掉进局部极小，HNSW 却能靠它在亿级向量上跑出超过 95% 的召回率和近似 $O(\log N)$ 的查询延迟？因为**顶层稀疏长边把“跨城赶路”和“小区找门牌”解耦了**——高层贪心负责用几步跳跃迅速落到目标所在的大致街区，到了 Layer 0 再放宽 Frontier 宽度（`efSearch`）做局部多路展开，把边界上的近邻一网打尽。今天从 FAISS、Milvus、Qdrant 到 pgvector，HNSW 几乎成了现代 AI 检索基础设施的默认索引。

---

## 六，终章收束：神经网络学直觉，搜索做推演

走到这里，开篇那个问题已经有了非常清晰的答案。把深度学习与经典搜索对立起来，是一种假二元对立。如果借用认知心理学里的双系统隐喻，现代顶尖 AI 系统几乎都在走向同一个收敛架构：**神经网络充当快思考的直觉（System 1），搜索算法充当慢思考的推演（System 2）**。

<svg viewBox="0 0 760 250" width="100%" role="img" aria-label="神经网络（直觉系统）与搜索算法（推演系统）双向协作闭环图" style="max-width:760px;height:auto;margin:1.25rem auto;display:block">
<defs>
<marker id="sys-acc" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--accent)"/></marker>
<marker id="sys-warn" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="160" y="22" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">神经网络（System 1 · 直觉与压缩）</text>
<text x="600" y="22" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">搜索算法（System 2 · 推演与校验）</text>
<line x1="16" y1="34" x2="744" y2="34" style="stroke:var(--line);stroke-width:1"/>
<rect x="28" y="54" width="264" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="160" y="73" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">策略先验 π(a|s) / 候选提议</text>
<text x="160" y="89" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">把庞大的分支因子压缩到少数高价值方向</text>
<rect x="28" y="114" width="264" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="160" y="133" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">价值估计 V(s) / 启发式 h(s)</text>
<text x="160" y="149" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">替代手工评估函数与高昂的终局随机模拟</text>
<rect x="28" y="174" width="264" height="44" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="160" y="193" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">表征与世界模型 f(s, a)</text>
<text x="160" y="209" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">把像素、文本与分子压成可度量、可推演的空间</text>
<rect x="468" y="54" width="264" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="600" y="73" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">多步前瞻展开（Lookahead）</text>
<text x="600" y="89" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">顺着动作树提前看见多步之后的后果与死胡同</text>
<rect x="468" y="114" width="264" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="600" y="133" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">规则 / 验证器约束与回溯剪枝</text>
<text x="600" y="149" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">用编译器、物理定律或上下界剔除幻觉与劣解</text>
<rect x="468" y="174" width="264" height="44" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="600" y="193" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--fg)">动态分配测试时算力</text>
<text x="600" y="209" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">简单题快答，难题多搜，把算力换决策上限</text>
<path d="M 296 98 C 350 82, 410 82, 464 98" fill="none" style="stroke:var(--accent);stroke-width:1.9" marker-end="url(#sys-acc)"/>
<text x="380" y="79" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--accent)">推理期：指导搜索剪枝</text>
<path d="M 464 172 C 410 188, 350 188, 296 172" fill="none" style="stroke:var(--warning);stroke-width:1.9" stroke-dasharray="5 3" marker-end="url(#sys-warn)"/>
<text x="380" y="199" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--warning)">训练期：将更优轨迹蒸馏回权重</text>
</svg>

把整个“经典AI搜索算法”系列四篇用到的经典内核，与它们在现代 AI 里的去向整理成一张总表：

| 经典内核 | 本系列出处 | 现代 AI 中的代表形态 | 神经网络 / 现代机制接管了什么 |
| :--- | :---: | :--- | :--- |
| **A\*** | [其零](/posts/ai-search-formulation-to-astar/) | Field D\*（火星车）、Hybrid A\*（自动驾驶）、Retro\*（化学逆合成） | 动态地形代价、运动学下界、神经反应代价启发式 $h_\theta$ |
| **GBFS（贪心最佳优先）** | [其零](/posts/ai-search-formulation-to-astar/) | HNSW 分层近邻图（RAG / 向量数据库） | Embedding 语义空间 + 概率跳表长程边克服局部极小 |
| **Minimax / Alpha-Beta** | [其一](/posts/ai-search-minimax-to-mcts/) | Deep Blue、现代引擎 Stockfish NNUE | 从纯手工特征评估演化为轻量高效神经网络（NNUE）估值 |
| **MCTS（UCB1 → PUCT）** | [其一](/posts/ai-search-minimax-to-mcts/) | AlphaGo / AlphaZero / MuZero、AlphaTensor / AlphaDev / AlphaProof | 策略先验、价值头、隐空间动力学世界模型与形式化验证器 |
| **BFS / DFS / 束搜索** | [其零](/posts/ai-search-formulation-to-astar/) | LLM Beam Search、Tree of Thoughts、PRM 束搜索、长思维链内化回溯 | LLM 自主提议思考步、PRM 步骤打分、RL 隐式化搜索行为 |
| **分支限界（B&B）** | [其二](/posts/b5-optimal-task-assignment-bnb/) | 工业级 MILP 求解器与神经分支策略（Learning to Branch） | 用图神经网络（GNN）学习更优的变量分支与剪枝次序 |

至此，“经典AI搜索算法”系列四篇全部完结。

回头看这个系列挂在“在正式学 AI 之前（`before-learning-ai`）”栏目下的初衷，一切都串起来了：我们从迷宫里的五元组和栈/队列出发，穿过对抗博弈与组合优化，最后落回到今天最前沿的大模型与科学发现。接下来真正走进神经网络、反向传播与深度学习时，你会带着一副更清醒的坐标去看待它——**神经网络并不是凭空推翻了经典计算机科学，它恰恰是在用数据与梯度，去填补经典搜索最渴望却最难手写的那一块直觉拼图。**

---

## 参考资料

1. Peter E. Hart, Nils J. Nilsson, Bertram Raphael (1968). *A Formal Basis for the Heuristic Determination of Minimum Cost Paths*. IEEE Transactions on Systems Science and Cybernetics, 4(2), 100-107. [SRI Shakey 与 A* 历史档案](https://en.wikipedia.org/wiki/Shakey_the_robot)
2. Dave Ferguson, Anthony Stentz (2006). *Using Interpolation to Improve Path Planning: The Field D* Algorithm*. Journal of Field Robotics, 23(2), 79-101. | NASA JPL Perseverance AutoNav：[Mars 2020 Perseverance Autonomous Navigation](https://www.jpl.nasa.gov/images/pia26646-visualizing-perseverances-ai-planned-drive-on-mars/)
3. Dmitri Dolgov, Sebastian Thrun, Michael Montemerlo, James Diebel (2010). *Path Planning for Autonomous Vehicles in Unknown Semi-structured Environments* (Hybrid A*). International Journal of Robotics Research, 29(5), 485-501.
4. Murray Campbell, A. Joseph Hoane Jr., Feng-hsiung Hsu (2002). *Deep Blue*. Artificial Intelligence, 134(1-2), 57-83.
5. David Silver et al. (2016 / 2018). *Mastering the game of Go with deep neural networks and tree search* (*Nature* 529) & *A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play* (*Science* 362).
6. Julian Schrittwieser et al. (2020). *Mastering Atari, Go, chess and shogi by planning with a learned model* (MuZero). *Nature*, 588, 604-609.
7. Alhussein Fawzi et al. (2022). *Discovering faster matrix multiplication algorithms with reinforcement learning* (AlphaTensor). *Nature*, 610, 47-53. | Daniel J. Mankowitz et al. (2023). *Faster sorting algorithms discovered using deep reinforcement learning* (AlphaDev). *Nature*, 618, 257-263.
8. Google DeepMind (2024). *AI achieves silver-medal standard solving International Mathematical Olympiad problems* (AlphaProof & AlphaGeometry 2). [DeepMind 官方博客](https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/)
9. Binghong Chen, Chengtao Li, Hanjun Dai, Le Song (2020). *Retro*: Learning Retrosynthetic Planning with Neural Guided A* Search*. ICML 2020. [arXiv:2006.15820](https://arxiv.org/abs/2006.15820)
10. Shunyu Yao et al. (2023). *Tree of Thoughts: Deliberate Problem Solving with Large Language Models*. NeurIPS 2023. [arXiv:2305.10601](https://arxiv.org/abs/2305.10601)
11. Charlie Snell, Jaehoon Lee, Kelvin Xu, Aviral Kumar (2024). *Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters*. [arXiv:2408.03314](https://arxiv.org/abs/2408.03314)
12. DeepSeek-AI (2025). *DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning* (Section 4.2: Unsuccessful Attempts). [arXiv:2501.12948](https://arxiv.org/abs/2501.12948)
13. Yu. A. Malkov, D. A. Yashunin (2018 / 2020). *Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs* (HNSW). IEEE TPAMI, 42(4), 824-836. [arXiv:1603.09320](https://arxiv.org/abs/1603.09320)
