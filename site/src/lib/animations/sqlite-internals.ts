/**
 * SQLite 底层原理交互动画的预计算快照模型。
 *
 * 覆盖三个核心模式：
 * 1. vdbe：SQL 词法切分，Lemon LALR(1) 语法树，字节码生成与 VDBE 寄存器虚拟机单步执行
 * 2. btree-lookup：二级索引 B 树与主表 B+ 树协同回表，覆盖索引免回表与 Pager 页缓存命中
 * 3. wal：Rollback Journal 锁升级与断电回滚，WAL 快照隔离并发读写，Checkpoint 与单写者边界
 */

export type SqliteAnimMode = 'vdbe' | 'btree-lookup' | 'wal';
export type StepTone = 'accent' | 'success' | 'warning' | 'danger';

/* ==================== 模式 1：VDBE 编译与执行 ==================== */

export interface SqlToken {
  text: string;
  kind: 'keyword' | 'ident' | 'literal' | 'op' | 'punct';
  label: string;
}

export interface AstNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  tone?: 'accent' | 'neutral';
}

export interface AstEdge {
  from: string;
  to: string;
}

export interface VdbeInstr {
  addr: number;
  opcode: string;
  p1: string;
  p2: string;
  p3: string;
  p4: string;
  hint: string;
}

export interface VdbeRegister {
  name: string;
  value: string;
  changed?: boolean;
}

export interface VdbeCursorRow {
  key: string;
  cols: string[];
  active?: boolean;
  matched?: boolean;
}

export interface VdbeCursorPanel {
  id: string;
  title: string;
  rootPage: string;
  rows: VdbeCursorRow[];
  pointerLabel?: string;
}

export interface VdbeStep {
  phase: string;
  headline: string;
  description: string;
  tone: StepTone;
  /** 流水线当前激活阶段：0=原始SQL 1=Tokenizer 2=Parser 3=CodeGen 4=VDBE执行 */
  stageIndex: number;
  view: 'sql' | 'tokens' | 'ast' | 'vm';
  sql: string;
  tokens: SqlToken[];
  astNodes?: AstNode[];
  astEdges?: AstEdge[];
  instructions: VdbeInstr[];
  activeAddr: number | null;
  jumpFromAddr?: number | null;
  registers: VdbeRegister[];
  cursors: VdbeCursorPanel[];
  outputRows: string[];
  stepStatus?: string;
}

export interface VdbeScenario {
  id: string;
  label: string;
  summary: string;
  steps: VdbeStep[];
}

/* ==================== 模式 2：两棵 B 树与 Pager 页缓存 ==================== */

export interface TreeNodeVisual {
  id: string;
  tree: 'index' | 'table';
  pageNo: string;
  keys: string;
  sub?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  state: 'idle' | 'visited' | 'active' | 'found' | 'dim';
}

export interface TreeEdgeVisual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  dim?: boolean;
}

export interface CacheSlotVisual {
  pageNo: string;
  role: string;
  tier: 'ram' | 'disk';
  state: 'idle' | 'hit' | 'warm-hit' | 'miss-load' | 'loaded' | 'dim';
}

export interface BtreeLookupStep {
  phase: string;
  headline: string;
  description: string;
  tone: StepTone;
  sql: string;
  nodes: TreeNodeVisual[];
  edges: TreeEdgeVisual[];
  bridge?: {
    active: boolean;
    label: string;
    detail: string;
  };
  tableSkipped?: boolean;
  cacheSlots: CacheSlotVisual[];
  cacheHits: number;
  diskReads: number;
  resultBanner?: string;
}

export interface BtreeLookupScenario {
  id: string;
  label: string;
  summary: string;
  steps: BtreeLookupStep[];
}

/* ==================== 模式 3：Pager，Rollback Journal 与 WAL ==================== */

export type LockStateName = 'UNLOCKED' | 'SHARED' | 'RESERVED' | 'PENDING' | 'EXCLUSIVE';

export interface PageBlock {
  id: string;
  label: string;
  sub?: string;
  state: 'idle' | 'original' | 'dirty' | 'synced' | 'active' | 'corrupt' | 'restored';
}

export interface WalFrameVisual {
  frameNo: number;
  pageNo: string;
  value: string;
  isCommit: boolean;
  state: 'idle' | 'visible' | 'new' | 'ignored' | 'checkpointed';
}

export interface ActorCard {
  name: string;
  role: 'writer' | 'reader' | 'checkpoint';
  status: string;
  tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
}

export interface WalStep {
  phase: string;
  headline: string;
  description: string;
  tone: StepTone;
  variant: 'rollback' | 'wal-mvcc' | 'checkpoint';
  lockState?: LockStateName;
  mainPages: PageBlock[];
  journalPages?: PageBlock[];
  journalTitle?: string;
  journalMeta?: string;
  journalDeleted?: boolean;
  fsyncStatus?: {
    label: string;
    detail: string;
    tone: 'neutral' | 'warning' | 'success' | 'danger';
  };
  walFrames?: WalFrameVisual[];
  shmMarks?: { reader: string; mxFrame: number; highlight?: boolean }[];
  walMeter?: { current: number; threshold: number; label: string };
  actors: ActorCard[];
  powerLost?: boolean;
}

export interface WalScenario {
  id: string;
  label: string;
  summary: string;
  steps: WalStep[];
}

/* =========================================================================
 *  数据构建：模式 1（VDBE）
 * ========================================================================= */

const SCAN_SQL = 'SELECT name FROM users;';

const SCAN_TOKENS: SqlToken[] = [
  { text: 'SELECT', kind: 'keyword', label: '关键字' },
  { text: 'name', kind: 'ident', label: '列名' },
  { text: 'FROM', kind: 'keyword', label: '关键字' },
  { text: 'users', kind: 'ident', label: '表名' },
  { text: ';', kind: 'punct', label: '语句结束' },
];

const SCAN_AST_NODES: AstNode[] = [
  { id: 'root', label: 'SELECT', sub: '查询语句', x: 260, y: 36, tone: 'accent' },
  { id: 'cols', label: '结果列', sub: 'ResultSet', x: 130, y: 126, tone: 'neutral' },
  { id: 'from', label: 'FROM', sub: '数据源', x: 390, y: 126, tone: 'neutral' },
  { id: 'col-name', label: 'name', sub: '列标识符', x: 130, y: 214, tone: 'accent' },
  { id: 'tbl-users', label: 'users', sub: '目标表', x: 390, y: 214, tone: 'accent' },
];

const SCAN_AST_EDGES: AstEdge[] = [
  { from: 'root', to: 'cols' },
  { from: 'root', to: 'from' },
  { from: 'cols', to: 'col-name' },
  { from: 'from', to: 'tbl-users' },
];

