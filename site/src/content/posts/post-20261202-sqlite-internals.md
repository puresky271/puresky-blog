---
title: 'SQLite 底层原理：单文件页结构，VDBE 字节码与 WAL 并发机制'
description: '拆解嵌入式数据库 SQLite 的内部运转机制：从摆脱网络往返的进程内 C 库形态讲起，顺着分词器，Lemon 解析器与 VDBE 虚拟机看 SQL 如何编译成字节码，再剖开 4096 字节槽页与两棵 B 树，最后讲清回滚日志，WAL 并发与单写者边界。'
pubDate: 2026-12-02
category: technology
tags: ['SQLite', '数据库', 'SQL', 'B+ 树', '并发']
series: '数据库基础'
seriesOrder: 2
subcategory: 'databases'
---

在[《数据库基础（其一）：认识数据库》](/posts/post-20261112/)中，我们顺着数字音乐商店的例子拆穿了“直接拿几个 CSV 文件当数据库用”的稻草人方案：全表扫描慢，并发写会踩坏文件，写到一半断电更是会留下半截残废数据。提到能替我们扛下这些脏活的关系型数据库，大多数人第一反应往往是 PostgreSQL 或 MySQL 这类常驻后台的独立服务器，配着守护进程，连接池，权限体系和网络端口。

但世界上部署数量最多的数据库引擎并不是它们，而是 **SQLite**[^1]。它跑在每一部智能手机的通讯录，短信和相册里，跑在桌面浏览器的历史记录与本地缓存里，也装在汽车中控，民航客机和在轨卫星的软件里。你手边正在亮屏的手机里，此刻多半就有几十个 SQLite 实例同时在后台工作。

SQLite 能塞进几乎所有计算设备，靠的是一个非常干脆的架构决定：**不要独立的服务器进程，也不要网络通信层，把整套 SQL 编译器，虚拟执行机，B 树存储和崩溃恢复机制写成一个直接链接进应用程序的 C 语言库，再把所有表结构，索引和行数据收进磁盘上的同一个普通文件里。**

这一篇我们不讲增删改查的调用语法，而是顺着一条查询和一次写入在引擎内部的真实路径，从顶层模块一路拆到磁盘字节与操作系统原语。如果你在隔壁的[《Python 数据库编程》](/posts/post-20261202/)系列里遇到过 `database is locked` 报错，`PRAGMA journal_mode = WAL` 或者 `EXPLAIN QUERY PLAN`，读完这篇就会明白每一行现象背后的来龙去脉。

## 没有服务器的数据库：进程内调用与单文件容器

要理解 SQLite 为什么快且轻巧，先得看清传统客户端服务端（Client-Server）数据库每执行一条语句付出的固定成本。

当你使用 PostgreSQL 或 MySQL 时，数据库运行在另一个独立进程甚至另一台机器上。应用程序哪怕只想按主键读出一行几十字节的用户资料，也得跨过进程和网络边界：先从连接池借出一条套接字连接，把 SQL 文本和参数打包发上网络，接着当前线程挂起等待，等对端服务器解析，读盘并算出结果，再把响应字节流发回来解码。每一条查询都逃不掉这一趟跨进程往返。

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 840 304" width="100%" role="img" style="max-width:840px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>客户端服务端数据库与 SQLite 进程内架构对照：左侧每次查询都要走一遍网络往返，右侧直接在应用进程内做普通函数调用并读写单一文件</title>
<defs>
<marker id="sq-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" style="fill:var(--accent)"/></marker>
<marker id="sq-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" style="fill:var(--line-strong)"/></marker>
</defs>
<rect x="16" y="14" width="388" height="276" rx="14" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1.2"/>
<text x="210" y="40" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg-muted)">客户端 / 服务端数据库（PostgreSQL，MySQL）</text>
<rect x="38" y="62" width="132" height="72" rx="10" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="104" y="93" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">应用进程</text>
<text x="104" y="113" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">连接池 + 协议驱动</text>
<rect x="250" y="62" width="132" height="72" rx="10" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="316" y="93" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--fg)">独立服务进程</text>
<text x="316" y="113" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">后台常驻守护与管理</text>
<line x1="172" y1="90" x2="246" y2="90" stroke-dasharray="4 3" marker-end="url(#sq-arr-muted)" style="stroke:var(--line-strong);stroke-width:1.5"/>
<line x1="248" y1="110" x2="174" y2="110" stroke-dasharray="4 3" marker-end="url(#sq-arr-muted)" style="stroke:var(--line-strong);stroke-width:1.5"/>
<text x="210" y="81" text-anchor="middle" font-size="9.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">TCP / Socket</text>
<text x="40" y="168" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">每次查询都要支付一整趟跨进程通信：</text>
<rect x="38" y="182" width="64" height="34" rx="6" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="70" y="203" text-anchor="middle" font-size="10.5" style="fill:var(--fg);font-family:var(--font-mono)">OPEN</text>
<rect x="108" y="182" width="68" height="34" rx="6" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="142" y="203" text-anchor="middle" font-size="10.5" style="fill:var(--fg);font-family:var(--font-mono)">SEND</text>
<rect x="182" y="182" width="122" height="34" rx="6" style="fill:color-mix(in oklab, var(--warning) 16%, var(--surface));stroke:var(--warning);stroke-width:1.4"/>
<text x="243" y="203" text-anchor="middle" font-size="10.5" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">WAIT（网络 + 执行）</text>
<rect x="310" y="182" width="72" height="34" rx="6" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="346" y="203" text-anchor="middle" font-size="10.5" style="fill:var(--fg);font-family:var(--font-mono)">REPLY</text>
<text x="210" y="252" text-anchor="middle" font-size="11.5" style="fill:var(--fg-muted)">适合多机高并发共享写入，但本地零碎小查询往返开销高</text>
<rect x="436" y="14" width="388" height="276" rx="14" style="fill:color-mix(in oklab, var(--accent-soft) 35%, var(--surface-2));stroke:var(--accent);stroke-width:1.5"/>
<text x="630" y="40" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--accent-strong)">SQLite 嵌入式架构（进程内库 + 单文件）</text>
<rect x="460" y="60" width="340" height="110" rx="11" style="fill:var(--surface);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="476" y="80" font-size="10.5" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-mono)">HOST APP PROCESS（同一内存地址空间）</text>
<rect x="476" y="94" width="138" height="56" rx="8" style="fill:var(--surface-2);stroke:var(--line)"/>
<text x="545" y="118" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--fg)">业务代码</text>
<text x="545" y="136" text-anchor="middle" font-size="10" style="fill:var(--fg-muted);font-family:var(--font-mono)">db.execute(...)</text>
<line x1="616" y1="122" x2="652" y2="122" marker-end="url(#sq-arr)" style="stroke:var(--accent);stroke-width:1.8"/>
<rect x="656" y="94" width="128" height="56" rx="8" style="fill:color-mix(in oklab, var(--accent-soft) 75%, var(--surface));stroke:var(--accent);stroke-width:1.5"/>
<text x="720" y="118" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">SQLite C 库</text>
<text x="720" y="136" text-anchor="middle" font-size="10.5" style="fill:var(--fg)">普通函数调用</text>
<line x1="720" y1="170" x2="720" y2="200" marker-end="url(#sq-arr)" style="stroke:var(--accent);stroke-width:1.8"/>
<rect x="500" y="204" width="300" height="46" rx="9" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.4"/>
<text x="650" y="225" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">app.db（跨平台单一磁盘文件）</text>
<text x="650" y="241" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">表结构 + 主表数据 + 全部二级索引同住一处</text>
<text x="630" y="272" text-anchor="middle" font-size="11.5" style="fill:var(--fg)">零网络往返，零独立服务进程，整库可直接复制或备份</text>
</svg>
</div>
<figcaption>独立服务器每次查询都要跨网络往返，而 SQLite 直接嵌在应用进程里通过函数调用读写同一个文件</figcaption>
</figure>

