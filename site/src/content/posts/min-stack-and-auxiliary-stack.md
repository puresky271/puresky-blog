---
title: '辅助栈与最小栈：如何让栈在 O(1) 内记住历史极值'
description: '以力扣 155 最小栈为切入点，拆解辅助栈如何用空间换取可回退的前缀状态，完整实现同步与压缩两种辅助栈，并深入对比单栈差值编码与旧值内联两种无辅助栈做法。'
pubDate: 2026-12-13
category: technology
tags: ['栈', '队列', '方法论']
series: '线性结构笔记'
seriesOrder: 7
subcategory: 'data-structures'
leetcodeSlugs: ['min-stack']
---

标准栈只答应你做好三件事：往栈顶放元素 `push`，从栈顶拿走元素 `pop`，以及偷看栈顶 `top`。这三个操作全都是严格 $O(1)$ 的。

现在加一条新需求，也就是经典的 [力扣 155. 最小栈](https://leetcode.cn/problems/min-stack/)：在保留原有操作的前提下，再提供一个 `getMin()` 接口，要求**同样在 $O(1)$ 时间内返回当前栈中的最小元素**。

刚看到这题时，几乎所有人的第一反应都是：“这还不简单，我在类里多加一个整型变量 `minVal`，每次 `push(x)` 时更新成 `min(minVal, x)`，查 `getMin()` 直接返回它不就行了？”

这套想法在只进不出的时候完全成立，可只要调一次 `pop()` 就会立刻穿帮。

假设我们依次压入 `-2`，`0`，`-3`。此时 `minVal` 是 `-3`。接着调用一次 `pop()` 把栈顶的 `-3` 弹出去，问题来了：**现在栈里剩下的元素是 `-2` 和 `0`，新的最小值 `-2` 该去哪找？** 原来存着 `-2` 的那个 `minVal` 变量早在 `-3` 进来时就被覆盖掉了。如果手里只有一个普通栈和一个标量，你只能把栈里剩下的元素全翻一遍，时间复杂度瞬间退化成 $O(n)$。

为什么维护一个“栈内总和”或“栈内异或和”只需要一个变量，维护“栈内最小值”却不行？

答案藏在运算本身的性质里。加法和异或都是**可逆运算**：知道总和是 $S$，弹走栈顶元素 $x$ 后，旧总和必然是 $S - x$，信息一点没丢。可 `min(a, b)` 是典型的**不可逆（多对一）运算**。只知道 `min(oldMin, -3) = -3` 和被弹出的 `-3`，你最多只知道 `oldMin >= -3`，根本反推不出 `oldMin` 到底是 `-2`，`0` 还是 `999`。

**凡是在状态更新时会丢掉历史信息的不可逆运算，想在回退时 $O(1)$ 复原，就必须把丢掉的信息提前记下来。** 围绕“记在哪”和“怎么记”，最小栈引出了数据结构里非常重要的一种设计范式，也就是**辅助栈**，同时也衍生出了几种巧妙的**无辅助栈单栈编码**。下面我们一层层把它们全部拆透。

## 一，辅助栈思想的本质：同生命周期的前缀状态快照

先别急着背代码，想清楚一个更底层的问题：**为什么给栈配一个辅助栈就能 $O(1)$ 维护最小值，如果把容器换成支持任意位置删除的数组，辅助栈就立刻失灵？**

根源在于栈的 **LIFO（后进先出）** 约束带来了一条极其珍贵的性质，可以叫它**前缀不变性**。

只要元素 $a_k$ 还在栈里没有被弹出，压在它底下的所有元素 $[a_1, a_2, \dots, a_{k-1}]$ 就永远不可能发生变化。没人能从栈底抽走一个数，也没人能往栈中间插一个数。这意味着，当栈增长到第 $k$ 层时，整个栈的最小值完全只由前缀 $[a_1, \dots, a_k]$ 决定，而且满足一个简单的递推关系：

$$m_k = \min(m_{k-1}, a_k)$$

反过来看出栈也是一样。当第 $k$ 层元素被弹出时，栈瞬间退回到第 $k - 1$ 层对应的那个历史前缀 $[a_1, \dots, a_{k-1}]$，它对应的最小值依然是当初算好的 $m_{k-1}$，纹丝未动。

于是辅助栈的本质就浮出水面了：**它不是为了这道题硬凑出来的“第二个栈”，而是与主栈共享同一套生命周期的“历史状态快照栈”。** 主栈每往上长一格，辅助栈就同步拍一张当前前缀状态的快照压进去，主栈每往回退一格，辅助栈就撕掉最上面那张快照，瞬间露出上一刻的完整现场。

<svg viewBox="0 0 860 366" width="100%" role="img" aria-label="同步辅助栈的前缀不变性示意图：左侧状态 A 中主栈从底到顶依次压入 -2，0，-3，辅助栈同步压入对应前缀最小值 -2，-2，-3，getMin 返回 -3，右侧状态 B 中执行 pop 将两个栈顶的 -3 同步向上弹出，辅助栈新栈顶立刻露出上一层历史最小值 -2" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="ms1-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="ms1-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="ms1-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="ms1-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">同步辅助栈：每一层都存着“截至当前层”的前缀最小值快照</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<line x1="498" y1="58" x2="498" y2="354" style="stroke:var(--line);stroke-width:1"/>
<!-- 左侧：状态 A -->
<text x="16" y="76" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">① 状态 A：依次 push(-2)，push(0)，push(-3)</text>
<text x="16" y="96" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">主栈每压入一层，辅助栈同步压入当前前缀最小值</text>
<!-- 层号微标 -->
<rect x="16" y="161" width="38" height="22" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="35" y="176" text-anchor="middle" font-size="11" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">k=3</text>
<rect x="16" y="209" width="38" height="22" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="35" y="224" text-anchor="middle" font-size="11" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">k=2</text>
<rect x="16" y="257" width="38" height="22" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="35" y="272" text-anchor="middle" font-size="11" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">k=1</text>
<!-- dataStack 槽井 -->
<text x="110" y="136" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">dataStack</text>
<path d="M 68 146 L 68 290 Q 68 298 76 298 L 144 298 Q 152 298 152 290 L 152 146" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="76" y="154" width="68" height="36" rx="7" style="fill:color-mix(in oklab, var(--danger) 12%, var(--surface));stroke:var(--danger);stroke-width:1.6"/>
<text x="110" y="177" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">-3</text>
<rect x="76" y="202" width="68" height="36" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="110" y="225" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="76" y="250" width="68" height="36" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="110" y="273" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<!-- 同层映射箭头与算式 -->
<text x="210" y="170" text-anchor="middle" font-size="10.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">min(-2, -3)</text>
<line x1="158" y1="178" x2="262" y2="178" style="stroke:var(--accent);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#ms1-acc)"/>
<text x="210" y="218" text-anchor="middle" font-size="10.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">min(-2, 0)</text>
<line x1="158" y1="226" x2="262" y2="226" style="stroke:currentColor;opacity:0.45;stroke-width:1.5" stroke-dasharray="4 3" marker-end="url(#ms1-cur)"/>
<text x="210" y="266" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">首个元素</text>
<line x1="158" y1="274" x2="262" y2="274" style="stroke:currentColor;opacity:0.45;stroke-width:1.5" stroke-dasharray="4 3" marker-end="url(#ms1-cur)"/>
<!-- minStack 槽井 -->
<text x="312" y="136" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">minStack</text>
<path d="M 270 146 L 270 290 Q 270 298 278 298 L 346 298 Q 354 298 354 290 L 354 146" fill="none" style="stroke:var(--accent);stroke-width:1.8" stroke-linecap="round"/>
<rect x="278" y="154" width="68" height="36" rx="7" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.5"/>
<text x="312" y="177" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-3</text>
<rect x="278" y="202" width="68" height="36" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="312" y="225" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<rect x="278" y="250" width="68" height="36" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="312" y="273" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<!-- getMin 指针微标 -->
<line x1="384" y1="172" x2="358" y2="172" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ms1-acc)"/>
<rect x="384" y="152" width="94" height="40" rx="8" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/>
<text x="431" y="168" text-anchor="middle" font-size="11" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">getMin()</text>
<text x="431" y="185" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">-3</text>
<text x="248" y="344" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">两栈高度始终相等，第 k 格存前缀 [a1 .. ak] 的最小值</text>
<!-- 右侧：状态 B -->
<text x="518" y="76" text-anchor="start" font-size="13" font-weight="600" style="fill:var(--success)">② 状态 B：pop() 双栈同步弹顶</text>
<text x="518" y="96" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">撕掉第 3 层快照，立刻露出上一层历史极值</text>
<!-- dataStack 弹出与槽井 -->
<rect x="542" y="122" width="68" height="32" rx="7" style="fill:none;stroke:var(--danger);stroke-width:1.6" stroke-dasharray="4 3"/>
<text x="576" y="143" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">-3</text>
<line x1="576" y1="184" x2="576" y2="158" style="stroke:var(--danger);stroke-width:1.8" marker-end="url(#ms1-dng)"/>
<path d="M 534 186 L 534 290 Q 534 298 542 298 L 610 298 Q 618 298 618 290 L 618 186" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="542" y="202" width="68" height="36" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="576" y="225" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="542" y="250" width="68" height="36" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="576" y="273" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<text x="576" y="318" text-anchor="middle" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">dataStack</text>
<!-- minStack 弹出与槽井 -->
<rect x="662" y="122" width="68" height="32" rx="7" style="fill:none;stroke:var(--danger);stroke-width:1.6" stroke-dasharray="4 3"/>
<text x="696" y="143" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">-3</text>
<line x1="696" y1="184" x2="696" y2="158" style="stroke:var(--danger);stroke-width:1.8" marker-end="url(#ms1-dng)"/>
<path d="M 654 186 L 654 290 Q 654 298 662 298 L 730 298 Q 738 298 738 290 L 738 186" fill="none" style="stroke:var(--success);stroke-width:1.8" stroke-linecap="round"/>
<rect x="662" y="202" width="68" height="36" rx="7" style="fill:var(--success);stroke:var(--success);stroke-width:1.5"/>
<text x="696" y="225" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-2</text>
<rect x="662" y="250" width="68" height="36" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="696" y="273" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<text x="696" y="318" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">minStack</text>
<!-- 回退后 getMin 指针微标 -->
<line x1="762" y1="220" x2="742" y2="220" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ms1-suc)"/>
<rect x="762" y="200" width="86" height="40" rx="8" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/>
<text x="805" y="216" text-anchor="middle" font-size="11" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">getMin()</text>
<text x="805" y="233" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">-2</text>
<text x="679" y="344" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--success)">O(1) 瞬间露出旧极值：getMin() = -2</text>
</svg>

