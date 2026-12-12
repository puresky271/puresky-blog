---
title: '力扣解题笔记：从数组去重到链表去重，哈希表到底帮了什么忙？'
description: '面试题 02.01 移除重复节点。为什么 stable_sort 能过两组样例，却连一条没有重复节点的链表都可能做错？用同一组数图解数组回填和链表改链，再拿掉哈希表，用两重循环原地去重。附 Java 和 C++ 实现。'
pubDate: 2026-12-12
category: algorithms
tags: ['链表', '数组', '哈希表', '双指针', '排序稳定性']
draft: true
subcategory: 'linked-lists-trees'
leetcodeSlugs: ['remove-duplicate-node-lcci']
---

我第一版代码用上了 `stable_sort`。写完才发现，这道题要把我的代码卡掉，甚至用不着一个重复节点。

给我一条 `3 → 1` 就够了。

[面试题 02.01 移除重复节点](https://leetcode.cn/problems/remove-duplicate-node-lcci/description/) 给的是一条**未排序**的单链表。同一个值如果出现了好几次，只留下第一次出现的那个节点。那这条链表根本不用动，原样返回就行了。我的代码倒好，勤勤恳恳地把它排成了 `1 → 3`。

偏偏题目给的两组样例，`[1, 2, 3, 3, 2, 1]` 和 `[1, 1, 1, 1, 2]`，去重完刚好都是升序。拿这两组数去试，还真看不出来哪里有问题。

## 稳定排序到底稳定了谁

之前写过一篇[将你的链表复制到数组里面](/posts/post-20261115/)，当时拿来做回文链表和排序链表都挺顺手。这次我也照搬了过来。先把每个节点的 `val` 存进 `temp`，排个序让相同的数挨在一起，再用快慢指针把每组的第一个数写到数组前面，最后按这个顺序建一条新链表。

这里面有两件事很容易混在一起。**每组留哪个节点？留下来的节点又该怎么排？**

拿 `3 → 1 → 3 → 3 → 2 → 1` 来试试。给六个节点从左到右编上 A 到 F 的号。比如 A 和 C 里装的都是 3，但它们是内存里两个不同的节点。图里右下角的字母只用来认节点，排序时只比较数字。

<svg viewBox="0 0 480 268" width="100%" role="img" aria-label="原顺序为 A3 B1 C3 D3 E2 F1。按数字稳定排序后为 B1 F1 E2 A3 C3 D3。每组取第一个会得到 B E A，题目要 A B E。" style="max-width:522px;height:auto;margin:1.5em auto;display:block">
<defs>
<g id="rd-s-A"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">A</tspan></text></g>
<g id="rd-s-B"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">B</tspan></text></g>
<g id="rd-s-C"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">C</tspan></text></g>
<g id="rd-s-D"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">D</tspan></text></g>
<g id="rd-s-E"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">2<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">E</tspan></text></g>
<g id="rd-s-F"><rect x="-23" y="-20" width="46" height="40" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.65"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">F</tspan></text></g>
</defs>
<text x="113" y="41" text-anchor="end" font-size="17" font-weight="600" style="fill:var(--fg-muted)">原顺序</text>
<use href="#rd-s-A" x="155" y="35"/><use href="#rd-s-B" x="212" y="35"/><use href="#rd-s-C" x="269" y="35"/><use href="#rd-s-D" x="326" y="35"/><use href="#rd-s-E" x="383" y="35"/><use href="#rd-s-F" x="440" y="35"/>
<text x="113" y="102" text-anchor="end" font-size="17" font-weight="600" style="fill:var(--fg-muted)">稳定排序后</text>
<use href="#rd-s-B" x="155" y="96"/><use href="#rd-s-F" x="212" y="96"/><use href="#rd-s-E" x="269" y="96"/><use href="#rd-s-A" x="326" y="96"/><use href="#rd-s-C" x="383" y="96"/><use href="#rd-s-D" x="440" y="96"/>
<path d="M12 134L468 134" fill="none" style="stroke:var(--line);stroke-width:1.3"/>
<text x="113" y="178" text-anchor="end" font-size="17" font-weight="600" style="fill:var(--fg-muted)">排序后去重</text>
<use href="#rd-s-B" x="155" y="172"/><use href="#rd-s-E" x="212" y="172"/><use href="#rd-s-A" x="269" y="172"/>
<text x="392" y="178" text-anchor="middle" font-size="18" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">1 → 2 → 3</text>
<text x="113" y="238" text-anchor="end" font-size="17" font-weight="600" style="fill:var(--accent)">原序去重</text>
<use href="#rd-s-A" x="155" y="232"/><use href="#rd-s-B" x="212" y="232"/><use href="#rd-s-E" x="269" y="232"/>
<text x="392" y="238" text-anchor="middle" font-size="18" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">3 → 1 → 2</text>
</svg>

对照一下[稳定排序的定义](https://eel.is/c++draft/algorithm.stable)。三个 3 排完还是 A 在 C 前面，C 在 D 前面。两个 1 也还是 B 在 F 前面。`stable_sort` 把该保的顺序全保住了。

可我需要的是 **A 在 B 前面**。A 里面是 3，B 里面是 1，按值升序排的时候，B 当然要跑到 A 前面去。后面的双指针再怎么去重，也只能读到 B → E → A 这个顺序了。

而且我往 `vector<int>` 里塞的只有数字，连图里的字母都没存。真要沿着排序这条路走，可以把原下标一起带上，每组取最早的下标，再按原下标的顺序留下对应节点。折腾了一圈，回头看看原链表，**它本来就按我想要的顺序排好了啊。**

那我边走边问一句“这个数前面出现过吗”，不就行了？

## 先在数组上试一次

我第二版把排序和相邻比较换成了一个哈希集合 `seen`。我们只关心某个值有没有出现过，连它出现了几次都不用记。

有意思的是，**往集合里插一次，就能顺便得到这次要不要留的答案**。下面这两个表达式，第一次遇到 `v` 都得到 `true`，再遇到它就得到 `false`。

| 语言 | 这个值是第一次出现吗？ |
| --- | --- |
| Java | `seen.add(v)` |
| C++ | `seen.insert(v).second` |

C++ 这里的 `.second` 很容易看懵。单独插入一个值时，`unordered_set` 会把指向集合中这个值的迭代器和一个布尔值打包返回。我们只取第二项，问这次有没有真的插进去。

原来我写的是 `i = -1`，遇到新数就 `temp[++i] = v`。这里的 `i` 记的是最后一个写好的下标。换个记法，令 `write = i + 1`，那么 `write` 正好是**下一个要写的位置**，也是目前已经留下的元素个数。

:::tabs
```java
import java.util.HashSet;

class Solution {
    public int deduplicate(int[] temp) {
        HashSet<Integer> seen = new HashSet<>();
        int write = 0;
        for (int read = 0; read < temp.length; ++read) {
            int v = temp[read];
            if (seen.add(v)) {
                temp[write++] = v;
            }
        }
        return write;
    }
}
```

```cpp
#include <cstddef>
#include <unordered_set>
#include <vector>

class Solution {
public:
    std::size_t deduplicate(std::vector<int>& temp) {
        std::unordered_set<int> seen;
        std::size_t write = 0;
        for (std::size_t read = 0; read < temp.size(); ++read) {
            int v = temp[read];
            if (seen.insert(v).second) {
                temp[write++] = v;
            }
        }
        return write;
    }
};
```
:::

再拿刚才那六个数走一遍。前两个数 3 和 1 都是新数，自己抄给自己。后面接连读到两个 3，`read` 一直走，`write` 却一直停在下标 2。它在等谁呢？

<svg viewBox="0 0 480 342" width="100%" role="img" aria-label="数组读写指针。两个重复的 3 都跳过，write 停在下标 2，read 在下标 4。把 2 写过去后 write 移到 3，read 移到 5。只取前三格。" style="max-width:522px;height:auto;margin:1.5em auto;display:block">
<defs>
<marker id="rd-a-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--accent)"/></marker>
<marker id="rd-a-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--success)"/></marker>
<marker id="rd-a-o" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="25" y="30" text-anchor="start" font-size="17" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">seen = {3, 1}</text>
<rect x="171" y="32" width="64" height="26" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.6"/><text x="203" y="50" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--warning)">write</text><path d="M203 58L203 84" fill="none" style="stroke:var(--warning);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-a-o)"/>
<rect x="324" y="32" width="54" height="26" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.6"/><text x="351" y="50" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--success)">read</text><path d="M351 58L351 84" fill="none" style="stroke:var(--success);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-a-g)"/>
<rect x="24" y="84.5" width="62" height="43" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="55" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:currentColor">3</text>
<rect x="98" y="84.5" width="62" height="43" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="129" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:currentColor">1</text>
<rect x="172" y="84.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="203" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">3</text>
<rect x="246" y="84.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="277" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">3</text>
<rect x="320" y="84.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="351" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">2</text>
<rect x="394" y="84.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="425" y="113" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">1</text>
<path d="M351 132C351 181 203 181 203 132" fill="none" style="stroke:var(--accent);stroke-width:2.3" marker-end="url(#rd-a-a)"/>
<text x="277" y="154" text-anchor="middle" font-size="15" font-weight="600" style="fill:var(--accent)">抄回 2</text>
<text x="25" y="210" text-anchor="start" font-size="17" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">seen = {3, 1, 2}</text>
<rect x="245" y="196" width="64" height="26" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.6"/><text x="277" y="214" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--warning)">write</text><path d="M277 222L277 248" fill="none" style="stroke:var(--warning);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-a-o)"/>
<rect x="398" y="196" width="54" height="26" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.6"/><text x="425" y="214" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--success)">read</text><path d="M425 222L425 248" fill="none" style="stroke:var(--success);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-a-g)"/>
<rect x="24" y="248.5" width="62" height="43" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="55" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:currentColor">3</text>
<rect x="98" y="248.5" width="62" height="43" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="129" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:currentColor">1</text>
<rect x="172" y="248.5" width="62" height="43" rx="7" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="203" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:currentColor">2</text>
<rect x="246" y="248.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="277" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">3</text>
<rect x="320" y="248.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="351" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">2</text>
<rect x="394" y="248.5" width="62" height="43" rx="7" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.45"/><text x="425" y="277" text-anchor="middle" font-size="21" font-weight="600" style="fill:var(--fg-muted)">1</text>
<path d="M24 299v7H234v-7" fill="none" style="stroke:var(--accent);stroke-width:1.7"/>
<text x="129" y="330" text-anchor="middle" font-size="16" font-weight="600" style="fill:var(--accent)">有效的 3 格</text>
<text x="351" y="325" text-anchor="middle" font-size="15" style="fill:var(--fg-muted)">余下的格子不用清空</text>
</svg>

等下标 4 的那个 2。读到它的时候，`temp[2] = temp[4]`，这才第一次把一个数真正往前挪了位置。

这样写会不会把后面还没读的数盖掉？每读一个数，最多写一个数。所以在写入之前一定有 `write <= read`。最远也就写回当前格，右边没读过的部分碰都碰不到。

最后那个 1 也跳过。函数返回 3，数组的实际内容却是 `[3, 1, 2, 3, 2, 1]`。**只有前 3 格是答案**。如果接下来要建链表，就只读 `[0, write)`。这里还有个细节，虽然用的是无序集合，我们从头到尾都没遍历过它。决定输出顺序的是 `read` 读到新值的先后。

## 回到链表，能不能连数组也省了

第二版按这 3 格依次 `new ListNode`，值和顺序就对了。不过回到第一张图，我明明想留下 `A → B → E`，怎么最后又造了三个值一模一样的新节点？能不能直接把原来的三个圆圈留下来？

看数组回填的那一步。我们之所以得把 2 抄到下标 2，是因为读完下标 1，接下来就会读下标 2。链表就有意思了，**读完 B 以后接下来读谁，是 B 自己的 `next` 说了算**。把 B 的箭头接到 E，连 2 都不用抄。

这里刚好可以接上之前那篇[虚拟头节点真的非要不可吗？](/posts/post-20261114/)。我最开始写了两个虚拟头节点。`dummy1` 接上 `head` 之后就没再用过，`dummy2` 是为了方便往新链表后面接节点。现在不建新链表了，再想想原来的头节点有没有可能被删掉？

只要链表非空，头节点前面一个数都没有。它一定是第一次出现。于是先把 `head.val` 放进集合，让 `prev` 站在 `head` 上，每次检查它后面的 `curr` 就行了。

沿用[四大链表指针操作核心形式](/posts/linked-list-pointer-forms/)里的画法。圆圈是节点，虚线箭头是指针变量，实线箭头是节点的 `next`。改过的那根箭头画成蓝色。下面从已经留下 A 和 B 的时候开始看。

<svg viewBox="0 0 480 478" width="100%" role="img" aria-label="prev 一直指着 B。开始 B 指向 C。摘下 C 后 B 指向 D，摘下 D 后 B 指向 E。每次都重新读 B 的后继。" style="max-width:522px;height:auto;margin:1.5em auto;display:block">
<defs>
<marker id="rd-l-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--accent)"/></marker>
<marker id="rd-l-o" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--warning)"/></marker>
<marker id="rd-l-f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--fg-muted)"/></marker>
<g id="rd-l-A"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">A</tspan></text></g>
<g id="rd-l-B"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">B</tspan></text></g>
<g id="rd-l-C"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">C</tspan></text></g>
<g id="rd-l-D"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">D</tspan></text></g>
<g id="rd-l-E"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">2<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">E</tspan></text></g>
<g id="rd-l-F"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">F</tspan></text></g>
<g id="rd-l-skipC"><circle r="20" fill="none" style="stroke:var(--line-strong);stroke-width:1.7" stroke-dasharray="4 3"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:var(--fg-muted)">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">C</tspan></text></g>
<g id="rd-l-skipD"><circle r="20" fill="none" style="stroke:var(--line-strong);stroke-width:1.7" stroke-dasharray="4 3"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:var(--fg-muted)">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">D</tspan></text></g>
</defs>
<rect x="72.5" y="15" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.6"/><text x="100" y="33" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--warning)">prev</text><path d="M100 41L100 67" fill="none" style="stroke:var(--warning);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-o)"/>
<rect x="145.5" y="15" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="173" y="33" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">curr</text><path d="M173 41L173 67" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-a)"/>
<text x="459" y="34" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">C 又是 3</text>
<use href="#rd-l-A" x="27" y="89"/>
<use href="#rd-l-B" x="100" y="89"/>
<use href="#rd-l-C" x="173" y="89"/>
<use href="#rd-l-D" x="246" y="89"/>
<use href="#rd-l-E" x="319" y="89"/>
<use href="#rd-l-F" x="392" y="89"/>
<rect x="429" y="76" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="453" y="94" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M48 89L79 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M121 89L152 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M194 89L225 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M267 89L298 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M340 89L371 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M413 89L429 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M12 133L468 133" fill="none" style="stroke:var(--line);stroke-width:1.3"/>
<rect x="72.5" y="150" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.6"/><text x="100" y="168" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--warning)">prev</text><path d="M100 176L100 202" fill="none" style="stroke:var(--warning);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-o)"/>
<rect x="218.5" y="150" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="246" y="168" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">curr</text><path d="M246 176L246 202" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-a)"/>
<text x="459" y="169" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">D 还是 3</text>
<use href="#rd-l-A" x="27" y="224"/>
<use href="#rd-l-B" x="100" y="224"/>
<use href="#rd-l-skipC" x="173" y="224"/>
<use href="#rd-l-D" x="246" y="224"/>
<use href="#rd-l-E" x="319" y="224"/>
<use href="#rd-l-F" x="392" y="224"/>
<rect x="429" y="211" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="453" y="229" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M48 224L79 224" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M100 245C100 294 246 294 246 245" fill="none" style="stroke:var(--accent);stroke-width:2.5" marker-end="url(#rd-l-a)"/>
<path d="M267 224L298 224" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M340 224L371 224" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M413 224L429 224" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M12 299L468 299" fill="none" style="stroke:var(--line);stroke-width:1.3"/>
<rect x="72.5" y="314" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.6"/><text x="100" y="332" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--warning)">prev</text><path d="M100 340L100 366" fill="none" style="stroke:var(--warning);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-o)"/>
<rect x="291.5" y="314" width="55" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="319" y="332" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">curr</text><path d="M319 340L319 366" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-l-a)"/>
<text x="459" y="333" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">E 是新值</text>
<use href="#rd-l-A" x="27" y="388"/>
<use href="#rd-l-B" x="100" y="388"/>
<use href="#rd-l-skipC" x="173" y="388"/>
<use href="#rd-l-skipD" x="246" y="388"/>
<use href="#rd-l-E" x="319" y="388"/>
<use href="#rd-l-F" x="392" y="388"/>
<rect x="429" y="375" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="453" y="393" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M48 388L79 388" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M100 409C100 458 319 458 319 409" fill="none" style="stroke:var(--accent);stroke-width:2.5" marker-end="url(#rd-l-a)"/>
<path d="M340 388L371 388" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
<path d="M413 388L429 388" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-l-f)"/>
</svg>

