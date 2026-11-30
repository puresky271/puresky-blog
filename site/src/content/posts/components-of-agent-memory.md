---
title: '智能体记忆由什么组成：笔记，表示，注入，以及做梦'
description: 'Anthropic 把智能体记忆拆成会话记录，记忆笔记，记忆表示和注入上下文四层，再用 CL-Bench，宝可梦和法律文档 wiki 几组实验说明：强模型自己就会判断什么值得记，硬规则反而拖后腿，而会话之外的离线“做梦”能回头校对笔记，搭建 wiki，精简每次加载的那一层。'
pubDate: 2026-11-23
author: 'Lance Martin'
category: curation
tags: ['记忆系统', 'Agent', '上下文工程', '评测', 'Anthropic团队·Lance Martin']
subcategory: 'curation-tech'
---

> [!NOTE]
> 本文是 Anthropic 研究博客 [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory) 的中文翻译，页面顶部可以在中文译文和英文原文之间切换，逐段对照。原文发布于 2026 年 11 月 6 日，作者是 Lance Martin，编辑指导有 Caitlin Love，Tom Chivers，Rebecca Hiscott，Jake Eaton 和 Blake Wilson，配图由 Monika Tuchowska 绘制。全文逐段译出，没有略去章节，只省掉了文末的致谢名单。术语做了中文化，原文里的外链都保留着，游戏里的地名和道具按中文版官方译名。15 张图用的都是原图，英文图注照抄，图下那行中文小字是我加的，说明这张图该看哪里。文中带铅笔图标的注解同样是编者补充，不属于原文。版权归原作者和 Anthropic 所有，译文只作学习交流之用。

:::bi

Søren Kierkegaard wrote that life can only be understood *backward*, but it must be lived *forward*. We’ve encountered a similar bind when designing memory for AI agents.

:::zh

Søren Kierkegaard 写过，生活只能*向后*理解，却必须*向前*去过。我们在为 AI 智能体设计记忆时，也碰上了类似的困境。
:::

:::bi

