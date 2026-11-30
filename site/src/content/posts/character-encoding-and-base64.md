---
title: '“锟斤拷”与“烫烫烫”从哪来：字符编码，UTF-8 与 Base64 扫盲'
description: '为什么乱码总爱变成“锟斤拷”，未初始化的内存会刷出满屏“烫烫烫”？为什么一个 Emoji 在 JavaScript 里的长度能达到 2 甚至 11？本文将系统梳理 ASCII，GBK，Unicode 字符集与 UTF-8 变长编码方案的底层机制，拆解 Emoji 的 UTF-16 代理对与零宽连字，以及 BOM 头，MySQL utf8mb4 等工程踩坑边界。'
pubDate: 2026-11-25
category: technology
tags: ['字符编码', '数据交换', '软件工程', '规范性']
series: '编程知识扫盲'
seriesOrder: 4
draft: true
subcategory: 'programming-basics'
---

只要你写过几个月代码，大概率都在终端，日志或者网页上撞见过下面这几个经典名场面：

第一幕，在 Windows 控制台跑一段脚本，或者打开一份别人发来的老旧日志，屏幕上突然跳出一串神秘的汉字：**“锟斤拷”**。如果你大一学 C/C++ 时用过 Visual Studio（MSVC），忘了给字符数组结尾补 `\0` 就直接打印，控制台更是会气势汹汹地刷出满屏的**“烫烫烫烫烫烫……”**或**“屯屯屯屯屯屯……”**。

第二幕，你在浏览器控制台里随手敲下一行 JavaScript，想看看一个表情符号占几个字符，结果算出来的长度直接违背直觉：

```js
"A".length        // 1
"中".length       // 1
"😭".length       // 2
"👨‍👩‍👧‍👦".length    // 11
```

明明肉眼看着都只是“一个字符”，为什么笑哭的脸长度是 `2`，而一家四口挤在一起的图标长度竟然飙到了 `11`？

第三幕，当你调用多模态大模型的视觉 API 传一张本地截图，或者打开一份内嵌了小图标的 CSS 文件时，看到的不是图片路径，而是一长串开头写着 `data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...`，结尾常常挂着一两个等号 `=` 的神秘英文字符串。

这些看似毫无关联的怪象背后，其实指向的是计算机世界最底层的同一个问题：**计算机的寄存器，内存和网线里根本没有“文字”，也没有“图片”，自始至终只有 `0` 和 `1` 组成的字节流。**

我们之所以能在屏幕上看到汉字，拉丁字母和 Emoji，是因为发送方和接收方提前商量好了一本“密码本”：写进去的时候按规则把字符翻译成字节（**编码，Encode**），读出来的时候再按规则把字节还原成字符（**解码，Decode**）。一旦两边拿错了密码本，或者对“什么叫一个字符”产生了分歧，乱码和 Bug 就会立刻找上门。

这一篇作为“编程知识扫盲”系列的第四篇，我们顺着字节流动的轨迹，把**字符编码（ASCII / GBK / Unicode / UTF-8）**与**二进制文本化编码（Base64 / URL Encoding）**从底层位运算到工程落地彻底理顺。

## 从 ASCII 到“巴别塔之乱”

要理解乱码是怎么来的，得先回到计算机刚学会存字母的年代。

### 1. ASCII：一个字节装下英文世界

计算机存储的基本单位是**字节（Byte）**，1 个字节由 8 个比特位（bit）组成，总共能表示 $2^8 = 256$ 种不同的状态（十六进制从 `0x00` 到 `0xFF`）。

20 世纪 60 年代，美国制定了 **ASCII（American Standard Code for Information Interchange，美国信息交换标准代码）**[^1]。因为英语里只有 26 个大小写字母，10 个阿拉伯数字，外加标点符号和终端控制符（换行 `\n`，回车 `\r`，响铃 `\a` 等），满打满算也就一百来个，所以 ASCII 只用了 1 个字节里的**低 7 位**（最高位固定填 `0`，范围 `0x00` 到 `0x7F`，共 128 个编码位置）：

- `0x30` 到 `0x39`（十进制 48 到 57）：数字 `'0'` 到 `'9'`
- `0x41` 到 `0x5A`（十进制 65 到 90）：大写字母 `'A'` 到 `'Z'`
- `0x61` 到 `0x7A`（十进制 97 到 122）：小写字母 `'a'` 到 `'z'`

在纯英文的年代，这套方案简单又完美：1 个字符严格对应 1 个字节，`strlen()` 数出来的字节数就是字符个数。

### 2. 各国方言与 GB2312 / GBK：各自为战的最高位

当计算机普及到欧洲和东亚时，128 个位置连塞牙缝都不够了。

欧洲国家率先盯上了 ASCII 没用上的**最高位（第 8 位，即 `0x80` 到 `0xFF` 这剩下的 128 个位置）**，弄出了各种各样的扩展 ASCII（比如西欧的 `ISO-8859-1` / `Latin-1`）。但汉字常用字就有几千个，加上生僻字和繁体字更是好几万，1 个字节无论如何都装不下。

于是中国在 1980 年发布了 **GB2312**，后来又在 1995 年扩展成了 **GBK（汉字内码扩展规范）**[^2]（Windows 简体中文版默认的代码页 `CP936` 底层就是 GBK）。它的核心思路非常实用主义：**兼容 ASCII，用单双字节混合编码**。

- 如果读到一个字节的**最高位是 `0`**（`0x00` 到 `0x7F`），说明它是普通的英文字母或数字，按 ASCII 单字节解析。
- 如果读到一个字节的**最高位是 `1`**（大于 `0x80`），说明遇到了汉字或中文标点，解析器就会**连着后面的第 2 个字节一起吞进来**，把这 2 个字节拼成一个双字节编码，去 GBK 字库表里查对应的汉字。

与此同时，中国台湾地区制定了针对繁体字的 **Big5（大五码）**，日本制定了 **Shift-JIS**，韩国制定了 **EUC-KR**。

悲剧就此埋下：每个国家和地区都在 `0x80` 到 `0xFF` 这片双字节区间里各编各的字典，而且**同样的两个字节在不同编码表里对应的是完全不同的字**。当年你在大陆玩一款日本原版的《白色相簿》或者台湾繁体版的单机游戏，如果不挂转码工具，游戏窗口里出来的就全是天书般的错位汉字：这就是字符编码史上的“巴别塔之乱”。

### 3. 破案时间：“烫烫烫”与“屯屯屯”是怎么来的？

明白了 GBK“遇到高位字节就两两配对查表”的机制，困扰无数 C 语言初学者的**“烫烫烫”**和**“屯屯屯”**就能当场破案了。

在 Windows 下的 Visual Studio（MSVC 编译器）里，当你用 **Debug（调试）模式**编译 C/C++ 程序时，编译器为了帮你揪出“使用了未初始化内存”的 Bug，会在刚分配出来的内存里填满特定的标记字节（Magic Debug Values）：

- **未初始化的栈内存（Stack）**（比如局部变量 `char str[10];`）：每个字节全部填上 **`0xCC`**（对应 x86 汇编里的 `INT 3` 断点指令，万一程序跑飞跳进栈里执行，会立刻触发调试器中断）。
- **未初始化的堆内存（Heap）**（比如刚 `malloc` 出来还没赋值的内存）：每个字节全部填上 **`0xCD`**（Clean Data）。

当你忘了往 `str` 里写字符串结束符 `\0`（`0x00`），直接调用 `printf("%s", str)` 打印时，Windows 简体中文控制台默认拿着 **GBK 密码本**去读这片内存：

1. 读到栈上一连串的 `0xCC 0xCC 0xCC 0xCC...`，因为 `0xCC` 最高位是 `1`，控制台把每两个字节拼成 `0xCCCC`。翻开 GBK 码表一查：**`0xCCCC` 正好是汉字“烫”**！
2. 读到堆上一连串的 `0xCD 0xCD 0xCD 0xCD...`，每两个字节拼成 `0xCDCD`。翻开 GBK 码表一查：**`0xCDCD` 正好是汉字“屯”**！

至于鼎鼎大名的**“锟斤拷”**，它牵涉到后面要讲的 Unicode 与 UTF-8，我们先把它的悬念留到下一节揭晓。

## Unicode 与 UTF-8：把编号和存法拆开

为了终结各国编码互不兼容的混战，国际标准化组织和统一码联盟（Unicode Consortium）推出了 **Unicode（统一码 / 万国码）**[^3]。它的目标极其宏大：**把人类历史上所有语言文字，数学符号，音标乃至后来的 Emoji 全部收进同一张大表里，给每个字符分配一个全世界独一无二的编号。**

在继续往下读之前，我们必须先纠正一个流传最广的误区：