第一步删 C，执行 `prev.next = curr.next`。B 的箭头接到了 D。这里特别容易手快，再补一句 `prev = prev.next`。

试着补上去看看。`prev` 一下子就站到了 D 上，下一轮检查的是 D 后面的 E。**D 里面那个 3 到底什么时候查过？** 它就这么混进答案里了。

所以每轮只做一个动作。对照前面那篇的形式 ② 和形式 ④ 来看就很清楚了。

- 没见过，`prev = curr`。只挪标签，把刚留下的节点当作新的前驱。
- 见过了，`prev.next = curr.next`。只改箭头，`prev` 留在原地。下一轮重新取 `curr = prev.next`。

:::tabs
```java
import java.util.HashSet;

class Solution {
    public ListNode removeDuplicateNodes(ListNode head) {
        if (head == null) return null;

        HashSet<Integer> seen = new HashSet<>();
        seen.add(head.val);
        ListNode prev = head;
        while (prev.next != null) {
            ListNode curr = prev.next;
            if (seen.add(curr.val)) {
                prev = curr;
            } else {
                prev.next = curr.next;
            }
        }
        return head;
    }
}
```

```cpp
#include <unordered_set>

class Solution {
public:
    ListNode* removeDuplicateNodes(ListNode* head) {
        if (head == nullptr) return nullptr;

        std::unordered_set<int> seen{head->val};
        ListNode* prev = head;
        while (prev->next != nullptr) {
            ListNode* curr = prev->next;
            if (seen.insert(curr->val).second) {
                prev = curr;
            } else {
                prev->next = curr->next;
            }
        }
        return head;
    }
};
```
:::