SQLite 走了完全相反的路。它本身只是一个嵌入在宿主进程地址空间里的 C 语言库[^2]。无论你用 Python 的 `sqlite3` 模块还是 Node.js 驱动去查库，底层发生的都只是一次进程内的普通函数调用：不需要维护连接池，没有网络序列化，也不存在一个会独自挂掉或吃光内存的后台服务。省掉进程间通信后，在本地内存缓存上跑几百次零碎的小查询往往只需要几百微秒。

落到存储层，你的建表定义，表数据，视图，触发器和二级索引全部按照一套公开且跨平台兼容的二进制格式塞进同一个磁盘文件里[^6]。只要当前没有未完结的写入事务，这份 `.db` 文件就和普通文档一样干净：不管是从 Windows 拷到 Linux，还是从 32 位 ARM 设备拷到 64 位服务器，直接复制到 U 盘或者发邮件传给同事就能原样打开。

## 全景鸟瞰：一条 SQL 穿过的四层模块

把 SQLite 的外壳拆开，官方架构文档把内部模块串成了一条自上而下的清晰流水线[^2]：

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 840 352" width="100%" role="img" style="max-width:840px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>SQLite 内部四层模块架构：上方为 C 接口与 SQL 编译前端，中间分水岭为 VDBE 寄存器虚拟机，下方为 B 树，Pager 与 VFS 组成的存储后端</title>
<defs>
<marker id="sq-arch-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" style="fill:var(--accent)"/></marker>
</defs>
<text x="30" y="54" font-size="12" font-weight="700" style="fill:var(--fg-muted)">以上完全按</text>
<text x="30" y="73" font-size="13" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">SQL 关系模型</text>
<text x="30" y="92" font-size="12" font-weight="700" style="fill:var(--fg-muted)">思考问题</text>
<rect x="168" y="14" width="644" height="106" rx="13" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="188" y="36" font-size="10.5" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-mono)">1. C INTERFACE &amp; SQL COMPILER（SQL 编译前端）</text>
<rect x="188" y="48" width="134" height="56" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="255" y="72" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">Tokenizer</text>
<text x="255" y="90" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">手写词法切分</text>
<line x1="324" y1="76" x2="352" y2="76" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:1.6"/>
<rect x="356" y="48" width="152" height="56" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="432" y="72" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">Lemon Parser</text>
<text x="432" y="90" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">LALR(1) 语法树</text>
<line x1="510" y1="76" x2="538" y2="76" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:1.6"/>
<rect x="542" y="48" width="250" height="56" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="667" y="72" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">Code Generator &amp; Planner</text>
<text x="667" y="90" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">语义绑定 + 查询优化 + 生成字节码</text>
<line x1="490" y1="120" x2="490" y2="146" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:2"/>
<line x1="24" y1="178" x2="160" y2="178" stroke-dasharray="5 4" style="stroke:var(--accent);stroke-width:1.4"/>
<rect x="168" y="150" width="644" height="56" rx="12" style="fill:color-mix(in oklab, var(--accent-soft) 80%, var(--surface));stroke:var(--accent);stroke-width:1.8"/>
<text x="490" y="174" text-anchor="middle" font-size="13.5" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">2. VDBE（虚拟数据库引擎 · 寄存器字节码虚拟机）</text>
<text x="490" y="194" text-anchor="middle" font-size="11" style="fill:var(--fg)">两种数据模型的精确转换点：把过程式字节码翻译成对底层 B 树游标的步进调用</text>
<line x1="490" y1="206" x2="490" y2="232" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:2"/>
<text x="30" y="266" font-size="12" font-weight="700" style="fill:var(--fg-muted)">以下完全按</text>
<text x="30" y="285" font-size="13" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">B 树与 4KB 页</text>
<text x="30" y="304" font-size="12" font-weight="700" style="fill:var(--fg-muted)">思考问题</text>
<rect x="168" y="236" width="644" height="102" rx="13" style="fill:var(--surface-2);stroke:var(--line-strong);stroke-width:1.3"/>
<text x="188" y="258" font-size="10.5" font-weight="700" style="fill:var(--fg-muted);font-family:var(--font-mono)">3. STORAGE BACKEND（存储，事务与操作系统抽象后端）</text>
<rect x="188" y="268" width="184" height="54" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="280" y="291" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">B-Tree（btree.c）</text>
<text x="280" y="309" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">表 B+ 树与索引 B 树</text>
<line x1="374" y1="295" x2="400" y2="295" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:1.6"/>
<rect x="404" y="268" width="200" height="54" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="504" y="291" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">Pager（pager.c）</text>
<text x="504" y="309" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">页缓存 + 锁 + 原子恢复</text>
<line x1="606" y1="295" x2="632" y2="295" marker-end="url(#sq-arch-arr)" style="stroke:var(--accent);stroke-width:1.6"/>
<rect x="636" y="268" width="156" height="54" rx="9" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="714" y="291" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">OS VFS → app.db</text>
<text x="714" y="309" text-anchor="middle" font-size="10.5" style="fill:var(--fg-muted)">read / write / fsync</text>
</svg>
</div>
<figcaption>VDBE 把整个引擎一分为二：往上只认 SQL 关系语义，往下只认 B 树游标与 4 KB 磁盘页</figcaption>
</figure>

