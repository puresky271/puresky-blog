---
title: '用链表手搓栈与队列全家桶：从顺序栈，共享栈一路打穿到双端与前中后队列'
description: '把四大链表指针操作形式真正落地，从零用纯链表节点搭出顺序栈，共享栈，链队列，定长循环队列，双端队列以及力扣 1670 前中后队列。看清同一颗节点如何只靠切换指针拓扑与哨兵游标，在严格 O(1) 时间内撑起六种截然不同的出入秩序。'
pubDate: 2026-12-13
category: technology
subcategory: 'data-structures'
tags: ['链表', '栈', '队列', '迭代']
series: '线性结构笔记'
seriesOrder: 3
leetcodeSlugs: ['design-front-middle-back-queue']
---

在上一篇[四大链表指针操作核心形式](/posts/linked-list-pointer-forms/)里，我们把千变万化的链表代码拆到了最底层的四个动作：① 新建游标，② 移动游标，③ 修改后继指向，④ 对接后继指向。

很多人背熟了反转链表，真到了自己动手搭数据结构的时候还是容易手抖：一会儿分不清栈顶该放在链头还是链尾，一会儿把队列删空之后忘了拉回尾指针，遇到双向链表更是四条指针线绕成一团麻。

今天我们就做一次彻底的实战演练，**全程不碰原生数组，只靠链表节点与指针操作，徒手把线性结构里的六种核心容器一口气全部搭出来**：

* **顺序栈**：单链表头插法加容量上界，单游标守住唯一的进出端口
* **共享栈**：预建固定数量的双向槽位节点夹在左右哨兵之间，两栈迎面生长，此消彼长
* **队列（链队列）**：单哨兵守头，尾指针追尾，重点化解“删空瞬间尾指针悬垂”的经典陷阱
* **循环队列**：把 `k + 1` 颗单链节点首尾咬合成环，用指针追逐替代数组取模，空一格定乾坤
* **双端队列**：头尾双哨兵配双向链表，把四个端口的增删彻底坍缩成两个零分支的底层原语
* **前中后队列（力扣 1670）**：在双哨兵双向链中央多驻扎一根 `mid` 中点游标，让头中尾六个端口全部达成严格 $O(1)$

看图的视觉语言与上一篇完全对齐：**圆圈**是内存里的真实节点（灰底圆圈代表不存有效数据的哨兵，虚线圆圈代表尚未装填的空槽或已被摘除的旧节点），**实线箭头**是节点自己长出来的 `next` 或 `prev` 字段，**虚线箭头**是游标变量当前指着谁。被当前步骤改写的关键指针线会加粗高亮。

所有结构均给出完整的 **C++** 与 **Java** 双语实现，且每一个核心接口都是严格的 $O(1)$ 时间复杂度。先看一张六种结构的全景拓扑图，感受同一颗节点在不同连线方式下长出的骨骼。

<svg viewBox="0 0 860 834" width="100%" role="img" aria-label="六种链式线性结构总览：自上而下依次为顺序栈，共享栈，普通链队列，循环队列，双端队列，以及增设 mid 中点游标的前中后队列" style="max-width:860px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="g0-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="g0-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="g0-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="g0-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
<marker id="g0-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14.5" style="fill:currentColor">同一颗链表节点，六种指针拓扑与出入边界</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="82" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">1. 顺序栈（单链头插 + 容量）</text>
<text x="16" y="104" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">单端进出，topNode 守住链头</text>
<text x="16" y="124" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">count ≤ capacity 约束容量上界</text>
<circle cx="350" cy="124" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="350" y="129" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">30</text>
<circle cx="466" cy="124" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="466" y="129" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="582" cy="124" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="582" y="129" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<rect x="672.0" y="112.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="694" y="128" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="372.0" y1="124.0" x2="444.0" y2="124.0" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/>
<line x1="488.0" y1="124.0" x2="560.0" y2="124.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="604.0" y1="124.0" x2="672.0" y2="124.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<rect x="313.3" y="54.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="350.0" y="70.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">topNode</text><line x1="350.0" y1="78.0" x2="350.0" y2="102.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-acc)"/>
<text x="786" y="128" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">O(1) 压弹</text>
<line x1="0" y1="172" x2="860" y2="172" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="208" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">2. 共享栈（双向槽位对向生长）</text>
<text x="16" y="230" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">左右哨兵夹住定长双向槽位池</text>
<text x="16" y="250" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">top0->next == top1 即迎面撞满</text>
<circle cx="326" cy="250" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="326" y="254.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L</text>
<circle cx="420" cy="250" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="420" y="255" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="514" cy="250" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="514" y="255" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<circle cx="608" cy="250" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="608" y="254.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="702" cy="250" r="22" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/><text x="702" y="255" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">90</text>
<circle cx="796" cy="250" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="796" y="254.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">R</text>
<line x1="347.0" y1="243.5" x2="398.0" y2="243.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="399.0" y1="256.5" x2="348.0" y2="256.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="441.0" y1="243.5" x2="492.0" y2="243.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="493.0" y1="256.5" x2="442.0" y2="256.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="535.0" y1="243.5" x2="586.0" y2="243.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/><line x1="587.0" y1="256.5" x2="536.0" y2="256.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="629.0" y1="243.5" x2="680.0" y2="243.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="681.0" y1="256.5" x2="630.0" y2="256.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#g0-suc)"/>
<line x1="723.0" y1="243.5" x2="774.0" y2="243.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="775.0" y1="256.5" x2="724.0" y2="256.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<rect x="481.4" y="180.0" width="65.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="514.0" y="196.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">top0 →</text><line x1="514.0" y1="204.0" x2="514.0" y2="228.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-acc)"/>
<rect x="669.4" y="180.0" width="65.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="702.0" y="196.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">← top1</text><line x1="702.0" y1="204.0" x2="702.0" y2="228.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-suc)"/>
<line x1="0" y1="298" x2="860" y2="298" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="334" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">3. 队列（哨兵头出 + rear 尾插）</text>
<text x="16" y="356" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">dummy 守住队头抹平头删特例</text>
<text x="16" y="376" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">删空最后一颗时把 rear 拉回 dummy</text>
<circle cx="350" cy="376" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="350" y="380.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<circle cx="466" cy="376" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="466" y="381" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="582" cy="376" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="582" y="381" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<rect x="672.0" y="364.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="694" y="380" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="372.0" y1="376.0" x2="444.0" y2="376.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="488.0" y1="376.0" x2="560.0" y2="376.0" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/>
<line x1="604.0" y1="376.0" x2="672.0" y2="376.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<rect x="321.5" y="306.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="350.0" y="322.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">dummy</text><line x1="350.0" y1="330.0" x2="350.0" y2="354.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
<rect x="557.6" y="306.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="582.0" y="322.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rear</text><line x1="582.0" y1="330.0" x2="582.0" y2="354.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-suc)"/>
<line x1="0" y1="424" x2="860" y2="424" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="460" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">4. 循环队列（k + 1 节点单向成环）</text>
<text x="16" y="482" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">尾节点 next 指回首节点消灭取模</text>
<text x="16" y="502" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">预留 1 颗隔离空槽区分队空与队满</text>
<circle cx="350" cy="500" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="350" y="505" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="466" cy="500" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="466" y="505" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<circle cx="582" cy="500" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="582" y="504.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="698" cy="500" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="698" y="504.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">空槽</text>
<line x1="372.0" y1="500.0" x2="444.0" y2="500.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="488.0" y1="500.0" x2="560.0" y2="500.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="604.0" y1="500.0" x2="676.0" y2="500.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<path d="M 698 522 Q 524 574 350 523" fill="none" style="stroke:var(--accent)" stroke-width="2.2" marker-end="url(#g0-acc)"/>
<rect x="309.2" y="430.0" width="81.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="350.0" y="446.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">frontPtr</text><line x1="350.0" y1="454.0" x2="350.0" y2="478.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-acc)"/>
<rect x="429.3" y="430.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="466.0" y="446.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">lastPtr</text><line x1="466.0" y1="454.0" x2="466.0" y2="478.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
<rect x="545.3" y="430.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="582.0" y="446.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rearPtr</text><line x1="582.0" y1="454.0" x2="582.0" y2="478.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-suc)"/>
<line x1="0" y1="574" x2="860" y2="574" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="610" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">5. 双端队列（头尾双哨兵 + 双向链）</text>
<text x="16" y="632" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">prev 赋予尾部 O(1) 回退能力</text>
<text x="16" y="652" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">四端增删全部坍缩为两个零分支原语</text>
<rect x="252.0" y="642.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="274" y="658" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<circle cx="366" cy="654" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="366" y="658.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="474" cy="654" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="474" y="659" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="582" cy="654" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="582" y="659" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="690" cy="654" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="690" y="658.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<rect x="760.0" y="642.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="782" y="658" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="344.0" y1="654.0" x2="297.0" y2="654.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="387.0" y1="647.5" x2="452.0" y2="647.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/><line x1="453.0" y1="660.5" x2="388.0" y2="660.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/>
<line x1="495.0" y1="647.5" x2="560.0" y2="647.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="561.0" y1="660.5" x2="496.0" y2="660.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="603.0" y1="647.5" x2="668.0" y2="647.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#g0-suc)"/><line x1="669.0" y1="660.5" x2="604.0" y2="660.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#g0-suc)"/>
<line x1="712.0" y1="654.0" x2="759.0" y2="654.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<rect x="341.6" y="584.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="366.0" y="600.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">head</text><line x1="366.0" y1="608.0" x2="366.0" y2="632.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
<rect x="665.6" y="584.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="690.0" y="600.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">tail</text><line x1="690.0" y1="608.0" x2="690.0" y2="632.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
<line x1="0" y1="704" x2="860" y2="704" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="740" text-anchor="start" font-size="13" font-weight="600" style="fill:currentColor">6. 前中后队列（双端队列 + mid 中点游标）</text>
<text x="16" y="762" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">在双哨兵双向链中央多驻一根 mid 游标</text>
<text x="16" y="782" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">随奇偶变化微移一格，头中尾六操作全 O(1)</text>
<circle cx="344" cy="784" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="344" y="788.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="438" cy="784" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="438" y="789" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">1</text>
<circle cx="532" cy="784" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="532" y="789" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">4</text>
<circle cx="626" cy="784" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="626" y="789" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">3</text>
<circle cx="720" cy="784" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="720" y="789" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">2</text>
<circle cx="814" cy="784" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="814" y="788.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<line x1="365.0" y1="777.5" x2="416.0" y2="777.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="417.0" y1="790.5" x2="366.0" y2="790.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="459.0" y1="777.5" x2="510.0" y2="777.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/><line x1="511.0" y1="790.5" x2="460.0" y2="790.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/>
<line x1="553.0" y1="777.5" x2="604.0" y2="777.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/><line x1="605.0" y1="790.5" x2="554.0" y2="790.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#g0-acc)"/>
<line x1="647.0" y1="777.5" x2="698.0" y2="777.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="699.0" y1="790.5" x2="648.0" y2="790.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<line x1="741.0" y1="777.5" x2="792.0" y2="777.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/><line x1="793.0" y1="790.5" x2="742.0" y2="790.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#g0-cur)"/>
<rect x="319.6" y="714.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="344.0" y="730.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">head</text><line x1="344.0" y1="738.0" x2="344.0" y2="762.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
<rect x="511.7" y="714.0" width="40.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="532.0" y="730.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">mid</text><line x1="532.0" y1="738.0" x2="532.0" y2="762.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-acc)"/>
<rect x="789.6" y="714.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="814.0" y="730.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">tail</text><line x1="814.0" y1="738.0" x2="814.0" y2="762.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#g0-wrn)"/>
</svg>