### 先厘清一个常见混淆：辅助栈不是单调栈

初学者学完最小栈之后，很容易把它和刷题常见的“单调栈”混为一谈，尤其是看到后面“压缩版辅助栈”里元素从底到顶非严格递减时，更容易产生错觉。两者其实干的完全不是一回事：

- **单调栈**：新元素入栈时，如果破坏了单调性，会**主动弹出并丢弃**栈顶那些不再有用的老元素。它的典型用途是找每个元素左右两侧第一个更大或更小的邻居（比如每日温度，柱状图最大矩形）。
- **辅助栈**：新元素入栈时**绝不弹掉**历史记录，只在主栈真正执行 `pop()` 时才跟着退栈。它维护的是“主栈每一个历史前缀对应的状态快照”。

认清这一层区别以后，辅助栈这一套设计思路会变得非常通透。下面我们就从最直白的版本开始，一路把最小栈的辅助栈实现打磨到位。

## 二，最小栈的三种辅助栈实现演进

### 1. 同步辅助栈：最稳妥的标准解法

同步辅助栈的规则简单到只需要记住两句话：

1. **`push(x)`**：`dataStack` 压入 `x`，同时 `minStack` 压入 `min(x, minStack.top())`。如果 `minStack` 为空，就直接压入 `x`。
2. **`pop()`**：`dataStack` 和 `minStack` 无条件同时弹栈。

这种写法维护着一个铁打的不变式：**任意时刻 `dataStack.size() == minStack.size()`，且 `minStack.top()` 一定等于当前主栈的最小值。** 因为没有任何分支判断，`pop()`，`top()`，`getMin()` 全都是干脆利落的一两行代码，几乎不可能写错。

:::tabs
```cpp
#include <algorithm>
#include <stack>
using namespace std;

class MinStack {
private:
    stack<int> dataStack;
    stack<int> minStack;

public:
    MinStack() {}

    void push(int val) {
        dataStack.push(val);
        // 辅助栈同步压入“截至当前层”的前缀最小值
        if (minStack.empty()) {
            minStack.push(val);
        } else {
            minStack.push(min(val, minStack.top()));
        }
    }

    void pop() {
        dataStack.pop();
        minStack.pop();
    }

    int top() {
        return dataStack.top();
    }

    int getMin() {
        return minStack.top();
    }
};
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class MinStack {
    private final Deque<Integer> dataStack;
    private final Deque<Integer> minStack;

    public MinStack() {
        dataStack = new ArrayDeque<>();
        minStack = new ArrayDeque<>();
    }

    public void push(int val) {
        dataStack.push(val);
        // 辅助栈同步压入“截至当前层”的前缀最小值
        if (minStack.isEmpty()) {
            minStack.push(val);
        } else {
            minStack.push(Math.min(val, minStack.peek()));
        }
    }

    public void pop() {
        dataStack.pop();
        minStack.pop();
    }

    public int top() {
        return dataStack.peek();
    }

    public int getMin() {
        return minStack.peek();
    }
}
```