> [!IMPORTANT]
> **Unicode 不是 UTF-8，UTF-8 也不是 Unicode。**
> - **Unicode 是“字符集（Character Set）”**：它只负责给每个字符发一个唯一的身份证号，这个编号叫做**码点（Code Point）**，书写格式是 `U+` 加上十六进制数（例如英文字母 `'A'` 是 `U+0041`，汉字 `'中'` 是 `U+4E2D`，笑哭表情 `'😭'` 是 `U+1F62D`）。
> - **UTF-8，UTF-16，UTF-32 是“编码方案（Encoding Scheme）”**：它们负责解决工程落地问题：拿到了 `U+4E2D` 这个整数编号之后，**到底怎么把它拆成字节存进硬盘或发到网线上？**

### 1. 为什么不直接按定长存（UTF-32 的尴尬）？

最符合直觉的想法是：既然目前 Unicode 的码点范围是从 `U+0000` 到 `U+10FFFF`（总共可容纳约 111 万个字符，分成 17 个平面），最大需要 21 个比特位，那我们干脆**统一用 4 个字节（32 bit）定长存储每一个字符**不就完事了吗？

这个方案确实存在，它就叫 **UTF-32**。

但 UTF-32 有一个致命的工程缺陷：**太浪费空间，且彻底破坏了 ASCII 兼容性**。一份英文代码或 HTML 网页里 90% 以上都是 ASCII 字符，本来 `'A'` 只占 1 个字节 `0x41`，换成 UTF-32 就变成了 `0x00 0x00 0x00 0x41`，体积原地膨胀 4 倍，更糟的是，里面塞满了 `0x00` 空字节，任何把 `0x00` 当作字符串结尾的 C 语言老程序读到第一个字母就会以为字符串结束了。

那能不能按需存？比如 `'A'` 只存 1 个字节 `0x41`，汉字 `'中'` 存 2 个字节 `0x4E 0x2D`？也不行：计算机读到 `0x4E 0x2D` 时，根本分不清这到底是**两个连续的 ASCII 字符 `'N'`（`0x4E`）和 `'-'`（`0x2D`）**，还是**一个拼起来的汉字 `'中'`**。

### 2. UTF-8 的天才变长前缀设计

1992 年，Unix 与 C 语言元老 **Ken Thompson** 和 **Rob Pike** 在新泽西一家餐厅的餐巾纸上，设计出了统治当今互联网的 **UTF-8（8-bit Unicode Transformation Format）**[^4]。

UTF-8 是一种**1 到 4 字节的变长编码方案**。它的精妙之处在于，利用每个字节开头的几个比特位作为**“路标前缀”**，一眼就能看出当前字符占几个字节：

- **单字节字符（`U+0000` ~ `U+007F`，即全部 ASCII）**：字节最高位固定为 `0`（格式 `0xxxxxxx`），剩下 7 位直接填码点。这意味着**任何合法的 ASCII 文本，天然就是合法的 UTF-8 文本，一丁点都不用改**。
- **多字节字符（2，3 或 4 字节）**：
  - **首字节（Leading Byte）**：开头有几个连续的 `1`（紧跟一个 `0`），就代表**这个字符总共占几个字节**。2 字节开头是 `110xxxxx`，3 字节开头是 `1110xxxx`，4 字节开头是 `11110xxx`。
  - **后续字节（Continuation Bytes）**：后面跟着的每一个字节，开头一律固定为 **`10`**（格式 `10xxxxxx`）。

拿汉字 **“中”**（Unicode 码点 `U+4E2D`）和笑哭表情 **“😭”**（码点 `U+1F62D`）来说：

- **“中”（`U+4E2D`）**落在 `U+0800` ~ `U+FFFF` 区间，命中 **3 字节模板**（`1110xxxx 10xxxxxx 10xxxxxx`）。把 `4E2D` 展开成 16 位二进制 `0100 1110 0010 1101`，按 `4 + 6 + 6` 切成三段填进模板的 `x` 空位里，就得到了三个字节：**`E4 B8 AD`**（所以绝大多数常用汉字在 UTF-8 里都占 **3 个字节**，而在 GBK 里占 2 个字节）。
- **“😭”（`U+1F62D`）**落在 `U+10000` ~ `U+10FFFF` 辅助平面，命中 **4 字节模板**，填完模板得到四个字节：**`F0 9F 98 AD`**。

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 920 400" width="100%" role="img" style="max-width:920px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>UTF-8 变长编码的四档前缀模板，以及汉字“中”（U+4E2D）按 4+6+6 位填入三字节模板生成 E4 B8 AD 的完整过程</title>
<rect x="12" y="12" width="896" height="376" rx="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.4"/>
<!-- 上半区：四档变长模板 -->
<text x="36" y="42" font-size="14" font-weight="700" style="fill:var(--fg)">UTF-8 四档变长前缀模板（深色前缀为路标位，浅色 x 为码点有效位）</text>
<g transform="translate(36, 56)" font-size="12.5" style="font-family:var(--font-mono)">
<!-- 表头 -->
<text x="0" y="16" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-sans)">字节数</text>
<text x="78" y="16" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-sans)">码点范围</text>
<text x="242" y="16" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-sans)">有效位数</text>
<text x="328" y="16" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-sans)">字节二进制模板（Byte 1 ~ Byte 4）</text>
<!-- Row 1: 1 byte -->
<g transform="translate(0, 28)">
<rect x="0" y="0" width="848" height="28" rx="6" style="fill:var(--surface-2)"/>
<text x="12" y="19" font-weight="700" style="fill:var(--fg);font-family:var(--font-sans)">1 字节</text>
<text x="78" y="19" style="fill:var(--fg)">U+0000 ~ U+007F</text>
<text x="252" y="19" style="fill:var(--fg-muted)">7 bits</text>
<rect x="328" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<tspan></tspan>
<text x="338" y="18" font-weight="700"><tspan style="fill:var(--warning)">0</tspan><tspan style="fill:var(--accent)">xxxxxxx</tspan></text>
<text x="462" y="18" font-size="12" style="fill:var(--fg-muted);font-family:var(--font-sans)">完全兼容 ASCII（英文字母，数字，半角符号）</text>
</g>
<!-- Row 2: 2 bytes -->
<g transform="translate(0, 62)">
<rect x="0" y="0" width="848" height="28" rx="6" style="fill:var(--surface-2)"/>
<text x="12" y="19" font-weight="700" style="fill:var(--fg);font-family:var(--font-sans)">2 字节</text>
<text x="78" y="19" style="fill:var(--fg)">U+0080 ~ U+07FF</text>
<text x="248" y="19" style="fill:var(--fg-muted)">11 bits</text>
<rect x="328" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="338" y="18" font-weight="700"><tspan style="fill:var(--warning)">110</tspan><tspan style="fill:var(--accent)">xxxxx</tspan></text>
<rect x="454" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="464" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
<text x="588" y="18" font-size="12" style="fill:var(--fg-muted);font-family:var(--font-sans)">带音标拉丁字母，希腊文，西里尔字母等</text>
</g>
<!-- Row 3: 3 bytes (Highlight) -->
<g transform="translate(0, 96)">
<rect x="0" y="0" width="848" height="28" rx="6" style="fill:var(--accent);fill-opacity:0.1;stroke:var(--accent);stroke-width:1.2"/>
<text x="12" y="19" font-weight="700" style="fill:var(--accent);font-family:var(--font-sans)">3 字节</text>
<text x="78" y="19" font-weight="700" style="fill:var(--fg)">U+0800 ~ U+FFFF</text>
<text x="248" y="19" font-weight="700" style="fill:var(--accent)">16 bits</text>
<rect x="328" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.2"/>
<text x="338" y="18" font-weight="700"><tspan style="fill:var(--warning)">1110</tspan><tspan style="fill:var(--accent)">xxxx</tspan></text>
<rect x="454" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.2"/>
<text x="464" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
<rect x="580" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.2"/>
<text x="590" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
<text x="710" y="18" font-size="12" font-weight="600" style="fill:var(--accent);font-family:var(--font-sans)">常用中日韩汉字（BMP）</text>
</g>
<!-- Row 4: 4 bytes -->
<g transform="translate(0, 130)">
<rect x="0" y="0" width="848" height="28" rx="6" style="fill:var(--surface-2)"/>
<text x="12" y="19" font-weight="700" style="fill:var(--fg);font-family:var(--font-sans)">4 字节</text>
<text x="78" y="19" style="fill:var(--fg)">U+10000 ~ U+10FFFF</text>
<text x="248" y="19" style="fill:var(--fg-muted)">21 bits</text>
<rect x="328" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="338" y="18" font-weight="700"><tspan style="fill:var(--warning)">11110</tspan><tspan style="fill:var(--accent)">xxx</tspan></text>
<rect x="454" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="464" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
<rect x="580" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="590" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
<rect x="706" y="4" width="116" height="20" rx="4" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1"/>
<text x="716" y="18" font-weight="700"><tspan style="fill:var(--warning)">10</tspan><tspan style="fill:var(--accent)">xxxxxx</tspan></text>
</g>
</g>

<line x1="36" y1="232" x2="884" y2="232" style="stroke:var(--line);stroke-width:1.2"/>