## 一，顺序栈：把栈顶安在链头

很多初学者第一次写链式栈，会顺着数组的直觉把栈顶放在链表末尾：第一个元素做头节点，新元素一路往尾巴后面挂。

这一下就把好端端的 $O(1)$ 废了一半。单链表的箭头是单行道，顺着尾巴往后接虽然容易，可一旦要 `pop()` 出栈，你必须找到栈顶的前驱节点把它的 `next` 改为空，而在单链表里找前驱只能从头跑到尾，时间复杂度当场退化成 $O(n)$。

破局的办法只需要把视角倒过来：**把链头当栈顶，把链尾当栈底**。

* **入栈 `push`**：就是标准的**单链表头插法**。先造出新节点（形式 ①），让新节点的 `next` 接上旧栈顶（形式 ③），再把 `topNode` 游标挪到新节点头上（形式 ②）。
* **出栈 `pop`**：就是标准的**单链表头删法**。先用临时游标记住旧栈顶（形式 ①），再让 `topNode` 顺着箭头往后退一格（形式 ②），最后释放旧节点。

至于“顺序栈”特有的**固定容量上限**，我们在类里维护一个 `count` 计数器和 `capacity` 容量阈值即可。每次压栈前先看一眼 `count == capacity`，触顶即拒绝写入，既保留了链式节点的按需分配，又完整复刻了定长顺序栈的上溢边界。

<svg viewBox="0 0 860 346" width="100%" role="img" aria-label="链表实现顺序栈：入栈时用头插法把新节点挂在 topNode 前面并递增 count，出栈时用 victim 记住旧栈顶，topNode 退到下一跳并释放旧节点" style="max-width:860px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="st-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="st-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="st-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="st-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">链表实现顺序栈：栈顶选在链头（topNode），入栈头插与出栈头删都是严格 O(1)</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="78" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">node->next = topNode;</text>
<text x="16" y="98" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">topNode = node; count++;</text>
<text x="16" y="120" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--accent)">入栈：③ 改链 + ② 移动</text>
<text x="16" y="142" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">前提：count &lt; capacity</text>
<circle cx="310" cy="140" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="310" y="145" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">30</text>
<circle cx="430" cy="140" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="430" y="145" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="550" cy="140" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="550" y="145" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<rect x="643.0" y="128.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="665" y="144" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="332.0" y1="140.0" x2="408.0" y2="140.0" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#st-acc)"/>
<line x1="452.0" y1="140.0" x2="528.0" y2="140.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#st-cur)"/>
<line x1="572.0" y1="140.0" x2="643.0" y2="140.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#st-cur)"/>
<rect x="247.3" y="62.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="284.0" y="78.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">topNode</text><line x1="284.0" y1="86.0" x2="306.0" y2="118.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#st-acc)"/>
<rect x="327.6" y="62.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="352.0" y="78.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">node</text><line x1="352.0" y1="86.0" x2="316.0" y2="118.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#st-suc)"/>
<rect x="724" y="106" width="118" height="64" rx="10" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="783" y="131" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">count: 3 / 3</text>
<text x="783" y="153" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">触顶即判栈满</text>
<line x1="0" y1="196" x2="860" y2="196" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="228" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">victim = topNode;</text>
<text x="16" y="248" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">topNode = topNode->next;</text>
<text x="16" y="270" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--accent)">出栈：① 新建 + ② 移动</text>
<text x="16" y="292" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">前提：topNode != nullptr</text>
<circle cx="310" cy="290" r="22" style="fill:none;stroke:var(--line-strong);stroke-width:2" stroke-dasharray="4 3"/><text x="310" y="295" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--fg-muted)">30</text>
<circle cx="430" cy="290" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="430" y="295" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="550" cy="290" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="550" y="295" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<rect x="643.0" y="278.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="665" y="294" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="332.0" y1="290.0" x2="408.0" y2="290.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#st-cur)"/>
<line x1="452.0" y1="290.0" x2="528.0" y2="290.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#st-cur)"/>
<line x1="572.0" y1="290.0" x2="643.0" y2="290.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#st-cur)"/>
<rect x="277.4" y="212.0" width="65.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="310.0" y="228.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">victim</text><line x1="310.0" y1="236.0" x2="310.0" y2="268.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#st-wrn)"/>
<rect x="393.3" y="212.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="430.0" y="228.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">topNode</text><line x1="430.0" y1="236.0" x2="430.0" y2="268.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#st-acc)"/>
<rect x="724" y="256" width="118" height="64" rx="10" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="783" y="281" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">count: 2 / 3</text>
<text x="783" y="303" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">释放 victim 内存</text>
</svg>

观察上图里的两行动作，无论是入栈还是出栈，全程都只在链表最左端的第一颗圆圈附近动刀，后面挂着十个节点还是一百万个节点都与当前操作无关。

:::tabs
```cpp
#include <stdexcept>

class LinkedSeqStack {
private:
    struct Node {
        int val;
        Node* next;
        Node(int v, Node* n = nullptr) : val(v), next(n) {}
    };

    Node* topNode;   // 栈顶游标，为空代表空栈
    int count;       // 当前栈内节点数
    int capacity;    // 最大容量上限

public:
    explicit LinkedSeqStack(int cap) : topNode(nullptr), count(0), capacity(cap) {}

    ~LinkedSeqStack() {
        while (topNode != nullptr) {
            Node* temp = topNode;
            topNode = topNode->next;
            delete temp;
        }
    }

    LinkedSeqStack(const LinkedSeqStack&) = delete;
    LinkedSeqStack& operator=(const LinkedSeqStack&) = delete;

    // 入栈：头插法压入新节点，触达容量上限时返回 false
    bool push(int val) {
        if (count == capacity) {
            return false;
        }
        Node* node = new Node(val);           // ① 新建：造出新节点
        node->next = topNode;                 // ③ 改链：新节点接上旧栈顶
        topNode = node;                       // ② 移动：topNode 抬到新栈顶
        count++;
        return true;
    }

    // 出栈：摘下头节点并归还内存
    bool pop(int& out) {
        if (topNode == nullptr) {
            return false;
        }
        Node* victim = topNode;               // ① 新建：先记住旧栈顶
        out = victim->val;
        topNode = topNode->next;              // ② 移动：栈顶顺着箭头退一格
        delete victim;
        count--;
        return true;
    }

    int peek() const {
        if (topNode == nullptr) {
            throw std::underflow_error("栈为空");
        }
        return topNode->val;
    }

    bool isEmpty() const { return topNode == nullptr; }
    bool isFull() const { return count == capacity; }
    int size() const { return count; }
};
```

```java
public class LinkedSeqStack {
    private static final class Node {
        final int val;
        Node next;

        Node(int val, Node next) {
            this.val = val;
            this.next = next;
        }
    }

    private Node topNode;
    private int count;
    private final int capacity;

    public LinkedSeqStack(int capacity) {
        this.capacity = capacity;
    }

    // 入栈：头插法压入新节点，触达容量上限时返回 false
    public boolean push(int val) {
        if (count == capacity) {
            return false;
        }
        Node node = new Node(val, null);      // ① 新建：造出新节点
        node.next = topNode;                  // ③ 改链：新节点接上旧栈顶
        topNode = node;                       // ② 移动：topNode 抬到新栈顶
        count++;
        return true;
    }

    // 出栈：栈顶退一格，旧节点交给垃圾回收
    public int pop() {
        if (topNode == null) {
            throw new IllegalStateException("栈为空");
        }
        Node victim = topNode;                // ① 新建：先记住旧栈顶
        topNode = topNode.next;               // ② 移动：栈顶顺着箭头退一格
        count--;
        return victim.val;
    }

    public int peek() {
        if (topNode == null) {
            throw new IllegalStateException("栈为空");
        }
        return topNode.val;
    }

    public boolean isEmpty() { return topNode == null; }
    public boolean isFull() { return count == capacity; }
    public int size() { return count; }
}
```
:::

## 二，共享栈：双向槽位链上的对向挤压

为什么会有**共享栈**这种结构？假设系统里有两个栈，如果给它们各自划死容量为 $2$ 的独立空间，当 0 号栈塞进第 $3$ 个元素时就会报错溢出，哪怕此刻 1 号栈里空空如也。共享栈的精髓在于**让两个栈共用同一池总额固定的存储槽位，从两端往中间对向生长**。只要两个栈的元素总数没超过总配额，谁多占几格，谁少占几格完全动态互补。

在数组里，我们让 `top0 = -1` 从左往右加，让 `top1 = capacity` 从右往左减，当 `top0 + 1 == top1` 时宣告两栈撞满。

用纯链表怎么把这套几何直觉一模一样地复刻出来？做法很直接：**预分配 `capacity` 颗双向链表节点作为共享槽位池，并在最左端和最右端各立一颗哨兵节点 `leftDummy` 与 `rightDummy`**。

* **初始空态**：`top0` 停在 `leftDummy` 上，`top1` 停在 `rightDummy` 上，中间夹着 `capacity` 颗空闲槽位节点。这正好对应数组里的 `-1` 和 `capacity` 两个越界起点。
* **对向压栈**：0 号栈入栈时，`top0 = top0->next` 往右拱一格再填值。1 号栈入栈时，`top1 = top1->prev` 往左拱一格再填值。
* **各自退栈**：0 号栈出栈时读值后 `top0 = top0->prev` 往左撤一格。1 号栈出栈时读值后 `top1 = top1->next` 往右撤一格。
* **迎面撞满**：什么时候中间一颗空槽都不剩了？当且仅当 **`top0->next == top1`**！

你看，`top0->next == top1` 和数组版的 `top0 + 1 == top1` 几乎是逐字同构的。连额外的 `count` 变量都不需要，单靠两根指针在双向链上的相邻关系，就能把空栈与满栈判得滴水不漏。