```python
class MinStack:
    def __init__(self) -> None:
        self.data_stack: list[int] = []
        self.min_stack: list[int] = []

    def push(self, val: int) -> None:
        self.data_stack.append(val)
        # 辅助栈同步压入“截至当前层”的前缀最小值
        if not self.min_stack:
            self.min_stack.append(val)
        else:
            self.min_stack.append(min(val, self.min_stack[-1]))

    def pop(self) -> None:
        self.data_stack.pop()
        self.min_stack.pop()

    def top(self) -> int:
        return self.data_stack[-1]

    def getMin(self) -> int:
        return self.min_stack[-1]
```
:::

> [!NOTE]
> **关于哨兵初始值的小细节**
> 有些题解喜欢在构造函数里先往 `minStack` 压一个 `INT_MAX` 当哨兵，从而省掉 `push` 里的判空分支。在 C++ 和 Java 里这么写其实有个边界隐患：如果 `val` 恰好是 32 位最大值 `2147483647`，或者你在其它题目里还要兼顾 `empty()` 判断，多出来的这个哨兵反而容易引入理解负担。直接判空一次分支极轻，且天然覆盖全值域 `[-2^31, 2^31 - 1]`。

### 2. 非同步（压缩）辅助栈：去掉重复快照与两个经典暗坑

回头看前面同步辅助栈图解里 `minStack` 的内容：当我们依次压入 `-2`，`0`，`5`，`8`，`10` 时，同步辅助栈里会堆出一整排一模一样的 `[-2, -2, -2, -2, -2]`。只要新进来的元素比当前最小值大，它压根改变不了最小值，以后弹出它时最小值也不会变。

既然如此，完全可以对辅助栈做一次“游程压缩”：

- **`push(x)`**：只有当 `minStack` 为空，或者 **`x <= minStack.top()`** 时，才把 `x` 压进 `minStack`。
- **`pop()`**：先弹出 `dataStack` 栈顶元素 `x`，只有当 **`x == minStack.top()`** 时，才跟着弹掉 `minStack` 的栈顶。

这样做之后，如果输入序列大致递增或随机分布，辅助栈往往只占很少的空间。当然，如果输入是严格递减序列（比如 `10, 9, 8, ..., 1`），每个数都会刷新最小值，所以最坏空间复杂度仍然是 $O(n)$。

不过这套压缩写法藏着两个面试里极容易翻车的暗坑。第一个是**判断条件必须是 `<=` 而不能写成 `<`**。我们把同步版和压缩版放在同一组带重复最小值的序列 `[-2, 0, -2, 3, -3]` 上跑一遍，立刻就能看明白为什么少一个等号就会出事故：

<svg viewBox="0 0 860 392" width="100%" role="img" aria-label="同步辅助栈与压缩辅助栈对比以及重复最小值压栈条件的反例演示：依次压入 -2，0，-2，3，-3，左侧同步辅助栈高度为 5，中间正确压缩辅助栈在第二个 -2 入栈时满足小于等于条件也入栈，高度为 3，连续弹出 -3，3，-2 后仍保留底层的 -2，右侧错误写法用严格小于导致只存了一个 -2，同样连弹三次后辅助栈被误弹空而崩溃" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">输入 [-2, 0, -2, 3, -3]：同步辅助栈 vs 压缩辅助栈（为何必须用 &lt;=）</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<line x1="300" y1="58" x2="300" y2="380" style="stroke:var(--line);stroke-width:1"/>
<line x1="580" y1="58" x2="580" y2="380" style="stroke:var(--line);stroke-width:1"/>
<!-- 第一列：同步辅助栈 -->
<text x="150" y="76" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">① 同步辅助栈（5 格）</text>
<text x="86" y="104" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">data</text>
<text x="212" y="104" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">minStack</text>
<path d="M 48 114 L 48 284 Q 48 292 56 292 L 116 292 Q 124 292 124 284 L 124 114" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<path d="M 174 114 L 174 284 Q 174 292 182 292 L 242 292 Q 250 292 250 284 L 250 114" fill="none" style="stroke:var(--accent);stroke-width:1.8" stroke-linecap="round"/>
<!-- 5 层 data -->
<rect x="55" y="122" width="62" height="28" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="86" y="141" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-3</text>
<rect x="55" y="155" width="62" height="28" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="86" y="174" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">3</text>
<rect x="55" y="188" width="62" height="28" rx="6" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.6"/>
<text x="86" y="207" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-2</text>
<rect x="55" y="221" width="62" height="28" rx="6" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="86" y="240" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="55" y="254" width="62" height="28" rx="6" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.6"/>
<text x="86" y="273" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-2</text>
<!-- 5 层 minStack -->
<rect x="181" y="122" width="62" height="28" rx="6" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.5"/>
<text x="212" y="141" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-3</text>
<rect x="181" y="155" width="62" height="28" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="212" y="174" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<rect x="181" y="188" width="62" height="28" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="212" y="207" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<rect x="181" y="221" width="62" height="28" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="212" y="240" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<rect x="181" y="254" width="62" height="28" rx="6" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="212" y="273" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<text x="150" y="324" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">0 和 3 也抄写了重复的 -2</text>
<text x="150" y="346" text-anchor="middle" font-size="12" font-weight="600" style="fill:currentColor">连弹 3 次后：两栈均剩 2 格</text>
<text x="150" y="368" text-anchor="middle" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">getMin() = -2</text>
<!-- 第二列：正确压缩版 -->
<text x="440" y="76" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--success)">② 正确压缩：x &lt;= top</text>
<text x="440" y="104" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">minStack（仅 3 格）</text>
<path d="M 362 130 L 362 284 Q 362 292 370 292 L 510 292 Q 518 292 518 284 L 518 130" fill="none" style="stroke:var(--success);stroke-width:1.8" stroke-linecap="round"/>
<rect x="370" y="168" width="140" height="34" rx="7" style="fill:var(--success);stroke:var(--success);stroke-width:1.5"/>
<text x="440" y="190" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-3</text>
<rect x="370" y="208" width="140" height="34" rx="7" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.6"/>
<text x="412" y="230" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-2</text>
<rect x="448" y="215" width="54" height="20" rx="10" style="fill:color-mix(in oklab, var(--warning) 24%, var(--surface))"/>
<text x="475" y="229" text-anchor="middle" font-size="10" font-weight="600" style="fill:var(--warning)">第 2 个</text>
<rect x="370" y="248" width="140" height="34" rx="7" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.6"/>
<text x="412" y="270" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-2</text>
<rect x="448" y="255" width="54" height="20" rx="10" style="fill:color-mix(in oklab, var(--warning) 24%, var(--surface))"/>
<text x="475" y="269" text-anchor="middle" font-size="10" font-weight="600" style="fill:var(--warning)">第 1 个</text>
<text x="440" y="324" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">连弹 -3，3，-2 后：</text>
<text x="440" y="346" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--success)">底层的 -2 完好保留</text>
<text x="440" y="368" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">minStack = [-2] ✓</text>
<!-- 第三列：错误压缩版 -->
<text x="720" y="76" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--danger)">③ 错误写法：x &lt; top</text>
<text x="720" y="104" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">minStack（漏掉 1 格）</text>
<path d="M 642 130 L 642 284 Q 642 292 650 292 L 790 292 Q 798 292 798 284 L 798 130" fill="none" style="stroke:var(--danger);stroke-width:1.8" stroke-linecap="round"/>
<rect x="650" y="208" width="140" height="34" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="720" y="230" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-3</text>
<rect x="650" y="248" width="140" height="34" rx="7" style="fill:color-mix(in oklab, var(--danger) 14%, var(--surface));stroke:var(--danger);stroke-width:1.6"/>
<text x="692" y="270" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">-2</text>
<rect x="728" y="255" width="54" height="20" rx="10" style="fill:color-mix(in oklab, var(--danger) 20%, var(--surface))"/>
<text x="755" y="269" text-anchor="middle" font-size="10" font-weight="600" style="fill:var(--danger)">仅 1 个</text>
<text x="720" y="324" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">连弹 -3，3，-2 后：</text>
<text x="720" y="346" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--danger)">唯一的 -2 被提前弹走</text>
<text x="720" y="368" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">minStack = [] 崩溃 ✗</text>
</svg>