看懂 SQLite 内部结构最省力的办法，就是盯住横在正中间的 **VDBE（Virtual Database Engine，虚拟数据库引擎）**：

- **VDBE 往上的所有组件**（分词器，解析器，查询规划器与代码生成器）完全用 **SQL 关系模型**思考问题，处理的是表，列，过滤条件，连接顺序与聚合规则。
- **VDBE 往下的所有组件**（B 树模块，分页器 Pager 与操作系统 VFS 虚拟文件系统抽象层）根本不知道 SQL 是什么，它们只认识**按键排序的 B 树游标，4096 字节的页号，内存页缓存和文件锁**。

VDBE 正是把这两种异构数据模型衔接起来的翻译点。下面我们顺着这条链路逐层往下走。

## SQL 编译器与 VDBE：把查询编译成可执行字节码

SQL 是一门声明式语言：写下 `SELECT name FROM users;` 时，你只描述了想要哪一列，并没有指定先开哪张表，游标怎么走，何时停下。因此在真正碰触数据之前，SQLite 必须先把这段文本编译成一段分步推进的过程式程序[^2]。

### 手写分词器与反向驱动的 Lemon 解析器

当你调用 `sqlite3_prepare_v2()`（Python 标准库 `cursor.execute()` 在底层第一步调的就是它）时，原始字符串会依次走过三道工序：

1. **手写词法分析器（`tokenize.c`）**：SQLite 没有依赖 Lex 或 Flex 生成代码，而是直接用 C 手写了分词器，既压小了编译体积，又消除了全局状态，天然线程安全。它把输入文本切成一个个词法符号（例如 `SELECT`，`name`，`FROM`，`users` 与 `;`）。
2. **Lemon LALR(1) 语法分析器（`parse.y`）**：这是 SQLite 团队自研的自底向上确定性文法解析器生成器[^3]。传统 Yacc 或 Bison 是由解析器主动调分词器要下一个符号，**Lemon 则反过来，由分词器每切出一个符号就主动推给解析器**，并把所有状态收在堆上分配的结构体里。这种可重入设计让解析器既快又能安全递归，比如引擎在解析 `CREATE TABLE` 的中途，内部可以随时再起一轮解析去更新系统目录表 `sqlite_schema`。
3. **查询规划器与代码生成器**：语法树检验无误后，规划器根据索引与成本估算敲定最优执行路径（走全表扫描还是走某个二级索引，多表关联谁在循环外层），最后由代码生成器把语法树翻译成一条条线性的 **VDBE 字节码指令**。

所以在 SQLite 眼里，每一条预处理语句（Prepared Statement）其实就是一小段已经编译成形的可执行程序。这也顺带解释了为什么参数化查询能彻底挡住 SQL 注入：外部传入的参数是在字节码编译定型之后，才作为纯数据填进虚拟寄存器的，根本不可能回头改写语法树结构。

### 基于寄存器的虚拟机与 `EXPLAIN` 实测

负责运行这段字节码的 **VDBE** 是一台专门面向数据库操作打造的微型虚拟机[^4]。如果拿它和运行 Java 程序的 JVM 对照，除了领域专用之外，还有一个核心架构差异：JVM 是基于栈的虚拟机，而从 SQLite 3.0 起，**VDBE 改成了基于寄存器（Register-based）的虚拟机**。每条语句在运行期都配有一组虚拟内存寄存器（`r[1], r[2], ...`）和若干把指向 B 树的游标（Cursor），单条指令就能直接指定读写哪几个寄存器，省去了频繁压栈出栈的指令开销。

想亲眼看到这段程序非常容易。在任意查询前加上 `EXPLAIN` 关键字（注意区分：只写 `EXPLAIN` 输出原始字节码，写 `EXPLAIN QUERY PLAN` 输出高层访问计划[^5]），引擎就会把整张指令表列出来。下面是在本机 SQLite `3.51.0` 上的真实输出：