<svg viewBox="0 0 880 464" width="100%" role="img" aria-label="链表实现共享栈的三个阶段：初始时 top0 和 top1 停在左右哨兵 L 和 R 上，压栈时分别沿 next 右移和沿 prev 左移，当 top0 的 next 等于 top1 时两栈迎面撞满" style="max-width:880px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="ss-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="ss-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="ss-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="ss-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
<marker id="ss-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="440" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">链表实现共享栈：预建 4 个双向槽位夹在左右哨兵之间，两栈对向推进且此消彼长</text>
<line x1="0" y1="46" x2="880" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="82" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">① 初始空栈</text>
<text x="16" y="104" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">top0 == leftDummy</text>
<text x="16" y="124" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">top1 == rightDummy</text>
<text x="16" y="146" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">中间 4 颗空槽待分配</text>
<circle cx="290" cy="126" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="290" y="130.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L</text>
<circle cx="382" cy="126" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="382" y="130.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="474" cy="126" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="474" y="130.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="566" cy="126" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="566" y="130.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="658" cy="126" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="658" y="130.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="750" cy="126" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="750" y="130.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">R</text>
<line x1="311.0" y1="119.5" x2="360.0" y2="119.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="361.0" y1="132.5" x2="312.0" y2="132.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="403.0" y1="119.5" x2="452.0" y2="119.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="453.0" y1="132.5" x2="404.0" y2="132.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="495.0" y1="119.5" x2="544.0" y2="119.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="545.0" y1="132.5" x2="496.0" y2="132.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="587.0" y1="119.5" x2="636.0" y2="119.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="637.0" y1="132.5" x2="588.0" y2="132.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="679.0" y1="119.5" x2="728.0" y2="119.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="729.0" y1="132.5" x2="680.0" y2="132.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<rect x="265.6" y="56.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="290.0" y="72.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">top0</text><line x1="290.0" y1="80.0" x2="290.0" y2="104.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-acc)"/>
<rect x="725.6" y="56.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="750.0" y="72.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">top1</text><line x1="750.0" y1="80.0" x2="750.0" y2="104.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-suc)"/>
<line x1="0" y1="176" x2="880" y2="176" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="212" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">② 两端对向压栈</text>
<text x="16" y="234" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">push(0): top0 = top0->next</text>
<text x="16" y="254" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">push(1): top1 = top1->prev</text>
<text x="16" y="276" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">0 号压 10,20，1 号压 90</text>
<circle cx="290" cy="256" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="290" y="260.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L</text>
<circle cx="382" cy="256" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="382" y="261" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="474" cy="256" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="474" y="261" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<circle cx="566" cy="256" r="22" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="566" y="260.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="658" cy="256" r="22" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/><text x="658" y="261" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">90</text>
<circle cx="750" cy="256" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="750" y="260.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">R</text>
<line x1="311.0" y1="249.5" x2="360.0" y2="249.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="361.0" y1="262.5" x2="312.0" y2="262.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="403.0" y1="249.5" x2="452.0" y2="249.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="453.0" y1="262.5" x2="404.0" y2="262.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="495.0" y1="249.5" x2="544.0" y2="249.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="545.0" y1="262.5" x2="496.0" y2="262.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="587.0" y1="249.5" x2="636.0" y2="249.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="637.0" y1="262.5" x2="588.0" y2="262.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="679.0" y1="249.5" x2="728.0" y2="249.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="729.0" y1="262.5" x2="680.0" y2="262.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<rect x="449.6" y="186.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="474.0" y="202.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">top0</text><line x1="474.0" y1="210.0" x2="474.0" y2="234.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-acc)"/>
<rect x="633.6" y="186.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="658.0" y="202.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">top1</text><line x1="658.0" y1="210.0" x2="658.0" y2="234.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-suc)"/>
<line x1="0" y1="306" x2="880" y2="306" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="342" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--danger)">③ 迎面相邻即栈满</text>
<text x="16" y="364" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">top0->next == top1</text>
<text x="16" y="386" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">等价于数组的 top0 + 1 == top1</text>
<text x="16" y="406" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">任一侧出栈即立刻腾出槽位</text>
<circle cx="290" cy="390" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="290" y="394.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">L</text>
<circle cx="382" cy="390" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="382" y="395" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="474" cy="390" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="474" y="395" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="566" cy="390" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="566" y="395" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">30</text>
<circle cx="658" cy="390" r="22" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/><text x="658" y="395" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">90</text>
<circle cx="750" cy="390" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="750" y="394.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">R</text>
<line x1="311.0" y1="383.5" x2="360.0" y2="383.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="361.0" y1="396.5" x2="312.0" y2="396.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="403.0" y1="383.5" x2="452.0" y2="383.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="453.0" y1="396.5" x2="404.0" y2="396.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="495.0" y1="383.5" x2="544.0" y2="383.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="545.0" y1="396.5" x2="496.0" y2="396.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<line x1="587.0" y1="383.5" x2="636.0" y2="383.5" style="stroke:var(--danger);opacity:1" stroke-width="2.4" marker-end="url(#ss-dng)"/><line x1="637.0" y1="396.5" x2="588.0" y2="396.5" style="stroke:var(--danger);opacity:1" stroke-width="2.4" marker-end="url(#ss-dng)"/>
<line x1="679.0" y1="383.5" x2="728.0" y2="383.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/><line x1="729.0" y1="396.5" x2="680.0" y2="396.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#ss-cur)"/>
<rect x="541.6" y="318.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="566.0" y="334.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">top0</text><line x1="566.0" y1="342.0" x2="566.0" y2="368.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-acc)"/>
<rect x="633.6" y="318.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="658.0" y="334.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">top1</text><line x1="658.0" y1="342.0" x2="658.0" y2="368.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#ss-suc)"/>
<text x="612" y="446" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--danger)">两栈顶紧挨（3 + 1 = 4），共享池零碎片满载</text>
</svg>

运行期的每一次 `push` 和 `pop` 甚至连 `new` 与 `delete` 的开销都省掉了，本质上只是两根游标在预先织好的双向轨道上进退（纯形式 ② 移动）：

:::tabs
```cpp
#include <stdexcept>

class LinkedSharedStack {
private:
    struct DNode {
        int val;
        DNode* prev;
        DNode* next;
        DNode(int v = 0) : val(v), prev(nullptr), next(nullptr) {}
    };

    DNode* leftDummy;    // 左端哨兵（0 号栈栈底外侧）
    DNode* rightDummy;   // 右端哨兵（1 号栈栈底外侧）
    DNode* top0;         // 0 号栈栈顶游标
    DNode* top1;         // 1 号栈栈顶游标

public:
    explicit LinkedSharedStack(int capacity) {
        leftDummy = new DNode();
        DNode* tail = leftDummy;
        // 预先串起 capacity 颗双向槽位节点
        for (int i = 0; i < capacity; i++) {
            DNode* slot = new DNode();
            tail->next = slot;
            slot->prev = tail;
            tail = slot;
        }
        rightDummy = new DNode();
        tail->next = rightDummy;
        rightDummy->prev = tail;

        top0 = leftDummy;
        top1 = rightDummy;
    }

    ~LinkedSharedStack() {
        DNode* curr = leftDummy;
        while (curr != nullptr) {
            DNode* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    LinkedSharedStack(const LinkedSharedStack&) = delete;
    LinkedSharedStack& operator=(const LinkedSharedStack&) = delete;

    // 两栈顶迎面紧挨即满，等价于数组的 top0 + 1 == top1
    bool isFull() const {
        return top0->next == top1;
    }

    bool isEmpty(int stackId) const {
        return stackId == 0 ? (top0 == leftDummy) : (top1 == rightDummy);
    }

    // stackId 取 0（左栈）或 1（右栈）
    bool push(int stackId, int val) {
        if (isFull()) {
            return false;
        }
        if (stackId == 0) {
            top0 = top0->next;                // ② 移动：0 号栈顶沿 next 向右推进
            top0->val = val;
        } else {
            top1 = top1->prev;                // ② 移动：1 号栈顶沿 prev 向左推进
            top1->val = val;
        }
        return true;
    }

    bool pop(int stackId, int& out) {
        if (isEmpty(stackId)) {
            return false;
        }
        if (stackId == 0) {
            out = top0->val;
            top0 = top0->prev;                // ② 移动：0 号栈顶向左退回一格
        } else {
            out = top1->val;
            top1 = top1->next;                // ② 移动：1 号栈顶向右退回一格
        }
        return true;
    }

    int peek(int stackId) const {
        if (isEmpty(stackId)) {
            throw std::underflow_error("指定栈为空");
        }
        return stackId == 0 ? top0->val : top1->val;
    }
};
```

```java
public class LinkedSharedStack {
    private static final class DNode {
        int val;
        DNode prev;
        DNode next;
    }

    private final DNode leftDummy;
    private final DNode rightDummy;
    private DNode top0;
    private DNode top1;

    public LinkedSharedStack(int capacity) {
        leftDummy = new DNode();
        DNode tail = leftDummy;
        // 预先串起 capacity 颗双向槽位节点
        for (int i = 0; i < capacity; i++) {
            DNode slot = new DNode();
            tail.next = slot;
            slot.prev = tail;
            tail = slot;
        }
        rightDummy = new DNode();
        tail.next = rightDummy;
        rightDummy.prev = tail;

        top0 = leftDummy;
        top1 = rightDummy;
    }

    // 两栈顶迎面紧挨即满
    public boolean isFull() {
        return top0.next == top1;
    }

    public boolean isEmpty(int stackId) {
        return stackId == 0 ? top0 == leftDummy : top1 == rightDummy;
    }

    // stackId 取 0（左栈）或 1（右栈）
    public boolean push(int stackId, int val) {
        if (isFull()) {
            return false;
        }
        if (stackId == 0) {
            top0 = top0.next;                 // ② 移动：0 号栈顶沿 next 向右推进
            top0.val = val;
        } else {
            top1 = top1.prev;                 // ② 移动：1 号栈顶沿 prev 向左推进
            top1.val = val;
        }
        return true;
    }

    public int pop(int stackId) {
        if (isEmpty(stackId)) {
            throw new IllegalStateException("指定栈为空");
        }
        if (stackId == 0) {
            int val = top0.val;
            top0 = top0.prev;                 // ② 移动：0 号栈顶向左退回一格
            return val;
        } else {
            int val = top1.val;
            top1 = top1.next;                 // ② 移动：1 号栈顶向右退回一格
            return val;
        }
    }

    public int peek(int stackId) {
        if (isEmpty(stackId)) {
            throw new IllegalStateException("指定栈为空");
        }
        return stackId == 0 ? top0.val : top1.val;
    }
}
```
:::

## 三，队列（链队列）：哨兵守头，尾针追尾

栈是一端堵死，一端进出，队列则是两头通透的管道：**队尾只进，队头只出**。

既然单链表“头删是 $O(1)$，尾插在持有尾指针时也是 $O(1)$，唯独尾删是 $O(n)$”，那链队列的朝向就没有任何悬念了：**链头做队头负责出队，链尾做队尾负责入队**。

如果直接用裸的 `head` 和 `rear` 两根指针，空队列时两者都为 `nullptr`，入第一个元素时要同时改 `head` 和 `rear`，入第二个元素时又变成只改 `rear`，代码里到处都是分叉。更省心的标准写法是在链头立一颗永不销毁的哨兵节点 `dummy`（教材里常叫头结点）：

* **空队基准**：`dummy` 的 `next` 为空，`rear` 直接停在 `dummy` 身上。因此 **`dummy == rear` 就是队列为空的充要条件**。
* **尾插入队**：不管当前队列是空还是非空，入队永远是整齐划一的两句：`rear->next = node`（形式 ③）加 `rear = node`（形式 ②）。

> [!WARNING]
> **链队列唯一会咬人的坑，藏在“出队删掉最后一个元素”的那一瞬间。**
> 常规出队只做 `dummy->next = first->next`（形式 ④），`rear` 稳稳待在队尾不用动。可如果当前队列里只剩 `first` 这一颗独苗，`rear` 正好指着它！你把 `first` 从链上摘掉甚至 `delete` 释放之后，假如忘了把 `rear` 拉回 `dummy`，`rear` 就会变成指向已销毁内存的**悬垂野指针**，下一次再入队立刻崩溃。