> [!WARNING]
> **Java 写压缩辅助栈时的隐形杀手：`==` 还是 `.equals()`？**
> 在 Java 里，`Deque<Integer>` 装的是装箱对象 `Integer`。如果你在 `pop()` 里写成 `if (dataStack.pop() == minStack.peek())`，小数字（`-128` 到 `127`）因为落进 `IntegerCache` 常量池里全能跑通，一旦测试数据塞进来一个 `512`，两个 `Integer` 对象的引用地址不同，`==` 就会返回 `false`，辅助栈漏弹直接出错！解决办法只有两种：用 `.equals()` 比较对象值，或者先把其中一方拆箱成基本类型 `int` 再用 `==`。

下面是完整通过全值域测试的压缩辅助栈实现：

:::tabs
```cpp
#include <stack>
using namespace std;

class MinStack {
private:
    stack<int> dataStack;
    stack<int> minStack;

public:
    MinStack() {}

    void push(int val) {
        dataStack.push(val);
        // 必须是 <=，否则遇到重复最小值会在出栈时少弹或多弹
        if (minStack.empty() || val <= minStack.top()) {
            minStack.push(val);
        }
    }

    void pop() {
        int removed = dataStack.top();
        dataStack.pop();
        if (removed == minStack.top()) {
            minStack.pop();
        }
    }

    int top() {
        return dataStack.top();
    }

    int getMin() {
        return minStack.top();
    }
};
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class MinStack {
    private final Deque<Integer> dataStack;
    private final Deque<Integer> minStack;

    public MinStack() {
        dataStack = new ArrayDeque<>();
        minStack = new ArrayDeque<>();
    }

    public void push(int val) {
        dataStack.push(val);
        // 必须是 <=，确保重复最小值成对进出
        if (minStack.isEmpty() || val <= minStack.peek()) {
            minStack.push(val);
        }
    }

    public void pop() {
        // 先拆箱成 int，彻底规避 Integer 缓存区之外的 == 引用比较陷阱
        int removed = dataStack.pop();
        if (removed == minStack.peek()) {
            minStack.pop();
        }
    }

    public int top() {
        return dataStack.peek();
    }

    public int getMin() {
        return minStack.peek();
    }
}
```

```python
class MinStack:
    def __init__(self) -> None:
        self.data_stack: list[int] = []
        self.min_stack: list[int] = []

    def push(self, val: int) -> None:
        self.data_stack.append(val)
        # 必须是 <=，保证重复最小值都能各自对应一次 pop
        if not self.min_stack or val <= self.min_stack[-1]:
            self.min_stack.append(val)

    def pop(self) -> None:
        removed = self.data_stack.pop()
        if removed == self.min_stack[-1]:
            self.min_stack.pop()

    def top(self) -> int:
        return self.data_stack[-1]

    def getMin(self) -> int:
        return self.min_stack[-1]
```
:::

静态对照看完之后，不妨在下面亲自单步跑一遍。默认载入的就是刚才那组带重复最小值 `-2` 的序列，重点观察连续两次 `push(-2)` 与后续 `pop()` 时两个栈怎么配合。你也可以点顶部的模式按钮切换到同步辅助栈或两种单栈做法，或者改写操作序列重新演示：

:::animation min-stack
mode: compressed
ops: push(-2) push(0) push(-2) push(-3) getMin pop top getMin pop pop getMin
:::

### 3. 节点捆绑：把两个栈合并成一个增强栈

既然同步辅助栈里两个栈的高度永远一模一样，从数据结构设计的角度看，还有一个非常自然的变体：**直接把“元素值”和“截至当前层的最小值”打包成二元组 `(val, curMin)`，塞进同一个栈里**，或者在手写链表栈时，给每个节点多挂一个 `minVal` 字段。

它和同步辅助栈在**逻辑上完全等价**（依然是空间换前缀快照），但在工程实现上有两处额外好处：

- **不可能发生双栈不同步**：入栈出栈天然是原子的一步，不会出现改了主栈忘了改辅助栈的疏漏。
- **更好的缓存局部性**：C++ 的 `vector<pair<int, int>>` 或 `stack<pair<int, int>>` 只维护一块连续底层缓冲区，相比同时维护两个独立栈，减少了内存分配次数和缓存行跳转。

:::tabs
```cpp
#include <algorithm>
#include <stack>
#include <utility>
using namespace std;

class MinStack {
private:
    // pair.first 存元素原值，pair.second 存截至该层的前缀最小值
    stack<pair<int, int>> st;

public:
    MinStack() {}

    void push(int val) {
        int curMin = st.empty() ? val : min(val, st.top().second);
        st.emplace(val, curMin);
    }

    void pop() {
        st.pop();
    }

    int top() {
        return st.top().first;
    }

    int getMin() {
        return st.top().second;
    }
};
```

```java
class MinStack {
    // 自定义链表节点，把数据值与前缀最小值直接增强到节点内部
    private static class Node {
        final int val;
        final int min;
        final Node next;

        Node(int val, int min, Node next) {
            this.val = val;
            this.min = min;
            this.next = next;
        }
    }

    private Node head;

    public MinStack() {
        head = null;
    }

    public void push(int val) {
        int curMin = (head == null) ? val : Math.min(val, head.min);
        head = new Node(val, curMin, head);
    }

    public void pop() {
        head = head.next;
    }

    public int top() {
        return head.val;
    }

    public int getMin() {
        return head.min;
    }
}
```

