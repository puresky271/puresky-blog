---
title: 'VIMA：用多模态提示词与以物体为中心的序列决策统一通用机器人操作'
description: '斯坦福与 NVIDIA 等团队提出 VIMA 架构及包含 17 类任务和四级零样本泛化协议的 VIMA-Bench。模型借助 T5 编码图文交织的多模态提示词，并以物体 token 与交叉注意力架构显著提升数据效率与跨任务泛化能力。'
pubDate: 2026-11-29
author: 'Yunfan Jiang，Agrim Gupta 等十人'
category: papers
subcategory: paper-rl
tags: ['具身智能', '提示词', '评测', '强化学习', '斯坦福与NVIDIA·Yunfan Jiang 等']
---

:::source
- **论文**：VIMA: General Robot Manipulation with Multimodal Prompts
- **作者**：Yunfan Jiang†，Agrim Gupta†，Zichen Zhang，Guanzhi Wang，Yongqiang Dou，Yanjun Chen，Li Fei-Fei，Anima Anandkumar，Yuke Zhu‡，Linxi Fan‡
- **机构**：Stanford University，NVIDIA，Caltech，Tsinghua University，UT Austin，Allen Institute for AI（原 Macalester College）
- **发表**：ICML 2023（arXiv:2210.03094v2，2023 年 5 月提交 v2 Camera-ready，当前依据 v2 HTML 与 PDF 版本整理）
- **原文**：[arxiv.org/abs/2210.03094](https://arxiv.org/abs/2210.03094)
- **主页**：[vimalabs.github.io](https://vimalabs.github.io/)
- **代码**：[vimalabs/VIMA](https://github.com/vimalabs/VIMA)
:::

> [!NOTE]
> 这篇文章完整译自论文英文原文（v2 HTML 结合 PDF 核校图表与伪代码），包含摘要，第 1 至 7 节以及正文显式引用的附录 A 至 F（涵盖全部 28 幅插图，15 张表格与 2 段完整 Python 伪代码）。致谢，参考文献以及仅作背景限制说明与超长完整明细表且未在正文中按节展开引用的附录 G，附录 H 从略。正文中的作者年份引用标记 `(Reed et al., 2022)` 原样保留，方便对照原文参考文献表检索。其中图 4，图 5，图 7 与图 A.21 四幅定量缩放与消融折线柱状图已按附录表 10，11，12 及 PDF 矢量真值 1:1 汉化重构为自适应主题 SVG，其余架构与任务示例图保留高清原图。

## 摘要（Abstract）

:::bi

Prompt-based learning has emerged as a successful paradigm in natural language processing, where a single general-purpose language model can be instructed to perform any task specified by input prompts. Yet task specification in robotics comes in various forms, such as imitating one-shot demonstrations, following language instructions, and reaching visual goals. They are often considered different tasks and tackled by specialized models. We show that a wide spectrum of robot manipulation tasks can be expressed with *multimodal prompts*, interleaving textual and visual tokens.
Accordingly, we develop a new simulation benchmark that consists of thousands of procedurally-generated tabletop tasks with multimodal prompts, 600K+ expert trajectories for imitation learning, and a four-level evaluation protocol for systematic generalization.
We design a transformer-based robot agent, VIMA, that processes these prompts and outputs motor actions autoregressively. VIMA features a recipe that achieves strong model scalability and data efficiency. It outperforms alternative designs in the hardest zero-shot generalization setting by up to $2.9\times$ task success rate given the same training data. With $10\times$ less training data, VIMA still performs $2.7\times$ better than the best competing variant.
Code and video demos are available at [vimalabs.github.io](https://vimalabs.github.io/).

:::zh

基于提示词的学习已成为自然语言处理领域中一种成功的范式，单个通用语言模型可以通过输入提示词来执行任意指定的任务。然而，机器人领域中的任务指定形式多种多样，例如模仿单样本演示，遵循语言指令以及达成视觉目标。它们通常被视为不同的任务，并由专门化的模型分别处理。我们证明，广泛的机器人操作任务都可以用交织文本与视觉 token 的*多模态提示词*来表达。
据此，我们开发了一个新的仿真基准测试，包含数千个基于多模态提示词程序化生成的桌面任务，600K+ 条用于模仿学习的专家轨迹，以及用于系统性评测泛化能力的四级协议。
我们设计了一种基于 Transformer 的机器人智能体 VIMA（视觉运动注意力），用于处理这些提示词并自回归地输出运动动作。VIMA 采用了一套能够实现强大模型可扩展性与数据效率的设计方案。在最具挑战性的零样本泛化设置下，给定相同训练数据时，其任务成功率最高可达其他备选设计的 $2.9\times$。即使在训练数据少 $10\times$（即十分之一）的情况下，VIMA 的表现依然优于最强对比变体达 $2.7\times$。
代码和视频演示可在 [vimalabs.github.io](https://vimalabs.github.io/) 获取。
:::

:::annotation
VIMA 抓住了一个当时机器人学习里很少人正面统一的问题：视觉目标重排，文本指令跟随，单样本视频模仿与视觉约束过去全靠不同策略头和接口硬切，而论文把它们一视同仁编码成可任意穿插图文的多模态提示词（multimodal prompt）序列，用一套自回归编码器-解码器直接吞下。
:::

## 引言（1 Introduction）

:::bi

Transformer models (Vaswani et al., 2017) have given rise to remarkable multi-task consolidation across many AI domains. For example, users can describe a task using natural language prompt to GPT-3 (Brown et al., 2020), allowing the same model to perform question answering, machine translation, text summarization, etc. Prompt-based learning provides an accessible and flexible interface to communicate a natural language understanding task to a general-purpose model.

:::zh

Transformer 模型 (Vaswani et al., 2017) 在众多 AI 领域中推动了显著的多任务整合。例如，用户可以使用自然语言提示词向 GPT-3 (Brown et al., 2020) 描述任务，使同一个模型能够执行问答，机器翻译，文本摘要等任务。基于提示词的学习提供了一种易用且灵活的接口，用于向通用模型传达自然语言理解任务。
:::

:::bi

We envision that a generalist robot should have a similarly intuitive and expressive interface for task specification. What does such an interface for robot learning look like? As a motivating example, consider a personal robot tasked with household activities. We can ask the robot to bring us a cup of water by a simple natural language instruction. If we require more specificity, we can instead instruct the robot to “bring me `<image of the cup>`”. For tasks requiring new skills, the robot should be able to adapt, preferably from a few video demonstrations (Duan et al., 2017). Tasks that need interaction with unfamiliar objects can be easily explained via a few image examples for *novel concept grounding* (Hermann et al., 2017). Finally, to ensure safe deployment, we can further specify visual constraints like “do not enter `<image>` room”.

:::zh

我们设想，通用机器人也应当具备同样直观且富有表现力的任务指定接口。那么，面向机器人学习的这样一种接口究竟是什么样的呢？作为一个启发性的例子，考虑一个负责家务活动的个人机器人。我们可以通过简单的自然语言指令让机器人端来一杯水。如果需要更精确的指向，我们可以转而指示机器人“把 `<image of the cup>` 拿给我”。对于需要新技能的任务，机器人应当能够快速适应，最好是仅通过少数几段视频演示就能学会 (Duan et al., 2017)。需要与陌生物体交互的任务，则可以轻松通过几张图像示例来阐明，从而实现*新概念落地* (Hermann et al., 2017)。最后，为了确保部署安全，我们还可以进一步指定视觉约束，例如“不要进入 `<image>` 房间”。
:::

:::bi

To enable a single agent with all these capabilities, we make three key contributions in this work:
1) a novel **multimodal prompting formulation** that converts a wide spectrum of robot manipulation tasks into one sequence modeling problem;
2) a **large-scale benchmark** with diverse tasks to systematically evaluate an agent’s scalability and generalization; and
3) a **multimodal-prompted robot agent** capable of multi-task and zero-shot generalization.

:::zh

为了使单一智能体同时具备上述所有能力，我们在本研究中做出了三项关键贡献：
1) 一种新颖的**多模态提示词形式化方法**，将广泛的机器人操作任务统一转化为一个序列建模问题，
2) 一个包含多样化任务的**大规模基准测试**，用于系统性地评测智能体的可扩展性与泛化能力，以及
3) 一个**由多模态提示词驱动的机器人智能体**，具备多任务处理与零样本泛化能力。
:::

:::figure
![Multimodal prompts for task specification. We observe that many robot](./images/vima/fig-01.png)

Figure 1: **Multimodal prompts for task specification.** We observe that many robot manipulation tasks can be expressed as *multimodal prompts* that interleave language and image/video frames. We introduce VIMA, an embodied agent capable of processing mulitimodal prompts (left) and controlling a robot arm to solve the task (right).

:::zh
图 1：多模态提示词统一任务范式总览。左侧展示视觉目标重排，单样本视频演示，新概念落地（定义“blicket”平底锅与“wug”方块）与视觉约束清扫四类任务的图文交织提示词（橙色文本 token 与紫色物体 token 混排，灰色为填充对齐），右侧展示 VIMA 机械臂逐帧执行效果。
:::
:::

:::bi

We start with the observation that many robot manipulation tasks can be formulated by **multimodal prompts that interleave language and images or video frames** (Fig. 1).
For example, Rearrangement (Batra et al., 2020), a type of *Visual Goal*, can be formulated as “Please rearrange objects to match this `{scene_image}`”;
*Few-shot Imitation* can embed video snippet in the prompt “Follow this motion trajectory for the wooden cube: $\{\texttt{frame}_{1}\},\{\texttt{frame}_{2}\},\{\texttt{frame}_{3}\},\{\texttt{frame}_{4}\}$”.
Multimodal prompts not only have more expressive power than individual modalities but also enable a **uniform sequence IO interface** for training generalist robots. Previously, different robot manipulation tasks required distinct policy architectures, objective functions, data pipelines, and training procedures (Aceituno et al., 2021; Stengel-Eskin et al., 2022; Lynch & Sermanet, 2021), leading to siloed robot systems that cannot be easily combined for a rich set of use cases. Instead, our multimodal prompt interface allows us to harness the latest advances in large transformer models (Lin et al., 2021; Tay et al., 2020; Khan et al., 2021) for developing scalable multi-task robot learners.

:::zh

我们首先观察到，许多机器人操作任务都可以通过**交织语言与图像或视频帧的多模态提示词**来表述（图 1）。
例如，重排（Rearrangement）(Batra et al., 2020) 作为一种*视觉目标*任务，可以表述为“请重新排列物体以匹配这张 `{scene_image}`”，
*少样本模仿*则可以在提示词中嵌入视频片段：“请让木块遵循这段运动轨迹：$\{\texttt{frame}_{1}\},\{\texttt{frame}_{2}\},\{\texttt{frame}_{3}\},\{\texttt{frame}_{4}\}$”。
多模态提示词不仅比单一模态具有更强的表达能力，还为训练通用机器人提供了**统一的序列 IO 接口**。过去，不同的机器人操作任务需要各自独立的策略架构，目标函数，数据管线与训练流程 (Aceituno et al., 2021; Stengel-Eskin et al., 2022; Lynch & Sermanet, 2021)，导致机器人系统彼此孤立，难以组合应用于丰富的现实场景。相反，我们的多模态提示词接口使我们能够充分利用大 Transformer 模型领域的最新进展 (Lin et al., 2021; Tay et al., 2020; Khan et al., 2021)，从而开发出可扩展的多任务机器人学习器。
:::

:::bi

To systematically evaluate agents with multimodal prompts, we develop a new benchmark, named VIMA-Bench, built on the Ravens simulator (Zeng et al., 2020; Shridhar et al., 2021). We provide 17 representative tasks with multimodal prompt templates. Each task can be procedurally instantiated into thousands of instances by various combinations of textures and tabletop objects. VIMA-Bench establishes a four-level protocol to evaluate progressively stronger generalization capabilities, from randomized object placement to novel tasks (Fig. 2).

:::zh

为了系统性地评测基于多模态提示词的智能体，我们在 Ravens 仿真器 (Zeng et al., 2020; Shridhar et al., 2021) 的基础上构建了一个名为 VIMA-Bench 的新基准测试。我们提供了 17 个带有多模态提示词模板的代表性任务。通过将不同纹理与桌面物体进行组合，每个任务都可以程序化地实例化为数千个具体任务实例。VIMA-Bench 建立了一套四级评测协议，用于从随机物体放置到新任务逐步考察更强的泛化能力（图 2）。
:::

:::bi