<!-- 下半区：实例拆解“中” (U+4E2D) -->
<text x="36" y="258" font-size="14" font-weight="700" style="fill:var(--fg)">实例拆解：汉字“中”（Unicode 码点 U+4E2D）如何填入 3 字节 UTF-8 模板</text>

<!-- 左侧字符卡 -->
<g transform="translate(36, 274)">
<rect x="0" y="0" width="214" height="92" rx="12" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="38" y="54" text-anchor="middle" font-size="38" font-weight="800" style="fill:var(--fg)">中</text>
<line x1="74" y1="14" x2="74" y2="78" style="stroke:var(--line);stroke-width:1"/>
<text x="88" y="30" font-size="12" style="fill:var(--fg-muted)">码点：U+4E2D</text>
<text x="88" y="52" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">0100</text>
<text x="122" y="52" font-size="12" font-weight="700" style="fill:var(--accent);font-family:var(--font-mono)">111000</text>
<text x="170" y="52" font-size="12" font-weight="700" style="fill:var(--success);font-family:var(--font-mono)">101101</text>
<text x="88" y="72" font-size="11.5" style="fill:var(--fg-muted)">切成 4 + 6 + 6 共 16 位</text>
</g>

<!-- 箭头 -->
<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--fg-muted)">
<path d="M 262 320 H 294 M 287 314 L 295 320 L 287 326"/>
</g>

<!-- 右侧三个字节卡片 -->
<g transform="translate(308, 274)">
<!-- Byte 1: E4 -->
<rect x="0" y="0" width="176" height="92" rx="12" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="88" y="22" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">第 1 字节（首字节路标 1110）</text>
<rect x="18" y="32" width="68" height="26" rx="5" style="fill:var(--warning);fill-opacity:0.16;stroke:var(--warning);stroke-width:1.2"/>
<text x="52" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--warning);font-family:var(--font-mono)">1110</text>
<rect x="90" y="32" width="68" height="26" rx="5" style="fill:var(--surface);stroke:var(--fg);stroke-width:1.2"/>
<text x="124" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">0100</text>
<text x="88" y="79" text-anchor="middle" font-size="14" font-weight="800" style="fill:var(--fg);font-family:var(--font-mono)">0xE4</text>

<!-- Byte 2: B8 -->
<g transform="translate(196, 0)">
<rect x="0" y="0" width="176" height="92" rx="12" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="88" y="22" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">第 2 字节（续字节路标 10）</text>
<rect x="18" y="32" width="46" height="26" rx="5" style="fill:var(--warning);fill-opacity:0.16;stroke:var(--warning);stroke-width:1.2"/>
<text x="41" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--warning);font-family:var(--font-mono)">10</text>
<rect x="68" y="32" width="90" height="26" rx="5" style="fill:var(--accent);fill-opacity:0.14;stroke:var(--accent);stroke-width:1.2"/>
<text x="113" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--accent);font-family:var(--font-mono)">111000</text>
<text x="88" y="79" text-anchor="middle" font-size="14" font-weight="800" style="fill:var(--accent);font-family:var(--font-mono)">0xB8</text>
</g>

<!-- Byte 3: AD -->
<g transform="translate(392, 0)">
<rect x="0" y="0" width="176" height="92" rx="12" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="88" y="22" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--fg-muted)">第 3 字节（续字节路标 10）</text>
<rect x="18" y="32" width="46" height="26" rx="5" style="fill:var(--warning);fill-opacity:0.16;stroke:var(--warning);stroke-width:1.2"/>
<text x="41" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--warning);font-family:var(--font-mono)">10</text>
<rect x="68" y="32" width="90" height="26" rx="5" style="fill:var(--success);fill-opacity:0.14;stroke:var(--success);stroke-width:1.2"/>
<text x="113" y="50" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--success);font-family:var(--font-mono)">101101</text>
<text x="88" y="79" text-anchor="middle" font-size="14" font-weight="800" style="fill:var(--success);font-family:var(--font-mono)">0xAD</text>
</g>
</g>
</svg>
</div>
<figcaption>UTF-8 四档变长前缀模板与汉字“中”（U+4E2D → 0xE4 0xB8 0xAD）的编码拆解</figcaption>
</figure>

这套前缀设计不仅省空间，还自带**自我同步（Self-Synchronizing）**能力：因为单字节以 `0` 开头，多字节首字节以 `11` 开头，后续字节永远以 `10` 开头，三种角色绝不撞车。哪怕网络传输丢了半截数据，或者你用指针跳进一段 UTF-8 字节流的任意中间位置，看到 `10xxxxxx` 就知道自己正踩在一个字符的半腰上，只要往后跳最多 3 个字节，找到下一个非 `10` 开头的字节，就能立刻重新对齐下一个完整字符的边界。

### 3. 终极破案：“锟斤拷”到底是怎么造出来的？

有了 UTF-8 和 GBK 的知识储备，我们终于可以揭开中文互联网头号乱码神兽**“锟斤拷”**的身世了。

在 Unicode 规范里，有一个专门用来兜底的特殊字符，叫做 **Replacement Character（替换字符）**，码点是 **`U+FFFD`**，长相是一个黑色菱形里嵌着白色问号：**``**。当一个程序用 **UTF-8 解码器**去读一段字节流，却读到了不符合上面 UTF-8 前缀模板的非法字节（比如原本是 **GBK 编码**的中文文本）时，解码器没法还原出合法字符，就会用 `U+FFFD`（``）来替代每一个无法识别的字节。

那么，`U+FFFD` 这个字符本身保存成 **UTF-8 编码**时，是多少个字节呢？

我们按刚学的 3 字节模板算一下：`FFFD` 的二进制是 `1111 1111 1111 1101`，填进 `1110xxxx 10xxxxxx 10xxxxxx` 模板后，得到的 UTF-8 字节序列恰好是：

> **`0xEF 0xBF 0xBD`**（3 个字节）

现在，假如一段原本是 GBK 的中文，先被错误地按 UTF-8 读取并保存，变成了一排连续的替换字符 ``（底层字节成了 6 个字节：**`EF BF BD EF BF BD`**），紧接着，另一个程序又拿着 **GBK 密码本**（每 **2 个字节**拼一个汉字）去读取这 6 个字节：

- 第 1，2 个字节 **`0xEF 0xBF`** → 查 GBK 码表：**“锟”**
- 第 3，4 个字节 **`0xBD 0xEF`** → 查 GBK 码表：**“斤”**
- 第 5，6 个字节 **`0xBF 0xBD`** → 查 GBK 码表：**“拷”**

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 920 310" width="100%" role="img" style="max-width:920px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>“锟斤拷”乱码形成流水线：两个连续的 Unicode 替换字符 U+FFFD（UTF-8 字节为 EF BF BD EF BF BD）被按 GBK 双字节切分后恰好对应“锟斤拷”三个汉字</title>
<rect x="12" y="12" width="896" height="286" rx="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="36" y="42" font-size="14" font-weight="700" style="fill:var(--fg)">“锟斤拷”诞生记：UTF-8 替换字符 U+FFFD（�）与 GBK 双字节错位重组的完美巧合</text>

<!-- 第一层：两个替换字符 U+FFFD -->
<text x="36" y="84" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">1. 损坏的 UTF-8 文本</text>
<g transform="translate(190, 60)">
<rect x="0" y="0" width="320" height="40" rx="8" style="fill:var(--warning);fill-opacity:0.12;stroke:var(--warning);stroke-width:1.4"/>
<text x="160" y="25" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--warning)">� (U+FFFD 替换字符 #1)</text>
<rect x="344" y="0" width="320" height="40" rx="8" style="fill:var(--warning);fill-opacity:0.12;stroke:var(--warning);stroke-width:1.4"/>
<text x="504" y="25" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--warning)">� (U+FFFD 替换字符 #2)</text>
</g>

<!-- 向下连接线 (3 + 3) -->
<g fill="none" stroke-width="1.4" style="stroke:var(--warning)">
<path d="M 240 100 V 126 M 350 100 V 126 M 460 100 V 126"/>
<path d="M 584 100 V 126 M 694 100 V 126 M 804 100 V 126"/>
</g>

<!-- 第二层：6 个底层字节 -->
<text x="36" y="154" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">2. UTF-8 内存字节流</text>
<g transform="translate(190, 128)" style="font-family:var(--font-mono)">
<!-- Byte 1: EF -->
<rect x="0" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="50" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xEF</text>
<!-- Byte 2: BF -->
<rect x="110" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="160" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xBF</text>
<!-- Byte 3: BD -->
<rect x="220" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="270" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xBD</text>
<!-- Byte 4: EF -->
<rect x="344" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="394" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xEF</text>
<!-- Byte 5: BF -->
<rect x="454" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="504" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xBF</text>
<!-- Byte 6: BD -->
<rect x="564" y="0" width="100" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="614" y="26" text-anchor="middle" font-size="15" font-weight="800" style="fill:var(--fg)">0xBD</text>
</g>