```python
class MinStack:
    def __init__(self) -> None:
        # 栈内每一项都是 (元素原值, 截至当前层的最小值)
        self.st: list[tuple[int, int]] = []

    def push(self, val: int) -> None:
        cur_min = val if not self.st else min(val, self.st[-1][1])
        self.st.append((val, cur_min))

    def pop(self) -> None:
        self.st.pop()

    def top(self) -> int:
        return self.st[-1][0]

    def getMin(self) -> int:
        return self.st[-1][1]
```
:::

注意 Java 这版特意展示了**自定义单链表节点增强**的写法：不需要依赖任何标准库容器，每次 `push` 都在链表头部挂一个新节点，把“栈顶”直接对应到 `head`。这其实已经触及了《算法导论》里“数据结构扩张（Augmenting Data Structures）”的核心思路，只不过扩张的对象从红黑树换成了最简单的链栈。

## 三，不用辅助栈行不行？两种单栈进阶做法

面试官往往会在你写出辅助栈之后，顺手追问一句：**“如果我只允许你开一个普通栈，不再允许额外开辟辅助栈，能实现最小栈吗？”**

当然可以。这里介绍两种思路截然不同的无辅助栈方案：一种是利用数学变换把旧最小值“编码”进栈格里的**单栈差值法**，另一种是不做算术编码，直接把旧最小值顺手塞进同一条栈里的**单栈内联备份法**。

### 做法一：单栈差值编码（额外辅助空间 $O(1)$）

先回到文章开头那个死结：为什么只用一个变量 `minVal` 会丢信息？因为新来的元素 `x` 比旧最小值 `oldMin` 小时，我们把 `minVal` 改写成了 `x`，于是 `oldMin` 没地方存了。

可是停下来仔细看一眼此时内存里已经有的东西：**既然 `x` 已经一字不差地存进了 `minVal` 变量里，那主栈栈顶那个格子其实已经不用再存一遍 `x` 了！**

那个空出来的格子，刚好可以拿来存一个**差值**：

$$\text{diff} = x - \text{oldMin}$$

奇迹就在这个差值的正负号里诞生了。每次往栈里压入新元素 `x` 时（假设栈非空，更新前的最小值是 `oldMin`），我们把 `diff = x - oldMin` 压入栈中，立刻会出现两种截然分开的情况：

1. **`diff >= 0`（说明 `x >= oldMin`）**：新元素没有刷新最小值，`minVal` 保持不变。将来读栈顶原值时，直接算 `minVal + diff` 就能还原出 `x`，弹掉它时 `minVal` 也不用动。
2. **`diff < 0`（说明 `x < oldMin`）**：新元素成了新的最小值，立刻更新 `minVal = x`。此时栈顶存着一个**负数** `diff = newMin - oldMin`：
   - 调 `top()` 时，一眼看到栈顶 `diff < 0`，立刻明白“当前栈顶元素就是刷新最小值那个人”，原值直接就是 `minVal`！
   - 调 `pop()` 时，一眼看到栈顶 `diff < 0`，立刻明白“弹走它以后必须恢复旧最小值”，用初中代数移项一步还原：

$$\text{oldMin} = \text{newMin} - \text{diff} = \text{minVal} - \text{diff}$$

当栈本来为空，压入第一个元素 `x` 时，令 `minVal = x` 并压入 `diff = 0`。按照上面 `diff >= 0` 的规则，`top()` 算出来是 `minVal + 0 = x`，完全自洽。

我们顺着 `push(-2)`，`push(0)`，`push(-3)`，`pop()` 走一遍完整推演，感受一下这个正负号编码有多严密：

<svg viewBox="0 0 860 444" width="100%" role="img" aria-label="单栈差值编码法的四步推演：按操作算式，minVal 寄存器，水平单栈 diffStack 与解码状态四列对齐展示，第一步 push(-2) 设 minVal 为 -2 并压入差值 0，第二步 push(0) 压入非负差值 +2，minVal 保持 -2，第三步 push(-3) 算得负差值 -1 并压入，同时将 minVal 更新为 -3，第四步 pop() 弹出负差值 -1，按 oldMin 等于 -3 减去 -1 等于 -2 无损还原旧最小值" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="ms3-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">单栈差值编码：用 diff 的正负号区分“普通元素”与“旧最小值密文”</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 列头 -->
<text x="16" y="72" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">操作与差值算式</text>
<text x="284" y="72" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">minVal 寄存器</text>
<text x="472" y="72" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">单栈 diffStack（底 → 顶）</text>
<text x="644" y="72" text-anchor="start" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">解码与状态说明</text>
<line x1="0" y1="86" x2="860" y2="86" style="stroke:var(--line);stroke-width:1"/>
<!-- 第 1 步 -->
<text x="16" y="121" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">① push(-2)（空栈）</text>
<text x="16" y="145" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">minVal = -2, push(0)</text>
<rect x="240" y="111" width="88" height="38" rx="8" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="284" y="135" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">-2</text>
<path d="M 582 108 L 368 108 Q 362 108 362 114 L 362 146 Q 362 152 368 152 L 582 152" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="370" y="114" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="399" y="135" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<text x="644" y="121" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">首元素差值记为 0</text>
<text x="644" y="145" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">原值 = -2 + 0 = -2</text>
<line x1="0" y1="174" x2="860" y2="174" style="stroke:var(--line);stroke-width:1"/>
<!-- 第 2 步 -->
<text x="16" y="209" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">② push(0)</text>
<text x="16" y="233" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">diff = 0 - (-2) = +2</text>
<rect x="240" y="199" width="88" height="38" rx="8" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5"/>
<text x="284" y="223" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">-2</text>
<path d="M 582 196 L 368 196 Q 362 196 362 202 L 362 234 Q 362 240 368 240 L 582 240" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="370" y="202" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="399" y="223" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="436" y="202" width="58" height="32" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="465" y="223" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">+2</text>
<text x="644" y="209" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">diff &gt;= 0，minVal 不变</text>
<text x="644" y="233" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">原值 = -2 + 2 = 0</text>
<line x1="0" y1="262" x2="860" y2="262" style="stroke:var(--line);stroke-width:1"/>
<!-- 第 3 步 -->
<text x="16" y="297" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">③ push(-3)（刷新极值）</text>
<text x="16" y="321" text-anchor="start" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">diff = -3 - (-2) = -1</text>
<rect x="240" y="287" width="88" height="38" rx="8" style="fill:var(--warning);stroke:var(--warning);stroke-width:1.5"/>
<text x="284" y="311" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-3</text>
<path d="M 582 284 L 368 284 Q 362 284 362 290 L 362 322 Q 362 328 368 328 L 582 328" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="370" y="290" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="399" y="311" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="436" y="290" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="465" y="311" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">+2</text>
<rect x="502" y="290" width="58" height="32" rx="7" style="fill:color-mix(in oklab, var(--warning) 20%, var(--surface));stroke:var(--warning);stroke-width:1.6"/>
<text x="531" y="311" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-1</text>
<text x="644" y="297" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--warning)">负差值暗藏旧 minVal</text>
<text x="644" y="321" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">top() 直接返回 -3</text>
<line x1="0" y1="350" x2="860" y2="350" style="stroke:var(--line);stroke-width:1"/>
<!-- 第 4 步 -->
<text x="16" y="385" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">④ pop()（弹出 -1）</text>
<text x="16" y="409" text-anchor="start" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">oldMin = -3 - (-1) = -2</text>
<rect x="240" y="375" width="88" height="38" rx="8" style="fill:var(--success);stroke:var(--success);stroke-width:1.5"/>
<text x="284" y="399" text-anchor="middle" font-size="13.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-2</text>
<path d="M 582 372 L 368 372 Q 362 372 362 378 L 362 410 Q 362 416 368 416 L 582 416" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<rect x="370" y="378" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="399" y="399" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<rect x="436" y="378" width="58" height="32" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="465" y="399" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">+2</text>
<rect x="522" y="378" width="52" height="32" rx="7" style="fill:none;stroke:var(--danger);stroke-width:1.6" stroke-dasharray="4 3"/>
<text x="548" y="399" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--danger)">-1</text>
<line x1="578" y1="394" x2="612" y2="394" style="stroke:var(--danger);stroke-width:1.8" marker-end="url(#ms3-dng)"/>
<text x="644" y="385" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--success)">无损恢复 minVal = -2</text>
<text x="644" y="409" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">新 top() = -2 + 2 = 0</text>
</svg>