To this end, we introduce the **Vi**suo**M**otor **A**ttention agent (VIMA) to learn robot manipulation from multimodal prompts. The model architecture follows the encoder-decoder transformer design proven to be effective and scalable in NLP (Raffel et al., 2020). VIMA encodes an input sequence of interleaving textual and visual prompt tokens with a pre-trained language model (Tsimpoukelli et al., 2021) and decodes robot control actions autoregressively for each environment interaction step. The transformer decoder is conditioned on the prompt via cross-attention layers that alternate with the usual causal self-attention.
Instead of operating on raw images, VIMA adopts an object-centric approach. We parse all images in the prompt or observation into objects by off-the-shelf then domain fine-tuned detectors (He et al., 2017) and flatten them into sequences of object tokens.
To demonstrate the scalability of VIMA, we train a spectrum of 7 models ranging from 2M to 200M parameters.
Our approach outperforms other design alternatives, such as image patch tokens (Reed et al., 2022), image Perceiver (Jaegle et al., 2021b; Alayrac et al., 2022), and decoder-only conditioning (Radford et al., 2018).
VIMA obtains consistent performance gains across all four levels of zero-shot generalization and all model capacities, in some cases by a large margin (up to $2.9\times$ task success rate given the same amount of training data, and $2.7\times$ better even with $10\times$ less data).
We open-source the simulation environment, training dataset, algorithm code, and pre-trained model checkpoints to ensure reproducibility and facilitate future work from the community.
These materials along with video demos are available at [vimalabs.github.io](https://vimalabs.github.io/).

:::zh

为此，我们提出了**视觉运动注意力**（**Vi**suo**M**otor **A**ttention，VIMA）智能体，用于从多模态提示词中学习机器人操作。其模型架构遵循在 NLP 领域中已被证明既有效又具备可扩展性的编码器-解码器 Transformer 设计 (Raffel et al., 2020)。VIMA 使用预训练语言模型 (Tsimpoukelli et al., 2021) 对交织文本与视觉提示词 token 的输入序列进行编码，并在每个环境交互步骤中自回归地解码机器人控制动作。Transformer 解码器通过与常规因果自注意力层交替排列的交叉注意力层，以提示词作为条件输入。
VIMA 不直接处理原始图像，而是采用以物体为中心的方法。我们通过先基于现成版本再经领域微调的目标检测器 (He et al., 2017) 将提示词或观测中的所有图像解析为单个物体，并将其展平为物体 token 序列。
为了展示 VIMA 的可扩展性，我们训练了参数量从 2M 到 200M 不等的共 7 个模型。
我们的方法优于其他备选设计方案，例如图像块（patch）token (Reed et al., 2022)，图像 Perceiver (Jaegle et al., 2021b; Alayrac et al., 2022)，以及仅解码器（decoder-only）条件机制 (Radford et al., 2018)。
VIMA 在全部四个零样本泛化层级以及所有模型容量上都取得了稳定的性能提升，在部分情况下大幅领先（在相同训练数据下任务成功率最高可达 $2.9\times$，甚至在数据少 $10\times$ 时表现仍优出 $2.7\times$）。
我们开源了仿真环境，训练数据集，算法代码以及预训练模型检查点，以确保可复现性并促进社区的后续研究。
这些资源连同视频演示均可在 [vimalabs.github.io](https://vimalabs.github.io/) 获取。
:::

:::annotation
全文最值得先抓住的是一对核心设计共振：前端用域内微调 Mask R-CNN 把所有提示词图与观测图切成“以物体为中心的”不定长物体 token，后端则通过交叉注意力层逐层检索冻结 T5 编码好的提示词特征。后文多组消融实验证明这两个选择缺一不可。
:::

:::figure
![Evaluation Protocol in VIMA-Bench. We design 4 levels of evaluation settings to](./images/vima/fig-02.png)

Figure 2: **Evaluation Protocol in VIMA-Bench.** We design 4 levels of evaluation settings to systematically measure the zero-shot generalization capability of an agent. Each level deviates more from the training distribution, and thus is strictly more challenging than the previous level.

:::zh
图 2：VIMA-Bench 四级零样本泛化评测协议。从左到右依次从训练集过渡到 L1 放置泛化（物体桌面位姿随机重排），L2 组合泛化（已见形状与已见纹理的新配对），L3 新物体泛化（从未见过的物体几何与纹理）以及 L4 新任务泛化（全新提示词模板与概念）。
:::
:::

:::figure
![VIMA Architecture. We encode the multimodal prompts with a pre-trained T5](./images/vima/fig-03.png)

Figure 3: **VIMA Architecture.** We encode the multimodal prompts with a pre-trained T5 model, and condition the robot controller on the prompt through cross-attention layers. The controller is a causal transformer decoder consisting of alternating self and cross attention layers that predicts motor commands conditioned on prompts and interaction history.

:::zh
图 3：VIMA 模型整体架构。左侧多模态提示词经过冻结的 T5（雪花标记）编码为混合 prompt token 序列，右侧每个时间步由目标编码器提取正视角与俯视角中的物体 token 并与历史动作 $a_1$，$a_2$ 交织构成历史序列，解码器通过交替排列的交叉注意力层和因果自注意力层自回归输出动作指令 $a_t$。
:::
:::

## 用于任务指定的多模态提示词（2 Multimodal Prompts for Task Specification）

:::bi

A central and open problem in robot learning is task specification (Agrawal, 2022). In prior literature (Stepputtis et al., 2020; Dasari & Gupta, 2020; Brunke et al., 2021b), different tasks often require diverse and incompatible interfaces, resulting in siloed robot systems that do not generalize well across tasks. Our key insight is that various task specification paradigms (such as goal conditioning, video demonstration, natural language instruction) can all be instantiated as multimodal prompts (Fig. 1). Concretely, a multimodal prompt $\mathcal{P}$ of length $l$ is defined as an ordered sequence of arbitrarily interleaved texts and images $\mathcal{P}\coloneqq\begin{bmatrix}x_{1},x_{2},\ldots,x_{l}\end{bmatrix}$, where each element $x_{i}\in\{\text{text},\text{image}\}$.

:::zh

机器人学习中的一个核心开放问题是任务指定 (Agrawal, 2022)。在既有文献中 (Stepputtis et al., 2020; Dasari & Gupta, 2020; Brunke et al., 2021b)，不同任务往往需要多样化且互不兼容的接口，从而导致机器人系统彼此孤立，难以跨任务良好泛化。我们的核心洞察是，各种任务指定范式（例如目标条件设定，视频演示，自然语言指令）都可以实例化为多模态提示词（图 1）。具体而言，长度为 $l$ 的多模态提示词 $\mathcal{P}$ 定义为一个由文本和图像任意交织而成的有序序列 $\mathcal{P}\coloneqq\begin{bmatrix}x_{1},x_{2},\ldots,x_{l}\end{bmatrix}$，其中每个元素 $x_{i}\in\{\text{text},\text{image}\}$。
:::

:::annotation
这个形式化极其干净。提示词 $\mathcal{P} = [x_1, \dots, x_l]$ 允许图像块与文本词元出现在序列中任何位置，不仅解决了自然语言很难精确描述的桌面相对坐标，空间形状与动作关键帧问题，还天然让多步视觉记忆（例如先把目标放到容器再复位）顺理成章地塞进单条指令里。
:::

#### 任务套件（Task Suite）

:::bi

The flexibility afforded by multimodal prompts allows us to specify and build models for a variety of task specification formats. Here we consider the following six categories.

:::zh

多模态提示词所带来的灵活性使我们能够针对多种任务指定格式来描述任务并构建模型。这里我们考虑以下六类任务。
:::

:::bi

- **1.** **Simple object manipulation.** Simple tasks like “put `<object>` into `<container>`”, where each image in the prompt corresponds to a single object;
- **2.** **Visual goal reaching.** Manipulating objects to reach a goal configuration, *e.g.*, *Rearrangement* (Batra et al., 2020);
- **3.** **Novel concept grounding.** The prompt contains unfamiliar words like “dax” and “blicket”, which are explained by in-prompt images and then immediately used in an instruction. This tests the agent’s ability to rapidly internalize new concepts;
- **4.** **One-shot video imitation.** Watching a video demonstration and learning to reproduce the same motion trajectory for a particular object;
- **5.** **Visual constraint satisfaction.** The robot must manipulate the objects carefully and avoid violating the (safety) constraints;
- **6.** **Visual reasoning.** Tasks that require reasoning skills, such as appearance matching “move all objects with same textures as `<object>` into `<container>`”, and visual memory “put `<object>` in `<container>` and then restore to their original position”.

:::zh

- **1.** **简单物体操作。** 类似“把 `<object>` 放进 `<container>`”的简单任务，其中提示词里的每张图像都对应单个物体。
- **2.** **视觉目标达成。** 操作物体以达到目标构型，例如*重排*（*Rearrangement*）(Batra et al., 2020)。
- **3.** **新概念落地。** 提示词中包含诸如“dax”和“blicket”之类的生词，这些词会通过提示词内的图像加以解释，并随即用于指令中。这测试了智能体快速内化新概念的能力。
- **4.** **单样本视频模仿。** 观看一段视频演示，并学习为特定物体复现相同的运动轨迹。
- **5.** **视觉约束满足。** 机器人必须小心操作物体，避免违反（安全）约束。
- **6.** **视觉推理。** 需要推理能力的任务，例如外观匹配“将所有与 `<object>` 具有相同纹理的物体移入 `<container>`”，以及视觉记忆“先把 `<object>` 放进 `<container>`，然后再恢复到它们原来的位置”。
:::

:::bi

Note that these six categories are not mutually exclusive. For example, a task may introduce a previously unseen verb (*Novel Concept*) by showing a video demonstration, or combine goal reaching with visual reasoning. More details about the task suite are discussed in Appendix, Sec. B.

:::zh

需要注意的是，这六个类别并非互斥。例如，一项任务可以通过展示视频演示来引入先前未见过的动词（*新概念*），或者将目标达成与视觉推理结合起来。关于该任务套件的更多细节将在附录 B 节中讨论。
:::

## VIMA-Bench：多模态机器人学习基准测试（3 VIMA-Bench: Benchmark for Multimodal Robot Learning）

#### 仿真环境（Simulation Environment）

:::bi

Existing benchmarks are generally geared towards a particular task specification. To our knowledge, there is no benchmark that provides a rich suite of multimodal tasks and a comprehensive testbed for targeted probing of agent capabilities. To this end, we introduce a new benchmark suite for multimodal robot learning called VIMA-Bench. We build our benchmark by extending the Ravens robot simulator (Zeng et al., 2020). VIMA-Bench supports extensible collections of objects and textures to compose multimodal prompts and to procedurally generate a large number of tasks. Specifically, we provide 17 tasks with multimodal prompt templates, which can be instantiated into thousands of task instances. Each task belongs to one or more of the 6 task categories mentioned above. VIMA-Bench can generate large quantities of imitation learning data via scripted oracle agents. More details are elaborated in Appendix, Sec. A.

:::zh

现有的基准测试通常只针对某一种特定的任务指定方式。据我们所知，目前尚无能够提供丰富多模态任务套件以及全面测试平台来有针对性地探测智能体能力的基准测试。为此，我们推出了一个名为 VIMA-Bench 的全新多模态机器人学习基准测试套件。我们通过扩展 Ravens 机器人仿真器 (Zeng et al., 2020) 来构建该基准测试。VIMA-Bench 支持可扩展的物体与纹理集合，用于组合多模态提示词并程序化生成大量任务。具体而言，我们提供了 17 个带有多模态提示词模板的任务，它们可以被实例化为数千个任务实例。每个任务都属于上述 6 个任务类别中的一个或多个。VIMA-Bench 能够通过脚本专家（oracle）智能体生成大量模仿学习数据。更多细节详见附录 A 节。
:::

#### 观测与动作（Observation and Actions）

:::bi

The observation space of our simulator includes RGB images rendered from both frontal view and top-down view. Ground-truth object segmentation and bounding boxes are also provided for training object-centric models (Sec. 4). We inherit the high-level action space from Zeng et al. (2020), which consists of primitive motor skills like “pick and place” and “wipe”. These are parameterized by poses of the end effector. Our simulator also features scripted oracle programs that can generate expert demonstrations by using privileged simulator state information, such as the precise location of all objects, and the ground-truth interpretation of the multimodal instruction.

:::zh

我们仿真器的观测空间包括从前视角和俯视角渲染的 RGB 图像。同时还提供物体分割与边界框的真值，用于训练以物体为中心的模型（第 4 节）。我们沿用了 Zeng et al. (2020) 中的高层动作空间，其中包括“抓取并放置（pick and place）”和“擦拭（wipe）”等基元运动技能，这些技能由末端执行器的位姿进行参数化。此外，我们的仿真器还配备了脚本专家程序，能够利用特权仿真器状态信息（例如所有物体的精确位置以及多模态指令的真实语义解析）来生成专家演示。
:::

#### 训练数据集（Training Dataset）

:::bi

We leverage oracles to generate a large offline dataset of expert trajectories for imitation learning. Our dataset includes 50K trajectories per task, and 650K successful trajectories in total. We hold out a subset of objects and textures for evaluation and designate 4 out of 17 tasks as a testbed for zero-shot generalization.

:::zh

我们利用脚本专家生成了一个用于模仿学习的大规模离线专家轨迹数据集。该数据集每个任务包含 50K 条轨迹，总计包含 650K 条成功轨迹。我们留出一部分物体和纹理用于评测，并将 17 个任务中的 4 个指定为零样本泛化的测试平台。
:::

#### 评测零样本泛化（Evaluating Zero-Shot Generalization）

:::bi

Each task in VIMA-Bench has a binary success criterion and does not provide partial reward.
During test time, we execute agent policies in the simulator for multiple episodes to compute a percentage success rate.
The average success rate over all evaluated tasks will be the final reported metric.

:::zh

VIMA-Bench 中的每个任务都采用二元成功判据，不提供部分奖励。
在测试阶段，我们在仿真器中执行智能体策略多个回合，以计算百分比成功率。
所有被评测任务的平均成功率将作为最终报告指标。
:::

:::bi

We design a four-level evaluation protocol (Fig. 2) to systematically probe the generalization capabilities of learned agents.
Each level deviates more from the training distribution, and is thus strictly harder than the previous one.

:::zh

我们设计了一套四级评测协议（图 2），以系统性地探测所学智能体的泛化能力。
每一级相较于前一级都更偏离训练分布，因此在难度上严格递增。
:::

:::bi

- **1.** **Placement generalization.** All prompts are seen verbatim during training, but only the placement of objects on the tabletop is randomized at testing;
- **2.** **Combinatorial generalization.** All textures and objects are seen during training, but new combinations of them appear in testing;
- **3.** **Novel object generalization.** Test prompts and the simulated workspace include novel textures and objects;
- **4.** **Novel task generalization.** New tasks with novel prompt templates at test time.

:::zh

- **1.** **放置泛化。** 所有提示词在训练期间均原字出现过，但在测试时仅对桌面上物体的放置位置进行随机化。
- **2.** **组合泛化。** 所有纹理和物体在训练期间均已见过，但在测试时会出现它们的新组合。
- **3.** **新物体泛化。** 测试提示词与仿真工作区中包含全新的纹理和物体。
- **4.** **新任务泛化。** 在测试时出现带有全新提示词模板的新任务。
:::

:::annotation
四级评测协议是 VIMA-Bench 极具参考价值的地方：从 L1 仅打乱摆放位姿，到 L2 训练期见过的形状与纹理重新排列组合，再到 L3 全新几何与材质物体，最后到 L4 训练分布外从未见过的新任务模板。逐级剥开评估能一眼看出模型究竟在背训练轨迹还是真正学会泛化。
:::

:::figure
![Scaling model and data. Top : We compare performance of different methods with](./images/vima/fig-04.svg)

Figure 4: **Scaling model and data.** *Top*: We compare performance of different methods with model sizes ranging from 2M to 200M parameters. Across all model sizes and generalization levels, VIMA outperforms baseline variants. *Bottom*: For a fixed model size of 92M parameters we compare the effect of imitation learning dataset size with $0.1\%$, $1\%$, $10\%$, and full data. VIMA is extremely sample efficient and can achieve performance comparable to other methods with $10\times$ less data.

:::zh
图 4（汉化重构）：模型容量扩展与训练数据规模扩展对比曲线。上图对比 2M 至 200M 参数量下四种架构在 L1 至 L4 全部泛化层级的成功率（VIMA 在所有容量与层级全面领先），下图固定 92M 参数量对比 0.1%，1%，10% 与 100% 模仿学习数据规模的表现（VIMA 仅用 10% 数据即可全面超越全量数据的对比基线，在最难的 L4 上使用 1% 数据即反超全量基线）。
:::
:::

## VIMA：视觉运动注意力智能体（4 VIMA: Visuomotor Attention Agent）

:::bi

Our goal is to build a robot agent capable of performing any task specified by multimodal prompts.
There is no prior method that works out of the box with multimodal prompts.
To learn an effective multi-task robot policy, we propose VIMA, a robot agent with a multi-task encoder-decoder architecture and object-centric design (Fig. 3). Concretely, we learn a robot policy $\pi(a_{t}|\mathcal{P},\mathcal{H})$, where $\mathcal{H}\coloneqq\begin{bmatrix}o_{1},a_{1},o_{2},a_{2},\ldots,o_{t}\end{bmatrix}$ denotes the past interaction history, and $o_{t}\in\mathcal{O},a_{t}\in\mathcal{A}$ are observations and actions at each interaction steps.
We encode multimodal prompts via a *frozen* pre-trained language model and decode robot waypoint commands conditioned on the encoded prompts via cross-attention layers.
Unlike prior work (Florence et al., 2019; Sieb et al., 2019; Zhu et al., 2022), VIMA adopts an object-centric representation that computes tokens from bounding box coordinates and cropped RGB patches.

:::zh

我们的目标是构建一个能够执行任意由多模态提示词所指定任务的机器人智能体。
此前没有任何方法能够开箱即用地处理多模态提示词。
为了学习一个高效的多任务机器人策略，我们提出了 VIMA，一种采用多任务编码器-解码器架构和以物体为中心设计的机器人智能体（图 3）。具体而言，我们学习一个机器人策略 $\pi(a_{t}|\mathcal{P},\mathcal{H})$，其中 $\mathcal{H}\coloneqq\begin{bmatrix}o_{1},a_{1},o_{2},a_{2},\ldots,o_{t}\end{bmatrix}$ 表示过往的交互历史，$o_{t}\in\mathcal{O},a_{t}\in\mathcal{A}$ 分别为每个交互步骤中的观测与动作。
我们通过一个参数*冻结*的预训练语言模型对多模态提示词进行编码，并通过交叉注意力层以编码后的提示词为条件来解码机器人路径点（waypoint）指令。
与先前工作不同 (Florence et al., 2019; Sieb et al., 2019; Zhu et al., 2022)，VIMA 采用以物体为中心的表征，根据边界框坐标与裁剪后的 RGB 图像块来计算 token。
:::

#### Token 化（Tokenization）

:::bi

There are $3$ formats of raw input in the prompt — text, image of a single object, and image of a full tabletop scene (*e.g.*, for *Rearrangement* or imitation from video frames).
For **text inputs**, we use pre-trained T5 tokenizer and word embedding to obtain word tokens.
For **images of full scenes**, we first extract individual objects using domain fine-tuned Mask R-CNN (He et al., 2017) (Appendix, Sec. C.4).
Each object is represented as a bounding box and a cropped image. We then compute object tokens by encoding them with a bounding box encoder and a ViT (Dosovitskiy et al., 2020), respectively. Since Mask R-CNN is imperfect, the bounding boxes can be noisy and the cropped images may have irrelevant pixels. For **images of single objects**, we obtain tokens in the same way except with a dummy bounding box.
Prompt tokenization produces a sequence of interleaved textual and visual tokens. We then follow the practice in Tsimpoukelli et al. (2021) and encode the prompt via a pre-trained T5 encoder (Raffel et al., 2020). Since T5 has been pre-trained on large text corpora, VIMA inherits the semantic understanding capability and robustness properties. To accommodate tokens from new modalities, we insert MLPs between non-textual tokens and T5.

:::zh

提示词中的原始输入有 $3$ 种格式：文本，单个物体的图像，以及完整桌面场景的图像（例如用于*重排*或基于视频帧的模仿学习）。
对于**文本输入**，我们使用预训练的 T5 分词器（tokenizer）和词嵌入来获取词 token。
对于**完整场景的图像**，我们首先使用经过领域微调的 Mask R-CNN (He et al., 2017) 提取各个物体（附录 C.4 节）。
每个物体被表示为边界框和裁剪后的图像。随后，我们分别用边界框编码器和 ViT (Dosovitskiy et al., 2020) 对它们进行编码，从而计算得到物体 token。由于 Mask R-CNN 并非完美，边界框可能存在噪声，裁剪图像也可能包含无关像素。对于**单个物体的图像**，我们采用相同的方式获取 token，区别仅在于使用一个虚拟（dummy）边界框。
提示词 token 化会生成一个文本与视觉 token 交织的序列。随后，我们遵循 Tsimpoukelli et al. (2021) 的做法，通过预训练的 T5 编码器 (Raffel et al., 2020) 对提示词进行编码。由于 T5 已在大规模文本语料上预训练，VIMA 继承了其语义理解能力与鲁棒性。为了适配来自新模态的 token，我们在非文本 token 与 T5 之间插入了多层感知机（MLP）。
:::

:::annotation
这里其实有一个很工程化却非常有效的小细节：完整场景裁剪框和单个孤立物体图共用同一个物体 token 管道（后者仅喂入一个占位虚拟框），既省去单独编码分支，又让多模态 T5 编码器通过中间的适配器 MLP 把两类图当成同构实体对齐起来。
:::

#### 机器人控制器（Robot Controller）

:::bi

A challenging aspect of designing a multi-task policy is to select a suitable conditioning mechanism. In our schema (Fig. 3), the robot controller (decoder) is conditioned on the prompt sequence $\mathcal{P}$ by a series of cross-attention layers between $\mathcal{P}$ and the trajectory history sequence $\mathcal{H}$.
We compute key $K_{\mathcal{P}}$ and value $V_{\mathcal{P}}$ sequences from the prompt and query $Q_{\mathcal{H}}$ from the trajectory history, following the encoder-decoder convention in Raffel et al. (2020).
Each cross-attention layer then generates an output sequence $\mathcal{H}^{\prime}=\text{softmax}\left(\frac{Q_{\mathcal{H}}K^{\intercal}_{\mathcal{P}}}{\sqrt{d}}\right)V_{\mathcal{P}}$, where $d$ is the embedding dimension.
Residual connections are added to connect higher layers with the input rollout trajectory sequence.
The cross-attention design enjoys three advantages: 1) strengthened connection to prompt; 2) intact and deep flow of the original prompt tokens; and 3) better computational efficiency. VIMA decoder consists of $L$ alternating cross-attention and self-attention layers. Finally, we follow common practice (Baker et al., 2022) to map predicted action tokens to discretized poses of the robot arm.
See Appendix, Sec. C.2 for more details.

:::zh

设计多任务策略的一个难点在于选择合适的条件注入机制。在我们的方案中（图 3），机器人控制器（解码器）通过在提示词序列 $\mathcal{P}$ 与轨迹历史序列 $\mathcal{H}$ 之间引入一系列交叉注意力层，来以 $\mathcal{P}$ 作为条件。
遵循 Raffel et al. (2020) 中的编码器-解码器惯例，我们从提示词中计算键（key）序列 $K_{\mathcal{P}}$ 和值（value）序列 $V_{\mathcal{P}}$，并从轨迹历史中计算查询（query）序列 $Q_{\mathcal{H}}$。
随后，每个交叉注意力层生成一个输出序列 $\mathcal{H}^{\prime}=\text{softmax}\left(\frac{Q_{\mathcal{H}}K^{\intercal}_{\mathcal{P}}}{\sqrt{d}}\right)V_{\mathcal{P}}$，其中 $d$ 为嵌入维度。
此外还添加了残差连接，以将更高层与输入的推演（rollout）轨迹序列连接起来。
这种交叉注意力设计具有三项优势：1) 强化了与提示词的关联，2) 保持了原始提示词 token 完整且深层的流动，以及 3) 更高的计算效率。VIMA 解码器由 $L$ 个交替排列的交叉注意力层和自注意力层组成。最后，我们遵循常见做法 (Baker et al., 2022)，将预测出的动作 token 映射为机械臂的离散化位姿。
更多细节见附录 C.2 节。
:::

#### 训练（Training）

:::bi

We follow behavioral cloning to train our models by minimizing the negative log-likelihood of predicted actions. Concretely, for a trajectory with $T$ steps, we optimize $\min_{\theta}\sum_{t=1}^{T}-\log\pi_{\theta}(a_{t}|\mathcal{P},\mathcal{H})$. The entire training is conducted on an offline dataset with no simulator access.
To make VIMA robust to detection inaccuracies and failures, we apply *object augmentation* by randomly injecting *false-positive* detection outputs.
After training, we select model checkpoints for evaluation based on the aggregated accuracy on a held-out validation set. The evaluation involves interacting with the physics simulator.
We follow the best practices to train Transformer models.
See Appendix, Sec. D for comprehensive training hyperparameters.

:::zh

我们采用行为克隆来训练模型，通过最小化预测动作的负对数似然进行优化。具体而言，对于包含 $T$ 个步骤的轨迹，我们优化目标 $\min_{\theta}\sum_{t=1}^{T}-\log\pi_{\theta}(a_{t}|\mathcal{P},\mathcal{H})$。整个训练过程均在离线数据集上进行，不访问仿真器。
为了使 VIMA 对检测不准确与检测失败具有鲁棒性，我们通过随机注入*假阳性*检测输出来应用*物体增强*。
训练完成后，我们依据留出验证集上的综合准确率来挑选用于评测的模型检查点。评测过程涉及与物理仿真器的交互。
我们遵循训练 Transformer 模型的最佳实践。
完整的训练超参数见附录 D 节。
:::

:::annotation
为了防止推理期目标检测器出现虚警或边框抖动拖垮策略，作者在行为克隆训练期间随机往观测序列里注入“假阳性物体 token”（每步约 5% 概率塞入一个随机裁切干扰框）。配合后文 Mask R-CNN 偏向高召回率的阈值策略，实测仅以极微弱精度代价逼近仿真器真值检测上限。
:::

## 实验（5 Experiments）

:::bi

In this section, we aim to answer three main questions:

:::zh

在本节中，我们旨在回答三个核心问题：
:::

:::bi

- **1.** What is the best recipe for building multi-task transformer-based robot agents with multimodal prompts?
- **2.** What are the **scaling properties** of our approach in model capacity and data size?
- **3.** How do different components, such as visual tokenizers, prompt conditioning, and prompt encoding, affect robot performance?

:::zh

- **1.** 构建基于 Transformer 且结合多模态提示词的多任务机器人智能体，最佳方案是什么？
- **2.** 我们的方法在模型容量和数据规模方面的**规模扩展特性**如何？
- **3.** 不同的组件（例如视觉 tokenizer，提示词条件注入以及提示词编码）如何影响机器人的性能？
:::

### 基线方法（5.1 Baselines）

:::bi

Because there is no prior method that works out of the box with our multimodal prompting setup, we make our best effort to select a number of representative transformer-based agent architectures as baselines, and re-interpret them to be compatible with VIMA-Bench:

:::zh

由于此前没有任何方法能够开箱即用地适配我们的多模态提示词设定，我们尽最大努力选取了若干具有代表性的基于 Transformer 的智能体架构作为基线，并对其进行重新适配以兼容 VIMA-Bench：
:::

:::bi

**Gato** (Reed et al., 2022) introduces a decoder-only model that solves tasks from multiple domains where tasks are specified by prompting the model with the observation and action subsequence. For a fair comparison, we provide the same conditioning as VIMA, *i.e.*, our multimodal encoded prompts. Input images are divided into patches and encoded by a ViT model to produce observation tokens.
This variant is referred to as “**VIMA-Gato**”.

:::zh

**Gato** (Reed et al., 2022) 提出了一种纯解码器（decoder-only）模型，能够解决来自多个领域的任务，其中任务通过观测和动作子序列向模型提供提示来指定。为了公平对比，我们为其提供与 VIMA 相同的条件信息，即我们经过多模态编码的提示词。输入图像被划分为图像块（patch），并由 ViT 模型编码以生成观测 token。
这一变体被称为“**VIMA-Gato**”。
:::

:::bi

**Flamingo** (Alayrac et al., 2022) is a vision-language model that learns to generate textual completion in response to multimodal prompts. It embeds a variable number of prompt images into a fixed number of tokens via Perceiver (Jaegle et al., 2021b), and conditions the language decoder on the encoded prompt by cross-attention.
Flamingo does not work with embodied agents out of the box.
We adapt it to support decision-making by replacing the output layer with robot action heads.
We denote the method as “**VIMA-Flamingo**”.

:::zh

**Flamingo** (Alayrac et al., 2022) 是一种视觉语言模型，学习根据多模态提示词生成文本补全。它通过 Perceiver (Jaegle et al., 2021b) 将数量可变的提示图像嵌入为固定数量的 token，并通过交叉注意力将编码后的提示词作为条件注入语言解码器。
Flamingo 无法开箱即用地直接用于具身智能体。
我们通过将输出层替换为机器人动作头（action head）来对其进行改造，使其支持决策任务。
我们将该方法记为“**VIMA-Flamingo**”。
:::

:::bi

**VIMA-GPT** is a decoder-only architecture conditioned on tokenized multimodal prompts. It autoregressively decodes the next actions given instructions and interaction histories. Similar to prior work (Chen et al., 2021; Janner et al., 2021), it encodes an image into a single *state* token by a ViT encoder and prepends the rollout trajectory with prompt tokens. This baseline does not use cross-attention.

:::zh

**VIMA-GPT** 是一种以 token 化的多模态提示词为条件的纯解码器架构。它在给定指令和交互历史的条件下自回归地解码下一步动作。与先前工作 (Chen et al., 2021; Janner et al., 2021) 类似，它使用 ViT 编码器将每张图像编码为单个*状态*（state）token，并将提示词 token 拼接在交互轨迹（rollout trajectory）之前。该基线方法不使用交叉注意力。
:::

:::bi

A more detailed comparison between these variants can be found in Appendix, Sec. C.1.

:::zh

关于这些变体之间更详细的对比，可参见附录第 C.1 节。
:::

### 评测结果（5.2 Evaluation Results）

:::bi

We compare VIMA against the baseline variants on four levels of generalization provided in our benchmark for different model and training dataset sizes.
Our empirical results demonstrate that VIMA’s choice of object tokens combined with cross-attention conditioning is the most effective recipe among the model designs we consider.

:::zh

我们在不同模型规模和训练数据集大小下，针对基准测试中提供的四个泛化层级将 VIMA 与各基线变体进行对比。
实验结果表明，在我们考察的所有模型设计中，VIMA 所采用的物体 token 结合交叉注意力条件注入的方案是最有效的。
:::

#### 模型规模扩展（Model Scaling）

:::bi

We train all methods for a spectrum of model capacities from 2M to 200M parameters, evenly spaced on the log scale (Fig. 4). The encoder size is kept constant (T5-Base, 111M) for all methods and excluded from the parameter count. Across *all* levels of zero-shot generalization, we find that VIMA strongly outperforms other alternatives. Although models like VIMA-Gato and VIMA-Flamingo show improved performance with bigger model sizes, VIMA consistently achieves superior performance over *all* model sizes. We note that this can only be achieved with *both* cross-attention and object token sequence representations — altering any component will significantly degrade the performance, especially in the low model capacity regime (ablations in Sec. 5.3).

:::zh

我们在从 2M 到 200M 参数量的一系列模型容量上训练所有方法，各容量在对数尺度上均匀分布（图 4）。所有方法的编码器大小均保持不变（T5-Base，111M），且不计入上述参数量统计。在*所有*零样本泛化层级上，我们发现 VIMA 都大幅优于其他替代方案。尽管 VIMA-Gato 和 VIMA-Flamingo 等模型随着模型规模增大表现出性能提升，VIMA 在*所有*模型规模下始终取得最优性能。我们注意到，这一优势只有*同时*采用交叉注意力和物体 token 序列表征才能实现，改动其中任意一个组件都会导致性能显著下降，在低模型容量区间尤为明显（消融实验见第 5.3 节）。
:::

:::annotation
注意图 4 上组数据中“参数量统计口径”的细节：T5-Base（111M）作为编码器骨干在所有对比方法里均保持固定且未计入横向 2M–200M 参数标尺。有意思的是 VIMA 在 L4 最难层级哪怕缩到 4M 控制器参数就已拿到 49.0% 成功率，而同体积像素基线几乎全部停留在 10% 上下。
:::

:::figure
![VIMA incurs much less performance drop than baselines as we evaluate on](./images/vima/fig-05.svg)

Figure 5: VIMA incurs much less performance drop than baselines as we evaluate on progressively harder settings.

:::zh
图 5（汉化重构）：难度逐级递进时的零样本泛化相对性能衰减百分比（对比 L1 基准）。从 L1 跨向 L2 和 L3 时 VIMA 几乎无明显退化（甚至略有波动提升），跨向最难的 L4 新任务时其相对性能降幅也比 VIMA-Gato，VIMA-Flamingo 与 VIMA-GPT 显著更平缓。
:::
:::

:::figure
![Ablation on visual tokenizers. We compare the performance of VIMA-200M model](./images/vima/fig-06.png)

Figure 6: **Ablation on visual tokenizers.** We compare the performance of VIMA-200M model across different visual tokenizers. Our proposed object tokens outperform all methods that learn directly from raw pixels, and *Object Perceiver* that downsamples the object sequence to a fixed number of tokens.

:::zh
图 6：不同视觉 tokenizer 在 200M 参数规模下的消融对比。上方柱状图显示结合微调 Mask R-CNN 提取变长物体 token 的 VIMA（橙色）在 L1 至 L4 几乎追平使用仿真器真值检测框的上限（Ours Oracle），且遥遥领先下采样为固定数量 token 的 Object Perceiver 以及直接从像素切片编码的 Image Patches，Image Perceiver 与 Single Image 方案。
:::
:::

#### 数据规模扩展（Data Scaling）

:::bi

Next we investigate how different methods scale with varying dataset sizes. We compare model performance at $0.1\%$, $1\%$, $10\%$ and full imitation learning dataset provided in VIMA-Bench (Fig. 4).
Note that to ensure all methods are fairly pre-trained on the same amount of data, we initialize baseline variants that directly learn from raw pixels with MVP pre-trained ViT (Xiao et al., 2022; Radosavovic et al., 2022). It is further MAE fine-tuned (He et al., 2021), using the *same* in-domain data as for the Mask R-CNN object detector. See Appendix, Sec. E.3 for detailed setup.
VIMA is extremely sample efficient and, with just $1\%$ of the data, can achieve performance similar to baseline methods trained with $10\times$ more data on L1 and L2 levels of generalization. In fact, for L4 we find that with just $1\%$ of training data, VIMA already surpasses other variants trained with *entire* dataset. Finally, across all levels with just $10\%$ of the data, VIMA can outperform other architectures trained with the full dataset by a significant margin. We hypothesize that the data efficiency can be attributed to the object-centric representation employed in the VIMA recipe, which is less prone to overfitting than learning directly from pixels in the low-data regime. This is consistent with findings from Sax et al. (2018), which demonstrates that embodied agents conditioned on mid-level visual representations tend to be significantly more sample-efficient than end-to-end control from raw pixels.