把这三幕连起来看，尤其留意第三行那条把 `rear` 拽回 `dummy` 的绿色虚线：

<svg viewBox="0 0 860 468" width="100%" role="img" aria-label="链队列三步图解：入队在 rear 后挂新节点并后移 rear，常规出队让 dummy 跳过 first，删空最后一个节点时必须将 rear 拉回 dummy 防止悬垂指针" style="max-width:860px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="lq-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="lq-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="lq-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="lq-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="430" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">链队列的指针配合：dummy 守住出队口，rear 追着入队尾，删空瞬间必须把 rear 拉回 dummy</text>
<line x1="0" y1="46" x2="860" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="80" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">rear->next = node;</text>
<text x="16" y="100" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">rear = node;</text>
<text x="16" y="122" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--accent)">① 尾插入队：③ 改链 + ② 移动</text>
<circle cx="310" cy="128" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="310" y="132.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<circle cx="430" cy="128" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="430" y="133" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="550" cy="128" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="550" y="133" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<rect x="643.0" y="116.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="665" y="132" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="332.0" y1="128.0" x2="408.0" y2="128.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#lq-cur)"/>
<line x1="452.0" y1="128.0" x2="528.0" y2="128.0" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#lq-acc)"/>
<line x1="572.0" y1="128.0" x2="643.0" y2="128.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#lq-cur)"/>
<rect x="281.5" y="56.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="310.0" y="72.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">dummy</text><line x1="310.0" y1="80.0" x2="310.0" y2="106.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-wrn)"/>
<rect x="525.6" y="56.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="550.0" y="72.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rear</text><line x1="550.0" y1="80.0" x2="550.0" y2="106.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-suc)"/>
<line x1="0" y1="176" x2="860" y2="176" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="210" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">first = dummy->next;</text>
<text x="16" y="230" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">dummy->next = first->next;</text>
<text x="16" y="252" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--accent)">② 常规出队：④ 接链跨过队头</text>
<text x="16" y="274" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">还剩节点 20，rear 原地不动</text>
<circle cx="310" cy="266" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="310" y="270.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<circle cx="430" cy="266" r="22" style="fill:none;stroke:var(--line-strong);stroke-width:2" stroke-dasharray="4 3"/><text x="430" y="271" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--fg-muted)">10</text>
<circle cx="550" cy="266" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="550" y="271" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<rect x="643.0" y="254.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="665" y="270" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<path d="M 332 266 Q 430 208 528 266" fill="none" style="stroke:var(--accent)" stroke-width="2.4" marker-end="url(#lq-acc)"/>
<line x1="452.0" y1="266.0" x2="528.0" y2="266.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#lq-cur)"/>
<line x1="572.0" y1="266.0" x2="643.0" y2="266.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#lq-cur)"/>
<rect x="281.5" y="188.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="310.0" y="204.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">dummy</text><line x1="310.0" y1="212.0" x2="310.0" y2="244.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-wrn)"/>
<rect x="401.5" y="188.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="430.0" y="204.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">first</text><line x1="430.0" y1="212.0" x2="430.0" y2="244.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-acc)"/>
<rect x="525.6" y="188.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="550.0" y="204.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rear</text><line x1="550.0" y1="212.0" x2="550.0" y2="244.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-suc)"/>
<line x1="0" y1="314" x2="860" y2="314" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="348" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">if (rear == first)</text>
<text x="16" y="368" text-anchor="start" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">    rear = dummy;</text>
<text x="16" y="390" text-anchor="start" font-size="12" font-weight="600" style="fill:var(--success)">③ 删空特例：② 移动拉回 rear</text>
<text x="16" y="412" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">否则 rear 仍指着已释放的 20</text>
<circle cx="310" cy="404" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="310" y="408.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">D</text>
<rect x="408.0" y="392.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="430" y="408" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<circle cx="580" cy="404" r="22" style="fill:none;stroke:var(--line-strong);stroke-width:2" stroke-dasharray="4 3"/><text x="580" y="409" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--fg-muted)">20</text>
<line x1="332.0" y1="404.0" x2="408.0" y2="404.0" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#lq-acc)"/>
<rect x="247.5" y="328.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="276.0" y="344.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">dummy</text><line x1="276.0" y1="352.0" x2="304.0" y2="382.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-wrn)"/>
<rect x="321.6" y="328.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="346.0" y="344.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rear</text><line x1="346.0" y1="352.0" x2="316.0" y2="382.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-suc)"/>
<rect x="526.9" y="328.0" width="106.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="580.0" y="344.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">first (已释放)</text><line x1="580.0" y1="352.0" x2="580.0" y2="382.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#lq-acc)"/>
<path d="M 558 404 Q 450 452 332 414" fill="none" style="stroke:var(--success)" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#lq-suc)"/>
<text x="456" y="452" text-anchor="middle" font-size="11.5" style="fill:var(--success)">rear 从即将销毁的尾节点撤回 dummy，回到 dummy == rear 空队基准</text>
</svg>

把这个特例补上之后，整套链队列的实现干净利落：

:::tabs
```cpp
#include <stdexcept>

class LinkedQueue {
private:
    struct Node {
        int val;
        Node* next;
        Node(int v = 0, Node* n = nullptr) : val(v), next(n) {}
    };

    Node* dummy;   // 哨兵头节点，dummy->next 才是真正的队头
    Node* rear;    // 队尾游标，空队时停在 dummy 上
    int count;

public:
    LinkedQueue() : count(0) {
        dummy = new Node();
        rear = dummy;
    }

    ~LinkedQueue() {
        Node* curr = dummy;
        while (curr != nullptr) {
            Node* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    LinkedQueue(const LinkedQueue&) = delete;
    LinkedQueue& operator=(const LinkedQueue&) = delete;

    // 入队：空队与非空队代码完全统一
    void enqueue(int val) {
        Node* node = new Node(val);           // ① 新建：造出新节点
        rear->next = node;                    // ③ 改链：旧队尾接上新节点
        rear = node;                          // ② 移动：rear 跟到新队尾
        count++;
    }

    // 出队：摘下 dummy 后面的首元节点
    bool dequeue(int& out) {
        if (dummy == rear) {
            return false;
        }
        Node* first = dummy->next;            // ① 新建：记住真正的队头
        out = first->val;
        dummy->next = first->next;            // ④ 接链：dummy 跳过 first
        if (rear == first) {                  // 关键：删空瞬间必须把 rear 拉回 dummy
            rear = dummy;
        }
        delete first;
        count--;
        return true;
    }

    int front() const {
        if (dummy == rear) {
            throw std::underflow_error("队列为空");
        }
        return dummy->next->val;
    }

    bool isEmpty() const { return dummy == rear; }
    int size() const { return count; }
};
```

```java
public class LinkedQueue {
    private static final class Node {
        final int val;
        Node next;

        Node(int val) {
            this.val = val;
        }
    }

    private final Node dummy = new Node(0);
    private Node rear = dummy;
    private int count = 0;

    // 入队：空队与非空队代码完全统一
    public void enqueue(int val) {
        Node node = new Node(val);            // ① 新建：造出新节点
        rear.next = node;                     // ③ 改链：旧队尾接上新节点
        rear = node;                          // ② 移动：rear 跟到新队尾
        count++;
    }

    // 出队：摘下 dummy 后面的首元节点
    public int dequeue() {
        if (dummy == rear) {
            throw new IllegalStateException("队列为空");
        }
        Node first = dummy.next;              // ① 新建：记住真正的队头
        dummy.next = first.next;              // ④ 接链：dummy 跳过 first
        if (rear == first) {                  // 关键：删空瞬间必须把 rear 拉回 dummy
            rear = dummy;
        }
        count--;
        return first.val;
    }

    public int front() {
        if (dummy == rear) {
            throw new IllegalStateException("队列为空");
        }
        return dummy.next.val;
    }

    public boolean isEmpty() { return dummy == rear; }
    public int size() { return count; }
}
```
:::

## 四，循环队列：把单链表首尾咬合成环

在之前的[你的队列到底是空还是满](/posts/post-20261028/)里，我们详细聊过定长循环队列的由来：为了消除固定容量下的“假溢出”并复用出队腾出的旧空间，我们把存储单元首尾相接连成一圈。

在数组里，这个环是靠下标取模 `(i + 1) % (k + 1)` 算出来的虚环。而在链表里，我们根本不需要做任何算术取模，**直接把最后一颗节点的 `next` 指回第一颗节点，在内存里焊出一个真真正正的物理圆环**！