<!-- 向下连接线 (2 + 2 + 2 错位配对) -->
<g fill="none" stroke-width="1.6" style="stroke:var(--accent)">
<path d="M 240 170 V 188 H 350 V 170 M 295 188 V 206"/>
<path d="M 460 170 V 188 H 584 V 170 M 522 188 V 206"/>
<path d="M 694 170 V 188 H 804 V 170 M 749 188 V 206"/>
</g>

<!-- 第三层：GBK 双字节重切分 -->
<text x="36" y="236" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">3. 按 GBK 两字节切分</text>
<g transform="translate(190, 206)">
<!-- 锟 -->
<rect x="0" y="0" width="210" height="58" rx="10" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.5"/>
<text x="56" y="38" text-anchor="middle" font-size="24" font-weight="800" style="fill:var(--accent)">锟</text>
<text x="138" y="26" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">0xEFBF</text>
<text x="138" y="45" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">GBK 查表结果</text>
<!-- 斤 -->
<rect x="220" y="0" width="224" height="58" rx="10" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.5"/>
<text x="278" y="38" text-anchor="middle" font-size="24" font-weight="800" style="fill:var(--accent)">斤</text>
<text x="362" y="26" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">0xBDEF</text>
<text x="362" y="45" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">跨字符拼接</text>
<!-- 拷 -->
<rect x="454" y="0" width="210" height="58" rx="10" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.5"/>
<text x="510" y="38" text-anchor="middle" font-size="24" font-weight="800" style="fill:var(--accent)">拷</text>
<text x="592" y="26" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">0xBFBD</text>
<text x="592" y="45" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">GBK 查表结果</text>
</g>
</svg>
</div>
<figcaption>“锟斤拷”的形成机制：两个 UTF-8 替换字符 U+FFFD 共 6 个字节，被 GBK 按每 2 字节切开后正好变成“锟斤拷”</figcaption>
</figure>

看明白这件事后，你还能得出一个非常实用的工程推论：**只要你看到的乱码是“锟斤拷”，原始文本的数据其实已经在第一次变成 ``（`U+FFFD`）的时候彻底丢失，不可逆了！** 因为无论是哪个字节解码失败，都会被统一抹平为 `0xEF 0xBF 0xBD`，就像所有未知数字都被涂改液涂成了同一个黑块，神仙也没法再从“锟斤拷”反推出原来的汉字是什么。

除了刚才提到的这几位，中文互联网上还有几个常驻乱码亲戚，我们可以把它们的犯罪现场一并整理成一张速查表：

| 经典乱码长相 | 触发的真实字节流 | 破案原因（谁拿错了谁的密码本） | 数据还能救回来吗？ |
| --- | --- | --- | --- |
| **锟斤拷** | `EF BF BD EF BF BD` | 文本先因 UTF-8 解码失败被替换成 ``（`U+FFFD`），随后又被按 **GBK** 双字节读取 | **没救了**（原字节已被 `U+FFFD` 覆盖） |
| **烫烫烫烫** | `CC CC CC CC...` | MSVC Debug 模式下未初始化的**栈内存**（填满 `0xCC`）被按 **GBK** 打印 | 本来就是未初始化的垃圾内存 |
| **屯屯屯屯** | `CD CD CD CD...` | MSVC Debug 模式下未初始化的**堆内存**（填满 `0xCD`）被按 **GBK** 打印 | 本来就是未初始化的垃圾内存 |
| **锘匡豢** | `EF BB BF` | 带有 **UTF-8 BOM 头**（`0xEF 0xBB 0xBF`）的文件加文件正文首字节，被按 **GBK** 打开（`0xEFBB` 就是“锘”） | **能救**（切回 UTF-8 打开即可） |
| **浣犲ソ** | `E4 BD A0 E5 A5 BD` | 正常的 **UTF-8** 中文“你好”（6 字节），被直接按 **GBK**（2 字节一字）读取 | **能救**（原字节完好无损，换 UTF-8 重读） |
| **Ã¤Â½Â ** | `E4 BD A0` | 正常的 **UTF-8** 中文“你”，被按西欧单字节编码 **Latin-1 / Windows-1252** 打开 | **能救**（原字节完好无损） |

## 为什么 Emoji 的 length 是 2 甚至是 11？

搞清楚了硬盘和网络上的 UTF-8，我们再把视线移回开头留下的第二个悬案：为什么在 JavaScript（以及 Java，C#）里，一个哭脸 `'😭'.length` 会等于 `2`，而一家四口 `'👨‍👩‍👧‍👦'.length` 会等于 `11`？

这里藏着编程语言字符串设计的两层历史包袱：**UTF-16 代理对（Surrogate Pairs）**与**零宽连字（Zero Width Joiner，ZWJ）**。

### 1. 第一层包袱：JavaScript 与 Java 押错宝的 UTF-16

时间倒回 1995 年：那一年 Java 和 JavaScript 相继诞生，Windows NT 也正在全面转向 Unicode。

当时的 Unicode 1.x 标准委员会乐观地认为：**全世界所有文字加起来，65536（$2^{16}$）个码点绝对够用了！** 既然 16 位（2 个字节）就能装下所有字符，那么语言运行时在内存里直接用定长的 16 位无符号整数（当时叫 `UCS-2`）来表示一个字符（`char`），岂不是既能支持全球语言，又能保留 $O(1)$ 的按下标随机访问？于是 Java，JavaScript，C# 和 Windows API 纷纷把内存里的字符串底层定死在了 **16 位代码单元（Code Unit）** 上。

结果打脸来得极快。随着罕见汉字，古文字和后来数千个 Emoji 的加入，65536 个位置（现在称为 **BMP，基本多文种平面**，`U+0000` ~ `U+FFFF`）迅速告罄，Unicode 紧急扩充到了 `U+10FFFF`。

那些已经在内存里焊死“16 位算一个单元”的语言怎么办？总不能把整个语言的 `char` 全推翻改成 32 位吧？于是 Unicode 推出了兼容补丁 **UTF-16**[^5]：

- 基本平面（`U+0000` ~ `U+FFFF`）里的字符（包括英文字母 `'A'` 和常用汉字 `'中'`），依然占 **1 个 16 位单元**。
- 超出 `U+FFFF` 的辅助平面字符（比如 `'😭'`，码点是 `U+1F62D`），必须拆成**两个 16 位单元**拼起来表示，这一对搭档就叫**代理对（Surrogate Pair）**（高位代理落在 `0xD800` ~ `0xDBFF`，低位代理落在 `0xDC00` ~ `0xDFFF`）。

而 JavaScript 的 `str.length` 统计的根本不是“肉眼看到的字符数”，甚至也不是“Unicode 码点数”，而是**内存里 UTF-16 代码单元（16-bit Code Unit）的个数**！

因为 `'😭'`（`U+1F62D`）在 UTF-16 里被拆成了 `0xD83D` 和 `0xDE2D` 两个 16 位单元，所以 `'😭'.length` 就是 `2`。如果你贸然写 `'😭'[0]` 或者 `.slice(0, 1)`，就会把这一对夫妻活生生劈成两半，留下半个无法单独显示的孤立代理项（Lone Surrogate），发到后端去立刻就变成乱码 ``。

### 2. 第二层包袱：Emoji 的“合体技”（ZWJ 与字素簇）

那一家四口 `'👨‍👩‍👧‍👦'` 的长度 `11` 又是怎么凑出来的？难道一个 Emoji 能占 11 个 UTF-16 单元？

还真是。为了避免给“不同家庭成员组合”，“不同肤色”，“不同职业性别”排列组合申请几万个新码点，Unicode 引入了一招“合体技”：**零宽连字（Zero Width Joiner，简称 ZWJ，码点 `U+200D`）**[^6]。

它的作用就像胶水：当字体渲染引擎看到几个独立的 Emoji 中间夹着 `U+200D` 时，如果当前字体支持这个组合，就会把它们**合并渲染成同一个复合图标**。

把 `'👨‍👩‍👧‍👦'` 放到显微镜底下拆开，它其实是由 **7 个独立的 Unicode 码点** 拼出来的：

$$\underbrace{\text{Man}}_{\substack{\text{U+1F468} \\ \text{(2 单元)}}} + \underbrace{\text{ZWJ}}_{\substack{\text{U+200D} \\ \text{(1 单元)}}} + \underbrace{\text{Woman}}_{\substack{\text{U+1F469} \\ \text{(2 单元)}}} + \underbrace{\text{ZWJ}}_{\substack{\text{U+200D} \\ \text{(1 单元)}}} + \underbrace{\text{Girl}}_{\substack{\text{U+1F467} \\ \text{(2 单元)}}} + \underbrace{\text{ZWJ}}_{\substack{\text{U+200D} \\ \text{(1 单元)}}} + \underbrace{\text{Boy}}_{\substack{\text{U+1F466} \\ \text{(2 单元)}}}$$