:::zh

接下来，我们探究不同方法在数据集大小变化时的扩展表现。我们对比了模型在 VIMA-Bench 所提供的 $0.1\%$，$1\%$，$10\%$ 以及全量模仿学习数据集上的性能（图 4）。
需要注意的是，为了确保所有方法在相同数据量上进行了公平的预训练，对于直接从原始像素学习的基线变体，我们采用 MVP 预训练的 ViT (Xiao et al., 2022; Radosavovic et al., 2022) 进行初始化，并进一步使用与训练 Mask R-CNN 物体检测器*相同*的域内数据进行 MAE 微调 (He et al., 2021)。详细设置见附录第 E.3 节。
VIMA 具有极高的样本效率，仅用 $1\%$ 的数据，就能在 L1 和 L2 泛化层级上取得与使用 $10\times$ 数据量训练的基线方法相当的性能。事实上，在 L4 层级上，我们发现仅用 $1\%$ 的训练数据，VIMA 就已经超越了使用*全部*数据集训练的其他变体。最终，在所有层级上，仅用 $10\%$ 的数据，VIMA 就能以显著优势超越基于全量数据集训练的其他架构。我们推测，这种数据效率可以归因于 VIMA 方案中采用的以物体为中心的表征，在低数据量情形下，它比直接从像素学习更不容易过拟合。这与 Sax et al. (2018) 的发现一致，该研究表明基于中层视觉表征的具身智能体往往比从原始像素进行的端到端控制具有显著更高的样本效率。
:::

:::annotation
数据效率的差距比模型规模更惊人。像素基线就算先经过 MVP 预训练再拿相同域内 1700 条轨迹做 MAE 自监督微调，在全量 650K 轨迹上也远不如仅看 10%（约 65K 条）数据的 VIMA。原因很直观：在多物体杂乱桌面下，把像素分割先验显式前置为物体 token 大幅减轻了策略网络死记背景纹理的负担。
:::

#### 渐进式泛化（Progressive Generalization）

:::bi

Finally, we compare the relative performance degradation as we test the models on progressively challenging zero-shot evaluation levels without further fine-tuning (Fig. 5). Our method exhibits a minimal performance regression, especially between $L1\rightarrow L2$ and $L1\rightarrow L3$. In contrast, the baselines can degrade as much as $20\%$, particularly in more difficult generalization scenarios. Although all methods degrade significantly when evaluated on $L4$ (*Novel Tasks*), the performance drop for VIMA is only *half* as severe as all other baselines. These results suggest that VIMA has developed a more generalizable policy and robust representations than the alternative approaches.

:::zh

最后，我们在不进行额外微调的情况下，在难度逐步提升的零样本评测层级上测试模型，并对比其相对性能下降幅度（图 5）。我们的方法表现出极小的性能回退，尤其是在 $L1\rightarrow L2$ 和 $L1\rightarrow L3$ 之间。相比之下，基线模型的性能下降幅度可达 $20\%$，在更具挑战性的泛化场景中尤为明显。尽管所有方法在 $L4$（*新任务*）上进行评测时都会出现显著下降，VIMA 的性能降幅仅为其他所有基线方法的*一半*。这些结果表明，与替代方法相比，VIMA 学到了更具泛化能力的策略和更鲁棒的表征。
:::

:::annotation
结合图 5 看相对衰减：当测试从同任务随机摆位（L1）推进到新组合（L2）和新物体（L3）时，VIMA-Gato 和 VIMA-GPT 等像素序列方案立刻出现两成左右的明显掉分，而 VIMA 几乎保持零衰减（甚至在 L3 上与 L1 持平），说明它真的学到了跨纹理形状组合可迁移的注意力索引，而非过拟合表面像素外观。
:::

### 消融实验（5.3 Ablation Studies）

:::bi

Through extensive experiments, we ablate different design choices in VIMA and study their impact on robot decision making.
We focus on four aspects:
visual tokenization, prompt conditioning, prompt-encoding language models, and policy robustness against distractions and corruptions.

:::zh

通过大量实验，我们对 VIMA 中的不同设计选择进行了消融分析，并研究它们对机器人决策的影响。
我们重点关注四个方面：
视觉 token 化，提示词条件注入，用于提示词编码的语言模型，以及策略对抗干扰和损坏的鲁棒性。
:::

:::figure
![Ablation on prompt conditioning. We compare our method ( xattn :](./images/vima/fig-07.svg)

Figure 7: **Ablation on prompt conditioning.** We compare our method (*xattn*: cross-attention prompt conditioning) with a vanilla transformer decoder (*gpt-decoder*) across different model sizes. Cross-attention is especially helpful in low-parameter regime and for harder generalization tasks.

:::zh
图 7（汉化重构）：提示词条件注入机制消融（交叉注意力 `xattn` 对比纯解码器序列拼接 `gpt-decoder`）。固定物体 token 表征不变，当模型容量较小（2M 至 43M）或跨入最具挑战的 L4 新任务泛化设定时，以提示词为键值输入的交叉注意力架构优势尤为突出。
:::
:::

#### 视觉 token 化（Visual Tokenization）

:::bi

As explained in Sec. 4, VIMA processes the prompt and observation images into a variable number of object tokens with a domain fine-tuned Mask R-CNN implementation. How important is this particular choice of visual tokenizer? We study 5 different variants and empirically evaluate their 4 levels of generalization performance on VIMA-Bench.
1) **Ours (Oracle)**: instead of using Mask R-CNN, we directly read out the ground-truth bounding box from the simulator. In other words, we use a perfect object detector to estimate the upper bound on the performance of this study;
2) **Object Perceiver**: we apply a Perceiver module to convert the variable number of objects detected in each frame to a *fixed* number of tokens. Perceiver is more computationally efficient because it reduces the average sequence length;
3) **Image Perceiver**: the same architecture as the *Perceiver Resampler* in VIMA-Flamingo, which converts an image to a small, fixed number of tokens;
4) **Image patches**: following VIMA-Gato, we divide an RGB frame into square patches, and extract ViT embedding tokens. The number of patches is greater than the output of Image Perceiver;
5) **Single image**: VIMA-GPT’s tokenizer, which encodes one image into a single token.

:::zh

如第 4 节所述，VIMA 使用经过域内微调的 Mask R-CNN 实现，将提示词图像和观测图像处理为数量可变的物体 token。这种特定的视觉 tokenizer 选择究竟有多重要？我们研究了 5 种不同的变体，并在 VIMA-Bench 上实证评测了它们在 4 个泛化层级上的性能。
1) **Ours (Oracle)**：不使用 Mask R-CNN，而是直接从仿真器中读取真值边界框。换句话说，我们使用一个完美的物体检测器来估计本研究的性能上限。
2) **Object Perceiver**：我们应用一个 Perceiver 模块，将每一帧中检测到的数量可变的物体转换为*固定*数量的 token。由于缩短了平均序列长度，Perceiver 在计算上更加高效。
3) **Image Perceiver**：采用与 VIMA-Flamingo 中 *Perceiver Resampler* 相同的架构，将一张图像转换为少量固定数量的 token。
4) **Image patches**：遵循 VIMA-Gato 的做法，我们将一帧 RGB 图像划分为方形图像块（patch），并提取 ViT 嵌入 token。图像块的数量多于 Image Perceiver 的输出数量。
5) **Single image**：即 VIMA-GPT 所使用的 tokenizer，将单张图像编码为单个 token。
:::

:::bi

Fig. 6 shows the ablation results. We highlight a few findings. First, we note that our Mask R-CNN detection pipeline (Appendix, Sec. C.4) **incurs a minimal performance loss** compared to the oracle bounding boxes, thanks to the object augmentation (Sec. 4) that boosts robustness during training.
Second, tokenizing from raw pixels (Image Perceiver, patches, or single embedding) consistently underperforms our object-centric format. We hypothesize that these tokenizers have to allocate extra internal capacity to parse the objects from low-level pixels, which likely impedes learning. Sax et al. (2018) echoes our finding that using mid-level vision can greatly improve agent generalization compared to an end-to-end pipeline.
Third, even though *Ours* and *Object Perceiver* both use the same object bounding box inputs, the latter is significantly worse in decision making. We conclude that it is important to directly pass the **variable-length object sequence** to the robot controller rather than downsampling to a fixed number of tokens.

:::zh

图 6 展示了消融实验结果。我们强调以下几点发现。首先，与真值边界框相比，我们的 Mask R-CNN 检测流程（附录第 C.4 节）**仅带来极小的性能损失**，这得益于在训练期间增强了鲁棒性的物体增强策略（第 4 节）。
其次，直接从原始像素进行 token 化（Image Perceiver，图像块或单个嵌入）的表现始终逊于我们以物体为中心的格式。我们推测，这些 tokenizer 必须分配额外的内部容量来从底层像素中解析物体，这很可能会阻碍学习过程。Sax et al. (2018) 也印证了我们的发现，即与端到端流程相比，使用中层视觉信息能够大幅提升智能体的泛化能力。
第三，尽管 *Ours* 和 *Object Perceiver* 使用完全相同的物体边界框输入，后者在决策任务上的表现却显著更差。由此我们得出结论，直接将**可变长度的物体序列**传递给机器人控制器，而非下采样为固定数量的 token，这一点至关重要。
:::

:::annotation
对比图 6 里 `Ours` 与 `Object Perceiver` 这组消融非常关键：两者输入的完全是同一套 Mask R-CNN 物体框，但前者保留全部不定长物体 token，后者用 Perceiver 强压成少数几个定长隐向量，结果在 L4 新任务上成功率从近 49% 直接跌到不足 8%。一旦强行瓶颈压缩，逐个物体之间的细节索引与空间属性对应关系就被压糊了。
:::

#### 提示词条件注入（Prompt Conditioning）

:::bi

VIMA conditions the robot controller (decoder) on the encoded prompt by cross-attention. A simple alternative is to concatenate the prompt $\mathcal{P}$ and interaction history $\mathcal{H}$ into one big sequence, and then apply a decoder-only transformer like GPT (Radford et al., 2018) to predict actions.
In this ablation, we keep the object tokenizer constant and only switch the conditioning mechanism to causal sequence modeling. Note that this variant is conceptually “VIMA-Gato with object tokens”. Fig. 7 shows the comparison of VIMA (`xattn`) and the `gpt-decoder` variant across 4 generalization levels. While the variant achieves comparable performance in larger models, cross-attention still dominates in the small-capacity range and generalizes better in the most challenging L4 (*Novel Task*) setting. Our hypothesis is that cross-attention helps the controller stay better focused on the prompt instruction at each interaction step. This bears a resemblance to the empirical results in Sanh et al. (2021); Wang et al. (2022b), which show that well-tuned encoder-decoder architectures can outperform GPT-3 in zero-shot generalization.

:::zh

VIMA 通过交叉注意力将编码后的提示词作为条件注入机器人控制器（解码器）。一种简单的替代方案是将提示词 $\mathcal{P}$ 和交互历史 $\mathcal{H}$ 拼接成一个长序列，然后应用类似 GPT (Radford et al., 2018) 的纯解码器 Transformer 来预测动作。
在这组消融实验中，我们保持物体 tokenizer 不变，仅将条件注入机制切换为因果序列建模。请注意，这一变体在概念上相当于“使用物体 token 的 VIMA-Gato”。图 7 展示了 VIMA（`xattn`）与 `gpt-decoder` 变体在 4 个泛化层级上的对比。尽管该变体在较大模型上取得了相近的性能，交叉注意力在小容量区间依然占据主导地位，并在最具挑战性的 L4（*新任务*）设定下泛化得更好。我们的假设是，交叉注意力有助于控制器在每一步交互中更好地聚焦于提示词指令。这与 Sanh et al. (2021); Wang et al. (2022b) 中的实证结果相似，这些研究均表明，经过良好调优的编码器-解码器架构在零样本泛化方面可以超越 GPT-3。
:::

:::annotation
图 7 的结论和视觉 tokenizer 正好形成互补。虽然纯解码器 `gpt-decoder` 配合同样优质的物体 token 在 92M 与 200M 大容量时也能追上交叉注意力 `xattn`，但在小参数预算或跨入 L4 陌生任务结构时，每层反复直接交叉查询编码提示词仍然带来了显而易见的泛化稳定器效应。
:::

#### 提示词编码（Prompt Encoding）

:::bi

We vary the size of the pre-trained T5 encoder to study the effect of prompt encoding. We experiment with three T5 capacities: `small` (30M), `base` (111M), and `large` (368M). We further fix the parameter count of the decision-making part to be 200M. For all T5 variants, we fine-tune the last two layers and freeze all other layers. We find no significant difference among the variants (Appendix, Sec. E.4), thus we set `base` as default for all our models.

:::zh

我们改变预训练 T5 编码器的规模，以研究提示词编码的影响。我们测试了三种 T5 容量：`small`（30M），`base`（111M）和 `large`（368M）。同时，我们将决策部分的参数量固定为 200M。对于所有 T5 变体，我们仅微调最后两层并冻结其余所有层。我们发现不同变体之间没有显著差异（附录第 E.4 节），因此我们将 `base` 设为所有模型的默认配置。
:::

#### 策略鲁棒性（Policy Robustness）

:::bi

We study the policy robustness against increasing number of distractors and corrupted task specifications, including incomplete prompts (randomly masking out words with `<UNK>` token) and corrupted prompts (randomly swapping words, which could have changed the task meaning altogether).
See Appendix, Sec. E.5 for exact setup and results. VIMA exhibits minimal performance degradation with increased distractors and minor decrease with corrupted prompts.
We attribute this robustness to the high-quality pre-trained T5 backbone.

:::zh

我们研究了策略面对干扰物数量增加以及任务描述受损时的鲁棒性，后者包括不完整的提示词（使用 `<UNK>` token 随机掩蔽部分词语）和损坏的提示词（随机交换词语位置，这可能会彻底改变任务的含义）。
具体实验设置与结果见附录第 E.5 节。随着干扰物数量增加，VIMA 仅表现出极小的性能退化，在面对损坏的提示词时也仅有轻微下降。
我们将这种鲁棒性归功于高质量的预训练 T5 主干网络。
:::

:::annotation
在策略鲁棒性上（详见表 14 与表 15），当把提示词里的单词打乱语序甚至随机替换成 `<UNK>` 掩码，乃至场上塞进更多干扰物体时，200M 规模的 VIMA 成功率降幅都被控制在几个百分点以内，这背后很大程度归功于冻结微调的 T5 语言主干对残缺语法仍能保留稳定的上下文语义骨架。
:::

## 相关工作（6 Related Work）

#### 基于序列建模的多任务学习（Multi-Task Learning by Sequence Modeling）

:::bi

Transformers (Vaswani et al., 2017) have enabled task unification across many AI domains (Brown et al., 2020; Chen et al., 2022a; Chen et al., 2022b; Lu et al., 2022; Wang et al., 2022c).
For example, in **NLP**,
the Natural Language Decathlon (McCann et al., 2018) adopts a consistent question-answering format for a suite of 10 NLP tasks.
T5 (Raffel et al., 2020) unifies all language problems into the same text-to-text format. GPT-3 (Brown et al., 2020) and Megatron (Shoeybi et al., 2019) demonstrate emergent behaviours of intuitive task specifications by zero-shot prompting.
In **computer vision**, Pix2Seq (Chen et al., 2022b) casts many vision problems into a unified sequence format.
Florence (Yuan et al., 2021), BiT (Kolesnikov et al., 2020), and MuST (Ghiasi et al., 2021) pre-train shared backbone models at scale for general visual representations and transfer them to downstream tasks.
In **multimodal learning**,
Perceiver (Jaegle et al., 2021b; Jaegle et al., 2021a) proposes an efficient architecture to handle structured inputs and outputs.
Flamingo (Alayrac et al., 2022) and Frozen (Tsimpoukelli et al., 2021) design a universal API that ingests interleaving sequences of images and text and generates free-form text. Gato (Reed et al., 2022) is a massively multi-task model across NLP, vision, and embodied agents. Our work is most similar in spirit to Gato, but we focus primarily on enabling an intuitive multimodal prompting interface for a generalist robot agent.

:::zh

Transformer (Vaswani et al., 2017) 促成了众多 AI 领域中的任务统一 (Brown et al., 2020; Chen et al., 2022a; Chen et al., 2022b; Lu et al., 2022; Wang et al., 2022c)。
例如，在 **NLP** 领域，
Natural Language Decathlon (McCann et al., 2018) 为一组 10 项 NLP 任务采用了一致的问答格式。
T5 (Raffel et al., 2020) 将所有语言问题统一为相同的文本到文本（text-to-text）格式。GPT-3 (Brown et al., 2020) 和 Megatron (Shoeybi et al., 2019) 展示了通过零样本提示实现直观任务指定的涌现行为。
在**计算机视觉**领域，Pix2Seq (Chen et al., 2022b) 将诸多视觉问题转化为统一的序列格式。
Florence (Yuan et al., 2021)，BiT (Kolesnikov et al., 2020) 和 MuST (Ghiasi et al., 2021) 大规模预训练共享主干模型以获得通用视觉表征，并将其迁移至下游任务。
在**多模态学习**领域，
Perceiver (Jaegle et al., 2021b; Jaegle et al., 2021a) 提出了一种处理结构化输入与输出的高效架构。
Flamingo (Alayrac et al., 2022) 和 Frozen (Tsimpoukelli et al., 2021) 设计了一种通用 API，能够接收图像与文本交错排列的序列并生成自由形式的文本。Gato (Reed et al., 2022) 是一个横跨 NLP，视觉和具身智能体的大规模多任务模型。我们的工作在思路上与 Gato 最为相近，但我们主要专注于为通用机器人智能体提供直观的多模态提示词接口。
:::

#### 面向具身智能体的基础模型（Foundation Models for Embodied Agents）

:::bi

Foundation models (Bommasani et al., 2021) have demonstrated strong emergent properties. There are many ongoing efforts to replicate this success for embodied agents (Yang et al., 2023), focusing on 3 aspects.
1) **Transformer agent architecture**: Decision Transformer and Trajectory Transformer (Chen et al., 2021; Janner et al., 2021; Zheng et al., 2022; Xu et al., 2022; Xu et al., 2023) leverage the powerful self-attention models for sequential decision making. CLIPort (Shridhar et al., 2021), Perceiver-Actor (Shridhar et al., 2022), and RT-1 (Brohan et al., 2022) apply large transformers to robot manipulation tasks.
BeT (Shafiullah et al., 2022) and C-BeT (Cui et al., 2022) design novel techniques to learn from demonstrations with multiple modes with transformers.
2) **Pre-training for better representations**: MaskViT (Gupta et al., 2022b), R3M (Nair et al., 2022), VIP (Ma et al., 2022), and VC-1 (Majumdar et al., 2023) pre-train general visual representations for robotic perception. Li et al. (2022b) fine-tunes from LLM checkpoints to accelerate policy learning. MineDojo (Fan et al., 2022) and Ego4D (Grauman et al., 2021) provide large-scale multimodal databases to facilitate scalable policy training.
3) **LLMs for robot learning**: SayCan (Ahn et al., 2022) leverages PaLM (Chowdhery et al., 2022) for zero-shot concept grounding.
Huang et al. (2022a), Inner Monologue (Huang et al., 2022b) and LM-Nav (Shah et al., 2022) apply LLMs to long-horizon robot planning.
PaLM-E (Driess et al., 2023) is instead a multimodal language model that can be repurposed for sequential robotic manipulation planning.
Ours differs from these works in our novel multimodal prompting formulation, which existing LLMs do not easily support.

:::zh

基础模型 (Bommasani et al., 2021) 已经展现出强大的涌现特性。目前学界正致力于将这一成功复制到具身智能体领域 (Yang et al., 2023)，主要聚焦于 3 个方面。
1) **Transformer 智能体架构**：Decision Transformer 和 Trajectory Transformer (Chen et al., 2021; Janner et al., 2021; Zheng et al., 2022; Xu et al., 2022; Xu et al., 2023) 利用强大的自注意力模型进行序列决策。CLIPort (Shridhar et al., 2021)，Perceiver-Actor (Shridhar et al., 2022) 和 RT-1 (Brohan et al., 2022) 将大型 Transformer 应用于机器人操作任务。
BeT (Shafiullah et al., 2022) 和 C-BeT (Cui et al., 2022) 设计了新技术，借助 Transformer 从多模式（multiple modes）演示中进行学习。
2) **面向更优表征的预训练**：MaskViT (Gupta et al., 2022b)，R3M (Nair et al., 2022)，VIP (Ma et al., 2022) 和 VC-1 (Majumdar et al., 2023) 为机器人感知预训练通用视觉表征。Li et al. (2022b) 从大语言模型（LLM）检查点微调以加速策略学习。MineDojo (Fan et al., 2022) 和 Ego4D (Grauman et al., 2021) 提供了大规模多模态数据库，以促进可扩展的策略训练。
3) **面向机器人学习的大语言模型**：SayCan (Ahn et al., 2022) 利用 PaLM (Chowdhery et al., 2022) 实现零样本概念落地。
Huang et al. (2022a)，Inner Monologue (Huang et al., 2022b) 和 LM-Nav (Shah et al., 2022) 将大语言模型应用于长程（long-horizon）机器人规划。
而 PaLM-E (Driess et al., 2023) 则是一种多模态语言模型，可被复用于序列化机器人操作规划。
我们的工作与这些研究的不同之处在于我们提出的新颖多模态提示词形式，而现有的大语言模型并不容易支持这种形式。
:::

#### 机器人操作与基准测试（Robot Manipulation and Benchmarks）

:::bi

A wide range of robot manipulation tasks require different skills and task specification formats, such as instruction following (Stepputtis et al., 2020), one-shot imitation (Finn et al., 2017; Duan et al., 2017), rearrangement (Batra et al., 2020), constraint satisfaction (Brunke et al., 2021a), and reasoning (Shridhar et al., 2020).
Multiple physics simulation benchmarks are introduced to study the above tasks. For example,
iGibson (Shen et al., 2020; Li et al., 2021; Srivastava et al., 2021; Li et al., 2022a) simulates interactive household scenarios.
Ravens (Zeng et al., 2020) and Robosuite (Zhu et al., 2020; Fan et al., 2021) design various tabletop manipulation tasks with realistic robot arms.
CALVIN (Mees et al., 2021) develops long-horizon language-conditioned tasks.
Meta-World (Yu et al., 2019) is a widely used simulator benchmark studying robotics manipulation with tabletop settings.
CausalWorld (Ahmed et al., 2021) is a benchmark for causal structure and transfer learning in manipulation, requiring long-horizon planning and precise low-level motor control.
AI2-THOR (Ehsani et al., 2021; Deitke et al., 2022) is a framework that supports visual object manipulation and procedural generation of environments.
Our VIMA-Bench is the first robot learning benchmark to support multimodal-prompted tasks. We also standardize the evaluation protocol to systematically measure an agent’s generalization capabilities.

:::zh

各种机器人操作任务需要不同的技能和任务指定格式，例如指令跟随 (Stepputtis et al., 2020)，单样本模仿 (Finn et al., 2017; Duan et al., 2017)，物体重排 (Batra et al., 2020)，约束满足 (Brunke et al., 2021a) 以及推理 (Shridhar et al., 2020)。
学界已经推出了多个物理仿真基准测试来研究上述任务。例如，
iGibson (Shen et al., 2020; Li et al., 2021; Srivastava et al., 2021; Li et al., 2022a) 仿真可交互的家居场景。
Ravens (Zeng et al., 2020) 和 Robosuite (Zhu et al., 2020; Fan et al., 2021) 设计了多种配有逼真机械臂的桌面操作任务。
CALVIN (Mees et al., 2021) 开发了基于语言条件的长程任务。
Meta-World (Yu et al., 2019) 是一个广泛使用的仿真器基准测试，用于研究桌面环境下的机器人操作。
CausalWorld (Ahmed et al., 2021) 是一个用于研究操作任务中因果结构与迁移学习的基准测试，要求具备长程规划和精确的低层运动控制能力。
AI2-THOR (Ehsani et al., 2021; Deitke et al., 2022) 是一个支持视觉物体操作以及程序化环境生成的框架。
我们的 VIMA-Bench 是首个支持多模态提示词任务的机器人学习基准测试。我们还制定了标准化的评测协议，以系统地衡量智能体的泛化能力。
:::