As humans, we encode memory constantly as we go about our lives. [The hippocampus](https://stanford.edu/~jlmcc/papers/McCMcNaughtonOReilly95.pdf) plays a central role in this, capturing experiences in the moment so that memories form quickly and are immediately available. But only [some experiences](https://www.science.org/doi/10.1126/science.adk8261?referrer=https%3A%2F%2Fwww.google.com%2F) are consolidated into long-term knowledge.

:::zh

人在生活中时时刻刻都在编码记忆。[海马体](https://stanford.edu/~jlmcc/papers/McCMcNaughtonOReilly95.pdf)在其中扮演核心角色，它当场捕捉经历，让记忆迅速形成并立刻可用。但只有[一部分经历](https://www.science.org/doi/10.1126/science.adk8261?referrer=https%3A%2F%2Fwww.google.com%2F)会被巩固成长期知识。
:::

:::bi

Much of that consolidation appears to happen when our brains are offline. As we sleep, and during quiet [rest](https://www.nature.com/articles/s41467-018-06213-1), the hippocampus replays our recent experiences. This is thought to gradually distill [those experiences and integrate them](https://www.nature.com/articles/s41593-019-0467-3) into the neocortex—the part of our brains that stores most of what we think of as knowledge.

:::zh

这种巩固大多发生在大脑“离线”的时候。睡眠中，以及安静[休息](https://www.nature.com/articles/s41467-018-06213-1)时，海马体会回放我们最近的经历。一般认为，这个过程会逐步提炼[这些经历，并把它们整合](https://www.nature.com/articles/s41593-019-0467-3)进新皮层，也就是大脑里存放我们通常所说的“知识”的那部分。
:::

:::bi

Agent memory can use a similar division of labor. Agents capture much of their work in logs or transcripts. Researchers at Letta and UC Berkeley proposed [sleep-time compute](https://arxiv.org/abs/2504.13171) as a way for models to use idle time between interactions to reorganize their existing context. The same idea can help agents organize their memory by reflecting on logs to fix mistakes or produce new notes and representations. This process is often [called](https://platform.claude.com/docs/en/managed-agents/dreams) [*dreaming*](https://research.google/blog/the-sleep-framework-a-new-way-for-llms-to-retain-knowledge-in-continual-learning/) (Figure 1).

:::zh

智能体的记忆也可以采用类似的分工。智能体的大部分工作都记录在日志或会话记录里。Letta 和 UC Berkeley 的研究者提出过[睡眠时计算](https://arxiv.org/abs/2504.13171)（sleep-time compute），让模型利用两次交互之间的空闲时间，重新整理已有的上下文。同样的思路也能帮智能体整理记忆：回顾日志，修正错误，产出新的笔记和表示。这个过程常被[称为](https://platform.claude.com/docs/en/managed-agents/dreams)[*做梦*](https://research.google/blog/the-sleep-framework-a-new-way-for-llms-to-retain-knowledge-in-continual-learning/)（dreaming，见图 1）。
:::

:::annotation
这里的“做梦”不是比喻性的营销说法，在 Claude Managed Agents 里它是一个实际的功能名，对应原文链接里的 dreams 接口。读全文时可以把它理解成“会话结束后，另起一个智能体回头读日志，改写记忆”的离线批处理。
:::

:::bi

We’ve found that dreaming has been a useful tool for helping us give Claude effective memory. In this post, we share how we’ve come to think about agent memory and walk through several evaluations we’ve used to explore agent memory, including the use of dreaming, and what each component contributes to memory organization.

:::zh

我们发现，做梦一直是帮 Claude 获得有效记忆的好工具。在这篇文章里，我们会讲讲自己是怎样逐渐形成对智能体记忆的理解的，并逐一介绍我们用来探索智能体记忆的几项评测，包括做梦的用法，以及每个组成部分在记忆组织中各自起什么作用。
:::

:::figure
![记忆层级总览：会话记录，记忆笔记，记忆表示和注入上下文四层，外面套着做梦框](./images/components-of-agent-memory/fig-01.png)

Claude can use dreaming to organize memory. This can correct mistakes, create notes, build new memory representations, or shape what’s preemptively loaded into future sessions.

:::zh
图 1：这是全文的总框架，后面每一节都在这张图上点亮一层。从下往上看：会话记录是最底层的原始材料，记忆笔记是会话中当场写下的，记忆表示（如 wiki）和注入上下文要靠做梦从下层加工出来。橙色箭头都从会话记录出发，说明做梦的原料始终是原始日志。
:::
:::

:::annotation
图 1 那四层结构是读这篇文章的钥匙。后面各节的标题基本都是“做梦可以对某一层做什么”：修正笔记，构建表示，提升到注入层，聚焦目标，补空缺。可以边读边回到这张图对照。
:::

## 记忆笔记（Memory notes）

:::bi

By “agent memory,” we mean knowledge that Claude gains from experience—including interactions with users and tasks it’s been assigned—and that it retains between sessions, saved as context it can read later. It excludes other ways models can learn or manage context, such as changes to their *weights* (the internal parameters set during training), [*in-context learning*](https://www.anthropic.com/research/in-context-learning-and-induction-heads) (knowledge gained within a single conversation), and [*compaction*](https://platform.claude.com/docs/en/build-with-claude/compaction) (summaries written by Claude that replace its older turns so it can continue working in a new context window).

:::zh

我们说的“智能体记忆”，指的是 Claude 从经验中获得的知识，包括与用户的交互和被分配的任务，这些知识在会话之间保留下来，以上下文的形式存着，供它日后读取。它不包括模型学习或管理上下文的其他方式，比如*权重*的变化（训练时设定的内部参数），[*上下文学习*](https://www.anthropic.com/research/in-context-learning-and-induction-heads)（在单次对话中获得的知识），以及[*压缩*](https://platform.claude.com/docs/en/build-with-claude/compaction)（由 Claude 写下的摘要，替换掉它较早的对话轮次，好让它在新的上下文窗口里继续工作）。
:::

:::bi

In the human brain, chemical signals released before, during, or after an experience can [mark a memory](https://www.nature.com/articles/385533a0) as important. Marked memories tend to be replayed more often than unmarked ones during offline periods. This process, called *replay*, helps stabilize and integrate them into long-term memory.

:::zh

在人脑中，经历之前，之中或之后释放的化学信号可以把一段记忆[标记](https://www.nature.com/articles/385533a0)为重要。在离线期间，被标记的记忆往往比未标记的回放得更频繁。这个过程叫作*回放*（replay），它帮助这些记忆稳定下来，并整合进长期记忆。
:::

:::bi

Similarly, Claude can tag salient events in a session log as they happen, so they’re easier to find later, or it can [write](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool) them to a memory store, such as a folder of memory notes (Figure 2). But how can Claude tell what’s salient in the moment, before it knows what’s coming next?

:::zh

类似地，Claude 可以在事件发生时就把会话日志里的显著事件标记出来，方便日后查找，也可以把它们[写入](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)记忆存储，比如一个存放记忆笔记的文件夹（图 2）。但在还不知道接下来会发生什么的时候，Claude 怎么判断眼下什么是显著的呢？
:::

:::figure
![记忆层级图，记忆笔记一层被高亮](./images/components-of-agent-memory/fig-02.png)

Claude can write notes to memory.

:::zh
图 2：这张只点亮了记忆笔记一层，注意箭头直接从左边的会话指过来，没有经过做梦框。笔记是会话进行中实时写的，不是事后整理的。
:::
:::

## 记忆可以是对未来需要什么的预测（Memory can be a prediction about what the future will need）

:::bi

Memory is, occasionally, a prediction. By writing down a rule, an agent predicts that the pattern it’s describing will be relevant again. For instance, writing down a verified fact is a prediction that an agent in a future session will want to rely on that fact without double-checking it. Over time, Claude has become much better at making these kinds of predictions.

:::zh

记忆有时就是一种预测。智能体写下一条规则，就是在预测它描述的模式还会再用得上。比如，写下一条已经核实的事实，就是预测未来某个会话里的智能体会想直接依赖这条事实，而不必再核对一遍。随着时间推移，Claude 做这类预测的能力已经提高了很多。
:::

:::bi

Consider a task from [Continual Learning Bench (CL-Bench) 1.0](https://continual-learning-bench.com/news/cl-bench-1-0/), a benchmark that measures an agent’s ability to use memory in order to tackle long-horizon tasks. One particular task asks Claude to answer a series of questions by looking up information in a database. After Claude gives an answer, it’s told the correct solution and can write a memory to help answer future questions.

:::zh

来看 [Continual Learning Bench（CL-Bench）1.0](https://continual-learning-bench.com/news/cl-bench-1-0/) 里的一个任务。这个基准测的是智能体能否借助记忆完成长周期任务。其中一个任务要求 Claude 通过查询数据库回答一系列问题。Claude 每给出一个答案，就会被告知正确答案，然后可以写一条记忆，帮自己回答后面的问题。
:::

:::bi

Memory can support a learning loop here. If Claude gets a question wrong, it can record the failure, come up with theories about what went wrong, test those theories, and turn what it finds into a rule about how to answer in the future.

:::zh

记忆在这里可以支撑一个学习闭环。如果 Claude 答错了，它可以记下这次失败，提出关于错因的假设，验证这些假设，再把结论变成一条规则，指导以后怎么回答。
:::

:::bi

We ran the CL-Bench 1.0 task using [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview). Claude started each question in a fresh session, with one exception: it could retrieve files from a [memory directory](https://platform.claude.com/docs/en/managed-agents/memory) that persisted from one session to the next.

:::zh

我们用 [Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) 运行了 CL-Bench 1.0 的这个任务。Claude 每道题都从一个全新的会话开始，只有一个例外：它可以从一个跨会话持久保存的[记忆目录](https://platform.claude.com/docs/en/managed-agents/memory)里读取文件。
:::

:::bi

Different models achieved different levels of success at creating their own learning loops. Claude Sonnet 4.6 got as far as generating theories about why an answer was wrong. Its memory directory contained a scattering of files, each listing several untested guesses.

:::zh

不同模型在建立自己的学习闭环上取得的成功各不相同。Claude Sonnet 4.6 走到了针对答错原因提出假设这一步。它的记忆目录里散落着一些文件，每个文件都列着几条没验证过的猜测。
:::

:::figure
![CL-Bench 数据库任务上各模型有无记忆的得分柱状图和累计奖励曲线](./images/components-of-agent-memory/fig-03.png)

CL-Bench database task, comparing memory with a stateless baseline across models.

:::zh
图 3：左图看每组柱子里斜线柱（无状态基线）和实心柱（有记忆）的差距，Opus 4.7 和 Sonnet 5 的差距最大，Sonnet 4.6 几乎没有提升。右图实线和虚线的分叉随题号越拉越开，说明记忆的收益是逐题累积出来的。
:::
:::

:::bi

Claude Opus 4.7 consolidated its notes into a single reference document and began marking which facts it had checked and which were still unconfirmed. Claude Sonnet 5 marked each answer as confirmed after the grader had checked it, and wrote a correction when it had answered wrong.

:::zh

Claude Opus 4.7 把笔记合并成一份参考文档，并开始标注哪些事实已经核对过，哪些还没确认。Claude Sonnet 5 会在评分器核对之后把对应答案标为已确认，答错时则写下一条更正。
:::

:::bi

Claude Opus 5 was the first of these models to close the loop. Most of its entries included a rule (and also how it knew the rule was true), answers to earlier questions, and clear warnings about traps it had discovered along the way (Figure 3).

:::zh

Claude Opus 5 是这些模型里第一个把闭环走通的。它的大多数条目都包含一条规则（以及它怎么知道这条规则成立），之前问题的答案，还有对一路上发现的陷阱的明确警告（图 3）。
:::

:::bi

Like Opus 5, Claude Opus 5.5 and Claude Sonnet 5.5 both closed the loop, using memory to capture validated rules about how to best answer future questions. With memory, both scored about the same as Opus 5, though their baseline performance without memory was slightly higher.

:::zh

和 Opus 5 一样，Claude Opus 5.5 和 Claude Sonnet 5.5 也都走通了闭环，用记忆沉淀下经过验证的规则，告诉自己以后怎样最好地回答问题。有记忆时，这两个模型的得分和 Opus 5 差不多，不过它们在没有记忆时的基线表现要略高一些。
:::

:::annotation
这一节容易读成“记忆让模型变强了”，但更值得注意的是不同代模型在同一套工具上的行为差异。工具和提示都一样，差别完全来自模型自己会不会验证假设，会不会把结论沉淀成规则。记忆系统的上限受模型判断力制约。
:::

## Claude 已经学会判断显著性（Claude has learned to judge salience）

:::bi

We also evaluated Claude’s ability to play *Pokémon Red*, a game that [challenges Claude to navigate](https://www.youtube.com/watch?v=CXhYDOvgpuU) complex long-horizon tasks, as a test of Claude’s judgment about *what* to save to memory. At the start of each run, we gave each model a folder of memory files that it could read from and write to while it played (Figure 4).

:::zh

我们还评估了 Claude 玩 *Pokémon Red*（《宝可梦 红》）的能力，用来检验 Claude 判断*什么*值得存进记忆的眼光。这款游戏[要求 Claude 应对](https://www.youtube.com/watch?v=CXhYDOvgpuU)复杂的长周期任务。每次运行开始时，我们给每个模型一个记忆文件夹，它在游戏过程中可以读写其中的文件（图 4）。
:::

:::bi

We compared the memory folders from one run each of Claude Sonnet 3.7 and Claude Fable 5, when each was about 10,000 steps into the game. A key difference we noticed was what each model thought was worth remembering. Sonnet 3.7 assumed everything might matter and wrote to memory indiscriminately. Its memory folder contained an archive of encounters, often with a separate file for each battle it fought, each item it found, and each non-player character it met. Ultimately, Sonnet 3.7 wrote 413 memory files across 225 folders and earned one badge (badges mark a player’s progress through the game).

:::zh

我们各取 Claude Sonnet 3.7 和 Claude Fable 5 的一次运行，比较它们在游戏进行到大约 10,000 步时的记忆文件夹。我们注意到的一个关键差别，是两个模型认为什么值得记住。Sonnet 3.7 认为什么都可能有用，不加选择地往记忆里写。它的记忆文件夹里是一整套遭遇档案，常常每打一场仗，每捡一件道具，每遇到一个非玩家角色，都单独建一个文件。最终，Sonnet 3.7 在 225 个文件夹里写了 413 个记忆文件，拿到一枚徽章（徽章标志着玩家在游戏中的进度）。
:::

:::bi

Fable 5, by comparison, wrote nine files in two folders, plus a single top-level file called `global.md`, and earned four badges.

:::zh

相比之下，Fable 5 在两个文件夹里写了九个文件，外加一个名叫 `global.md` 的顶层文件，拿到了四枚徽章。
:::

:::figure
![Sonnet 3.7 与 Fable 5 玩宝可梦时的记忆目录树状图](./images/components-of-agent-memory/fig-04.png)

Claude’s memory directories for Sonnet 3.7 versus Fable 5 while playing Pokémon.

:::zh
图 4：两边面积按同一比例画，面积代表记忆字符数。左边 Sonnet 3.7 的大块橙色都是“重新开始”或“新的权威知识库”式命名的目录，反复另起炉灶，还冒出一个告急命名的红色目录。右上角 Fable 5 只有三小块。
:::
:::

:::bi

Sonnet 3.7’s approach was a problem mainly because the game state of Pokémon changes constantly—Sonnet 3.7’s detailed record was continuously going out of date. As a result, as Claude progressed, it had to spend more time and resources combing through its memories rather than playing the game. Around step 10,000, for example, Sonnet 3.7 started its fourth folder of “master” memory files. Over the next 17 steps, it created six files, deleted nine others, and took no actions in the game itself.

:::zh

Sonnet 3.7 的做法之所以成问题，主要是因为宝可梦的游戏状态在不停变化，Sonnet 3.7 那份详尽的记录一直在过时。结果，Claude 越往后玩，越要花更多时间和资源翻检自己的记忆，而不是玩游戏。比如在第 10,000 步左右，Sonnet 3.7 开了它的第四个“总”记忆文件夹。接下来的 17 步里，它新建了六个文件，删掉了另外九个，在游戏里一个动作都没做。
:::

:::bi

Fable 5’s approach used memory for things the game didn’t explicitly tell it. Some of the kinds of information Sonnet 3.7 wrote to memory—such as how much money the player has or where the player is on the map—can be read off the screen every turn, so storing it is redundant. By contrast, memory files about strategy, plans, and tested rules exist only if Claude works them out, and they disappear unless Claude writes them down.

:::zh

Fable 5 的做法是把记忆用在游戏没有明确告诉它的东西上。Sonnet 3.7 写进记忆的一些信息，比如玩家有多少钱，玩家在地图上的位置，每一轮都能直接从屏幕上读出来，存下来纯属多余。而关于策略，计划和验证过的规则的记忆文件，只有 Claude 自己琢磨出来才会存在，Claude 不写下来就会消失。
:::

:::bi

Fable 5 organized its memory accordingly. Its `global.md` file acted as a dashboard, holding the current goal, a prewritten plan for tackling gyms (the challenges where badges are won), and the model’s own rules for using memory. A `locations` folder held plans for navigating particular routes, and a `gameplay` folder held strategies based on what it had learned about how the game works. For example, after seven Poké Balls in a row failed to catch a Magikarp (one of the easiest Pokémon to catch), Claude wrote, “If 3+ balls fail in a row, VARY the timing (insert extra ‘wait’ presses between menu steps) - the catch landed right after doing this.”

:::zh

Fable 5 也照此组织自己的记忆。它的 `global.md` 文件像一块仪表盘，存着当前目标，一份事先写好的道馆（赢取徽章的挑战）攻略计划，以及模型自己定下的记忆使用规则。`locations` 文件夹存着特定路线的通行计划，`gameplay` 文件夹存着基于它对游戏机制的理解总结出的策略。比如，连续扔了七个精灵球都没抓到一条鲤鱼王（最容易抓的宝可梦之一）之后，Claude 写道：“If 3+ balls fail in a row, VARY the timing (insert extra ‘wait’ presses between menu steps) - the catch landed right after doing this.”（如果连续 3 个以上的球都失败了，就改变时机，在菜单步骤之间多按几下“等待”，这样做之后马上就抓到了。）
:::

:::bi

With a much smaller memory folder, Fable 5 progressed much further in the game than Sonnet 3.7. Opus 5.5 took a similar approach: it kept a small folder of memory notes that tracked its current goal and next steps, rewrote them as it played, and beat the game.

:::zh

记忆文件夹小得多的 Fable 5，在游戏里走得比 Sonnet 3.7 远得多。Opus 5.5 也采取了类似的做法：它维护一个很小的记忆笔记文件夹，记录当前目标和下一步，边玩边改写，最后通关了。
:::

## 引导 Claude 写记忆（Steering Claude to write memory）

:::bi

We’ve found that it helps to tell Claude what memory is for, but not *how* to use it. On CL-Bench, we simply told Claude that a memory folder was available. That general guidance was enough for Opus 4.7 and Opus 5 to use memory effectively, and it gave both a noticeable boost in performance (Figure 3).

:::zh

我们发现，告诉 Claude 记忆是干什么用的会有帮助，但不要告诉它*怎么*用。在 CL-Bench 上，我们只告诉 Claude 有一个记忆文件夹可用。这样笼统的指引就足以让 Opus 4.7 和 Opus 5 有效地使用记忆，两者的表现都因此明显提升（图 3）。
:::

:::bi

We also tested giving the models specific rules about what they should write to memory, with one rule per test. We compared how much each model gained from memory with each rule against how much it gained without it. When we set a rule to “record only failures,” both Opus 5 and Opus 4.7 lost much of the performance boost that memory gave them (Figure 5, right). For stronger models, giving them freedom to judge salience was more effective than setting fixed rules in advance, and those rules could end up weakening performance.

:::zh

我们也试过给模型定具体的规则，规定它们该往记忆里写什么，每次测试一条规则。我们比较了每个模型在有这条规则时从记忆中得到的提升，和没有这条规则时的提升。当规则设为“只记录失败”时，Opus 5 和 Opus 4.7 都失去了记忆带来的大部分提升（图 5 右）。对更强的模型来说，让它们自由判断什么显著，比事先定死规则更有效，那些规则反而可能削弱表现。
:::

:::annotation
“只记录失败”听上去是很合理的工程规则，结果却让强模型掉分最多。这和后面 Claude Code 自动记忆的设计是同一个思路：给目的，不给流程，把取舍留给模型。对较弱的模型则相反，明确的流程提示反而接近翻倍。
:::

:::figure
![Sonnet 4.6 加提示前后的得分，以及只记录失败时各模型记忆收益的变化](./images/components-of-agent-memory/fig-05.png)

Left: Sonnet 4.6 on the CL-Bench database task with and without prompting to guide memory usage. Right: how much each model’s gain from memory changed when it was told to record only failures.

:::zh
图 5：左图看第三根柱子，加上明确的读记忆和验证假设的提示后，Sonnet 4.6 从 0.364 跳到 0.641，接近 Opus 4.7 那条横线。右图三根柱子都朝下，规定“只记录失败”后，越强的模型损失越大。
:::
:::

:::bi

We also noticed that steering helped older models the most. For instance, Sonnet 4.6 often didn’t read files from its memory directory and failed to test its theories about why an answer was wrong.

:::zh

我们还注意到，引导对较老的模型帮助最大。比如 Sonnet 4.6 经常不读记忆目录里的文件，也没去验证自己关于答错原因的假设。
:::

:::bi

In this case, prompting Claude to read its memory files before answering—and then to explicitly test its theories—nearly doubled its benchmark score (Figure 5, left). Sonnet 5 does this on its own. Without being prompted to, it read its memory before answering 9 out of 10 times. By comparison, Sonnet 4.6 did this less than half of the time.

:::zh

在这种情况下，提示 Claude 在回答前先读记忆文件，然后明确地验证自己的假设，几乎让它的基准得分翻了一倍（图 5 左）。Sonnet 5 则会自己这样做。在没有提示的情况下，它十次里有九次会在回答前先读记忆。相比之下，Sonnet 4.6 这样做的次数还不到一半。
:::

:::bi

With frontier Claude models, we typically give simple guidance to create memory notes when a person asks them to or when something is clearly worth remembering, and we leave that judgment up to Claude.

:::zh

对于前沿 Claude 模型，我们通常只给一条简单的指引：当用户要求时，或者遇到明显值得记住的东西时，就写记忆笔记，至于判断交给 Claude 自己。
:::

## 做梦可以修正记忆（Dreaming can correct memory）

:::bi

Since Claude writes to memory based on what it judges to be salient in-session, a note that’s wrong from the start or that drifts as the environment changes can be read, and trusted, by Claude in a later session.

:::zh

Claude 是根据它在会话中判断什么显著来写记忆的，所以一条从一开始就错了的笔记，或者随着环境变化而逐渐失准的笔记，都可能在后来的会话里被 Claude 读到，并且被它信任。
:::

:::bi

Dreaming gives Claude a way to test its notes against the original transcripts (Figure 6). We saw a positive example of this when Claude played Pokémon using Managed Agents with a mounted directory for its memories.

:::zh

做梦让 Claude 有办法拿原始会话记录来检验自己的笔记（图 6）。我们在 Claude 用 Managed Agents 玩宝可梦时看到过一个正面例子，当时它的记忆放在一个挂载的目录里。
:::

:::figure
![记忆层级图，做梦从会话记录修正记忆笔记的箭头被高亮](./images/components-of-agent-memory/fig-06.png)

Dreaming can correct mistakes in memory.

:::zh
图 6：做梦框变成了虚线，被点亮的是从会话记录指向记忆笔记的那条箭头，意思是拿原始记录回头校对已经写下的笔记。
:::
:::

:::bi

In one part of the game, the player has to get through Mt. Moon, a cave system with its entrance on the west side of the map and its exit on the east. Near the entrance is a trap: a one-way ledge that drops the player onto the route they came from, with no clear way to climb back up. Claude was using the PokéCenter, a building at the mountain’s entrance, as a landmark, so whether it walked off the ledge depended on which side of the mountain it thought the PokéCenter was on.

:::zh

游戏里有一段，玩家必须穿过月见山（Mt. Moon），这是一片洞穴系统，入口在地图西侧，出口在东侧。入口附近有个陷阱：一道单向的台阶，会把玩家摔回来时的那条路上，而且没有明显的办法爬回去。Claude 当时把宝可梦中心（PokéCenter），也就是山脚入口处的一栋建筑，当作地标，所以它会不会从台阶上走下去，取决于它以为宝可梦中心在山的哪一侧。
:::

:::bi

At one point, Claude wrote down (incorrectly) that the PokéCenter was on the east side. When it walked out of the PokéCenter, it announced, “Mt Moon is behind me,” and updated its notes: “Mt Moon DONE.” But Mt. Moon was not behind it. A few actions later, Claude went over the ledge and landed back on the route it had come from (Figure 7). Its navigation tool didn’t show the drop, so Claude concluded, “I overshot far west,” and that it had been on the correct side all along. It hadn’t.

:::zh

有一次，Claude（错误地）写下宝可梦中心在东侧。它走出宝可梦中心时宣布：“Mt Moon is behind me”（月见山已经在我身后了），并更新了笔记：“Mt Moon DONE”（月见山搞定）。但月见山并不在它身后。几个动作之后，Claude 走下台阶，落回了它来时的那条路上（图 7）。它的导航工具没有显示这处落差，于是 Claude 得出结论：“I overshot far west”（我往西走过头了），并认定自己一直都在正确的一侧。其实并不是。
:::

:::figure
![宝可梦地图上智能体站在台阶旁，错误笔记与修正笔记下的两种走向](./images/components-of-agent-memory/fig-07.png)

A corrected memory note changed the outcome in Pokémon. With the uncorrected note, Claude says, “Mt Moon is behind me,” heads for the next city, and ends up back on the route it came from. With the note corrected by dreaming, it says, “Now I need to find the Mt Moon cave entrance to re-enter,” and goes back into the cave.

:::zh
图 7：两张图里智能体站在同一个位置，白圈标出的是那道单向台阶。左边带着错误笔记往右下走向下一座城，右边改过笔记后掉头回洞口。
:::
:::

:::bi

We then tested whether dreaming could help Claude avoid this trap. We ran dreaming on the memory folder that contained the wrong location for the PokéCenter: Claude checked the note against the session transcript, caught its error, and rewrote it. The transcript gave Claude a ground truth to validate its memory against. With the corrected memory note, Claude went straight back into Mt. Moon and eventually reached Cerulean City.

:::zh

接着我们测试做梦能不能帮 Claude 避开这个陷阱。我们在那个记着错误宝可梦中心位置的记忆文件夹上运行做梦：Claude 拿笔记和会话记录对照，发现了错误，并改写了笔记。会话记录给了 Claude 一个可以用来验证记忆的事实依据。有了修正后的记忆笔记，Claude 径直回到月见山，最终抵达了华蓝市（Cerulean City）。
:::

:::bi

In the run with the uncorrected note, Claude dropped back onto that earlier route three times. After the third failure, Claude seemed to give up, writing, “I’m going to stop rather than keep looping.” Our setup’s automatic reply instructed it to continue. So it did, all the way back to Pewter City, the town before the mountain, where it hoped to heal and restock. The run ended without Claude ever reaching Cerulean City.

:::zh

在笔记没有修正的那次运行里，Claude 三次摔回了那条旧路。第三次失败后，Claude 似乎放弃了，写道：“I’m going to stop rather than keep looping.”（我要停下来，不再继续兜圈子了。）我们环境里的自动回复让它继续。于是它继续了，一路退回到尼比市（Pewter City），也就是山前的那座城镇，指望在那里回血补给。这次运行直到结束，Claude 都没能到达华蓝市。
:::

:::figure
![三种设置下向华蓝市推进的进度曲线](./images/components-of-agent-memory/fig-08.png)

Dreaming corrects the memory, and Claude goes back into the cave and reaches the next city. The run with the uncorrected note (“Raw memory”) never gets past the mountain, and neither does the run with no memory.

:::zh
图 8：纵轴是离华蓝市还有多远，越高越接近。橙色实线在 1,935 步左右冲到顶，蓝色虚线在 2,000 步之后掉进下方的粉色区域，也就是摔下台阶一路退回尼比市。灰色点线（无记忆）始终在中间打转。
:::
:::

## 做梦可以构建新的记忆表示（Dreaming can build new memory representations）

:::bi

With dreaming, Claude can build representations to help navigate memory (Figure 9). One type of memory representation it uses is called a [*wiki*](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f), a collection of pages written and maintained by Claude that gathers what Claude knows about one subject and links it to other notes. These links effectively provide Claude with a map it can use to sift through its memory and efficiently locate memories when they’re needed.

:::zh

借助做梦，Claude 可以构建帮助在记忆中导航的表示（图 9）。它用到的一种记忆表示叫作 [*wiki*](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)，这是由 Claude 编写和维护的一组页面，汇集 Claude 关于某个主题所知道的东西，并链接到其他笔记。这些链接实际上给了 Claude 一张地图，它可以借此筛查自己的记忆，在需要时高效地找到相应的记忆。
:::

:::figure
![记忆层级图，记忆表示一层被高亮](./images/components-of-agent-memory/fig-09.png)

Dreaming can build memory representations.

:::zh
图 9：点亮的是记忆表示一层，两条进线分别来自会话记录和记忆笔记，说明 wiki 是从这两种原料里加工出来的。
:::
:::

:::bi

Representations like wikis can help Claude traverse its ever-growing knowledge base. We explored the benefit of wikis as a memory representation using a corpus of internal documents—about 350,000 files, roughly 420M tokens—from Stainless, a software company we acquired in May. We created an evaluation set of 25 questions about this corpus and gave Claude a search tool to explore it. We also instructed Claude to build a wiki based on these files using dreaming. Over 128 sessions, we prompted Opus 5 agents to explore the files, write or correct linked wiki pages, merge duplicates, and check claims against the sources.

:::zh

wiki 这样的表示可以帮 Claude 在不断增长的知识库里穿行。我们用一批内部文档探索了 wiki 作为记忆表示的好处，这批文档约有 350,000 个文件，大约 4.2 亿 token，来自我们 5 月收购的软件公司 Stainless。我们针对这批语料编了一套 25 道题的评测集，并给 Claude 一个搜索工具来探索它。我们还让 Claude 用做梦基于这些文件构建一个 wiki。在 128 个会话里，我们提示 Opus 5 智能体探索文件，编写或修正相互链接的 wiki 页面，合并重复内容，并对照原始资料核查说法。
:::

:::bi

Each session built on the progress that agents made in prior sessions, using a shared log to coordinate work. As we scaled dreaming from two sessions to 128, performance on the 25 questions grew from 13% to 48% of graded criteria (Figure 10).

:::zh

每个会话都在之前会话中智能体取得的进展上继续推进，靠一份共享日志协调工作。当我们把做梦从两个会话扩展到 128 个，25 道题上满足的评分标准从 13% 提高到了 48%（图 10）。
:::

:::bi

Claude builds its wikis incrementally. After creating an initial wiki, it uses subsequent rounds of dreaming to add to, edit, or prune it. In the early rounds of dreaming, Claude’s knowledge is like that of a new employee, and its ability to answer questions based on the wiki alone is limited. The more it dreams, the richer its knowledge map grows, like that of a seasoned employee. In our tests, we found that the wiki helped Claude the most when we also gave it access to a search tool. When it used both search and the wiki, Claude’s aggregate score rose from 54% to 61% as that wiki grew, compared with 53% when it had access to the search tool alone. Claude’s best score was 48% when it used only the wiki to answer questions. Using search and the wiki also saved about 20,000 tokens per question.

:::zh

Claude 是逐步构建 wiki 的。建好初版之后，它会用后续几轮做梦来补充，编辑或修剪。做梦的前几轮，Claude 的知识像一个新员工，单凭 wiki 回答问题的能力有限。做梦越多，它的知识地图就越丰富，像一个老员工。在我们的测试中，wiki 在同时给 Claude 搜索工具的情况下帮助最大。同时使用搜索和 wiki 时，随着 wiki 增长，Claude 的总分从 54% 升到 61%，而只用搜索工具时是 53%。只用 wiki 回答问题时，Claude 的最好成绩是 48%。同时使用搜索和 wiki，每道题还能省下大约 20,000 个 token。
:::

:::figure
![wiki 随做梦会话增长的得分曲线和两个阶段的 wiki 网络图](./images/components-of-agent-memory/fig-10.png)

Center: scores on 25 questions about a corpus of documents from a company as Claude built wikis over sequential sessions. Left and right: an example wiki after two and 128 sessions; each dot is a page, and lines join linked pages.

:::zh
图 10：中间灰线（只用 wiki）随做梦预算一路爬升，橙线（wiki 加搜索）始终压在虚线（只用搜索）上方，但差距只有几个百分点。左右两张网络图对比 2 个会话和 128 个会话的 wiki，橙点是后来新增的页面。
:::
:::

:::bi

We wanted to test which kinds of tasks benefited from Claude having a wiki. To do this, we used the [Harvey LAB](https://github.com/harveyai/harvey-labs) benchmark along with a collection of documents about a merger. The benchmark gives Claude a set of documents and asks Claude to generate a legal brief based on their content. The benchmark then grades the brief against a list of criteria. While a tad less engaging, perhaps, than a Pokémon run, these evaluations give us diverse collections of documents to build wikis from.

:::zh

我们想测试哪类任务能从 Claude 拥有 wiki 中获益。为此，我们用了 [Harvey LAB](https://github.com/harveyai/harvey-labs) 基准，外加一批关于某次并购的文档。这个基准会给 Claude 一组文档，要求它根据其中的内容生成一份法律简报，然后对照一份标准清单给简报打分。也许不如玩宝可梦那么有意思，但这些评测给了我们各式各样的文档集合，可以拿来构建 wiki。
:::

:::bi

We instructed Claude to build a wiki from the documents. We then asked Claude to answer questions (about the merger) or generate legal briefs (the LAB benchmark) both from the wiki and from a direct file search. One test asked 24 questions about the merger (Figure 11, left), more than half of which needed Claude to find information across several documents, and many of which also needed Claude to use judgment or do math. On those items (red and orange lines), Claude scored 87% when it consulted the wiki, compared with 73% when it used search alone.

:::zh

我们让 Claude 根据这些文档构建一个 wiki，然后让 Claude 分别基于 wiki 和直接文件搜索来回答问题（关于这次并购）或生成法律简报（LAB 基准）。其中一项测试问了 24 个关于这次并购的问题（图 11 左），其中一半以上需要 Claude 跨多份文档查找信息，不少还需要 Claude 做判断或计算。在这些题目上（红线和橙线），Claude 查阅 wiki 时得分 87%，只用搜索时是 73%。
:::

:::figure
![wiki 收益大与收益小的两个任务中，评分标准与源文档的连线图](./images/components-of-agent-memory/fig-11.png)

Each panel lists what was graded (left) and the source documents needed to meet each one (right). Left: 24 questions about a merger, which can be answered by looking at mostly public filings. More than half of the criteria required combining information from several documents. Right: a LAB task where the wiki showed no clear gain. Most criteria could be met from a single document.

:::zh
图 11：看左右两边连线的形状。左边深红线（需要判断或计算）很多，而且一条标准连着好几份文档，wiki 的优势就在这里。右边大部分灰线都汇到同一份交易概览备忘录上，单份文档就能答，wiki 帮不上什么忙。
:::
:::

:::bi

In other cases, the wiki was less useful. On one LAB task (Figure 11, right), brief criteria often could be retrieved with a text search from a single document, and the wiki showed no clear gain in performance relative to search. On another LAB task, the wiki grew larger than the documents themselves (Figure 12). Like the mapmakers in Borges’s one-paragraph short story “On Exactitude in Science,” who drafted a map so detailed it was as large as the empire it represented, Claude had made an extremely detailed wiki that effectively abstracted nothing.

:::zh

在另一些情况下，wiki 就没那么有用了。在一个 LAB 任务上（图 11 右），简报的评分标准往往用文本搜索从单份文档里就能找到，wiki 相比搜索没有表现出明显的提升。在另一个 LAB 任务上，wiki 长得比文档本身还大（图 12）。就像博尔赫斯只有一段话的短篇小说《论科学的精确性》里那些制图师，画出的地图精细到和它所代表的帝国一样大，Claude 也做出了一个极其详尽的 wiki，实际上什么都没有抽象出来。
:::

:::annotation
这一段给 wiki 泼了冷水，值得和图 10 一起看。wiki 的收益集中在需要跨文档汇总和推理的问题上，单文档能检索到答案的任务里它几乎没用，还可能膨胀得比原文还大。是否建 wiki，取决于问题的形状，而不是语料的大小。
:::

:::figure
![10 份文档的语料与比它更大的 wiki 对比](./images/components-of-agent-memory/fig-12.png)

The wiki grew to be larger than the raw files.

:::zh
图 12：左边 10 份文档共 115 KB，右边建出的 wiki 有 203 KB，是原语料的 1.77 倍。底部那排灰点是没有任何链接的孤立页面。
:::
:::

## 做梦可以把笔记提升到记忆层级的上层（Dreaming can promote notes up the memory hierarchy）

:::bi

Dreaming can also float notes to the top of the memory hierarchy, and the agent harness can preemptively load them into Claude’s context at the start of every session (Figure 13). This means Claude doesn’t need to search for them, or even to know there’s something to search for.

:::zh

做梦还可以把笔记浮到记忆层级的顶端，智能体执行框架可以在每个会话开始时，预先把它们加载进 Claude 的上下文（图 13）。这意味着 Claude 不需要去搜索它们，甚至不需要知道有东西可搜。
:::

:::bi

Promoting memories into a new session (a form of *context injection*) must be done carefully. Injected memories use up valuable tokens, and an incorrect note can be carried into every session. Loading a note also doesn’t guarantee that Claude acts on it: our documentation on [Claude Code](https://code.claude.com/docs/en/memory) warns that longer instruction files reduce adherence. So the top layer of the memory hierarchy has to stay relatively small, and much of dreaming’s work here is keeping it that way—by moving some details down the hierarchy and leaving links behind.

:::zh

把记忆提升到新会话里（一种*上下文注入*，context injection）必须谨慎。注入的记忆会占用宝贵的 token，一条错误的笔记也会被带进每一个会话。加载了笔记也不保证 Claude 会照着做：我们关于 [Claude Code](https://code.claude.com/docs/en/memory) 的文档就提醒过，指令文件越长，遵循程度越低。所以记忆层级的顶层必须保持相对精简，做梦在这里的大部分工作就是维持精简，把一些细节下移到层级的下层，只在原处留下链接。
:::

:::bi

[Claude Code’s auto memory](https://code.claude.com/docs/en/memory) keeps its injected layer small in the same way, with Claude maintaining it during the session. Claude doesn’t load all of its auto memory into every session’s context window. It loads only the first 200 lines or 25 KB of `MEMORY.md`. This header serves as an index, which shows Claude what it knows and where to find it.

:::zh

[Claude Code 的自动记忆](https://code.claude.com/docs/en/memory)也用同样的方式让注入层保持精简，由 Claude 在会话中维护它。Claude 并不会把全部自动记忆都加载进每个会话的上下文窗口，它只加载 `MEMORY.md` 的前 200 行或前 25 KB。这一段开头充当索引，告诉 Claude 自己知道什么，以及去哪里找。
:::

:::annotation
这里的“前 200 行或 25 KB”是 Claude Code 自动记忆的具体实现细节，`MEMORY.md` 的开头被当作索引常驻上下文，正文按需再读。如果你在自己的项目里维护记忆文件，同样值得把最常用的入口放在文件开头。
:::

:::figure
![记忆层级图，注入上下文一层被高亮](./images/components-of-agent-memory/fig-13.png)

Dreaming can write to the top of the memory hierarchy. Injected context is loaded into every session, and the layers below it are read or searched when Claude needs them.

:::zh
图 13：点亮的是最顶层的注入上下文，右边的“下一个会话”框也随之变深，意思是这一层会在每个新会话开始时被直接加载。
:::
:::

## 做梦可以让记忆聚焦于特定目标（Dreaming can focus memory on a specific goal）

:::bi

Dreaming can also shape how memory grows. An assistant like [Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet), for example, often benefits from having memories that are organized around the person it’s helping, and dreaming can be tuned to build memory in service of a particular goal.

:::zh

做梦还能塑造记忆的生长方式。比如 [Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet) 这样的助手，往往受益于围绕它所帮助的那个人来组织记忆，而做梦可以调整成为某个特定目标服务的方式来构建记忆。
:::

:::bi

The instructions that guide how memory grows differ by task and tell Claude what information actually matters. For example, one task in the LAB benchmark simulates a company acquisition and provides a set of contracts. The brief is graded on whether it correctly describes the contract terms.

:::zh

指导记忆如何生长的指令因任务而异，它们告诉 Claude 哪些信息真正重要。比如，LAB 基准里有个任务模拟一次公司收购，并提供一组合同。简报的评分标准是它是否正确描述了合同条款。
:::

:::bi

We started with basic instructions for generating the wiki that didn’t tell Claude *how* to use the wiki. This task relied heavily on contract terms. While the wiki was being built, several agents wrote to a shared table of contract terms at the same time (Figure 14, left).

:::zh

一开始，我们给的生成 wiki 的指令很基础，没有告诉 Claude *怎么*使用 wiki。这个任务高度依赖合同条款。在构建 wiki 的过程中，好几个智能体同时往一张共享的合同条款表里写内容（图 14 左）。
:::

:::figure
![多个智能体写同一共享页面与每份合同一个页面的前后对比](./images/components-of-agent-memory/fig-14.png)

How many graded contract facts made it into the wiki, before and after instructions changed. Left: several agents writing to one shared page; 41 of 57 facts survived. Right: one agent per contract, each writing its own page and quoting terms word for word; 57 of 57 facts survived.

:::zh
图 14：左边四个智能体挤在同一个 provisions.md 上，互相覆盖，57 条事实只剩 41 条。右边每份合同一个页面，一个页面只有一个写入者，57 条全部保留。
:::
:::

:::bi

The result was a wiki that was missing key facts. When we graded a brief generated from the wiki, Claude had included only 41 of the 57 facts (72%). When we looked at what had gone wrong, we found that the shared table summarized the contract terms poorly and was missing some of them altogether, because agents had overwritten one another’s work.

:::zh

结果得到的 wiki 缺了关键事实。我们给基于这个 wiki 生成的简报打分时，Claude 只写进了 57 条事实中的 41 条（72%）。回头查哪里出了问题，我们发现那张共享表格对合同条款概括得很差，有些条款干脆缺失了，因为智能体们互相覆盖了彼此的工作。
:::

:::bi

The contract terms were the most important part of the wiki, but the instructions didn’t say that. To find better instructions, we ran a loop in which Claude reflected on its failures, proposed a change to the instructions, and rebuilt the wiki. This loop allowed Claude to discover how important it was to follow the contract terms, and it rewrote the instructions for building the wiki accordingly.

:::zh

合同条款是这个 wiki 最重要的部分，但指令里没有说明这一点。为了找到更好的指令，我们跑了一个循环：Claude 反思自己的失败，提出对指令的修改，然后重建 wiki。这个循环让 Claude 发现了遵循合同条款有多重要，它也据此改写了构建 wiki 的指令。
:::

:::bi

Each contract got its own page in the wiki, written by a single agent, which quoted the terms word for word rather than summarizing them into a shared table. When we graded the brief generated from this improved wiki, 100% of the criteria could be met, up from 72%.

:::zh

每份合同在 wiki 里都有了自己的页面，由单个智能体编写，逐字引用条款，而不是把它们概括进一张共享表格。我们给基于这个改进后的 wiki 生成的简报打分时，100% 的评分标准都能满足，此前是 72%。
:::

:::annotation
这个修复本质上是一个并发写冲突问题，和数据库里的“丢失更新”是一回事。解法也很传统：按合同分片，每片只有一个写入者。多智能体协作写共享记忆时，这类问题会反复出现。
:::

## 做梦可以补上单个会话留下的空缺（Dreaming can fill in gaps a session leaves behind）

:::bi

When Claude writes memory notes, it sees only the context in *that* particular session. Dreaming can search across many sessions to find common patterns or correct common mistakes.

:::zh

Claude 写记忆笔记时，只能看到*那一个*会话里的上下文。做梦可以跨多个会话搜索，找出共同的模式，或者纠正共同的错误。
:::

:::bi

When building the wikis for the LAB benchmark (as an example, see Figure 14), sometimes Claude would link to pages that hadn’t yet been created. A second dreaming pass closed many of these gaps. On one task (Figure 15), dreaming found nine links to a missing page in the wiki and repointed them to an existing page for the same document. It also added three new pages, including an index, to improve the wiki.

:::zh

在为 LAB 基准构建 wiki 时（例子可参见图 14），Claude 有时会链接到还没创建的页面。第二轮做梦补上了其中很多空缺。在一个任务上（图 15），做梦找到了九个指向 wiki 中某个缺失页面的链接，并把它们改指向同一份文档已有的页面。它还新增了三个页面，其中包括一个索引，让 wiki 更完善。
:::

:::figure
![第二轮做梦前后的 wiki 网络图](./images/components-of-agent-memory/fig-15.png)

The wiki before and after a second dreaming pass.

:::zh
图 15：左边虚线圈出的 escrow-agreement 是个不存在的页面，却有九条链接指向它。右边第二轮做梦把这九条链接改指到 buyer-form-escrow-agreement，并新增了 index，escalations 和 instructions email 三个橙色页面。
:::
:::

## 向后思考，向前看（Thinking backward, looking forward）

:::bi

There are many open questions about how to design memory systems for agents. One is when Claude should create memory. When Claude works on a task, it can write to a memory store (e.g., a folder, file, or database), capturing salience at the source and making important details immediately available for future turns or sessions. But logging notes in the moment inevitably draws Claude’s attention away from its main task. In contrast, dreaming can push memory creation to the background, but any outputs from dreaming may not be immediately accessible to Claude.

:::zh

关于如何为智能体设计记忆系统，还有很多悬而未决的问题。其一是 Claude 应该在什么时候创建记忆。Claude 在执行任务时可以写入记忆存储（比如一个文件夹，一个文件或一个数据库），在源头捕捉显著性，让重要细节立刻能被之后的轮次或会话用上。但当场记笔记难免会分走 Claude 对主任务的注意力。相比之下，做梦可以把记忆创建推到后台，但做梦产出的东西未必能立刻被 Claude 用上。
:::

:::bi

Another question is how to keep memory reliably up to date. Claude can make incorrect predictions or write rules to memory that are wrong from the start. Memory can also drift and become irrelevant as the environment changes. Dreaming is one way to fix these mistakes (Figure 8), but it requires compute. Directing Claude to continuously check *all* its memories might not be practical. It may be important instead to focus dreaming on information that’s likely to change or to carefully tune the cadence of dreaming (e.g., based on how often memories are accessed).

:::zh

另一个问题是怎样让记忆可靠地保持最新。Claude 可能做出错误的预测，或者往记忆里写下从一开始就错了的规则。记忆也可能随着环境变化而失准，变得无关紧要。做梦是修正这些错误的一种方式（图 8），但它需要算力。让 Claude 持续检查*所有*记忆未必现实。更重要的也许是让做梦聚焦在可能变化的信息上，或者仔细调整做梦的频率（比如根据记忆被访问的频繁程度）。
:::

:::bi

It’s also reasonable to consider transcript search as the foundation of Claude’s memory. Combining representations (e.g., wikis) with search (Figure 10) can sometimes be effective. But Claude needs to use compute to maintain memory representations and make sure they don’t accumulate errors or hallucinations.

:::zh

把会话记录搜索当作 Claude 记忆的基础，也是一个合理的思路。把表示（比如 wiki）和搜索结合起来（图 10）有时会很有效。但 Claude 需要花算力来维护这些记忆表示，确保它们不会累积错误或幻觉。
:::

:::bi

Even though Claude’s judgment about salience has improved, no model can really know what will happen in future turns. Dreaming gives Claude an opportunity to look *backward* and use compute to organize its memory, correct mistakes, and maintain representations that allow future sessions to access memory more readily. Memory systems will evolve as Claude gets more capable, and we still have a lot to learn about designing Claude’s memory systems.

:::zh

尽管 Claude 判断显著性的能力已经提高了，但没有哪个模型能真正知道之后的轮次里会发生什么。做梦让 Claude 有机会*向后*看，用算力来整理记忆，修正错误，维护那些能让未来会话更方便地取用记忆的表示。记忆系统会随着 Claude 能力的提升而演进，关于如何设计 Claude 的记忆系统，我们还有很多要学。
:::

:::bi

See our cookbooks for [getting started with dreaming](https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow) and [knowledge wikis](https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki).

:::zh

入门可以看我们的两份 cookbook：[做梦入门](https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow)和[知识 wiki](https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki)。
:::