4 个人物 Emoji 都在辅助平面（各占 2 个 UTF-16 单元，共 $4 \times 2 = 8$），中间夹了 3 个位于基本平面的 `U+200D` 胶水字符（各占 1 个 UTF-16 单元，共 $3 \times 1 = 3$）。加在一起：$8 + 3 = 11$！

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 920 350" width="100%" role="img" style="max-width:920px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>字符串长度的四个抽象层级对比：以家庭复合 Emoji 为例，展示字素簇（1），Unicode 码点（7），UTF-16 代码单元（11）与 UTF-8 字节（25）的区别</title>
<rect x="12" y="12" width="896" height="326" rx="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="36" y="42" font-size="14" font-weight="700" style="fill:var(--fg)">同一个“👨‍👩‍👧‍👦”在不同抽象层级下的长度：为什么不同语言算出来的 length 完全不一样？</text>

<!-- 层级 1：字素簇 (Grapheme Cluster) -->
<text x="36" y="84" font-size="12.5" font-weight="700" style="fill:var(--success)">1. 字素簇（人眼感知）</text>
<text x="36" y="102" font-size="11.5" style="fill:var(--fg-muted)">Intl.Segmenter → 长度 = 1</text>
<g transform="translate(216, 62)">
<rect x="0" y="0" width="668" height="48" rx="10" style="fill:var(--success);fill-opacity:0.12;stroke:var(--success);stroke-width:1.4"/>
<text x="334" y="30" text-anchor="middle" font-size="16" font-weight="700" style="fill:var(--fg)">👨‍👩‍👧‍👦 （1 个完整视觉字符 / Extended Grapheme Cluster）</text>
</g>

<!-- 层级 2：Unicode 码点 (Code Points) -->
<text x="36" y="152" font-size="12.5" font-weight="700" style="fill:var(--accent)">2. Unicode 码点</text>
<text x="36" y="170" font-size="11.5" style="fill:var(--fg-muted)">Python len() / [...s] → 7</text>
<g transform="translate(216, 130)" style="font-family:var(--font-mono)">
<!-- 👨 -->
<rect x="0" y="0" width="116" height="48" rx="8" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.3"/>
<text x="58" y="21" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">👨 U+1F468</text>
<text x="58" y="39" text-anchor="middle" font-size="11" style="fill:var(--fg-muted);font-family:var(--font-sans)">男人</text>
<!-- ZWJ -->
<rect x="122" y="0" width="62" height="48" rx="8" style="fill:var(--warning);fill-opacity:0.14;stroke:var(--warning);stroke-width:1.3"/>
<text x="153" y="21" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--warning)">U+200D</text>
<text x="153" y="39" text-anchor="middle" font-size="11" style="fill:var(--warning);font-family:var(--font-sans)">ZWJ 胶水</text>
<!-- 👩 -->
<rect x="190" y="0" width="116" height="48" rx="8" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.3"/>
<text x="248" y="21" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">👩 U+1F469</text>
<text x="248" y="39" text-anchor="middle" font-size="11" style="fill:var(--fg-muted);font-family:var(--font-sans)">女人</text>
<!-- ZWJ -->
<rect x="312" y="0" width="62" height="48" rx="8" style="fill:var(--warning);fill-opacity:0.14;stroke:var(--warning);stroke-width:1.3"/>
<text x="343" y="21" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--warning)">U+200D</text>
<text x="343" y="39" text-anchor="middle" font-size="11" style="fill:var(--warning);font-family:var(--font-sans)">ZWJ 胶水</text>
<!-- 👧 -->
<rect x="380" y="0" width="116" height="48" rx="8" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.3"/>
<text x="438" y="21" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">👧 U+1F467</text>
<text x="438" y="39" text-anchor="middle" font-size="11" style="fill:var(--fg-muted);font-family:var(--font-sans)">女孩</text>
<!-- ZWJ -->
<rect x="502" y="0" width="54" height="48" rx="8" style="fill:var(--warning);fill-opacity:0.14;stroke:var(--warning);stroke-width:1.3"/>
<text x="529" y="21" text-anchor="middle" font-size="11" font-weight="700" style="fill:var(--warning)">U+200D</text>
<text x="529" y="39" text-anchor="middle" font-size="11" style="fill:var(--warning);font-family:var(--font-sans)">ZWJ</text>
<!-- 👦 -->
<rect x="562" y="0" width="106" height="48" rx="8" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.3"/>
<text x="615" y="21" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">👦 U+1F466</text>
<text x="615" y="39" text-anchor="middle" font-size="11" style="fill:var(--fg-muted);font-family:var(--font-sans)">男孩</text>
</g>

<!-- 层级 3：UTF-16 代码单元 (Code Units) -->
<text x="36" y="220" font-size="12.5" font-weight="700" style="fill:var(--fg)">3. UTF-16 代码单元</text>
<text x="36" y="238" font-size="11.5" style="fill:var(--fg-muted)">JS str.length → 长度 = 11</text>
<g transform="translate(216, 198)" style="font-family:var(--font-mono)" font-size="11.5" font-weight="700">
<!-- 👨 2 units -->
<rect x="0" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="28" y="27" text-anchor="middle" style="fill:var(--fg)">D83D</text>
<rect x="60" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="88" y="27" text-anchor="middle" style="fill:var(--fg)">DC68</text>
<!-- ZWJ 1 unit -->
<rect x="122" y="0" width="62" height="44" rx="6" style="fill:var(--warning);fill-opacity:0.1;stroke:var(--warning);stroke-width:1.2"/>
<text x="153" y="27" text-anchor="middle" style="fill:var(--warning)">200D</text>
<!-- 👩 2 units -->
<rect x="190" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="218" y="27" text-anchor="middle" style="fill:var(--fg)">D83D</text>
<rect x="250" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="278" y="27" text-anchor="middle" style="fill:var(--fg)">DC69</text>
<!-- ZWJ 1 unit -->
<rect x="312" y="0" width="62" height="44" rx="6" style="fill:var(--warning);fill-opacity:0.1;stroke:var(--warning);stroke-width:1.2"/>
<text x="343" y="27" text-anchor="middle" style="fill:var(--warning)">200D</text>
<!-- 👧 2 units -->
<rect x="380" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="408" y="27" text-anchor="middle" style="fill:var(--fg)">D83D</text>
<rect x="440" y="0" width="56" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="468" y="27" text-anchor="middle" style="fill:var(--fg)">DC67</text>
<!-- ZWJ 1 unit -->
<rect x="502" y="0" width="54" height="44" rx="6" style="fill:var(--warning);fill-opacity:0.1;stroke:var(--warning);stroke-width:1.2"/>
<text x="529" y="27" text-anchor="middle" style="fill:var(--warning)">200D</text>
<!-- 👦 2 units -->
<rect x="562" y="0" width="51" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="587.5" y="27" text-anchor="middle" style="fill:var(--fg)">D83D</text>
<rect x="617" y="0" width="51" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.2"/>
<text x="642.5" y="27" text-anchor="middle" style="fill:var(--fg)">DC66</text>
</g>

<!-- 层级 4：UTF-8 字节数 -->
<text x="36" y="284" font-size="12.5" font-weight="700" style="fill:var(--fg-muted)">4. UTF-8 底层字节</text>
<text x="36" y="302" font-size="11.5" style="fill:var(--fg-muted)">Go len() / Rust .len() → 25</text>
<g transform="translate(216, 262)" font-size="12">
<rect x="0" y="0" width="116" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="58" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">4 字节 (F0 9F 91 A8)</text>
<rect x="122" y="0" width="62" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="153" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">3 字节</text>
<rect x="190" y="0" width="116" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="248" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">4 字节 (F0 9F 91 A9)</text>
<rect x="312" y="0" width="62" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="343" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">3 字节</text>
<rect x="380" y="0" width="116" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="438" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">4 字节 (F0 9F 91 A7)</text>
<rect x="502" y="0" width="54" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="529" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">3 字节</text>
<rect x="562" y="0" width="106" height="44" rx="6" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1"/>
<text x="615" y="26" text-anchor="middle" font-weight="600" style="fill:var(--fg-muted)">4 字节 (25B)</text>
</g>
</svg>
</div>
<figcaption>字符串的四个抽象层级：从人眼感知的 1 个字素簇，到 7 个 Unicode 码点，11 个 UTF-16 代码单元，再到 25 个 UTF-8 字节</figcaption>
</figure>

由此可见，编程里问“一个字符串有多长”，其实有**四种完全不同的答案**，取决于你站在哪一层抽象上看问题：