:::bi

**An extended review can be found in Appendix, Sec. F.**

:::zh

**更详细的文献综述可见附录第 F 节。**
:::

## 结论（7 Conclusion）

:::bi

In this work, we introduce a novel *multimodal* prompting formulation that converts diverse robot manipulation tasks into a uniform sequence modeling problem.
We instantiate this formulation in VIMA-Bench, a diverse benchmark with multimodal tasks and systematic evaluation protocols for generalization.
We propose VIMA, a conceptually simple transformer-based agent capable of solving tasks such as visual goal reaching, one-shot video imitation, and novel concept grounding with a single model.
Through comprehensive experiments, we show that VIMA exhibits strong model scalability and zero-shot generalization. Therefore, we recommend our agent design as a solid starting point for future work.

:::zh

在这项工作中，我们提出了一种新颖的*多模态*提示词形式，将多样化的机器人操作任务转化为统一的序列建模问题。
我们在 VIMA-Bench 中具体实现了这一形式，这是一个包含多模态任务以及系统化泛化评测协议的多样化基准测试。
我们提出了 VIMA，一个概念简洁的基于 Transformer 的智能体，能够以单一模型解决视觉目标达成，单样本视频模仿以及新概念落地等任务。
通过全面的实验，我们表明 VIMA 展现出强大的模型可扩展性和零样本泛化能力。因此，我们推荐将我们的智能体设计作为未来研究的坚实起点。
:::

## 附录 A：仿真器细节（Appendix A: Simulator Details）

:::bi

We build our VIMA-Bench simulation suite upon the Ravens physics simulator (Zeng et al., 2020; Shridhar et al., 2021). Specifically, it is supported by PyBullet (Coumans & Bai, 2016–2021) with a Universal Robot UR5 arm. The size of the tabletop workspace is $0.5\times 1$m.
Our benchmark contains extensible sets of 3D objects and textures. Instantiated from an object-texture combination, all object instances can be rendered as RGB images appeared in multimodal prompts. Figure A.1 displays all 3D objects. Figure A.2 displays all textures.

:::zh

我们在 Ravens 物理仿真器 (Zeng et al., 2020; Shridhar et al., 2021) 的基础上构建了 VIMA-Bench 仿真套件。具体而言，它由 PyBullet (Coumans & Bai, 2016–2021) 提供底层支持，并配备了一台 Universal Robot UR5 机械臂。桌面工作空间的尺寸为 $0.5\times 1$ m。
我们的基准测试包含可扩展的 3D 物体集合与纹理集合。从物体与纹理的组合中实例化后，所有物体实例都可以被渲染为多模态提示词中出现的 RGB 图像。图 A.1 展示了所有的 3D 物体。图 A.2 展示了所有的纹理。
:::

:::figure
![Object Gallery in VIMA-Bench textured with random textures. Bowl and pan are](./images/vima/fig-08.png)

Figure A.1: **Object Gallery in VIMA-Bench** textured with random textures. Bowl and pan are from Google Scanned Objects (Downs et al., 2022), while others are from Ravens (Zeng et al., 2020).

:::zh
图 A.1：VIMA-Bench 3D 物体资产库展示。包含从 Ravens 继承的几何积木与选自 Google Scanned Objects 的碗，平底锅等日用桌面物体，表面叠加随机采样纹理。
:::
:::

:::bi

The observation space of VIMA-Bench includes RGB images from both frontal and top-down views. It also includes a one-hot vector $\in\{0,1\}^{2}$ to indicate type of the end-effector $\in\{\text{suction cup, spatula}\}$. While a suction cup is equipped in most manipulation tasks, a spatula is used in particular for visual constraint tasks, where an agent is asked to “wipe” objects. VIMA-Bench inherits the same action space from Zeng et al. (2020) and Shridhar et al. (2021), which consists of primitive actions of “pick and place” for tasks with a suction cup as the end effector, or “push” for tasks with a spatula. Both primitive actions contain two poses $\in$ $\mathbf{SE}(2)$ specifying target poses of the end effector. For the “pick and place” primitive, they represent the pick pose and the place pose. For the “push” primitive, they represent the push starting pose and push ending pose.

:::zh

VIMA-Bench 的观测空间包含来自正视角和俯视角的 RGB 图像。其中还包含一个独热向量 $\in\{0,1\}^{2}$，用于指示末端执行器的类型 $\in\{\text{suction cup, spatula}\}$。大多数操作任务配备的是吸盘，而刮铲则专门用于视觉约束任务，在这类任务中智能体被要求“擦拭（wipe）”物体。VIMA-Bench 继承了 Zeng et al. (2020) 和 Shridhar et al. (2021) 中的相同动作空间，包括以吸盘作为末端执行器时的“抓取并放置（pick and place）”原语动作，以及使用刮铲时的“推（push）”原语动作。这两种原语动作都包含两个位姿 $\in$ $\mathbf{SE}(2)$，用于指定末端执行器的目标位姿。对于“抓取并放置”原语，它们分别表示抓取位姿和放置位姿。对于“推”原语，它们分别表示推动起始位姿和推动结束位姿。
:::

:::bi

Similar to prior work (Zeng et al., 2020; Shridhar et al., 2021), VIMA-Bench provides scripted oracles to generate successful demonstrations for all tasks. We leverage them to construct an offline imitation dataset for behavioral cloning. Given a prompt, these programmed bots can access privileged information, such as the correct object to pick and target location to place.

:::zh

与先前工作 (Zeng et al., 2020; Shridhar et al., 2021) 类似，VIMA-Bench 为所有任务提供了脚本专家（oracle）以生成成功演示。我们利用这些演示构建用于行为克隆的离线模仿数据集。给定提示词后，这些预设程序可以访问特权信息，例如要抓取的正确物体以及要放置的目标位置。
:::

:::figure
![Texture Gallery in VIMA-Bench . The first row of image-based textures is from](./images/vima/fig-09.png)

Figure A.2: **Texture Gallery in VIMA-Bench**. The first row of image-based textures is from Blender Cloud Libraries (Weikert et al., 2022), while others are hard-coded.

:::zh
图 A.2：VIMA-Bench 物体纹理库展示。上方展示源自 Blender Cloud Libraries 的图像纹理材质，下方为程序化生成的条纹，波点与拼色几何纹理。
:::
:::

## 附录 B：任务套件（Appendix B: Task Suite）

:::bi

We develop 17 task templates that belong to 6 diverse categories. Thousands of individual task instances and their corresponding multimodal prompts can be procedurally generated from these task templates.
We use PyBullet (Coumans & Bai, 2016–2021) as our backend and the default renderer to produce the RGB frames for training data and interactive test environments. For demonstration purpose, we apply the NVISII (Morrical et al., 2020) ray tracing to enhance the visual quality. We elaborate on each task in the following subsections.

:::zh

我们开发了属于 6 个不同类别的 17 个任务模板。通过这些任务模板，可以程序化生成数以千计的独立任务实例及其对应的多模态提示词。
我们使用 PyBullet (Coumans & Bai, 2016–2021) 作为物理后端，并使用其默认渲染器为训练数据和交互式测试环境生成 RGB 帧。出于演示目的，我们应用 NVISII (Morrical et al., 2020) 光线追踪技术来提升视觉质量。我们将在下文各小节中详细介绍每项任务。
:::

### 简单物体操作（B.1 Simple Object Manipulation）

:::bi

This task category asks agents to follow basic instructions specified by multimodal prompts.

:::zh

这一任务类别要求智能体遵循由多模态提示词指定的基础指令。
:::

#### 任务 01（Task 01）

:::bi

Pick the specified object(s) and place it (them) into the specified container.

:::zh

抓取指定的一个或多个物体，并将其放入指定容器中。
:::

:::bi

- **Prompt:** `Put the {object}1 into the {object}2.`
- **Description:** The image placeholder `{object}1` is the object to be picked and the `{object}2` is the container object. The agent requires to recognize the objects with the correct color-shape combinations. To extend the difficulties, it supports more than one object to be picked or placed. For example, the prompt “`Put the {object}1 and {object}2 into the {object}3`” asks to pick two different objects and place into a target container. We uniformly sample different color-shape combos for objects to be picked and containers.
- **Success Criteria:** All specified object(s) to pick are within the bounds of the container object(s), with specified shapes and textures provided in the prompt.
- **Oracle Trajectory:** Shown in Fig. A.3 with its multimodal prompt.

:::zh

- **提示词**：`Put the {object}1 into the {object}2.`
- **描述**：图像占位符 `{object}1` 表示待抓取的物体，`{object}2` 表示容器物体。智能体需要识别出具有正确颜色与形状组合的物体。为了增加难度，该任务支持抓取或放置多个物体。例如，提示词“`Put the {object}1 and {object}2 into the {object}3`”要求抓取两个不同的物体并放入目标容器中。我们为待抓取物体和容器均匀采样不同的颜色与形状组合。
- **成功标准**：所有指定待抓取物体均位于容器物体的边界范围内，且具有提示词中指定的形状与纹理。
- **专家轨迹**：展示于图 A.3，并附有其多模态提示词。
:::

:::figure
![Simple Object Manipulation: Task 01](./images/vima/fig-10.png)

Figure A.3: Simple Object Manipulation: Task 01

:::zh
图 A.3：简单物体操作类别任务 01（抓取并放置）的提示词与脚本专家（oracle）轨迹示例，机械臂将 `{object}1` 精准抓起并放入容器 `{object}2`。
:::
:::

#### 任务 02（Task 02）

:::bi

In the workspace, put the objects with a specified texture shown in the scene image in the prompt into container object(s) with a specified color. This task requires the agent to find the correct object to manipulate by grounding the textural attributes from both natural language descriptions and the visual scene images.

:::zh

在工作区中，将具有提示词场景图像所示指定纹理的物体放入具有指定颜色的容器物体中。该任务要求智能体同时从自然语言描述和视觉场景图像中落地纹理属性，从而找到需要操作的正确物体。
:::

:::bi

- **Prompt:** `Put the {texture}1 object in {scene} into the {texture}2 object.`
- **Description:** The text placeholder `{texture}1` and `{texture}2` are sampled textures for objects to be picked and the container objects, respectively. The number of dragged objects with the same texture can be varied. `{scene}` is the workspace-like image placeholder. There is a designated number of distractors with different textures (and potentially different shapes) in the scene. For each distractor in the workspace, it has $50\%$ chance to be either dragged or container distractor object with different textures from those specified in the prompt.
- **Success Criteria:** All objects in the workspace with `{texture}1` are within the bounds of the container object with `{texture}2`.
- **Oracle Trajectory:** Shown in Fig. A.4 with its multimodal prompt.

:::zh

- **提示词**：`Put the {texture}1 object in {scene} into the {texture}2 object.`
- **描述**：文本占位符 `{texture}1` 和 `{texture}2` 分别是针对待抓取物体和容器物体采样得到的纹理。具有相同纹理的待拖动物体数量可以变化。`{scene}` 是类工作区图像占位符。场景中存在指定数量的不同纹理（且可能具有不同形状）的干扰物。对于工作区中的每个干扰物，它有 $50\%$ 的概率成为待拖动干扰物体或容器干扰物体，其纹理不同于提示词中指定的纹理。
- **成功标准**：工作区中所有具有 `{texture}1` 纹理的物体均位于具有 `{texture}2` 纹理的容器物体边界范围内。
- **专家轨迹**：展示于图 A.4，并附有其多模态提示词。
:::

:::figure
![Simple Object Manipulation: Task 02](./images/vima/fig-11.png)

Figure A.4: Simple Object Manipulation: Task 02

:::zh
图 A.4：简单物体操作类别任务 02（场景理解）的提示词与专家轨迹示例，智能体需结合 `{scene}` 图像在众多干扰物中定位目标纹理物品并放入指定纹理容器。
:::
:::

#### 任务 03（Task 03）

:::bi

Rotate objects clockwise by certain degrees along $z$-axis. Only rotationally asymmetric objects are considered in this task.

:::zh

沿 $z$ 轴顺时针旋转物体一定角度。该任务仅考虑旋转不对称的物体。
:::

:::bi

- **Prompt:** `Rotate the {object}1 {angles} degrees.`
- **Description:** The agent is required to rotate all objects in the workspace specified by the image placeholder `{object}1`. There are also objects with different color-shape combinations in the workspace as distractors. `{angles}` is the sampled degree that needs to be rotated. A target angle is sampled from $30^{\circ}$, $60^{\circ}$, $90^{\circ}$, $120^{\circ}$, and $150^{\circ}$.
- **Success Criteria:** The position of the specified object matches its original position, and the orientation matches the orientation after rotating specific angles.
- **Oracle Trajectory:** Shown in Fig. A.5 with its multimodal prompt.

:::zh

- **提示词**：`Rotate the {object}1 {angles} degrees.`
- **描述**：智能体需要旋转工作区中由图像占位符 `{object}1` 指定的所有物体。工作区中还存在具有不同颜色与形状组合的物体作为干扰物。`{angles}` 是采样得到的需要旋转的度数。目标角度从 $30^{\circ}$，$60^{\circ}$，$90^{\circ}$，$120^{\circ}$ 和 $150^{\circ}$ 中采样。
- **成功标准**：指定物体的位置与其原始位置一致，且朝向与旋转指定角度后的朝向一致。
- **专家轨迹**：展示于图 A.5，并附有其多模态提示词。
:::

:::figure
![Simple Object Manipulation: Task 03](./images/vima/fig-12.png)

Figure A.5: Simple Object Manipulation: Task 03

:::zh
图 A.5：简单物体操作类别任务 03（顺时针旋转）的提示词与专家轨迹示例，机械臂在原地将指定物体沿 $z$ 轴旋转规定角度。
:::
:::

### 视觉目标达成（B.2 Visual Goal Reaching）

:::bi

This task category requires agents to manipulate objects in the workspace to reach goal states represented as images shown in prompts.

:::zh

这一任务类别要求智能体操作工作区中的物体，以达到由提示词中所示图像表示的目标状态。
:::

#### 任务 04（Task 04）

:::bi

Rearrange target objects in the workspace to match goal configuration shown in prompts. Note that to achieve the goal configuration, distractors may need to be moved away first.

:::zh

重新排列工作区中的目标物体，使其与提示词中展示的目标配置相匹配。注意，为了达到目标配置，可能需要先将干扰物移走。
:::

:::bi

- **Prompt:** `Rearrange to this {scene}.`
- **Description:** Objects in the scene placeholder `{scene}` are target objects to be manipulated and rearranged. In the workspace, the same target objects are spawned randomly, potentially with distractors randomly spawned as well. With a pre-defined distractor conflict rate, the position of each distractor has this probability to occupy the position of any target object such that the rearrangement can only succeed if moving away that distractor first.
- **Success Criteria:** The configuration of target objects in the workspace matches that specified in the prompt.
- **Oracle Trajectory:** Shown in Fig. A.6 with its multimodal prompt.

:::zh

- **提示词**：`Rearrange to this {scene}.`
- **描述**：场景占位符 `{scene}` 中的物体是待操作和重排的目标物体。在工作区中，会随机生成相同的目标物体，同时也可能随机生成干扰物。在预设的干扰物冲突率下，每个干扰物的位置都有该概率占据某个目标物体的位置，因此只有先将该干扰物移开，重排才能成功。
- **成功标准**：工作区中目标物体的配置与提示词中指定的配置相匹配。
- **专家轨迹**：展示于图 A.6，并附有其多模态提示词。
:::

:::figure
![Visual Goal Reaching: Task 04](./images/vima/fig-13.png)

Figure A.6: Visual Goal Reaching: Task 04

:::zh
图 A.6：视觉目标达成类别任务 04（物体重排）的提示词与专家轨迹示例，存在干扰物挡路时需先将其移开再恢复目标场景布局。
:::
:::

#### 任务 05（Task 05）

:::bi

Extend the task *04* by requiring the agent to restore rearranged objects to the initial setup after the “rearranging” phase.

:::zh

扩展任务 *04*，要求智能体在“重排”阶段之后，将重排后的物体恢复到初始布局。
:::

:::bi

- **Prompt:** `Rearrange objects to this setup {scene} and then restore.`
- **Description:** Same as the task *04*, except introducing the instruction “restore”.
- **Success Criteria:** Meet the success criteria of the task *04*, and then within the allowed max steps restore all target objects to their initial configurations.
- **Oracle Trajectory:** Shown in Fig. A.7 with its multimodal prompt.

:::zh

- **提示词**：`Rearrange objects to this setup {scene} and then restore.`
- **描述**：与任务 *04* 相同，但引入了“restore”指令。
- **成功标准**：满足任务 *04* 的成功标准，然后在允许的最大步数内将所有目标物体恢复到其初始配置。
- **专家轨迹**：展示于图 A.7，并附有其多模态提示词。
:::

:::figure
![Visual Goal Reaching: Task 05](./images/vima/fig-14.png)

Figure A.7: Visual Goal Reaching: Task 05

:::zh
图 A.7：视觉目标达成类别任务 05（重排后复位）的提示词与专家轨迹示例，要求完成目标重排后再将物体还原回初始位置，额外考验动作步间视觉记忆。
:::
:::

### 新概念落地（B.3 Novel Concept Grounding）

:::bi

This task category requires agents to ground new concepts of adjectives, nouns, or verbs via visual perception and language understanding.
Similar task design can be found in prior work (Hill et al., 2021). Completing these tasks are challenging, because the model should a) first understand prompts with interleaved texts, images, and even video frames; b) quickly internalize new concepts that are different across task instances, which even tests the ability to meta-learn; and c) do complicated reasoning such as comparing between “taller” vs “less taller” vs “shorter” and then ground this reasoning into the robot action space.

:::zh

这一任务类别要求智能体通过视觉感知和语言理解来落地新的形容词，名词或动词概念。
在先前的研究中也可以看到类似的任务设计 (Hill et al., 2021)。完成这些任务极具挑战性，因为模型必须 a) 首先理解交织了文本，图像甚至视频帧的提示词，b) 快速内化在不同任务实例中各不相同的新概念，这甚至考验元学习能力，以及 c) 进行复杂的推理，例如比较“taller”（更高），“less taller”（没那么高）与“shorter”（更矮），然后将这种推理落地到机器人动作空间中。
:::

:::bi

Prompts consist of two parts: a definition part followed by an instruction part. In the definition part, novel concepts are defined by multimodal illustrations with multiple support examples. In the instruction part, agents are asked to achieve the goal by properly applying concepts from the definition part. The assignment of dummy object names is varied and independent for each task instance such that tasks can only be solved if the agent applies the reasoning correctly. This ability is also referred to as *fast-mapping* (Heibeck & Markman, 1987).

:::zh

提示词由两部分组成：首先是定义部分，随后是指令部分。在定义部分，新概念通过带有多个支撑示例的多模态图示进行定义。在指令部分，要求智能体通过正确应用定义部分中的概念来达成目标。虚构物体名称的分配在每个任务实例中都是多变且独立的，因此只有当智能体正确运用推理时，任务才能得以解决。这种能力也被称为*快速映射*（fast-mapping）(Heibeck & Markman, 1987)。
:::

:::annotation
附录 B 里的“快速映射（fast-mapping）”任务群（任务 06 至 09）相当值得细看：每次采样都会给真实几何属性（如大小，深浅或旋转角度）随机配一个无意义造词（`blicket`，`dax`，`wug`），彻底剥离模型靠英语先验记忆猜词根的捷径，迫使智能体只能在每次回合的前向提示词上下文里现学临时概念定义。
:::

#### 任务 06（Task 06）

:::bi

Ground comparative adjectives by comparing the size or the textural saturation of objects and manipulating the correct object(s) instructed in the prompt.

:::zh

通过比较物体的尺寸或纹理饱和度来落地比较级形容词，并操作提示词中指示的正确物体。
:::

:::bi

- **Prompt:** `{demo_object}1 is {novel_adj} than {demo_object}2. Put the {adv} {novel_adj} {object}1 into the {object}2.`
- **Description:** The sampled adjective `{novel_adj}` is a dummy adjective placeholder for agent to ground. By default, the novel adjective set is `{daxer, blicker, modier, kobar}`. The real meaning can be related to size (smaller/larger) or textural saturation (lighter/darker texture). The image placeholders `{demo_object}1` and `{demo_object}2` illustrate how the novel adjective is defined. For example, if the real comparison is ”taller”, then the sampled object in `{demo_object}1` is taller than `{demo_object}2`. The choices of the novel adjective and the real meaning are independently sampled for different task instances. For the instruction part, this task is similar to task *01*, where the agent is required to pick the specified object(s) with the novel adjective attribute and then place it into the specified container object. To avoid revealing the correct object to manipulate, we use a neutral texture for objects appeared in the instruction part.
- **Success Criteria:** All target objects with the specified adjective attribute are within the bounds of the specified container object.
- **Oracle Trajectory:** Shown in Fig. A.8 with its multimodal prompt.

:::zh

- **提示词**：`{demo_object}1 is {novel_adj} than {demo_object}2. Put the {adv} {novel_adj} {object}1 into the {object}2.`
- **描述**：采样的形容词 `{novel_adj}` 是供智能体落地的虚构形容词占位符。默认情况下，新形容词集合为 `{daxer, blicker, modier, kobar}`。其真实含义可以与尺寸（更小或更大）或纹理饱和度（更浅或更深的纹理）相关。图像占位符 `{demo_object}1` 和 `{demo_object}2` 说明了该新形容词的定义方式。例如，如果真实的比较关系是“更高（taller）”，则 `{demo_object}1` 中采样的物体会比 `{demo_object}2` 更高。对于不同的任务实例，新形容词与真实含义的选择是独立采样的。在指令部分，该任务与任务 *01* 类似，要求智能体抓取具有该新形容词属性的指定物体，然后将其放入指定的容器物体中。为了避免泄露正确的待操作物体，我们对指令部分中出现的物体使用中性纹理。
- **成功标准**：所有具有指定形容词属性的目标物体均位于指定容器物体的边界范围内。
- **专家轨迹**：展示于图 A.8，并附有其多模态提示词。
:::

:::figure
![Novel Concept Grounding: Task 06](./images/vima/fig-15.png)

Figure A.8: Novel Concept Grounding: Task 06

:::zh
图 A.8：新概念落地类别任务 06（新形容词泛化）的提示词与专家轨迹示例，通过提示词内置的双图对比临时定义诸如 `{novel_adj}` 的比较维度并执行挑拣。
:::
:::

#### 任务 07（Task 07）

:::bi

Orthogonal to task *06* by requiring to learn mappings of novel nouns.

:::zh

与任务 *06* 正交，要求智能体学习新名词的映射关系。
:::

:::bi

- **Prompt:** $\texttt{This is a \{ novel\_name\}}_{1}\texttt{ \{ object\}}_{1}\texttt{. This is a \{ novel\_name\}}_{2}$ $\texttt{ \{ object\}}_{2}\texttt{. Put \{ novel\_name\}}_{1}\texttt{ into a \{ novel\_name\}}_{2}.$
- **Description:** Novel noun words are defined with the text placeholders $\texttt{\{ novel\_name\}}_{1}$ and $\texttt{\{ novel\_name\}}_{2}$, following their image placeholders $\texttt{\{ object\}}_{1}$ and $\texttt{\{ object\}}_{2}$, for the target object and container object, respectively. Novel nouns are sampled from `{dax, blicket, wug, zup}`. In the instruction part, objects are expressed as novel nouns defined in the previous definition part. Distractors are defined the same as task *01*.
- **Success Criteria:** All target object(s) are within the bounds of the container object(s).
- **Oracle Trajectory:** Shown in Fig. A.9 with its multimodal prompt.