> [!WARNING]
> **差值编码法最致命的坑：32 位有符号整数溢出**
> 力扣 155 题的数据范围明确写着 `-2^31 <= val <= 2^31 - 1`。假设先 `push(2147483647)`，再 `push(-2147483648)`，此时计算差值 `diff = -2147483648 - 2147483647 = -4294967295`。这个结果远远超出 32 位 `int` 能表示的范围！在 C++ 里这会触发有符号整数溢出的未定义行为，在 Java 里则会直接回绕成一个正数，把原本该更新 `minVal` 的分支全盘毁掉。
>
> 所以在 C++ 里必须用 `long long`（`int64_t`），在 Java 里必须用 `long` 来保存差值和 `minVal`（Python 整数默认任意精度，不会溢出）。

:::tabs
```cpp
#include <stack>
using namespace std;

class MinStack {
private:
    // 必须用 long long 存差值，防止 val - minVal 在 32 位边界溢出
    stack<long long> diffStack;
    long long minVal = 0;

public:
    MinStack() {}

    void push(int val) {
        if (diffStack.empty()) {
            diffStack.push(0);
            minVal = val;
        } else {
            long long diff = static_cast<long long>(val) - minVal;
            diffStack.push(diff);
            if (diff < 0) {
                minVal = val;
            }
        }
    }

    void pop() {
        long long diff = diffStack.top();
        diffStack.pop();
        // 差值为负，说明刚才弹出的元素刷新过最小值，据此反推旧最小值
        if (diff < 0) {
            minVal = minVal - diff;
        }
    }

    int top() {
        long long diff = diffStack.top();
        // 差值为负时，当前元素本身就是 minVal，否则原值为 minVal + diff
        if (diff < 0) {
            return static_cast<int>(minVal);
        }
        return static_cast<int>(minVal + diff);
    }

    int getMin() {
        return static_cast<int>(minVal);
    }
};
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class MinStack {
    // 必须用 long 存差值，防止 val - minVal 在 32 位边界溢出
    private final Deque<Long> diffStack;
    private long minVal;

    public MinStack() {
        diffStack = new ArrayDeque<>();
        minVal = 0L;
    }

    public void push(int val) {
        if (diffStack.isEmpty()) {
            diffStack.push(0L);
            minVal = val;
        } else {
            long diff = (long) val - minVal;
            diffStack.push(diff);
            if (diff < 0) {
                minVal = val;
            }
        }
    }

    public void pop() {
        long diff = diffStack.pop();
        // 差值为负说明弹出的元素曾刷新最小值，反推恢复旧最小值
        if (diff < 0) {
            minVal = minVal - diff;
        }
    }

    public int top() {
        long diff = diffStack.peek();
        if (diff < 0) {
            return (int) minVal;
        }
        return (int) (minVal + diff);
    }

    public int getMin() {
        return (int) minVal;
    }
}
```

```python
class MinStack:
    def __init__(self) -> None:
        # Python 整数支持任意精度，差值运算不会发生 32 位溢出
        self.diff_stack: list[int] = []
        self.min_val: int = 0

    def push(self, val: int) -> None:
        if not self.diff_stack:
            self.diff_stack.append(0)
            self.min_val = val
        else:
            diff = val - self.min_val
            self.diff_stack.append(diff)
            if diff < 0:
                self.min_val = val

    def pop(self) -> None:
        diff = self.diff_stack.pop()
        if diff < 0:
            self.min_val = self.min_val - diff

    def top(self) -> int:
        diff = self.diff_stack[-1]
        if diff < 0:
            return self.min_val
        return self.min_val + diff

    def getMin(self) -> int:
        return self.min_val
```
:::

#### 一个很少被点破的真相：差值法真的更省内存吗？

很多文章把单栈差值编码称作“$O(1)$ 空间终极优化”。从渐进复杂度定义来说，它确实没有开辟第二个栈，**额外辅助空间**是 $O(1)$（总空间仍然是存储 $n$ 个元素的 $O(n)$）。

可一旦落到真实计算机内存里算字节账，结果会让你笑出来：

- 同步辅助栈在 C++ 里存两个 `int`，每个元素占用 `4 + 4 = 8` 字节。
- 单栈差值编码为了防 32 位溢出，把单格宽度从 32 位 `int` 扩成了 64 位 `long long`，每个元素同样占用 **`8` 字节**！

也就是说，在定长整数语言里，**你省掉的那一倍“栈数量”，原封不动地赔给了“单格位宽”**。信息论没有免费午餐：两个跨越 $2^{32}$ 范围的整数相减，差值范围接近 $2^{33}$，本身就需要 33 位信息（1 位符号加 32 位绝对值），在字节对齐的硬件上只能向上取整到 64 位。差值法真正的价值不在于省了几兆内存，而在于它漂亮地演示了**如何通过可逆编码把丢失的状态藏进原有存储槽里**。

### 做法二：单栈内联备份法（无第二栈，也无溢出烦恼）

