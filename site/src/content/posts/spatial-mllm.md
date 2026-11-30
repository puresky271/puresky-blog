---
title: 'Spatial-MLLM：仅用纯视觉双编码器与空间采样释放三维空间智能'
description: '清华团队提出 Spatial-MLLM，在不依赖显式点云或深度图的前提下，将 Qwen2.5-VL 的 2D 语义编码器与 VGGT 前馈三维几何编码器双路融合，辅以最大体素覆盖空间感知帧采样及冷启动和 GRPO 训练，大幅提升纯视觉三维空间理解与推理能力。'
pubDate: 2026-11-29
author: 'Diankun Wu，Fangfu Liu，Yi-Hsin Hung，Yueqi Duan'
category: papers
subcategory: paper-llm
tags: ['空间智能', '推理模型', '强化学习', '评测', '清华团队·Diankun Wu 等']
---

:::source
- **论文**：Spatial-MLLM: Boosting MLLM Capabilities in Visual-based Spatial Intelligence
- **作者**：Diankun Wu*，Fangfu Liu*，Yi-Hsin Hung，Yueqi Duan†
- **机构**：清华大学（Tsinghua University）
- **发表**：arXiv:2505.23747v2（NeurIPS 2025 Spotlight，当前依据 v2 HTML 与 PDF 版本整理）
- **原文**：[arxiv.org/abs/2505.23747](https://arxiv.org/abs/2505.23747)
- **主页**：[diankun-wu.github.io/Spatial-MLLM](https://diankun-wu.github.io/Spatial-MLLM/)
- **代码**：[THU-SI/Spatial-MLLM](https://github.com/THU-SI/Spatial-MLLM)
:::

> [!NOTE]
> 这篇文章完整译自论文英文原文（v2 HTML 结合 PDF 核校图表与伪代码编号），包含摘要，第 1 至 5 节以及正文显式引用的附录 B 与附录 C（涵盖全部 10 幅插图，7 张表格和 2 段算法）。致谢，参考文献以及未被正文引用的附录 A 从略。正文与表格中的数字引用标记 `[18]` 原样保留，方便对照原文参考文献表检索。其中图 3 与图 6 两幅统计及提示词示意图已按原图数值与排版 1:1 汉化重构为自适应主题 SVG，其余架构，曲线，点云与定性示例图保留高清原图。

## 摘要（Abstract）

:::bi

Recent advancements in Multimodal Large Language Models (MLLMs) have significantly enhanced performance on 2D visual tasks. However, improving their spatial intelligence remains a challenge. Existing 3D MLLMs always rely on additional 3D or 2.5D data to incorporate spatial awareness, restricting their utility in scenarios with only 2D inputs, such as images or videos. In this paper, we present *Spatial-MLLM*, a novel framework for visual-based spatial reasoning from purely 2D observations. Unlike conventional video MLLMs which rely on CLIP-based visual encoders optimized for semantic understanding, our key insight is to unleash the strong structure prior from the feed-forward visual geometry foundation model. Specifically, we propose a dual-encoder architecture: a pretrained 2D visual encoder to extract semantic features, and a 3D spatial encoder—initialized from the backbone of the visual geometry model—to extract 3D structure features. A connector then integrates both features into unified visual tokens for enhanced spatial understanding. Furthermore, we propose a space-aware frame sampling strategy at inference time, which selects the spatially informative frames of a video sequence, ensuring that even under limited token length, the model focuses on frames critical for spatial reasoning. Beyond architecture improvements, we construct a training dataset from multiple sources and train the model on it using supervised fine-tuning and GRPO. Extensive experiments on various real-world datasets demonstrate that Spatial-MLLM achieves state-of-the-art performance in a wide range of visual-based spatial understanding and reasoning tasks. Project page: https://diankun-wu.github.io/Spatial-MLLM/.

:::zh

多模态大语言模型（MLLM）的最新进展显著提升了其在 2D 视觉任务上的性能。然而，提升其空间智能仍然是一项挑战。现有的 3D MLLM 总是依赖额外的 3D 或 2.5D 数据来引入空间感知能力，这限制了它们在仅包含图像或视频等 2D 输入场景中的实用性。在本文中，我们提出了 *Spatial-MLLM*，这是一种从纯 2D 观测出发进行基于视觉的空间推理的新框架。不同于传统视频 MLLM 依赖面向语义理解优化的 CLIP 类视觉编码器，我们的核心洞察是释放前馈视觉几何基础模型中强大的结构先验。具体而言，我们提出了一种双编码器架构：一个预训练 2D 视觉编码器用于提取语义特征，另一个从视觉几何模型骨干网络初始化而来的 3D 空间编码器用于提取 3D 结构特征。随后，连接器将两者的特征整合为统一的视觉 token，以增强空间理解能力。此外，我们在推理阶段提出了一种空间感知帧采样策略，用于选取视频序列中空间信息丰富的帧，确保即使在 token 长度受限的情况下，模型也能聚焦于对空间推理至关重要的帧。除架构改进外，我们还从多源数据构建了一个训练数据集，并在其上采用监督微调和组相对策略优化（GRPO）对模型进行训练。在多个真实世界数据集上的大量实验表明，Spatial-MLLM 在广泛的基于视觉的空间理解与推理任务中均取得了最先进的性能。项目主页：https://diankun-wu.github.io/Spatial-MLLM/。
:::

:::annotation
这篇论文最核心的出发点，是没有走“必须先给模型喂点云或深度图”的老路，而是直接借助前馈三维重建基础模型（VGGT）从纯 2D 视频里抽出隐式结构先验，再和 Qwen2.5-VL 的 2D 语义视觉编码器做双路融合，正面攻克真实应用里只有普通视频流可用时的三维空间智能短板。
:::

:::figure
![We propose Spatial-MLLM , a method that significantly enhances the visual-based](./images/spatial-mllm/fig-01.png)

Figure 1: We propose *Spatial-MLLM*, a method that significantly enhances the visual-based spatial intelligence of existing video MLLMs. As shown, Spatial-MLLM is capable of understanding and reasoning about the underlying scene from video input, achieving state-of-the-art performance across a wide range of tasks.

:::zh
图 1：Spatial-MLLM 能力总览与 VSI-Bench 成绩对比。左上展示路径规划（Route Plan）任务上的 `<Thinking>` 空间推理链，左下汇总模型支持的七类空间题型与回答示例，右下柱状图显示其在 VSI-Bench 构型，测量，时空和综合四项指标上整体领先对比的开源与闭源视频 MLLM。
:::
:::

## 引言（1 Introduction）

:::bi

Multimodal Large Language Models (MLLMs) [1, 2, 3] have achieved significant progress in processing multimodal inputs to generate contextually aware and semantically coherent responses. While proprietary models such as Gemini [4] and GPT-4o [5] exhibit state-of-the-art performance, the open-source community continues to advance the field by improving these models’ ability to interpret diverse content modalities, including images [6, 7, 8], videos [9, 10, 11, 12, 13, 14], and audio [15, 16, 17]. Although these models excel at a wide range of 2D tasks, their capacity to perceive, understand, and reason about 3D scenes, *i.e.,* *3D spatial intelligence*, remains limited [18, 19].

:::zh

多模态大语言模型 [1, 2, 3] 在处理多模态输入并生成具有上下文感知且语义连贯的响应方面取得了显著进展。尽管 Gemini [4] 和 GPT-4o [5] 等专有模型展现出最先进的性能，开源社区也在不断推进该领域的发展，持续提升这些模型对图像 [6, 7, 8]，视频 [9, 10, 11, 12, 13, 14] 以及音频 [15, 16, 17] 等多种内容模态的解析能力。尽管这些模型在各类 2D 任务上表现出色，但它们感知，理解并推理 3D 场景的能力，即*三维空间智能*，仍然有限 [18, 19]。
:::

:::bi

The requirement of spatial understanding and reasoning typically arises in two scenarios. In the first scenario, the model has access to additional 3D or 2.5D data (*e.g.,* point clouds, camera parameters, or depth maps) alongside 2D visual inputs (*e.g.,* images or videos). These supplementary modalities enhance the model’s spatial awareness, enabling more accurate spatial reasoning.
However, this setup limits the model’s applicability in many real-world scenarios where only monocular video of the scene is available, which is the second scenario. The model’s ability to perform spatial understanding and reasoning under such conditions is referred to as *visual-based 3D spatial intelligence* [18, 20].
A major challenge in this setting is that each frame provides only a partial observation of the scene, and no global representation (*e.g.,* the point clouds [21, 22, 23] or posed depth maps [24, 25]) is available as input. This requires the model to infer the global spatial layout from incomplete cues and internally integrate these partial observations into a coherent and implicit global representation, which demands strong spatial awareness.
However, most existing video MLLMs pretrain their visual encoders on image-text pairs—primarily image-caption data [13, 14, 26]—following the CLIP [27] paradigm. This makes the visual encoder excel at capturing high-level semantic content but lack structure and spatial information when only 2D video inputs are available [28, 29, 30]. Consequently, current video MLLMs generally perform worse on spatial reasoning tasks than on other tasks, such as temporal understanding. Moreover, their performance still significantly lags behind human capabilities [18].

:::zh

空间理解与推理的需求通常出现在两类场景中。在第一类场景中，模型除了图像或视频等 2D 视觉输入之外，还可以获取额外的 3D 或 2.5D 数据（例如点云，相机参数或深度图）。这些补充模态增强了模型的空间感知能力，使其能够进行更准确的空间推理。
然而，这种设定限制了模型在许多真实世界场景中的适用性，在这些场景中往往只有该场景的单目视频可用，这便是第二类场景。模型在此类条件下执行空间理解与推理的能力被称为*基于视觉的三维空间智能* [18, 20]。
这一设定下的一个主要挑战在于，每一帧仅提供场景的局部观测，且没有全局表征（例如点云 [21, 22, 23] 或带位姿的深度图 [24, 25]）作为输入。这就要求模型从不完整的线索中推断全局空间布局，并在内部将这些局部观测整合成连贯的隐式全局表征，这对模型的空间感知能力提出了很高的要求。
然而，大多数现有的视频 MLLM 遵循 CLIP [27] 范式，在图像文本对（主要是图像描述数据 [13, 14, 26]）上预训练其视觉编码器。这使得视觉编码器擅长捕捉高层语义内容，但在仅提供 2D 视频输入时缺乏结构与空间信息 [28, 29, 30]。因此，当前视频 MLLM 在空间推理任务上的表现普遍不如在时序理解等其他任务上的表现。此外，它们的性能仍显著落后于人类能力 [18]。
:::

:::annotation
传统基于 CLIP 图文对齐预训练的视频编码器天然存在强烈的语义偏置：它们对物体是什么很敏感，但对多视角几何约束，遮挡恢复和相对尺度极度迟钝。这也是为什么很多 72B 规模的视频大模型能流畅复述画面剧情，却连客厅里谁在谁左边这种空间常识都答不过普通人。
:::

:::bi

In this paper, we introduce *Spatial-MLLM*, a method that significantly improves the visual-based 3D spatial intelligence of existing video MLLMs. To address the limitations of visual encoders in general-purpose video MLLMs, our key insight is to unleash the strong structure prior provided by the feed-forward visual geometry foundation model [31, 32, 33, 34]. These models, typically trained on pixel-point pairs, complement the general-purpose video MLLM visual encoders that are trained primarily on image-text data [14]. Based on this insight, we design a dual-encoder architecture consisting of a 2D encoder—initialized from the visual encoder of a general-purpose video MLLM—to extract 2D semantic information, and a spatial encoder—leveraging the VGGT feature extractor [32]—to recover implicit 3D structural information from 2D video inputs. We then use a connector to integrate features from both branches into unified visual tokens. The resulting representation enables the Large Language Model (LLM) backbone to perform effective spatial reasoning without requiring explicit 3D data as input.

:::zh

在本文中，我们提出了 *Spatial-MLLM*，这是一种能够显著提升现有视频 MLLM 基于视觉的三维空间智能的方法。为了解决通用视频 MLLM 中视觉编码器的局限性，我们的核心洞察是释放前馈视觉几何基础模型 [31, 32, 33, 34] 所提供的强大结构先验。这类模型通常在像素-点对上训练，能够与主要在图像文本数据上训练的通用视频 MLLM 视觉编码器 [14] 形成互补。基于这一洞察，我们设计了一种双编码器架构，包含从通用视频 MLLM 的视觉编码器初始化而来的 2D 编码器，用于提取 2D 语义信息，以及利用 VGGT 特征提取器 [32] 的空间编码器，用于从 2D 视频输入中恢复隐式 3D 结构信息。随后，我们使用连接器将两个分支的特征整合为统一的视觉 token。由此得到的表征使大语言模型（LLM）骨干网络无需显式 3D 数据输入即可进行有效的空间推理。
:::

:::bi

Furthermore, we fully exploit the additional information provided by the introduced feed-forward visual geometry model [32], and propose a space-aware frame sampling strategy at inference time, which selects the most spatially informative frames from the video sequence when the total number of input frames is limited (*e.g.,* due to the VRAM limitation). Specifically, we first feed a relatively large number of frames into the spatial encoder and decode the resulting 3D features into voxels. The frame selection task is then reformulated as a maximum coverage problem over these voxels, which we solve using a greedy algorithm.
To train Spatial-MLLM, we construct a visual-based 3D spatial question-answering dataset and perform supervised fine-tuning on it. We further apply a simple cold-start [35] to help the model adapt to the correct reasoning format, and then train it using Group Relative Policy Optimization (GRPO) [36, 35] to enhance its long-chain-of-thought (long-CoT) spatial reasoning capability [37].
We conduct extensive evaluations on the VSI-Bench [18], ScanQA [38], and SQA3D [39] benchmarks and demonstrate that the proposed Spatial-MLLM achieves state-of-the-art performance in a wide range of visual-based spatial understanding and reasoning tasks.

:::zh

此外，我们充分利用所引入的前馈视觉几何模型 [32] 提供的额外信息，在推理阶段提出了一种空间感知帧采样策略，当输入总帧数受限（例如受显存限制）时，从视频序列中选出空间信息最丰富的帧。具体来说，我们首先将相对较多的帧输入空间编码器，并将所得的 3D 特征解码为体素。随后，帧选择任务被重新表述为这些体素上的最大覆盖问题，并通过贪心算法求解。
为了训练 Spatial-MLLM，我们构建了一个基于视觉的 3D 空间问答数据集，并在其上执行监督微调。我们进一步应用了一种简单的冷启动 [35] 来帮助模型适应正确的推理格式，随后使用组相对策略优化（GRPO）[36, 35] 进行训练，以增强其长思维链（long-CoT）空间推理能力 [37]。
我们在 VSI-Bench [18]，ScanQA [38] 和 SQA3D [39] 基准测试上进行了全面评测，结果表明所提出的 Spatial-MLLM 在广泛的基于视觉的空间理解与推理任务中均取得了最先进的性能。
:::

:::bi

In summary, our main contributions are:

:::zh

总之，我们的主要贡献如下：
:::

:::bi

- We introduce Spatial-MLLM, a method that significantly enhances the visual-based 3D spatial intelligence of existing video MLLMs, demonstrating strong spatial understanding and reasoning capabilities without requiring any 3D or 2.5D input.
- We design a dual-encoder and connector that effectively integrates semantic information from a standard 2D visual encoder with structural information extracted by a spatial encoder, which is initialized from a feed-forward visual geometry foundation model.
- We fully exploit the additional information provided by the feed-forward visual geometry model and design a space-aware frame sampling strategy that selects spatially informative frames, thereby improving model performance under input length constraints.
- We train our model on the constructed dataset with a two-stage pipeline. Extensive experiments demonstrate that our method achieves state-of-the-art performance on a wide range of visual-based spatial understanding and reasoning tasks.

:::zh

- 我们提出了 Spatial-MLLM，该方法显著增强了现有视频 MLLM 基于视觉的三维空间智能，无需任何 3D 或 2.5D 输入即可展现出强大的空间理解与推理能力。
- 我们设计了一个双编码器与连接器，有效整合了标准 2D 视觉编码器提取的语义信息与空间编码器提取的结构信息，其中空间编码器由前馈视觉几何基础模型初始化而来。
- 我们充分利用前馈视觉几何模型提供的额外信息，设计了一种空间感知帧采样策略以筛选空间信息丰富的帧，从而在输入长度受限的情况下提升模型性能。
- 我们在构建的数据集上采用两阶段流程训练模型。大量实验表明，我们的方法在广泛的基于视觉的空间理解与推理任务中取得了最先进的性能。
:::

## 相关工作（2 Related Work）

### 用于视频理解的 MLLM（2.1 MLLMs for Video Understanding）

:::bi

Multimodal Large Language Models (MLLMs) have made significant progress in integrating vision and language. Early works such as BLIP-2 [2] and Flamingo [1] introduce token-level fusion (*e.g.,* Q-Former) and feature-level fusion (*e.g.,* cross-attention layers) to bridge modalities. Other approaches, including the LLaVA series [3, 40], MiniGPT-4 [41], and subsequent models [13, 42, 43], leverage MLPs to project visual features into the language space. Recent advancements in MLLMs have extended their capabilities from images to videos, typically by introducing video-language alignment through large-scale pretraining [9, 44]. Later models, such as Qwen2.5-VL [14], enhance temporal reasoning via dynamic resolution and absolute time encoding. Although existing video MLLMs excel at capturing high-level semantics and temporal patterns, they struggle to interpret the underlying 3D scene from video input, which inspires our work to enhance their spatial understanding capabilities.

:::zh

多模态大语言模型在融合视觉与语言方面取得了显著进展。早期工作如 BLIP-2 [2] 和 Flamingo [1] 引入了 token 级融合（例如 Q-Former）和特征级融合（例如交叉注意力层）来桥接不同模态。其他方法包括 LLaVA 系列 [3, 40]，MiniGPT-4 [41] 以及后续模型 [13, 42, 43]，它们利用 MLP 将视觉特征投影到语言空间。MLLM 的最新进展已将其能力从图像拓展至视频，通常通过大规模预训练引入视频与语言的对齐 [9, 44]。随后的模型，例如 Qwen2.5-VL [14]，通过动态分辨率和绝对时间编码增强了时序推理能力。尽管现有的视频 MLLM 擅长捕捉高层语义和时序模式，但它们难以从视频输入中解析底层的 3D 场景，这启发了我们去增强它们的空间理解能力。
:::

### 用于场景理解的 3D MLLM（2.2 3D MLLMs for Scene Understanding）

:::bi

Recent advances in MLLMs have sparked interest in extending their capabilities from 2D to 3D scene understanding [23, 24, 25, 45, 46, 47, 22, 48, 49, 50, 51, 52]. LL3DA [23] extracts scene-level features from point clouds using a Q-Former, while Grounded 3D-LLM [45] integrates 3D detectors to generate object proposals. Methods like Chat3D [46], LEO [47], and Chat-Scene [22] first segment 3D objects and encode object-centric features for fusion. Alternatively, 3D-LLM [48] and Scene-LLM [49] aggregate CLIP features from pre-segmented multi-view object patches into 3D point representations, leveraging multi-view images and camera parameters. LLaVA-3D [24] projects 2D multi-view patch features into voxel space for 3D-aware aggregation, and GPT4Scene [50] enhances 3D reasoning by first reconstructing scenes and then using BEV images as input. While these methods advance 3D scene understanding, most of them require additional 3D or 2.5D inputs, which is difficult to acquire in real-world scenarios. In contrast, our approach only requires 2D videos as input.

:::zh

MLLM 的最新进展激发了人们将其能力从 2D 拓展到 3D 场景理解的兴趣 [23, 24, 25, 45, 46, 47, 22, 48, 49, 50, 51, 52]。LL3DA [23] 使用 Q-Former 从点云中提取场景级特征，而 Grounded 3D-LLM [45] 则集成了 3D 检测器以生成目标候选。Chat3D [46]，LEO [47] 和 Chat-Scene [22] 等方法首先分割 3D 物体，并编码以物体为中心的特征以进行融合。另一类方法如 3D-LLM [48] 和 Scene-LLM [49]，则利用多视角图像和相机参数，将预分割的多视角物体图像块的 CLIP 特征聚合到 3D 点表征中。LLaVA-3D [24] 将 2D 多视角图像块特征投影到体素空间中进行 3D 感知聚合，而 GPT4Scene [50] 则通过先重建场景再将鸟瞰图（BEV）图像作为输入来增强 3D 推理。尽管这些方法推进了 3D 场景理解，但其中大多数都需要额外的 3D 或 2.5D 输入，这在真实世界场景中难以获取。相比之下，我们的方法仅需要 2D 视频作为输入。
:::

### 基于视觉的三维空间智能（2.3 Visual-based 3D Spatial Intelligence）

:::bi

Visual-based 3D spatial intelligence aims to enable video MLLMs to perceive, infer, and reason about 3D structures and spatial relationships purely from 2D visual inputs. Despite recent advances, most existing video MLLMs are still primarily designed for 2D understanding tasks, and their extension to visual-based 3D reasoning, *e.g.,* 3D question answering [6, 53] and robotic manipulation [54], remains relatively underexplored. To address this limitation, a new wave of specialized benchmarks has emerged to systematically evaluate the spatial reasoning capabilities of these models [18, 20, 55, 56, 57, 58]. Among them, VSI-Bench [18] serves as a pioneering benchmark that comprehensively assesses visual–spatial intelligence across multiple dimensions. STI-Bench [20] introduces physics-aware questions, such as velocity estimation, to quantify a model’s spatial and kinematic reasoning abilities. Ego-ST Bench [55] evaluates the model’s spatial intelligence from an
egocentric perspective, while VLM4D [56] emphasizes motion dynamics, such as trajectory prediction, to probe 4D spatiotemporal interactions. Collectively, these benchmarks signify a shift toward a more holistic evaluation of visual-based spatial intelligence in video MLLMs.

:::zh

基于视觉的三维空间智能旨在使视频 MLLM 能够仅从 2D 视觉输入中感知，推断并推理 3D 结构与空间关系。尽管近期取得了进展，大多数现有视频 MLLM 仍主要针对 2D 理解任务而设计，它们向基于视觉的 3D 推理（例如 3D 问答 [6, 53] 和机器人操作 [54]）的拓展仍相对探索不足。为了弥补这一局限，一批专门的基准测试应运而生，以系统评测这些模型的空间推理能力 [18, 20, 55, 56, 57, 58]。其中，VSI-Bench [18] 作为开创性基准测试，从多个维度全面评估了视觉空间智能。STI-Bench [20] 引入了速度估计等物理感知问题，以量化模型的空间与运动学推理能力。Ego-ST Bench [55] 从第一人称视角评测模型的空间智能，而 VLM4D [56] 则强调轨迹预测等运动动态，以探测 4D 时空交互。总体而言，这些基准测试标志着业界正转向对视频 MLLM 基于视觉的空间智能进行更全面的评测。
:::

## 方法（3 Method）

:::bi

In this section, we introduce Spatial-MLLM. Given a video of $N$ frames depicting a scene, denoted as $\mathcal{V}=\left\{\mathbf{f}_{i}\right\}_{i=1}^{N}$, where $\mathbf{f}_{i}\in\mathbb{R}^{H\times W\times 3}$, Spatial-MLLM is designed to understand spatial relationships, perform spatial reasoning, and generate appropriate responses.
We begin by describing the model architecture in Section 3.1, which comprises a 2D visual encoder, a 3D spatial encoder, a connector, and a large language model backbone. Then we present the space-aware frame sampling strategy in Section 3.2, which selects $N_{k}$ spatially informative frames $\left\{\mathbf{f}_{i}^{k}\right\}_{i=1}^{N_{k}}$, where $N_{k}\ll N$. Finally, we introduce the training dataset construction process and two-stage training pipeline in Section 3.3.

:::zh

在本节中，我们介绍 Spatial-MLLM。给定一段描绘场景的 $N$ 帧视频，记为 $\mathcal{V}=\left\{\mathbf{f}_{i}\right\}_{i=1}^{N}$，其中 $\mathbf{f}_{i}\in\mathbb{R}^{H\times W\times 3}$，Spatial-MLLM 旨在理解空间关系，执行空间推理并生成恰当的回复。
我们首先在第 3.1 节介绍模型架构，它由一个 2D 视觉编码器，一个 3D 空间编码器，一个连接器以及一个大语言模型（LLM）主干组成。随后，我们在第 3.2 节提出空间感知帧采样策略，用于选出 $N_{k}$ 个空间信息丰富的帧 $\left\{\mathbf{f}_{i}^{k}\right\}_{i=1}^{N_{k}}$，其中 $N_{k}\ll N$。最后，我们在第 3.3 节介绍训练数据集的构建流程与两阶段训练流程。
:::

:::figure
![Overview of Spatial-MLLM. Our model is composed of a 2D visual encoder , a 3D](./images/spatial-mllm/fig-02.png)

Figure 2: **Overview of Spatial-MLLM. Our model is composed of a 2D visual encoder $\mathcal{E}_{\text{2D}}$, a 3D spatial encoder $\mathcal{E}_{\text{Spatial}}$, which is initialized from a feed-forward visual geometry foundation model, a connector, and a large language model backbone. At inference time, we incorporate a space-aware frame sampling strategy to select spatially informative frames when the number of input frames is limited due to GPU memory constraints.**

:::zh
图 2：Spatial-MLLM 总体架构。模型采用双编码器设计，同时接收 Qwen2.5-VL 的 2D 语义编码器与基于 VGGT 骨干网络（交替堆叠 $L$ 层帧内注意力与全局注意力）的 3D 空间编码器特征，经连接器融合后送入大语言模型解码。推理阶段当输入帧数受限时，先由空间编码器处理 $N_m$ 个候选帧，再通过空间感知帧采样选出覆盖最广的 $N_k$ 帧供双编码器复用。
:::
:::

### Spatial-MLLM 架构（3.1 Spatial-MLLM Architecture）

:::bi

In this section, we present the architecture of Spatial-MLLM, which is shown in Figure 2. We adopt Qwen2.5-VL-3B [14] as our base model and explore strategies to enhance its spatial understanding and reasoning capability. Before diving into the details, we first briefly introduce the key insights that motivate our design.

:::zh

在本节中，我们介绍 Spatial-MLLM 的架构，如图 2 所示。我们采用 Qwen2.5-VL-3B [14] 作为基座模型，并探索增强其空间理解与推理能力的策略。在深入细节之前，我们先简要介绍启发本设计的核心洞见。
:::

:::bi

**What hinders visual-based spatial intelligence in existing video MLLMs?** Existing video MLLMs [14, 13, 12] typically employ a pre-trained 2D visual encoder $\mathcal{E}_{2D}$ to extract 2D patch features $\mathbf{e}_{2D}$. These features are then projected into visual tokens through a lightweight connection module. A large language model backbone $f_{\theta}$ subsequently generates the final response by conditioning on both visual and textual tokens. A critical bottleneck in this process lies in the nature of the visual features extracted. The required type of information varies by task: high-level semantic representations are essential for 2D recognition and understanding, whereas fine-grained structural cues are crucial for spatial reasoning.
However, the visual encoders used in current video MLLMs are primarily pre-trained on image-text datasets (mainly image-caption pairs) [14, 26] following the CLIP [27] paradigm. As a result, these models predominantly capture semantic content and often lack spatial awareness when no additional 3D or 2.5D data are available [28, 29, 30].
To address this, our key insight is to unleash feed-forward visual geometry foundation models [32], which are trained on pixel-point pairs and can recover rich 3D structural information from 2D inputs, which complements the semantic features extracted by the 2D visual encoder.
We design a dual-encoder architecture that exploits the strengths of both models and a connector to fuse semantic and structural information into unified visual tokens. Below, we introduce the core components of our design.

:::zh

**是什么阻碍了现有视频多模态大语言模型（MLLM）中基于视觉的空间智能？** 现有视频 MLLM [14, 13, 12] 通常采用预训练的 2D 视觉编码器 $\mathcal{E}_{2D}$ 来提取 2D 图像块特征 $\mathbf{e}_{2D}$。随后通过一个轻量级连接模块将这些特征投影为视觉 token。大语言模型主干 $f_{\theta}$ 随后基于视觉 token 和文本 token 生成最终回复。这一过程的一个关键瓶颈在于所提取视觉特征的性质。不同任务所需的信息类型各不相同：高层语义表征对 2D 识别与理解至关重要，而细粒度结构线索对空间推理不可或缺。
然而，当前视频 MLLM 所使用的视觉编码器主要遵循 CLIP [27] 范式，在图像-文本数据集（主要是图像-描述对）上进行预训练 [14, 26]。因此，这些模型主要捕获语义内容，在缺乏额外 3D 或 2.5D 数据的情况下往往欠缺空间感知能力 [28, 29, 30]。
为解决这一问题，我们的核心洞见是充分释放前馈视觉几何基础模型 [32] 的潜力。这类模型在像素-点对上训练而成，能够从 2D 输入中恢复丰富的 3D 结构信息，从而与 2D 视觉编码器提取的语义特征形成互补。
我们设计了一种双编码器架构来发挥两类模型的优势，并通过一个连接器将语义信息与结构信息融合为统一的视觉 token。下面我们介绍该设计的核心组件。
:::

:::bi

**Dual-Encoder.**
The proposed dual-encoder consists of a 2D encoder $\mathcal{E}_{\text{2D}}$ and a 3D spatial encoder $\mathcal{E}_{\text{Spatial}}$. For the 2D encoder branch, we adopt the same design as the visual encoder of Qwen2.5-VL [14] to encode input frames into semantically rich features:

:::zh

**双编码器。**
所提出的双编码器由一个 2D 编码器 $\mathcal{E}_{\text{2D}}$ 和一个 3D 空间编码器 $\mathcal{E}_{\text{Spatial}}$ 组成。对于 2D 编码器分支，我们采用与 Qwen2.5-VL [14] 视觉编码器相同的设计，将输入帧编码为语义丰富的特征：
:::

:::bi

$$
\mathbf{e}_{\text{2D}}=\mathcal{E}_{\text{2D}}\left(\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}\right),\quad\mathbf{e}_{\text{2D}}\in\mathbb{R}^{{N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor\times d_{\text{2D}}},
$$

:::zh

$$
\mathbf{e}_{\text{2D}}=\mathcal{E}_{\text{2D}}\left(\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}\right),\quad\mathbf{e}_{\text{2D}}\in\mathbb{R}^{{N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor\times d_{\text{2D}}},
$$
:::

:::bi

where $p_{\text{2D}}$ and $d_{\text{2D}}$ denote the patch size and feature dimension of the 2D visual encoder, respectively. The two consecutive frames are grouped for video input, thus ${N_{k}}^{\prime}=\lceil{N_{k}}/2\rceil$.

:::zh

其中 $p_{\text{2D}}$ 和 $d_{\text{2D}}$ 分别表示 2D 视觉编码器的图像块大小和特征维度。对于视频输入，每连续两帧被分为一组，因此 ${N_{k}}^{\prime}=\lceil{N_{k}}/2\rceil$。
:::

:::bi

For the spatial encoder branch, we utilize the feature backbone of VGGT [32]. Specifically, given $N_{k}$ frames of the scene video, we first patchify the input and then extract 3D features with alternating frame-wise self-attention and global self-attention [59]. This process allows $\mathcal{E}_{\text{spatial}}$ to aggregate spatial information across different frames to get the final 3D features:

:::zh

对于空间编码器分支，我们采用 VGGT [32] 的特征主干。具体而言，给定场景视频的 $N_{k}$ 帧图像，我们首先将输入切分为图像块，随后通过交替进行的逐帧自注意力与全局自注意力 [59] 提取 3D 特征。这一过程使 $\mathcal{E}_{\text{spatial}}$ 能够跨不同帧聚合空间信息，从而得到最终的 3D 特征：
:::

:::bi

$$
\mathbf{e}_{\text{3D}},{\mathbf{e}_{c}},{\mathbf{e}_{\text{register}}}=\mathcal{E}_{\text{spatial}}\left(\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}\right),\quad\mathbf{e}_{\text{3D}}\in\mathbb{R}^{N_{k}\times\left\lfloor\frac{H}{p_{\text{3D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{3D}}}\right\rfloor\times d_{\text{3D}}},
$$

:::zh

$$
\mathbf{e}_{\text{3D}},{\mathbf{e}_{c}},{\mathbf{e}_{\text{register}}}=\mathcal{E}_{\text{spatial}}\left(\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}\right),\quad\mathbf{e}_{\text{3D}}\in\mathbb{R}^{N_{k}\times\left\lfloor\frac{H}{p_{\text{3D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{3D}}}\right\rfloor\times d_{\text{3D}}},
$$
:::

:::bi

where $\mathbf{e}_{\text{3D}}$, $\mathbf{e}_{c}$, and $\mathbf{e}_{\text{register}}$ represent the dense 3D feature, the camera feature for each frame, and the register tokens [60], respectively. We only use $\mathbf{e}_{\text{3D}}$ in the feature fusion stage as it captures the dense structure information of the input frames.

:::zh

其中 $\mathbf{e}_{\text{3D}}$，$\mathbf{e}_{c}$ 和 $\mathbf{e}_{\text{register}}$ 分别表示稠密 3D 特征，每一帧的相机特征以及寄存器 token [60]。在特征融合阶段我们仅使用 $\mathbf{e}_{\text{3D}}$，因为它捕获了输入帧的稠密结构信息。
:::

:::annotation
双编码器在送入大语言模型时的取舍非常克制。VGGT 骨干网络同时产出稠密三维特征 $\mathbf{e}_{\text{3D}}$，逐帧相机参数特征 $\mathbf{e}_{c}$ 以及寄存器 token $\mathbf{e}_{\text{register}}$，作者只让 $\mathbf{e}_{\text{3D}}$ 走融合分支喂给语言模型，把 $\mathbf{e}_{c}$ 专门留给推理期选帧模块使用，既保住了稠密几何细节又避免无谓拉长视觉序列。
:::

:::bi

**Connector.**
After obtaining the 2D and 3D features, we use a connector to integrate the semantic and structural information from both branches. Specifically, we first align $\mathbf{e}_{\text{3D}}$ with $\mathbf{e}_{\text{2D}}$ in both spatial and temporal dimensions:

:::zh

**连接器。**
在获取 2D 与 3D 特征后，我们使用连接器整合来自两个分支的语义信息与结构信息。具体而言，我们首先在空间和时间维度上将 $\mathbf{e}_{\text{3D}}$ 与 $\mathbf{e}_{\text{2D}}$ 对齐：
:::

:::bi

$$
\mathbf{e}_{\text{3D}}^{\prime}=\text{Rearrange}(\mathbf{e}_{\text{3D}}),\quad\mathbf{e}_{\text{3D}}^{\prime}\in\mathbb{R}^{{N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor\times d_{\text{3D}}^{\prime}}.
$$

:::zh

$$
\mathbf{e}_{\text{3D}}^{\prime}=\text{Rearrange}(\mathbf{e}_{\text{3D}}),\quad\mathbf{e}_{\text{3D}}^{\prime}\in\mathbb{R}^{{N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor\times d_{\text{3D}}^{\prime}}.
$$
:::

:::bi

Here, the spatially and temporally adjacent information in $\mathbf{e}_{\text{3D}}$ is aggregated into the feature channel dimension, enabling alignment with $\mathbf{e}_{\text{2D}}$. Next, we employ a lightweight connector to fuse the information to obtain the unified visual tokens:

:::zh

在此过程中，$\mathbf{e}_{\text{3D}}$ 中在空间与时间上相邻的信息被聚合到特征通道维度，从而实现与 $\mathbf{e}_{\text{2D}}$ 的对齐。随后，我们采用一个轻量级连接器融合这些信息，以获得统一的视觉 token：
:::

:::bi

$$
\mathbf{e}=\text{Connector}(\mathbf{e}_{\text{2D}},\mathbf{e}_{\text{3D}}^{\prime}),
$$

:::zh

$$
\mathbf{e}=\text{Connector}(\mathbf{e}_{\text{2D}},\mathbf{e}_{\text{3D}}^{\prime}),
$$
:::

:::bi

where $\mathbf{e}\in\mathbb{R}^{S\times d_{llm}}$ denotes the final visual tokens and $S={N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor$ is the sequence length. In practice, we adopt a MLP-based design (detailed in Section B.2).
Although more complex feature fusion methods, *e.g.,* cross-attention [59, 61, 51], could be applied, we find that this approach is effective to enhance the model’s spatial understanding and reasoning capabilities. We leave the exploration of more advanced fusion strategies for future work.

:::zh

其中 $\mathbf{e}\in\mathbb{R}^{S\times d_{llm}}$ 表示最终的视觉 token，$S={N_{k}}^{\prime}\times\left\lfloor\frac{H}{p_{\text{2D}}}\right\rfloor\times\left\lfloor\frac{W}{p_{\text{2D}}}\right\rfloor$ 为序列长度。在实践中，我们采用基于 MLP 的设计（详见第 B.2 节）。
尽管也可以采用更复杂的特征融合方法，例如交叉注意力 [59, 61, 51]，但我们发现这一方法能够有效增强模型的空间理解与推理能力。我们将更先进的融合策略留待未来工作探索。
:::

:::annotation
注意看这里的时空维度对齐方式：Qwen2.5-VL 的 2D 视觉分支已经把每两帧时间和 $2\times 2$ 空间图像块压成了一组 token，而 VGGT 保持全分辨率逐帧输出，因此连接器先将 VGGT 相邻 8 倍时空局部拼进通道维度，再用双层 MLP 投影并与 2D token 逐元素相加。如此简单的融合方式都能大幅涨点，反过来印证 VGGT 的三维结构特征本身已经足够线性可读。
:::

### 空间感知帧采样（3.2 Space-Aware Frame Sampling）

:::bi

Due to GPU memory constraints, video MLLMs can process only a limited subset of frames from a scene video sequence. For example, in the VSI-Bench setup [18], only 8 to 32 frames are sampled as input to the video MLLM, while a typical scene video in VSI-Bench contains over 2,000 frames. A widely adopted solution is uniform frame sampling [13, 14, 18], which is effective for general-purpose video understanding. However, as spatial videos represent 3D scenes, the sampling strategy for spatial understanding tasks should focus on capturing most information
of the underlying scene, which uniform sampling fails to achieve.

:::zh

受限于 GPU 显存，视频 MLLM 只能处理场景视频序列中数量有限的帧子集。例如，在 VSI-Bench 设定 [18] 中，每次仅采样 8 到 32 帧作为视频 MLLM 的输入，而 VSI-Bench 中一段典型的场景视频包含超过 2,000 帧。一种广泛采用的解决方案是均匀帧采样 [13, 14, 18]，它在通用视频理解任务上行之有效。然而，由于空间视频表征的是 3D 场景，面向空间理解任务的采样策略应当聚焦于尽可能多地捕获底层场景的信息，而均匀采样无法做到这一点。
:::

:::bi

Benefiting from the feed-forward visual geometry foundation model, we design a straightforward space-aware frame sampling strategy at inference time. Specifically, given a scene video $\mathcal{V}=\{\mathbf{f}_{i}\}_{i=1}^{N}$, our objective is to select $N_{k}$ frames, $\{\mathbf{f}_{i}^{k}\}_{i=1}^{N_{k}}$ that have most coverage of the underlying scene. To achieve this, we first uniformly subsample $N_{m}$ frames, $\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$, where $N_{m}$ satisfies $N_{k}<N_{m}<N$, and is determined by the available GPU memory. In practice, we choose $N_{m}=128$ and $N_{k}=16$. We then leverage $\mathcal{E}_{\text{3D}}$ to extract their corresponding 3D features $\mathbf{e}_{\text{3D}}^{m}$ and camera features $\mathbf{e}_{\text{c}}^{m}$. Subsequently, we use the pretrained camera head $f_{c}$ and depth head $f_{d}$ of the VGGT model [32] to decode a set of camera parameters and depth maps:

:::zh

得益于前馈视觉几何基础模型，我们在推理阶段设计了一种简洁直观的空间感知帧采样策略。具体而言，给定一段场景视频 $\mathcal{V}=\{\mathbf{f}_{i}\}_{i=1}^{N}$，我们的目标是选出 $N_{k}$ 帧 $\{\mathbf{f}_{i}^{k}\}_{i=1}^{N_{k}}$，使其对底层场景的覆盖范围最大化。为此，我们首先均匀子采样出 $N_{m}$ 帧 $\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$，其中 $N_{m}$ 满足 $N_{k}<N_{m}<N$ 并由可用 GPU 显存决定。在实践中，我们取 $N_{m}=128$ 和 $N_{k}=16$。随后，我们利用 $\mathcal{E}_{\text{3D}}$ 提取它们对应的 3D 特征 $\mathbf{e}_{\text{3D}}^{m}$ 与相机特征 $\mathbf{e}_{\text{c}}^{m}$。接着，我们使用 VGGT 模型 [32] 预训练的相机头 $f_{c}$ 和深度头 $f_{d}$ 解码得到一组相机参数与深度图：
:::

:::bi

$$
\{\mathbf{E}_{i}^{m},\mathbf{K}_{i}^{m}\}_{i=1}^{N_{m}}=f_{c}(\mathbf{e}_{c}),\text{\ \ and\ \ }{\{\mathbf{D}_{i}^{m}\}_{i=1}^{N_{m}}=f_{d}(\mathbf{e}_{\text{3D}}).}
$$

:::zh

$$
\{\mathbf{E}_{i}^{m},\mathbf{K}_{i}^{m}\}_{i=1}^{N_{m}}=f_{c}(\mathbf{e}_{c}),\text{\ \ and\ \ }{\{\mathbf{D}_{i}^{m}\}_{i=1}^{N_{m}}=f_{d}(\mathbf{e}_{\text{3D}}).}
$$
:::

:::bi

This allows us to calculate the voxels $V(f_{i}^{m})$ covered by each frame $f_{i}^{m}$, and formulate frame selection as a maximum coverage problem [62], *i.e.,* select $N_{k}$ frames $\{\mathbf{f}_{i}^{k}\}_{i=1}^{N_{k}}\subseteq\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$ such that the total number of unique covered voxels $\left|\bigcup_{i=1}^{N_{k}}V(\mathbf{f}_{i}^{k})\right|$ is maximized. In practice, we apply a greedy algorithm to accelerate computation [63, 25]. Once the $N_{k}$ frames are selected, it is not necessary to recompute their 3D features $\mathbf{e}_{\text{3D}}^{k}$ and the corresponding features from the precomputed set $\mathbf{e}_{\text{3D}}^{m}$ can be directly reused. We provide the complete algorithm and detailed explanation in Section B.1.

:::zh

由此，我们可以计算每一帧 $f_{i}^{m}$ 所覆盖的体素 $V(f_{i}^{m})$，并将帧选择形式化为一个最大覆盖问题 [62]，即选出 $N_{k}$ 帧 $\{\mathbf{f}_{i}^{k}\}_{i=1}^{N_{k}}\subseteq\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$，使被覆盖的不重复体素总数 $\left|\bigcup_{i=1}^{N_{k}}V(\mathbf{f}_{i}^{k})\right|$ 最大化。在实践中，我们应用贪心算法以加速计算 [63, 25]。一旦选定这 $N_{k}$ 帧，就无需重新计算它们的 3D 特征 $\mathbf{e}_{\text{3D}}^{k}$，而是可以直接复用预计算集合 $\mathbf{e}_{\text{3D}}^{m}$ 中对应的特征。我们在第 B.1 节中提供了完整算法与详细说明。
:::

:::annotation
推理期空间感知选帧的算力复用十分巧妙。系统先用显存能承受的较多候选帧（$N_m = 128$）前向跑一次空间编码器，通过深度和相机位姿投影计算体素覆盖后，用贪心最大覆盖挑出信息增益最高的 $N_k = 16$ 帧。这 16 帧既无需二次重算 3D 特征（直接切片复用已有张量），又能让昂贵的 2D 编码器和大语言模型把上下文预算花在刀刃上。
:::

### 训练（3.3 Training）

:::bi

**Training Data Construction.**
We first construct a visual-based 3D spatial question-answering dataset. The dataset has approximately 120k QA pairs and is constructed from three sources: the training set of ScanQA [38], SQA3D [39], as well as additional self-created spatial QA data. All items in our training dataset are derived from scenes in the training set of ScanNet [64] and are each represented as a quadruple $\mathcal{I}_{i}=\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle$, denoting the question, answer, video ID, and meta-information (*e.g.,* task type), respectively. For the self-created QA data, we follow the data processing pipeline proposed in VSI-Bench [18]. Specifically, we first convert ScanNet scenes into continuous video clips at 24 FPS and $640\times 480$ resolution. Then we generate spatial reasoning QA pairs leveraging the meta-annotations of Scannet. The generated QA pairs cover various spatial understanding and reasoning tasks, including object counting, object size, room size, absolute distance, appearance order, relative distance, and relative direction. Since the QA pair construction process is similar to that of VSI-Bench [18], we exclude the QA pair $\mathcal{I}_{i}$ if its scene video $\mathcal{V}_{i}$ is used in VSI-Bench (these videos are sourced from the validation set of Scannet) to prevent data leakage. Finally, the self-created data contains approximately 70k QA pairs in total. We provide additional details on training data construction in the section B.3.
Figure 3 shows a brief summary of key statistics of the training dataset.

:::zh

**训练数据构建。**
我们首先构建了一个基于视觉的 3D 空间问答数据集。该数据集包含约 120k 条问答（QA）对，数据来自三个来源：ScanQA [38] 与 SQA3D [39] 的训练集以及额外自建的空间问答数据。训练集中的所有样本均源自 ScanNet [64] 训练集中的场景，每条样本均表示为一个四元组 $\mathcal{I}_{i}=\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle$，分别代表问题，答案，视频 ID 与元信息（例如任务类型）。对于自建 QA 数据，我们沿用了 VSI-Bench [18] 提出的数据处理流程。具体而言，我们首先将 ScanNet 场景转换为 24 FPS 且分辨率为 $640\times 480$ 的连续视频片段。随后，我们利用 ScanNet 的元标注生成空间推理 QA 对。生成的 QA 对涵盖多种空间理解与推理任务，包括物体计数，物体尺寸，房间尺寸，绝对距离，出现顺序，相对距离以及相对方向。由于该 QA 对构建流程与 VSI-Bench [18] 相似，如果某条 QA 对 $\mathcal{I}_{i}$ 对应的场景视频 $\mathcal{V}_{i}$ 已被用于 VSI-Bench（这些视频源自 ScanNet 的验证集），我们会将其剔除，以防止数据泄露。最终，自建数据共包含约 70k 条 QA 对。我们在第 B.3 节提供了关于训练数据构建的更多细节。
图 3 简要汇总了该训练数据集的关键统计信息。
:::

:::annotation
数据合规处理值得留意：由于自建 70k 空间问答流程沿用了 VSI-Bench 的自动化几何管线，作者明确把 ScanNet 验证集对应视频整批剔除出训练集，从源头切断数据泄露可能，同时通过引入距离，方位和房间尺度题型补齐开源数据集 ScanQA 与 SQA3D 在绝对几何量测上的覆盖不足。
:::

:::figure
![Basic statistic of training dataset.](./images/spatial-mllm/fig-03.svg)

Figure 3: Basic statistic of training dataset.

:::zh
图 3：训练集构成分布（共 120K 条样本）。上方外环显示开源数据集 ScanQA（21.26%）与 SQA3D（21.27%）共占 42.53%，基于 ScanNet 标注构建的自建数据集占 57.47%。下方放大环进一步拆解自建数据的五大题型占比，其中相对方向与距离估算合计超过六成。
:::
:::

:::bi

**Supervised Fine-tuning.**
Leveraging the constructed training dataset, we first perform supervised fine-tuning (SFT) on our model. Since $\mathcal{E}_{\text{2D}}$ and $\mathcal{E}_{\text{spatial}}$ are pre-trained on large-scale image-text and pixel-point pairs, respectively, we freeze them to preserve their ability to extract rich semantic and structural information. We jointly train the connection module and the LLM backbone to enable the model to adaptively fuse 2D and 3D features and enhance its spatial understanding and reasoning capability. During this stage, we employ the standard cross-entropy loss $\mathcal{L}_{\text{ce}}$ between the model-generated answers and the ground-truth annotations:

:::zh

**有监督微调。**
利用构建好的训练数据集，我们首先对模型进行有监督微调（SFT）。由于 $\mathcal{E}_{\text{2D}}$ 和 $\mathcal{E}_{\text{spatial}}$ 分别在大规模图像-文本对和像素-点对上进行了预训练，我们将它们冻结以保留其提取丰富语义与结构信息的能力。我们联合训练连接模块和 LLM 主干，使模型能够自适应地融合 2D 与 3D 特征，并增强其空间理解与推理能力。在此阶段，我们在模型生成的答案与真实标注之间采用标准的交叉熵损失 $\mathcal{L}_{\text{ce}}$：
:::

:::bi

$$
\mathcal{L}_{\text{ce}}(\theta)=-\sum_{i}\log P(o^{(i)}\mid o^{(1:i-1)},q,\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}})
$$

:::zh

$$
\mathcal{L}_{\text{ce}}(\theta)=-\sum_{i}\log P(o^{(i)}\mid o^{(1:i-1)},q,\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}})
$$
:::

:::bi

where $\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}$ denotes input video frames, $q$ denotes the system prompt and question, $o^{(i)}$ represents the $i$-th token in the ground-truth answer, and $o^{(1:i-1)}$ denotes the preceding answer tokens.

:::zh

其中 $\left\{\mathbf{f}_{i}\right\}_{i=1}^{N_{k}}$ 表示输入视频帧，$q$ 表示系统提示词与问题，$o^{(i)}$ 表示标准答案中的第 $i$ 个 token，而 $o^{(1:i-1)}$ 表示此前的答案 token。
:::

:::bi

**RL Training.**
Following the SFT stage, we first perform a simple cold start [35] to help the model adapt to the correct reasoning format. Then we train the model using Group Relative Policy Optimization (GRPO) [36] to enhance its long-CoT [37] spatial reasoning capability.
During training, we first sample a set of output $\{o_{1},o_{2},\dots,o_{G}\}$ for each question $q$ from the policy model $\pi_{\theta_{\text{old}}}$. Then we optimize the policy model by maximizing the following objective:

:::zh

**强化学习（RL）训练。**
在 SFT 阶段之后，我们首先进行一次简单的冷启动 [35]，以帮助模型适应正确的推理格式。随后，我们使用组相对策略优化（GRPO）[36] 训练模型，以增强其长思维链（long-CoT）[37] 空间推理能力。
在训练过程中，我们首先针对每个问题 $q$，从策略模型 $\pi_{\theta_{\text{old}}}$ 中采样一组输出 $\{o_{1},o_{2},\dots,o_{G}\}$。然后，我们通过最大化以下目标函数来优化策略模型：
:::

:::bi

$$
\mathcal{J}_{\text{GRPO}}(\theta)=\ \mathbb{E}_{q,o_{i}}\left[\frac{1}{G}\sum_{i=1}^{G}\min\left(\frac{\pi_{\theta}(o_{i}\mid q)}{\pi_{\theta_{\text{old}}}(o_{i}\mid q)}A_{i},\text{clip}(\frac{\pi_{\theta}(o_{i}\mid q)}{\pi_{\theta_{\text{old}}}(o_{i}\mid q)},1\pm\epsilon)A_{i}\right)-\beta\,\text{KL}[\pi_{\theta}\|\pi_{{\text{ref}}}]\right]
$$

:::zh

$$
\mathcal{J}_{\text{GRPO}}(\theta)=\ \mathbb{E}_{q,o_{i}}\left[\frac{1}{G}\sum_{i=1}^{G}\min\left(\frac{\pi_{\theta}(o_{i}\mid q)}{\pi_{\theta_{\text{old}}}(o_{i}\mid q)}A_{i},\text{clip}(\frac{\pi_{\theta}(o_{i}\mid q)}{\pi_{\theta_{\text{old}}}(o_{i}\mid q)},1\pm\epsilon)A_{i}\right)-\beta\,\text{KL}[\pi_{\theta}\|\pi_{{\text{ref}}}]\right]
$$
:::

:::bi

where $A_{i}=\frac{r_{1}-\text{mean}(r_{1},r_{2},\dots,r_{G})}{\text{std}(r_{1},r_{2},\dots,r_{G})}$ is the advantage function computed using the group rewards.

:::zh

其中 $A_{i}=\frac{r_{1}-\text{mean}(r_{1},r_{2},\dots,r_{G})}{\text{std}(r_{1},r_{2},\dots,r_{G})}$ 是利用组内奖励计算得到的优势函数。
:::

:::bi

In GRPO, the design of the reward function is critical. In addition to a formatting reward applied to all task types, we introduce task-dependent reward modeling to ensure that it accurately reflects the proximity between the predicted and ground-truth answers. Specifically, we categorize the data into three types based on answer format: numeric answer questions, multiple-choice questions, and verbal answer questions. For numeric questions, we compute the mean relative accuracy [18]. For multiple-choice questions, we employ an exact match reward. For verbal answer questions, we use fuzzy matching based on Levenshtein distance. Further details on reward calculation are provided in Section B.5.

:::zh

在 GRPO 中，奖励函数的设计至关重要。除了适用于所有任务类型的格式奖励之外，我们还引入了任务相关的奖励建模，以确保其能够准确反映预测答案与标准答案之间的接近程度。具体而言，我们根据答案格式将数据分为三类：数值答案问题，选择题以及文本回答问题。对于数值问题，我们计算平均相对准确率 [18]。对于选择题，我们采用精确匹配奖励。对于文本回答问题，我们使用基于 Levenshtein 距离的模糊匹配。关于奖励计算的更多细节将在第 B.5 节中介绍。
:::

## 实验（4 Experiments）

### 实现细节（4.1 Implementation Details）

:::bi

**Training details.** Spatial-MLLM is built on Qwen2.5-VL [14] and VGGT [32] and has approximately 4.9B parameters in total. We use the visual encoder of Qwen2.5-VL [14] to initialize $\mathcal{E}_{\text{2D}}$, and the LLM backbone of it to initialize $f_{\theta}$. We then use the feature backbone of VGGT [32] to initialize $\mathcal{E}_{\text{spatial}}$. During training, we use $640\times 480$ resolution and limit video frames to 16. In the SFT stage, we train the model using Adam optimizer [65] for one epoch. We set the global batch size to 16 and use a linear learning-rate schedule, with a peak value of $10^{-5}$. In the cold start stage, we first construct a small CoT dataset. Specifically, we prompt Qwen2.5-VL-72B [14] to generate multiple thinking processes and answers according to the scene video and question. Then we use the GT answer to filter a correct thinking-answer pair (more details are provided in Section B.4). We use a similar setting as in the SFT stage to train the model for 200 steps. In the RL stage, we perform 8 rollouts per question and set the default sampling temperature to 1. The KL divergence coefficient, $\beta$, is set to 0.04. Due to computational resource limitations, we train the model for 1,000 steps with a learning rate of $10^{-6}$. We show the training curve of SFT Stage and RL Stage in Figure 4.

:::zh

**训练细节。**Spatial-MLLM 基于 Qwen2.5-VL [14] 和 VGGT [32] 构建，总参数量约为 4.9B。我们使用 Qwen2.5-VL [14] 的视觉编码器初始化 $\mathcal{E}_{\text{2D}}$，并使用其 LLM 主干网络初始化 $f_{\theta}$。随后，我们使用 VGGT [32] 的特征主干网络初始化 $\mathcal{E}_{\text{spatial}}$。在训练阶段，我们采用 $640\times 480$ 分辨率，并将视频帧数限制为 16 帧。在 SFT 阶段，我们使用 Adam 优化器 [65] 训练模型一个 epoch。我们将全局批大小设为 16，并采用线性学习率调度，学习率峰值为 $10^{-5}$。在冷启动阶段，我们首先构建一个小规模思维链（CoT）数据集。具体而言，我们提示 Qwen2.5-VL-72B [14] 根据场景视频和问题生成多个思考过程与答案，然后利用真值（GT）答案筛选出正确的思考与答案对（更多细节见 B.4 节）。我们采用与 SFT 阶段相似的设置训练模型 200 步。在强化学习（RL）阶段，我们对每个问题执行 8 次 rollout 采样，并将默认采样温度设为 1。KL 散度系数 $\beta$ 设为 0.04。受限于计算资源，我们以 $10^{-6}$ 的学习率训练模型 1,000 步。我们在图 4 中展示了 SFT 阶段和 RL 阶段的训练曲线。
:::

:::bi

**Inference Details.** During inference, we set $N_{m}=128$ and $N_{k}=16$ for space-aware frame sampling. Since spatial reasoning requires a certain level of determinism, we set the temperature to 0.1 and the top-$p$ to 0.001. The default input resolution from the scene video is $640\times 480$.

:::zh

**推理细节。**在推理阶段，我们为空间感知帧采样设置 $N_{m}=128$ 和 $N_{k}=16$。由于空间推理需要一定程度的确定性，我们将温度设为 0.1，并将 top-$p$ 设为 0.001。场景视频的默认输入分辨率为 $640\times 480$。
:::

:::bi

Table 1: **Evaluation Results on VSI-Bench [18]. For Spatial-MLLM and Qwen2.5-VL series [14], we use 16 frames as input and report micro average scores. For other open-source methods and GPT-4o [5], the number of frames is the same as VSI-Bench setting (ranging from 8 to 32 frames). For Gemini-1.5 Pro [4], it samples video frames at 1 FPS. Bold and underline denote the best-performing and second-best-performing open-source models, respectively.**

| **Methods** | **Numerical Question** Obj. Cnt. | **Numerical Question** Abs. Dist. | **Numerical Question** Obj. Size | **Numerical Question** Room Size | **Multiple-Choice Question** Rel. Dist. | **Multiple-Choice Question** Rel. Dir. | **Multiple-Choice Question** Route Plan | **Multiple-Choice Question** Appr. Order | **Avg.** | **Rank** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Proprietary Models** |  |  |  |  |  |  |  |  |  |  |
| GPT-4o [5] | 46.2 | 5.3 | 43.8 | 38.2 | 37.0 | 41.3 | 31.5 | 28.5 | 34.0 | 7 |
| Gemini-1.5 Pro [4] | 56.2 | 30.9 | 64.1 | 43.6 | 51.3 | 46.3 | 36.0 | 34.6 | 45.4 | 2 |
| **Open-source Models** |  |  |  |  |  |  |  |  |  |  |
| InternVL2-40B [7] | 34.9 | 26.9 | 46.5 | 31.8 | 42.1 | 32.2 | 34.0 | 39.6 | 36.0 | 6 |
| LongVILA-8B [66] | 29.1 | 9.1 | 16.7 | 0.0 | 29.6 | 30.7 | 32.5 | 25.5 | 21.6 | 12 |
| VILA-1.5-40B [67] | 22.4 | 24.8 | 48.7 | 22.7 | 40.5 | 25.7 | 31.5 | 32.9 | 31.2 | 9 |
| LongVA-7B [68] | 38.0 | 16.6 | 38.9 | 22.2 | 33.1 | 43.3 | 25.4 | 15.7 | 29.2 | 11 |
| LLaVA-OneVision-72B [6] | 43.5 | 23.9 | 57.6 | 37.5 | **42.5** | 39.9 | 32.5 | 44.6 | 40.2 | 4 |
| LLaVA-Video-72B [12] | 48.9 | 22.8 | 57.4 | 35.3 | 42.4 | 36.7 | **35.0** | **48.6** | 40.9 | 3 |
| **Spatial-MLLM and Qwen2.5-VL Series** |  |  |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 24.3 | 24.7 | 31.7 | 22.6 | 38.3 | 41.6 | 26.3 | 21.2 | 30.6 | 10 |
| Qwen2.5-VL-7B [14] | 40.9 | 14.8 | 43.4 | 10.7 | 38.6 | 38.5 | 33.0 | 29.8 | 33.0 | 8 |
| Qwen2.5-VL-72B [14] | 25.1 | 29.3 | 57.9 | 29.4 | 41.7 | 37.0 | 23.2 | 29.0 | 37.0 | 5 |
| **Spatial-MLLM-4B** | **65.3** | **34.8** | **63.1** | **45.1** | 41.3 | **46.2** | 33.5 | 46.3 | **48.4** | **1** |

:::zh

表 1：**VSI-Bench [18] 上的评测结果。对于 Spatial-MLLM 和 Qwen2.5-VL 系列 [14]，我们使用 16 帧作为输入并汇报微平均分数。对于其他开源方法和 GPT-4o [5]，输入帧数与 VSI-Bench 设置一致（8 至 32 帧不等）。Gemini-1.5 Pro [4] 则以 1 FPS 的帧率对视频采样。加粗与下划线分别表示表现最优和次优的开源模型。**

| **方法** | **数值题** Obj. Cnt. | **数值题** Abs. Dist. | **数值题** Obj. Size | **数值题** Room Size | **选择题** Rel. Dist. | **选择题** Rel. Dir. | **选择题** Route Plan | **选择题** Appr. Order | **均值** | **排名** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **专有模型** |  |  |  |  |  |  |  |  |  |  |
| GPT-4o [5] | 46.2 | 5.3 | 43.8 | 38.2 | 37.0 | 41.3 | 31.5 | 28.5 | 34.0 | 7 |
| Gemini-1.5 Pro [4] | 56.2 | 30.9 | 64.1 | 43.6 | 51.3 | 46.3 | 36.0 | 34.6 | 45.4 | 2 |
| **开源模型** |  |  |  |  |  |  |  |  |  |  |
| InternVL2-40B [7] | 34.9 | 26.9 | 46.5 | 31.8 | 42.1 | 32.2 | 34.0 | 39.6 | 36.0 | 6 |
| LongVILA-8B [66] | 29.1 | 9.1 | 16.7 | 0.0 | 29.6 | 30.7 | 32.5 | 25.5 | 21.6 | 12 |
| VILA-1.5-40B [67] | 22.4 | 24.8 | 48.7 | 22.7 | 40.5 | 25.7 | 31.5 | 32.9 | 31.2 | 9 |
| LongVA-7B [68] | 38.0 | 16.6 | 38.9 | 22.2 | 33.1 | 43.3 | 25.4 | 15.7 | 29.2 | 11 |
| LLaVA-OneVision-72B [6] | 43.5 | 23.9 | 57.6 | 37.5 | **42.5** | 39.9 | 32.5 | 44.6 | 40.2 | 4 |
| LLaVA-Video-72B [12] | 48.9 | 22.8 | 57.4 | 35.3 | 42.4 | 36.7 | **35.0** | **48.6** | 40.9 | 3 |
| **Spatial-MLLM 与 Qwen2.5-VL 系列** |  |  |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 24.3 | 24.7 | 31.7 | 22.6 | 38.3 | 41.6 | 26.3 | 21.2 | 30.6 | 10 |
| Qwen2.5-VL-7B [14] | 40.9 | 14.8 | 43.4 | 10.7 | 38.6 | 38.5 | 33.0 | 29.8 | 33.0 | 8 |
| Qwen2.5-VL-72B [14] | 25.1 | 29.3 | 57.9 | 29.4 | 41.7 | 37.0 | 23.2 | 29.0 | 37.0 | 5 |
| **Spatial-MLLM-4B** | **65.3** | **34.8** | **63.1** | **45.1** | 41.3 | **46.2** | 33.5 | 46.3 | **48.4** | **1** |
:::

:::annotation
解读表 1 数据时建议重点看两组对比。一是参数量仅 4.9B，每段视频只看 16 帧的 Spatial-MLLM（均值 48.4），已经超过平均输入 85 帧的 Gemini-1.5 Pro（45.4）和 Qwen2.5-VL-72B（37.0）。二是结构先验带来的增幅并不均匀，物体计数（65.3 对 56.2）和绝对距离（34.8 对 30.9）遥遥领先，但在强依赖长程多步记忆的路径规划上（33.5）距离 LLaVA-Video-72B（35.0）仍有差距。
:::

### VSI-Bench 上的对比结果（4.2 Comparisons on VSI-Bench）

:::bi

**Setup.** VSI-Bench [18] contains more than 5,000 question-answer pairs derived from egocentric videos sourced from ScanNet [64], ScanNet++[69], and ARKitScenes[70]. The task types are divided into Multiple-Choice Answer (MCA) and Numerical Answer (NA). For the MCA tasks, we compute mean accuracy, and for the NA tasks, we calculate relative accuracy across confidence thresholds $\mathcal{C}=\{0.5,0.55\dots,0.95\}$. We report the final average score and individual metrics on eight task types of VSI-Bench, including: (1) configurational reasoning tasks (object counting, relative direction, absolute direction, and route planning), (2) measurement estimation tasks (object size, room size, and absolute distance), and (3) spatiotemporal reasoning tasks (appearance order). For Spatial-MLLM and Qwen2.5-VL series, we report micro average scores in Table 1 and macro average scores in Table 5.

:::zh

**评测设置。**VSI-Bench [18] 包含超过 5,000 个问答对，源自 ScanNet [64]，ScanNet++ [69] 和 ARKitScenes [70] 的第一人称视角视频。任务类型分为多项选择题（MCA）和数值题（NA）。对于 MCA 任务，我们计算平均准确率，对于 NA 任务，我们计算置信度阈值 $\mathcal{C}=\{0.5,0.55\dots,0.95\}$ 下的相对准确率。我们汇报了 VSI-Bench 八类任务的最终平均分及单项指标，包括：（1）构型推理任务（物体计数，相对方向，绝对方向和路径规划），（2）测量估计任务（物体尺寸，房间尺寸和绝对距离），以及（3）时空推理任务（出现顺序）。对于 Spatial-MLLM 和 Qwen2.5-VL 系列，我们在表 1 中汇报微平均分数，在表 5 中汇报宏平均分数。
:::

:::bi

**Baseline Models.** We compare our model with a broad range of video-input MLLMs. For proprietary model, we include GPT-4o [5] and Gemini-1.5 Pro [4] for comparison. For open-source video-input MLLMs, we compare our model with InternVL2 [7], LongVILA [66], VILA [67], LongVA [68], LLaVA-NeXT-Video [12], LLaVA-OneVision [6], and the Qwen2.5-VL [14] series. The parameter count of the baseline models is reported in Table 1.

:::zh

**基线模型。**我们将我们的模型与多种视频输入 MLLM 进行了对比。在专有模型方面，我们纳入了 GPT-4o [5] 和 Gemini-1.5 Pro [4] 进行对比。在开源视频输入 MLLM 方面，我们将我们的模型与 InternVL2 [7]，LongVILA [66]，VILA [67]，LongVA [68]，LLaVA-NeXT-Video [12]，LLaVA-OneVision [6] 以及 Qwen2.5-VL [14] 系列进行了对比。各基线模型的参数量汇总于表 1 中。
:::

:::bi

**Results.** We present the quantitative results on VSI-Bench [18] in Table 1 and Table 5.
Despite having 4.9B parameters, Spatial-MLLM significantly outperforms all proprietary and open-source MLLMs, including those with substantially larger parameter counts (*e.g.,* 32B or 72B).
Among the remaining models, the best-performing one is the proprietary Gemini-1.5 Pro [4]. Notably, Spatial-MLLM is provided with only 16 input frames per video, while Gemini-1.5 Pro [4] samples videos at 1 FPS (*i.e.,* an average of 85 frames per video on VSI-Bench) according to its API instructions [18].
Despite the significantly lower number of input frames, Spatial-MLLM still achieves higher average accuracy than Gemini-1.5 Pro [4].

:::zh

**结果。**我们在表 1 和表 5 中展示了 VSI-Bench [18] 上的定量结果。
尽管 Spatial-MLLM 仅有 4.9B 参数，它仍显著优于所有专有和开源 MLLM，包括参数量远大于它的模型（例如 32B 或 72B）。
在其余模型中，表现最佳的是专有模型 Gemini-1.5 Pro [4]。值得注意的是，Spatial-MLLM 每个视频仅输入 16 帧，而 Gemini-1.5 Pro [4] 根据其 API 说明 [18] 以 1 FPS 对视频采样（即在 VSI-Bench 上平均每个视频 85 帧）。
尽管输入帧数显著更少，Spatial-MLLM 仍然取得了高于 Gemini-1.5 Pro [4] 的平均准确率。
:::

:::bi

Table 2: **Evaluation Results on ScanQA [38] and SQA3D [39]. We use the val set of ScanQA and test set of SQA3D for evaluation following common practice [22, 47, 25]. Bold and underline denote the best-performing and second-best-performing models in each model category, respectively.**

| **Methods** | **ScanQA (val)** BLEU-1 | **ScanQA (val)** BLEU-4 | **ScanQA (val)** METEOR | **ScanQA (val)** ROUGE-L | **ScanQA (val)** CIDEr | **SQA3D (test)** EM-1 | **SQA3D (test)** EM-R1 | **Video-Input Only** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Task-Specific Models** |  |  |  |  |  |  |  |  |
| ScanQA [38] | 30.2 | 10.1 | 13.1 | 33.3 | **64.9** | 47.2 | - | ✗ |
| SQA3D [39] | **30.5** | **11.2** | 13.5 | 34.5 | - | 46.6 | - | ✗ |
| 3D-Vista [71] | - | - | **13.9** | **35.7** | - | **48.5** | - | ✗ |
| **3D/2.5D-Input Models** |  |  |  |  |  |  |  |  |
| 3D-LLM [48] | 39.3 | 12.0 | 14.5 | 35.7 | 69.4 | - | - | ✗ |
| LL3DA [23] | - | 13.5 | 15.9 | 37.3 | 76.8 | - | - | ✗ |
| Chat-Scene [22] | 43.2 | 14.3 | 18.0 | 41.6 | 87.7 | 54.6 | **57.5** | ✗ |
| 3D-LLaVA [21] | - | **17.1** | 18.4 | 43.1 | 92.6 | 54.5 | 56.6 | ✗ |
| Video-3D LLM [25] | **47.1** | 16.2 | **19.8** | **49.0** | **102.1** | **58.6** | - | ✗ |
| **Video-Input Models** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 26.4 | 7.5 | 12.2 | 33.2 | 62.7 | 43.4 | 45.9 | ✓ |
| Qwen2.5-VL-7B [14] | 26.2 | 9.6 | 12.7 | 34.2 | 64.9 | 46.5 | 49.8 | ✓ |
| Qwen2.5-VL-72B [14] | 26.8 | 12.0 | 13.0 | 35.2 | 66.9 | 47.0 | 50.9 | ✓ |
| LLaVA-Video-7B [12] | 39.7 | 3.1 | 17.7 | 44.6 | 88.7 | 48.5 | - | ✓ |
| Oryx-34B [53] | 38.0 | - | 15.0 | 37.3 | 72.3 | - | - | ✓ |
| **Spatial-MLLM-4B** | **44.4** | **14.8** | **18.4** | **45.0** | **91.8** | **55.9** | **58.7** | ✓ |

:::zh

表 2：**ScanQA [38] 和 SQA3D [39] 上的评测结果。遵循常见做法 [22, 47, 25]，我们在 ScanQA 的验证集（val）和 SQA3D 的测试集（test）上进行评测。加粗与下划线分别表示各类别中表现最优和次优的模型。**

| **方法** | **ScanQA (val)** BLEU-1 | **ScanQA (val)** BLEU-4 | **ScanQA (val)** METEOR | **ScanQA (val)** ROUGE-L | **ScanQA (val)** CIDEr | **SQA3D (test)** EM-1 | **SQA3D (test)** EM-R1 | **仅视频输入** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **特定任务模型** |  |  |  |  |  |  |  |  |
| ScanQA [38] | 30.2 | 10.1 | 13.1 | 33.3 | **64.9** | 47.2 | - | ✗ |
| SQA3D [39] | **30.5** | **11.2** | 13.5 | 34.5 | - | 46.6 | - | ✗ |
| 3D-Vista [71] | - | - | **13.9** | **35.7** | - | **48.5** | - | ✗ |
| **3D/2.5D 输入模型** |  |  |  |  |  |  |  |  |
| 3D-LLM [48] | 39.3 | 12.0 | 14.5 | 35.7 | 69.4 | - | - | ✗ |
| LL3DA [23] | - | 13.5 | 15.9 | 37.3 | 76.8 | - | - | ✗ |
| Chat-Scene [22] | 43.2 | 14.3 | 18.0 | 41.6 | 87.7 | 54.6 | **57.5** | ✗ |
| 3D-LLaVA [21] | - | **17.1** | 18.4 | 43.1 | 92.6 | 54.5 | 56.6 | ✗ |
| Video-3D LLM [25] | **47.1** | 16.2 | **19.8** | **49.0** | **102.1** | **58.6** | - | ✗ |
| **视频输入模型** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 26.4 | 7.5 | 12.2 | 33.2 | 62.7 | 43.4 | 45.9 | ✓ |
| Qwen2.5-VL-7B [14] | 26.2 | 9.6 | 12.7 | 34.2 | 64.9 | 46.5 | 49.8 | ✓ |
| Qwen2.5-VL-72B [14] | 26.8 | 12.0 | 13.0 | 35.2 | 66.9 | 47.0 | 50.9 | ✓ |
| LLaVA-Video-7B [12] | 39.7 | 3.1 | 17.7 | 44.6 | 88.7 | 48.5 | - | ✓ |
| Oryx-34B [53] | 38.0 | - | 15.0 | 37.3 | 72.3 | - | - | ✓ |
| **Spatial-MLLM-4B** | **44.4** | **14.8** | **18.4** | **45.0** | **91.8** | **55.9** | **58.7** | ✓ |
:::

:::annotation
表 2 把纯视频模型和依赖三维传感器输入的专用模型放在同一张表里比较，反差非常直观。仅看普通 RGB 帧的 Spatial-MLLM-4B 不仅大幅甩开同类视频大模型，在 ScanQA 与 SQA3D 上还胜过了直接吃点云或深度图的 3D-LLM，LL3DA 与 Chat-Scene，仅次于 3D-LLaVA 和 Video-3D LLM 等少部分 3D 模型。
:::

### ScanQA 与 SQA3D 上的对比结果（4.3 Comparison on ScanQA and SQA3D）

:::bi

**Setup.** ScanQA [38] and SQA3D [39] are two 3D question-answering benchmarks built upon ScanNet [64]. Since the authors did not provide a test set for ScanQA, we evaluate it using the validation set, which consists of 4,675 QA pairs focused on understanding spatial relationships such as object alignment and orientation, as well as the ability to accurately identify objects in 3D scenes based on textual questions. We follow standard practice [25, 50] by evaluating answer quality using the following metrics: CiDEr, BLEU-1, BLEU-4, METEOR, and ROUGE-L. For SQA3D, we evaluate the model on its test set, which contains 3,519 QA pairs. The task requires the model to first understand its position and orientation within the 3D scene, as described by text, then reason about its environment and answer a question under those conditions. Since SQA3D contains definitive answers, we use exact match accuracy (EM) and its refined version (EM-R) as evaluation metrics. We provide the evaluation results using additional metrics for both benchmarks in Section C.2.

:::zh

**评测设置。**ScanQA [38] 和 SQA3D [39] 是基于 ScanNet [64] 构建的两个 3D 问答基准测试。由于 ScanQA 的作者未提供测试集，我们在其验证集上进行评测，该验证集包含 4,675 个问答对，侧重于理解物体对齐和朝向等空间关系，以及根据文本问题在 3D 场景中准确识别物体的能力。我们遵循标准做法 [25, 50]，采用以下指标评估答案质量：CIDEr，BLEU-1，BLEU-4，METEOR 和 ROUGE-L。对于 SQA3D，我们在包含 3,519 个问答对的测试集上评测模型。该任务要求模型首先理解文本所描述的自身在 3D 场景中的位置和朝向，随后对周围环境进行推理并在该条件下回答问题。由于 SQA3D 具有明确答案，我们采用精确匹配准确率（EM）及其改进版本（EM-R）作为评测指标。我们在 C.2 节中提供了这两个基准测试上使用更多指标的评测结果。
:::

:::bi

**Baselines.** Since both the ScanQA [38] and SQA3D [39] benchmarks provide additional 3D annotations (*e.g.,* point clouds and depth maps of the scene), we compare Spatial-MLLM with several other model types in addition to video-input MLLM. These includes task-specific models designed for 3D question-answering tasks, such as ScanQA [38], SQA3D [39], 3D-VisTA [71], and LLMs that require point clouds or depth maps as input, such as Chat-Scene [22], Video-3D LLM [25], and 3D-LLaVA [21].

:::zh

**基线模型。**由于 ScanQA [38] 和 SQA3D [39] 这两个基准测试都提供了额外的 3D 标注（例如场景的点云和深度图），除了视频输入 MLLM 外，我们还将 Spatial-MLLM 与其他几类模型进行了对比。这些模型包括专门针对 3D 问答任务设计的特定任务模型（如 ScanQA [38]，SQA3D [39] 和 3D-VisTA [71]），以及需要以点云或深度图作为输入的大语言模型（如 Chat-Scene [22]，Video-3D LLM [25] 和 3D-LLaVA [21]）。
:::

:::bi

**Results.** We present the quantitative results on the ScanQA [38] and SQA3D [39] benchmarks in Table 2. As shown, Spatial-MLLM significantly outperforms all video-input models across all metrics on both ScanQA and SQA3D. Our model also surpasses all task-specific models. Among models utilizing 3D or 2.5D input, only 3D-LLaVA [21] (on ScanQA) and Video-3D-LLM [25] (on ScanQA and SQA3D) achieve better performance than Spatial-MLLM. However, 3D-LLaVA requires additional point cloud input, and Video-3D-LLM depends on depth maps. Despite not relying on any additional 3D or 2.5D input, our model still outperforms other 3D-dependent models such as 3D-LLM [48], LL3DA [23], and Chat-Scene [22].

:::zh

**结果。**我们在表 2 中展示了 ScanQA [38] 和 SQA3D [39] 基准测试上的定量结果。如表所示，Spatial-MLLM 在 ScanQA 和 SQA3D 的所有指标上均显著优于所有视频输入模型。我们的模型也超越了所有特定任务模型。在使用 3D 或 2.5D 输入的模型中，仅有 3D-LLaVA [21]（在 ScanQA 上）和 Video-3D-LLM [25]（在 ScanQA 和 SQA3D 上）取得了优于 Spatial-MLLM 的性能。然而，3D-LLaVA 需要额外的点云输入，而 Video-3D-LLM 依赖于深度图。尽管不依赖任何额外的 3D 或 2.5D 输入，我们的模型依然优于 3D-LLM [48]，LL3DA [23] 和 Chat-Scene [22] 等其他依赖 3D 信息的模型。
:::

:::figure
![Visualization of Training Curves in the SFT and RL Stages. For the SFT stage,](./images/spatial-mllm/fig-04.png)

Figure 4: **Visualization of Training Curves in the SFT and RL Stages. For the SFT stage, we present the mean token accuracy and loss curves. For the RL stage, we show the dynamics of completion length and reward.**

:::zh
图 4：SFT 与 GRPO 两阶段训练动态曲线。左两图显示监督微调阶段平均 token 准确率快速爬升至 0.90 以上，同时训练损失平稳收敛。右两图显示强化学习阶段随训练步数推进，生成回答长度逐步增长至约 310，综合奖励值同步稳步提升。
:::
:::

### 消融实验与分析（4.4 Ablation Study and Analysis）

:::bi

**Ablation on Input Frame Number.** We evaluate the effect of the number of input frames on VSI-Bench across different models, including Spatial-MLLM, Gemini-1.5 Pro [4], and Qwen2.5-VL-3B [14]. The result is shown in Table. 4. For the 1 fps setting of Gemini-1.5 Pro, we upload the entire video to the model following the VSI-Bench [18], where the video is sampled at 1 fps according to the API instructions. For the 0.1 fps and 0.25 fps settings, we first manually sample the video frames and then upload these sampled frames to the model. As shown, all models exhibit improved performance as the number of input frames increases, particularly when the number of frames is small.

:::zh

**输入帧数消融实验。**我们在 VSI-Bench 上评测了输入帧数对不同模型的影响，包括 Spatial-MLLM，Gemini-1.5 Pro [4] 和 Qwen2.5-VL-3B [14]，结果见表 4。对于 Gemini-1.5 Pro 的 1 fps 设置，我们遵循 VSI-Bench [18] 的做法将完整视频上传至模型，模型会根据 API 说明以 1 fps 对视频进行采样。对于 0.1 fps 和 0.25 fps 设置，我们先手动采样视频帧，再将这些采样帧上传至模型。如表所示，随着输入帧数的增加，所有模型的性能均有提升，在帧数较少时提升尤为明显。
:::

:::bi

**Effectiveness of Space-aware Frame Sampling.** We evaluate different frame sampling configurations in Table 4, including 8, 16, and 32 frames using uniform sampling and space-aware frame sampling.
As shown, increasing the number of sampled frames improves performance for both space-aware frame sampling and uniform sampling. Compared with uniform sampling, space-aware frame sampling consistently outperforms it when the number of input frames is the same.

:::zh

**空间感知帧采样的有效性。**我们在表 4 中评测了不同的帧采样配置，包括分别使用均匀采样和空间感知帧采样抽取 8 帧，16 帧和 32 帧。
如表所示，增加采样帧数对空间感知帧采样和均匀采样都能带来性能提升。与均匀采样相比，在输入帧数相同的情况下，空间感知帧采样始终表现更优。
:::

:::bi

We further provide a visualization of our space-aware frame sampling in Fig. 5, which shows the point maps (predicted by the VGGT [32]) corresponding to the frames selected by different sampling strategies.
As shown, the proposed space-aware frame sampling strategy consistently yields more spatial coverage than uniform sampling,
which often overlooks transient regions that appear briefly in the video and tends to produce redundant viewpoints when the camera remains static.

:::zh

我们在图 5 中进一步展示了空间感知帧采样的可视化结果，其中呈现了不同采样策略所选帧对应的点图（由 VGGT [32] 预测）。
如图所示，所提出的空间感知帧采样策略始终能够获得比均匀采样更广的空间覆盖范围，
而均匀采样往往会遗漏视频中短暂出现的区域，且在相机静止时容易产生冗余视角。
:::

:::bi

Table 3: **Ablation Study. We report micro average results for numerical questions and multiple-choice questions on VSI-Bench [18] in different settings.**

| **Methods** | **Numerical** | **Multiple-Choice** | **Avg.** |
| --- | --- | --- | --- |
| Spatial-MLLM | 52.7 | 43.8 | 48.4 |
| Spatial-MLLM (w/o sa sampling) | 51.6 | 42.3 | 47.1 |
| Spatial-MLLM (w/o sa sampling & GRPO) | 51.5 | 40.4 | 46.1 |
| Qwen2.5-VL-3B (SFT) ‡ | 49.2 | 40.3 | 44.9 |
| Qwen2.5-VL-3B (SFT) † | 47.1 | 32.6 | 40.0 |
| Qwen2.5-VL-3B | 26.9 | 34.4 | 30.6 |

:::zh

表 3：**消融实验。我们汇报了不同设置下 VSI-Bench [18] 中数值题与选择题的微平均结果。**

| **方法** | **数值题** | **选择题** | **均值** |
| --- | --- | --- | --- |
| Spatial-MLLM | 52.7 | 43.8 | 48.4 |
| Spatial-MLLM (w/o sa sampling) | 51.6 | 42.3 | 47.1 |
| Spatial-MLLM (w/o sa sampling & GRPO) | 51.5 | 40.4 | 46.1 |
| Qwen2.5-VL-3B (SFT) ‡ | 49.2 | 40.3 | 44.9 |
| Qwen2.5-VL-3B (SFT) † | 47.1 | 32.6 | 40.0 |
| Qwen2.5-VL-3B | 26.9 | 34.4 | 30.6 |
:::

:::annotation
表 3 的消融实验把三项设计的独立收益拆分得清清楚楚。同基座 Qwen2.5-VL-3B（30.6）配合问题掩码微调即可到 44.9（空间数据贡献 +14.3），接入 VGGT 空间编码器构成双路架构后继续升至 46.1（+1.2），引入 1000 步 GRPO 长思维链再推进到 47.1（主要激活选择题推理 +1.9），最后叠加上空间感知采样封顶 48.4（+1.3）。
:::

:::bi

**Effectiveness of RL Training.** We evaluate Spatial-MLLM’s performance before and after GRPO training on VSI-Bench. The results are presented in the second (SFT + GRPO) and third (SFT) rows of Table 3. As shown, even though we conduct only small scale RL training (*i.e.,* 1,000 steps), the GRPO-trained model still achieves performance gains, suggesting that long chain-of-thought reasoning enhances the spatial reasoning capabilities required by VSI-Bench [18].

:::zh

**RL 训练的有效性。**我们在 VSI-Bench 上评测了 Spatial-MLLM 在 GRPO 训练前后的性能，结果展示在表 3 的第 2 行（SFT + GRPO）和第 3 行（SFT）。如表所示，尽管我们仅进行了小规模的 RL 训练（即 1,000 步），经过 GRPO 训练的模型仍取得了性能提升，这表明长思维链推理增强了 VSI-Bench [18] 所要求的空间推理能力。
:::

:::bi

**Effectiveness of the Spatial-MLLM Architecture and Training Dataset.** We compare the supervised fine-tuned version of Spatial-MLLM, two supervised fine-tuned versions of Qwen2.5-VL-3B [14] (the base model of Spatial-MLLM) and original Qwen2.5-VL-3B model in Table 3. † denotes results obtained with the R1-V [72] training framework. ‡ denotes results which we further apply a question token mask during the loss computation process within R1-V [72], which aligns better with Spatial-MLLM training process. As shown 3, both SFT versions of Qwen2.5-VL-3B show improvements, indicating the effectiveness of our proposed dataset to enhance the model’s spatial reasoning capabilities. Furthermore, both models underperform compared to the supervised fine-tuned version of Spatial-MLLM, which validates the effectiveness of the proposed architecture.

:::zh

**Spatial-MLLM 架构与训练数据集的有效性。**我们在表 3 中对比了经过监督微调的 Spatial-MLLM 版本，两个经过监督微调的 Qwen2.5-VL-3B [14]（Spatial-MLLM 的基座模型）版本以及原始的 Qwen2.5-VL-3B 模型。其中，† 表示使用 R1-V [72] 训练框架得到的结果，‡ 表示在 R1-V [72] 的损失计算过程中进一步引入问题 token 掩码（question token mask）后的结果，这一做法与 Spatial-MLLM 的训练流程更为一致。如表 3 所示，两个 SFT 版本的 Qwen2.5-VL-3B 均有所提升，表明我们构建的数据集能够有效增强模型的空间推理能力。此外，这两个版本的表现均不及经过监督微调的 Spatial-MLLM，从而验证了所提出架构的有效性。
:::

:::figure
![Visualization of different frame sampling strategies. For clarity of](./images/spatial-mllm/fig-05.png)

Figure 5: **Visualization of different frame sampling strategies. For clarity of visualization, we set $N_{m}=128$ and $N_{k}=8$ in the visualization example.**

:::zh
图 5：均匀采样与空间感知帧采样效果对比（$N_m = 128$ 候选帧，精选 $N_k = 8$ 帧）。在两个室内场景的重构点云与相机视锥分布对比中，均匀采样的 8 帧（各自左侧与右上）在红框区域出现明显视野缺失，而空间感知帧采样能把相机位姿分散到关键视角，覆盖更完整的场景三维结构。
:::
:::

:::bi

Table 4: **Ablation on Input Frame Number. We report micro average results on VSI-Bench [18]**
**using different input frame numbers and frame rates (FPS). For Gemini-1.5 Pro, the input frame number is averaged over questions.**

| **Methods** | **Frames** | **FPS** | **Numerical** | **Multiple-Choice** | **Avg.** |
| --- | --- | --- | --- | --- | --- |
| Spatial-MLLM | 8 | N/A | 50.8 | 41.2 | 46.1 |
| Spatial-MLLM | 16 | N/A | 52.7 | 43.8 | 48.4 |
| Spatial-MLLM | 32 | N/A | 53.1 | 45.3 | 49.3 |
| Spatial-MLLM (w/o sa sampling) | 8 | N/A | 48.2 | 39.2 | 43.8 |
| Spatial-MLLM (w/o sa sampling) | 16 | N/A | 51.6 | 42.3 | 47.1 |
| Spatial-MLLM (w/o sa sampling) | 32 | N/A | 52.4 | 44.2 | 48.4 |
| Gemini-1.5 Pro [4] | 12.2 (avg.) | 0.1 | 43.1 | 35.7 | 39.5 |
| Gemini-1.5 Pro [4] | 29.6 (avg.) | 0.25 | 48.8 | 37.8 | 43.5 |
| Gemini-1.5 Pro [4] | 117.1 (avg.) | 1 | 49.7 | 44.0 | 46.9 |
| Qwen2.5-VL-3B [14] | 8 | N/A | 20.2 | 33.1 | 26.5 |
| Qwen2.5-VL-3B [14] | 16 | N/A | 26.9 | 34.4 | 30.6 |
| Qwen2.5-VL-3B [14] | 32 | N/A | 28.3 | 35.7 | 31.9 |

:::zh

表 4：**输入帧数消融实验。我们汇报了在不同输入帧数与帧率（FPS）下 VSI-Bench [18] 的微平均结果。对于 Gemini-1.5 Pro，输入帧数为所有问题上的平均值。**

| **方法** | **帧数** | **FPS** | **数值题** | **选择题** | **均值** |
| --- | --- | --- | --- | --- | --- |
| Spatial-MLLM | 8 | N/A | 50.8 | 41.2 | 46.1 |
| Spatial-MLLM | 16 | N/A | 52.7 | 43.8 | 48.4 |
| Spatial-MLLM | 32 | N/A | 53.1 | 45.3 | 49.3 |
| Spatial-MLLM (w/o sa sampling) | 8 | N/A | 48.2 | 39.2 | 43.8 |
| Spatial-MLLM (w/o sa sampling) | 16 | N/A | 51.6 | 42.3 | 47.1 |
| Spatial-MLLM (w/o sa sampling) | 32 | N/A | 52.4 | 44.2 | 48.4 |
| Gemini-1.5 Pro [4] | 12.2 (avg.) | 0.1 | 43.1 | 35.7 | 39.5 |
| Gemini-1.5 Pro [4] | 29.6 (avg.) | 0.25 | 48.8 | 37.8 | 43.5 |
| Gemini-1.5 Pro [4] | 117.1 (avg.) | 1 | 49.7 | 44.0 | 46.9 |
| Qwen2.5-VL-3B [14] | 8 | N/A | 20.2 | 33.1 | 26.5 |
| Qwen2.5-VL-3B [14] | 16 | N/A | 26.9 | 34.4 | 30.6 |
| Qwen2.5-VL-3B [14] | 32 | N/A | 28.3 | 35.7 | 31.9 |
:::

:::annotation
表 4 揭示了空间感知采样在低帧数预算下的性价比。仅采样 8 帧时，空间感知采样比均匀采样直接高出 2.3 分（46.1 对 43.8），甚至以 8 帧就打平或超过了平均抽帧近 30 帧的 Gemini-1.5 Pro（43.5），说明视频时长越长，相机停顿或重复视角越多时，盲目均匀切帧造成的有效视野浪费就越严重。
:::

## 结论（5 Conclusion）

:::bi

We introduce Spatial-MLLM, a method that enables effective spatial understanding and reasoning from purely 2D visual inputs. By combining a semantic 2D encoder with a structure-aware spatial encoder initialized from a visual geometry foundation model, our dual-encoder design captures both semantic and spatial cues. Additionally, our proposed space-aware frame sampling strategy further enhances performance under limited input constraints. Trained on the collected dataset, our model achieves state-of-the-art results across multiple benchmarks.

:::zh

我们提出了 Spatial-MLLM，一种能够仅凭纯 2D 视觉输入实现高效空间理解与推理的方法。通过将语义 2D 编码器与由视觉几何基础模型初始化的结构感知空间编码器相结合，我们的双编码器设计能够同时捕获语义和空间线索。此外，我们提出的空间感知帧采样策略进一步提升了模型在受限输入条件下的性能。在所构建的数据集上完成训练后，我们的模型在多个基准测试上均取得了最先进的结果。
:::

:::bi

**Limitations and Future Work.**
Although Spatial-MLLM demonstrates significant improvements over previous video MLLMs across a wide range of visual-based spatial understanding and reasoning tasks, there remains room to scale Spatial-MLLM further in terms of model size and training data. Moreover, as this work primarily addresses visual-based spatial intelligence, we have trained and evaluated our model specifically on relevant datasets and benchmarks. An interesting direction for future work would be to explore how integrating spatial structural information might further benefit general video understanding and reasoning tasks.

:::zh

**局限性与未来工作。**
尽管 Spatial-MLLM 在广泛的基于视觉的空间理解与推理任务上相比先前的视频 MLLM 展现出显著提升，但在模型规模和训练数据方面仍有进一步扩展的空间。此外，由于本文主要关注基于视觉的空间智能，我们专门在相关数据集和基准测试上训练并评测了模型。未来一个值得探索的方向是研究融合空间结构信息如何进一步提升通用视频理解与推理任务的表现。
:::

:::annotation
作者在文末也坦诚指出了评测边界：目前模型全部在三维空间问答数据上精调并验证，冻结原版 2D 编码器虽然锁住了语义表征底子，但全量联合微调后的语言主干在通用视频理解或开放域对话上是否出现一定程度的能力权衡，仍需要后续在通用多模态基准上进一步检验。
:::

## 附录 B：方法细节补充（Appendix B: Additional Method Details）

### 空间感知帧采样细节（B.1 Details of Space-Aware Frame Sampling）

:::bi

Our space-aware frame sampling algorithm consists of three stages: (1) Scene geometry preprocessing, (2) Voxelization and coverage calculation, and (3) Greedy maximum coverage selection. Beginning with the original video sequence $\mathcal{V}=\{\mathbf{f}_{i}\}_{i=1}^{N}$, we first perform uniform subsampling to obtain $N_{m}=128$ candidate frames $\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$. For each subsampled frame, we leverage the backbone and head of VGGT [32] to compute $\{\mathbf{E}_{i}^{m},\mathbf{K}_{i}^{m}\}_{i=1}^{N_{m}}$ and $\{\mathbf{D}_{i}^{m}\}_{i=1}^{N_{m}}$ as illustrated in the main paper. Then we reconstruct 3D point maps $\mathcal{P}_{i}^{m}$ through depth reprojection:

:::zh

我们的空间感知帧采样算法包含三个阶段：（1）场景几何预处理，（2）体素化与覆盖计算，（3）贪心最大覆盖选择。从原始视频序列 $\mathcal{V}=\{\mathbf{f}_{i}\}_{i=1}^{N}$ 出发，我们首先进行均匀子采样，得到 $N_{m}=128$ 个候选帧 $\{\mathbf{f}_{i}^{m}\}_{i=1}^{N_{m}}$。对于每个子采样帧，我们如正文所述，利用 VGGT [32] 的骨干网络和预测头计算 $\{\mathbf{E}_{i}^{m},\mathbf{K}_{i}^{m}\}_{i=1}^{N_{m}}$ 和 $\{\mathbf{D}_{i}^{m}\}_{i=1}^{N_{m}}$。随后，我们通过深度重投影重建三维点图 $\mathcal{P}_{i}^{m}$：
:::

:::bi

$$
\mathcal{P}_{i}^{m}=\mathbf{D}_{i}^{m}\cdot\mathbf{K}_{i}^{-1}[\mathbf{u}|\mathbf{v}|1]^{\top}\cdot\mathbf{E}_{i}^{-1},
$$

:::zh

$$
\mathcal{P}_{i}^{m}=\mathbf{D}_{i}^{m}\cdot\mathbf{K}_{i}^{-1}[\mathbf{u}|\mathbf{v}|1]^{\top}\cdot\mathbf{E}_{i}^{-1},
$$
:::

:::bi

where $(\mathbf{u},\mathbf{v})$ denote pixel coordinates. In practice, we also obtain a confidence value $c(p)\in[0,1]$ for each point $p\in\mathcal{P}_{i}^{m}$ from the depth head. Although VGGT [32] can also directly decode point maps from 3D dense features, we find that using depth and camera produces more accurate results.

:::zh

其中 $(\mathbf{u},\mathbf{v})$ 表示像素坐标。在实践中，我们还会从深度预测头为每个点 $p\in\mathcal{P}_{i}^{m}$ 获取一个置信度值 $c(p)\in[0,1]$。尽管 VGGT [32] 也可以直接从三维密集特征中解码点图，但我们发现使用深度和相机参数能产生更准确的结果。
:::

:::bi

The voxelization and coverage calculation process first establishes a 3D bounding box encompassing all valid scene points:

:::zh

体素化与覆盖计算过程首先建立一个包含所有有效场景点的三维边界框：
:::

:::bi

$$
\mathcal{P}_{\text{valid}}=\bigcup_{i=1}^{N_{m}}\{p\in\mathcal{P}_{i}^{m}\mid c(p)>0.1\land c(p)\geq\text{Percentile}(\{c(p)\},50\%)\}.
$$

:::zh

$$
\mathcal{P}_{\text{valid}}=\bigcup_{i=1}^{N_{m}}\{p\in\mathcal{P}_{i}^{m}\mid c(p)>0.1\land c(p)\geq\text{Percentile}(\{c(p)\},50\%)\}.
$$
:::

:::bi

We then discretize the bounding box into voxels. To handle relative scales in VGGT [32] outputs, we use an adaptive way to set the voxel size $\Delta$ to $\frac{1}{\lambda}$ of the minimum dimension of the scene’s bounding box:

:::zh

接着，我们将该边界框离散化为体素。为了处理 VGGT [32] 输出中的相对尺度，我们采用一种自适应方式，将体素大小 $\Delta$ 设为场景边界框最小边长的 $\frac{1}{\lambda}$：
:::

:::bi

$$
\Delta=\frac{1}{\lambda}\cdot\min(\max(\mathcal{P}_{\text{valid}})-\min(\mathcal{P}_{\text{valid}})),
$$

:::zh

$$
\Delta=\frac{1}{\lambda}\cdot\min(\max(\mathcal{P}_{\text{valid}})-\min(\mathcal{P}_{\text{valid}})),
$$
:::

:::annotation
实现细节里这一步很关键：前馈几何模型在无真实尺度标签下单目重建时，输出点云普遍带有全局尺度模糊，无法直接固定写死诸如 0.1 米的体素栅格边长。作者把场景有效点云包围盒的最短边均分为 20 份来自适应定标体素粒度，配合置信度分位截断滤掉飘飞噪声点，才使跨不同尺度房间的体素覆盖统计可比。
:::

:::bi

where $\lambda$ is a hyperparameter and we set it to $20$. Each frame’s voxel coverage $V(\mathbf{f}_{i}^{m})$ is then calculated by discretizing its valid points:

:::zh

其中 $\lambda$ 是一个超参数，我们将其设为 $20$。随后，通过离散化每一帧中的有效点，计算该帧的体素覆盖集合 $V(\mathbf{f}_{i}^{m})$：
:::

:::bi

$$
V(\mathbf{f}_{i}^{m})=\left\{\left\lfloor\frac{p-\min(\mathcal{P}_{\text{valid}})}{\Delta}\right\rfloor\Big|p\in\mathcal{P}_{i}^{m}\cap\mathcal{P}_{\text{valid}}\right\}.
$$

:::zh

$$
V(\mathbf{f}_{i}^{m})=\left\{\left\lfloor\frac{p-\min(\mathcal{P}_{\text{valid}})}{\Delta}\right\rfloor\Big|p\in\mathcal{P}_{i}^{m}\cap\mathcal{P}_{\text{valid}}\right\}.
$$
:::

:::bi

Finally, we can formulate frame selection as the typical maximum coverage problem [62]:

:::zh

最后，我们可以将帧选择表述为典型的最大覆盖问题 [62]：
:::

:::bi

$$
\max_{\mathcal{S}\subseteq\{1,...,N_{m}\}}\left|\bigcup_{i\in\mathcal{S}}V(\mathbf{f}_{i}^{m})\right|\quad\text{s.t.}\quad|\mathcal{S}|=N_{k},
$$

:::zh

$$
\max_{\mathcal{S}\subseteq\{1,...,N_{m}\}}\left|\bigcup_{i\in\mathcal{S}}V(\mathbf{f}_{i}^{m})\right|\quad\text{s.t.}\quad|\mathcal{S}|=N_{k},
$$
:::

:::bi

In practice, we set $N_{k}=16$ and use a greedy approach [63, 25] to iteratively select the frame that provides the maximum new coverage, which is illustrated in Algorithm 1.

:::zh

在实践中，我们设置 $N_{k}=16$，并采用贪心方法 [63, 25] 迭代地选择能够提供最大新增覆盖的帧，具体过程如算法 1 所示。
:::

:::bi

**Algorithm 1: Greedy Maximum Coverage Sampling**

**Input:** Frame voxel sets $\{V(\mathbf{f}_{i}^{m})\}_{i=1}^{N_{m}}$, target selection size $N_{k}$

**Output:** Selected frame indices $\mathcal{S}\subseteq\{1,...,N_{m}\}$

1: $\mathcal{S}\leftarrow\emptyset$ $\triangleright$ Selected frames

2: $\mathcal{C}\leftarrow\emptyset$ $\triangleright$ Covered voxels

3: $\mathcal{R}\leftarrow\{1,\dots,N_{m}\}$ $\triangleright$ Remaining candidates

4: **for** $t\leftarrow 1$ **to** $N_{k}$ **do**

5: **if** $\mathcal{R}=\emptyset$ **then**

6: **break** $\triangleright$ No remaining candidates

7: **end if**

8: $i^{*}\leftarrow\underset{i\in\mathcal{R}}{\operatorname*{argmax}}\;|V(\mathbf{f}_{i}^{m})\setminus\mathcal{C}|$ $\triangleright$ Max coverage gain

9: **if** $|V(\mathbf{f}_{i^{*}}^{m})\setminus\mathcal{C}|=0$ **then**

10: **break** $\triangleright$ No additional coverage

11: **end if**

12: $\mathcal{S}\leftarrow\mathcal{S}\cup\{i^{*}\}$ $\triangleright$ Update selection

13: $\mathcal{C}\leftarrow\mathcal{C}\cup V(\mathbf{f}_{i^{*}}^{m})$ $\triangleright$ Update covered voxels

14: $\mathcal{R}\leftarrow\mathcal{R}\setminus\{i^{*}\}$ $\triangleright$ Remove from candidates

15: **end for**

16: **return** $\mathcal{S}$

:::zh

**算法 1：贪心最大覆盖采样**

**输入：** 帧体素集合 $\{V(\mathbf{f}_{i}^{m})\}_{i=1}^{N_{m}}$，目标选择数量 $N_{k}$

**输出：** 选中的帧索引 $\mathcal{S}\subseteq\{1,...,N_{m}\}$

1: $\mathcal{S}\leftarrow\emptyset$ $\triangleright$ 已选帧

2: $\mathcal{C}\leftarrow\emptyset$ $\triangleright$ 已覆盖体素

3: $\mathcal{R}\leftarrow\{1,\dots,N_{m}\}$ $\triangleright$ 剩余候选帧

4: **for** $t\leftarrow 1$ **to** $N_{k}$ **do**

5: **if** $\mathcal{R}=\emptyset$ **then**

6: **break** $\triangleright$ 无剩余候选帧

7: **end if**

8: $i^{*}\leftarrow\underset{i\in\mathcal{R}}{\operatorname*{argmax}}\;|V(\mathbf{f}_{i}^{m})\setminus\mathcal{C}|$ $\triangleright$ 最大覆盖增益

9: **if** $|V(\mathbf{f}_{i^{*}}^{m})\setminus\mathcal{C}|=0$ **then**

10: **break** $\triangleright$ 无新增覆盖

11: **end if**

12: $\mathcal{S}\leftarrow\mathcal{S}\cup\{i^{*}\}$ $\triangleright$ 更新已选集合

13: $\mathcal{C}\leftarrow\mathcal{C}\cup V(\mathbf{f}_{i^{*}}^{m})$ $\triangleright$ 更新已覆盖体素

14: $\mathcal{R}\leftarrow\mathcal{R}\setminus\{i^{*}\}$ $\triangleright$ 从候选集中移除

15: **end for**

16: **return** $\mathcal{S}$
:::

### 特征融合细节（B.2 Details of Feature Fusion）

:::bi

Both the 2D and 3D encoders use a spatial patch size of 14. The 2D encoder further reduces the token sequence length by merging tokens spatially (2$\times$2 adjacent tokens) and temporally (every 2 consecutive frames). As a result, the 2D encoder outputs exactly one-eighth the number of tokens compared to the 3D encoder (we exclude register and camera tokens). To align these tokens, we first apply the same spatial-temporal merging strategy as used in the 2D encoder. After merging, we rearrange the tokens into sequence, ensuring the two sets of tokens are precisely aligned in both position and number. Then we project both tokens into language model’s hidden dimension with a two-layer MLP and fuse them by element-wise addition.

:::zh

2D 和 3D 编码器的空间 patch 大小均为 14。2D 编码器通过在空间上合并（2$\times$2 个相邻 token）以及在时间上合并（每 2 个连续帧）进一步缩短 token 序列长度。因此，2D 编码器输出的 token 数量恰好是 3D 编码器的八分之一（我们排除了 register token 和相机 token）。为了对齐这些 token，我们首先对 3D token 应用与 2D 编码器相同的时空合并策略。合并之后，我们将 token 重排为序列，确保两组 token 在位置和数量上都精确对齐。随后，我们通过一个两层 MLP 将两组 token 投影到语言模型的隐藏维度，并通过逐元素相加将它们融合。
:::

### 数据集构建细节（B.3 Details of Dataset Construction）

:::bi

We follow a similar approach to that used in [18] to construct the self-created part of training dataset. Specifically, the construction involves three main processes: video preprocessing, metadata computation, and QA pair generation.

:::zh

我们采用与文献 [18] 类似的方法来构建训练集中自建的部分。具体而言，构建过程主要包括三个步骤：视频预处理，元数据计算，以及问答对生成。
:::

:::bi

**Video Preprocessing.** In this stage, we extract frames from the raw ScanNet [64] scans and convert them into videos at 24 FPS with a resolution of $640\times 480$.

:::zh

**视频预处理。** 在这一阶段，我们从原始 ScanNet [64] 扫描数据中提取帧，并将其转换为帧率为 24 FPS，分辨率为 $640\times 480$ 的视频。
:::

:::bi

**Metadata Computation.** In this stage, we extract spatial and semantic metadata from raw ScanNet scans and their associated semantic annotations. First, we align each raw scene mesh using the provided axis alignment matrices and convert it to the Open3D [73] point cloud. At the room level, we compute the room size using the alpha-shape algorithm and determine the center coordinates. At the object level, we generate oriented bounding boxes (OBBs) for each valid object instance and assign semantic labels from the annotations, excluding structural elements (*e.g.,* *walls*, *floors*) and ambiguous categories (*e.g.,* *otherstructure*).
To ensure consistency across categories, we remap the original ScanNet semantic labels to a new label set based on the NYU40 classes [74, 75] (which we manually add and remove some categories to align with VSI-Bench [18]). In addition, we collect the projected 2D semantic annotation of each scene video for the appearance order task.
The final metadata for each scene includes: (1) room size and center coordinates; (2) the projected 2D semantic annotation of the scene video; (3) object instances and their OBB parameters, including rotation matrices, extents, and centers; and (4) semantic labels for each object.

:::zh

**元数据计算。** 在这一阶段，我们从原始 ScanNet 扫描数据及其关联的语义标注中提取空间与语义元数据。首先，我们使用提供的轴对齐矩阵对每个原始场景网格进行对齐，并将其转换为 Open3D [73] 点云。在房间层面，我们使用 alpha-shape 算法计算房间大小并确定中心坐标。在物体层面，我们为每个有效物体实例生成有向边界框（OBB），并从标注中分配语义标签，同时排除结构元素（例如 *walls* 和 *floors*）以及模糊类别（例如 *otherstructure*）。
为了确保类别间的一致性，我们将原始 ScanNet 语义标签重新映射到基于 NYU40 类别 [74, 75] 的新标签集上（我们在其中手动增删了部分类别，以与 VSI-Bench [18] 对齐）。此外，我们为每个场景视频收集了投影 2D 语义标注，用于出现顺序任务。
每个场景的最终元数据包括：（1）房间大小和中心坐标，（2）场景视频的投影 2D 语义标注，（3）物体实例及其 OBB 参数，包括旋转矩阵，尺寸和中心坐标，以及（4）每个物体的语义标签。
:::

:::bi

**QA Pair Generation.** Finally, we generate QA pairs of different tasks, including object counting, object size, room size, absolute distance, appearance order, relative distance, and relative direction.

:::zh

**问答对生成。** 最后，我们为不同任务生成问答对，包括物体计数，物体尺寸，房间大小，绝对距离，出现顺序，相对距离，以及相对方向。
:::

:::bi

- *Object counting (numerical)*: We first count how many times each object category appears in the scene, then randomly sample a category that appears at least twice. Question template: “How many *\<category\>*(s) are in this room?”
- *Object size (numerical)*: We randomly sample a unique object in the scene and take the longest side of its oriented bounding box (OBB) as the ground-truth length (in cm). Question template: “What is the length of the longest dimension (length, width, or height) of the *\<category\>*, measured in centimeters?”
- *Room size (numerical)*: We use the pre-computed room size (in m²) as the ground-truth value. Question template: “What is the size of this room (in square meters)?”
- *Absolute distance (numerical)*: For a pair of objects, we uniformly sample points inside each OBB and take the minimum Euclidean distance between the two point clouds as the ground-truth (in m). Question template: “Measuring from the closest point of each object, what is the direct distance between the *\<category_A\>* and the *\<category_B\>* (in meters)?”
- *Appearance Order (multiple choice)*: We calculate the first appearance timestamp of each category, which is the timestamp when its visible pixel count exceeds a predefined threshold. Using these timestamps, we generate the correct order of appearance among the categories, along with other options. Question template: What will be the first-time appearance order of the following categories in the video: *\<category_A\>*, *\<category_B\>*, *\<category_C\>*, *\<category_D\>*
- *Relative distance (multiple choice)*: We use an “anchor” object that is unique in the scene and then select four additional objects while enforcing 15-30cm separation thresholds between options. Question template: “Which of these objects (*\<category_A\>*, *\<category_B\>*, *\<category_C\>*, *\<category_D\>*) is closest to the \<anchor_category\>?”
- *Relative direction (multiple choice)*: For triple {*position*, *facing*, *query*} of unique categories, we compute the horizontal angle between the vectors $\overrightarrow{\text{position}\!\to\!\text{facing}}$ and $\overrightarrow{\text{position}\!\to\!\text{query}}$. The angle is then discretized into directional classes (easy: left/right, medium: left/right/back, hard: front-left/front-right/back-left/back-right). Question template (easy example): “If I am standing by the *\<position-category\>* and facing the *\<facing-category\>*, is the *\<query-category\>* to the left or the right?”

:::zh

- *物体计数（数值型）*：我们首先统计每个物体类别在场景中出现的次数，然后随机采样一个至少出现两次的类别。问题模板：“How many *\<category\>*(s) are in this room?”
- *物体尺寸（数值型）*：我们在场景中随机采样一个唯一存在的物体，并取其有向边界框（OBB）最长边的长度作为真值长度（单位为 cm）。问题模板：“What is the length of the longest dimension (length, width, or height) of the *\<category\>*, measured in centimeters?”
- *房间大小（数值型）*：我们使用预先计算好的房间大小（单位为 m²）作为真值。问题模板：“What is the size of this room (in square meters)?”
- *绝对距离（数值型）*：对于一对物体，我们在各自的有向边界框内部均匀采样点，并取两个点云之间的最小欧氏距离作为真值（单位为 m）。问题模板：“Measuring from the closest point of each object, what is the direct distance between the *\<category_A\>* and the *\<category_B\>* (in meters)?”
- *出现顺序（多选题）*：我们计算每个类别的首次出现时间戳，即其可见像素数量超过预设阈值时的时间戳。利用这些时间戳，我们生成类别间的正确出现顺序以及其他干扰选项。问题模板：What will be the first-time appearance order of the following categories in the video: *\<category_A\>*, *\<category_B\>*, *\<category_C\>*, *\<category_D\>*
- *相对距离（多选题）*：我们选取场景中唯一存在的一个“锚点”物体，再挑选四个其他物体，同时保证各选项之间满足 15 至 30 cm 的间隔阈值。问题模板：“Which of these objects (*\<category_A\>*, *\<category_B\>*, *\<category_C\>*, *\<category_D\>*) is closest to the \<anchor_category\>?”
- *相对方向（多选题）*：对于由唯一类别组成的三元组 {*position*, *facing*, *query*}，我们计算向量 $\overrightarrow{\text{position}\!\to\!\text{facing}}$ 与 $\overrightarrow{\text{position}\!\to\!\text{query}}$ 之间的水平夹角。随后将该角度离散化为方向类别（简单：左/右，中等：左/右/后，困难：左前/右前/左后/右后）。问题模板（简单示例）：“If I am standing by the *\<position-category\>* and facing the *\<facing-category\>*, is the *\<query-category\>* to the left or the right?”
:::

### 冷启动细节（B.4 Details of Cold Start）

:::bi

To align the model with the desired reasoning format, we perform a simple cold start for 200 steps before GRPO training. The key to this stage is the construction of a spatial reasoning dataset with chain-of-thought (CoT) annotations. The construction process is as follows:

:::zh

为了使模型对齐到期望的推理格式，我们在 GRPO 训练之前先进行 200 步的简单冷启动。这一阶段的关键在于构建一个带有思维链（CoT）标注的空间推理数据集。具体构建过程如下：
:::

:::bi

**Subset Sampling.** We begin by sampling a subset $\mathcal{D}_{0}=\{\mathcal{I}_{i}\}_{i=1}^{N_{s}}=\{\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle\}_{i=1}^{N_{s}}$ from our training dataset.

:::zh

**子集采样。** 我们首先从训练数据集中采样一个子集 $\mathcal{D}_{0}=\{\mathcal{I}_{i}\}_{i=1}^{N_{s}}=\{\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle\}_{i=1}^{N_{s}}$。
:::

:::bi

**Multi-path CoT Generation.** For each item $\mathcal{I}_{i}\in\mathcal{D}_{0}$, we utilize Qwen2.5-VL-72B [14] to generate $K$ independent reasoning processes $\hat{\mathcal{T}}_{i}^{(k)}$ and corresponding answers $\hat{\mathcal{A}}_{i}^{(k)}$. We then compute a reward $r_{i}^{(k)}=\text{Reward}(\hat{\mathcal{A}}_{i}^{(k)},\mathcal{A}_{i})$ for each reasoning-answer pair, where $\text{Reward}(\cdot,\cdot)$ is the reward function described in Sec B.5. Consequently, we obtain a set of outputs $\mathcal{O}_{i}=\{(\hat{\mathcal{T}}_{i}^{(k)},\,\hat{\mathcal{A}}_{i}^{(k)},r_{i}^{(k)})\}_{k=1}^{K}$ for each $\mathcal{I}_{i}\in\mathcal{D}_{0}$.

:::zh

**多路径 CoT 生成。** 对于每个样本 $\mathcal{I}_{i}\in\mathcal{D}_{0}$，我们利用 Qwen2.5-VL-72B [14] 生成 $K$ 个独立的推理过程 $\hat{\mathcal{T}}_{i}^{(k)}$ 及其对应的答案 $\hat{\mathcal{A}}_{i}^{(k)}$。随后，我们为每组推理与答案对计算奖励 $r_{i}^{(k)}=\text{Reward}(\hat{\mathcal{A}}_{i}^{(k)},\mathcal{A}_{i})$，其中 $\text{Reward}(\cdot,\cdot)$ 是第 B.5 节中描述的奖励函数。由此，我们为每个 $\mathcal{I}_{i}\in\mathcal{D}_{0}$ 获得一组输出 $\mathcal{O}_{i}=\{(\hat{\mathcal{T}}_{i}^{(k)},\,\hat{\mathcal{A}}_{i}^{(k)},r_{i}^{(k)})\}_{k=1}^{K}$。
:::

:::bi

**Adaptive Filtering.** Since Qwen2.5-VL-72B [14] may generate incorrect reasoning processes and answers, we apply a filtering process based on the computed rewards. While using a global reward threshold is straightforward, it often results in an imbalance across question types in the selected subset. To mitigate this, we adopt an adaptive filtering strategy. Specifically, for each item $\mathcal{I}_{i}\in\mathcal{D}_{0}$, we first keep the output with the highest reward to get
$\hat{\mathcal{O}}_{i}=\{(\hat{\mathcal{T}}_{i}^{(k^{*})},\hat{\mathcal{A}}_{i}^{(k^{*})},r_{i}^{(k^{*})})\}$ where $k^{*}=\arg\max_{k}r_{i}^{(k)}$. Let $\hat{r}_{i}=r_{i}^{(k^{*})}$ denote the maximum reward. We then categorize all items based on their question type and compute a question type-dependent threshold $\tau_{t(i)}$, where $t(i)$ denotes the type of problem $i$. The item is added into the cold start set if and only if:

:::zh

**自适应过滤。** 由于 Qwen2.5-VL-72B [14] 可能会生成错误的推理过程与答案，我们基于计算出的奖励进行过滤。虽然使用全局奖励阈值十分直观，但这往往会导致所选子集在不同题型之间出现失衡。为了缓解这一问题，我们采用自适应过滤策略。具体而言，对于每个样本 $\mathcal{I}_{i}\in\mathcal{D}_{0}$，我们首先保留奖励最高的输出，得到 $\hat{\mathcal{O}}_{i}=\{(\hat{\mathcal{T}}_{i}^{(k^{*})},\hat{\mathcal{A}}_{i}^{(k^{*})},r_{i}^{(k^{*})})\}$，其中 $k^{*}=\arg\max_{k}r_{i}^{(k)}$。令 $\hat{r}_{i}=r_{i}^{(k^{*})}$ 表示最高奖励。随后，我们根据题型对所有样本进行分类，并计算与题型相关的阈值 $\tau_{t(i)}$，其中 $t(i)$ 表示问题 $i$ 的类型。当且仅当满足以下条件时，该样本才会被加入冷启动数据集：
:::

:::bi

$$
\hat{r}_{i}\geq\tau_{t(i)}\quad\text{and}\quad\hat{r}_{i}>0,
$$

:::zh

$$
\hat{r}_{i}\geq\tau_{t(i)}\quad\text{and}\quad\hat{r}_{i}>0,
$$
:::

:::bi

where the type-dependent threshold satisfies $\tau_{t(i)}:=\text{Quantile}\big(\{\hat{r}_{j}\mid t(j)=t(i)\},0.5\big)$. This rule preserves approximately the top 50% of generations per question type while discarding degenerate (zero-reward) outputs. In practice, we set $N_{s}=5000$ and $K=3$, and finally we get 2459 items in the cold start set. We provide a pseudocode for this process in Algorithm 2.

:::zh

其中与题型相关的阈值满足 $\tau_{t(i)}:=\text{Quantile}\big(\{\hat{r}_{j}\mid t(j)=t(i)\},0.5\big)$。该规则为每种题型保留大约前 50% 的生成结果，同时丢弃退化（零奖励）的输出。在实践中，我们设置 $N_{s}=5000$ 和 $K=3$，最终在冷启动数据集中得到 2459 条样本。我们在算法 2 中给出了该过程的伪代码。
:::

:::annotation
冷启动数据构造中按题型分别取中位数奖励阈值（并强制要求奖励严格大于 0）是一个非常实用的工程技巧。如果直接按全局统一分数一刀切，格式简单，容易蒙对的多选题很容易在筛选池里占绝大多数，而数值距离估算等高难度长链推理样本会被提前洗掉，导致后续 GRPO 阶段训练分布失衡。
:::

:::bi

**Algorithm 2: Cold Start Dataset Construction**

**Input:** Original dataset $\mathcal{D}$

**Input:** Qwen2.5-VL model $M$

**Input:** Reward function $\text{Reward}(\cdot,\cdot)$

**Input:** Sample size $N_{s}$, Paths per item $K$

**Output:** Filtered dataset $\mathcal{D}_{\text{cold}}$

1: Initialize $\mathcal{D}_{0}\leftarrow\text{Sampling}(\mathcal{D},N_{s})$

2: $\mathcal{D}_{\text{cold}}\leftarrow\emptyset$

3: **for** each item $\mathcal{I}_{i}=\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle\in\mathcal{D}_{0}$ **do**

4: Generate $K$ reasoning paths: $\{\hat{\mathcal{T}}_{i}^{(k)}\}_{k=1}^{K}\leftarrow M(\mathcal{Q}_{i},\mathcal{V}_{i})$

5: Compute rewards: $r_{i}^{(k)}\leftarrow\text{Reward}(\hat{\mathcal{A}}_{i}^{(k)},\mathcal{A}_{i}),\forall k$

6: Select best path: $k^{*}\leftarrow\arg\max_{k}r_{i}^{(k)}$

7: Record $\hat{r}_{i}\leftarrow r_{i}^{(k^{*})},\hat{\mathcal{O}}_{i}\leftarrow(\hat{\mathcal{T}}_{i}^{(k^{*})},\hat{\mathcal{A}}_{i}^{(k^{*})})$

8: **end for**

9: Group items by type: $\{\mathcal{G}_{t}\}\leftarrow\text{GroupByType}(\{\hat{r}_{i}\})$

10: **for** each question type $t$ **do**

11: Compute threshold: $\tau_{t}\leftarrow\text{Quantile}(\{\hat{r}_{j}|j\in\mathcal{G}_{t}\},0.5)$

12: **end for**

13: **for** each item $\mathcal{I}_{i}\in\mathcal{D}_{0}$ **do**

14: **if** $\hat{r}_{i}\geq\tau_{t(i)}$ **and** $\hat{r}_{i}>0$ **then**

15: $\mathcal{D}_{\text{cold}}\leftarrow\mathcal{D}_{\text{cold}}\cup\{\hat{\mathcal{O}}_{i}\}$

16: **end if**

17: **end for**

18: **return** $\mathcal{D}_{\text{cold}}$

:::zh

**算法 2：冷启动数据集构建**

**输入：** 原始数据集 $\mathcal{D}$

**输入：** Qwen2.5-VL 模型 $M$

**输入：** 奖励函数 $\text{Reward}(\cdot,\cdot)$

**输入：** 采样大小 $N_{s}$，每个样本的路径数 $K$

**输出：** 过滤后的数据集 $\mathcal{D}_{\text{cold}}$

1: 初始化 $\mathcal{D}_{0}\leftarrow\text{Sampling}(\mathcal{D},N_{s})$

2: $\mathcal{D}_{\text{cold}}\leftarrow\emptyset$

3: **for** 每个样本 $\mathcal{I}_{i}=\langle\mathcal{Q}_{i},\mathcal{A}_{i},\mathcal{V}_{i},\mathcal{M}_{i}\rangle\in\mathcal{D}_{0}$ **do**

4: 生成 $K$ 条推理路径：$\{\hat{\mathcal{T}}_{i}^{(k)}\}_{k=1}^{K}\leftarrow M(\mathcal{Q}_{i},\mathcal{V}_{i})$

5: 计算奖励：$r_{i}^{(k)}\leftarrow\text{Reward}(\hat{\mathcal{A}}_{i}^{(k)},\mathcal{A}_{i}),\forall k$

6: 选择最佳路径：$k^{*}\leftarrow\arg\max_{k}r_{i}^{(k)}$

7: 记录 $\hat{r}_{i}\leftarrow r_{i}^{(k^{*})},\hat{\mathcal{O}}_{i}\leftarrow(\hat{\mathcal{T}}_{i}^{(k^{*})},\hat{\mathcal{A}}_{i}^{(k^{*})})$

8: **end for**

9: 按题型对样本分组：$\{\mathcal{G}_{t}\}\leftarrow\text{GroupByType}(\{\hat{r}_{i}\})$

10: **for** 每种题型 $t$ **do**

11: 计算阈值：$\tau_{t}\leftarrow\text{Quantile}(\{\hat{r}_{j}|j\in\mathcal{G}_{t}\},0.5)$

12: **end for**

13: **for** 每个样本 $\mathcal{I}_{i}\in\mathcal{D}_{0}$ **do**

14: **if** $\hat{r}_{i}\geq\tau_{t(i)}$ **and** $\hat{r}_{i}>0$ **then**

15: $\mathcal{D}_{\text{cold}}\leftarrow\mathcal{D}_{\text{cold}}\cup\{\hat{\mathcal{O}}_{i}\}$

16: **end if**

17: **end for**

18: **return** $\mathcal{D}_{\text{cold}}$
:::

:::figure
![Illustration of the prompts used in the SFT and GRPO stages. We use the default](./images/spatial-mllm/fig-06.svg)

Figure 6: **Illustration of the prompts used in the SFT and GRPO stages. We use the default system prompt of Qwen2.5-VL [14] (i.e.,, "You are a helpful assistant") for both stages. In the SFT stage, the user prompt consists of a question and a type template. In the GRPO stage, the user prompt includes a question, a question post string, and a type template.**

:::zh
图 6：SFT 与 GRPO 阶段提示词结构对照。两个阶段复用相同的 Qwen2.5-VL 默认系统提示词，用户输入均包含具体问题与按数值或选择题划分的题型格式模板。GRPO 阶段额外追加后缀指令 `QUESTION_POST_STRING`，强制模型先在 `<think>` 内进行空间推理，再在 `<answer>` 内给出最终答案。
:::
:::

### SFT 与 GRPO 训练细节（B.5 Details of SFT and GRPO Training）

#### 奖励计算（Reward Calculation）

:::bi

Given predicted answer $\mathcal{A}_{\text{pred}}$ and ground truth answer $\mathcal{A}_{\text{gt}}$, the reward function $\text{Reward}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})$ consists of a format reward $\mathcal{R}_{\text{fmt}}$ and a task-specific reward:

:::zh

给定预测答案 $\mathcal{A}_{\text{pred}}$ 和真值答案 $\mathcal{A}_{\text{gt}}$，奖励函数 $\text{Reward}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})$ 由格式奖励 $\mathcal{R}_{\text{fmt}}$ 和特定任务奖励组成：
:::

:::bi

$$
\text{Reward}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\lambda_{1}R_{\text{format}}+\lambda_{2}\begin{cases}\text{R}_{\text{MC}},&\text{multiple-choice}\\
\text{R}_{\text{MRA}},&\text{numerical}\\
\text{R}_{\text{Verbal}},&\text{verbal}\end{cases}
$$

:::zh

$$
\text{Reward}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\lambda_{1}R_{\text{format}}+\lambda_{2}\begin{cases}\text{R}_{\text{MC}},&\text{multiple-choice}\\
\text{R}_{\text{MRA}},&\text{numerical}\\
\text{R}_{\text{Verbal}},&\text{verbal}\end{cases}
$$
:::

:::bi

where $\lambda_{1}$ and $\lambda_{2}$ are hyperparameters, both of which are set to 1 in our implementation. For *multiple-choice questions*, we implement exact match criterion:

:::zh

其中 $\lambda_{1}$ 和 $\lambda_{2}$ 是超参数，在我们的实现中均设为 1。对于*多选题*，我们采用精确匹配准则：
:::