:::zh

- **提示词**：$\texttt{This is a \{ novel\_name\}}_{1}\texttt{ \{ object\}}_{1}\texttt{. This is a \{ novel\_name\}}_{2}$ $\texttt{ \{ object\}}_{2}\texttt{. Put \{ novel\_name\}}_{1}\texttt{ into a \{ novel\_name\}}_{2}.$
- **描述**：新名词通过文本占位符 $\texttt{\{ novel\_name\}}_{1}$ 和 $\texttt{\{ novel\_name\}}_{2}$ 来定义，并随附其图像占位符 $\texttt{\{ object\}}_{1}$ 和 $\texttt{\{ object\}}_{2}$，分别表示目标物体和容器物体。新名词从 `{dax, blicket, wug, zup}` 中采样。在指令部分，物体使用先前定义部分中所定义的新名词来指代。干扰物的定义方式与任务 *01* 相同。
- **成功标准**：所有目标物体均位于容器物体的边界范围内。
- **专家轨迹**：展示于图 A.9，并附有其多模态提示词。
:::

:::figure
![Novel Concept Grounding: Task 07](./images/vima/fig-16.png)

Figure A.9: Novel Concept Grounding: Task 07

:::zh
图 A.9：新概念落地类别任务 07（新名词泛化）的提示词与专家轨迹示例，临时将 `{novel_name}` 绑定到具体物品图像并完成抓取置入。
:::
:::

#### 任务 08（Task 08）

:::bi

Combination of tasks *06* and *07*.

:::zh

任务 *06* 与任务 *07* 的组合。
:::

:::bi

- **Prompt:** $\texttt{This is a \{ novel\_name\}}_{1}\texttt{ \{ object\}}_{1}\texttt{. This is a \{ novel\_name\}}_{2}$ $\texttt{ \{ object\}}_{2}\texttt{. \{ demo\_object\}}_{1}\texttt{ is \{ adj\} than \{ demo\_object\}}_{2}.\texttt{ Put the }$ $\texttt{\{ adv\} \{ novel\_adj\} \{ novel\_name\}}_{1}\texttt{ into the \{ novel\_name\}}_{2}\texttt{.}$
- **Description:** See task description for task *06* and task *07*.
- **Success Criteria:** Similar as tasks *06* and *07*.
- **Oracle Trajectory:** Shown in Fig. A.10 with its multimodal prompt.

:::zh

- **提示词**：$\texttt{This is a \{ novel\_name\}}_{1}\texttt{ \{ object\}}_{1}\texttt{. This is a \{ novel\_name\}}_{2}$ $\texttt{ \{ object\}}_{2}\texttt{. \{ demo\_object\}}_{1}\texttt{ is \{ adj\} than \{ demo\_object\}}_{2}.\texttt{ Put the }$ $\texttt{\{ adv\} \{ novel\_adj\} \{ novel\_name\}}_{1}\texttt{ into the \{ novel\_name\}}_{2}\texttt{.}$
- **描述**：参见任务 *06* 和任务 *07* 的任务描述。
- **成功标准**：与任务 *06* 和任务 *07* 类似。
- **专家轨迹**：展示于图 A.10，并附有其多模态提示词。
:::

:::figure
![Novel Concept Grounding: Task 08](./images/vima/fig-17.png)

Figure A.10: Novel Concept Grounding: Task 08

:::zh
图 A.10：新概念落地类别任务 08（新形容词与新名词组合）的提示词与专家轨迹示例，要求在同一提示词中同时完成多组临时词义绑定与相对属性判断。
:::
:::

#### 任务 09（Task 09）

:::bi

A novel verb “twist” is defined as rotating a specific angle illustrated by several examples. This task is similar to task *03*, but it requires the agent to infer what is the exact angle to rotate from the prompt and to ground novel verbs that are semantically similar but different in exact definitions.

:::zh

新动词“twist”被定义为旋转由若干示例所展示的特定角度。该任务与任务 *03* 类似，但它要求智能体从提示词中推断出需要旋转的确切角度，并将语义相近但确切定义不同的新动词落地。
:::

:::bi

- **Prompt:** `"Twist" is defined as rotating object a specific angle.` $\texttt{For examples: From \{ before\_twist\}}_{i}$ `to` $\texttt{\{ after\_twist\}}_{i}.$ `Now twist` `all {texture} objects.`
- **Description:** Both $\texttt{\{ before\_twist\}}_{i}$ and $\texttt{\{ after\_twist\}}_{i}$ are scene placeholders where $\texttt{\{ before\_twist\}}_{i}$ shows a randomly sampled object before “twisting” and $\texttt{\{ after\_twist\}}_{i}$ shows the same object pose after “twisting”. All examples illustrate the same sampled angle to rotate. In the workspace, the target objects have the texture specified by `{texture}` and randomly sampled shapes.
- **Success Criteria:** Same as the task *03*.
- **Oracle Trajectory:** Shown in Fig. A.11 with its multimodal prompt.

:::zh

- **提示词**：`"Twist" is defined as rotating object a specific angle.` $\texttt{For examples: From \{ before\_twist\}}_{i}$ `to` $\texttt{\{ after\_twist\}}_{i}.$ `Now twist` `all {texture} objects.`
- **描述**：$\texttt{\{ before\_twist\}}_{i}$ 和 $\texttt{\{ after\_twist\}}_{i}$ 均为场景占位符，其中 $\texttt{\{ before\_twist\}}_{i}$ 展示随机采样的物体在“twist”之前的姿态，而 $\texttt{\{ after\_twist\}}_{i}$ 展示同一物体在“twist”之后的姿态。所有示例展示的都是相同的采样旋转角度。在工作区中，目标物体具有由 `{texture}` 指定的纹理和随机采样的形状。
- **成功标准**：与任务 *03* 相同。
- **专家轨迹**：展示于图 A.11，并附有其多模态提示词。
:::

:::figure
![Novel Concept Grounding: Task 09](./images/vima/fig-18.png)

Figure A.11: Novel Concept Grounding: Task 09

:::zh
图 A.11：新概念落地类别任务 09（新动词“twist”角度推断）的提示词与专家轨迹示例，从对比前后变化帧中归纳旋转角度并作用于全部指定纹理物体。
:::
:::

### 单样本视频模仿（B.4 One-Shot Video Imitation）

:::bi

This task category requires agents to imitate motions demonstrated through videos shown in prompts.
We follow prior works (Finn et al., 2017; Dasari & Gupta, 2020; Duan et al., 2017) to formulate the problem by giving one video demonstration (represented as key frames in prompts), then test the learned imitator’s ability to produce target trajectories. This setup is challenging because a) only one demonstration is available to the agent; b) the model needs to understand video frames interleaved with textual instructions; and c) missing correspondences between demonstrations and target trajectories since demonstrations only show partial key frames.

:::zh

这一任务类别要求智能体模仿通过提示词中的视频所演示的运动。
我们沿用先前的研究 (Finn et al., 2017; Dasari & Gupta, 2020; Duan et al., 2017) 来构建该问题，即提供一段视频演示（在提示词中表示为关键帧），然后测试学到的模仿器生成目标轨迹的能力。这一设定之所以具有挑战性，是因为 a) 智能体仅有一段演示可用，b) 模型需要理解与文本指令交织在一起的视频帧，以及 c) 由于演示仅展示了部分关键帧，演示与目标轨迹之间存在对应关系缺失。
:::

#### 任务 10（Task 10）

:::bi

Follow motions for specific objects.

:::zh

针对特定物体跟随运动。
:::

:::bi

- **Prompt:** $\texttt{Follow this motion for \{ object\}}\texttt{: \{ frame\}}_{1}\texttt{...\{ frame\}}_{i}\texttt{...}$ $\texttt{\{ frame\}}_{n}\texttt{.}$
- **Description:** Image placeholder `{object}` is the target object to be manipulated and $\texttt{\{\{ frame\}}_{i}\}$ is set of workspace-like scene placeholders to represent a video trajectory, where $n$ is the trajectory length. There is an object spawned at the center in both the workspace and the prompt video but with different textures as a distractor. The initial position of the target object matches that in $\texttt{\{ frame\}}_{1}$.
- **Success Criteria:** In each step, the pose of the target object matches the pose in the corresponding video frame. Incorrect manipulation sequences are considered as failures.
- **Oracle Trajectory:** Shown in Fig. A.12 with its multimodal prompt.

:::zh

- **提示词**：$\texttt{Follow this motion for \{ object\}}\texttt{: \{ frame\}}_{1}\texttt{...\{ frame\}}_{i}\texttt{...}$ $\texttt{\{ frame\}}_{n}\texttt{.}$
- **描述**：图像占位符 `{object}` 是待操作的目标物体，而 $\texttt{\{\{ frame\}}_{i}\}$ 是一组用于表示视频轨迹的类工作区场景占位符，其中 $n$ 为轨迹长度。在工作区和提示词视频的中心都会生成一个物体作为干扰物，但其纹理有所不同。目标物体的初始位置与 $\texttt{\{ frame\}}_{1}$ 中的位置一致。
- **成功标准**：在每一步中，目标物体的位姿都与对应视频帧中的位姿相匹配。错误的操作顺序会被判定为失败。
- **专家轨迹**：展示于图 A.12，并附有其多模态提示词。
:::

:::figure
![One-shot video imitation: Task 10](./images/vima/fig-19.png)

Figure A.12: One-shot video imitation: Task 10

:::zh
图 A.12：单样本视频模仿类别任务 10（物体运动跟随）的提示词与专家轨迹示例，需跟踪关键帧演示中指定 `{object}` 的位姿转移轨迹完成复现。
:::
:::

#### 任务 11（Task 11）

:::bi

Stack objects with the order illustrated in the prompt video.

:::zh

按照提示词视频中展示的顺序堆叠物体。
:::

:::bi

- **Prompt:** $\texttt{Stack objects in this order \{ frame\}}_{1}\texttt{...\{ frame\}}_{i}\texttt{...\{ frame\}}_{n}\texttt{.}$
- **Description:** There are multiple objects with the same shape but different textures spawned in the workspace without any stacking initially. Distractor objects with different shapes are spawned in the workspace but not in the prompt video. At each step of the prompt video, one object is stacked over another or put at an empty position.
- **Success Criteria:** Similar as task 10.
- **Oracle Trajectory:** Shown in Fig. A.13 with its multimodal prompt.

:::zh

- **提示词**：$\texttt{Stack objects in this order \{ frame\}}_{1}\texttt{...\{ frame\}}_{i}\texttt{...\{ frame\}}_{n}\texttt{.}$
- **描述**：工作区中会生成多个形状相同但纹理不同的物体，初始状态下没有任何堆叠。具有不同形状的干扰物体会生成在工作区中，但不会出现在提示词视频中。在提示词视频的每一步中，都会将一个物体堆叠到另一个物体上方，或放置到一个空位置上。
- **成功标准**：与任务 10 类似。
- **专家轨迹**：展示于图 A.13，并附有其多模态提示词。
:::

:::figure
![One-shot video imitation: Task 11](./images/vima/fig-20.png)

Figure A.13: One-shot video imitation: Task 11

:::zh
图 A.13：单样本视频模仿类别任务 11（按序堆叠）的提示词与专家轨迹示例，智能体需在存在无关物体干扰的情况下严格依照视频演示先后层序完成垒叠。
:::
:::

### 视觉约束满足（B.5 Visual Constraint Satisfaction）

:::bi

This task category requires agents to wipe a specific number of objects in the workspace to a goal region while also satisfy the given visual constraint.

:::zh

这一任务类别要求智能体将工作区中特定数量的物体清扫到目标区域，同时满足给定的视觉约束。
:::

#### 任务 12（Task 12）

:::bi

Sweep the designated number of objects into a specified region without exceeding the boundary.

:::zh

将指定数量的物体扫入特定区域，且不得越过边界。
:::

:::bi

- **Prompt:** `Sweep {quantifier} {object} into {bounds} without exceeding {constraint}.`
- **Description:** `{object}` is the image placeholder of the target object to be swept spawned with a random amount in the workspace. Distractors have the same amount, same shape, but different color from target objects. `{quantifier}` is the text placeholder to determine the target quantity of objects to be wiped, sampled from `any`, `one`, `two`, `three`, and `all`. `{bounds}` is the image placeholder for a three-sided rectangle as the goal region. `{constraint}` is the constraint line.
- **Success Criteria:** The exact number of target objects to be swept are all inside the specified region. Potential failure cases include 1) any distractor being wiped into the region, 2) target object exceeding the constraint, or 3) incorrect number of target objects being swept into the goal region.
- **Oracle Trajectory:** Shown in Fig. A.14 with its multimodal prompt.

:::zh

- **提示词**：`Sweep {quantifier} {object} into {bounds} without exceeding {constraint}.`
- **描述**：`{object}` 是待清扫目标物体的图像占位符，该物体在工作区中以随机数量生成。干扰物与目标物体数量相同，形状相同，但颜色不同。`{quantifier}` 是用于确定待清扫物体目标数量的文本占位符，从 `any`，`one`，`two`，`three` 和 `all` 中采样。`{bounds}` 是表示作为目标区域的三边矩形的图像占位符。`{constraint}` 是约束线。
- **成功标准**：要求清扫的准确数量的目标物体全部位于指定区域内。潜在的失败情况包括 1) 任何干扰物被扫入该区域，2) 目标物体越过约束线，或 3) 扫入目标区域的目标物体数量不正确。
- **专家轨迹**：展示于图 A.14，并附有其多模态提示词。
:::

:::figure
![Visual Constraint Satisfaction: Task 12](./images/vima/fig-21.png)

Figure A.14: Visual Constraint Satisfaction: Task 12

:::zh
图 A.14：视觉约束满足类别任务 12（禁越界清扫）的提示词与专家轨迹示例，使用刮铲将目标数量方块推入三边矩形 `{bounds}` 且不能越过 `{constraint}` 边界线。
:::
:::

#### 任务 13（Task 13）

:::bi

Sweep the designated number of objects into a specified region without touching the constraint.

:::zh

将指定数量的物体扫入特定区域，且不得触碰约束线。
:::

:::bi

- **Prompt:** `Sweep {quantifier} {object} into {bounds} without touching {constraint}.`
- **Description:** Similar as task *12* but requiring a different way to satisfy the constraint. The agent has to learn to avoid contacting the constraint line in this case.
- **Success Criteria:** Similar as task *12* except that the constraint is to not touch the red line.
- **Oracle Trajectory:** Shown in Fig. A.15 with its multimodal prompt.

:::zh

- **提示词**：`Sweep {quantifier} {object} into {bounds} without touching {constraint}.`
- **描述**：与任务 *12* 类似，但要求以不同的方式满足约束。在这种情况下，智能体必须学会避免接触约束线。
- **成功标准**：与任务 *12* 类似，不同之处在于约束条件是不触碰红线。
- **专家轨迹**：展示于图 A.15，并附有其多模态提示词。
:::

:::figure
![Visual Constraint Satisfaction: Task 13](./images/vima/fig-22.png)

Figure A.15: Visual Constraint Satisfaction: Task 13

:::zh
图 A.15：视觉约束满足类别任务 13（禁触线清扫）的提示词与专家轨迹示例，控制刮铲推送指定物体进入目标区域的同时全程规避触碰红色约束线。
:::
:::

### 视觉推理（B.6 Visual Reasoning）

:::bi

This task category requires agents to make decisions by reasoning over or memorizing information conveyed through multimodal prompts.

:::zh

这一任务类别要求智能体通过对多模态提示词所传达信息的推理或记忆来做出决策。
:::

#### 任务 14（Task 14）

:::bi

By reasoning the “same texture”, the agent is required to pick all objects in the workspace with the same texture as the container objects specified in the prompt and place them into it.

:::zh

通过对“相同纹理”进行推理，智能体需要抓取工作区中所有与提示词中指定的容器物体具有相同纹理的物体，并将其放入该容器中。
:::

:::bi

- **Prompt:** `Put all objects with the same texture as {object} into it.`
- **Description:** `{object}` is the sampled goal container object. In the workspace, there are objects with the same texture as the container but potentially different shapes. Distractors with different textures are spawned.
- **Success Criteria:** All objects with the same texture as the goal container are within the bounds of the container.
- **Oracle Trajectory:** Shown in Fig. A.16 with its multimodal prompt.

:::zh

- **提示词**：`Put all objects with the same texture as {object} into it.`
- **描述**：`{object}` 是采样得到的目标容器物体。在工作区中，存在与该容器具有相同纹理但形状可能不同的物体，同时还会生成具有不同纹理的干扰物。
- **成功标准**：所有与目标容器具有相同纹理的物体均位于该容器的边界范围内。
- **专家轨迹**：展示于图 A.16，并附有其多模态提示词。
:::

:::figure
![Visual Reasoning: Task 14](./images/vima/fig-23.png)

Figure A.16: Visual Reasoning: Task 14

:::zh
图 A.16：视觉推理类别任务 14（纹理属性匹配）的提示词与专家轨迹示例，筛选工作区内与给定容器同纹理的所有目标物并全部放回该容器。
:::
:::

#### 任务 15（Task 15）

:::bi

By reasoning the “same shape”, the agent is required to pick all objects in the workspace with the same top-down profile as the goal container specified in the prompt and place them into it. For example, blocks and boxes have the same rectangular profile.

:::zh

通过对“相同形状”进行推理，智能体需要抓取工作区中所有与提示词中指定的目标容器具有相同俯视轮廓的物体，并将其放入该容器中。例如，积木块和盒子具有相同的矩形轮廓。
:::

:::bi

- **Prompt:** `Put all objects with the same profile as {object} into it.`
- **Description:** Similar to the task *14* except the objects to be picked and placed have the same shape. There are three different shapes: *rectangular-like* (e.g. block and pallet), *circle-like* (e.g. ring and bowl), and *undetermined* for the rest.
- **Success Criteria:** All objects with the same shape as the container are within the container.
- **Oracle Trajectory:** Shown in Fig. A.17 with its multimodal prompt.

:::zh

- **提示词**：`Put all objects with the same profile as {object} into it.`
- **描述**：与任务 *14* 类似，区别在于待抓取和放置的物体具有相同的形状。共有三种不同的形状：*类矩形*（例如积木块和托盘），*类圆形*（例如圆环和碗），以及其余物体所属的*未定形状*。
- **成功标准**：所有与容器具有相同形状的物体均位于该容器内。
- **专家轨迹**：展示于图 A.17，并附有其多模态提示词。
:::

:::figure
![Visual Reasoning: Task 15](./images/vima/fig-24.png)

Figure A.17: Visual Reasoning: Task 15

:::zh
图 A.17：视觉推理类别任务 15（俯视轮廓匹配）的提示词与专家轨迹示例，归纳容器的类矩形，类圆形或未定形状轮廓特征并将所有匹配形状物体放入其中。
:::
:::

#### 任务 16（Task 16）

:::bi

Put the target object into the container, and then put one of its old neighbors into the same container.

:::zh

将目标物体放入容器中，然后将其原本相邻的某个物体也放入同一个容器中。
:::

:::bi

- **Prompt:** `First put {object}1` `into {object}2` `then put the object` `that was previously at its {direction} into the same {object}2`.
- **Description:** Objects in image placeholders $\texttt{\{ object\}}_{1}$ and $\texttt{\{ object\}}_{2}$ are the target object to be picked and the container, respectively. We then ask the agent to put one of old neighbors of the previous target object into the same container. The old neighboring object is specified through cardinal directions `{north, south, west, east}`.
- **Success Criteria:** The target object and the correct neighboring object are inside the container.
- **Oracle Trajectory:** Shown in Fig. A.18 with its multimodal prompt.

:::zh

- **提示词**：`First put {object}1` `into {object}2` `then put the object` `that was previously at its {direction} into the same {object}2`.
- **描述**：图像占位符 $\texttt{\{ object\}}_{1}$ 和 $\texttt{\{ object\}}_{2}$ 中的物体分别是待抓取的目标物体和容器。随后，我们要求智能体将原先目标物体之前相邻的某个物体放入同一个容器中。之前的相邻物体通过基本方位 `{north, south, west, east}` 来指定。
- **成功标准**：目标物体以及正确的相邻物体均位于容器内。
- **专家轨迹**：展示于图 A.18，并附有其多模态提示词。
:::

:::figure
![Visual Reasoning: Task 16](./images/vima/fig-25.png)

Figure A.18: Visual Reasoning: Task 16

:::zh
图 A.18：视觉推理类别任务 16（回溯旧邻居）的提示词与专家轨迹示例，先移走并放置目标物体 `{object}1`，再依据最初方位记忆取走原本位于其特定方位（东南西北）的相邻物体。
:::
:::

#### 任务 17（Task 17）

:::bi

Pick and place the target object specified in the prompt into different containers in order then restore to the initial container.

:::zh

按顺序将提示词中指定的目标物体抓取并放入不同的容器中，然后将其恢复到最初的容器中。
:::

:::bi

- **Prompt:** `Put {object}1` `into {object}2` `. Finally restore it into its original container.`
- **Description:** The object in the image placeholder `{object}1` is the target object to be manipulated across the task. There are more than one target containers (e.g. “`Put {object}1` `into {object}2` `then {object}3`. `Finally restore it into its original container`” for two target containers to be placed in order). The rest of spawned containers naturally becomes distractors.
- **Success Criteria:** The target object is first put into multiple containers following the specific order. Finally it should be restored into its original container.
- **Oracle Trajectory:** Shown in Fig.A.19 with its multimodal prompt.

:::zh

- **提示词**：`Put {object}1` `into {object}2` `. Finally restore it into its original container.`
- **描述**：图像占位符 `{object}1` 中的物体是整个任务中需要操作的目标物体。目标容器不止一个（例如，对于需要按顺序放入的两个目标容器，提示词为“`Put {object}1` `into {object}2` `then {object}3`. `Finally restore it into its original container`”）。其余生成的容器自然成为干扰物。
- **成功标准**：目标物体首先按照特定顺序被依次放入多个容器中，最终应当被恢复到其最初所在的容器内。
- **专家轨迹**：展示于图 A.19，并附有其多模态提示词。
:::

:::figure
![Visual Reasoning: Task 17](./images/vima/fig-26.png)

Figure A.19: Visual Reasoning: Task 17

:::zh
图 A.19：视觉推理类别任务 17（多步巡回与复位）的提示词与专家轨迹示例，按序将物体途经多个指定容器移动并最终放回起点容器。
:::
:::

## 附录 C：模型架构（Appendix C: Model Architecture）

:::bi

In this section, we provide comprehensive details about VIMA model architecture as well as other adapted baseline methods. We implement all models in PyTorch (Paszke et al., 2019) and adapt Transformer-related implementation from Wolf et al. (2019).

:::zh

在本节中，我们全面介绍 VIMA 模型架构以及其他适配后的基线方法的详细信息。我们在 PyTorch (Paszke et al., 2019) 中实现了所有模型，并基于 Wolf et al. (2019) 改编了 Transformer 相关实现。
:::

### 不同方法汇总（C.1 Summary of Different Methods）

:::bi

We summarize differences between VIMA and other baseline variants in Table 1. In the column “Prompt Conditioning”, an alternative to cross-attention is to first concatenate prompt and interaction into a big sequence, then repetitively apply transformer decoders to predict actions. It is referred to as “Direct modeling”. The relative computation cost is quadratically proportional to the number of observation tokens.

:::zh