1. **UTF-8 字节数（Bytes）**：Go 的 `len(s)`，Rust 的 `s.len()`，Python 的 `len(s.encode('utf-8'))` 算的都是这一层。`'👨‍👩‍👧‍👦'` 占 $4 \times 4 + 3 \times 3 = 25$ 个字节。做网络传输，数据库字段字节上限校验时看这一层。
2. **UTF-16 代码单元数（Code Units）**：JavaScript 的 `s.length`，Java 的 `s.length()`，C# 的 `s.Length` 算的是这一层。`'👨‍👩‍👧‍👦'` 等于 `11`。
3. **Unicode 码点数（Code Points）**：Python 3 的 `len(s)`，Go 的 `utf8.RuneCountInString(s)`，Rust 的 `s.chars().count()`，以及 JavaScript 里用展开运算符 `[...s].length` 或 `Array.from(s).length` 算的是这一层（因为 JS 的字符串迭代器是按码点遍历的，不会把代理对劈开）。`'👨‍👩‍👧‍👦'` 等于 `7`。
4. **字素簇数（Grapheme Clusters，人眼感知的单个字符）**：Unicode 标准 annex `UAX #29` 定义了什么叫“用户眼里的一个字符”。如果你在写社交软件的“昵称最多 10 个字”或者推特字数统计，想让 `'👨‍👩‍👧‍👦'` 老老实实算作 **`1`**，在现代浏览器和 Node.js 里可以直接调用原生国际化分词器 `Intl.Segmenter`[^7]：

```js
const text = "👨‍👩‍👧‍👦";

// 1. UTF-16 代码单元数：11
console.log(text.length);

// 2. Unicode 码点数（迭代器自动识别 UTF-16 代理对）：7
console.log([...text].length);

// 3. 人眼感知的字素簇（Grapheme Cluster）个数：1
const segmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });
console.log([...segmenter.segment(text)].length);
```

## 当二进制被迫走文本通道：Base64 与 URL 编码

前两节解决的是**“怎么把人类文字变成二进制字节”**。但在工程里，我们经常会遇到一个刚好反过来的需求：**“怎么把任意二进制字节（比如一张 PNG 图片，一段音频，一把 RSA 加密私钥），安全地伪装成纯文本？”**

你可能会问：网络底层本来传的不就是二进制字节吗，为什么还要多此一举把二进制变成文本？

因为互联网上有大量协议和格式从诞生起就是**为纯文本设计的**：比如我们在第一篇讲过的 [JSON](/posts/post-20261105/)，第二篇的 [YAML](/posts/post-20261106/)，第三篇的 [SVG](/posts/svg-fundamentals/) 与 HTML，还有电子邮件协议（SMTP）和 HTTP 请求头。一张 PNG 图片的二进制字节流里，随时会出现 `0x00`（C 语言字符串终止符），`0x0A`（换行符 `\n`），`0x22`（双引号 `"`，会直接把 JSON 字符串提前截断）以及各种非法的 UTF-8 字节序列。如果你把图片字节直接硬塞进 JSON 的字段里，解析器当场就会崩溃。

### 1. Base64：3 字节切 4 份的移花接木

为了不触碰任何特殊控制字符和引号，最稳妥的办法是：**只挑选全世界所有文本协议都绝对不会误会的 64 个安全 ASCII 可见字符**，来拼出整段二进制数据。这就是 **Base64**（定义于 `RFC 4648`）[^8]。

这 64 个被选中的安全字符组成了一张索引从 `0` 到 `63` 的码表：

- `0` ~ `25`：大写字母 `A` ~ `Z`（26 个）
- `26` ~ `51`：小写字母 `a` ~ `z`（26 个）
- `52` ~ `61`：数字 `0` ~ `9`（10 个）
- `62`，`63`：加号 `+` 和斜杠 `/`（2 个）

因为 $64 = 2^6$，也就是说，**每一个 Base64 字符恰好能携带 6 个比特位（bit）的信息**。而标准的计算机字节是 8 个比特位，6 和 8 的最小公倍数是 **24**。于是 Base64 的转换规则就变成了极其工整的**“3 字节变 4 字符”**：

1. 把输入的二进制字节流，每 **3 个字节**（$3 \times 8 = 24\text{ bits}$）划为一组。
2. 把这连续的 24 个比特位，重新按 **每 6 个比特位一份** 切成 **4 份**（每份的数值范围正好是 `0` ~ `63`）。
3. 拿着这 4 个 `0` ~ `63` 的数字去查上面的 Base64 码表，换出 **4 个 ASCII 字符**。

我们拿英文字符串 `"Man"`（3 个字节：`0x4D`，`0x61`，`0x6E`）来现场切一刀，就能看清这 24 个比特位是怎么重新洗牌变成 `"TWFu"` 的：

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 920 340" width="100%" role="img" style="max-width:920px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>Base64 编码位切分原理图：3 个 8 位字节（Man，共 24 bits）重新切分为 4 个 6 位分组，查表转换为 4 个 ASCII 字符（TWFu）</title>
<rect x="12" y="12" width="896" height="316" rx="16" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="36" y="42" font-size="14" font-weight="700" style="fill:var(--fg)">Base64 编码机制：3 个 8-bit 字节（24 bits）重切为 4 个 6-bit 索引（"Man" → "TWFu"）</text>

<!-- 第一行：3 个输入字节 (8-bit each) -->
<text x="36" y="88" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">1. 原始字节 (3 × 8 bits)</text>
<g transform="translate(204, 62)">
<rect x="0" y="0" width="216" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="108" y="26" text-anchor="middle" font-size="14" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">'M' (0x4D = 77)</text>
<rect x="232" y="0" width="216" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="340" y="26" text-anchor="middle" font-size="14" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">'a' (0x61 = 97)</text>
<rect x="464" y="0" width="216" height="42" rx="8" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.4"/>
<text x="572" y="26" text-anchor="middle" font-size="14" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">'n' (0x6E = 110)</text>
</g>

<!-- 第二行：24 个连续比特位 (按 6-bit 着色区分) -->
<text x="36" y="156" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">2. 连续 24 bits 比特流</text>
<g transform="translate(204, 130)" style="font-family:var(--font-mono)" font-size="13.5" font-weight="700">
<!-- Byte 1: 010011 | 01 (前 6 位 accent，后 2 位 warning) -->
<g>
<rect x="0" y="0" width="160" height="40" rx="6" style="fill:var(--accent);fill-opacity:0.14;stroke:var(--accent);stroke-width:1.3"/>
<text x="80" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--accent)">010011</text>
<rect x="164" y="0" width="52" height="40" rx="6" style="fill:var(--warning);fill-opacity:0.16;stroke:var(--warning);stroke-width:1.3"/>
<text x="190" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--warning)">01</text>
</g>
<!-- Byte 2: 0110 | 0001 (前 4 位 warning，后 4 位 success) -->
<g transform="translate(232, 0)">
<rect x="0" y="0" width="106" height="40" rx="6" style="fill:var(--warning);fill-opacity:0.16;stroke:var(--warning);stroke-width:1.3"/>
<text x="53" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--warning)">0110</text>
<rect x="110" y="0" width="106" height="40" rx="6" style="fill:var(--success);fill-opacity:0.14;stroke:var(--success);stroke-width:1.3"/>
<text x="163" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--success)">0001</text>
</g>
<!-- Byte 3: 01 | 101110 (前 2 位 success，后 6 位 fg) -->
<g transform="translate(464, 0)">
<rect x="0" y="0" width="52" height="40" rx="6" style="fill:var(--success);fill-opacity:0.14;stroke:var(--success);stroke-width:1.3"/>
<text x="26" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--success)">01</text>
<rect x="56" y="0" width="160" height="40" rx="6" style="fill:var(--surface-2);stroke:var(--fg);stroke-width:1.3"/>
<text x="136" y="25" text-anchor="middle" letter-spacing="4" style="fill:var(--fg)">101110</text>
</g>
</g>

<!-- 重切分连接线 -->
<g fill="none" stroke-width="1.5">
<path d="M 284 170 V 208" style="stroke:var(--accent)"/>
<path d="M 394 170 V 188 H 490 V 170 M 442 188 V 208" style="stroke:var(--warning)"/>
<path d="M 599 170 V 188 H 694 V 170 M 646 188 V 208" style="stroke:var(--success)"/>
<path d="M 804 170 V 208" style="stroke:var(--fg)"/>
</g>

<!-- 第三行：4 个 6-bit 分组与 Base64 字符 -->
<text x="36" y="242" font-size="12.5" font-weight="600" style="fill:var(--fg-muted)">3. 重切为 4 × 6 bits</text>
<text x="36" y="262" font-size="11.5" style="fill:var(--fg-muted)">查 64 字符表输出</text>
<g transform="translate(204, 208)">
<!-- Group 1: 010011 = 19 -> 'T' -->
<rect x="0" y="0" width="156" height="90" rx="10" style="fill:var(--accent);fill-opacity:0.12;stroke:var(--accent);stroke-width:1.5"/>
<text x="78" y="24" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--accent);font-family:var(--font-mono)">010011 (索引 19)</text>
<text x="78" y="66" text-anchor="middle" font-size="28" font-weight="800" style="fill:var(--fg);font-family:var(--font-mono)">'T'</text>