:::terminal powershell EXPLAIN 查看真实 VDBE 字节码
PS D:\> python -c "import sqlite3; c=sqlite3.connect(':memory:'); c.execute('CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, email TEXT)'); [print(f'{r[0]:>2}  {r[1]:<13} {r[2]:>2} {r[3]:>2} {r[4]:>2}  {str(r[5] or \"\"):<8}') for r in c.execute('EXPLAIN SELECT name FROM users')]"
 0  Init           0  7  0          
 1  OpenRead       0  2  0  2       
 2  Rewind         0  6  0          
 3  Column         0  1  1          
 4  ResultRow      1  1  0          
 5  Next           0  3  0          
 6  Halt           0  0  0          
 7  Transaction    0  0  1  0       
 8  Goto           0  1  0          
:::

短短 9 行指令，已经把一句声明式查询拆成了严密的机械循环：

- **`Init` → `Transaction` → `Goto`**：程序从 `0` 号指令起跑，先跳去末尾的 `7` 号指令开启读事务并核对模式版本号，再由 `8` 号跳回 `1` 号进入正式扫描。
- **`OpenRead` 与 `Rewind`**：在根页号为 `2` 的 `users` 表上打开 `0` 号只读游标，并把游标拨回第一行。若整张表是空的，`Rewind` 会直接跳去 `6` 号 `Halt` 结束。
- **`Column` → `ResultRow` → `Next`**：从游标当前行拆出第 `1` 列（`name`）放进寄存器 `r[1]`，随后 `ResultRow` **主动暂停虚拟机**，把 `r[1]` 里的这一行交还给宿主程序的 `sqlite3_step()`。等外层代码处理完这一行再调下一次 `sqlite3_step()` 时，虚拟机才从 `5` 号 `Next` 恢复执行，把游标推向下一行并跳回 `3` 号取列，如此往复直到表尾。这种按行拉取的协程模式，让 SQLite 即使扫描上千万行也不必在内存里一次性攒出庞大的结果集。

再复杂的 `JOIN`，排序或分组聚合，落到底层也只是这组原始指令的不同拼装。下面的交互演示支持单步运行，你可以切换对比“全表扫描”与“二级索引查找（含 `SeekGE` 二分定位与 `DeferredSeek` 懒回表优化）”两套字节码是怎样驱动寄存器和游标的：

:::animation sqlite-internals
mode: vdbe
:::

## 剖开单文件：4096 字节槽页与两棵 B 树

越过 VDBE 往下看，行列与 SQL 语法就全部退场了，磁盘上只剩下一串连续字节。同一个 `.db` 文件里既要装几十张表又要装上百个索引，还要支持随时增删，SQLite 是怎么排布这串字节的？

### 原子 I/O 单元：固定 4096 字节的页（Page）

SQLite 把整个数据库文件切成等长的块，称为**页（Page）**，页号从 `1` 开始连续编号[^6]。页大小取 `512` 到 `65536` 之间 2 的幂，自 2016 年发布的 `3.12.0` 版本起默认固定为 **4096 字节（4 KB）**[^7]，恰好与操作系统内存页及固态硬盘物理块对齐。

**页是 SQLite 一切磁盘读写的最小原子单位。** 引擎绝不会单独从磁盘读取某一行数据，哪怕你只查一个字段，它也总是把包含那一行的整张 4 KB 页读进内存。

整份文件的第 1 页（Page 1）承担着全库总目录的角色：

- 前 **100 个字节（偏移 `0..99`）** 是全局数据库文件头，开头 16 字节固定写着魔数 `"SQLite format 3\0"`，随后紧跟页大小（大端序 `0x1000` 即 `4096`），日志格式版本，文件变更计数，总页数，空闲页链表头（Freelist）和字符编码（`1` 为 UTF-8）。
- 从偏移 `100` 字节起，Page 1 剩下的空间就是系统表 **`sqlite_schema` 的根页**。你每建一张表或一个索引，SQLite 都会在这张系统表里记下一行元数据与对应的根页号（`rootpage`）。打开数据库时只要读完 Page 1，所有表和索引的入口地址就都拿到了。

### 页内解剖：双向对向生长的槽页（Slotted Page）

走进任意一个 4096 字节的 B 树页内部，里面存的行记录有长有短。如果傻乎乎地把记录头尾相接挨个排死，往中间插一行就得把后面几千字节全挪一遍。为此 SQLite 采用了存储引擎经典的**槽页（Slotted Page）**结构[^6]：