针对容量为 $k$ 的循环队列（可直接对齐 [力扣 622. 设计循环队列](https://leetcode.cn/problems/design-circular-queue/)），最经典的设计是预先串起 **$k + 1$ 颗单向节点**：

* **`frontPtr`**：指向当前队头元素所在的槽位。
* **`rearPtr`**：指向下一个等待写入的空槽位。
* **`lastPtr`**：顺手记一下最近一次写入的槽位。因为单向环没有 `prev` 指针，如果在 `rearPtr` 往前走之前用 `lastPtr = rearPtr` 留个影，查队尾 `Rear()` 也能做到不绕环的严格 $O(1)$。

为什么明明容量是 $k$，却要多串一颗节点凑成 $k + 1$ 颗？看看下面三幅环图就全明白了：

<svg viewBox="0 0 880 332" width="100%" role="img" aria-label="环形链表循环队列三态对照：容量为 3 时串起 4 个节点成环，frontPtr 等于 rearPtr 为空，入队写值后顺时针走一格，当 rearPtr 的 next 等于 frontPtr 时队满" style="max-width:880px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="cq-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="cq-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="cq-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="cq-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
<marker id="cq-dng" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--danger)"/></marker>
</defs>
<text x="440" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">环形单链表实现循环队列（容量 k = 3，预建 k + 1 = 4 颗节点首尾闭合）</text>
<line x1="295" y1="48" x2="295" y2="320" style="stroke:var(--line);stroke-width:1"/>
<line x1="585" y1="48" x2="585" y2="320" style="stroke:var(--line);stroke-width:1"/>
<text x="150" y="56" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">① 队空：frontPtr == rearPtr</text>
<circle cx="150" cy="126" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="150" y="130.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="216" cy="192" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="216" y="196.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="150" cy="258" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="150" y="262.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="84" cy="192" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="84" y="196.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<path d="M 174.0 130.5 A 66 66 0 0 1 211.5 168.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 211.5 216.0 A 66 66 0 0 1 174.0 253.5" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 126.0 253.5 A 66 66 0 0 1 88.5 216.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 88.5 168.0 A 66 66 0 0 1 126.0 130.5" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<rect x="63.2" y="66.0" width="81.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="104.0" y="82.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">frontPtr</text><line x1="104.0" y1="90.0" x2="144.0" y2="105.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-acc)"/>
<rect x="159.3" y="66.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="196.0" y="82.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rearPtr</text><line x1="196.0" y1="90.0" x2="156.0" y2="105.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-suc)"/>
<text x="150" y="312" text-anchor="middle" font-size="12" style="fill:var(--fg-muted)">两游标重合，环上 0 个有效元素</text>
<text x="440" y="56" text-anchor="middle" font-size="13" font-weight="600" style="fill:currentColor">② 入队 10, 20：写值并沿 next 顺移</text>
<circle cx="440" cy="126" r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="440" y="131" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="506" cy="192" r="21" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="506" y="197" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">20</text>
<circle cx="440" cy="258" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="440" y="262.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<circle cx="374" cy="192" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="374" y="196.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">·</text>
<path d="M 464.0 130.5 A 66 66 0 0 1 501.5 168.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 501.5 216.0 A 66 66 0 0 1 464.0 253.5" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 416.0 253.5 A 66 66 0 0 1 378.5 216.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 378.5 168.0 A 66 66 0 0 1 416.0 130.5" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<rect x="399.2" y="64.0" width="81.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="440.0" y="80.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">frontPtr</text><line x1="440.0" y1="88.0" x2="440.0" y2="105.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-acc)"/>
<rect x="509.3" y="122.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="546.0" y="138.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">lastPtr</text><line x1="546.0" y1="146.0" x2="522.0" y2="178.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-wrn)"/>
<rect x="489.3" y="260.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="526.0" y="276.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rearPtr</text><line x1="489.3" y1="272.0" x2="461.0" y2="262.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-suc)"/>
<text x="440" y="312" text-anchor="middle" font-size="12" style="fill:var(--fg-muted)">lastPtr 记队尾值，rearPtr 指下一空槽</text>
<text x="730" y="56" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--danger)">③ 队满：rearPtr->next == frontPtr</text>
<circle cx="730" cy="126" r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="730" y="131" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="796" cy="192" r="21" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="796" y="197" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="730" cy="258" r="21" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="730" y="263" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">30</text>
<circle cx="664" cy="192" r="21" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.8" stroke-dasharray="4 3"/><text x="664" y="196.5" text-anchor="middle" font-size="12.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">空槽</text>
<path d="M 754.0 130.5 A 66 66 0 0 1 791.5 168.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 791.5 216.0 A 66 66 0 0 1 754.0 253.5" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 706.0 253.5 A 66 66 0 0 1 668.5 216.0" fill="none" style="stroke:currentColor;opacity:0.55" stroke-width="1.7" marker-end="url(#cq-cur)"/>
<path d="M 668.5 168.0 A 66 66 0 0 1 706.0 130.5" fill="none" style="stroke:var(--danger)" stroke-width="2.5" marker-end="url(#cq-dng)"/>
<rect x="689.2" y="64.0" width="81.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="730.0" y="80.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">frontPtr</text><line x1="730.0" y1="88.0" x2="730.0" y2="105.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-acc)"/>
<rect x="779.3" y="260.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="816.0" y="276.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">lastPtr</text><line x1="779.3" y1="272.0" x2="751.0" y2="262.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-wrn)"/>
<rect x="593.3" y="248.0" width="73.4" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="630.0" y="264.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">rearPtr</text><line x1="630.0" y1="248.0" x2="658.0" y2="213.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#cq-suc)"/>
<text x="730" y="312" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--danger)">牺牲 1 个空槽，彻底分清队空与队满</text>
</svg>

如果只串 $k$ 颗节点，空队时 `frontPtr == rearPtr`，塞满 $k$ 个元素绕完一整圈之后还是 `frontPtr == rearPtr`，单凭两根游标根本分不清环上是空无一人还是座无虚席。**主动牺牲 1 颗空槽不存数据**，判空和判满就瞬间分道扬镳：

* **队空**：`frontPtr == rearPtr`
* **队满**：`rearPtr->next == frontPtr`（待写空槽的下一跳就是队头，再写就要把队头撞没了）

更妙的是，一旦初始化把环焊好，后续所有的入队与出队都退化成了最纯粹的形式 ② 游标顺移，运行期**零内存分配，零取模运算**，这就是内核与高性能网络引擎里环形缓冲区（Ring Buffer）的链式雏形。唯独要注意 C++ 析构时**必须先找一个切口把环剪断**（`frontPtr->next = nullptr`），否则释放循环会永无止境地转下去。

:::tabs
```cpp
class LinkedCircularQueue {
private:
    struct Node {
        int val;
        Node* next;
        Node(int v = 0) : val(v), next(nullptr) {}
    };

    Node* frontPtr;   // 指向当前队头槽位
    Node* rearPtr;    // 指向下一个待写空槽
    Node* lastPtr;    // 指向最近写入的队尾槽位，保证 Rear() 严格 O(1)

public:
    explicit LinkedCircularQueue(int k) {
        // 申请 k + 1 颗节点：k 颗存数据，1 颗做隔离空槽
        Node* head = new Node();
        Node* prev = head;
        for (int i = 0; i < k; i++) {
            Node* slot = new Node();
            prev->next = slot;
            prev = slot;
        }
        prev->next = head;                    // ③ 改链：尾接回首，闭合成环
        frontPtr = head;
        rearPtr = head;
        lastPtr = head;
    }

    ~LinkedCircularQueue() {
        // 先剪断环口，再按普通单链表逐颗释放
        Node* curr = frontPtr->next;
        frontPtr->next = nullptr;
        while (curr != nullptr) {
            Node* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    LinkedCircularQueue(const LinkedCircularQueue&) = delete;
    LinkedCircularQueue& operator=(const LinkedCircularQueue&) = delete;

    bool isEmpty() const { return frontPtr == rearPtr; }
    bool isFull() const { return rearPtr->next == frontPtr; }

    bool enQueue(int value) {
        if (isFull()) {
            return false;
        }
        rearPtr->val = value;
        lastPtr = rearPtr;                    // ② 移动：留存最新队尾位置
        rearPtr = rearPtr->next;              // ② 移动：待写游标顺时针走一格
        return true;
    }

    bool deQueue() {
        if (isEmpty()) {
            return false;
        }
        frontPtr = frontPtr->next;            // ② 移动：队头游标顺时针走一格
        return true;
    }

    int Front() const { return isEmpty() ? -1 : frontPtr->val; }
    int Rear() const { return isEmpty() ? -1 : lastPtr->val; }
};
```

```java
public class LinkedCircularQueue {
    private static final class Node {
        int val;
        Node next;
    }

    private Node frontPtr;
    private Node rearPtr;
    private Node lastPtr;

    public LinkedCircularQueue(int k) {
        // 申请 k + 1 颗节点：k 颗存数据，1 颗做隔离空槽
        Node head = new Node();
        Node prev = head;
        for (int i = 0; i < k; i++) {
            Node slot = new Node();
            prev.next = slot;
            prev = slot;
        }
        prev.next = head;                     // ③ 改链：尾接回首，闭合成环
        frontPtr = head;
        rearPtr = head;
        lastPtr = head;
    }

    public boolean isEmpty() { return frontPtr == rearPtr; }
    public boolean isFull() { return rearPtr.next == frontPtr; }

    public boolean enQueue(int value) {
        if (isFull()) {
            return false;
        }
        rearPtr.val = value;
        lastPtr = rearPtr;                    // ② 移动：留存最新队尾位置
        rearPtr = rearPtr.next;               // ② 移动：待写游标顺时针走一格
        return true;
    }

    public boolean deQueue() {
        if (isEmpty()) {
            return false;
        }
        frontPtr = frontPtr.next;             // ② 移动：队头游标顺时针走一格
        return true;
    }

    public int Front() { return isEmpty() ? -1 : frontPtr.val; }
    public int Rear() { return isEmpty() ? -1 : lastPtr.val; }
}
```
:::

## 五，双端队列：双哨兵双向链的终极对称美学