每轮开始，从 `head` 到 `prev` 这段链表已经去好了重，`seen` 恰好装着这段里的所有**值**。如果改成存节点地址，A 和 C 的地址当然不同，第二个 3 就又留下来了。

把数组和链表的动作并排放在一起看，能发现它们刚好把力气花在了相反的分支里。

| 情况 | 数组 | 单链表 |
| --- | --- | --- |
| 新值 | 写入，移动 `write` | 只移动 `prev` |
| 重复 | 跳过，`write` 不动 | 只改 `prev.next` |
| 答案 | 前 `write` 格 | 从 `head` 读到空 |

## 进阶，不给临时缓冲区怎么办

[原题的进阶要求](https://leetcode.cn/problems/remove-duplicate-node-lcci/description/)把 `seen` 也拿走了。虽然这题的值只在 0 到 20000 之间，但开一个长度为 20001 的布尔数组，照样用到了临时缓冲区。

现在把手指放在 A 上。假设我这趟只管 3，后面无论出现几个 3，我都知道它们该删，压根不用查表。至于后面那两个 1 要留谁，等手指走到第一个 1 上再说。

于是多出来一层循环。外层的 `p` 固定一个要留下的节点，内层从 `prev = p` 开始，专门找后面和 `p.val` 相同的节点。刚才删完不挪 `prev` 的写法可以原封不动地搬过来。

<svg viewBox="0 0 480 396" width="100%" role="img" aria-label="外层第一趟固定 A 的 3，去掉 C 和 D，留下 A B E F。第二趟固定 B 的 1，去掉 F，留下 A B E。第三趟固定 E，后面为空。" style="max-width:522px;height:auto;margin:1.5em auto;display:block">
<defs>
<marker id="rd-p-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--accent)"/></marker>
<marker id="rd-p-f" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0 0L10 5L0 10Z" style="fill:var(--fg-muted)"/></marker>
<g id="rd-p-A"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">3<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">A</tspan></text></g>
<g id="rd-p-B"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">B</tspan></text></g>
<g id="rd-p-E"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">2<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">E</tspan></text></g>
<g id="rd-p-F"><circle r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.9"/><text x="-11" y="6" text-anchor="start" font-size="20" font-weight="600" style="fill:currentColor">1<tspan dy="5" font-size="13" style="fill:var(--fg-muted)">F</tspan></text></g>
</defs>
<rect x="23.5" y="15" width="35" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="41" y="33" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">p</text><path d="M41 41L41 67" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-p-a)"/>
<text x="461" y="34" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">第一趟结束，A 删掉了后面的两个 3</text>
<use href="#rd-p-A" x="41" y="89"/>
<use href="#rd-p-B" x="141" y="89"/>
<use href="#rd-p-E" x="241" y="89"/>
<use href="#rd-p-F" x="341" y="89"/>
<rect x="422" y="76" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="446" y="94" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M62 89L120 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M162 89L220 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M262 89L320 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M362 89L422 89" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M12 132L468 132" fill="none" style="stroke:var(--line);stroke-width:1.3"/>
<rect x="123.5" y="148" width="35" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="141" y="166" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">p</text><path d="M141 174L141 200" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-p-a)"/>
<text x="461" y="167" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">第二趟结束，B 删掉了末尾的 1</text>
<use href="#rd-p-A" x="41" y="222"/>
<use href="#rd-p-B" x="141" y="222"/>
<use href="#rd-p-E" x="241" y="222"/>
<rect x="422" y="209" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="446" y="227" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M62 222L120 222" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M162 222L220 222" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M262 222L422 222" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M12 265L468 265" fill="none" style="stroke:var(--line);stroke-width:1.3"/>
<rect x="223.5" y="281" width="35" height="26" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.6"/><text x="241" y="299" text-anchor="middle" font-size="16" font-weight="600" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--accent)">p</text><path d="M241 307L241 333" fill="none" style="stroke:var(--accent);stroke-width:1.7" stroke-dasharray="4 3" marker-end="url(#rd-p-a)"/>
<text x="461" y="300" text-anchor="end" font-size="17" style="fill:var(--fg-muted)">E 后面为空</text>
<use href="#rd-p-A" x="41" y="355"/>
<use href="#rd-p-B" x="141" y="355"/>
<use href="#rd-p-E" x="241" y="355"/>
<rect x="422" y="342" width="48" height="26" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/><text x="446" y="360" text-anchor="middle" font-size="15" font-family='ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,monospace' style="fill:var(--fg-muted)">null</text>
<path d="M62 355L120 355" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M162 355L220 355" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
<path d="M262 355L422 355" fill="none" style="stroke:var(--fg-muted);stroke-width:1.7" marker-end="url(#rd-p-f)"/>
</svg>

第一趟看见 B 和 F 都是 1，先都放过，因为这一趟只拿 3 比。第二趟固定 B，扫到 F 的时候，`prev` 已经走到了 E，直接把 E 的箭头接到空就行。第三趟固定 E，后面已经没有节点了。

:::tabs
```java
class Solution {
    public ListNode removeDuplicateNodes(ListNode head) {
        for (ListNode p = head; p != null; p = p.next) {
            ListNode prev = p;
            while (prev.next != null) {
                ListNode curr = prev.next;
                if (curr.val == p.val) {
                    prev.next = curr.next;
                } else {
                    prev = curr;
                }
            }
        }
        return head;
    }
}
```

```cpp
class Solution {
public:
    ListNode* removeDuplicateNodes(ListNode* head) {
        for (ListNode* p = head; p != nullptr; p = p->next) {
            ListNode* prev = p;
            while (prev->next != nullptr) {
                ListNode* curr = prev->next;
                if (curr->val == p->val) {
                    prev->next = curr->next;
                } else {
                    prev = curr;
                }
            }
        }
        return head;
    }
};
```
:::

为什么敢认定每次走到的 `p` 都是第一次出现的节点？假如它前面有一个相同的值，早在外层固定那个节点的时候，当前这个 `p` 就已经被摘掉了。它既然还能走到这里，就一定该留。内层又只往后删，前面留下来的顺序也不会变。

> [!NOTE]
> 两份 C++ 链表代码和[力扣官方题解](https://leetcode.cn/problems/remove-duplicate-node-lcci/solutions/303505/yi-chu-zhong-fu-jie-dian-by-leetcode-solution/)一样，只把节点摘出链表。实际项目里如果这些节点由你逐个用 `new` 创建，且由你负责释放，就要在改好链接后 `delete curr`。摘链和释放内存是两件事。

## 两重循环最慢的时候，一根箭头都不用改

回到开头那条 `3 → 1`。往后再接上一长串数，保证整条链表里没有重复值。既然一个节点都不用删，两重循环得做多少次比较？

第一个节点得跟后面 n − 1 个节点比，第二个得跟后面 n − 2 个比。加起来是 n(n − 1) / 2 次。按题目的长度上限取 n = 20,000，就是 **199,990,000 次**。反过来，如果两万个数全相同，第一趟就能删到只剩头节点，只要 19,999 次比较。

换成哈希集合，两种输入都只尝试插入 20,000 次。插入一次并不等于只比较一次。[哈希函数](/posts/post-20261120-2/)先帮我们定位到桶，发生冲突时还得在桶里判断值是否相等。哈希分布良好时，单次插入平均只花 O(1) 时间，所以扫一遍平均是 O(n)。

设输入长度为 n，不同值的个数为 k。集合只需要存 k 个值。第二版先把链表抄到数组里，光是 `temp` 就有 n 格，最后还额外新建了 k 个节点。

| 写法 | 时间 | 空间 |
| --- | --- | --- |
| 数组哈希去重 | 平均 O(n) | O(k) |
| 转数组再重建 | 平均 O(n) | O(n) |
| 链表哈希去重 | 平均 O(n) | O(k) |
| 链表两重循环 | 最坏 O(n²) | O(1) |

再回头看 A 和 C 这两个 3。两重循环是在**站在 A 的时候，往后找 C**。用上哈希集合以后，我们可以放心离开 A，**等走到 C 的时候，再问前面有没有见过 3**。

至于这个 3 要怎么删，数组让它等着被覆盖，链表让前一个节点的箭头绕过它。这一步，哈希表就帮不上忙了。