<!-- Group 2: 010110 = 22 -> 'W' -->
<rect x="174" y="0" width="156" height="90" rx="10" style="fill:var(--warning);fill-opacity:0.14;stroke:var(--warning);stroke-width:1.5"/>
<text x="252" y="24" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--warning);font-family:var(--font-mono)">010110 (索引 22)</text>
<text x="252" y="66" text-anchor="middle" font-size="28" font-weight="800" style="fill:var(--fg);font-family:var(--font-mono)">'W'</text>

<!-- Group 3: 000101 = 5 -> 'F' -->
<rect x="348" y="0" width="156" height="90" rx="10" style="fill:var(--success);fill-opacity:0.12;stroke:var(--success);stroke-width:1.5"/>
<text x="426" y="24" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--success);font-family:var(--font-mono)">000101 (索引 5)</text>
<text x="426" y="66" text-anchor="middle" font-size="28" font-weight="800" style="fill:var(--fg);font-family:var(--font-mono)">'F'</text>

<!-- Group 4: 101110 = 46 -> 'u' -->
<rect x="524" y="0" width="156" height="90" rx="10" style="fill:var(--surface-2);stroke:var(--fg);stroke-width:1.5"/>
<text x="602" y="24" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">101110 (索引 46)</text>
<text x="602" y="66" text-anchor="middle" font-size="28" font-weight="800" style="fill:var(--fg);font-family:var(--font-mono)">'u'</text>
</g>
</svg>
</div>
<figcaption>Base64 编码过程：3 个 8 位字节（Man）拼成 24 位，再按每 6 位一份切成 4 组，查表得到 4 个 ASCII 字符（TWFu）</figcaption>
</figure>

看懂了这张图，关于 Base64 的三个高频面试题和工程现象就全都不攻自破了：

1. **为什么图片转成 Base64 后体积总是会平白膨胀约 33%？**
   因为原本 **3 个字节** 能装下的数据，经过 Base64 转换后变成了 **4 个 ASCII 字符（4 个字节）**，$\frac{4 - 3}{3} \approx 33.3\%$。这就是二进制走纯文本通道付出的“过路费”。所以前端工程里只建议把几 KB 以内的微型图标做成 `data:image/...;base64` 内联进 CSS，几十 KB 以上的大图如果转成 Base64，不仅体积暴涨 33%，还会阻塞 CSS/HTML 的首屏下载。
2. **Base64 字符串末尾经常出现的 `=` 或 `==` 是干嘛的？**
   文件的字节数不总是 3 的整数倍。如果最后一组只剩 **1 个字节（8 bits）**，按 6 位一刀切完第 1 个字符后还剩 2 位，必须在末尾补 4 个 `0` 凑齐第 2 个字符，而第 3，第 4 个字符的位置完全是空的，于是就填上两个等号 **`==`** 作为占位补齐符（比如 `"M"` 编码后是 `"TQ=="`），如果最后一组剩 **2 个字节（16 bits）**，凑出 3 个字符后还差第 4 个位置，就补一个等号 **`=`**（比如 `"Ma"` 编码后是 `"TWE="`）。
3. **什么是 Base64URL（为什么 JWT Token 里从来没有 `+`，`/` 和 `=`）？**
   标准 Base64 码表里的第 62，63 号字符是 **`+`** 和 **`/`**，补位符是 **`=`**。但这三个符号放在 URL 地址栏里全是有特殊含义的保留字（`/` 是路径分隔符，`+` 在表单查询串里会被当成空格，`=` 是参数键值连接符）。所以在 JWT（JSON Web Token），OAuth 的 `state` 参数这类需要放进 URL 传递的场景里，工程上统一改用 **Base64URL** 变体：把 `+` 换成连字符 **`-`**，把 `/` 换成下划线 **`_`**，并直接省略末尾的 `=` 补位符。

> [!WARNING]
> **Base64 是编码（Encoding），绝不是加密（Encryption）！**
> 它的码表是全世界公开的，任何拿到 Base64 字符串的人用一行命令就能瞬间无损还原出原始内容。千万不要以为把明文密码或敏感身份证号做一层 Base64 就叫“加密传输”：那最多只能叫“防君子肉眼瞥见，不防任何一行代码”。

### 2. URL 编码（Percent-Encoding）与 JS 里的 `btoa` 陷阱

除了 Base64，我们在浏览器地址栏里天天见的另一种编码叫 **URL 编码（百分号编码，Percent-Encoding）**[^9]。

URL 标准只允许直接出现 ASCII 里的字母，数字和少数几个安全符号。当你在搜索框里搜 `编程` 两个字时，浏览器会先把 `编程` 转成 **UTF-8 字节**（`E7 BC 96 E7 A8 8B`，共 6 个字节），然后在每个字节的十六进制前面加上一个百分号 `%`，拼成 `%E7%BC%96%E7%A8%8B` 放到地址栏里发出去。

这里顺手提醒两个前端开发者在 JavaScript 里极容易踩中的编码 API 坑：

**第一个坑：`encodeURI` 和 `encodeURIComponent` 别用混。**
- `encodeURI(url)` 是用来编码**整条完整 URL** 的，它不会转义 `:`，`/`，`?`，`&`，`=` 这些组成 URL 骨架的分隔符。
- 如果你是把用户输入的一段话作为**查询参数的值**拼进 URL（比如 `?redirect=` 后面跟另一个网址，或者搜索词里本身带有 `&` 和 `+`），**必须用 `encodeURIComponent(param)`**。如果你用了 `encodeURI`，参数里的 `&` 就不会被转成 `%26`，后端解析查询串时就会以为后面是一个新的独立参数，直接导致参数截断甚至参数注入漏洞。

**第二个坑：浏览器原生的 `btoa("中文")` 会直接抛异常崩溃。**
很多前端新人想在浏览器里把一段 JSON 或中文转成 Base64，顺手就调了全局函数 `btoa("你好")`，结果控制台当场报错：`InvalidCharacterError: The string to be encoded contains characters outside of the Latin1 range`。因为 `btoa` 是上古年代遗留的 API，它假定传入的字符串里每个字符都只是单字节的 Latin-1（码点 `0x00` ~ `0xFF`），遇到码点大于 `0xFF` 的汉字直接罢工。在现代浏览器和 Node.js 里，正确的做法是先用 `TextEncoder` 把字符串显式编码为 **UTF-8 字节数组（`Uint8Array`）**，再转 Base64。

## 工程实践与防坑指南

理清了字符编码和 Base64 的底层逻辑，最后我们把日常开发中最容易让人掉头发的四个编码大坑拎出来，作为立即可用的工程防身清单。

### 1. 幽灵般的 UTF-8 BOM（`\uFEFF`）

你用 Windows 自带的老版记事本（Notepad）或者 Excel 导出保存一份“UTF-8”格式的 `.json`，`.csv` 或 `.sh` 脚本，肉眼看着内容完全正常，但扔给程序一跑就诡异报错：

- JSON 解析器报错：`Unexpected token ﻿ in JSON at position 0`
- Linux 服务器跑 Shell 脚本报错：`#!/bin/bash: No such file or directory`

罪魁祸首就是在文件最开头偷偷塞进去的 3 个隐形字节：**`0xEF 0xBB 0xBF`**，也就是 **BOM（Byte Order Mark，字节序标记，码点 `U+FEFF`）**。

BOM 原本是给 **UTF-16 / UTF-32** 用的：因为一个 16 位整数 `0x4E2D` 存进内存时，既有可能是高位在前（`4E 2D`，大端序 Big-Endian），也有可能是低位在前（`2D 4E`，小端序 Little-Endian），所以在文件开头放一个 `U+FEFF` 让解码器认一下顺序。但 **UTF-8 是以单个字节为单位按顺序读写的，根本不存在字节序问题！**

Windows 早期软件之所以爱往 UTF-8 文件头塞 `0xEF 0xBB 0xBF`，单纯是为了给自己留个“我是一份 UTF-8 文件”的签名记号（前面乱码表里提到的**“锘匡豢”**，就是这 3 个字节在 GBK 下的显形）。然而在 Linux 世界和绝大多数严格规范（包括 RFC 8259 的 JSON 规范）里，这 3 个字节会被当成正文开头的非法字符。

> [!TIP]
> **工程规范**：代码仓库里的所有源码，JSON，YAML，Shell 脚本和 Markdown，一律统一保存为 **无 BOM 的 UTF-8（UTF-8 without BOM）**（VS Code 右下角状态栏写着 `UTF-8` 就是无 BOM，如果写着 `UTF-8 with BOM` 请点开改成 `Save with Encoding -> UTF-8`）。唯一需要刻意加 `\uFEFF` BOM 头的是**前端生成供用户在 Windows 下直接用 Excel 双击打开的 CSV 文件**：因为 Excel 双击打开无 BOM 的 UTF-8 CSV 时，在中文 Windows 下会默认按 GBK 读取，导致满屏乱码。