接下来是**双端队列（Deque，Double-Ended Queue）**，它把栈和队列的出入能力合二为一：队头能进能出，队尾也能进能出，四个操作全都要在 $O(1)$ 内完成（对应 [力扣 641. 设计循环双端队列](https://leetcode.cn/problems/design-circular-deque/)）。

单链表在这里彻底不够用了。即便你手里攥着 `tail` 指针，执行 `popBack()` 删掉尾节点之后，`tail` 还是退不回倒数第二个节点。所以双端队列的天然链式载体必然是**双向链表（`DNode`）**：每颗节点既伸出向右的 `next`，也伸出向左的 `prev`。

写双向链表最容易把人写崩溃的，是没有哨兵时的满屏 `if (head == nullptr)` 与 `if (tail == prev)`。想把双端队列写得干净利落，秘诀只有一句话：**在头尾各立一颗哨兵 `head` 和 `tail`，初始让 `head->next = tail` 且 `tail->prev = head`**。

这两颗门神往两端一站，边界特判就全消失了：

1. **队列里任何一颗真实数据节点，它的左边必定非空，右边也必定非空**。哪怕是插进空队列的第一颗节点，它也是堂堂正正地插在 `head` 与 `tail` 两颗非空节点之间！
2. 于是四个对外接口瞬间坍缩成**仅仅两个零分支的内部原语**：
   * **`insertBetween(left, node, right)`**：把新节点 `node` 缝进相邻节点 `left` 和 `right` 中间。头插 `pushFront` 就是传 `(head, node, head->next)`，尾插 `pushBack` 就是传 `(tail->prev, node, tail)`。
   * **`unlink(target)`**：把目标节点 `target` 从左右邻居中间摘出来。头删 `popFront` 就是摘 `head->next`，尾删 `popBack` 就是摘 `tail->prev`。

对照下图中间一栏的四步缝合与底下一栏的两步旁路，你会发现双向链表一旦加上双哨兵，指针代码反而比单链表更工整，连一行 `if` 特例都找不到：

<svg viewBox="0 0 880 564" width="100%" role="img" aria-label="双向链表实现双端队列：头尾双哨兵 H 和 T 夹住真实元素，插入原语 insertBetween 用四条箭头把新节点缝入相邻节点之间，删除原语 unlink 用上下两条弧线跨过目标节点" style="max-width:880px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="dq-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="dq-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="dq-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="dq-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="440" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">双端队列的双哨兵双向链底座：四个端口操作全部坍缩为 insertBetween 与 unlink 两个原语</text>
<line x1="0" y1="46" x2="880" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="78" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">① 头尾双哨兵结构</text>
<text x="16" y="100" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">任何真实节点左右必非空</text>
<text x="16" y="120" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">空队时 head &lt;-&gt; tail 直连</text>
<text x="16" y="140" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">彻底消灭全部 nullptr 分支</text>
<rect x="230.0" y="110.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="252" y="126" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<circle cx="348" cy="122" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="348" y="126.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="468" cy="122" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="468" y="127" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">10</text>
<circle cx="588" cy="122" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="588" y="127" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">20</text>
<circle cx="708" cy="122" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="708" y="126.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<rect x="782.0" y="110.0" width="44" height="24" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.5"/><text x="804" y="126" text-anchor="middle" font-size="12" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">null</text>
<line x1="326.0" y1="122.0" x2="275.0" y2="122.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#dq-cur)"/>
<line x1="369.0" y1="115.5" x2="446.0" y2="115.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#dq-acc)"/><line x1="447.0" y1="128.5" x2="370.0" y2="128.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#dq-acc)"/>
<line x1="489.0" y1="115.5" x2="566.0" y2="115.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#dq-cur)"/><line x1="567.0" y1="128.5" x2="490.0" y2="128.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#dq-cur)"/>
<line x1="609.0" y1="115.5" x2="686.0" y2="115.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#dq-suc)"/><line x1="687.0" y1="128.5" x2="610.0" y2="128.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#dq-suc)"/>
<line x1="730.0" y1="122.0" x2="781.0" y2="122.0" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#dq-cur)"/>
<rect x="323.6" y="54.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="348.0" y="70.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">head</text><line x1="348.0" y1="78.0" x2="348.0" y2="100.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<rect x="683.6" y="54.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="708.0" y="70.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">tail</text><line x1="708.0" y1="78.0" x2="708.0" y2="100.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<text x="408" y="164" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--accent)">▲ 前端缝隙 (head, head->next)</text>
<text x="648" y="164" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--success)">▲ 后端缝隙 (tail->prev, tail)</text>
<line x1="0" y1="182" x2="880" y2="182" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="214" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--accent)">② insertBetween(left, node, right)</text>
<text x="16" y="238" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">1. node->prev = left;</text>
<text x="16" y="256" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">2. node->next = right;</text>
<text x="16" y="274" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">3. left->next = node;</text>
<text x="16" y="292" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">4. right->prev = node;</text>
<text x="16" y="316" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">pushFront 传 (head, X, head->next)</text>
<text x="16" y="334" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">pushBack  传 (tail->prev, X, tail)</text>
<circle cx="390" cy="232" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="390" y="237" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">L</text>
<circle cx="650" cy="232" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="650" y="237" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">R</text>
<circle cx="520" cy="308" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="520" y="313" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">X</text>
<line x1="412.0" y1="227.0" x2="627.0" y2="227.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<line x1="628.0" y1="238.0" x2="413.0" y2="238.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<rect x="297.6" y="220.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="322.0" y="236.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">left</text><line x1="346.4" y1="232.0" x2="367.0" y2="232.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<rect x="689.5" y="220.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="718.0" y="236.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">right</text><line x1="689.5" y1="232.0" x2="673.0" y2="232.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<rect x="495.6" y="346.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="520.0" y="362.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">node</text><line x1="520.0" y1="346.0" x2="520.0" y2="331.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-suc)"/>
<path d="M 499 306 Q 422 302 398 253" fill="none" style="stroke:var(--success)" stroke-width="2.1" marker-end="url(#dq-suc)"/>
<text x="412" y="314" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--success)">① prev</text>
<path d="M 541 306 Q 618 302 642 253" fill="none" style="stroke:var(--success)" stroke-width="2.1" marker-end="url(#dq-suc)"/>
<text x="628" y="314" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--success)">② next</text>
<path d="M 411 242 Q 474 252 505 289" fill="none" style="stroke:var(--accent)" stroke-width="2.3" marker-end="url(#dq-acc)"/>
<text x="486" y="250" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--accent)">③ next</text>
<path d="M 629 242 Q 566 252 535 289" fill="none" style="stroke:var(--accent)" stroke-width="2.3" marker-end="url(#dq-acc)"/>
<text x="554" y="250" text-anchor="middle" font-size="11" font-weight="600" style="fill:var(--accent)">④ prev</text>
<line x1="0" y1="382" x2="880" y2="382" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="414" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--accent)">③ unlink(target)</text>
<text x="16" y="438" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">left = target->prev;</text>
<text x="16" y="456" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">right = target->next;</text>
<text x="16" y="474" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">left->next = right;</text>
<text x="16" y="492" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">right->prev = left;</text>
<text x="16" y="516" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">popFront 摘 head->next，popBack 摘 tail->prev</text>
<circle cx="390" cy="480" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="390" y="485" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">L</text>
<circle cx="520" cy="480" r="22" style="fill:none;stroke:var(--line-strong);stroke-width:2" stroke-dasharray="4 3"/><text x="520" y="485" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--fg-muted)">X</text>
<circle cx="650" cy="480" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="650" y="485" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">R</text>
<rect x="297.6" y="468.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="322.0" y="484.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">left</text><line x1="346.4" y1="480.0" x2="367.0" y2="480.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<rect x="487.4" y="412.0" width="65.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="520.0" y="428.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">target</text><line x1="520.0" y1="436.0" x2="520.0" y2="457.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-acc)"/>
<rect x="689.5" y="468.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="718.0" y="484.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">right</text><line x1="689.5" y1="480.0" x2="673.0" y2="480.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#dq-wrn)"/>
<line x1="412.0" y1="476.0" x2="497.0" y2="476.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<line x1="542.0" y1="476.0" x2="627.0" y2="476.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<line x1="498.0" y1="484.0" x2="413.0" y2="484.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<line x1="628.0" y1="484.0" x2="543.0" y2="484.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#dq-cur)"/>
<path d="M 404 462 Q 520 344 636 462" fill="none" style="stroke:var(--accent)" stroke-width="2.4" marker-end="url(#dq-acc)"/>
<path d="M 634 497 Q 520 558 406 497" fill="none" style="stroke:var(--success)" stroke-width="2.4" marker-end="url(#dq-suc)"/>
<text x="520" y="394" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">left->next = right</text>
<text x="520" y="548" text-anchor="middle" font-size="11.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">right->prev = left</text>
</svg>

特别留意 `insertBetween` 里因为我们直接把 `left` 和 `right` 作为显式参数传了进来，四条 `③ 改链` 语句甚至**连先后顺序都不敏感**：不管先改新节点自己的两根线还是先改左右邻居的两根线，都不会弄丢任何节点引用。这正是把相邻边界抽成参数带来的意外红利。

:::tabs
```cpp
class LinkedDeque {
private:
    struct DNode {
        int val;
        DNode* prev;
        DNode* next;
        DNode(int v = 0) : val(v), prev(nullptr), next(nullptr) {}
    };

    DNode* head;       // 头哨兵
    DNode* tail;       // 尾哨兵
    int count;
    int capacity;      // 容量上限，默认给极大值即为无界双端队列

    // 原语 1：把 node 缝进相邻的 left 与 right 之间（四条 ③ 改链，零分支）
    void insertBetween(DNode* left, DNode* node, DNode* right) {
        node->prev = left;
        node->next = right;
        left->next = node;
        right->prev = node;
        count++;
    }

    // 原语 2：把真实节点 target 摘除并释放（两条 ③ 改链旁路，零分支）
    int unlink(DNode* target) {
        int val = target->val;
        DNode* left = target->prev;           // ① 新建：记住左邻
        DNode* right = target->next;          // ① 新建：记住右邻
        left->next = right;                   // ③ 改链：左邻跨过 target
        right->prev = left;                   // ③ 改链：右邻跨过 target
        delete target;
        count--;
        return val;
    }

public:
    explicit LinkedDeque(int cap = 1000000) : count(0), capacity(cap) {
        head = new DNode();
        tail = new DNode();
        head->next = tail;
        tail->prev = head;
    }

    ~LinkedDeque() {
        DNode* curr = head;
        while (curr != nullptr) {
            DNode* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    LinkedDeque(const LinkedDeque&) = delete;
    LinkedDeque& operator=(const LinkedDeque&) = delete;

    bool isEmpty() const { return count == 0; }
    bool isFull() const { return count == capacity; }
    int size() const { return count; }

    bool pushFront(int val) {
        if (isFull()) return false;
        insertBetween(head, new DNode(val), head->next);
        return true;
    }

    bool pushBack(int val) {
        if (isFull()) return false;
        insertBetween(tail->prev, new DNode(val), tail);
        return true;
    }

    bool popFront(int& out) {
        if (isEmpty()) return false;
        out = unlink(head->next);
        return true;
    }

    bool popBack(int& out) {
        if (isEmpty()) return false;
        out = unlink(tail->prev);
        return true;
    }

    int getFront() const { return isEmpty() ? -1 : head->next->val; }
    int getRear() const { return isEmpty() ? -1 : tail->prev->val; }
};
```

```java
public class LinkedDeque {
    private static final class DNode {
        final int val;
        DNode prev;
        DNode next;

        DNode(int val) {
            this.val = val;
        }
    }

    private final DNode head = new DNode(0);
    private final DNode tail = new DNode(0);
    private int count = 0;
    private final int capacity;

    public LinkedDeque(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    // 原语 1：把 node 缝进相邻的 left 与 right 之间（零分支）
    private void insertBetween(DNode left, DNode node, DNode right) {
        node.prev = left;
        node.next = right;
        left.next = node;
        right.prev = node;
        count++;
    }

    // 原语 2：把真实节点 target 从左右邻居之间摘除（零分支）
    private int unlink(DNode target) {
        DNode left = target.prev;             // ① 新建：记住左邻
        DNode right = target.next;            // ① 新建：记住右邻
        left.next = right;                    // ③ 改链：左邻跨过 target
        right.prev = left;                    // ③ 改链：右邻跨过 target
        count--;
        return target.val;
    }

    public boolean isEmpty() { return count == 0; }
    public boolean isFull() { return count == capacity; }
    public int size() { return count; }

    public boolean pushFront(int val) {
        if (isFull()) return false;
        insertBetween(head, new DNode(val), head.next);
        return true;
    }

    public boolean pushBack(int val) {
        if (isFull()) return false;
        insertBetween(tail.prev, new DNode(val), tail);
        return true;
    }

    public int popFront() {
        if (isEmpty()) throw new IllegalStateException("双端队列为空");
        return unlink(head.next);
    }

    public int popBack() {
        if (isEmpty()) throw new IllegalStateException("双端队列为空");
        return unlink(tail.prev);
    }

    public int getFront() { return isEmpty() ? -1 : head.next.val; }
    public int getRear() { return isEmpty() ? -1 : tail.prev.val; }
}
```
:::

## 六，前中后队列：给双端队列加一根中点游标（力扣 1670）