<figure class="db-figure">
<div class="db-scroll">
<svg viewBox="0 0 840 338" width="100%" role="img" style="max-width:840px;height:auto;margin:0 auto" xmlns="http://www.w3.org/2000/svg">
<title>SQLite 4096 字节槽页布局与真实记录十六进制解剖：上方为双向对向生长的单元指针数组与单元内容区，下方为单条用户记录的真实字节拆解</title>
<defs>
<marker id="sq-pg-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" style="fill:var(--accent)"/></marker>
</defs>
<text x="36" y="28" font-size="10.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">Offset 0（Page 1 从 100 起）</text>
<text x="804" y="28" text-anchor="end" font-size="10.5" style="fill:var(--fg-muted);font-family:var(--font-mono)">Offset 4096（页底）</text>
<rect x="36" y="38" width="768" height="84" rx="10" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.8"/>
<rect x="42" y="44" width="114" height="72" rx="7" style="fill:var(--surface-2);stroke:var(--line-strong)"/>
<text x="99" y="71" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg)">B 树页头</text>
<text x="99" y="89" text-anchor="middle" font-size="10" style="fill:var(--fg-muted);font-family:var(--font-mono)">叶 8B / 内 12B</text>
<text x="99" y="105" text-anchor="middle" font-size="9.5" style="fill:var(--accent-strong);font-family:var(--font-mono)">0x0d / 0x05 ...</text>
<rect x="162" y="44" width="174" height="72" rx="7" style="fill:color-mix(in oklab, var(--accent-soft) 68%, var(--surface));stroke:var(--accent);stroke-width:1.3"/>
<text x="249" y="66" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong)">单元指针数组</text>
<rect x="172" y="76" width="46" height="28" rx="4" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="195" y="94" text-anchor="middle" font-size="10" style="fill:var(--fg);font-family:var(--font-mono)">4075</text>
<rect x="224" y="76" width="46" height="28" rx="4" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="247" y="94" text-anchor="middle" font-size="10" style="fill:var(--fg);font-family:var(--font-mono)">4052</text>
<rect x="276" y="76" width="48" height="28" rx="4" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="300" y="94" text-anchor="middle" font-size="10" style="fill:var(--fg);font-family:var(--font-mono)">4029</text>
<rect x="342" y="44" width="166" height="72" rx="7" stroke-dasharray="5 4" style="fill:var(--surface);stroke:var(--line)"/>
<text x="425" y="74" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--fg-muted)">未分配连续空闲区</text>
<line x1="350" y1="95" x2="390" y2="95" marker-end="url(#sq-pg-arr)" style="stroke:var(--accent);stroke-width:1.5"/>
<line x1="500" y1="95" x2="460" y2="95" marker-end="url(#sq-pg-arr)" style="stroke:var(--accent);stroke-width:1.5"/>
<text x="425" y="99" text-anchor="middle" font-size="10" style="fill:var(--accent-strong);font-family:var(--font-mono)">对向生长</text>
<rect x="514" y="44" width="284" height="72" rx="7" style="fill:color-mix(in oklab, var(--success) 11%, var(--surface-2));stroke:var(--success);stroke-width:1.3"/>
<text x="656" y="66" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg)">单元内容区（从页尾向上堆叠）</text>
<rect x="526" y="76" width="82" height="28" rx="4" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="567" y="94" text-anchor="middle" font-size="10" style="fill:var(--fg);font-family:var(--font-mono)">Cell 2</text>
<rect x="614" y="76" width="84" height="28" rx="4" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="656" y="94" text-anchor="middle" font-size="10" style="fill:var(--fg);font-family:var(--font-mono)">Cell 1</text>
<rect x="704" y="76" width="84" height="28" rx="4" style="fill:var(--surface);stroke:var(--accent);stroke-width:1.3"/>
<text x="746" y="94" text-anchor="middle" font-size="10" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">Cell 0</text>
<path d="M 195 104 C 195 154, 746 154, 746 106" fill="none" stroke-dasharray="4 3" marker-end="url(#sq-pg-arr)" style="stroke:var(--accent);stroke-width:1.4"/>
<text x="470" y="154" text-anchor="middle" font-size="11" style="fill:var(--fg-muted)">2 字节偏移指针按键严格升序排列，页内二分查找与插入只需挪动 2 字节指针</text>
<rect x="36" y="178" width="768" height="142" rx="12" style="fill:var(--surface-2);stroke:var(--line);stroke-width:1.2"/>
<text x="56" y="204" font-size="11" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">主表叶页 Cell 0 实测十六进制：INSERT INTO users VALUES (1, 'ada', 'ada@acme.com')</text>
<rect x="56" y="218" width="86" height="54" rx="7" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="99" y="239" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">0x13</text>
<text x="99" y="258" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">载荷长 19B</text>
<rect x="150" y="218" width="86" height="54" rx="7" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="193" y="239" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent-strong);font-family:var(--font-mono)">0x01</text>
<text x="193" y="258" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">rowid = 1</text>
<rect x="244" y="218" width="166" height="54" rx="7" style="fill:color-mix(in oklab, var(--accent-soft) 60%, var(--surface));stroke:var(--accent)"/>
<text x="327" y="239" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">04 · 00 · 13 · 25</text>
<text x="327" y="258" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">头长 4B + 三列类型码</text>
<rect x="418" y="218" width="112" height="54" rx="7" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="474" y="239" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">61 64 61</text>
<text x="474" y="258" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">"ada"（3B）</text>
<rect x="538" y="218" width="246" height="54" rx="7" style="fill:var(--surface);stroke:var(--line-strong)"/>
<text x="661" y="239" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--fg);font-family:var(--font-mono)">61 64 61 40 61 63 6d 65 ...</text>
<text x="661" y="258" text-anchor="middle" font-size="10" style="fill:var(--fg-muted)">"ada@acme.com"（12B，无 \0 结尾）</text>
<text x="56" y="298" font-size="11" style="fill:var(--fg-muted)">单行超过叶页本地阈值（默认 4061 字节）时，单元末尾会追加 4 字节页号指向溢出页链表（Overflow Pages）</text>
</svg>
</div>
<figcaption>4096 字节槽页的双向挤压布局，以及本机实测单条记录在页底的 21 字节紧凑编码</figcaption>
</figure>

这张图里的两处细节最能体现 SQLite 对字节的精打细算：