const SCAN_INSTRS: VdbeInstr[] = [
  { addr: 0, opcode: 'Init', p1: '0', p2: '7', p3: '0', p4: '', hint: '跳到 7 号初始化事务' },
  { addr: 1, opcode: 'OpenRead', p1: '0', p2: '2', p3: '0', p4: '3', hint: '在 Page 2 打开只读游标 c0' },
  { addr: 2, opcode: 'Rewind', p1: '0', p2: '6', p3: '0', p4: '', hint: '游标 c0 移到首行，空表则跳 6' },
  { addr: 3, opcode: 'Column', p1: '0', p2: '1', p3: '1', p4: '', hint: '读 c0 第 1 列 name 进 r[1]' },
  { addr: 4, opcode: 'ResultRow', p1: '1', p2: '1', p3: '0', p4: '', hint: '暂停并返回 r[1] 给宿主程序' },
  { addr: 5, opcode: 'Next', p1: '0', p2: '3', p3: '0', p4: '', hint: 'c0 移到下一行，有数据则跳回 3' },
  { addr: 6, opcode: 'Halt', p1: '0', p2: '0', p3: '0', p4: '', hint: '关闭游标并结束执行' },
  { addr: 7, opcode: 'Transaction', p1: '0', p2: '0', p3: '2', p4: '0', hint: '校验 schema 并开启读事务' },
  { addr: 8, opcode: 'Goto', p1: '0', p2: '1', p3: '0', p4: '', hint: '跳回 1 号开始主体扫描' },
];

function scanCursorRows(activeIdx: number | null, doneCount: number): VdbeCursorPanel[] {
  const base = [
    { key: '1', cols: ['ada', 'ada@acme.com'] },
    { key: '2', cols: ['beth', 'beth@acme.com'] },
    { key: '4019', cols: ['vera', 'vera@mail.io'] },
  ];
  return [
    {
      id: 'c0',
      title: '表游标 c0（users）',
      rootPage: 'Page 2 · Table B+Tree',
      pointerLabel: activeIdx === null ? '未定位' : `当前 rowid = ${base[activeIdx].key}`,
      rows: base.map((r, i) => ({
        ...r,
        active: activeIdx === i,
        matched: i < doneCount,
      })),
    },
  ];
}

const INDEX_SQL = "SELECT email FROM users WHERE name = 'vera';";

const INDEX_TOKENS: SqlToken[] = [
  { text: 'SELECT', kind: 'keyword', label: '关键字' },
  { text: 'email', kind: 'ident', label: '列名' },
  { text: 'FROM', kind: 'keyword', label: '关键字' },
  { text: 'users', kind: 'ident', label: '表名' },
  { text: 'WHERE', kind: 'keyword', label: '关键字' },
  { text: 'name', kind: 'ident', label: '列名' },
  { text: '=', kind: 'op', label: '运算符' },
  { text: "'vera'", kind: 'literal', label: '字符串常量' },
  { text: ';', kind: 'punct', label: '语句结束' },
];

const INDEX_INSTRS: VdbeInstr[] = [
  { addr: 0, opcode: 'Init', p1: '0', p2: '11', p3: '0', p4: '', hint: '跳到 11 号开启读事务' },
  { addr: 1, opcode: 'OpenRead', p1: '0', p2: '2', p3: '0', p4: '3', hint: '打开主表游标 c0（Page 2）' },
  { addr: 2, opcode: 'OpenRead', p1: '1', p2: '3', p3: '0', p4: 'k(2,,)', hint: '打开索引游标 c1（Page 3）' },
  { addr: 3, opcode: 'String8', p1: '0', p2: '1', p3: '0', p4: 'vera', hint: '把查找目标 vera 装入 r[1]' },
  { addr: 4, opcode: 'SeekGE', p1: '1', p2: '10', p3: '1', p4: '1', hint: '在索引 c1 二分定位 >= r[1]' },
  { addr: 5, opcode: 'IdxGT', p1: '1', p2: '10', p3: '1', p4: '1', hint: '若索引键 > vera 则跳 10 结束' },
  { addr: 6, opcode: 'DeferredSeek', p1: '1', p2: '0', p3: '0', p4: '', hint: '登记懒回表：按 c1 的 rowid 寻址 c0' },
  { addr: 7, opcode: 'Column', p1: '0', p2: '2', p3: '2', p4: '', hint: '触发回表并读出 email 进 r[2]' },
  { addr: 8, opcode: 'ResultRow', p1: '2', p2: '1', p3: '0', p4: '', hint: '暂停并返回 r[2] 给宿主程序' },
  { addr: 9, opcode: 'Next', p1: '1', p2: '5', p3: '0', p4: '', hint: '索引游标 c1 推进一项，跳回 5' },
  { addr: 10, opcode: 'Halt', p1: '0', p2: '0', p3: '0', p4: '', hint: '结束程序并返回 SQLITE_DONE' },
];

function indexCursors(c1Idx: number | null, c0Idx: number | null, deferred: boolean): VdbeCursorPanel[] {
  const idxRows = [
    { key: "'milo'", cols: ['rowid → 5120'] },
    { key: "'sara'", cols: ['rowid → 7300'] },
    { key: "'vera'", cols: ['rowid → 4019'] },
  ];
  const tblRows = [
    { key: '1408', cols: ['tara', 'tara@mail.io'] },
    { key: '4019', cols: ['vera', 'vera@mail.io'] },
    { key: '5120', cols: ['milo', 'milo@mail.io'] },
  ];
  return [
    {
      id: 'c1',
      title: '索引游标 c1（idx_users_name）',
      rootPage: 'Page 3 · Index B-Tree',
      pointerLabel: c1Idx === null ? '未定位' : `指向 ${idxRows[c1Idx].key}`,
      rows: idxRows.map((r, i) => ({ ...r, active: c1Idx === i, matched: c1Idx === 2 && i === 2 })),
    },
    {
      id: 'c0',
      title: '主表游标 c0（users）',
      rootPage: 'Page 2 · Table B+Tree',
      pointerLabel:
        c0Idx !== null
          ? `已回表 rowid = ${tblRows[c0Idx].key}`
          : deferred
            ? '待执行懒回表（rowid = 4019）'
            : '尚未寻址',
      rows: tblRows.map((r, i) => ({ ...r, active: c0Idx === i, matched: c0Idx === 1 && i === 1 })),
    },
  ];
}