刚搭好双端队列，立刻就能拿它去打一道非常经典的进阶设计题：[力扣 1670. 设计前中后队列](https://leetcode.cn/problems/design-front-middle-back-queue/)。

题目要求我们在双端队列原有的头尾四个操作（`pushFront`，`pushBack`，`popFront`，`popBack`）之上，再开一扇“正中间”的门，支持 **`pushMiddle(val)`** 和 **`popMiddle()`**，并且约定：**当存在两个正中间位置（即队列长度为偶数）时，一律选择靠前的那一个**。

很多人刷这题时的第一反应是拿两个标准库 `Deque` 一左一右拼起来，每次操作完来回倒腾元素配平长度。其实你手里既然已经有了第五节的**双哨兵双向链表**，根本不需要拆成两截：直接在原本的那条双向链中央**多驻扎一根 `mid` 游标**，就能把六个接口全部写成严格 $O(1)$。

写对单链 `mid` 游标的核心，是先立下一条雷打不动的**指针不变量**：

> **不变量约定**：当队列非空（元素个数为 `count`）时，**`mid` 永远指向从左往右数第 $\lfloor (\text{count} + 1) / 2 \rfloor$ 颗真实节点（也就是左中位数）**。空队列（`count == 0`）时，让 `mid` 暂驻在头哨兵 `head` 上。

为什么选“左中位数”做锚点？因为题目说了“两个中间位置时选靠前的那个”，这意味着**无论什么时候调用 `popMiddle()`，待删除的目标节点 100% 就是 `mid` 当前指着的那颗节点本身**，连半步都不用找！

而且因为每次操作只增删 1 颗节点，队列长度 `count` 只改变 $1$，左中位数的位置最多只会向左或向右平移 $1$ 格。我们完全复用第五节写好的 `insertBetween` 和 `unlink` 两个原语，只要在增删前后按奇偶性微调一步 `mid`（纯形式 ② 移动）即可：

1. **中点插入 `pushMiddle(val)`**：
   * 若插入前 `count` 为**偶数**（含 `count == 0` 时 `mid == head`）：比如 `[1, 2]` 里 `mid` 指着 `1`，正中插入 `3` 要变成 `[1, 3, 2]`，新节点正好插在 **`mid` 右侧** `insertBetween(mid, node, mid->next)`。注意 `count == 0` 时 `mid` 是 `head`，这句刚好插在 `head` 和 `tail` 之间，连空队列特判都省了！
   * 若插入前 `count` 为**奇数**：比如 `[1, 3, 2]` 里 `mid` 指着 `3`，再插入 `4` 按“靠前优先”要变成 `[1, 4, 3, 2]`，新节点正好挤在 **`mid` 左侧** `insertBetween(mid->prev, node, mid)`。
   * 两种情况插完之后，新节点自己就是新的左中位数，统一令 `mid = node`。
2. **中点弹出 `popMiddle()`**：
   * 先用 `victim = mid` 锁定待删节点。**务必在 `unlink(victim)` 销毁它之前先把 `mid` 挪走**：删前 `count == 1` 则退回 `head`，删前 `count` 为偶数（如 `[1, 4, 3, 2]` 删 `4` 剩 `[1, 3, 2]`）则右移 `mid = victim->next`，删前 `count` 为奇数（如 `[4, 3, 2]` 删 `3` 剩 `[4, 2]`）则左移 `mid = victim->prev`。
3. **头尾四操作对 `mid` 的推拉效应**：
   * `pushFront`（插后看新 `count`）：`count == 1` 时 `mid = node`，新 `count` 为偶数时前端多塞了一颗，把中位数相对往左顶了一格，`mid = mid->prev`。
   * `pushBack`（插后看新 `count`）：`count == 1` 时 `mid = node`，新 `count` 为奇数时后端多塞了一颗，把中位数往右拉了一格，`mid = mid->next`。
   * `popFront`（删前看旧 `count`）：`count == 1` 时退回 `head`，旧 `count` 为偶数时前端少了一颗，先令 `mid = mid->next` 再 `unlink(head->next)`（注意当 `count == 2` 时 `head->next` 恰好就是 `mid` 本人，先右移再摘除同样完美避开了悬垂指针！）。
   * `popBack`（删前看旧 `count`）：`count == 1` 时退回 `head`，旧 `count` 为奇数时后端少了一颗，先令 `mid = mid->prev` 再 `unlink(tail->prev)`。

跟着官方示例 `[1, 2] -> pushMiddle(3) -> pushMiddle(4) -> popMiddle()` 走一遍下图，四步变化就全清楚了：

<svg viewBox="0 0 880 558" width="100%" role="img" aria-label="前中后队列四步图解：偶长 [1,2] 时 mid 指左中位数 1，偶长 pushMiddle(3) 插在 mid 右侧变为 [1,3,2]，奇长 pushMiddle(4) 插在 mid 左侧变为 [1,4,3,2]，popMiddle 直接摘除 mid 并按奇偶把 mid 平移到邻居" style="max-width:880px;height:auto;margin:0 auto;display:block">
<defs>
<marker id="fm-cur" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:currentColor"/></marker>
<marker id="fm-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--accent)"/></marker>
<marker id="fm-suc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--success)"/></marker>
<marker id="fm-wrn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" style="fill:var(--warning)"/></marker>
</defs>
<text x="440" y="28" text-anchor="middle" font-size="14" style="fill:currentColor">前中后队列（力扣 1670）：mid 始终锚定左中位数（第 ⌊(count+1)/2⌋ 颗），每次增删最多平移 1 格</text>
<line x1="0" y1="46" x2="880" y2="46" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="78" text-anchor="start" font-size="12.5" font-weight="600" style="fill:currentColor">① 偶长基准：队列 [1, 2]（count = 2）</text>
<text x="16" y="100" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">两个正中候选时，题目规定靠前优先</text>
<text x="16" y="120" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">因此 mid 固定指着左中位数 1</text>
<circle cx="356" cy="118" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="356" y="122.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="468" cy="118" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="468" y="123" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">1</text>
<circle cx="580" cy="118" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="580" y="123" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">2</text>
<circle cx="692" cy="118" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="692" y="122.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<line x1="377.0" y1="111.5" x2="446.0" y2="111.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="447.0" y1="124.5" x2="378.0" y2="124.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="489.0" y1="111.5" x2="558.0" y2="111.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="559.0" y1="124.5" x2="490.0" y2="124.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="601.0" y1="111.5" x2="670.0" y2="111.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="671.0" y1="124.5" x2="602.0" y2="124.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<rect x="331.6" y="52.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="356.0" y="68.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">head</text><line x1="356.0" y1="76.0" x2="356.0" y2="96.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-wrn)"/>
<rect x="447.7" y="52.0" width="40.6" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="468.0" y="68.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">mid</text><line x1="468.0" y1="76.0" x2="468.0" y2="96.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-acc)"/>
<rect x="667.6" y="52.0" width="48.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="692.0" y="68.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">tail</text><line x1="692.0" y1="76.0" x2="692.0" y2="96.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-wrn)"/>
<line x1="0" y1="164" x2="880" y2="164" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="196" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--accent)">② 原长为偶：pushMiddle(3)</text>
<text x="16" y="218" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">insertBetween(mid, node, mid->next);</text>
<text x="16" y="238" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">mid = node;  // 接管新正中</text>
<text x="16" y="260" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">插在旧 mid 右侧，队列变为 [1, 3, 2]</text>
<circle cx="340" cy="240" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="340" y="244.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="440" cy="240" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="440" y="245" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">1</text>
<circle cx="540" cy="240" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="540" y="245" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">3</text>
<circle cx="640" cy="240" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="640" y="245" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">2</text>
<circle cx="740" cy="240" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="740" y="244.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<line x1="361.0" y1="233.5" x2="418.0" y2="233.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="419.0" y1="246.5" x2="362.0" y2="246.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="461.0" y1="233.5" x2="518.0" y2="233.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#fm-acc)"/><line x1="519.0" y1="246.5" x2="462.0" y2="246.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#fm-acc)"/>
<line x1="561.0" y1="233.5" x2="618.0" y2="233.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#fm-acc)"/><line x1="619.0" y1="246.5" x2="562.0" y2="246.5" style="stroke:var(--accent);opacity:1" stroke-width="2.4" marker-end="url(#fm-acc)"/>
<line x1="661.0" y1="233.5" x2="718.0" y2="233.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="719.0" y1="246.5" x2="662.0" y2="246.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<rect x="495.1" y="172.0" width="89.8" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="540.0" y="188.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">mid (新插入)</text><line x1="540.0" y1="196.0" x2="540.0" y2="218.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-acc)"/>
<line x1="0" y1="288" x2="880" y2="288" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="320" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--success)">③ 原长为奇：pushMiddle(4)</text>
<text x="16" y="342" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">insertBetween(mid->prev, node, mid);</text>
<text x="16" y="362" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">mid = node;  // 挤在旧 mid 前面</text>
<text x="16" y="384" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">插在旧 mid 左侧，队列变为 [1, 4, 3, 2]</text>
<circle cx="316" cy="364" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="316" y="368.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="408" cy="364" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="408" y="369" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">1</text>
<circle cx="500" cy="364" r="22" style="fill:color-mix(in oklab, var(--success) 15%, var(--surface));stroke:var(--success);stroke-width:2"/><text x="500" y="369" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">4</text>
<circle cx="592" cy="364" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="592" y="369" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">3</text>
<circle cx="684" cy="364" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="684" y="369" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">2</text>
<circle cx="776" cy="364" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="776" y="368.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<line x1="337.0" y1="357.5" x2="386.0" y2="357.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="387.0" y1="370.5" x2="338.0" y2="370.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="429.0" y1="357.5" x2="478.0" y2="357.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#fm-suc)"/><line x1="479.0" y1="370.5" x2="430.0" y2="370.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#fm-suc)"/>
<line x1="521.0" y1="357.5" x2="570.0" y2="357.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#fm-suc)"/><line x1="571.0" y1="370.5" x2="522.0" y2="370.5" style="stroke:var(--success);opacity:1" stroke-width="2.4" marker-end="url(#fm-suc)"/>
<line x1="613.0" y1="357.5" x2="662.0" y2="357.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="663.0" y1="370.5" x2="614.0" y2="370.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="705.0" y1="357.5" x2="754.0" y2="357.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="755.0" y1="370.5" x2="706.0" y2="370.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<rect x="451.0" y="296.0" width="98.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--success);stroke-width:1.5"/><text x="500.0" y="312.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--success)">mid (新左中位)</text><line x1="500.0" y1="320.0" x2="500.0" y2="342.0" style="stroke:var(--success);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-suc)"/>
<line x1="0" y1="412" x2="880" y2="412" style="stroke:var(--line);stroke-width:1"/>
<text x="16" y="444" text-anchor="start" font-size="12.5" font-weight="600" style="fill:var(--accent)">④ 中点弹出：popMiddle()</text>
<text x="16" y="466" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:currentColor">victim = mid;  // 必就是待删节点</text>
<text x="16" y="486" text-anchor="start" font-size="11.5" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">偶长 mid = mid->next; 奇长 mid->prev;</text>
<text x="16" y="508" text-anchor="start" font-size="11.5" style="fill:var(--fg-muted)">先逃离 victim 再调用 unlink(victim)</text>
<circle cx="316" cy="492" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="316" y="496.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">H</text>
<circle cx="408" cy="492" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="408" y="497" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">1</text>
<circle cx="500" cy="492" r="22" style="fill:none;stroke:var(--line-strong);stroke-width:2" stroke-dasharray="4 3"/><text x="500" y="497" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--fg-muted)">4</text>
<circle cx="592" cy="492" r="22" style="fill:var(--accent);stroke:var(--accent);stroke-width:2"/><text x="592" y="497" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:var(--accent-fg)">3</text>
<circle cx="684" cy="492" r="22" style="fill:var(--accent-soft);stroke:var(--accent);stroke-width:2"/><text x="684" y="497" text-anchor="middle" font-size="14.5" font-weight="600" style="fill:currentColor">2</text>
<circle cx="776" cy="492" r="22" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:2"/><text x="776" y="496.5" text-anchor="middle" font-size="12.5" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--fg-muted)">T</text>
<line x1="337.0" y1="485.5" x2="386.0" y2="485.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="387.0" y1="498.5" x2="338.0" y2="498.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="430.0" y1="488.0" x2="477.0" y2="488.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#fm-cur)"/>
<line x1="478.0" y1="496.0" x2="431.0" y2="496.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#fm-cur)"/>
<line x1="522.0" y1="488.0" x2="569.0" y2="488.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#fm-cur)"/>
<line x1="570.0" y1="496.0" x2="523.0" y2="496.0" style="stroke:currentColor;opacity:0.35" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#fm-cur)"/>
<path d="M 422 474 Q 500 374 578 474" fill="none" style="stroke:var(--accent)" stroke-width="2.2" marker-end="url(#fm-acc)"/>
<path d="M 576 508 Q 500 554 424 508" fill="none" style="stroke:var(--success)" stroke-width="2.2" marker-end="url(#fm-suc)"/>
<line x1="613.0" y1="485.5" x2="662.0" y2="485.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="663.0" y1="498.5" x2="614.0" y2="498.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<line x1="705.0" y1="485.5" x2="754.0" y2="485.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/><line x1="755.0" y1="498.5" x2="706.0" y2="498.5" style="stroke:currentColor;opacity:0.55" stroke-width="1.6" marker-end="url(#fm-cur)"/>
<rect x="467.4" y="432.0" width="65.2" height="24" rx="7" style="fill:var(--surface);stroke:var(--warning);stroke-width:1.5"/><text x="500.0" y="448.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--warning)">victim</text><line x1="500.0" y1="456.0" x2="500.0" y2="469.0" style="stroke:var(--warning);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-wrn)"/>
<rect x="569.5" y="418.0" width="57.0" height="24" rx="7" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.5"/><text x="598.0" y="434.0" text-anchor="middle" font-size="12" font-weight="600" font-family="ui-monospace,'Cascadia Mono','SFMono-Regular',Consolas,monospace" style="fill:var(--accent)">新 mid</text><line x1="598.0" y1="442.0" x2="594.0" y2="469.0" style="stroke:var(--accent);stroke-width:1.6" stroke-dasharray="4 3" marker-end="url(#fm-acc)"/>
</svg>

把这套游标纪律落成代码，六个接口没有一个循环，全是实打实的严格 $O(1)$：

:::tabs
```cpp
class FrontMiddleBackQueue {
private:
    struct DNode {
        int val;
        DNode* prev;
        DNode* next;
        DNode(int v = 0) : val(v), prev(nullptr), next(nullptr) {}
    };

    DNode* head;   // 头哨兵
    DNode* tail;   // 尾哨兵
    DNode* mid;    // 锚定左中位数节点（第 (count + 1) / 2 颗），空队时停在 head
    int count;

    // 复用双端队列原语 1：零分支缝入新节点
    void insertBetween(DNode* left, DNode* node, DNode* right) {
        node->prev = left;
        node->next = right;
        left->next = node;
        right->prev = node;
        count++;
    }

    // 复用双端队列原语 2：零分支旁路摘除并释放
    int unlink(DNode* target) {
        int val = target->val;
        DNode* left = target->prev;
        DNode* right = target->next;
        left->next = right;
        right->prev = left;
        delete target;
        count--;
        return val;
    }

public:
    FrontMiddleBackQueue() : count(0) {
        head = new DNode();
        tail = new DNode();
        head->next = tail;
        tail->prev = head;
        mid = head;
    }

    ~FrontMiddleBackQueue() {
        DNode* curr = head;
        while (curr != nullptr) {
            DNode* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    FrontMiddleBackQueue(const FrontMiddleBackQueue&) = delete;
    FrontMiddleBackQueue& operator=(const FrontMiddleBackQueue&) = delete;

    void pushFront(int val) {
        DNode* node = new DNode(val);
        insertBetween(head, node, head->next);
        if (count == 1) {
            mid = node;                       // 0 -> 1：首颗节点成为 mid
        } else if (count % 2 == 0) {
            mid = mid->prev;                  // 奇 -> 偶：前端添新，中点左移一格
        }
    }

    void pushMiddle(int val) {
        DNode* node = new DNode(val);
        if (count % 2 == 0) {
            insertBetween(mid, node, mid->next);      // 原偶（含 0）：插在 mid 右侧
        } else {
            insertBetween(mid->prev, node, mid);      // 原奇：挤在旧 mid 左侧
        }
        mid = node;                           // 新节点直接接管新左中位数
    }

    void pushBack(int val) {
        DNode* node = new DNode(val);
        insertBetween(tail->prev, node, tail);
        if (count == 1) {
            mid = node;                       // 0 -> 1：首颗节点成为 mid
        } else if (count % 2 == 1) {
            mid = mid->next;                  // 偶 -> 奇：后端添新，中点右移一格
        }
    }

    int popFront() {
        if (count == 0) return -1;
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 0) {
            mid = mid->next;                  // 偶 -> 奇：先右移逃离可能被删的 mid
        }
        return unlink(head->next);
    }

    int popMiddle() {
        if (count == 0) return -1;
        DNode* victim = mid;                  // ① 新建：左中位数必就是待删节点
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 0) {
            mid = victim->next;               // 偶 -> 奇：右邻接替正中位置
        } else {
            mid = victim->prev;               // 奇 -> 偶：退回左中位数
        }
        return unlink(victim);
    }

    int popBack() {
        if (count == 0) return -1;
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 1) {
            mid = mid->prev;                  // 奇 -> 偶：先左退 mid 再摘尾节点
        }
        return unlink(tail->prev);
    }
};
```

```java
public class FrontMiddleBackQueue {
    private static final class DNode {
        final int val;
        DNode prev;
        DNode next;

        DNode(int val) {
            this.val = val;
        }
    }

    private final DNode head = new DNode(0);
    private final DNode tail = new DNode(0);
    private DNode mid = head;   // 锚定左中位数节点（第 (count + 1) / 2 颗），空队时停在 head
    private int count = 0;

    public FrontMiddleBackQueue() {
        head.next = tail;
        tail.prev = head;
    }

    // 复用双端队列原语 1：零分支缝入新节点
    private void insertBetween(DNode left, DNode node, DNode right) {
        node.prev = left;
        node.next = right;
        left.next = node;
        right.prev = node;
        count++;
    }

    // 复用双端队列原语 2：零分支旁路摘除
    private int unlink(DNode target) {
        DNode left = target.prev;
        DNode right = target.next;
        left.next = right;
        right.prev = left;
        count--;
        return target.val;
    }

    public void pushFront(int val) {
        DNode node = new DNode(val);
        insertBetween(head, node, head.next);
        if (count == 1) {
            mid = node;                       // 0 -> 1：首颗节点成为 mid
        } else if (count % 2 == 0) {
            mid = mid.prev;                   // 奇 -> 偶：前端添新，中点左移一格
        }
    }

    public void pushMiddle(int val) {
        DNode node = new DNode(val);
        if (count % 2 == 0) {
            insertBetween(mid, node, mid.next);       // 原偶（含 0）：插在 mid 右侧
        } else {
            insertBetween(mid.prev, node, mid);       // 原奇：挤在旧 mid 左侧
        }
        mid = node;                           // 新节点直接接管新左中位数
    }

    public void pushBack(int val) {
        DNode node = new DNode(val);
        insertBetween(tail.prev, node, tail);
        if (count == 1) {
            mid = node;                       // 0 -> 1：首颗节点成为 mid
        } else if (count % 2 == 1) {
            mid = mid.next;                   // 偶 -> 奇：后端添新，中点右移一格
        }
    }

    public int popFront() {
        if (count == 0) return -1;
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 0) {
            mid = mid.next;                   // 偶 -> 奇：先右移逃离可能被删的 mid
        }
        return unlink(head.next);
    }

    public int popMiddle() {
        if (count == 0) return -1;
        DNode victim = mid;                   // ① 新建：左中位数必就是待删节点
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 0) {
            mid = victim.next;                // 偶 -> 奇：右邻接替正中位置
        } else {
            mid = victim.prev;                // 奇 -> 偶：退回左中位数
        }
        return unlink(victim);
    }

    public int popBack() {
        if (count == 0) return -1;
        if (count == 1) {
            mid = head;
        } else if (count % 2 == 1) {
            mid = mid.prev;                   // 奇 -> 偶：先左退 mid 再摘尾节点
        }
        return unlink(tail.prev);
    }
}
```
:::

## 七，横向复盘：六种链式结构的设计账本

一口气把六个容器手搓完，回头把它们摊在一张表里对比，你会发现所谓“设计链式数据结构”，来回权衡的其实就是三件事：**选单向还是双向节点，要不要立哨兵抹掉边界分支，以及需要在链上驻扎几根关键位置游标**。

| 结构 | 节点形态 | 哨兵与游标配置 | 空间分配模式 | 判空条件 | 判满条件 | 最容易踩的边界坑 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **顺序栈** | 单向 `Node` | 无哨兵，单 `topNode` | 动态 `new` + 容量计数 | `topNode == nullptr` | `count == capacity` | 把栈顶误放链尾，导致 `pop` 退化成 $O(n)$ |
| **共享栈** | 双向 `DNode` | 左右双哨兵 + `top0` `top1` | 预分配 `capacity` 颗槽位 | `top0 == L` 或 `top1 == R` | `top0->next == top1` | 忘了立两端哨兵，导致空栈与首元素入栈被迫分叉 |
| **链队列** | 单向 `Node` | 单头哨兵 `dummy` + `rear` | 动态 `new` 按需伸缩 | `dummy == rear` | 无上限（受限于内存） | 出队删掉最后一颗节点时，忘了把 `rear` 拉回 `dummy` |
| **循环队列** | 单向 `Node` | 1 颗隔离空槽 + `front` `rear` | 预分配 `k + 1` 颗环形槽位 | `frontPtr == rearPtr` | `rearPtr->next == frontPtr` | 只建 `k` 颗槽导致空满同态，或 C++ 析构忘了先剪断环 |
| **双端队列** | 双向 `DNode` | 头尾双哨兵 `head` `tail` | 动态 `new` + 可选容量 | `count == 0`（或 `head->next == tail`） | `count == capacity` | 不加双哨兵硬写裸指针，陷入头尾皆空的四个 `if-else` 泥潭 |
| **前中后队列** | 双向 `DNode` | 头尾双哨兵 + 中点游标 `mid` | 动态 `new` 按需伸缩 | `count == 0` | 无上限（受限于内存） | 在 `unlink` 释放节点之后才去挪 `mid`，踩中悬垂指针读取 |

顺着这张表再往深处想一层：

* 只要操作只涉及**单端进出**（顺序栈）或者**头出尾进**（链队列，循环队列），**单向指针 `next`** 就已经绰绰有余。
* 一旦某根游标需要**逆着生长方向往回退或双向微调**（比如共享栈里两根栈顶游标各自退栈，双端队列在尾部执行 `popBack()`，或者前中后队列里 `mid` 随奇偶左右横跳），**双向指针 `prev + next`** 就是买来 $O(1)$ 时间复杂度的唯一门票。

把这六套代码亲手敲通一遍，以后在考卷或工程里再碰到 LRU 缓存（最近最少使用淘汰策略，常用哈希表加双哨兵双向链表实现），单调双端队列或是无锁环形队列，你一眼就能认出它们底下那副熟悉的骨架。