既然差值法既有溢出心智负担，又没真省下字节，那有没有一种同样只用**一个 32 位整型栈**，完全不做加减运算，也不怕任何溢出的写法？

把压缩辅助栈往里折一层就得到了：**每当新元素 `val <= minVal` 时，先把旧的 `minVal` 压进主栈垫在下面，更新 `minVal = val`，再把新元素 `val` 压上去。**

换句话说，我们把原本属于辅助栈的备份槽，直接**内联插队**塞进了主栈里。

来看看 `pop()` 时怎么解包：先弹出栈顶 `removed`。如果 `removed == minVal`，就说明刚刚离场的这位在当年入栈时刷新过最小值，它脚底下紧贴着的那一格**必定是当时垫进去的旧 `minVal`**，顺手再弹一次就能无损复原！

这里有一个精巧的边界设计：把 `minVal` 初始化成 `INT_MAX`（Python 用 `math.inf`）。那么即使栈一开始是空的，压入任意 32 位整数 `x` 时都满足 `x <= INT_MAX`，所以第一个元素底下会自动垫一个 `INT_MAX` 哨兵。将来栈被弹空时，最后一个元素离开会顺手把那个哨兵弹出来并把 `minVal` 复原回 `INT_MAX`，哪怕接下来往已经弹空的栈里继续 `push` 新元素，整套状态机依然严丝合缝，连 `push(INT_MAX)` 都能完美处理！

<svg viewBox="0 0 860 332" width="100%" role="img" aria-label="单栈内联备份法示意图：水平单栈从栈底到栈顶交替存放真实元素与带虚线框的旧最小值备份槽，依次 push(-2)，push(0)，push(-3) 后五个槽位依次为备份 INT_MAX，元素 -2，元素 0，备份 -2，元素 -3，右侧寄存器 minVal 指向 -3，下方红色联弹括号标出执行 pop 弹走 -3 时因等于 minVal 连带弹出脚下紧邻的备份槽 -2 来恢复 minVal" style="max-width:860px;height:auto;margin:1.4rem auto;display:block">
<defs>
<marker id="ms4-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">单栈内联备份：刷新最小值前，把旧 minVal 直接垫在新元素脚底下</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<!-- 图例行 -->
<rect x="16" y="60" width="16" height="16" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="40" y="72.5" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">真实元素</text>
<rect x="116" y="60" width="16" height="16" rx="4" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.5" stroke-dasharray="3 2"/>
<text x="140" y="72.5" text-anchor="start" font-size="11.5" style="fill:var(--warning)">旧 minVal 备份槽（仅在 val &lt;= minVal 时压入）</text>
<!-- 栈底与栈顶标注 -->
<text x="88" y="108" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">栈底</text>
<text x="608" y="108" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--accent)">栈顶（top）</text>
<!-- 水平单栈外框 -->
<path d="M 678 118 L 24 118 Q 16 118 16 126 L 16 190 Q 16 198 24 198 L 678 198" fill="none" style="stroke:var(--line-strong);stroke-width:1.8" stroke-linecap="round"/>
<!-- 槽位 1：INT_MAX 备份 -->
<rect x="28" y="126" width="120" height="64" rx="8" style="fill:color-mix(in oklab, var(--warning) 13%, var(--surface));stroke:var(--warning);stroke-width:1.5" stroke-dasharray="4 3"/>
<text x="88" y="142" text-anchor="middle" font-size="10" font-weight="600" style="fill:var(--warning)">备份槽</text>
<text x="88" y="162" text-anchor="middle" font-size="13" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">INT_MAX</text>
<text x="88" y="180" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">初始旧 min</text>
<!-- 槽位 2：-2 -->
<rect x="158" y="126" width="120" height="64" rx="8" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="218" y="158" text-anchor="middle" font-size="15" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">-2</text>
<text x="218" y="179" text-anchor="middle" font-size="10.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">push(-2)</text>
<!-- 槽位 3：0 -->
<rect x="288" y="126" width="120" height="64" rx="8" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.5"/>
<text x="348" y="158" text-anchor="middle" font-size="15" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">0</text>
<text x="348" y="179" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">push(0) 不备份</text>
<!-- 槽位 4：-2 备份 -->
<rect x="418" y="126" width="120" height="64" rx="8" style="fill:color-mix(in oklab, var(--warning) 18%, var(--surface));stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3"/>
<text x="478" y="142" text-anchor="middle" font-size="10" font-weight="600" style="fill:var(--warning)">备份槽</text>
<text x="478" y="162" text-anchor="middle" font-size="14" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">-2</text>
<text x="478" y="180" text-anchor="middle" font-size="10" style="fill:var(--warning)">垫底旧 min</text>
<!-- 槽位 5：-3（当前栈顶） -->
<rect x="548" y="126" width="120" height="64" rx="8" style="fill:var(--accent);stroke:var(--accent);stroke-width:1.5"/>
<text x="608" y="158" text-anchor="middle" font-size="15" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg)">-3</text>
<text x="608" y="179" text-anchor="middle" font-size="10.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent-fg);opacity:0.9">push(-3)</text>
<!-- 右侧 minVal 寄存器 -->
<line x1="684" y1="158" x2="720" y2="158" style="stroke:var(--accent);stroke-width:1.8" stroke-dasharray="4 3" marker-end="url(#ms4-acc)"/>
<rect x="726" y="126" width="118" height="64" rx="10" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.6"/>
<text x="785" y="148" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">minVal</text>
<text x="785" y="174" text-anchor="middle" font-size="16" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">-3</text>
<!-- 下方红色联弹括号 -->
<path d="M 422 208 L 422 222 L 664 222 L 664 208" fill="none" style="stroke:var(--danger);stroke-width:1.8" stroke-linecap="round"/>
<line x1="543" y1="222" x2="543" y2="234" style="stroke:var(--danger);stroke-width:1.8" stroke-linecap="round"/>
<text x="543" y="254" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--danger)">pop() 弹走 -3 发现等于 minVal，连带弹出脚下备份 -2 复原</text>
<!-- 底部总结 -->
<line x1="0" y1="282" x2="860" y2="282" style="stroke:var(--line);stroke-width:1"/>
<text x="430" y="312" text-anchor="middle" font-size="12" style="fill:var(--fg-muted)">本质等价于把压缩辅助栈交错塞进主栈：纯 32 位 int 零溢出，最坏占 2n 格（递减序列）</text>
</svg>