export function buildVdbeScenarios(): VdbeScenario[] {
  const scanSteps: VdbeStep[] = [
    {
      phase: '输入 SQL',
      headline: '引擎收到一段纯文本字符串',
      description:
        '宿主程序调用 sqlite3_prepare_v2() 时，SQLite 看到的只是一串普通字节。在碰触任何磁盘页之前，SQL 编译器必须先把声明式语句翻译成可逐步执行的程序。',
      tone: 'accent',
      stageIndex: 0,
      view: 'sql',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: null,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(null, 0),
      outputRows: [],
    },
    {
      phase: '词法分析',
      headline: '手写 Tokenizer 把文本切成 5 个词法单元',
      description:
        'SQLite 没有使用 Flex，而是用 C 手写 tokenize.c，体积小且天然线程安全。它一边切出 SELECT，name，FROM，users 与分号，一边主动把每个词法单元推给解析器。',
      tone: 'accent',
      stageIndex: 1,
      view: 'tokens',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: null,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(null, 0),
      outputRows: [],
    },
    {
      phase: '语法解析',
      headline: 'Lemon LALR(1) 解析器组装抽象语法树并校验文法',
      description:
        'SQLite 自研的 Lemon 解析器是可重入的，由 Tokenizer 反向驱动。它把词法单元组织成语法树，确认 SELECT 与 FROM 的结构合法，同时绑定表名与列名语义。',
      tone: 'accent',
      stageIndex: 2,
      view: 'ast',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      astNodes: SCAN_AST_NODES,
      astEdges: SCAN_AST_EDGES,
      instructions: SCAN_INSTRS,
      activeAddr: null,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(null, 0),
      outputRows: [],
    },
    {
      phase: '字节码生成',
      headline: 'Code Generator 输出寄存器虚拟机程序（EXPLAIN 可直接查看）',
      description:
        '语法树校验通过后，代码生成器把它编译为 9 条线性 VDBE 字节码。至此，语句完成了从声明式 SQL 到过程式指令的转换，VDBE 以上思考 SQL，VDBE 以下思考 B 树。',
      tone: 'success',
      stageIndex: 3,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: null,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(null, 0),
      outputRows: [],
      stepStatus: '编译完成，等待 sqlite3_step() 启动',
    },
    {
      phase: 'VDBE 初始化',
      headline: 'Init 跳转到 7 号指令，Transaction 开启读事务后跳回 1 号',
      description:
        '首次执行 sqlite3_step() 时，程序从地址 0 的 Init 起跑，跳到尾部 7 号 Transaction 校验 schema 版本并获取共享读锁，再由 8 号 Goto 跳回主循环起点。',
      tone: 'accent',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 7,
      jumpFromAddr: 0,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(null, 0),
      outputRows: [],
      stepStatus: '读事务已就绪，准备打开表游标',
    },
    {
      phase: '打开与复位游标',
      headline: 'OpenRead 打开 Page 2，Rewind 把游标 c0 拨到第一行',
      description:
        'OpenRead 在 users 主表 B+ 树的根页（Page 2）上挂起游标 c0。紧接着 Rewind 将 c0 定位到最小 rowid（1）所在的记录，如果整张表为空就会直接跳到 6 号 Halt。',
      tone: 'accent',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 2,
      registers: [{ name: 'r[1]', value: 'NULL' }],
      cursors: scanCursorRows(0, 0),
      outputRows: [],
      stepStatus: '游标 c0 已停在第一行（rowid = 1）',
    },
    {
      phase: '读列并产出第 1 行',
      headline: 'Column 拆出 name 写入 r[1]，ResultRow 暂停并交出 ("ada",)',
      description:
        'Column 只解码当前记录的第 1 列并放进虚拟寄存器 r[1]。随后 ResultRow 主动暂停虚拟机，让 sqlite3_step() 返回 SQLITE_ROW，宿主程序读完后再调用下一次 step。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 4,
      registers: [{ name: 'r[1]', value: '"ada"', changed: true }],
      cursors: scanCursorRows(0, 1),
      outputRows: ['("ada",)'],
      stepStatus: 'sqlite3_step() → SQLITE_ROW（已吐出第 1 行）',
    },
    {
      phase: '循环推进第 2 行',
      headline: 'Next 推进 c0 到 rowid = 2 并跳回 3 号，再次吐出 ("beth",)',
      description:
        'Next 把游标推进到叶页的下一条记录，因为尚未到达表尾，PC 跳回地址 3 重复 Column 与 ResultRow。整个表扫描本质上就是一个紧凑的字节码循环。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 5,
      jumpFromAddr: 3,
      registers: [{ name: 'r[1]', value: '"beth"', changed: true }],
      cursors: scanCursorRows(1, 2),
      outputRows: ['("ada",)', '("beth",)'],
      stepStatus: 'sqlite3_step() → SQLITE_ROW（已吐出第 2 行）',
    },
    {
      phase: '循环推进末行',
      headline: 'Next 推进到末行 rowid = 4019，加载并吐出 ("vera",)',
      description:
        '同一段循环继续复用寄存器 r[1] 与游标 c0，不必重新分配结果集缓冲，就能以流式方式逐行把数据交回宿主程序，内存占用极低。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 4,
      registers: [{ name: 'r[1]', value: '"vera"', changed: true }],
      cursors: scanCursorRows(2, 3),
      outputRows: ['("ada",)', '("beth",)', '("vera",)'],
      stepStatus: 'sqlite3_step() → SQLITE_ROW（已吐出第 3 行）',
    },
    {
      phase: '终止执行',
      headline: 'Next 越过最后一行，顺延落入 Halt 返回 SQLITE_DONE',
      description:
        '再次执行 Next 时 B+ 树叶节点已无后继记录，跳转不再发生，程序顺延进入 6 号 Halt，自动释放游标和读事务，查询完整收尾。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: SCAN_SQL,
      tokens: SCAN_TOKENS,
      instructions: SCAN_INSTRS,
      activeAddr: 6,
      registers: [{ name: 'r[1]', value: '"vera"' }],
      cursors: scanCursorRows(null, 3),
      outputRows: ['("ada",)', '("beth",)', '("vera",)'],
      stepStatus: 'sqlite3_step() → SQLITE_DONE（扫描完成）',
    },
  ];

  const indexSteps: VdbeStep[] = [
    {
      phase: '输入与编译',
      headline: '带 WHERE 条件的查询同时打开主表与索引两只游标',
      description:
        '查询规划器发现 idx_users_name 能直接匹配 name = "vera"，于是生成完全不同的字节码：分别在 Page 2 打开主表游标 c0，在 Page 3 打开索引游标 c1。',
      tone: 'accent',
      stageIndex: 3,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 2,
      registers: [
        { name: 'r[1]', value: 'NULL' },
        { name: 'r[2]', value: 'NULL' },
      ],
      cursors: indexCursors(null, null, false),
      outputRows: [],
      stepStatus: '已同时打开 c0（主表）与 c1（索引）',
    },
    {
      phase: '装载查询键',
      headline: 'String8 把目标字面量 "vera" 装入寄存器 r[1]',
      description:
        'VDBE 是基于寄存器的虚拟机，常量比较值不需要压栈出栈，而是直接放进指定编号的寄存器 r[1]，供后续索引定位指令复用。',
      tone: 'accent',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 3,
      registers: [
        { name: 'r[1]', value: '"vera"', changed: true },
        { name: 'r[2]', value: 'NULL' },
      ],
      cursors: indexCursors(null, null, false),
      outputRows: [],
      stepStatus: '目标查找键已就位：r[1] = "vera"',
    },
    {
      phase: '索引二分定位',
      headline: 'SeekGE 在索引 B 树 c1 中直达第一个 >= "vera" 的项',
      description:
        '不再使用 Rewind 从头扫表，SeekGE 直接沿索引 B 树做 O(log N) 寻址，跳过前面所有键值，落点正好是 ("vera", rowid = 4019)。',
      tone: 'accent',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 4,
      registers: [
        { name: 'r[1]', value: '"vera"' },
        { name: 'r[2]', value: 'NULL' },
      ],
      cursors: indexCursors(2, null, false),
      outputRows: [],
      stepStatus: '索引游标 c1 命中 ("vera", 4019)',
    },
    {
      phase: '边界检查',
      headline: 'IdxGT 核对当前索引键未超过 "vera"，允许继续向下',
      description:
        'SeekGE 找的是“大于等于”的起点，因此必须紧跟一条 IdxGT 检查当前键是否已经严格大于 r[1]。相等则放行，大于就直接跳到 10 号 Halt。',
      tone: 'accent',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 5,
      registers: [
        { name: 'r[1]', value: '"vera"' },
        { name: 'r[2]', value: 'NULL' },
      ],
      cursors: indexCursors(2, null, false),
      outputRows: [],
      stepStatus: '核验通过：索引键 == "vera"',
    },
    {
      phase: '登记懒回表',
      headline: 'DeferredSeek 记下 rowid = 4019，但推迟真正的主表 I/O',
      description:
        'DeferredSeek 是 SQLite 的精巧优化：它只把回表任务挂在 c0 上，并不立刻读主表页。如果后面还有额外过滤条件直接把行淘汰，这次主表 I/O 就彻底省掉了。',
      tone: 'warning',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 6,
      registers: [
        { name: 'r[1]', value: '"vera"' },
        { name: 'r[2]', value: 'NULL' },
      ],
      cursors: indexCursors(2, null, true),
      outputRows: [],
      stepStatus: 'c0 已登记待定位 rowid = 4019',
    },
    {
      phase: '回表取列',
      headline: 'Column 真正触发主表回表，把 email 读入寄存器 r[2]',
      description:
        '当 7 号指令需要从主表游标 c0 读取第 2 列 email 时，刚才挂起的 DeferredSeek 立刻按 rowid = 4019 定位主表 B+ 树叶节点，并把 "vera@mail.io" 写入 r[2]。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 7,
      registers: [
        { name: 'r[1]', value: '"vera"' },
        { name: 'r[2]', value: '"vera@mail.io"', changed: true },
      ],
      cursors: indexCursors(2, 1, false),
      outputRows: [],
      stepStatus: '主表回表完成：r[2] = "vera@mail.io"',
    },
    {
      phase: '产出结果并结束',
      headline: 'ResultRow 吐出结果，Next 越界后在 Halt 收尾',
      description:
        '8 号 ResultRow 把 r[2] 返回宿主程序。随后 Next 推进索引游标 c1 发现已无更多 "vera" 记录，直接进入 10 号 Halt，全程只访问了极少数页面。',
      tone: 'success',
      stageIndex: 4,
      view: 'vm',
      sql: INDEX_SQL,
      tokens: INDEX_TOKENS,
      instructions: INDEX_INSTRS,
      activeAddr: 8,
      registers: [
        { name: 'r[1]', value: '"vera"' },
        { name: 'r[2]', value: '"vera@mail.io"' },
      ],
      cursors: indexCursors(2, 1, false),
      outputRows: ['("vera@mail.io",)'],
      stepStatus: 'sqlite3_step() → SQLITE_ROW，随后 SQLITE_DONE',
    },
  ];

  return [
    {
      id: 'scan',
      label: '全表扫描',
      summary: 'SELECT name FROM users',
      steps: scanSteps,
    },
    {
      id: 'index',
      label: '二级索引回表',
      summary: "WHERE name = 'vera' 查 email",
      steps: indexSteps,
    },
  ];
}