### 2. Python 在 Windows 下的 `open()` 惨案

如果你在 Windows 上写 Python 脚本，写出了下面这行不带 `encoding` 参数的代码：

```python
# 危险写法：未指定 encoding，默认跟着操作系统的本地代码页走！
with open("config.json", "r") as f:
    data = f.read()
```

这段代码在 macOS 和 Linux 服务器上跑得稳如泰山，一旦拿到同事的简体中文 Windows 电脑上运行，只要 `config.json` 里有一个汉字，就会立刻抛出著名的 `UnicodeDecodeError: 'gbk' codec can't decode byte...`。

原因在于 Python 的 `open()` 函数如果不显式传 `encoding`，在 Python 3.15 全面开启 UTF-8 Mode 之前，默认会调用 `locale.getpreferredencoding()` 去问操作系统：macOS 和 Linux 回答的是 `UTF-8`，而简体中文 Windows 回答的却是 `cp936`（也就是 **GBK**）！

**防坑铁律**：在 Python 里读写任何文本文件（包括 `open()` 和 `pathlib.Path.read_text()` / `write_text()`），**永远显式写上 `encoding="utf-8"`**。如果经常要兼容别人从 Windows 记事本导出的带 BOM 文件，读取时可以写 `encoding="utf-8-sig"`（它会自动吞掉开头的 BOM 头，没有 BOM 时也正常按 UTF-8 读）。

### 3. MySQL 历史包袱：千万别选 `utf8`，要选 `utf8mb4`

如果你在建 MySQL 数据表时，看到字符集选项里有一个 `utf8`（底层别名是 `utf8mb3`），千万别选它！

这是 MySQL 早期留下的一个著名历史坑：当年 MySQL 4.1 实现 UTF-8 支持时，为了省一点索引空间，**把 `utf8` 字符集的最大字节数硬编码限制在了 3 个字节**。

根据我们前面画的 UTF-8 四档模板，3 个字节只能装下 `U+0000` ~ `U+FFFF` 基本平面的字符。平时存英文和常用汉字完全察觉不到异常，可一旦用户在评论框或昵称里输入了一个 **4 字节的 Emoji（比如 `😭`）** 或生僻汉字，MySQL 的 3 字节 `utf8` 字段就会当场报错拒绝写入，或者直接把 Emoji 后面的半截评论全部截断丢弃！

直到 MySQL 5.5.3，官方才补上了真正完整的 4 字节 UTF-8 实现，但为了不破坏老版本兼容，只能给它起了个新名字叫 **`utf8mb4`（UTF-8 Most Bytes 4）**[^10]。因此，新建 MySQL 表或配置连接串时，请认准 **`utf8mb4`**（排序规则推荐 `utf8mb4_unicode_ci` 或 MySQL 8.0 默认的 `utf8mb4_0900_ai_ci`）。

### 4. 三大主流语言的标准编码与 Base64 写法

最后，把 Python，JavaScript / TypeScript 和 Go 里最标准，最安全的 UTF-8 字节转换与 Base64 编解码写法放在一起做个对照，以后写跨语言数据交互时直接按这个模板拿来即用：

:::tabs
```python
import base64
from urllib.parse import quote, unquote

text = "你好，UTF-8 😭"

# 1. 字符串 <-> UTF-8 字节流 (bytes)
raw_bytes: bytes = text.encode("utf-8")
restored_text: str = raw_bytes.decode("utf-8")

# 2. 标准 Base64 编解码（输入和输出都是 bytes，转 str 需再 decode ascii）
b64_str: str = base64.b64encode(raw_bytes).decode("ascii")
decoded_str: str = base64.b64decode(b64_str).decode("utf-8")

# 3. URL 安全的 Base64（将 + / 替换为 - _，常用于 JWT 与 URL 令牌）
b64url_str: str = base64.urlsafe_b64encode(raw_bytes).decode("ascii").rstrip("=")

# 4. URL 百分号编解码
encoded_param: str = quote(text, safe="")
```

```ts
const text = "你好，UTF-8 😭";

// 1. 字符串 <-> UTF-8 字节数组 (Uint8Array)
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const rawBytes: Uint8Array = encoder.encode(text);
const restoredText: string = decoder.decode(rawBytes);

// 2. 跨浏览器与 Node.js 通用的 UTF-8 安全 Base64 编解码（避开直接 btoa 汉字报错）
function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const binString = Array.from(bytes, (b) => String.fromCodePoint(b)).join("");
  return btoa(binString);
}

function fromBase64(b64: string): string {
  const binString = atob(b64);
  const bytes = Uint8Array.from(binString, (c) => c.codePointAt(0)!);
  return new TextDecoder().decode(bytes);
}

// 3. URL 查询参数安全编解码（务必使用 Component 版本）
const encodedParam = encodeURIComponent(text);
const decodedParam = decodeURIComponent(encodedParam);
```

```go
package main

import (
	"encoding/base64"
	"fmt"
	"net/url"
	"unicode/utf8"
)

func main() {
	text := "你好，UTF-8 😭"

	// 1. Go 的 string 底层天生就是 UTF-8 字节序列
	fmt.Println("UTF-8 字节数:", len(text))                    // 18
	fmt.Println("Unicode 码点 (rune) 数:", utf8.RuneCountInString(text)) // 10

	// 2. 标准 Base64 与 Base64URL（无填充）编解码
	b64Str := base64.StdEncoding.EncodeToString([]byte(text))
	b64URLStr := base64.RawURLEncoding.EncodeToString([]byte(text))

	rawBytes, _ := base64.StdEncoding.DecodeString(b64Str)
	fmt.Println("还原文本:", string(rawBytes), "URL 安全版:", b64URLStr)

	// 3. URL 查询参数编码
	encodedParam := url.QueryEscape(text)
	fmt.Println("URL 参数编码:", encodedParam)
}
```
:::

[^1]: ASCII 字符集标准最早发布于 1963 年（ASA X3.4-1963），后经 1967 年与 1986 年修订定型为 ANSI X3.4-1986，IETF 亦将其收录为互联网标准 [RFC 20 — ASCII format for network interchange](https://datatracker.ietf.org/doc/html/rfc20)。
[^2]: 中国国家标准 GB 2312-1980《信息交换用汉字编码字符集 基本集》共收录 6763 个汉字，1995 年发布的《汉字内码扩展规范（GBK）》向下兼容 GB 2312 并扩展至 21003 个汉字，后于 2000 年升级为强制性国家标准 GB 18030。
[^3]: Unicode 统一码官方标准由 Unicode Consortium 维护，最新规范可查阅 [The Unicode Standard — Unicode Consortium](https://www.unicode.org/versions/latest/)。
[^4]: Rob Pike 在其回忆文章中详细记录了 1992 年 9 月与 Ken Thompson 在新泽西餐馆餐巾纸上设计出 UTF-8（最初在 Plan 9 系统中被称为 UTF-2 / FSS-UTF）并连夜完成实现的经过，参见 [UTF-8 history — Rob Pike](https://www.cl.cam.ac.uk/~mgk25/ucs/utf-8-history.txt) 以及 IETF 互联网标准 [RFC 3629 — UTF-8, a transformation format of ISO 10646](https://datatracker.ietf.org/doc/html/rfc3629)。
[^5]: UTF-16 编码方案与代理对（Surrogate Pairs）的位运算映射规则定义于 [RFC 2781 — UTF-16, an encoding of ISO 10646](https://datatracker.ietf.org/doc/html/rfc2781)。
[^6]: 关于 Emoji 零宽连字序列（ZWJ Sequences），肤色修饰符与旗帜区域指示符的合成规范，参见 Unicode 技术标准 [UTS #51 — Unicode Emoji](https://www.unicode.org/reports/tr51/)。
[^7]: 字素簇（Grapheme Cluster）的边界切分算法定义于 Unicode 标准附件 [UAX #29 — Unicode Text Segmentation](https://www.unicode.org/reports/tr29/)，浏览器与 Node.js 原生支持参见 MDN 的 [`Intl.Segmenter` 文档](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter)。
[^8]: Base64，Base64URL，Base32 与 Base16 编码的官方互联网标准定义于 [RFC 4648 — The Base16, Base32, and Base64 Data Encodings](https://datatracker.ietf.org/doc/html/rfc4648)。
[^9]: URL 百分号编码（Percent-Encoding）与保留字符集的完整定义参见 URI 通用语法标准 [RFC 3986 Section 2.1 — Percent-Encoding](https://datatracker.ietf.org/doc/html/rfc3986#section-2.1)。
[^10]: 关于 MySQL 中 `utf8mb3`（历史遗留的 3 字节 `utf8` 别名）与 4 字节 `utf8mb4` 字符集的差异及官方弃用说明，参见 [MySQL 8.0 Reference Manual — The utf8mb4 Character Set (4-Byte UTF-8 Unicode Encoding)](https://dev.mysql.com/doc/refman/8.0/en/charset-unicode-utf8mb4.html)。