- **指针与数据两头对向生长**：紧挨着页头（叶页 8 字节，内部页 12 字节，首字节 `0x0d`，`0x05`，`0x0a`，`0x02` 区分四种页角色）的是**单元指针数组**，每个指针只有 2 字节，按主键升序从左往右长。真正的变长行数据则从页底 `4096` 处**倒着往左堆**。插入新行时只把数据丢进页底空闲区，再往指针数组里插一个 2 字节偏移，直到两头在中间碰上才触发页分裂。
- **零冗余的变长编码**：看图底那行 `(1, 'ada', 'ada@acme.com')` 的实测字节，`rowid` 和长度都用 1 到 9 字节的变长整数（Varint）压缩存放，`1` 只花 1 个字节 `0x01`，而 `4019` 会编成两字节 `0x9f 0x33`。更有意思的是记录头 `04 00 13 25` 里的那个 `00`：因为 `id INTEGER PRIMARY KEY` 本质上就是前面的 `rowid` 别名，SQLite 直接把第一列标成零字节空占位（`0x00`），绝不浪费空间把同一个整数存两遍。后面的奇数类型码 `0x13`（十进制 `19`）直接按 $(19 - 13)/2 = 3$ 算出 `"ada"` 的字节长度，连字符串末尾的 `\0` 都省了。

### 主表是 B+ 树，二级索引是经典 B 树

在[《B 树：把平衡查找树搬上磁盘》](/posts/post-20261030-b-tree/)中我们区分过经典 B 树与 B+ 树，而 SQLite 在同一个文件里把这两种树全用上了[^6]：

- **每张普通表都是一棵 B+ 树（Table B-Tree）**：以 64 位整数 `rowid` 为键。内部页（`0x05`）只放整数 `rowid` 和 4 字节子页号，不带任何列数据，所有真实行记录全部沉在最底层的叶页（`0x0d`）里。
- **每个二级索引都是一棵独立的经典 B 树（Index B-Tree）**：无论内部页（`0x02`）还是叶页（`0x0a`），每个单元都直接存放“索引列值 + 对应的 `rowid`”。如果建表时显式声明了 `WITHOUT ROWID`[^8]，引擎也会省掉隐式行号，直接用一棵索引 B 树按主键聚簇存放整行数据。

算一笔简单的扇出账就能明白这套结构有多稳：如果改用平衡二叉树存 **10 亿行（$10^9$）** 数据，树高接近 30 层，查一行最坏要读 30 次磁盘页。而在 SQLite 的 4 KB 主表内部页里，一条路由项只占约 10 个字节，一页就能分出两三百个叉，**装满 10 亿行的表通常也只有 4 层深**。何况上层内部页体积很小，平时几乎一直热在内存缓存里，按主键找一条记录往往只需要 **1 次物理磁盘读**。

当查询落在二级索引列上（例如 `WHERE name = 'vera'`）时，引擎只是连走两棵树：先顺着索引 B 树找到 `'vera'` 尾随的 `rowid = 4019`，再拿着 `4019` 去主表 B+ 树取回完整行数据（也就是**回表**）。如果 `SELECT` 要的列本来就全在索引里，规划器直接走完第一棵树就收工返回，这就是 `EXPLAIN QUERY PLAN` 里的**覆盖索引（`USING COVERING INDEX`）**。下面的交互动画展示了两棵树与下方 Pager 页缓存的完整配合过程：

:::animation sqlite-internals
mode: btree-lookup
:::

## 分页器 Pager 与回滚日志：断电不坏库的秘密

仔细看上面的查找过程，B 树层其实从头到尾都没有自己去调过操作系统的文件读写接口。它每次要第几页，都是伸手找它正下方的 **Pager（分页器）**[^2]。

Pager 除了一手打理内存页缓存（默认 `PRAGMA cache_size = -2000`，即约 2 MB），还负责解决存储系统里最棘手的问题：**一笔事务往往要改动散落在文件各处的几十个页，而操作系统只提供写字节流的普通命令，怎么保证写到一半突然断电时数据库不会废掉？**

### 半写损坏与 `fsync()` 落盘屏障

拿最经典的转账来说：甲账户在第 6 页，乙账户在第 7 页。如果系统刚把甲扣掉 100 元的新第 6 页写进磁盘，还没来得及改第 7 页就断电了，这 100 元就凭空消失了。要是断电恰好撞上 B 树节点分裂写了一半，内部页指针指飞，整份数据库文件都会彻底损坏。

默认配置下，SQLite 靠主文件旁边临时生成的**回滚日志（`app.db-journal`）**来守住原子性[^9]：

1. **先备份原始旧页**：在改动主文件 `app.db` 里的任何一页之前，Pager 先把这些页修改前的原始字节完整抄进 `app.db-journal`。
2. **第一次 `fsync()`**：平时程序调 `write()`，操作系统只是把改动暂存在内存页缓存（RAM）里，断电即失。因此 Pager 会对日志文件发起 `fsync()` 系统调用（Windows 下对应 `FlushFileBuffers()`），连同日志头与目录项一起强刷进物理硬盘，确保“后悔药”已经稳稳落在非易失介质上。
3. **写主文件并第二次 `fsync()`**：退路落盘后，Pager 拿下整个数据库文件的独占锁，把改好的新页写进 `app.db`，再对主文件调一次 `fsync()`。
4. **清理日志完成提交**：确认新页在硬件上也落稳之后，Pager 删除 `-journal` 文件（或按模式将其截断清零）。**日志文件失效的那一刻，就是整笔事务真正提交的分界点。**

只要在这套流程中途任何时刻断电，下次任意连接重新打开数据库时，Pager 都会在第一次读页前发现那个残留的有效日志文件（称为 **Hot Journal，热日志**），随即将里面保存的旧页逐一拷回主文件，把残缺事务干干净净地撤销掉[^9]。