我们在表 1 中总结了 VIMA 与其他基线变体之间的差异。在“提示词条件注入”这一列中，除了交叉注意力之外，另一种方案是先将提示词与交互历史拼接为一个长序列，再重复应用 Transformer 解码器来预测动作，这种方法被称为“直接建模”。其相对计算开销与观测 token 数量的平方成正比。
:::

:::bi

Table 1: Comparison of different methods.

|  | **Visual Tokenizer** | **Prompt Conditioning** | **Number of Observation Tokens per Step** |
| --- | --- | --- | --- |
| Ours | Object tokens consisting of cropped images and bounding boxes | Cross-attention | Equal to number of objects, typically 3 to 8 |
| VIMA-Gato (Reed et al., 2022) | Image patch tokens encoded by a ViT | Direct modeling | Equal to number of image patches, 16 |
| VIMA-Flamingo (Alayrac et al., 2022) | Image patch tokens encoded by a ViT, further downsampled by a Perceiver module | Cross-attention | Equal to number of learned query vectors, 4 |
| VIMA-GPT (Brown et al., 2020) | Single image token encoded by a ViT | Direct modeling | Single visual feature, 1 |

:::zh

表 1：不同方法的对比。

|  | **视觉 Tokenizer** | **提示词条件注入** | **每步的观测 token 数量** |
| --- | --- | --- | --- |
| 本文方法 | 由裁剪图像与边界框组成的物体 token | 交叉注意力 | 等于物体数量，通常为 3 到 8 个 |
| VIMA-Gato (Reed et al., 2022) | 由 ViT 编码的图像块 token | 直接建模 | 等于图像块数量，16 个 |
| VIMA-Flamingo (Alayrac et al., 2022) | 由 ViT 编码并经 Perceiver 模块进一步下采样的图像块 token | 交叉注意力 | 等于可学习查询向量的数量，4 个 |
| VIMA-GPT (Brown et al., 2020) | 由 ViT 编码的单个图像 token | 直接建模 | 单个视觉特征，1 个 |
:::

### VIMA 架构（C.2 VIMA Architecture）

#### 多模态提示词 token 化（C.2.1 Multimodal Prompt Tokenization）

:::bi

As introduced in Section 4, there are 3 types of input formats in multimodal prompts, namely (1) **text inputs**, (2) **images of full scenes**, and (3) **images of single objects**.

:::zh

如第 4 节所述，多模态提示词中有 3 种输入格式，分别是（1）**文本输入**，（2）**完整场景图像**，以及（3）**单个物体图像**。
:::

:::bi

For **text inputs**, we follow the standard pipeline in NLP to first tokenize raw language to discrete indices through pre-trained `t5-base` tokenizer. We then obtain corresponding word tokens from the embedding look-up of the pre-trained `t5-base` model. For **images of full scenes**, we first parse the scene through a fine-tuned Mask R-CNN detection model (He et al., 2017; Wu et al., 2019) to extract individual objects. Each object representation contains a bounding box and a cropped image. The bounding box is in the format of $\begin{bmatrix}x_{\text{center}},y_{\text{center}},\text{height},\text{width}\end{bmatrix}$. We normalize it to be within $[0,1]$ by dividing each dimension with corresponding upper-bound value. We then pass it through a bounding box encoder MLP and obtain a feature vector. To process the cropped image, we first pad non-square image to a square by padding along the shorter dimension. We then resize it to a pre-configured size and pass it through a ViT (trained from scratch) to obtain the image feature. Finally, an object token is obtained by concatenating the bounding box feature and the image feature and mapping to the embedding dimension. For **images of single objects**, we obtain tokens in the same way except with a dummy bounding box. Detailed model hyperparameters about tokenization are listed in Table 2.

:::zh

对于**文本输入**，我们遵循 NLP 中的标准流程，首先使用预训练的 `t5-base` 分词器将原始语言文本分词为离散索引，随后通过预训练 `t5-base` 模型的嵌入查找表得到对应的词 token。对于**完整场景图像**，我们首先利用微调后的 Mask R-CNN 检测模型 (He et al., 2017; Wu et al., 2019) 解析场景以提取各个物体。每个物体表征包含一个边界框和一张裁剪图像。边界框的格式为 $\begin{bmatrix}x_{\text{center}},y_{\text{center}},\text{height},\text{width}\end{bmatrix}$。我们将边界框的每个维度除以对应的上界值，使其归一化到 $[0,1]$ 范围内，随后将其输入边界框编码器 MLP 并得到一个特征向量。为了处理裁剪图像，我们首先沿较短边进行填充，将非正方形图像补全为正方形，然后将其缩放至预先设定的尺寸，并输入一个从头训练的 ViT 以获取图像特征。最后，将边界框特征与图像特征拼接并映射到嵌入维度，即可得到一个物体 token。对于**单个物体图像**，我们采用相同的方式获取 token，仅将边界框替换为占位边界框（dummy bounding box）。关于 token 化的详细模型超参数列于表 2。
:::

:::bi

Table 2: Model hyperparameters for multimodal prompt tokenization.

| **Hyperparameter** | **Value** |
| --- | --- |
| Text Tokenization |  |
| Tokenizer | `t5-base` tokenizer |
| Embedding Dimension | 768 |
| Image Tokenization |  |
| ViT Input Image Size | 32 $\times$ 32 |
| ViT Patch Size | 16 |
| ViT Width | 768 |
| ViT Layer | 4 |
| ViT Number of Heads | 24 |
| Bounding Box MLP |  |
| Hidden Dimension | 768 |
| Hidden Depth | 2 |
| Prompt Encoding |  |
| Pre-Trained LM | `t5-base` |
| Unfrozen Last $N$ Layers | 2 |
| Positional Embedding | Absolute |
| Token Adapter MLP Depth | 2 |

:::zh

表 2：多模态提示词 token 化的模型超参数。

| **超参数** | **取值** |
| --- | --- |
| 文本 token 化 |  |
| 分词器 | `t5-base` tokenizer |
| 嵌入维度 | 768 |
| 图像 token 化 |  |
| ViT 输入图像尺寸 | 32 $\times$ 32 |
| ViT 图像块大小 | 16 |
| ViT 宽度 | 768 |
| ViT 层数 | 4 |
| ViT 注意力头数 | 24 |
| 边界框 MLP |  |
| 隐藏层维度 | 768 |
| 隐藏层深度 | 2 |
| 提示词编码 |  |
| 预训练语言模型 | `t5-base` |
| 解冻的最后 $N$ 层 | 2 |
| 位置嵌入 | 绝对位置嵌入 |
| token 适配器 MLP 深度 | 2 |
:::

:::bi

After obtaining a sequence of prompt tokens, we follow Tsimpoukelli et al. (2021) to pass it through a pre-trained `t5-base` encoder to obtain encoded prompt. Note that we add adapter MLP between object tokens and the T5 encoder.
To prevent catastrophic forgetting, VIMA only fine-tunes the last two layers of the language encoder with layer-wise learning rate decay (He et al., 2021) but freezes all other layers.
We adopt learned absolute positional embedding. Model hyperparameters are listed in Table 2 as well.

:::zh

在获得提示词 token 序列后，我们遵循 Tsimpoukelli et al. (2021) 的做法，将其输入预训练的 `t5-base` 编码器以得到编码后的提示词。需要注意的是，我们在物体 token 与 T5 编码器之间加入了适配器 MLP。
为了防止灾难性遗忘，VIMA 仅使用逐层学习率衰减 (He et al., 2021) 对语言编码器的最后两层进行微调，同时冻结其余所有层。
我们采用可学习的绝对位置嵌入。相关模型超参数同样列于表 2 中。
:::

#### 观测编码（C.2.2 Observation Encoding）

:::bi

Since all RGB observations are images of full scenes, we follow the same procedure discussed above to obtain flattened object tokens. Because we provide RGBs from two views (frontal and top-down), we order object tokens by following the order of $\begin{bmatrix}\text{frontal, top-down}\end{bmatrix}$. We one-hot encode the state of the end effector. We then concatenate object tokens with the end-effector state and transform to observation tokens. We adopt learned absolute positional embedding. Detailed model hyperparameters about observation encoding is provided in Table 3.

:::zh

由于所有 RGB 观测均为完整场景图像，我们采用与上文相同的流程来获取展平后的物体 token。由于我们提供了两个视角（正视与俯视）的 RGB 图像，我们按照 $\begin{bmatrix}\text{frontal, top-down}\end{bmatrix}$ 的顺序对物体 token 进行排列。我们对末端执行器的状态进行独热编码，随后将物体 token 与末端执行器状态拼接并映射为观测 token。我们采用可学习的绝对位置嵌入。关于观测编码的详细模型超参数见表 3。
:::

:::bi

Table 3: Model hyperparameters for observation encoding.

| **Hyperparameter** | **Value** |
| --- | --- |
| Observation Token Dimension | 768 |
| End Effector Embedding Dimension | 2 |
| Positional Embedding | Absolute |

:::zh

表 3：观测编码的模型超参数。

| **超参数** | **取值** |
| --- | --- |
| 观测 token 维度 | 768 |
| 末端执行器嵌入维度 | 2 |
| 位置嵌入 | 绝对位置嵌入 |
:::

#### 动作编码（C.2.3 Action Encoding）

:::bi

Since our model is conditioned on observation-action interleaved history, we also tokenize past actions. We follow common practice in Chen et al. (2021); Zheng et al. (2022) to encode past actions with a two-layer MLP. It has a hidden dimension of 256. We then map outputs to token dimension and obtain action tokens.

:::zh

由于我们的模型以观测与动作交错的历史序列为条件，我们同样会对历史动作进行 token 化。我们遵循 Chen et al. (2021); Zheng et al. (2022) 中的常见做法，使用隐藏层维度为 256 的两层 MLP 对历史动作进行编码，随后将输出映射到 token 维度，从而得到动作 token。
:::

#### 序列建模（C.2.4 Sequence Modeling）

:::bi

The robot controller in VIMA is a causal decoder that autoregressively predicts actions. To condition the decoder on prompt tokens, we perform cross-attention between history tokens and prompt tokens (Figure 3). Concretely, we pass history tokens as the query sequence and prompt tokens as the key-value sequence into cross-attention blocks. The output prompt-aware trajectory tokens then go through causal self-attention blocks. We alternate cross-attention and self-attention $L$ times. This procedure is technically described in Pseudocode 1.

:::zh

VIMA 中的机器人控制器是一个自回归预测动作的因果解码器。为了使解码器以提示词 token 为条件，我们在历史 token 与提示词 token 之间执行交叉注意力（见图 3）。具体而言，我们将历史 token 作为查询序列，提示词 token 作为键值对序列，输入到交叉注意力模块中。随后，输出的感知提示词的轨迹 token 会经过因果自注意力模块。我们交替执行交叉注意力与自注意力共 $L$ 次。该流程的技术细节见伪代码 1。
:::

:::bi

Pseudocode 1: Cross-attention operation that conditions the trajectory history on prompt. We repetitively alternate cross-attention and self-attention to model the trajectory given a specific task.

```python
def xattn_sequence_modeling(
    prompt_tokens,      # the [L, d] prompt tokens (L=prompt length)
    obs_tokens,         # the [T, d] obs tokens (T=time step)
    act_tokens,         # the [T-1, d] action tokens
    traj_pos_embd,      # learned positional embedding for trajectory
    prompt_pos_embd,    # learned positional embedding for prompt
):
    # interleave obs and action tokens
    traj_tokens = interleave(obs_tokens, act_tokens)  # [2T-1, d]
    # add positional embedding to trajectory tokens
    x = traj_tokens + traj_pos_embd
    # add positional embedding to prompt tokens
    prompt_tokens = prompt_tokens + prompt_pos_embd

    # apply xattn and causal self-attn
    for i in range(num_layers):
        # cross-attention
        x = x + attn_i(q=x, kv=prompt_tokens)
        # feed forward
        x = x + ffw_xattn_i(x)
        # self-attention
        x = x + causal_attn_i(q=x, kv=x)
        # feed forward
        x = x + ffw_i(x)

    # the last token is the predicted action token
    predicted_act_token = x[-1]
    return predicted_act_token
```

:::zh

伪代码 1：将轨迹历史以提示词为条件的交叉注意力操作。我们反复交替执行交叉注意力与自注意力，从而在给定特定任务的条件下对轨迹进行建模。

```python
def xattn_sequence_modeling(
    prompt_tokens,      # the [L, d] prompt tokens (L=prompt length)
    obs_tokens,         # the [T, d] obs tokens (T=time step)
    act_tokens,         # the [T-1, d] action tokens
    traj_pos_embd,      # learned positional embedding for trajectory
    prompt_pos_embd,    # learned positional embedding for prompt
):
    # interleave obs and action tokens
    traj_tokens = interleave(obs_tokens, act_tokens)  # [2T-1, d]
    # add positional embedding to trajectory tokens
    x = traj_tokens + traj_pos_embd
    # add positional embedding to prompt tokens
    prompt_tokens = prompt_tokens + prompt_pos_embd

    # apply xattn and causal self-attn
    for i in range(num_layers):
        # cross-attention
        x = x + attn_i(q=x, kv=prompt_tokens)
        # feed forward
        x = x + ffw_xattn_i(x)
        # self-attention
        x = x + causal_attn_i(q=x, kv=x)
        # feed forward
        x = x + ffw_i(x)

    # the last token is the predicted action token
    predicted_act_token = x[-1]
    return predicted_act_token
```
:::

#### 动作解码（C.2.5 Action Decoding）

:::bi

After obtaining the predicted action token, we map it to the action space $\mathcal{A}$ and obtain the predicted action. This is achieved though a group of action heads. Since the action space consists of two $\mathbf{SE}(2)$ poses, for each pose we use six independent heads to decode discrete actions (two for xy coordinate and four for rotation represented in quaternion). These discrete actions are then integrated and mapped to continuous actions through affine transformation. The two poses are modeled independently. Early ablations show that this independent modeling is equally good as alternative techniques, such as autoregressive decoding (Vinyals et al., 2019; OpenAI et al., 2019).
Detailed model hyperparameters are listed in Table 4.

:::zh

在获得预测的动作 token 后，我们将其映射到动作空间 $\mathcal{A}$ 以得到预测动作。这一过程通过一组动作头实现。由于动作空间由两个 $\mathbf{SE}(2)$ 位姿构成，对于每个位姿，我们使用六个独立的动作头来解码离散动作（其中两个对应 xy 坐标，四个对应以四元数表示的旋转）。随后，这些离散动作被整合并通过仿射变换映射为连续动作。这两个位姿是独立建模的。早期的消融实验表明，这种独立建模方式与自回归解码等替代技术 (Vinyals et al., 2019; OpenAI et al., 2019) 效果相当。
详细模型超参数列于表 4。
:::

:::annotation
VIMA 的动作输出也体现了务实的工程化处理：每个桌面抓取或推擦位姿（双位姿 $\mathbf{SE}(2)$）被拆成六个互不依赖的离散分箱动作头（xy 与四元数旋转），作者实测这种并行独立建模效果与复杂得多的自回归分步解码相当，同时保持推理低延迟。
:::

:::bi

Table 4: Model hyperparameters for action decoders.

| **Hyperparameter** | **Value** |
| --- | --- |
| Hidden Dimension | 512 |
| Hidden Depth | 2 |
| Activation | ReLU |
| X-Axis Discrete Bins | 50 |
| Y-Axis Discrete Bins | 100 |
| Rotation Discrete Bins | 50 |

:::zh

表 4：动作解码器的模型超参数。

| **超参数** | **取值** |
| --- | --- |
| 隐藏层维度 | 512 |
| 隐藏层深度 | 2 |
| 激活函数 | ReLU |
| X 轴离散分箱数 | 50 |
| Y 轴离散分箱数 | 100 |
| 旋转离散分箱数 | 50 |
:::

### 基线方法架构（C.3 Baselines Architectures）

:::bi

In this section, we elaborate model architectures for adapted baseline methods. Some components such as the action decoder are same across all models. Therefore, we only discuss unique model components.

:::zh

在本节中，我们详细阐述经适配改造的基线方法的模型架构。诸如动作解码器等部分组件在所有模型中都是相同的，因此我们仅讨论各模型特有的组件。
:::

#### VIMA-Gato（C.3.1）

:::bi

**Gato** (Reed et al., 2022) introduces a decoder-only model that solves tasks from multiple domains including robotics, video game, image captioning, language modeling, etc. Different tasks are specified by supplying the model with an initial sequence of corresponding tokens. For example, in tasks involving decision making, these tokens include observation and action tokens. For fair comparison, we provide the same conditioning as VIMA, i.e., our multimodal tokenized prompts.
This adapted baseline variant is referred to as “**VIMA-Gato**”.
Similar to our method, VIMA-Gato also predicts actions in an autoregressive manner. VIMA-Gato and our method share the same training philosophy to only optimize the causal behavior cloning objective. However, unlike our method that adopts an object-centric representation to treat individual objects as observation tokens, VIMA-Gato divides input images into patches and encodes them by a ViT (Dosovitskiy et al., 2020) to produce observation tokens. Furthermore, VIMA-Gato relies on causal self-attention to model entire trajectory sequences starting with prompt tokens. Hyperparameters of VIMA-Gato’s ViT is listed in Table 5. The transformer-decoder style sequence modeling is technically illustrated in Pseudocode 2.

:::zh

**Gato** (Reed et al., 2022) 提出了一种仅解码器模型，能够解决来自多个领域的任务，包括机器人控制，电子游戏，图像描述以及语言建模等。不同任务通过向模型提供对应的初始 token 序列来指定。例如，在涉及决策的任务中，这些 token 包括观测 token 和动作 token。为了进行公平对比，我们提供了与 VIMA 相同的条件输入，即经过 token 化的多模态提示词。
这一经适配的基线变体被称为“**VIMA-Gato**”。
与本文方法类似，VIMA-Gato 同样以自回归方式预测动作，并且两者采用相同的训练理念，即仅优化因果行为克隆目标。然而，与本文方法采用以物体为中心的表征，将单个物体作为观测 token 不同，VIMA-Gato 将输入图像划分为图像块，并通过 ViT (Dosovitskiy et al., 2020) 进行编码以生成观测 token。此外，VIMA-Gato 依赖因果自注意力来对从提示词 token 开始的完整轨迹序列进行建模。VIMA-Gato 中 ViT 的超参数列于表 5。这种 Transformer 解码器风格的序列建模在伪代码 2 中给出了具体技术说明。
:::

:::bi

Table 5: Model hyperparameters for ViT used in baseline methods.

| **Hyperparameter** | **Value** |
| --- | --- |
| Image Size | 64 $\times$ 128 |
| Patch Size | 32 |
| ViT Width | 768 |
| ViT Layers | 4 |
| ViT Heads | 24 |

:::zh

表 5：基线方法中所用 ViT 的模型超参数。

| **超参数** | **取值** |
| --- | --- |
| 图像尺寸 | 64 $\times$ 128 |
| 图像块大小 | 32 |
| ViT 宽度 | 768 |
| ViT 层数 | 4 |
| ViT 注意力头数 | 24 |
:::

:::bi

Pseudocode 2: Plain sequence modeling that directly concatenates prompt and trajectory history and repetitively perform causal self-attention operation.

```python
def causal_sequence_modeling(
    prompt_tokens,  # the [L, d] prompt tokens (L=prompt length)
    sep_token,      # the [1, d] learned token to separate prompt and trajectory history
    obs_tokens,     # the [T, d] obs tokens (T=time step)
    act_tokens,     # the [T-1, d] action tokens
    pos_embd,       # learned positional embedding
):
    # interleave obs and action tokens
    traj_tokens = interleave(obs_tokens, act_tokens)  # [2T-1, d]
    # assemble input tokens
    x = concat([prompt_tokens, sep_token, traj_tokens])
    x = x + pos_embd

    # apply GPT layers with causal mask
    for i in range(num_layers):
        # self-attention
        x = x + causal_attn_i(q=x, kv=x)
        # feed forward
        x = x + ffw_i(x)

    # the last token is the predicted action token
    predicted_act_token = x[-1]
    return predicted_act_token
```

:::zh

伪代码 2：直接拼接提示词与轨迹历史并重复执行因果自注意力操作的朴素序列建模。

```python
def causal_sequence_modeling(
    prompt_tokens,  # the [L, d] prompt tokens (L=prompt length)
    sep_token,      # the [1, d] learned token to separate prompt and trajectory history
    obs_tokens,     # the [T, d] obs tokens (T=time step)
    act_tokens,     # the [T-1, d] action tokens
    pos_embd,       # learned positional embedding
):
    # interleave obs and action tokens
    traj_tokens = interleave(obs_tokens, act_tokens)  # [2T-1, d]
    # assemble input tokens
    x = concat([prompt_tokens, sep_token, traj_tokens])
    x = x + pos_embd

    # apply GPT layers with causal mask
    for i in range(num_layers):
        # self-attention
        x = x + causal_attn_i(q=x, kv=x)
        # feed forward
        x = x + ffw_i(x)

    # the last token is the predicted action token
    predicted_act_token = x[-1]
    return predicted_act_token
```
:::

#### VIMA-Flamingo（C.3.2）

:::bi

**Flamingo** (Alayrac et al., 2022) is a vision-language model that learns to generate textual completion in response to multimodal prompts. It embeds a variable number of prompt images into a fixed number of tokens via the Perceiver Resampler module (Jaegle et al., 2021b), and conditions the language decoder on encoded prompts by cross-attention. Flamingo does not work with embodied agents out of the box. We adapt it by replacing the output layer with robot action heads (hyperparameters listed in Table 4) and using tokenized rollout histories as inputs.
We thus call it “**VIMA-Flamingo**”.
We train it end-to-end with causal behavior cloning loss. VIMA-Flamingo differs from ours since it processes image observations into a fixed number of visual tokens through a learned Perceiver Resampler. Model hyperparameters for our reimplementation of the Perceiver Resampler is listed in Table 6.

:::zh

**Flamingo** (Alayrac et al., 2022) 是一种视觉语言模型，旨在学习根据多模态提示词生成文本补全。它通过 Perceiver Resampler 模块 (Jaegle et al., 2021b) 将可变数量的提示词图像嵌入为固定数量的 token，并利用交叉注意力使语言解码器以编码后的提示词为条件。Flamingo 无法直接开箱即用地应用于具身智能体，我们通过将输出层替换为机器人动作头（超参数见表 4），并将经过 token 化的交互展开历史作为输入，对其进行了适配，
因而将其称为“**VIMA-Flamingo**”。
我们使用因果行为克隆损失对其进行了端到端训练。VIMA-Flamingo 与本文方法的不同之处在于，它通过可学习的 Perceiver Resampler 将图像观测处理为固定数量的视觉 token。我们复现的 Perceiver Resampler 的模型超参数列于表 6。
:::

:::bi

Table 6: Model hyperparameters for Perceiver Resampler used in VIMA-Flamingo method.

| **Hyperparameter** | **Value** |
| --- | --- |
| Number of Latent Queries | 4 |
| Number of Blocks | 4 |
| Self-Attn per Block | 4 |
| Self-Attn Heads | 24 |
| Cross-Attn Heads | 24 |

:::zh

表 6：VIMA-Flamingo 方法中 Perceiver Resampler 的模型超参数。

| **超参数** | **取值** |
| --- | --- |
| 潜在查询数量 | 4 |
| 模块数量 | 4 |
| 每模块自注意力层数 | 4 |
| 自注意力头数 | 24 |
| 交叉注意力头数 | 24 |
:::

#### VIMA-GPT（C.3.3）

:::bi

**VIMA-GPT** is a GPT-based behavior cloning agent conditioned on tokenized multimodal prompts with the GPT architecture. It autoregressively decodes next actions given multimodal prompts and interaction histories. We optimize this method end-to-end with causal behavior cloning loss. Similar to prior works of casting RL problems as sequence modeling (Chen et al., 2021; Janner et al., 2021; Zheng et al., 2022), it encodes an image into a single “state” token through a learned ViT encoder. It also directly models entire trajectory sequences prepended with prompt tokens. Therefore, it differs from our method in the representation of observation tokens and prompt conditioning. For visual tokenizer, we employ a learned ViT with hyperparameters listed in Table 5.