/* =========================================================================
 *  数据构建：模式 2（两棵 B 树与 Pager 页缓存）
 * ========================================================================= */

type NodeStates = Record<string, TreeNodeVisual['state']>;
type CacheStates = Record<string, CacheSlotVisual['state']>;

function makeTwoTreeFrame(
  nodeStates: NodeStates,
  activeEdges: string[],
  cacheStates: CacheStates,
  opts: {
    phase: string;
    headline: string;
    description: string;
    tone: StepTone;
    sql: string;
    cacheHits: number;
    diskReads: number;
    bridge?: { active: boolean; label: string; detail: string };
    tableSkipped?: boolean;
    resultBanner?: string;
  },
): BtreeLookupStep {
  const s = (id: string): TreeNodeVisual['state'] => nodeStates[id] ?? 'idle';
  const nodes: TreeNodeVisual[] = [
    // 左树：索引 B 树（x 范围 20..360）
    { id: 'idx-root', tree: 'index', pageNo: 'P3', keys: 'milo', sub: '索引根页 · 0x02', x: 190, y: 66, w: 128, h: 46, state: s('idx-root') },
    { id: 'idx-l', tree: 'index', pageNo: 'P6', keys: 'finn', sub: '内部页 · 0x02', x: 102, y: 162, w: 118, h: 46, state: s('idx-l') },
    { id: 'idx-r', tree: 'index', pageNo: 'P7', keys: 'sara', sub: '内部页 · 0x02', x: 278, y: 162, w: 118, h: 46, state: s('idx-r') },
    { id: 'idx-ll', tree: 'index', pageNo: 'P13', keys: 'tara → 1408', sub: '叶页 · 0x0a', x: 102, y: 262, w: 138, h: 48, state: s('idx-ll') },
    { id: 'idx-rr', tree: 'index', pageNo: 'P14', keys: 'vera → 4019', sub: '叶页 · 0x0a', x: 278, y: 262, w: 138, h: 48, state: s('idx-rr') },
    // 右树：主表 B+ 树（x 范围 480..820）
    { id: 'tbl-root', tree: 'table', pageNo: 'P2', keys: '5120', sub: '主表根页 · 0x05', x: 650, y: 66, w: 128, h: 46, state: s('tbl-root') },
    { id: 'tbl-l', tree: 'table', pageNo: 'P5', keys: '2900', sub: '内部页 · 0x05', x: 562, y: 162, w: 118, h: 46, state: s('tbl-l') },
    { id: 'tbl-r', tree: 'table', pageNo: 'P8', keys: '7300', sub: '内部页 · 0x05', x: 738, y: 162, w: 118, h: 46, state: s('tbl-r') },
    { id: 'tbl-ll', tree: 'table', pageNo: 'P18', keys: '1408 | 行数据', sub: '叶页 · 0x0d', x: 562, y: 262, w: 146, h: 48, state: s('tbl-ll') },
    { id: 'tbl-rr', tree: 'table', pageNo: 'P19', keys: '4019 | vera@mail.io', sub: '叶页 · 0x0d', x: 738, y: 262, w: 158, h: 48, state: s('tbl-rr') },
  ];

  const rawEdges: { id: string; x1: number; y1: number; x2: number; y2: number; tree: 'index' | 'table' }[] = [
    { id: 'idx-root-l', x1: 160, y1: 89, x2: 102, y2: 139, tree: 'index' },
    { id: 'idx-root-r', x1: 220, y1: 89, x2: 278, y2: 139, tree: 'index' },
    { id: 'idx-r-ll', x1: 248, y1: 185, x2: 102, y2: 238, tree: 'index' },
    { id: 'idx-r-rr', x1: 278, y1: 185, x2: 278, y2: 238, tree: 'index' },
    { id: 'tbl-root-l', x1: 620, y1: 89, x2: 562, y2: 139, tree: 'table' },
    { id: 'tbl-root-r', x1: 680, y1: 89, x2: 738, y2: 139, tree: 'table' },
    { id: 'tbl-l-ll', x1: 562, y1: 185, x2: 562, y2: 238, tree: 'table' },
    { id: 'tbl-l-rr', x1: 592, y1: 185, x2: 738, y2: 238, tree: 'table' },
  ];

  const activeSet = new Set(activeEdges);
  const edges: TreeEdgeVisual[] = rawEdges.map((e) => ({
    x1: e.x1,
    y1: e.y1,
    x2: e.x2,
    y2: e.y2,
    active: activeSet.has(e.id),
    dim: opts.tableSkipped && e.tree === 'table',
  }));

  const cacheSlots: CacheSlotVisual[] = [
    { pageNo: 'P3', role: '索引根', tier: 'ram', state: cacheStates.P3 ?? 'idle' },
    { pageNo: 'P7', role: '索引中层', tier: 'ram', state: cacheStates.P7 ?? 'idle' },
    { pageNo: 'P14', role: '索引叶', tier: 'disk', state: cacheStates.P14 ?? 'idle' },
    { pageNo: 'P2', role: '主表根', tier: 'ram', state: cacheStates.P2 ?? (opts.tableSkipped ? 'dim' : 'idle') },
    { pageNo: 'P5', role: '主表中层', tier: 'ram', state: cacheStates.P5 ?? (opts.tableSkipped ? 'dim' : 'idle') },
    { pageNo: 'P19', role: '主表叶', tier: 'disk', state: cacheStates.P19 ?? (opts.tableSkipped ? 'dim' : 'idle') },
  ];

  return {
    ...opts,
    nodes,
    edges,
    cacheSlots,
  };
}

