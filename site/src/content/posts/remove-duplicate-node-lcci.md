---
title: '力扣解题笔记：从数组去重到链表去重，哈希表到底帮了什么忙？'
description: '以面试题 02.01 移除重复节点为例，拆解为什么“辅助数组 + 稳定排序”会破坏原序，对比哈希集合原地改链与 O(1) 空间双循环两种解法，看清哈希表到底帮了什么忙。'
pubDate: 2026-12-12
category: algorithms
tags: ['链表', '数组', '哈希表', '双指针', '排序稳定性']
subcategory: 'linked-lists-trees'
leetcodeSlugs: ['remove-duplicate-node-lcci']
---

## 题干

编写代码，移除未排序链表中的重复节点。保留最开始出现的节点。

示例 1：

- 输入：`[1, 2, 3, 3, 2, 1]`
- 输出：`[1, 2, 3]`

示例 2：

- 输入：`[1, 1, 1, 1, 2]`
- 输出：`[1, 2]`

提示：

- 链表长度在 `[0, 20000]` 范围内。
- 链表元素在 `[0, 20000]` 范围内。

进阶：

如果不得使用临时缓冲区，该怎么解决？

## 审题

先拆一下 [面试题 02.01 移除重复节点](https://leetcode.cn/problems/remove-duplicate-node-lcci/description/) 题干里的几个关键点。

- **要做什么**：去掉重复出现的节点，同一个值如果出现了多次，只保留第一次出现的那个，并且不能打乱留下来的节点原本的先后顺序。
- **容易忽略的条件**：输入是一条**未排序**的单链表，而且长度可以为 `0`，写代码时要顺手兜住空链表。
- **进阶限制**：常规解法可以借助额外数据结构，进阶要求拿掉临时缓冲区，相当于逼着我们用时间换空间。

看完题干，如果你之前看过 [将你的链表复制到数组里面](/posts/post-20261115/)，大概会很自然地冒出一个想法：先把节点值都抄进辅助数组，排个序让相同的数挨在一起，再用双指针去重，最后按结果建回链表。这套思路拿来做回文链表和排序链表都很顺手，但放到这道题里会直接翻车。

### 为什么“辅助数组 + 稳定排序”行不通

如果顺着“复制进数组再处理”的惯性动笔，很容易写出下面这套流程：先把所有节点的 `val` 存进 `temp`，用稳定排序（C++ 的 `std::stable_sort` 或 Java 的 `Collections.sort`）让相同的数挨在一起，再用快慢指针原地去重，最后按去重后的结果重建一条新链表。

> [!WARNING]
> 下面是一份**错误示范**。它能跑通题干给的两组示例，但遇到非升序输入就会直接出错。

:::tabs
```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// 错误示范：能过题目示例，但会破坏未排序链表的原始顺序
class Solution {
    public ListNode removeDuplicateNodes(ListNode head) {
        if (head == null) return null;

        // 1. 把链表节点的值复制到辅助数组
        List<Integer> temp = new ArrayList<>();
        for (ListNode cur = head; cur != null; cur = cur.next) {
            temp.add(cur.val);
        }

        // 2. 稳定排序（TimSort），让相同的值挨在一起
        Collections.sort(temp);

        // 3. 快慢指针原地去重，保留每组重复值的第一个
        int write = 1;
        for (int read = 1; read < temp.size(); ++read) {
            if (!temp.get(read).equals(temp.get(write - 1))) {
                temp.set(write++, temp.get(read));
            }
        }

        // 4. 按去重后的前 write 项重建链表
        ListNode dummy = new ListNode(-1);
        ListNode tail = dummy;
        for (int i = 0; i < write; ++i) {
            tail.next = new ListNode(temp.get(i));
            tail = tail.next;
        }
        return dummy.next;
    }
}
```

```cpp
#include <algorithm>
#include <cstddef>
#include <vector>

// 错误示范：能过题目示例，但会破坏未排序链表的原始顺序
class Solution {
public:
    ListNode* removeDuplicateNodes(ListNode* head) {
        if (head == nullptr) return nullptr;

        // 1. 把链表节点的值复制到辅助数组
        std::vector<int> temp;
        for (ListNode* cur = head; cur != nullptr; cur = cur->next) {
            temp.push_back(cur->val);
        }

        // 2. 稳定排序，让相同的值挨在一起
        std::stable_sort(temp.begin(), temp.end());

        // 3. 快慢指针原地去重，保留每组重复值的第一个
        std::size_t write = 1;
        for (std::size_t read = 1; read < temp.size(); ++read) {
            if (temp[read] != temp[write - 1]) {
                temp[write++] = temp[read];
            }
        }

        // 4. 按去重后的前 write 项重建链表
        ListNode dummy(-1);
        ListNode* tail = &dummy;
        for (std::size_t i = 0; i < write; ++i) {
            tail->next = new ListNode(temp[i]);
            tail = tail->next;
        }
        return dummy.next;
    }
};
```
:::

偏偏题干给的两组示例 `[1, 2, 3, 3, 2, 1]` 和 `[1, 1, 1, 1, 2]` 去重完刚好都是升序，拿它们来测竟然全过。可要把这份代码卡掉，甚至用不着一个重复节点，给一条 `3 → 1` 就够了。

这条链表里压根没有重复值，按题意原样返回 `3 → 1` 就行。这份代码倒好，勤勤恳恳地把它排成了 `1 → 3`。

明明都已经换上稳定排序了，怎么还是把顺序弄乱了？因为这里把两件事混在一起了：**每组重复值留哪个节点**是一件事，**留下来的不同节点按什么顺序排**是另一件事。

我们拿 `3 → 1 → 3 → 3 → 2 → 1` 来试一下。给六个节点从左到右编上 A 到 F 的号，比如 A 和 C 里装的都是 3，但它们是内存里两个不同的节点。图里右下角的字母只用来区分节点，排序时只比较数字。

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

对照一下 [稳定排序的定义](https://eel.is/c++draft/algorithm.stable) 就清楚了。三个 3 排完确实还是 A 在 C 前面，C 在 D 前面，两个 1 也还是 B 在 F 前面。`stable_sort` 只保证**值相等的元素**保持原来的相对顺序，它把该保的顺序全保住了。

可这道题要的是 **A 在 B 前面**。A 里装的是 3，B 里装的是 1，按值升序排序时，B 当然要跑到 A 前面去。后面的双指针再怎么去重，也只能读出 B → E → A 这条 `1 → 2 → 3`。

就算把每个节点的原下标也一起打包进数组，先按值去重，再按原下标排回来，折腾这一大圈回头看看原链表，**它本来就已经按我们想要的顺序排好了**。

所以审题到这里，方向就非常明确了：不要排序，直接顺着原顺序从头扫到尾，每走到一个元素，只问一句“这个值前面出现过吗”。

接下来就围绕这个核心问题分三步往下解：

1. 先在数组里用哈希集合把原序去重的逻辑写清楚。
2. 再省掉辅助数组，直接把这套判重逻辑搬到单链表上原地改链。
3. 最后拿掉哈希集合，用两重循环完成进阶要求，顺便看清哈希表在这里到底替我们干了什么活。

## 解题

### 思路一：先在数组上用哈希集合去重

既然不能排序，就不能靠“和前一个元素比较”来判重，我们需要换一个东西记下前面出现过的值。因为只关心某个值有没有出现过，连它出现了几次都不用记，用一个哈希集合 `seen` 就足够了。

这里有个很顺手的写法：**往集合里插一次，就能顺便拿到“这次要不要留”的答案**。下面这两个表达式，第一次遇到 `v` 都返回 `true`，再次遇到就返回 `false`。

| 语言 | 这个值是第一次出现吗？ |
| --- | --- |
| Java | `seen.add(v)` |
| C++ | `seen.insert(v).second` |

C++ 里的 `.second` 初看容易发懵。单独插入一个值时，`unordered_set` 会把指向该元素的迭代器和一个布尔值打包成 `pair` 返回，取第二项就是在问“这次有没有真的插进去”。

接着在数组上配一对读写指针：`read` 负责一路往后读，`write` 指向**下一个要写的位置**，同时也正好等于目前已经留下的元素个数。每读到一个 `v`，只要是新值就写到 `temp[write]` 并把 `write` 往后挪一格，重复值直接跳过。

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

拿刚才那六个数 `[3, 1, 3, 3, 2, 1]` 走一遍。前两个数 3 和 1 都是新值，相当于自己写回自己。后面连续读到两个 3，`read` 一直往前走，`write` 却停在下标 2 没动。它在等谁？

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

等下标 4 的那个 2。读到它的时候，执行 `temp[2] = temp[4]`，这才第一次把一个数真正往前挪了位置。

写到这里可能会担心一件事：往前覆盖会不会把后面还没读到的数盖掉？不会。因为每读一个数最多写一个数，写入之前始终有 `write <= read`，最远也就是写回当前这一格，右边还没读过的区域根本碰不到。

最后的 1 同样跳过。函数返回 `3`，此时数组里实际装着 `[3, 1, 2, 3, 2, 1]`，**只有前 3 格是有效答案**，如果后面要按数组重建链表，只读 `[0, write)` 这一段就行。顺带一提，虽然用的是无序集合 `seen`，但我们从头到尾没有遍历过它，决定输出顺序的是 `read` 遇到新值的先后。

### 思路二：省掉数组，在链表上原地去重

如果按思路一先抄进数组，去重后再依次 `new ListNode` 建回链表，值和顺序确实都对了。但回头看第一张图，我们本来只想留下原来的 `A → B → E`，转一圈数组不仅多开了一块空间，最后还白白造出三个值一模一样的新节点。能不能直接把原链表上的节点留下来？

对比一下数组和链表的差别就明白了。数组之所以要把 2 抄回下标 2，是因为内存连续，读完下标 1 下一个必然读下标 2。单链表不一样，**读完 B 以后接下来走去哪，是 B 自己的 `next` 说了算**。只要把 B 的箭头直接接到 E，中间的重复节点就绕过去了，连值都不用搬。

这时候刚好能接上前面那篇 [虚拟头节点真的非要不可吗？](/posts/post-20261114/)。平时写链表删除，很多人会习惯性先挂一个虚拟头节点 `dummy`。可在这道题里先想一下：原来的头节点 `head` 有没有可能被删掉？

只要链表非空，头节点前面一个数都没有，它一定是第一次出现，绝不可能被删。所以根本用不着虚拟头节点，先把 `head.val` 放进 `seen`，让 `prev` 站在 `head` 上，每次检查它后面的 `curr = prev.next` 就行。

下面沿用 [四大链表指针操作核心形式](/posts/linked-list-pointer-forms/) 里的画法：圆圈表示节点，虚线箭头是指针变量，实线箭头是节点的 `next`，改过的那根箭头画成蓝色。我们从已经留下 A 和 B 的时刻开始往下看。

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

第一步删 C，执行 `prev.next = curr.next`，B 的箭头就接到了 D。这里有一个特别容易手快踩中的坑：删完 C 以后顺手补了一句 `prev = prev.next`。

不妨试想一下补上去会发生什么。`prev` 一下子就站到了 D 上，下一轮检查的是 D 后面的 E。**那 D 里面那个 3 到底什么时候查过？** 它就直接混进答案里了。

所以每一轮只做一个动作，对照前面那篇的形式 ②（移动指针标签）和形式 ④（修改节点指向）来看会非常清楚：

- **没见过**：执行 `prev = curr`。只挪指针标签，把刚留下的节点当作新的前驱。
- **见过了**：执行 `prev.next = curr.next`。只改箭头，`prev` 留在原地，下一轮重新取 `curr = prev.next` 接着查。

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

每轮循环开始时，从 `head` 到 `prev` 这一段已经去好重，`seen` 里恰好装着这一段的所有**值**。注意这里存的是节点的数值而不是节点地址，如果存地址，A 和 C 的地址当然不同，第二个 3 就会被当成新节点留下来。

把数组和单链表的处理动作并排放在一起，会发现它们刚好把力气花在了相反的分支里：

| 情况 | 数组 | 单链表 |
| --- | --- | --- |
| 新值 | 写入并移动 `write` | 只移动 `prev` |
| 重复 | 跳过且 `write` 不动 | 只改 `prev.next` |
| 答案 | 前 `write` 格 | 从 `head` 读到空 |

### 思路三（进阶）：不用临时缓冲区，两重循环原地去重

[原题的进阶要求](https://leetcode.cn/problems/remove-duplicate-node-lcci/description/) 把 `seen` 也拿走了。这里先避开一个常见误区：虽然提示里给了元素值域在 `[0, 20000]` 之间，但开一个长度为 20001 的布尔数组本质上还是用了临时缓冲区，并不算满足进阶要求。

不给任何额外空间，那就只能用时间换空间。把手指按在 A 上想一想：如果这一趟我只管 3，后面不管冒出几个 3，我都直接删掉，压根不用查表。至于后面那两个 1 要留哪一个，等手指走到第一个 1 上再处理也不迟。

于是思路就变成了两重循环：外层指针 `p` 固定一个已经确定留下的节点，内层让 `prev = p`，从 `p` 后面一路往后扫，专门摘掉所有值等于 `p.val` 的节点。刚才思路二里“删完不挪 `prev`”的写法可以直接原封不动地搬过来。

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

第一趟看见 B 和 F 都是 1，先都放过，因为这一趟只拿 3 来比。第二趟固定 B，扫到 F 时 `prev` 已经走到 E，直接把 E 的箭头接到空。第三趟固定 E，后面已经没有节点了，整条链表清理完毕。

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

为什么可以放心认定外层每次走到的 `p` 都是第一次出现的节点？假设它前面出现过相同的值，那么早在外层停在前面那个节点时，当前这个 `p` 就已经被内层摘掉了。它既然还能留到这里，就一定是该留的第一个。同时内层只往后删，前面已经保留下来的相对顺序也不会被破坏。

> [!NOTE]
> 两份 C++ 链表代码和 [力扣官方题解](https://leetcode.cn/problems/remove-duplicate-node-lcci/solutions/303505/yi-chu-zhong-fu-jie-dian-by-leetcode-solution/) 一样，只负责把节点摘出链表。实际项目里如果这些节点是你逐个用 `new` 分配且由你负责回收的，就要在改好指针后 `delete curr`。摘链和释放内存是两件事。

### 复杂度对比与总结

最后再回到开头那条 `3 → 1`。如果往后接着拼上一长串互不相同的数，整条链表里连一个重复值都没有，两重循环一根箭头都不用改，却恰好撞上了它的最坏情况。

第一个节点要和后面 n − 1 个节点比，第二个要和后面 n − 2 个比，加起来一共是 n(n − 1) / 2 次比较。按题干的长度上限取 n = 20,000，就是 **199,990,000 次**。反过来，如果两万个数全一样，第一趟就删到只剩头节点，只需要 19,999 次比较。

换成哈希集合，这两种极端输入都只尝试插入 20,000 次。当然插入一次并不等于只做一次比较，[哈希函数](/posts/post-20261120-2/) 先帮我们定位到桶，发生冲突时还得在桶里逐个判断值是否相等。哈希分布良好时，单次插入平均只花 O(1) 时间，所以扫一遍平均是 O(n)。

空间上，设链表长度为 n，不同值的个数为 k。哈希集合只需要存 k 个值，而先转数组再重建链表的话，光是辅助数组 `temp` 就占了 n 格，最后还得额外新建 k 个节点。

| 写法 | 时间 | 空间 |
| --- | --- | --- |
| 数组哈希去重 | 平均 O(n) | O(k) |
| 转数组再重建 | 平均 O(n) | O(n) |
| 链表哈希去重 | 平均 O(n) | O(k) |
| 链表两重循环 | 最坏 O(n²) | O(1) |

到这里，文章标题里那个问题也就有答案了。再看 A 和 C 这两个 3，两重循环是在**站在 A 的时候，往后把 C 找出来**。用上哈希集合以后，我们可以放心离开 A，**等走到 C 的时候，再回头问前面有没有见过 3**。哈希表帮我们省掉的，正是“判断有没有重复”这一步的重复扫描。

至于确认重复之后这个节点怎么删，数组让它等着被覆盖，链表让前驱节点的箭头绕过它。这一步还是数据结构自己的事，哈希表就帮不上忙了。