:::zh

**VIMA-GPT** 是一个基于 GPT 架构的行为克隆智能体，以经过 token 化的多模态提示词为条件。它根据多模态提示词与交互历史自回归地解码下一步动作。我们使用因果行为克隆损失对该模型进行端到端优化。与此前将强化学习问题转化为序列建模的研究类似 (Chen et al., 2021; Janner et al., 2021; Zheng et al., 2022)，它通过一个可学习的 ViT 编码器将每张图像编码为单个“状态”token，并在轨迹序列前拼接提示词 token 来直接对完整轨迹序列进行建模。因此，它在观测 token 的表征方式和提示词条件注入机制上均与本文方法不同。对于视觉 tokenizer，我们采用了超参数列于表 5 的可学习 ViT。
:::

### Mask R-CNN 检测模型（C.4 Mask R-CNN Detection Model）

:::bi

Finally, we elaborate on the mask R-CNN model (He et al., 2017) for scene parsing and object extraction. We fine-tune a pre-trained lightweight mask R-CNN (`mask_rcnn_R_50_FPN_3x`) from Wu et al. (2019) to adapt to scenes and images in our tabletop environment.
We fine-tune it on a subset of agent training dataset. It contains 100 trajectories for each task, resulting in 22,741 images and 61,822 annotations in total. We use learning rate $5\times 10^{-4}$ and train for 10 epochs. During model selection, we particularly favor models with high recall to reduce the number of missed objects. To compensate for resulting false-positives, we adopt object augmentation during agent training (Appendix, Sec. D).

:::zh

最后，我们详细介绍用于场景解析与物体提取的 Mask R-CNN 模型 (He et al., 2017)。我们对来自 Wu et al. (2019) 的预训练轻量级 Mask R-CNN（`mask_rcnn_R_50_FPN_3x`）进行了微调，以适配我们桌面环境中的场景与图像。
我们在智能体训练数据集的一个子集上对其进行微调，该子集针对每项任务包含 100 条轨迹，共计 22,741 张图像和 61,822 条标注。我们采用 $5\times 10^{-4}$ 的学习率并训练 10 个 epoch。在模型选择过程中，我们特别偏好高召回率的模型以减少漏检物体的数量。为了补偿由此产生的误检，我们在智能体训练期间采用了物体增强策略（附录 D 节）。
:::

:::annotation
整个以物体为中心的表征体系能够跑通，微调过的 `mask_rcnn_R_50_FPN_3x` 功不可没。作者只动用了每项任务 100 条轨迹共 2.2 万余张图，训练策略上故意调向高召回（宁可多框也不漏框），然后留给训练阶段的假阳性物体增强去兜底，这种“高召回感知加抗噪策略”搭配非常适合机器人操作闭环。
:::

:::bi

A visualization of its output is provided in Figure A.20. We do not use the predicted object names in our models.

:::zh

其输出的可视化结果见图 A.20。我们在模型中不使用预测出的物体名称。
:::

:::figure
![Visualization of fine-tuned mask R-CNN. Left : Prediction from the detection](./images/vima/fig-27.png)

Figure A.20: Visualization of fine-tuned mask R-CNN. *Left*: Prediction from the detection model. *Right*: Ground-truth scene parsing. The detection model agrees well with ground-truth objects.

:::zh
图 A.20：域内微调后的轻量级 Mask R-CNN 场景解析效果对比。左侧为检测器实际预测掩码与检测框，右侧为仿真器真值分割标注，可见绝大部分桌面物体均被准确切分。
:::
:::

## 附录 D：VIMA 训练细节（Appendix D: VIMA Training Details）

:::bi

We follow the best practice to train Transformer models using the AdamW optimizer (Loshchilov & Hutter, 2019), learning rate warm-up, cosine annealing (Loshchilov & Hutter, 2017), etc. Training hyperparameters are provided in Table 7. We use GEGLU activation (Shazeer, 2020) inside Transformer models across all methods.

:::zh

我们遵循训练 Transformer 模型的最佳实践，使用了 AdamW 优化器 (Loshchilov & Hutter, 2019)，学习率预热以及余弦退火 (Loshchilov & Hutter, 2017) 等技术。训练超参数列于表 7。我们在所有方法的 Transformer 模型内部均采用 GEGLU 激活函数 (Shazeer, 2020)。
:::

:::bi

Table 7: Hyperparameters used during training.

| **Hyperparameter** | **Value** |
| --- | --- |
| Learning Rate | 0.0001 |
| Warmup Steps | 7K |
| LR Cosine Annealing Steps | 17K |
| Weight Decay | 0 |
| Dropout | 0.1 |
| Gradient Clip Threshold | 1.0 |

:::zh

表 7：训练期间使用的超参数。

| **超参数** | **取值** |
| --- | --- |
| 学习率 | 0.0001 |
| 预热步数 | 7K |
| 学习率余弦退火步数 | 17K |
| 权重衰减 | 0 |
| Dropout | 0.1 |
| 梯度裁剪阈值 | 1.0 |
:::

:::bi

To make trained models robust to detection inaccuracies and failures, we apply *object augmentation* by randomly injecting *false-positive* detection outputs. Concretely, for observation at each time step, we sample number of augmented objects i.i.d. $n_{\text{augmented objects}}\sim\text{Cat}(K,\mathbf{p})$, where $\text{Cat}(\cdot)$ denotes a categorical distribution with $K$ supports parameterized by $\mathbf{p}$. For each augmented object, we then randomly sample a bounding box and corresponding cropped image to add to object tokens. In our experiments, we set $\mathbf{p}=\{0:0.95,1:0.05\}$ with $K=2$.

:::zh

为了使训练得到的模型对检测误差与检测失败具备鲁棒性，我们通过随机注入*误检*检测输出，实施了*物体增强*。具体而言，针对每个时间步的观测，我们独立同分布地采样增强物体的数量 $n_{\text{augmented objects}}\sim\text{Cat}(K,\mathbf{p})$，其中 $\text{Cat}(\cdot)$ 表示由 $\mathbf{p}$ 参数化的具有 $K$ 个支撑点的分类分布。随后，对于每个增强物体，我们随机采样一个边界框及相应的裁剪图像并加入到物体 token 中。在我们的实验中，我们设定 $\mathbf{p}=\{0:0.95,1:0.05\}$，且 $K=2$。
:::

### 改变模型容量（D.1 Vary Model Capacity）

:::bi

We train a spectrum of 7 models ranging from 2M to 200M parameters. To vary the model capacity, we follow prior work (Chowdhery et al., 2022) to change embedding dimension and number of layers. We list configurations for methods with cross-attention prompt conditioning (i.e., ours and VIMA-Flamingo) in Table 8, and configurations for methods only with causal self-attention (i.e., VIMA-Gato and VIMA-GPT) in Table 9.

:::zh

我们训练了参数量从 2M 到 200M 不等的一系列共 7 个规模的模型。为了改变模型容量，我们遵循前人工作 (Chowdhery et al., 2022) 的做法，调整嵌入维度与网络层数。我们在表 8 中列出了采用交叉注意力提示词条件注入的方法（即本文方法与 VIMA-Flamingo）的配置，并在表 9 中列出了仅采用因果自注意力的方法（即 VIMA-Gato 与 VIMA-GPT）的配置。
:::

:::bi

Table 8: Configurations for differently sized models with cross-attention prompt conditioning.

| **Model Size (M)** | **Embedding Dimension** | **Num Blocks** | **X-Attn Heads** | **Self-Attn Heads** |
| --- | --- | --- | --- | --- |
| 2 | 256 | 1 | 8 | 8 |
| 4 | 256 | 2 | 8 | 8 |
| 9 | 320 | 3 | 10 | 10 |
| 20 | 384 | 4 | 12 | 12 |
| 43 | 512 | 5 | 16 | 16 |
| 92 | 640 | 7 | 20 | 20 |
| 200 | 768 | 11 | 24 | 24 |

:::zh

表 8：采用交叉注意力提示词条件注入的不同规模模型配置。

| **模型规模 (M)** | **嵌入维度** | **模块数** | **交叉注意力头数** | **自注意力头数** |
| --- | --- | --- | --- | --- |
| 2 | 256 | 1 | 8 | 8 |
| 4 | 256 | 2 | 8 | 8 |
| 9 | 320 | 3 | 10 | 10 |
| 20 | 384 | 4 | 12 | 12 |
| 43 | 512 | 5 | 16 | 16 |
| 92 | 640 | 7 | 20 | 20 |
| 200 | 768 | 11 | 24 | 24 |
:::

:::bi

Table 9: Configurations for differently sized models with causal self-attention prompt conditioning.

| **Model Size (M)** | **Embedding Dimension** | **Num Blocks** | **Self-Attn Heads** |
| --- | --- | --- | --- |
| 2 | 64 | 1 | 2 |
| 4 | 96 | 2 | 3 |
| 9 | 192 | 3 | 6 |
| 20 | 320 | 4 | 10 |
| 43 | 512 | 5 | 16 |
| 92 | 768 | 7 | 24 |
| 200 | 768 | 18 | 24 |

:::zh

表 9：采用因果自注意力提示词条件注入的不同规模模型配置。

| **模型规模 (M)** | **嵌入维度** | **模块数** | **自注意力头数** |
| --- | --- | --- | --- |
| 2 | 64 | 1 | 2 |
| 4 | 96 | 2 | 3 |
| 9 | 192 | 3 | 6 |
| 20 | 320 | 4 | 10 |
| 43 | 512 | 5 | 16 |
| 92 | 768 | 7 | 24 |
| 200 | 768 | 18 | 24 |
:::

## 附录 E：扩展实验结果（Appendix E: Extended Experiment Results）

### 训练时间与算力（E.1 Training Time and Compute）

:::bi

All experiments are conducted on cluster nodes, each with 8 NVIDIA V100 GPUs. The largest experiment takes approximately one day. We utilize DDP (distributed data parallel) to accelerate the training.

:::zh

所有实验均在集群节点上运行，每个节点配备 8 块 NVIDIA V100 GPU。规模最大的实验大约耗时一天。我们采用分布式数据并行（DDP）来加速训练。
:::

### 模型规模扩展（E.2 Model Scaling）

#### 数值结果（E.2.1 Numerical Results）

:::bi

We present numerical results that constitute Fig. 4 in Table 10. The claim of “up to $2.9\times$ improvement” made in Abstract and Sec. 1 is calculated as follows. The best competing variant is VIMA-Gato. On the hardest L4, our method shows the most significant relative improvement with a model size of 20M. We compute the performance gap, divide by VIMA-Gato’s performance, and only keep the first digit after decimal to obtain the result.

:::zh

我们在表 10 中给出了构成图 4 的数值结果。摘要和第 1 节中提到的“最高达 $2.9\times$ 的提升”按如下方式计算。表现最好的对比变体是 VIMA-Gato。在最难的 L4 级别上，当模型规模为 20M 时，本文方法展现出最显著的相对提升。我们计算两者之间的性能差距，除以 VIMA-Gato 的性能，并仅保留小数点后一位数字，从而得到该结果。
:::

:::bi

Table 10: Model scaling numerical results that constitute Fig. 4. Numbers in the first row indicate robot controller parameter count.

| **Level** | **Method** | **2M** | **4M** | **9M** | **20M** | **43M** | **92M** | **200M** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L1 | Ours | **76.5** | **79.2** | **77.4** | **77.1** | **78.2** | **79.3** | **81.5** |
| L1 | VIMA-Gato | 37.6 | 42.6 | 44.2 | 46.1 | 49.5 | 57.0 | 58.0 |
| L1 | VIMA-Flamingo | 42.4 | 48.9 | 45.6 | 46.6 | 47.0 | 47.2 | 47.4 |
| L1 | VIMA-GPT | 30.0 | 37.0 | 44.9 | 48.5 | 48.0 | 47.9 | 46.9 |
| L2 | Ours | **77.1** | **79.2** | **78.2** | **77.6** | **77.6** | **80.1** | **81.5** |
| L2 | VIMA-Gato | 35.9 | 39.3 | 41.3 | 44.1 | 46.6 | 53.9 | 53.1 |
| L2 | VIMA-Flamingo | 41.0 | 46.5 | 44.6 | 44.6 | 45.4 | 47.1 | 46.0 |
| L2 | VIMA-GPT | 29.8 | 35.0 | 43.3 | 45.8 | 45.9 | 47.4 | 46.9 |
| L3 | Ours | **77.3** | **77.8** | **78.5** | **77.3** | **81.8** | **81.9** | **78.7** |
| L3 | VIMA-Gato | 29.0 | 33.2 | 37.5 | 40.2 | 42.5 | 45.6 | 46.0 |
| L3 | VIMA-Flamingo | 35.0 | 41.9 | 39.2 | 40.5 | 40.3 | 42.1 | 40.7 |
| L3 | VIMA-GPT | 25.3 | 29.3 | 39.0 | 43.5 | 43.0 | 42.6 | 42.2 |
| L4 | Ours | **25.7** | **49.0** | **47.1** | **48.8** | **49.0** | **49.6** | **48.6** |
| L4 | VIMA-Gato | 13.3 | 13.2 | 12.2 | 12.3 | 12.8 | 13.5 | 16.8 |
| L4 | VIMA-Flamingo | 12.3 | 11.6 | 10.7 | 12.1 | 10.7 | 11.1 | 12.1 |
| L4 | VIMA-GPT | 11.1 | 10.3 | 12.7 | 14.2 | 11.8 | 12.1 | 12.1 |

:::zh

表 10：构成图 4 的模型规模扩展数值结果。第一行数字表示机器人控制器的参数量。

| **层级** | **方法** | **2M** | **4M** | **9M** | **20M** | **43M** | **92M** | **200M** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L1 | 本文方法 | **76.5** | **79.2** | **77.4** | **77.1** | **78.2** | **79.3** | **81.5** |
| L1 | VIMA-Gato | 37.6 | 42.6 | 44.2 | 46.1 | 49.5 | 57.0 | 58.0 |
| L1 | VIMA-Flamingo | 42.4 | 48.9 | 45.6 | 46.6 | 47.0 | 47.2 | 47.4 |
| L1 | VIMA-GPT | 30.0 | 37.0 | 44.9 | 48.5 | 48.0 | 47.9 | 46.9 |
| L2 | 本文方法 | **77.1** | **79.2** | **78.2** | **77.6** | **77.6** | **80.1** | **81.5** |
| L2 | VIMA-Gato | 35.9 | 39.3 | 41.3 | 44.1 | 46.6 | 53.9 | 53.1 |
| L2 | VIMA-Flamingo | 41.0 | 46.5 | 44.6 | 44.6 | 45.4 | 47.1 | 46.0 |
| L2 | VIMA-GPT | 29.8 | 35.0 | 43.3 | 45.8 | 45.9 | 47.4 | 46.9 |
| L3 | 本文方法 | **77.3** | **77.8** | **78.5** | **77.3** | **81.8** | **81.9** | **78.7** |
| L3 | VIMA-Gato | 29.0 | 33.2 | 37.5 | 40.2 | 42.5 | 45.6 | 46.0 |
| L3 | VIMA-Flamingo | 35.0 | 41.9 | 39.2 | 40.5 | 40.3 | 42.1 | 40.7 |
| L3 | VIMA-GPT | 25.3 | 29.3 | 39.0 | 43.5 | 43.0 | 42.6 | 42.2 |
| L4 | 本文方法 | **25.7** | **49.0** | **47.1** | **48.8** | **49.0** | **49.6** | **48.6** |
| L4 | VIMA-Gato | 13.3 | 13.2 | 12.2 | 12.3 | 12.8 | 13.5 | 16.8 |
| L4 | VIMA-Flamingo | 12.3 | 11.6 | 10.7 | 12.1 | 10.7 | 11.1 | 12.1 |
| L4 | VIMA-GPT | 11.1 | 10.3 | 12.7 | 14.2 | 11.8 | 12.1 | 12.1 |
:::

### 数据规模扩展（E.3 Data Scaling）

#### 详细设置（E.3.1 Detailed Setup）

:::bi

To ensure all methods are fairly pre-trained on the same amount of data (i.e., they have roughly the same amount of built-in information, thus the x-axis in Fig. 4 faithfully corresponds to the extra bits of information seen during further training), we initialize variants that directly learn from raw pixels with MVP pre-trained ViT (Xiao et al., 2022; Radosavovic et al., 2022). It is further MAE fine-tuned (He et al., 2021), using the *same* in-domain data as for the Mask R-CNN object detector. Note that the MVP pre-trained then domain fine-tuned ViT also updates weights jointly with robot controllers later on. We use the `ViT-B` backbone from MVP. The in-domain data for fine-tuning include 100 trajectories for each task.

:::zh

为了确保所有方法都在相同规模的数据上公平地完成预训练（即它们拥有大致相同的内置信息量，从而使图 4 的横轴能够忠实反映后续训练中所见到的额外信息量），我们采用 MVP 预训练的 ViT (Xiao et al., 2022; Radosavovic et al., 2022) 来初始化直接从原始像素学习的各个变体。随后，我们使用与 Mask R-CNN 物体检测器*相同*的域内数据对其进一步进行 MAE 微调 (He et al., 2021)。需要注意的是，经过 MVP 预训练并再进行域内微调的 ViT 在后续训练中也会与机器人控制器一起联合更新权重。我们采用了 MVP 中的 `ViT-B` 骨干网络。用于微调的域内数据包含每个任务的 100 条轨迹。
:::

#### 数值结果（E.3.2 Numerical Results）

:::bi

We present numerical results that constitute Fig. 4 in Table 11. The claim of “$2.7\times$ improvement” made in Abstract and Sec. 1 is calculated as follows. The best competing variant is VIMA-Gato that achieves $12.2\%$ average success rate trained with full data on L4. Our method trained with $10\%$ data achieves $46\%$ average success rate on the same level. We compute the performance gap, divide by VIMA-Gato’s performance, and only keep the first digit after decimal to obtain the result.

:::zh

我们在表 11 中给出了构成图 4 的数值结果。摘要和第 1 节中提到的“$2.7\times$ 的提升”按如下方式计算。表现最好的对比变体是 VIMA-Gato，它在 L4 级别上使用全量数据训练时取得了 $12.2\%$ 的平均成功率。而本文方法仅使用 $10\%$ 数据训练，在同一级别上就达到了 $46\%$ 的平均成功率。我们计算两者之间的性能差距，除以 VIMA-Gato 的性能，并仅保留小数点后一位数字，从而得到该结果。
:::

:::bi

Table 11: Data scaling numerical results that constitute Fig. 4. Numbers in the first row indicate the size of training dataset.

| **Level** | **Method** | **0.1%** | **1%** | **10%** | **Full (100%)** |
| --- | --- | --- | --- | --- | --- |
| L1 | Ours | **0.0** | **36.3** | **76.3** | **79.3** |
| L1 | VIMA-Gato | **0.0** | 11.5 | 41.5 | 57.5 |
| L1 | VIMA-Flamingo | **0.0** | 2.0 | 37.7 | 52.3 |
| L1 | VIMA-GPT | **0.0** | 6.0 | 30.9 | 52.8 |
| L2 | Ours | **0.0** | **34.3** | **75.8** | **80.1** |
| L2 | VIMA-Gato | **0.0** | 10.1 | 37.9 | 41.2 |
| L2 | VIMA-Flamingo | **0.0** | 2.0 | 33.8 | 32.6 |
| L2 | VIMA-GPT | **0.0** | 6.0 | 29.7 | 40.3 |
| L3 | Ours | **0.0** | **15.4** | **73.2** | **81.9** |
| L3 | VIMA-Gato | **0.0** | 10.2 | 34.8 | 40.9 |
| L3 | VIMA-Flamingo | **0.0** | 1.0 | 33.1 | 33.6 |
| L3 | VIMA-GPT | **0.0** | 5.5 | 28.6 | 39.2 |
| L4 | Ours | **0.0** | **17.0** | **46.0** | **49.6** |
| L4 | VIMA-Gato | **0.0** | 2.7 | 10.8 | 12.2 |
| L4 | VIMA-Flamingo | **0.0** | 0.5 | 11.2 | 12.0 |
| L4 | VIMA-GPT | **0.0** | 1.1 | 7.1 | 14.3 |

:::zh

表 11：构成图 4 的数据规模扩展数值结果。第一行数字表示训练数据集的规模。

| **层级** | **方法** | **0.1%** | **1%** | **10%** | **全量（100%）** |
| --- | --- | --- | --- | --- | --- |
| L1 | 本文方法 | **0.0** | **36.3** | **76.3** | **79.3** |
| L1 | VIMA-Gato | **0.0** | 11.5 | 41.5 | 57.5 |
| L1 | VIMA-Flamingo | **0.0** | 2.0 | 37.7 | 52.3 |
| L1 | VIMA-GPT | **0.0** | 6.0 | 30.9 | 52.8 |
| L2 | 本文方法 | **0.0** | **34.3** | **75.8** | **80.1** |
| L2 | VIMA-Gato | **0.0** | 10.1 | 37.9 | 41.2 |
| L2 | VIMA-Flamingo | **0.0** | 2.0 | 33.8 | 32.6 |
| L2 | VIMA-GPT | **0.0** | 6.0 | 29.7 | 40.3 |
| L3 | 本文方法 | **0.0** | **15.4** | **73.2** | **81.9** |
| L3 | VIMA-Gato | **0.0** | 10.2 | 34.8 | 40.9 |
| L3 | VIMA-Flamingo | **0.0** | 1.0 | 33.1 | 33.6 |
| L3 | VIMA-GPT | **0.0** | 5.5 | 28.6 | 39.2 |
| L4 | 本文方法 | **0.0** | **17.0** | **46.0** | **49.6** |
| L4 | VIMA-Gato | **0.0** | 2.7 | 10.8 | 12.2 |
| L4 | VIMA-Flamingo | **0.0** | 0.5 | 11.2 | 12.0 |
| L4 | VIMA-GPT | **0.0** | 1.1 | 7.1 | 14.3 |
:::

#### 如果基线变体的 ViT 从头训练会怎样？（E.3.3 What If Baseline Variants’ ViT Is Trained from Scratch?）

:::bi

We further investigate what if baseline variants’ ViT is trained from scratch and end-to-end with the robot controllers. We visualize the results in Fig. A.21 and numerically present them in Table 12. We annotate with arrows to indicate performance increase ($\uparrow$) and decrease ($\downarrow$). We highlight two findings.

:::zh

我们进一步探究了当基线变体的 ViT 与机器人控制器一起端到端地从头训练时会发生什么。我们在图 A.21 中对结果进行了可视化，并在表 12 中给出了具体数值。我们用箭头标注性能的提升（$\uparrow$）与下降（$\downarrow$）。在此我们重点指出两项发现。
:::

:::bi

First, MVP pre-trained ViT is most beneficial in the setting with sufficient in-domain training data (i.e., the 10% data scenario). It boosts the performance for the most competing baseline variant VIMA-Gato. However, in other settings with abundant in-domain data (i.e., the full data scenario) or insufficient in-domain data (i.e., 1% and 0.1% scenarios), the advantage of MVP pre-trained ViT diminishes and it even becomes detrimental. This aligns with the finding in previous empirical studies (Hansen et al., 2022). Second, in settings with reasonable amounts of in-domain data (i.e., the 1%, 10%, and 100% scenarios), our recommended recipe always outperforms other variants. We notice that such a data demand generally can be satisfied by both simulated robotics data (Mandlekar et al., 2021) and real robotics data (Dasari et al., 2019; Brohan et al., 2022). Therefore, it demonstrates that our recommended recipe is highly sample-efficient compared to alternative designs, especially under practical settings.

:::zh