export function buildBtreeLookupScenarios(): BtreeLookupScenario[] {
  const lookupSql = "SELECT email FROM users WHERE name = 'vera';";
  const coveringSql = "SELECT name FROM users WHERE name = 'vera';";

  const lookupSteps: BtreeLookupStep[] = [
    makeTwoTreeFrame(
      { 'idx-root': 'active' },
      [],
      { P3: 'hit' },
      {
        phase: '第 1 棵树：索引根页',
        headline: '向 Pager 请求索引根页 P3，命中页缓存（0 次磁盘读）',
        description:
          'B 树层从不直接读文件，它向 Pager 要 Page 3。高层路由页访问频繁，早已常驻内存页缓存（PCache）。比较 "vera" > "milo"，沿右子树向下。',
        tone: 'accent',
        sql: lookupSql,
        cacheHits: 1,
        diskReads: 0,
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'active' },
      ['idx-root-r'],
      { P3: 'warm-hit', P7: 'hit' },
      {
        phase: '第 1 棵树：索引中层',
        headline: 'Pager 命中中层页 P7，比较 "vera" > "sara" 继续下探',
        description:
          '一个 4096 字节的内部页可塞进数百个键与子页指针，因此哪怕十亿行数据，树高通常也只有 4 层左右，上层页面几乎总能留在内存中。',
        tone: 'accent',
        sql: lookupSql,
        cacheHits: 2,
        diskReads: 0,
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'visited', 'idx-rr': 'found' },
      ['idx-root-r', 'idx-r-rr'],
      { P3: 'warm-hit', P7: 'warm-hit', P14: 'miss-load' },
      {
        phase: '第 1 棵树：磁盘读叶页',
        headline: 'P14 未在缓存中，Pager 发起 read() 整页读入 4096 B',
        description:
          'SQLite 从不单独从磁盘读一行，而是按整页（4 KB）作为原子 I/O 单位读入。在 P14 的索引项中命中 "vera"，拿到尾部的内部行标识 rowid = 4019。',
        tone: 'warning',
        sql: lookupSql,
        cacheHits: 2,
        diskReads: 1,
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'visited', 'idx-rr': 'found', 'tbl-root': 'active' },
      ['idx-root-r', 'idx-r-rr'],
      { P3: 'warm-hit', P7: 'warm-hit', P14: 'loaded', P2: 'hit' },
      {
        phase: '跨树回表',
        headline: '带着 rowid = 4019 切入主表 B+ 树根页 P2',
        description:
          '因为索引 idx_users_name 里只存了 (name, rowid)，没有 email，所以引擎必须发起第二次树遍历：按 64 位整数主键 rowid = 4019 查找主表 B+ 树。',
        tone: 'accent',
        sql: lookupSql,
        cacheHits: 3,
        diskReads: 1,
        bridge: { active: true, label: 'rowid = 4019', detail: '回表定位主表' },
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'visited', 'idx-rr': 'found', 'tbl-root': 'visited', 'tbl-l': 'active' },
      ['idx-root-r', 'idx-r-rr', 'tbl-root-l'],
      { P3: 'warm-hit', P7: 'warm-hit', P14: 'loaded', P2: 'warm-hit', P5: 'hit' },
      {
        phase: '第 2 棵树：主表中层',
        headline: '4019 < 5120 走左支命中 P5，4019 > 2900 转向右叶页',
        description:
          '主表是严格的 B+ 树：内部页（0x05）只存整数 rowid 与子页号，不存任何行载荷，所以扇出极高，上层同样稳稳命中内存缓存。',
        tone: 'accent',
        sql: lookupSql,
        cacheHits: 4,
        diskReads: 1,
        bridge: { active: true, label: 'rowid = 4019', detail: '回表定位主表' },
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'visited', 'idx-rr': 'found', 'tbl-root': 'visited', 'tbl-l': 'visited', 'tbl-rr': 'found' },
      ['idx-root-r', 'idx-r-rr', 'tbl-root-l', 'tbl-l-rr'],
      { P3: 'warm-hit', P7: 'warm-hit', P14: 'loaded', P2: 'warm-hit', P5: 'warm-hit', P19: 'miss-load' },
      {
        phase: '第 2 棵树：读出完整行',
        headline: 'Pager 读入主表叶页 P19，取出完整记录 vera@mail.io',
        description:
          '所有真实列数据都紧挨着 rowid 存放在主表叶页（0x0d）里。两次树遍历共命中 4 次页缓存，触发 2 次物理磁盘读，完整拿到目标 email。',
        tone: 'success',
        sql: lookupSql,
        cacheHits: 4,
        diskReads: 2,
        bridge: { active: true, label: 'rowid = 4019', detail: '回表完成' },
        resultBanner: '返回结果：4019 | vera | vera@mail.io',
      },
    ),
  ];

  const coveringSteps: BtreeLookupStep[] = [
    makeTwoTreeFrame(
      { 'idx-root': 'active', 'tbl-root': 'dim', 'tbl-l': 'dim', 'tbl-r': 'dim', 'tbl-ll': 'dim', 'tbl-rr': 'dim' },
      [],
      { P3: 'hit' },
      {
        phase: '覆盖索引计划',
        headline: '查询所需列全部在索引里，直接从索引根页 P3 下探',
        description:
          '这次只查 name（或 id 与 name），而 idx_users_name 的索引项里本来就存着 (name, rowid)。查询规划器在 EXPLAIN QUERY PLAN 中会标记为 USING COVERING INDEX。',
        tone: 'accent',
        sql: coveringSql,
        cacheHits: 1,
        diskReads: 0,
        tableSkipped: true,
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'active', 'tbl-root': 'dim', 'tbl-l': 'dim', 'tbl-r': 'dim', 'tbl-ll': 'dim', 'tbl-rr': 'dim' },
      ['idx-root-r'],
      { P3: 'warm-hit', P7: 'hit' },
      {
        phase: '沿索引下探',
        headline: 'P7 命中页缓存，"vera" > "sara" 转向叶页 P14',
        description:
          '与普通索引查询前半段完全相同，只在索引 B 树内做极浅的树高查找。',
        tone: 'accent',
        sql: coveringSql,
        cacheHits: 2,
        diskReads: 0,
        tableSkipped: true,
      },
    ),
    makeTwoTreeFrame(
      { 'idx-root': 'visited', 'idx-r': 'visited', 'idx-rr': 'found', 'tbl-root': 'dim', 'tbl-l': 'dim', 'tbl-r': 'dim', 'tbl-ll': 'dim', 'tbl-rr': 'dim' },
      ['idx-root-r', 'idx-r-rr'],
      { P3: 'warm-hit', P7: 'warm-hit', P14: 'miss-load' },
      {
        phase: '直接返回，免回表',
        headline: '在 P14 直接读出 "vera"，完全跳过主表 B+ 树',
        description:
          '无需读取主表 P2，P5，P19，节省了整整一次树遍历和物理随机读。这就是覆盖索引（Covering Index）在高频只读查询里性能翻倍的底层原因。',
        tone: 'success',
        sql: coveringSql,
        cacheHits: 2,
        diskReads: 1,
        tableSkipped: true,
        resultBanner: '覆盖索引直接返回："vera"（省去整次主表回表）',
      },
    ),
  ];

  return [
    {
      id: 'lookup',
      label: '二级索引回表',
      summary: '两次树遍历（Index → rowid → Table）',
      steps: lookupSteps,
    },
    {
      id: 'covering',
      label: '覆盖索引免回表',
      summary: '只走索引 B 树，零主表访问',
      steps: coveringSteps,
    },
  ];
}