这套流程里最慢的一步就是 `fsync()`：引擎必须停下来干等物理硬件确认写入完成。我们在[《Python 数据库编程（其二）》](/posts/post-20261202/)里测试过，裸写 300 次自动提交比放进同一个事务慢出三百倍，慢的根本不是 SQL 执行，而是每次提交都在逼着硬盘做两次昂贵的物理刷盘。

### 五级文件锁与读写互斥痛点

为了不让其他连接读到改了一半的页面，回滚日志模式配有一套五级锁状态机[^10]：

| 锁状态 | 持有方 | 并发语义与作用 |
| :--- | :--- | :--- |
| **`UNLOCKED`** | 空闲连接 | 不持有任何锁，未读写文件 |
| **`SHARED`** | 读事务 | 多个读者可以同时持有，但只要还有一个读者在读，写者就不能覆写主文件 |
| **`RESERVED`** | 准备写的事务 | 全库同一时刻最多 **1 个**连接能拿到，此时写者只在内存和 `-journal` 里准备数据，读者仍可正常读 |
| **`PENDING`** | 等待落盘的写者 | **防写者饥饿的门栓**：允许已经在读的旧读者读完离场，但挡住后续新读者继续拿 `SHARED` 锁，确保写者能等到空窗期 |
| **`EXCLUSIVE`** | 刷写主文件的写者 | 等所有读者退场后独占整份 `.db` 文件写入新页，期间所有其他读写请求全部阻塞 |

回滚日志最大的短板就在最后一步：**写者往主文件落盘时必须拿全文件独占锁，读者和写者会互相卡住。** 后台一旦有任务在密集写库，前台读同一份数据的界面就得跟着排队等锁。

## WAL 预写式日志：让读者与写者互不阻塞

为了解开读写互斥的死结，SQLite 在 2010 年的 `3.7.0` 版本引入了 **WAL（Write-Ahead Logging，预写式日志）** 模式[^11]，执行一句 `PRAGMA journal_mode = WAL;` 就能切换过去。

### 思路反转：不动主文件，只往日志末尾追加新页

WAL 把回滚日志的做法彻底掉了个头：

- **回滚日志**是“先把旧页备份走，再直接覆写主数据库文件”。
- **WAL 模式**则是“**事务期间主文件 `app.db` 原封不动**，把改出来的新页版本包装成帧（Frame），顺序追加到旁边的 `app.db-wal` 日志文件末尾”[^11][^12]。

开启 WAL 后目录里会多出两个伴生文件：`app.db-wal` 存放顺序追加的页帧（32 字节文件头加若干“24 字节帧头 + 4096 字节页内容”，事务最后一帧的帧头填入非零总页数作为提交标记，并附带累加校验和），`app.db-shm` 则是一块内存映射的共享内存索引（**WAL-index**）[^12]。

### 快照隔离（`mxFrame`）：读写为什么不再打架

新页在 `-wal` 里，旧页在 `app.db` 里，读者查第 `4` 页时去哪边找？为了避免每次读页都把整个 `-wal` 从头扫一遍，`-shm` 共享内存里维护了一张页号哈希表和一组读者快照标记 `aReadMark`[^12]。

每当一个读者开启读事务，它就在 `-shm` 里记下此刻日志里最后一个已提交帧的编号，作为自己的**快照终点（`mxFrame`）**：

1. 读者要第 `P` 页时，先查 `-shm` 哈希表，找**帧号不超过自己 `mxFrame` 的最新第 `P` 页**。
2. 找到了就直接从 `-wal` 里读新页。如果没找到（或者 `-wal` 里的新帧是后来写者刚追加的，帧号已经超过了它的 `mxFrame`），读者就忽略那些新帧，回头去 `app.db` 主文件里读旧版页。
3. 同一时间，写者只管在 `-wal` 最末尾继续追加新帧，两边碰的磁盘区域完全错开。

靠着这条简单的边界，**读者和写者再也不会互相阻塞**。而且顺序追加日志比随机跳着写主文件顺手得多，如果再配上 `PRAGMA synchronous = NORMAL`（普通提交省掉每次的 `fsync()`，留到检查点统一刷盘，进程崩溃不丢数据且断电不坏库，仅可能回滚检查点后最近几笔提交[^11]），写吞吐量还能翻上好几倍。

### 检查点（Checkpoint）与长读膨胀陷阱

追加进 `-wal` 的新页终归要并回主数据库文件，这个搬运过程叫作**检查点（Checkpoint）**。默认情况下，每当 `-wal` 攒够 **1000 个页（约 4 MB，由 `PRAGMA wal_autocheckpoint` 控制）**，SQLite 就会自动触发一次 `PASSIVE` 检查点[^11]：把日志里已提交的页批量拷回 `app.db`，同步落盘后把日志写指针拨回开头循环复用（只有显式跑 `TRUNCATE` 检查点或最后一个连接关闭时，才会真正截断或删掉 `-wal` 文件）。

这里有一个工程上很容易踩中的坑：**未关闭的长读事务会把 `-wal` 撑爆**。如果代码里开了一个读游标一直忘关，它的 `mxFrame` 就会死死钉在很早以前的帧号上。为了保护这个老读者的历史快照不被覆盖，自动检查点不敢越过那个位置回写主库，也没法把写指针拨回日志开头，后续所有写入只能一直往文件尾巴后面硬追加，把几兆的 `-wal` 撑成几个 GB。养成读完立刻结束事务的习惯非常关键。

你可以在下面的交互演示里切换三种场景，直观对比回滚日志断电恢复，WAL 并发快照隔离，以及检查点与写锁排队的过程：

:::animation sqlite-internals
mode: wal
:::

## 诚实的工程边界：全局单写者与 `fopen()` 的对手

把前面几层拼在一起，SQLite 的能力边界也就非常透明了。搞清楚它主动放弃了什么，才不会在架构选型时用错工具。