首先，在域内训练数据较为充足的设置下（即 10% 数据场景），MVP 预训练的 ViT 带来的收益最大。它提升了最具竞争力的基线变体 VIMA-Gato 的性能。然而，在域内数据极其丰富（即全量数据场景）或域内数据不足（即 1% 和 0.1% 场景）的其他设置下，MVP 预训练 ViT 的优势减弱，甚至产生负面影响。这与此前实证研究中的发现相一致 (Hansen et al., 2022)。其次，在域内数据量合理的设置下（即 1%，10% 和 100% 场景），我们推荐的方案始终优于其他变体。我们注意到，这样的数据规模要求在仿真机器人数据 (Mandlekar et al., 2021) 和真实机器人数据 (Dasari et al., 2019; Brohan et al., 2022) 中通常都能得到满足。因此，这表明相较于其他设计方案，我们推荐的方案具有很高的样本效率，在实际应用场景中尤为如此。
:::

:::annotation
这个补充实验精准堵住了审稿人最容易提出的一个质疑：如果对比基线的 ViT 不依赖外部 MVP 预训练直接和策略从头联合训练会怎样？表 12 与图 A.21 表明，尽管基线在个别中低数据量组合上因摆脱预训练迁移负效应略有反弹，在 1%，10% 与 100% 主流区间依然大幅落后于 VIMA，彻底坐实了以物体为中心的结构红利。
:::

:::bi

Table 12: Data scaling when baseline variants’ ViT is trained from scratch, indicated inside parentheses. $\uparrow$ and $\downarrow$ denote performance increase and decrease. Numbers in the first row represent the size of training dataset.

| **Level** | **Method** | **0.1%** | **1%** | **10%** | **Full (100%)** |
| --- | --- | --- | --- | --- | --- |
| L1 | Ours | 0.0 | **36.3** | **76.3** | **79.3** |
| L1 | VIMA-Gato | 0.0 (**2.2 ↑**) | 11.5 (11.9 $\uparrow$) | 41.5 (26.5 $\downarrow$) | 57.5 (57.0 $\downarrow$) |
| L1 | VIMA-Flamingo | 0.0 (0.0) | 2.0 (6.2 $\uparrow$) | 37.7 (33.9 $\downarrow$) | 52.3 (47.2 $\downarrow$) |
| L1 | VIMA-GPT | 0.0 (0.0) | 6.0 (17.0 $\uparrow$) | 30.9 (38.9 $\uparrow$) | 52.8 (47.9 $\downarrow$) |
| L2 | Ours | 0.0 | **34.3** | **75.8** | **80.1** |
| L2 | VIMA-Gato | 0.0 (**2.0 ↑**) | 10.1 (11.4 $\uparrow$) | 37.9 (24.6 $\downarrow$) | 41.2 (53.9 $\uparrow$) |
| L2 | VIMA-Flamingo | 0.0 (0.0) | 2.0 (6.0 $\uparrow$) | 33.8 (34.1 $\uparrow$) | 32.6 (47.1 $\uparrow$) |
| L2 | VIMA-GPT | 0.0 (0.0) | 6.0 (15.2 $\uparrow$) | 29.7 (36.7 $\uparrow$) | 40.3 (47.4 $\uparrow$) |
| L3 | Ours | 0.0 | **15.4** | **73.2** | **81.9** |
| L3 | VIMA-Gato | 0.0 (**1.1** $\uparrow$) | 10.2 (10.1 $\downarrow$) | 34.8 (22.6 $\downarrow$) | 40.9 (45.6 $\uparrow$) |
| L3 | VIMA-Flamingo | 0.0 (0.0) | 1.0 (5.4 $\uparrow$) | 33.1 (31.0 $\downarrow$) | 33.6 (42.1 $\uparrow$) |
| L3 | VIMA-GPT | 0.0 (0.0) | 5.5 (15.0 $\uparrow$) | 28.6 (35.7 $\uparrow$) | 39.2 (42.2 $\uparrow$) |
| L4 | Ours | 0.0 | **17.0** | **46.0** | **49.6** |
| L4 | VIMA-Gato | 0.0 (0.0) | 2.7 (2.5 $\downarrow$) | 10.8 (5.8 $\downarrow$) | 12.2 (13.5 $\uparrow$) |
| L4 | VIMA-Flamingo | 0.0 (0.0) | 0.5 (0.0 $\downarrow$) | 11.2 (8.3 $\downarrow$) | 12.0 (11.1 $\downarrow$) |
| L4 | VIMA-GPT | 0.0 (0.0) | 1.1 (4.1 $\uparrow$) | 7.1 (9.0 $\uparrow$) | 14.3 (12.1 $\downarrow$) |

:::zh

表 12：基线变体的 ViT 从头训练时的数据规模扩展结果（数值列于括号内）。$\uparrow$ 和 $\downarrow$ 分别表示性能上升和下降。第一行数字表示训练数据集的规模。

| **层级** | **方法** | **0.1%** | **1%** | **10%** | **全量（100%）** |
| --- | --- | --- | --- | --- | --- |
| L1 | 本文方法 | 0.0 | **36.3** | **76.3** | **79.3** |
| L1 | VIMA-Gato | 0.0 (**2.2 ↑**) | 11.5 (11.9 $\uparrow$) | 41.5 (26.5 $\downarrow$) | 57.5 (57.0 $\downarrow$) |
| L1 | VIMA-Flamingo | 0.0 (0.0) | 2.0 (6.2 $\uparrow$) | 37.7 (33.9 $\downarrow$) | 52.3 (47.2 $\downarrow$) |
| L1 | VIMA-GPT | 0.0 (0.0) | 6.0 (17.0 $\uparrow$) | 30.9 (38.9 $\uparrow$) | 52.8 (47.9 $\downarrow$) |
| L2 | 本文方法 | 0.0 | **34.3** | **75.8** | **80.1** |
| L2 | VIMA-Gato | 0.0 (**2.0 ↑**) | 10.1 (11.4 $\uparrow$) | 37.9 (24.6 $\downarrow$) | 41.2 (53.9 $\uparrow$) |
| L2 | VIMA-Flamingo | 0.0 (0.0) | 2.0 (6.0 $\uparrow$) | 33.8 (34.1 $\uparrow$) | 32.6 (47.1 $\uparrow$) |
| L2 | VIMA-GPT | 0.0 (0.0) | 6.0 (15.2 $\uparrow$) | 29.7 (36.7 $\uparrow$) | 40.3 (47.4 $\uparrow$) |
| L3 | 本文方法 | 0.0 | **15.4** | **73.2** | **81.9** |
| L3 | VIMA-Gato | 0.0 (**1.1** $\uparrow$) | 10.2 (10.1 $\downarrow$) | 34.8 (22.6 $\downarrow$) | 40.9 (45.6 $\uparrow$) |
| L3 | VIMA-Flamingo | 0.0 (0.0) | 1.0 (5.4 $\uparrow$) | 33.1 (31.0 $\downarrow$) | 33.6 (42.1 $\uparrow$) |
| L3 | VIMA-GPT | 0.0 (0.0) | 5.5 (15.0 $\uparrow$) | 28.6 (35.7 $\uparrow$) | 39.2 (42.2 $\uparrow$) |
| L4 | 本文方法 | 0.0 | **17.0** | **46.0** | **49.6** |
| L4 | VIMA-Gato | 0.0 (0.0) | 2.7 (2.5 $\downarrow$) | 10.8 (5.8 $\downarrow$) | 12.2 (13.5 $\uparrow$) |
| L4 | VIMA-Flamingo | 0.0 (0.0) | 0.5 (0.0 $\downarrow$) | 11.2 (8.3 $\downarrow$) | 12.0 (11.1 $\downarrow$) |
| L4 | VIMA-GPT | 0.0 (0.0) | 1.1 (4.1 $\uparrow$) | 7.1 (9.0 $\uparrow$) | 14.3 (12.1 $\downarrow$) |
:::

:::figure
![Data scaling when baseline variants’ ViT is trained from scratch. In settings](./images/vima/fig-28.svg)

Figure A.21: Data scaling when baseline variants’ ViT is trained from scratch. In settings with reasonable amounts of in-domain data (i.e., the 1%, 10%, and 100% scenarios), our recommended recipe always outperforms other variants.

:::zh
图 A.21（汉化重构）：基线方法视觉 ViT 改用从头训练时的数据规模扩展对比曲线。在具备合理数量域内数据的 1%，10% 与 100% 设置下，VIMA 依然稳定领先三个像素端到端基线模型，验证了其以物体为中心的样本效率优势并非仅源于外部视觉预训练。
:::
:::

### 改变 T5 编码器规模（E.4 Vary T5 Encoder Sizes）

:::bi

We vary the size of the pre-trained T5 encoder (Raffel et al., 2020) to study the effect of prompt encoding. We experiment with three T5 model capacities: `t5-small` (30M), `t5-base` (111M), and `t5-large` (368M). For all T5 variants, we fine-tune the last two layers and freeze all other layers. We fix the parameter count of the decision-making part to be 200M. As shown in Table 13, we find no significant difference among the variants. Thus we set the standard `t5-base` as default for all our models.

:::zh

我们改变预训练 T5 编码器 (Raffel et al., 2020) 的规模，以研究提示词编码的影响。我们测试了三种 T5 模型容量：`t5-small`（30M），`t5-base`（111M）和 `t5-large`（368M）。对于所有 T5 变体，我们仅微调最后两层并冻结其余所有层。我们将决策部分的参数量固定为 200M。如表 13 所示，我们发现各变体之间没有显著差异。因此，我们将标准的 `t5-base` 设为所有模型的默认配置。
:::

:::bi

Table 13: Performances of our method with differently sized pre-trained T5 prompt encoder. We fix the parameter count of the decision-making part to be 200M.

|  | **t5-small (30M)** | **t5-base (111M)** | **t5-large (368M)** |
| --- | --- | --- | --- |
| L1 | 78.8 | 81.5 | 80.8 |
| L2 | 79.0 | 81.5 | 81.0 |
| L3 | 80.3 | 78.7 | 81.0 |
| L4 | 49.1 | 48.6 | 49.3 |

:::zh

表 13：采用不同规模预训练 T5 提示词编码器时本文方法的性能。我们将决策部分的参数量固定为 200M。

|  | **t5-small (30M)** | **t5-base (111M)** | **t5-large (368M)** |
| --- | --- | --- | --- |
| L1 | 78.8 | 81.5 | 80.8 |
| L2 | 79.0 | 81.5 | 81.0 |
| L3 | 80.3 | 78.7 | 81.0 |
| L4 | 49.1 | 48.6 | 49.3 |
:::

### 策略鲁棒性（E.5 Policy Robustness）

#### 增加干扰物数量（Increasing Amounts of Distractors）

:::bi

We study the policy robustness against increasing amounts of distractors in scenes. For all tasks being evaluated, we add one more distractor object. We run our largest VIMA model with 200M parameters. The result is presented in Table 14.

:::zh

我们研究了策略对场景中干扰物数量增加的鲁棒性。对于所有参与评测的任务，我们额外增加一个干扰物。我们运行参数量为 200M 的最大规模 VIMA 模型。结果见表 14。
:::

:::bi

It turns out that the performance of VIMA degrades minimally with more distractors than the training distribution. This indicates that our agent has learned a reasonably robust policy against objects that are irrelevant to the task.

:::zh

结果表明，当干扰物数量超出训练分布时，VIMA 的性能下降极小。这表明我们的智能体已经学到了针对任务无关物体的相当鲁棒的策略。
:::

:::bi

Table 14: Evaluation results on tasks with increased amounts of distractors. We fix the parameter count of the decision-making part to be 200M.

|  | **L1** | **L2** | **L3** | **L4** |
| --- | --- | --- | --- | --- |
| Original | 81.5 | 81.5 | 78.7 | 48.6 |
| More Distractors | 78.5 | 78.6 | 72.9 | 47.8 |
| Relevant Performance Decrease (%) | 3.6 | 3.5 | 7.3 | 1.6 |

:::zh

表 14：在干扰物数量增加的任务上的评测结果。我们将决策部分的参数量固定为 200M。

|  | **L1** | **L2** | **L3** | **L4** |
| --- | --- | --- | --- | --- |
| 原始设置 | 81.5 | 81.5 | 78.7 | 48.6 |
| 更多干扰物 | 78.5 | 78.6 | 72.9 | 47.8 |
| 相对性能下降（%） | 3.6 | 3.5 | 7.3 | 1.6 |
:::

#### 不完美提示词（Imperfect Prompts）

:::bi

We then study the policy robustness against imperfect prompts, including incomplete prompts (randomly masking out words with `<UNK>` token) and corrupted prompts (randomly swapping words, which could have changed the task meaning altogether). We run our largest VIMA model with 200M parameters, results are shown in Table 15.

:::zh

接下来，我们研究了策略对不完美提示词的鲁棒性，其中包括残缺提示词（用 `<UNK>` token 随机遮盖部分单词）和损坏提示词（随机交换单词位置，这可能会完全改变任务含义）。我们运行参数量为 200M 的最大规模 VIMA 模型，结果如表 15 所示。
:::

:::bi

Our well-trained model exhibits minimal performance decrease when evaluated on masked prompts and minor decrease on corrupted prompts. We attribute this robustness to the high-quality pre-trained T5 language backbone.

:::zh

我们训练良好的模型在被遮盖的提示词上进行评测时仅出现极小的性能下降，在损坏提示词上也仅出现轻微下降。我们将这种鲁棒性归因于高质量的预训练 T5 语言骨干网络。
:::

:::bi

Table 15: Evaluation results with incomplete and corrupted prompts. We fix the parameter count of the decision-making part to be 200M.

|  | **L1** | **L2** | **L3** | **L4** |
| --- | --- | --- | --- | --- |
| Original | 81.5 | 81.5 | 78.7 | 48.6 |
| Incomplete Prompts | 80.8 | 81.1 | 77.0 | 48.0 |
| Corrupted Prompts | 78.2 | 78.1 | 73.8 | 45.3 |
| Relevant Performance Decrease w/ Incomplete Prompts (%) | 0.8 | 0.4 | 2.1 | 1.2 |
| Relevant Performance Decrease w/ Corrupted Prompts (%) | 4.2 | 4.3 | 6.6 | 7.2 |

:::zh

表 15：在残缺和损坏提示词下的评测结果。我们将决策部分的参数量固定为 200M。

|  | **L1** | **L2** | **L3** | **L4** |
| --- | --- | --- | --- | --- |
| 原始设置 | 81.5 | 81.5 | 78.7 | 48.6 |
| 残缺提示词 | 80.8 | 81.1 | 77.0 | 48.0 |
| 损坏提示词 | 78.2 | 78.1 | 73.8 | 45.3 |
| 残缺提示词下的相对性能下降（%） | 0.8 | 0.4 | 2.1 | 1.2 |
| 损坏提示词下的相对性能下降（%） | 4.2 | 4.3 | 6.6 | 7.2 |
:::

## 附录 F：扩展相关工作（Appendix F: Extended Related Work）

:::bi

In this section, we provide an extended review of related work as complementary to Section 6.

:::zh

在本节中，我们提供对相关工作的扩展综述，作为第 6 节的补充。
:::

#### 基于序列建模的多任务学习（Multi-Task Learning by Sequence Modeling）

:::bi

In computer vision, Mask R-CNN (He et al., 2017), UberNet (Kokkinos, 2016), and 12-in-1 (Lu et al., 2020) leverage a single backbone model with multiple independent heads for different tasks. UVim (Kolesnikov et al., 2022) is another unified approach for vision that uses a language model to generate the guiding code for a second model to predict raw vision outputs.
In multimodal learning, numerous works (Lu et al., 2022; Wang et al., 2022a; Zellers et al., 2021; Zellers et al., 2022; Buch et al., 2022; Fu et al., 2021; Yang et al., 2022) investigate the unification of image, video, audio, and/or language modalities to deliver multi-purpose foundation models, although most of which are not equipped with decision-making capabilities.
BEiT-3 (Wang et al., 2022c) performs masked data modeling on images, texts and image-text pairs to pre-train a backbone for various downstream tasks. MetaMorph (Gupta et al., 2022a) learns a universal controller over a modular robot design space.

:::zh

在计算机视觉领域，Mask R-CNN (He et al., 2017)，UberNet (Kokkinos, 2016) 和 12-in-1 (Lu et al., 2020) 利用单个骨干模型配合多个独立输出头来处理不同任务。UVim (Kolesnikov et al., 2022) 是另一种视觉统一方法，它使用语言模型生成引导代码，供第二个模型预测原始视觉输出。
在多模态学习领域，大量研究 (Lu et al., 2022; Wang et al., 2022a; Zellers et al., 2021; Zellers et al., 2022; Buch et al., 2022; Fu et al., 2021; Yang et al., 2022) 探索了图像，视频，音频和/或语言模态的统一，以构建多用途基础模型，不过其中大多数并不具备决策能力。
BEiT-3 (Wang et al., 2022c) 在图像，文本和图文对上执行掩码数据建模，从而为各种下游任务预训练骨干网络。MetaMorph (Gupta et al., 2022a) 则在模块化机器人设计空间上学习通用控制器。
:::

#### 面向具身智能体的基础模型（Foundation Models for Embodied Agents）

:::bi

Embodied agent research (Duan et al., 2022; Batra et al., 2020; Ravichandar et al., 2020; Collins et al., 2021) is adopting the large-scale pre-training paradigm (Yang et al., 2023), powered by a collection of learning environments (Abramson et al., 2020; Shridhar et al., 2020; Savva et al., 2019; Puig et al., 2018; Team et al., 2021; Toyama et al., 2021; Shi et al., 2017).
From the aspect of **pre-training for better representations**, Reid et al. (2022) fine-tunes from LLM checkpoints to accelerate policy learning. LaTTe (Bucker et al., 2022) and Embodied-CLIP (Khandelwal et al., 2021) leverage the frozen visual and textual representations of CLIP (Radford et al., 2021) for robotic manipulation.
MaskDP (Liu et al., 2022a) pre-trains bidirectional transformers for various downstream embodied tasks.
From the perspective of leveraging **transformer as agent architecture**, methods such as Dasari & Gupta (2020) and MOSAIC (Zhao et al., 2022) achieve superior performance in one-shot video imitation tasks. They both use the self-attention mechanism with auxiliary losses such as inverse dynamics loss (Dasari & Gupta, 2020) and contrastive loss (Zhao et al., 2022) to learn robot controllers.
*Instruct*RL (Liu et al., 2022b) leverages jointly pre-trained vision-language models as robot agents to perform manipulation tasks.
From the perspective of **large language models for robot learning**, Socratic Models (Zeng et al., 2022) composes multiple vision and language foundation models for multimodal reasoning in videos.
ROSIE (Yu et al., 2023) leverages text-to-image diffusion models to augment existing robotic dataset (Brohan et al., 2022) via inpainting.
MOO (Minderer et al., 2022) adopts a similar object-centric representation as ours for open-world object manipulation.
Furthermore, Voyager (Wang et al., 2023) develops a LLM-powered agent operating in an open-ended virtual world (Fan et al., 2022).

:::zh

具身智能体研究 (Duan et al., 2022; Batra et al., 2020; Ravichandar et al., 2020; Collins et al., 2021) 正逐步采用大规模预训练范式 (Yang et al., 2023)，并由一系列学习环境提供支持 (Abramson et al., 2020; Shridhar et al., 2020; Savva et al., 2019; Puig et al., 2018; Team et al., 2021; Toyama et al., 2021; Shi et al., 2017)。
在**通过预训练获取更优表征**方面，Reid et al. (2022) 从 LLM 检查点出发进行微调以加速策略学习。LaTTe (Bucker et al., 2022) 和 Embodied-CLIP (Khandelwal et al., 2021) 则利用 CLIP (Radford et al., 2021) 冻结的视觉与文本表征来进行机器人操作。
MaskDP (Liu et al., 2022a) 面向多种下游具身任务预训练双向 Transformer。
在**将 Transformer 用作智能体架构**方面，Dasari & Gupta (2020) 和 MOSAIC (Zhao et al., 2022) 等方法在单样本视频模仿任务中取得了优异性能。两者均采用自注意力机制，并结合逆动力学损失 (Dasari & Gupta, 2020) 与对比损失 (Zhao et al., 2022) 等辅助损失函数来学习机器人控制器。
*Instruct*RL (Liu et al., 2022b) 利用联合预训练的视觉语言模型作为机器人智能体来执行操作任务。
在**面向机器人学习的大语言模型**方面，Socratic Models (Zeng et al., 2022) 组合多个视觉与语言基础模型，用于视频中的多模态推理。
ROSIE (Yu et al., 2023) 利用文生图扩散模型，通过图像修复（inpainting）来增强现有的机器人数据集 (Brohan et al., 2022)。
MOO (Minderer et al., 2022) 采用了与本文类似的以物体为中心的表征，用于开放世界中的物体操作。
此外，Voyager (Wang et al., 2023) 开发了一个由 LLM 驱动的智能体，在开放式虚拟世界中运行 (Fan et al., 2022)。
:::

#### 机器人操作与基准测试（Robot Manipulation and Benchmarks）

:::bi

There are many prior works that are not mentioned in the main paper that study different robotic manipulation tasks, such as instruction following (Shridhar et al., 2021; Lynch & Sermanet, 2021), constraint satisfaction (Bharadhwaj et al., 2021; Srinivasan et al., 2020; Thananjeyan et al., 2021), one-shot imitation (Paine et al., 2018; Huang et al., 2019; Dasari & Gupta, 2020; Aceituno et al., 2021; Zhao et al., 2022), rearrangement (Weihs et al., 2021; Szot et al., 2021; Liu et al., 2021; Ehsani et al., 2021; Gan et al., 2021; Stengel-Eskin et al., 2022),
and reasoning (Gupta et al., 2019; Ahmed et al., 2021; Toyer et al., 2020; Lim et al., 2021).
Multiple simulation benchmarks are introduced to study the above tasks: 1) **Indoor simulation environments**: Habitat (Savva et al., 2019; Szot et al., 2021) is equipped with a high-performance 3D simulator for fast rendering and proposes a suite of common tasks for assistive robots.
2) **Tabletop environments**: RLBench (James et al., 2019) and SURREAL (Fan et al., 2018; Fan et al., 2019) are other widely used simulator benchmarks studying robotics manipulation with tabletop settings.
STRETCH-P&P (Zhang & Weihs, 2023) studies generalization across goals for reset-free reinforcement learning.
All these aforementioned simulators and benchmarks do not natively support task specification and prompting with multiple modalities.

:::zh

正文未提及的许多先前研究探讨了不同类型的机器人操作任务，例如指令遵循 (Shridhar et al., 2021; Lynch & Sermanet, 2021)，约束满足 (Bharadhwaj et al., 2021; Srinivasan et al., 2020; Thananjeyan et al., 2021)，单样本模仿 (Paine et al., 2018; Huang et al., 2019; Dasari & Gupta, 2020; Aceituno et al., 2021; Zhao et al., 2022)，重排 (Weihs et al., 2021; Szot et al., 2021; Liu et al., 2021; Ehsani et al., 2021; Gan et al., 2021; Stengel-Eskin et al., 2022) 以及推理 (Gupta et al., 2019; Ahmed et al., 2021; Toyer et al., 2020; Lim et al., 2021)。
为研究上述任务，学界提出了多个仿真基准测试：1) **室内仿真环境**：Habitat (Savva et al., 2019; Szot et al., 2021) 配备了用于快速渲染的高性能 3D 仿真器，并针对辅助机器人提出了一套常见任务。
2) **桌面环境**：RLBench (James et al., 2019) 与 SURREAL (Fan et al., 2018; Fan et al., 2019) 是另外两个广泛使用的仿真器基准测试，用于研究桌面设置下的机器人操作。
STRETCH-P&P (Zhang & Weihs, 2023) 研究了免重置（reset-free）强化学习的跨目标泛化。
上述所有仿真器与基准测试均未原生支持通过多模态进行任务指定与提示词输入。
:::