/* =========================================================================
 *  数据构建：模式 3（Rollback Journal，WAL 与 Checkpoint）
 * ========================================================================= */

function baseMainPages(overrides: Record<string, Partial<PageBlock>> = {}): PageBlock[] {
  const list: PageBlock[] = [
    { id: 'P1', label: 'P1', sub: '头页', state: 'idle' },
    { id: 'P2', label: 'P2', sub: '表根', state: 'idle' },
    { id: 'P3', label: 'P3', sub: '索引', state: 'idle' },
    { id: 'P4', label: 'P4', sub: '¥200', state: 'idle' },
    { id: 'P5', label: 'P5', sub: '空页', state: 'idle' },
    { id: 'P6', label: 'P6', sub: '甲 ¥500', state: 'idle' },
    { id: 'P7', label: 'P7', sub: '乙 ¥300', state: 'idle' },
    { id: 'P8', label: 'P8', sub: '日志', state: 'idle' },
  ];
  return list.map((p) => (overrides[p.id] ? { ...p, ...overrides[p.id] } : p));
}

export function buildWalScenarios(): WalScenario[] {
  const rollbackSteps: WalStep[] = [
    {
      phase: '获取 RESERVED 锁',
      headline: '转账事务开启，修改都在内存页缓存里准备，尚未碰主文件',
      description:
        '一笔转账需要同时改写甲（P6：¥500 → ¥400）与乙（P7：¥300 → ¥400）两页。Pager 先拿到 RESERVED 锁宣告写意图，阻止别的写者，但此时读者仍可并行读。',
      tone: 'accent',
      variant: 'rollback',
      lockState: 'RESERVED',
      mainPages: baseMainPages({
        P6: { state: 'active' },
        P7: { state: 'active' },
      }),
      journalTitle: 'app.db-journal（回滚日志）',
      journalMeta: '尚未写入旧页',
      journalPages: [],
      fsyncStatus: { label: 'OS 页缓存', detail: '脏页停留在用户态 PCache', tone: 'neutral' },
      actors: [
        { name: '写事务 W1', role: 'writer', status: '持有 RESERVED 锁', tone: 'accent' },
        { name: '读事务 R1', role: 'reader', status: '持有 SHARED 锁（可继续读）', tone: 'success' },
      ],
    },
    {
      phase: '先备份原始旧页',
      headline: '修改主文件前，先把 P6 与 P7 的原始版本抄进 -journal',
      description:
        '操作系统只提供写入字节流的原语，无法保证多页原子更新。Rollback Journal 的铁律是：只要还没把原始旧页完整落盘，就绝对不允许改写主数据库文件里的任何一个字节。',
      tone: 'accent',
      variant: 'rollback',
      lockState: 'RESERVED',
      mainPages: baseMainPages({
        P6: { state: 'original' },
        P7: { state: 'original' },
      }),
      journalTitle: 'app.db-journal（回滚日志）',
      journalMeta: '保存修改前镜像（Before-Image）',
      journalPages: [
        { id: 'J-P6', label: 'P6 旧页', sub: '甲 ¥500', state: 'original' },
        { id: 'J-P7', label: 'P7 旧页', sub: '乙 ¥300', state: 'original' },
      ],
      fsyncStatus: { label: '写入 OS 缓存', detail: '-journal 刚写入内存缓冲，尚未刷盘', tone: 'warning' },
      actors: [
        { name: '写事务 W1', role: 'writer', status: '拷贝 P6 与 P7 原始镜像', tone: 'accent' },
        { name: '读事务 R1', role: 'reader', status: '仍可正常读取主文件', tone: 'success' },
      ],
    },
    {
      phase: 'fsync 日志与目录',
      headline: '调用 fsync() 强刷 -journal 与目录项到物理介质',
      description:
        '通常操作系统会把写操作留在 RAM 页缓存里。Pager 对 -journal 执行 fsync()（并在更新日志头后同步目录项），引擎阻塞等待硬件确认：现在哪怕立刻拔电源，退路已经焊死在磁盘上。',
      tone: 'success',
      variant: 'rollback',
      lockState: 'PENDING',
      mainPages: baseMainPages({
        P6: { state: 'original' },
        P7: { state: 'original' },
      }),
      journalTitle: 'app.db-journal（回滚日志）',
      journalMeta: '已 fsync 落盘 · 退路安全',
      journalPages: [
        { id: 'J-P6', label: 'P6 旧页', sub: '甲 ¥500', state: 'synced' },
        { id: 'J-P7', label: 'P7 旧页', sub: '乙 ¥300', state: 'synced' },
      ],
      fsyncStatus: { label: 'fsync(-journal) 完成', detail: '数据已离开 RAM，抵达物理磁盘', tone: 'success' },
      actors: [
        { name: '写事务 W1', role: 'writer', status: '升至 PENDING：等旧读者退出并挡住新读者', tone: 'warning' },
        { name: '新读者 R2', role: 'reader', status: '被 PENDING 门栓挡住，防止写者饥饿', tone: 'danger' },
      ],
    },
    {
      phase: '独占锁写入主文件',
      headline: '升级为 EXCLUSIVE 锁，开始把新页 P6 写入 app.db',
      description:
        '所有既有读者释放 SHARED 锁后，写者拿下全文件 EXCLUSIVE 独占锁，此时读者与写者彻底互斥。Pager 开始把扣款后的 P6（甲 ¥400）写入主文件。',
      tone: 'warning',
      variant: 'rollback',
      lockState: 'EXCLUSIVE',
      mainPages: baseMainPages({
        P6: { label: "P6'", sub: '甲 ¥400', state: 'dirty' },
        P7: { label: 'P7', sub: '待写 ¥400', state: 'active' },
      }),
      journalTitle: 'app.db-journal（回滚日志）',
      journalMeta: '磁盘上完整保留旧版 P6 与 P7',
      journalPages: [
        { id: 'J-P6', label: 'P6 旧页', sub: '甲 ¥500', state: 'synced' },
        { id: 'J-P7', label: 'P7 旧页', sub: '乙 ¥300', state: 'synced' },
      ],
      fsyncStatus: { label: '写主文件中', detail: 'P6 已写，P7 尚未落盘', tone: 'warning' },
      actors: [
        { name: '写事务 W1', role: 'writer', status: '持有全文件 EXCLUSIVE 锁', tone: 'warning' },
        { name: '所有读者', role: 'reader', status: '全部阻塞等待锁释放', tone: 'danger' },
      ],
    },
    {
      phase: '模拟中途断电',
      headline: '写完 P6 瞬间断电，P7 没写进去，100 元凭空消失',
      description:
        '此时 app.db 处于危险的“半写损坏态”：甲账户扣了 100 元变成 ¥400，乙账户还停留在 ¥300。如果没有回滚日志，整个数据库的结构和账目都将永久损坏。',
      tone: 'danger',
      variant: 'rollback',
      lockState: 'UNLOCKED',
      powerLost: true,
      mainPages: baseMainPages({
        P6: { label: "P6'", sub: '¥400 已写', state: 'corrupt' },
        P7: { label: 'P7', sub: '¥300 漏写', state: 'corrupt' },
      }),
      journalTitle: 'app.db-journal（热日志残留）',
      journalMeta: '断电后依然完好躺在磁盘上',
      journalPages: [
        { id: 'J-P6', label: 'P6 旧页', sub: '甲 ¥500', state: 'synced' },
        { id: 'J-P7', label: 'P7 旧页', sub: '乙 ¥300', state: 'synced' },
      ],
      fsyncStatus: { label: '电源中断', detail: '主文件半写，但 Hot Journal 完整留存', tone: 'danger' },
      actors: [
        { name: '系统状态', role: 'writer', status: '进程崩溃 / 主机断电', tone: 'danger' },
      ],
    },
    {
      phase: '热日志自动恢复',
      headline: '重启首次访问发现 Hot Journal，把旧页拷回主库彻底回滚',
      description:
        '下次任意连接打开数据库时，Pager 检测到合法残留的 -journal（热日志），立刻加 EXCLUSIVE 锁把 P6 与 P7 原始镜像逐页覆写回 app.db，同步后删除日志。半残事务就像从未发生过。',
      tone: 'success',
      variant: 'rollback',
      lockState: 'EXCLUSIVE',
      mainPages: baseMainPages({
        P6: { label: 'P6', sub: '甲 ¥500', state: 'restored' },
        P7: { label: 'P7', sub: '乙 ¥300', state: 'restored' },
      }),
      journalTitle: 'app.db-journal（回滚完成后删除）',
      journalMeta: '原子恢复完成',
      journalDeleted: true,
      journalPages: [],
      fsyncStatus: { label: '崩溃恢复完成', detail: '正常提交时则是在 fsync(app.db) 后删除日志即完成提交', tone: 'success' },
      actors: [
        { name: '新连接启动', role: 'checkpoint', status: '重放 Hot Journal → 账目恢复 ¥500 / ¥300', tone: 'success' },
      ],
    },
  ];

  const walMvccSteps: WalStep[] = [
    {
      phase: 'WAL 初始态',
      headline: 'WAL 模式把新页顺序追加进 -wal，主文件保持原样不动',
      description:
        '与 Rollback Journal 保存旧页不同，WAL 把修改后的新页版本追加到独立的 app.db-wal，同时用共享内存文件 app.db-shm（WAL-index）建哈希表加速按页号查找。',
      tone: 'accent',
      variant: 'wal-mvcc',
      mainPages: baseMainPages(),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'visible' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'visible' },
      ],
      shmMarks: [{ reader: '当前最新已提交帧', mxFrame: 2 }],
      actors: [
        { name: '主文件 app.db', role: 'checkpoint', status: '停留在旧版本，不直接覆写', tone: 'neutral' },
        { name: 'app.db-wal', role: 'writer', status: '已提交 2 帧（Frame 2 含 COMMIT 标记）', tone: 'accent' },
      ],
    },
    {
      phase: '读者 A 锁定快照',
      headline: '读者 A 开始读事务，在 -shm 写下读标记 mxFrame = 2',
      description:
        '读者 A 并不阻塞写者，它只是在 WAL-index 的 aReadMark 数组里登记自己的快照终点 mxFrame = 2，表示本次查询只看第 2 帧及之前提交的世界。',
      tone: 'success',
      variant: 'wal-mvcc',
      mainPages: baseMainPages(),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'visible' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'visible' },
      ],
      shmMarks: [{ reader: 'Reader A 快照', mxFrame: 2, highlight: true }],
      actors: [
        { name: 'Reader A', role: 'reader', status: '锁定快照 mxFrame = 2', tone: 'success' },
      ],
    },
    {
      phase: '并发写入不阻塞',
      headline: '读者 A 还没读完，写者 W1 同时往 -wal 尾部追加第 3，4 帧',
      description:
        '写者 W1 修改了 P4 与 P7，只需把新帧顺序追加到 -wal 末尾（Frame 4 的帧头写入非零 db_size 作为提交标记），全程不碰 app.db，也完全不干扰读者 A。',
      tone: 'accent',
      variant: 'wal-mvcc',
      mainPages: baseMainPages(),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'visible' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'visible' },
        { frameNo: 3, pageNo: 'P4', value: '¥999', isCommit: false, state: 'new' },
        { frameNo: 4, pageNo: 'P7', value: '乙 ¥400', isCommit: true, state: 'new' },
      ],
      shmMarks: [
        { reader: 'Reader A 快照', mxFrame: 2 },
        { reader: '最新提交帧', mxFrame: 4, highlight: true },
      ],
      actors: [
        { name: 'Reader A', role: 'reader', status: '继续读取（零阻塞）', tone: 'success' },
        { name: 'Writer W1', role: 'writer', status: '并发追加 F3，F4 并提交（零阻塞）', tone: 'accent' },
      ],
    },
    {
      phase: '读者 A 查 P4（隔离）',
      headline: '读者 A 查 P4：忽略超界的 F3，直接从 app.db 读到旧版 ¥200',
      description:
        '读者 A 通过 -shm 哈希表查找页 P4 且帧号 <= 2。因为 Frame 3 超出了它的快照边界（3 > 2），查找未命中，于是退回 app.db 读取旧版 P4（¥200），保证完美快照隔离。',
      tone: 'success',
      variant: 'wal-mvcc',
      mainPages: baseMainPages({
        P4: { label: 'P4', sub: '¥200（命中）', state: 'synced' },
      }),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'visible' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'visible' },
        { frameNo: 3, pageNo: 'P4', value: '¥999', isCommit: false, state: 'ignored' },
        { frameNo: 4, pageNo: 'P7', value: '乙 ¥400', isCommit: true, state: 'ignored' },
      ],
      shmMarks: [{ reader: 'Reader A（查 P4, <=2）', mxFrame: 2, highlight: true }],
      actors: [
        { name: 'Reader A', role: 'reader', status: '查 -shm(P4, <=2) 未命中 → 读主库旧页 ¥200', tone: 'success' },
      ],
    },
    {
      phase: '读者 B 读到新版本',
      headline: '新来的读者 B 锁定 mxFrame = 4，直接从 -wal 命中 F3（¥999）',
      description:
        '读者 B 在写者提交之后开启，快照终点为 4。它在 -shm 哈希表里立刻查到 P4 的最新帧是 Frame 3，于是直接读 -wal 里的 ¥999，无需等待数据合并回主文件。',
      tone: 'success',
      variant: 'wal-mvcc',
      mainPages: baseMainPages(),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'idle' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'idle' },
        { frameNo: 3, pageNo: 'P4', value: '¥999', isCommit: false, state: 'visible' },
        { frameNo: 4, pageNo: 'P7', value: '乙 ¥400', isCommit: true, state: 'idle' },
      ],
      shmMarks: [
        { reader: 'Reader A 快照', mxFrame: 2 },
        { reader: 'Reader B（查 P4, <=4）', mxFrame: 4, highlight: true },
      ],
      actors: [
        { name: 'Reader A', role: 'reader', status: '仍看 mxFrame = 2 快照', tone: 'neutral' },
        { name: 'Reader B', role: 'reader', status: '命中 -wal 第 3 帧 → 读到 ¥999', tone: 'success' },
      ],
    },
  ];

  const checkpointSteps: WalStep[] = [
    {
      phase: '日志累积触发阈值',
      headline: '-wal 累积达到 1000 帧（默认 wal_autocheckpoint），触发回写',
      description:
        '日志不能无限增长，否则磁盘膨胀且查找变慢。当写入提交使 -wal 达到默认 1000 帧（约 4 MB）时，SQLite 会自动触发一次 PASSIVE Checkpoint，把已提交的新页批量写回主文件。',
      tone: 'warning',
      variant: 'checkpoint',
      mainPages: baseMainPages(),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: "P2'", isCommit: false, state: 'visible' },
        { frameNo: 2, pageNo: 'P6', value: '甲 ¥400', isCommit: true, state: 'visible' },
        { frameNo: 3, pageNo: 'P4', value: '¥999', isCommit: false, state: 'visible' },
        { frameNo: 4, pageNo: 'P7', value: '乙 ¥400', isCommit: true, state: 'visible' },
      ],
      walMeter: { current: 1000, threshold: 1000, label: '已达自动检查点阈值（1000 / 1000 帧）' },
      shmMarks: [{ reader: '无活跃旧读者', mxFrame: 4 }],
      actors: [
        { name: '自动 Checkpoint', role: 'checkpoint', status: '准备把已提交帧批量合入 app.db', tone: 'warning' },
      ],
    },
    {
      phase: '批量合并并重置指针',
      headline: '新页全部落回 app.db 并同步，-wal 写指针重置回开头复用',
      description:
        '所有页同步回 app.db 后，普通 Checkpoint 并不会立刻缩小 -wal 文件，而是把写指针绕回第 1 帧复用空间（覆写比重新向文件系统申请块更快）。只有 TRUNCATE 模式或最后连接关闭才会截断删除。',
      tone: 'success',
      variant: 'checkpoint',
      mainPages: baseMainPages({
        P2: { label: "P2'", sub: '已合入', state: 'synced' },
        P4: { label: "P4'", sub: '¥999', state: 'synced' },
        P6: { label: "P6'", sub: '甲 ¥400', state: 'synced' },
        P7: { label: "P7'", sub: '乙 ¥400', state: 'synced' },
      }),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: '可复用', isCommit: false, state: 'checkpointed' },
        { frameNo: 2, pageNo: 'P6', value: '可复用', isCommit: true, state: 'checkpointed' },
        { frameNo: 3, pageNo: 'P4', value: '可复用', isCommit: false, state: 'checkpointed' },
        { frameNo: 4, pageNo: 'P7', value: '可复用', isCommit: true, state: 'checkpointed' },
      ],
      walMeter: { current: 0, threshold: 1000, label: 'Checkpoint 完成，WAL 写指针已归零复用' },
      shmMarks: [{ reader: 'nBackfill = 4', mxFrame: 4, highlight: true }],
      actors: [
        { name: 'PASSIVE Checkpoint', role: 'checkpoint', status: '4 帧全部合并完毕，主文件已是最新', tone: 'success' },
      ],
    },
    {
      phase: '长读事务陷阱',
      headline: '若老读者死死钉住 mxFrame = 2，Checkpoint 只能停在半路',
      description:
        '如果应用忘了关闭一个长读游标，它的 aReadMark 会阻止 Checkpoint 越过该位置或重置 -wal，后续写入只能不停往文件末尾追加，导致 -wal 暴涨到数 GB（检查点饥饿）。',
      tone: 'danger',
      variant: 'checkpoint',
      mainPages: baseMainPages({
        P2: { label: "P2'", sub: '已合入', state: 'synced' },
        P6: { label: "P6'", sub: '已合入', state: 'synced' },
      }),
      walFrames: [
        { frameNo: 1, pageNo: 'P2', value: '已合入', isCommit: false, state: 'checkpointed' },
        { frameNo: 2, pageNo: 'P6', value: '已合入', isCommit: true, state: 'checkpointed' },
        { frameNo: 3, pageNo: 'P4', value: '被钉住', isCommit: false, state: 'ignored' },
        { frameNo: 4, pageNo: 'P7', value: '继续膨胀', isCommit: true, state: 'ignored' },
      ],
      walMeter: { current: 1480, threshold: 1000, label: '无法重置：-wal 突破阈值持续膨胀' },
      shmMarks: [{ reader: '卡住的长读事务', mxFrame: 2, highlight: true }],
      actors: [
        { name: '未关闭的长读者', role: 'reader', status: '长期占着 mxFrame = 2 不释放', tone: 'danger' },
        { name: 'PASSIVE Checkpoint', role: 'checkpoint', status: '卡在 Frame 2，无法绕回复用', tone: 'warning' },
      ],
    },
    {
      phase: '单写者边界',
      headline: '即便开启 WAL，同一时刻全库依然只允许 1 个写事务',
      description:
        '写入会分配新页并分裂 B 树节点，两个写者并发改树会互相踩坏页指针。因此 SQLite 在引擎层强制串行写入：W1 写入时，W2 排队等待 busy_timeout，超时的 W3 抛出 SQLITE_BUSY。',
      tone: 'warning',
      variant: 'checkpoint',
      mainPages: baseMainPages({
        P3: { label: 'P3', sub: '页分裂中', state: 'dirty' },
      }),
      walFrames: [
        { frameNo: 1, pageNo: 'P3', value: 'W1 独占追加', isCommit: false, state: 'new' },
      ],
      walMeter: { current: 1, threshold: 1, label: '写锁容量：1 / 1（全局唯一写者）' },
      shmMarks: [{ reader: '多个读者仍可并行读', mxFrame: 0 }],
      actors: [
        { name: 'Writer W1', role: 'writer', status: '持有唯一写锁（WRITING）', tone: 'accent' },
        { name: 'Writer W2', role: 'writer', status: '排队等待 busy_timeout 重试', tone: 'warning' },
        { name: 'Writer W3', role: 'writer', status: '等待超时 → 抛出 SQLITE_BUSY', tone: 'danger' },
      ],
    },
  ];

  return [
    {
      id: 'rollback-crash',
      label: 'Rollback Journal 与断电回滚',
      summary: '锁升级，fsync 退路与热日志恢复',
      steps: rollbackSteps,
    },
    {
      id: 'wal-mvcc',
      label: 'WAL 快照隔离并发',
      summary: '读者与写者互不阻塞',
      steps: walMvccSteps,
    },
    {
      id: 'checkpoint-writer',
      label: 'Checkpoint 与单写者边界',
      summary: '自动回写，长读膨胀与写锁排队',
      steps: checkpointSteps,
    },
  ];
}