:::tabs
```cpp
#include <climits>
#include <stack>
using namespace std;

class MinStack {
private:
    stack<int> st;
    int minVal = INT_MAX;

public:
    MinStack() {}

    void push(int val) {
        // 遇到不大于当前最小值的新元素，先把旧 minVal 压栈垫底
        if (val <= minVal) {
            st.push(minVal);
            minVal = val;
        }
        st.push(val);
    }

    void pop() {
        int removed = st.top();
        st.pop();
        // 如果弹走的是当前最小值，紧挨在下面的必定是它的前任最小值
        if (removed == minVal) {
            minVal = st.top();
            st.pop();
        }
    }

    int top() {
        return st.top();
    }

    int getMin() {
        return minVal;
    }
};
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class MinStack {
    private final Deque<Integer> st;
    private int minVal;

    public MinStack() {
        st = new ArrayDeque<>();
        minVal = Integer.MAX_VALUE;
    }

    public void push(int val) {
        // 遇到不大于当前最小值的新元素，先把旧 minVal 压栈垫底
        if (val <= minVal) {
            st.push(minVal);
            minVal = val;
        }
        st.push(val);
    }

    public void pop() {
        int removed = st.pop();
        // 如果弹走的是当前最小值，紧挨在下面的必定是它的前任最小值
        if (removed == minVal) {
            minVal = st.pop();
        }
    }

    public int top() {
        return st.peek();
    }

    public int getMin() {
        return minVal;
    }
}
```

```python
import math


class MinStack:
    def __init__(self) -> None:
        self.st: list[int | float] = []
        self.min_val: int | float = math.inf

    def push(self, val: int) -> None:
        # 遇到不大于当前最小值的新元素，先把旧 min_val 压栈垫底
        if val <= self.min_val:
            self.st.append(self.min_val)
            self.min_val = val
        self.st.append(val)

    def pop(self) -> None:
        removed = self.st.pop()
        # 如果弹走的是当前最小值，紧挨在下面的必定是它的前任最小值
        if removed == self.min_val:
            self.min_val = self.st.pop()

    def top(self) -> int:
        return int(self.st[-1])

    def getMin(self) -> int:
        return int(self.min_val)
```
:::

下面把交互演示切到**单栈差值编码**模式，重点观察 `push(-3)` 写入负差值 `-1` 以及 `pop()` 按 `oldMin = -3 - (-1) = -2` 瞬间复原的过程。你也可以一键切到“单栈内联”观察虚线备份槽的垫底与连弹，甚至把序列改成 `push(2147483647) push(-2147483648) pop` 亲眼触发 32 位差值溢出的提醒：

:::animation min-stack
mode: diff
ops: push(-2) push(0) push(-3) getMin pop top getMin
:::

## 四，五种实现横向对照与工程选型

把五种实现摆进同一张表，直接对照它们在时间，空间，字节账和坑点上的取舍：

| 实现方式 | 底层容器 | 所有操作时间复杂度 | 额外辅助空间 | 真实字节估算（C++，存 $n$ 个 `int`） | 主要坑点与注意点 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 同步辅助栈 | 2 个 `int` 栈 | 全 $O(1)$ | $O(n)$ | 稳定 $8n$ 字节 | 几乎无坑，最直观 |
| 压缩辅助栈 | 2 个 `int` 栈 | 全 $O(1)$ | 最坏 $O(n)$，平均更小 | $4n \sim 8n$ 字节 | 入栈必须 `<=`，Java 防 `Integer ==` |
| 节点捆绑 / 二元组单栈 | 1 个 `pair` 栈或链栈 | 全 $O(1)$ | $O(n)$ | 稳定 $8n$ 字节（连续内存） | 与同步辅助栈同构，缓存友好 |
| 单栈差值编码 | 1 个 `long long` 栈 + 1 变量 | 全 $O(1)$ | $O(1)$ | 稳定 $8n$ 字节 | 必须用 64 位防溢出，逻辑偏绕 |
| 单栈内联备份 | 1 个 `int` 栈 + 1 变量 | 全 $O(1)$ | 最坏 $O(n)$，平均更小 | $4n \sim 8n$ 字节 | 栈内混存备份，不可直接遍历原序列 |

如果放到真实工程或面试现场，选型建议很直接：

- **日常工程与常规面试首选**：**同步辅助栈**或**二元组单栈**。逻辑一眼看穿，不依赖值域假设，也不用操心整数溢出或对象装箱，而且在 C++ 里占用的总字节数和 64 位差值法一模一样。
- **数据明显偏向递增或随机且想省空间**：选**压缩辅助栈**或**单栈内联备份**，两者都能把非极值元素的额外开销省下来。
- **面试官明确追问“只给 $O(1)$ 额外空间怎么做”**：端出**单栈差值编码**，写完之后顺口点出“为了防 `INT_MIN - INT_MAX` 溢出必须扩成 64 位，实际上按字节算并不比双 `int` 栈省空间”。这一句反身补充，往往比单纯背出公式更有说服力。

## 五，跳出 155 题：辅助栈思想还能走多远？

回过头来看，最小栈只是辅助栈思想的一张入场券。以后遇到任何线性容器设计题，只需要拿下面三个问题对照一下：

1. **修改是否只发生在容器一端？**（满足 LIFO 或可拆成 LIFO，前缀就不会被中途破坏）
2. **目标查询量能否由前缀一步递推出来？**（即存在 $S_k = f(S_{k-1}, a_k)$）
3. **聚合运算 $f$ 是否不可逆？**（如果可逆，像求和或异或，一个变量就够，只有不可逆才需要辅助栈留底）

只要三条全中，辅助栈思想就能直接套上去，而且能一路长出许多更强的结构：

1. **任意不可逆前缀聚合栈**：把 `min` 换成 `max` 就是最大栈，换成 `gcd` 就是 $O(1)$ 查栈内最大公约数的栈，换成按位或 `|` 或按位与 `&` 同样成立。它们的共同特点都是不可逆且满足结合律。
2. **用两个最小栈拼出“最小队列”（MinQueue）**：把“双栈实现队列”里的输入栈 `inStack` 和输出栈 `outStack` 各自升级成一个最小栈。入队照样 $O(1)$ 压进 `inStack`，出队照样在 `outStack` 空时批量倒腾，均摊 $O(1)$，而整个队列的最小值直接就是两个栈最小值的较小者（若其中一个栈为空，取非空栈的最小值即可），严格 $O(1)$！更妙的是，把其中的 `min` 换成 `gcd` 或矩阵乘法，就能在均摊 $O(1)$ 内解决**任意满足结合律的滑动窗口聚合问题**（比如滑动窗口最大公约数），这甚至是经典单调队列都做不到的。
3. **软件工程里的状态回退栈**：文本编辑器的撤销和重做历史，深度优先搜索（DFS）和回溯算法里的状态快照栈，以及编译器进入退出代码块时的作用域符号表，底层玩的都是同一件事：顺着栈顶前进时压入当前状态，顺着栈顶回退时弹出快照复原现场。

从这个角度再回头看力扣 155 题，它考的从来不只是背下两行 `minStack.push` 代码，而是让你第一次亲手体会到：**当一个运算不可逆时，LIFO 结构天然赋予了我们“用并行快照换 $O(1)$ 时光倒流”的能力。**