:::bi

$$
\text{R}_{\text{MC}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\mathbb{I}\left(\psi(\mathcal{A}_{\text{pred}})=\psi(\mathcal{A}_{\text{gt}})\right)
$$

:::zh

$$
\text{R}_{\text{MC}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\mathbb{I}\left(\psi(\mathcal{A}_{\text{pred}})=\psi(\mathcal{A}_{\text{gt}})\right)
$$
:::

:::bi

where $\psi(\cdot)$ performs answer normalization through whitespace stripping and $\mathbb{I}(\cdot)$ denotes the indicator function.
For *numerical tasks*, we compute mean relative accuracy (MRA) [18]:

:::zh

其中 $\psi(\cdot)$ 通过去除空白字符进行答案归一化，$\mathbb{I}(\cdot)$ 表示指示函数。
对于*数值型任务*，我们计算平均相对准确率（MRA）[18]：
:::

:::bi

$$
\text{R}_{\text{MRA}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\frac{1}{|\mathcal{T}|}\sum_{\tau\in\mathcal{T}}\mathbb{I}\left(\frac{|\alpha(\mathcal{A}_{\text{pred}})-\alpha(\mathcal{A}_{\text{gt}})|}{|\alpha(\mathcal{A}_{\text{gt}})|+\epsilon}<\tau\right)
$$

:::zh

$$
\text{R}_{\text{MRA}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=\frac{1}{|\mathcal{T}|}\sum_{\tau\in\mathcal{T}}\mathbb{I}\left(\frac{|\alpha(\mathcal{A}_{\text{pred}})-\alpha(\mathcal{A}_{\text{gt}})|}{|\alpha(\mathcal{A}_{\text{gt}})|+\epsilon}<\tau\right)
$$
:::

:::bi

where $\alpha(\cdot)$ normalizes numeric values, $\epsilon=10^{-8}$ prevents division by zero, and $\mathcal{T}=\{0.50,0.55,...,0.95\}$ defines accuracy thresholds.
For *verbal answer questions*, we compute a normalized similarity score using the Levenshtein ratio:

:::zh

其中 $\alpha(\cdot)$ 对数值进行归一化，$\epsilon=10^{-8}$ 用于防止除以零，而 $\mathcal{T}=\{0.50,0.55,...,0.95\}$ 定义了准确率阈值。
对于*文本回答题*，我们使用 Levenshtein 比率计算归一化相似度分数：
:::

:::bi

$$
\text{R}_{\text{Verbal}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=1-\frac{D_{\text{Lev}}(\phi(\mathcal{A}_{\text{pred}}),\phi(\mathcal{A}_{\text{gt}}))}{|\phi(\mathcal{A}_{\text{pred}})|+|\phi(\mathcal{A}_{\text{gt}})|}
$$

:::zh

$$
\text{R}_{\text{Verbal}}(\mathcal{A}_{\text{pred}},\mathcal{A}_{\text{gt}})=1-\frac{D_{\text{Lev}}(\phi(\mathcal{A}_{\text{pred}}),\phi(\mathcal{A}_{\text{gt}}))}{|\phi(\mathcal{A}_{\text{pred}})|+|\phi(\mathcal{A}_{\text{gt}})|}
$$
:::

:::bi

where $D_{\text{Lev}}$ denotes the Levenshtein edit distance, and $\phi(\cdot)$ represents the text normalization function. In practice, we use the implementation provided by the *Levenshtein* library. In addition to the format and task-specific rewards, we also incorporate a reasoning length reward following Video-R1 [12], which encourages the model to perform more thinking before generating the final answer.

:::zh

其中 $D_{\text{Lev}}$ 表示 Levenshtein 编辑距离，$\phi(\cdot)$ 表示文本归一化函数。在实践中，我们采用 *Levenshtein* 库提供的实现。除格式奖励和特定任务奖励外，我们还借鉴 Video-R1 [12] 引入了推理长度奖励，以鼓励模型在生成最终答案前进行更充分的思考。
:::

#### 其他细节（Other Details）

:::bi

Figure 6 presents the prompts used in the SFT and GRPO stages. For both stages, we adopt the default system prompt of Qwen2.5-VL [14], namely, "You are a helpful assistant." In the SFT stage, the user prompt consists of a question and a type template. In the GRPO stage, the user prompt comprises a question, a question post string, and a type template. We conduct all experiments on Intel(R) Xeon(R) Gold 6430 platform with 80G NVIDIA A800 GPUs.

:::zh

图 6 展示了在 SFT 和 GRPO 阶段使用的提示词。在两个阶段中，我们均采用 Qwen2.5-VL [14] 的默认系统提示词，即“You are a helpful assistant”。在 SFT 阶段，用户提示词由问题和题型模板组成。在 GRPO 阶段，用户提示词包含问题，问题后缀字符串，以及题型模板。所有实验均在搭载 80G NVIDIA A800 GPU 的 Intel(R) Xeon(R) Gold 6430 平台上进行。
:::

## 附录 C：补充实验（Appendix C: Additional Experiments）

### VSI-Bench 上的补充结果（C.1 Additional Results on VSI-Bench）

:::bi

We present qualitative examples of Spatial-MLLM on the VSI-Bench [18] dataset in Figures 7 to 10. As illustrated, Spatial-MLLM is capable of reasoning with visual information across different task types and producing final answers accordingly. Furthermore, it demonstrates strong abilities in self-verification and task decomposition during the reasoning process.

:::zh

我们在图 7 至图 10 中展示了 Spatial-MLLM 在 VSI-Bench [18] 数据集上的定性示例。如图所示，Spatial-MLLM 能够针对不同任务类型利用视觉信息进行推理，并据此给出最终答案。此外，它在推理过程中展现出了出色的自我验证与任务分解能力。
:::

:::bi

Table 5: Macro average scores on VSI-Bench [18] for Qwen2.5-VL [14] series and Spatial-MLLM.

| **Methods** | **Numerical Question** Obj. Cnt. | **Numerical Question** Abs. Dist. | **Numerical Question** Obj. Size | **Numerical Question** Room Size | **Multiple-Choice Question** Rel. Dist. | **Multiple-Choice Question** Rel. Dir. | **Multiple-Choice Question** Route Plan | **Multiple-Choice Question** Appr. Order | **Avg.** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Qwen2.5-VL-3B [14] | 24.3 | 24.7 | 31.7 | 22.6 | 38.3 | 42.6 | 26.3 | 21.2 | 29.0 |
| Qwen2.5-VL-7B [14] | 40.9 | 14.8 | 43.4 | 10.7 | 38.6 | 40.1 | 33.0 | 29.8 | 31.4 |
| Qwen2.5-VL-72B [14] | 25.1 | 29.3 | 57.9 | 29.4 | **41.7** | 39.3 | 23.2 | 29.0 | 34.3 |
| **Spatial-MLLM-4B** | **65.3** | **34.8** | **63.1** | **45.1** | 41.3 | **46.9** | **33.5** | **46.3** | **47.0** |

:::zh

表 5：Qwen2.5-VL [14] 系列与 Spatial-MLLM 在 VSI-Bench [18] 上的宏平均分数。

| **方法** | **数值题** 物体计数 | **数值题** 绝对距离 | **数值题** 物体尺寸 | **数值题** 房间尺寸 | **选择题** 相对距离 | **选择题** 相对方向 | **选择题** 路径规划 | **选择题** 出现顺序 | **平均** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Qwen2.5-VL-3B [14] | 24.3 | 24.7 | 31.7 | 22.6 | 38.3 | 42.6 | 26.3 | 21.2 | 29.0 |
| Qwen2.5-VL-7B [14] | 40.9 | 14.8 | 43.4 | 10.7 | 38.6 | 40.1 | 33.0 | 29.8 | 31.4 |
| Qwen2.5-VL-72B [14] | 25.1 | 29.3 | 57.9 | 29.4 | **41.7** | 39.3 | 23.2 | 29.0 | 34.3 |
| **Spatial-MLLM-4B** | **65.3** | **34.8** | **63.1** | **45.1** | 41.3 | **46.9** | **33.5** | **46.3** | **47.0** |
:::

### ScanQA 与 SQA3D 上的补充结果（C.2 Additional Results on ScanQA and SQA3D）

:::bi

We present additional evaluation results on the ScanQA [38] and SQA3D [39] benchmarks in Table 6 and Table 7. As shown, our proposed method consistently outperforms all video-input models, including LLaVA-Video-7B [12] and Oryx-34B [53], both of which incorporate spatial reasoning datasets such as ScanQA [38] during training.

:::zh

我们在表 6 和表 7 中展示了在 ScanQA [38] 与 SQA3D [39] 基准测试上的补充评测结果。如表所示，我们提出的方法始终优于所有视频输入模型，包括 LLaVA-Video-7B [12] 和 Oryx-34B [53]，而这两者在训练过程中均引入了 ScanQA [38] 等空间推理数据集。
:::

:::bi

Despite having only 4.9 billion parameters, Spatial-MLLM significantly surpasses Qwen2.5-VL-72B [14] on the ScanQA benchmark, achieving substantial gains across multiple metrics—for instance, +2.3 EM-1, +17.6 BLEU-1, and +24.9 CIDEr. Similarly, on the SQA3D benchmark, Spatial-MLLM consistently outperforms Qwen2.5-VL-72B across all question types and overall performance, including improvements of +4.2 EM-1 and +7.8 EM-R1, with notable gains in the *Is* (+15.3) and *Which* (+13.9) categories.

:::zh

尽管仅拥有 49 亿参数，Spatial-MLLM 在 ScanQA 基准测试上仍显著超越了 Qwen2.5-VL-72B [14]，在多项指标上取得了大幅提升，例如 +2.3 EM-1，+17.6 BLEU-1 和 +24.9 CIDEr。同样，在 SQA3D 基准测试上，Spatial-MLLM 在所有问题类型及整体表现上均持续优于 Qwen2.5-VL-72B，包括 +4.2 EM-1 和 +7.8 EM-R1 的提升，其中 *Is*（+15.3）和 *Which*（+13.9）类别的涨幅尤为显著。
:::

:::bi

Table 6: **Additional evaluation results on ScanQA [38] for task-specific models, 3D/2.5D input models, and video-input models. Reported metrics include EM-1, BLEU-1 to BLEU-4, ROUGE-L, METEOR, and CIDEr.**

| **Methods** | **ScanQA (val)** EM-1 | **ScanQA (val)** BLEU-1 | **ScanQA (val)** BLEU-2 | **ScanQA (val)** BLEU-3 | **ScanQA (val)** BLEU-4 | **ScanQA (val)** ROUGE-L | **ScanQA (val)** METEOR | **ScanQA (val)** CIDEr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Task-Specific Models** |  |  |  |  |  |  |  |  |
| ScanQA [38] | 21.1 | 30.2 | 20.4 | 15.1 | 10.1 | 33.3 | 13.1 | 64.9 |
| 3D-Vista [71] | 22.4 | - | - | - | 10.4 | 35.7 | 13.9 | 69.6 |
| **3D/2.5D-Input Models** |  |  |  |  |  |  |  |  |
| 3D-LLM [48] | 20.5 | 39.3 | 25.2 | 18.4 | 12.0 | 35.7 | 14.5 | 69.4 |
| LL3DA [23] | – | – | – | – | 13.5 | 37.3 | 15.9 | 76.8 |
| Chat-Scene [22] | 21.6 | 43.2 | 29.1 | 20.6 | 14.3 | 41.6 | 18.0 | 87.7 |
| 3D-LLaVA [21] | - | - | - | - | 17.1 | 43.1 | 18.4 | 92.6 |
| Video-3D LLM [25] | 30.1 | 47.1 | 31.7 | 22.8 | 16.2 | 49.0 | 19.8 | 102.1 |
| **Video-Input Models** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 21.9 | 26.4 | 16.2 | 11.9 | 7.5 | 33.2 | 12.2 | 62.7 |
| Qwen2.5-VL-7B [14] | 23.3 | 26.2 | 17.7 | 13.0 | 9.6 | 34.2 | 12.7 | 64.9 |
| Qwen2.5-VL-72B [14] | 24.0 | 26.8 | 17.8 | 14.6 | 12.0 | 35.2 | 13.0 | 66.9 |
| LLaVA-Video-7B [12] | – | 39.7 | 26.6 | 9.3 | 3.1 | 44.6 | 17.7 | 88.7 |
| Oryx-34B [53] | – | 38.0 | 24.6 | – | – | 37.3 | 15.0 | 72.3 |
| **Spatial-MLLM-4B** | 26.3 | 44.4 | 28.8 | 21.0 | 14.8 | 45.0 | 18.4 | 91.8 |

:::zh

表 6：**特定任务模型，3D/2.5D 输入模型与视频输入模型在 ScanQA [38] 上的补充评测结果。报告的指标包括 EM-1，BLEU-1 至 BLEU-4，ROUGE-L，METEOR 和 CIDEr。**

| **方法** | **ScanQA (val)** EM-1 | **ScanQA (val)** BLEU-1 | **ScanQA (val)** BLEU-2 | **ScanQA (val)** BLEU-3 | **ScanQA (val)** BLEU-4 | **ScanQA (val)** ROUGE-L | **ScanQA (val)** METEOR | **ScanQA (val)** CIDEr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **特定任务模型** |  |  |  |  |  |  |  |  |
| ScanQA [38] | 21.1 | 30.2 | 20.4 | 15.1 | 10.1 | 33.3 | 13.1 | 64.9 |
| 3D-Vista [71] | 22.4 | - | - | - | 10.4 | 35.7 | 13.9 | 69.6 |
| **3D/2.5D 输入模型** |  |  |  |  |  |  |  |  |
| 3D-LLM [48] | 20.5 | 39.3 | 25.2 | 18.4 | 12.0 | 35.7 | 14.5 | 69.4 |
| LL3DA [23] | – | – | – | – | 13.5 | 37.3 | 15.9 | 76.8 |
| Chat-Scene [22] | 21.6 | 43.2 | 29.1 | 20.6 | 14.3 | 41.6 | 18.0 | 87.7 |
| 3D-LLaVA [21] | - | - | - | - | 17.1 | 43.1 | 18.4 | 92.6 |
| Video-3D LLM [25] | 30.1 | 47.1 | 31.7 | 22.8 | 16.2 | 49.0 | 19.8 | 102.1 |
| **视频输入模型** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 21.9 | 26.4 | 16.2 | 11.9 | 7.5 | 33.2 | 12.2 | 62.7 |
| Qwen2.5-VL-7B [14] | 23.3 | 26.2 | 17.7 | 13.0 | 9.6 | 34.2 | 12.7 | 64.9 |
| Qwen2.5-VL-72B [14] | 24.0 | 26.8 | 17.8 | 14.6 | 12.0 | 35.2 | 13.0 | 66.9 |
| LLaVA-Video-7B [12] | – | 39.7 | 26.6 | 9.3 | 3.1 | 44.6 | 17.7 | 88.7 |
| Oryx-34B [53] | – | 38.0 | 24.6 | – | – | 37.3 | 15.0 | 72.3 |
| **Spatial-MLLM-4B** | 26.3 | 44.4 | 28.8 | 21.0 | 14.8 | 45.0 | 18.4 | 91.8 |
:::

:::bi

Table 7: **Additional evaluation results on SQA3D [39] for task-specific models, 3D/2.5D input models, and video-input models. In addition to the average EM-1 and EM-R1 across all questions, we also report the average EM-1 for different question types, including What, Is, How, Can, Which, and Others.**

| **Methods** | **SQA3D (test)** What | **SQA3D (test)** Is | **SQA3D (test)** How | **SQA3D (test)** Can | **SQA3D (test)** Which | **SQA3D (test)** Others | **SQA3D (test)** Avg. (EM-1) | **SQA3D (test)** Avg. (EM-R1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Task-Specific Models** |  |  |  |  |  |  |  |  |
| SQA3D [39] | 31.6 | 63.8 | 46.0 | 69.5 | 43.9 | 45.3 | 46.6 | - |
| 3D-Vista [71] | 34.8 | 63.3 | 45.4 | 69.8 | 47.2 | 48.1 | 48.5 | - |
| **3D/2.5D-Input Models** |  |  |  |  |  |  |  |  |
| Scene-LLM [49] | 40.9 | 69.1 | 45.0 | 70.8 | 47.2 | 52.3 | 54.2 | - |
| Chat-Scene [22] | 45.4 | 67.0 | 52.0 | 69.5 | 49.9 | 55.0 | 54.6 | 57.5 |
| Video-3D LLM [25] | 51.1 | 72.4 | 55.5 | 69.8 | 51.3 | 56.0 | 58.6 | - |
| **Video-Input Models** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 34.8 | 52.1 | 39.8 | 52.7 | 45.6 | 47.0 | 43.4 | 45.9 |
| Qwen2.5-VL-7B [14] | 39.7 | 56.6 | 41.1 | 55.9 | 47.6 | 47.2 | 46.5 | 49.8 |
| Qwen2.5-VL-72B [14] | 41.7 | 56.3 | 41.5 | 55.6 | 44.5 | 48.0 | 47.0 | 50.9 |
| LLaVA-Video-7B [12] | 42.7 | 56.3 | 47.5 | 55.3 | 50.1 | 47.2 | 48.5 | - |
| **Spatial-MLLM-4B** | 45.9 | 71.6 | 55.1 | 69.5 | 52.0 | 53.0 | 55.9 | 58.7 |

:::zh

表 7：**特定任务模型，3D/2.5D 输入模型与视频输入模型在 SQA3D [39] 上的补充评测结果。除全部问题的平均 EM-1 和 EM-R1 外，我们还报告了不同问题类型的平均 EM-1，包括 What，Is，How，Can，Which 和其他（Others）。**

| **方法** | **SQA3D (test)** What | **SQA3D (test)** Is | **SQA3D (test)** How | **SQA3D (test)** Can | **SQA3D (test)** Which | **SQA3D (test)** 其他 | **SQA3D (test)** 平均（EM-1） | **SQA3D (test)** 平均（EM-R1） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **特定任务模型** |  |  |  |  |  |  |  |  |
| SQA3D [39] | 31.6 | 63.8 | 46.0 | 69.5 | 43.9 | 45.3 | 46.6 | - |
| 3D-Vista [71] | 34.8 | 63.3 | 45.4 | 69.8 | 47.2 | 48.1 | 48.5 | - |
| **3D/2.5D 输入模型** |  |  |  |  |  |  |  |  |
| Scene-LLM [49] | 40.9 | 69.1 | 45.0 | 70.8 | 47.2 | 52.3 | 54.2 | - |
| Chat-Scene [22] | 45.4 | 67.0 | 52.0 | 69.5 | 49.9 | 55.0 | 54.6 | 57.5 |
| Video-3D LLM [25] | 51.1 | 72.4 | 55.5 | 69.8 | 51.3 | 56.0 | 58.6 | - |
| **视频输入模型** |  |  |  |  |  |  |  |  |
| Qwen2.5-VL-3B [14] | 34.8 | 52.1 | 39.8 | 52.7 | 45.6 | 47.0 | 43.4 | 45.9 |
| Qwen2.5-VL-7B [14] | 39.7 | 56.6 | 41.1 | 55.9 | 47.6 | 47.2 | 46.5 | 49.8 |
| Qwen2.5-VL-72B [14] | 41.7 | 56.3 | 41.5 | 55.6 | 44.5 | 48.0 | 47.0 | 50.9 |
| LLaVA-Video-7B [12] | 42.7 | 56.3 | 47.5 | 55.3 | 50.1 | 47.2 | 48.5 | - |
| **Spatial-MLLM-4B** | 45.9 | 71.6 | 55.1 | 69.5 | 52.0 | 53.0 | 55.9 | 58.7 |
:::

:::annotation
看 SQA3D 各子题型的拆解数据（表 7），Spatial-MLLM 相比 72B 体积的 Qwen2.5-VL-72B 涨幅最大的是存在与属性判断 Is（+15.3），实体指代辨析 Which（+13.9）以及数量方式问答 How（+13.6），刚好对应论文强调的“不依赖外挂传感器也能完成具身场景定位与自我中心环境推理”。
:::

:::figure
![Qualitative example on VSI-Bench 18 .](./images/spatial-mllm/fig-07.png)

Figure 7: **Qualitative example on VSI-Bench [18].**

:::zh
图 7：VSI-Bench 物体计数定性示例（椅子数量）。模型在 `<think>` 中分区域排查客厅视频帧（厨房区吧凳，客厅沙发与餐桌旁木椅），排除非目标家具干扰后准确统计并输出 `<answer>2</answer>`。
:::
:::

:::figure
![Qualitative example on VSI-Bench 18 .](./images/spatial-mllm/fig-08.png)

Figure 8: **Qualitative example on VSI-Bench [18].**

:::zh
图 8：VSI-Bench 物体计数定性示例（沙发数量）。面对多个角度重复出现的客厅座椅视频，Spatial-MLLM 在思维链中按外观特征和位置区分出靠窗，壁炉旁，书架旁与左侧单人沙发共四组实例并复核无遗漏，最终正确回答 `4`。
:::
:::

:::figure
![Qualitative example on VSI-Bench 18 .](./images/spatial-mllm/fig-09.png)

Figure 9: **Qualitative example on VSI-Bench [18].**

:::zh
图 9：VSI-Bench 相对方向推理定性示例（以站在沙发旁面朝炉灶为参考系判断电视方位）。模型根据厨房操作台与客厅墙面的三维布局，校准人站立并转身面朝炉灶后的自我中心左右关系，确认电视位于右侧并选出正确选项 `B`。
:::
:::

:::figure
![Qualitative example on VSI-Bench 18 .](./images/spatial-mllm/fig-10.png)

Figure 10: **Qualitative example on VSI-Bench [18].**

:::zh
图 10：VSI-Bench 首次出现顺序推理定性示例。模型按视频从卫生间进入卧室再到客厅的动线转场，在思考链中依次定位马桶，篮子，枕头和电视四类物体首次入镜的时序，最终得出正确排序选项 `D`。
:::
:::