### 就算开了 WAL，同一时刻也只能有一个写者

这是最常见的一个误区：WAL 解决的是“读不堵写，写不堵读”，**但它并没有开放多写者并发写。任何时刻，整个 SQLite 数据库依然最多只允许存在一个活跃写事务**[^11][^13]。

原因就出在底层的 B 树上：写入记录随时可能申请新页，或者把塞满的 B 树页拆成两半并修改父页指针。SQLite 没有引入服务端数据库那套沉重的细粒度页锁与行锁管理器，如果放任两个线程同时改同一棵树，或者同时往同一个 `-wal` 末尾交错写帧，页指针立刻就会乱套。因此引擎直接在入口处强制串行化所有写者：前一个写事务没交锁，后来的写者就得排队等 `PRAGMA busy_timeout`，等超时了就会向应用抛出 `SQLITE_BUSY`（也就是 `database is locked`）。

> [!WARNING]
> **留意 `BEGIN DEFERRED` 的锁升级陷阱**：默认裸写 `BEGIN` 不会立刻拿锁，而是等第一句 `SELECT` 拿读快照，等到后面遇上 `UPDATE` 或 `INSERT` 时再尝试原地升级成写锁。如果两个连接同时先读后写，互相等对方让出快照就会陷入死锁或快照失效（`SQLITE_BUSY_SNAPSHOT`）。碰到这种半路升级冲突，**SQLite 不会等待 `busy_timeout`，而是当场直接报错 `database is locked`**[^10]。只要知道事务里接下来要写数据，起手直接写 **`BEGIN IMMEDIATE`** 先把写锁排上，`busy_timeout` 就能稳稳生效。

### 它竞争的是 `fopen()`，而非服务端库

摸清了“全局单写者 + 单机共享内存”这条物理红线，选型判断其实非常直接[^13]：

- **顺手的主场**：手机与桌面客户端应用，嵌入式固件，命令行与开发工具本地状态库，数据分析流水线，自动化测试，以及单机部署的中小型 Web 服务（一块普通 NVMe 固态盘在 WAL 模式下每秒能轻松扛住上万次短写事务，支撑日常单机业务绰绰有余）。
- **明确禁区**：如果你有几十台应用服务器隔着 NFS 或 SMB 网络共享文件系统同时往同一个 `.db` 文件里猛写，那就选错了工具。网络文件系统的文件锁经常存在延迟或漏锁问题，一旦锁失灵就会写坏库文件，而且 WAL 依赖的 `-shm` 是单机共享内存，天生跨不了物理机器[^11][^13]。多机共享与高并发多写者场景，本来就是 PostgreSQL 和 MySQL 该干的活。

SQLite 作者 Richard Hipp 对这一定位写过一句很实在的话[^13]：

> SQLite does not compete with client/server databases. SQLite competes with `fopen()`.
>
> SQLite 并不与客户端/服务端数据库竞争，它竞争的是直接用 `fopen()` 读写一个普通本地文件。

回到我们在《认识数据库》里聊过的那个扁平文件痛点：只要你想在本地存点结构化数据，自己搓 JSON，CSV 或二进制格式，迟早要面对全表扫描慢，断电写坏半截文件和多线程读写打架这几座大山。SQLite 把整套工程难题封进了一个几百 KB 的 C 库里：SQL 在前端编译成字节码，由 VDBE 虚拟机驱动游标在 4096 字节的分页 B 树上寻址，底下由 Pager 用回滚日志或 WAL 兜住断电风险，对外却依然只表现成磁盘上的一个普通文件。零服务器，零配置，零网络依赖，这就是它能装进几乎每一台设备里的真正原因。

[^1]: SQLite Consortium. *Most Widely Deployed and Used Database Engine*. SQLite Official Documentation. https://www.sqlite.org/mostdeployed.html
[^2]: SQLite Consortium. *Architecture of SQLite*. SQLite Official Documentation. https://www.sqlite.org/arch.html
[^3]: D. Richard Hipp. *The Lemon Parser Generator*. SQLite Official Documentation. https://www.sqlite.org/lemon.html
[^4]: SQLite Consortium. *The SQLite Bytecode Engine (VDBE Opcodes)*. SQLite Official Documentation. https://www.sqlite.org/opcode.html
[^5]: SQLite Consortium. *EXPLAIN QUERY PLAN*. SQLite Official Documentation. https://www.sqlite.org/eqp.html
[^6]: SQLite Consortium. *Database File Format*. SQLite Official Documentation. https://www.sqlite.org/fileformat2.html
[^7]: SQLite Consortium. *Change in Default Page Size in SQLite Version 3.12.0*. SQLite Official Documentation. https://www.sqlite.org/pgszchng2016.html
[^8]: SQLite Consortium. *Clustered Indexes and the WITHOUT ROWID Optimization*. SQLite Official Documentation. https://www.sqlite.org/withoutrowid.html
[^9]: SQLite Consortium. *Atomic Commit In SQLite*. SQLite Official Documentation. https://www.sqlite.org/atomiccommit.html
[^10]: SQLite Consortium. *File Locking And Concurrency In SQLite Version 3*. SQLite Official Documentation. https://www.sqlite.org/lockingv3.html
[^11]: SQLite Consortium. *Write-Ahead Logging (WAL)*. SQLite Official Documentation. https://www.sqlite.org/wal.html
[^12]: SQLite Consortium. *WAL-mode File Format*. SQLite Official Documentation. https://www.sqlite.org/walformat.html
[^13]: SQLite Consortium. *Appropriate Uses For SQLite*. SQLite Official Documentation. https://www.sqlite.org/whentouse.html
