/**
 * B 树查找、插入（分裂）与删除（借键 / 合并 / 根塌缩）交互演示的纯数据步骤生成器。
 *
 * 画布采用全宽透气布局：大尺寸键格、充裕层级间距、无浮标堆叠，
 * 所有步骤均为不可变快照，播放控制器只按索引切换步骤。
 */

export type BTreeMode = 'search' | 'insert' | 'delete';

export type BTreeNodeState =
  | 'normal'
  | 'active'
  | 'overflow'
  | 'underflow'
  | 'highlight'
  | 'done';

export type BTreeKeyRole =
  | 'normal'
  | 'compare'
  | 'match'
  | 'new'
  | 'promoted'
  | 'borrowed'
  | 'separator'
  | 'deleted';

export interface BTreeSpecNode {
  id: string;
  keys: number[];
  state?: BTreeNodeState;
  keyRoles?: Partial<Record<number, BTreeKeyRole>>;
  /** 仅在开放空白处（根上方、叶下方或外侧）显示的轻量文字标注。 */
  note?: string;
  notePos?: 'top' | 'bottom' | 'left' | 'right';
  /** 查找在叶结点落空时，指向外部失败结点的槽位下标（0..keys.length）。 */
  missSlot?: number;
  children?: BTreeSpecNode[];
}

export interface BTreeLayoutNode {
  id: string;
  keys: number[];
  x: number;
  y: number;
  width: number;
  height: number;
  isInternal: boolean;
  state: BTreeNodeState;
  keyRoles: BTreeKeyRole[];
  note?: string;
  notePos: 'top' | 'bottom' | 'left' | 'right';
  missSlot?: number;
}

export interface BTreeLayoutEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  dashed?: boolean;
}

export interface BTreeStep {
  phase: string;
  tone: 'accent' | 'success' | 'warning' | 'danger';
  /** 画布上方单行动作摘要，替代在树上乱贴浮标。 */
  action: string;
  description: string;
  nodes: BTreeLayoutNode[];
  edges: BTreeLayoutEdge[];
  treeHeight: number;
}

export interface BTreeScenario {
  id: string;
  label: string;
  order: number;
  minKeys: number;
  maxKeys: number;
  meta: string;
  viewW: number;
  viewH: number;
  steps: BTreeStep[];
}

export interface BTreeTrace {
  mode: BTreeMode;
  title: string;
  legend: readonly [string, string][];
  scenarios: BTreeScenario[];
}

export const KEY_CELL_W = 40;
export const NODE_PAD_X = 12;
export const NODE_H = 40;
const EMPTY_NODE_W = 58;
const LEVEL_GAP_Y = 92;
const MIN_SIBLING_GAP = 20;

function nodeWidth(keys: number[]): number {
  if (keys.length === 0) return EMPTY_NODE_W;
  return keys.length * KEY_CELL_W + NODE_PAD_X * 2;
}

/** 计算父结点第 slotIndex 个孩子指针在底边的水平位置（0..keys.length）。 */
export function slotX(nodeX: number, width: number, keyCount: number, slotIndex: number): number {
  if (keyCount === 0) return nodeX + width / 2;
  const innerLeft = nodeX + (width - keyCount * KEY_CELL_W) / 2;
  if (slotIndex <= 0) return innerLeft;
  if (slotIndex >= keyCount) return innerLeft + keyCount * KEY_CELL_W;
  return innerLeft + slotIndex * KEY_CELL_W;
}

interface MeasuredNode {
  spec: BTreeSpecNode;
  width: number;
  subtreeWidth: number;
  maxDepth: number;
  children: MeasuredNode[];
}

function measureTree(spec: BTreeSpecNode, depth = 0): MeasuredNode {
  const width = nodeWidth(spec.keys);
  const children = (spec.children ?? []).map((c) => measureTree(c, depth + 1));
  if (children.length === 0) {
    return { spec, width, subtreeWidth: width, maxDepth: depth, children };
  }
  const childrenSpan =
    children.reduce((sum, child) => sum + child.subtreeWidth, 0) +
    MIN_SIBLING_GAP * (children.length - 1);
  const maxDepth = Math.max(...children.map((c) => c.maxDepth));
  return {
    spec,
    width,
    subtreeWidth: Math.max(width, childrenSpan),
    maxDepth,
    children,
  };
}

function layoutTree(
  root: BTreeSpecNode,
  viewW: number,
  viewH: number,
  activeEdgePairs: readonly [string, string][] = [],
  dashedEdgePairs: readonly [string, string][] = [],
): {
  nodes: BTreeLayoutNode[];
  edges: BTreeLayoutEdge[];
  treeHeight: number;
} {
  const measured = measureTree(root);
  const treeHeight = measured.maxDepth + 1;
  const hasMiss = (function checkMiss(n: BTreeSpecNode): boolean {
    if (n.missSlot !== undefined) return true;
    return (n.children ?? []).some(checkMiss);
  })(root);

  const contentH = measured.maxDepth * LEVEL_GAP_Y + NODE_H + (hasMiss ? 48 : 24);
  const topY = Math.max(32, Math.round((viewH - contentH) / 2) + 8);

  const nodes: BTreeLayoutNode[] = [];
  const edges: BTreeLayoutEdge[] = [];
  const activeSet = new Set(activeEdgePairs.map(([p, c]) => `${p}->${c}`));
  const dashedSet = new Set(dashedEdgePairs.map(([p, c]) => `${p}->${c}`));

  function place(item: MeasuredNode, leftX: number, depth: number): BTreeLayoutNode {
    const centerX = leftX + item.subtreeWidth / 2;
    const x = Math.round(centerX - item.width / 2);
    const y = topY + depth * LEVEL_GAP_Y;
    const roles: BTreeKeyRole[] = item.spec.keys.map(
      (_, idx) => item.spec.keyRoles?.[idx] ?? 'normal',
    );
    const defaultNotePos: 'top' | 'bottom' =
      item.children.length === 0 && depth > 0 && item.spec.missSlot === undefined
        ? 'bottom'
        : 'top';
    const placed: BTreeLayoutNode = {
      id: item.spec.id,
      keys: item.spec.keys,
      x,
      y,
      width: item.width,
      height: NODE_H,
      isInternal: item.children.length > 0,
      state: item.spec.state ?? 'normal',
      keyRoles: roles,
      note: item.spec.note,
      notePos: item.spec.notePos ?? defaultNotePos,
      missSlot: item.spec.missSlot,
    };
    nodes.push(placed);

    if (item.children.length > 0) {
      const totalChildrenW =
        item.children.reduce((sum, child) => sum + child.subtreeWidth, 0) +
        MIN_SIBLING_GAP * (item.children.length - 1);
      let cursorX = centerX - totalChildrenW / 2;
      item.children.forEach((child, idx) => {
        const childNode = place(child, cursorX, depth + 1);
        const key = `${item.spec.id}->${child.spec.id}`;
        edges.push({
          id: key,
          x1: slotX(x, item.width, item.spec.keys.length, idx),
          y1: y + NODE_H,
          x2: childNode.x + childNode.width / 2,
          y2: childNode.y,
          active: activeSet.has(key),
          dashed: dashedSet.has(key),
        });
        cursorX += child.subtreeWidth + MIN_SIBLING_GAP;
      });
    }

    return placed;
  }

  const startX = (viewW - measured.subtreeWidth) / 2;
  place(measured, startX, 0);
  return { nodes, edges, treeHeight };
}

interface StepOptions {
  viewW: number;
  viewH: number;
  action: string;
  activeEdges?: readonly [string, string][];
  dashedEdges?: readonly [string, string][];
}

function buildStep(
  phase: string,
  tone: BTreeStep['tone'],
  description: string,
  root: BTreeSpecNode,
  opts: StepOptions,
): BTreeStep {
  const { nodes, edges, treeHeight } = layoutTree(
    root,
    opts.viewW,
    opts.viewH,
    opts.activeEdges,
    opts.dashedEdges,
  );
  return {
    phase,
    tone,
    action: opts.action,
    description,
    nodes,
    edges,
    treeHeight,
  };
}

/** 构造 4 阶 B 树查找演示的底层树模板（6 个叶页总宽 768，配 viewW = 820 全宽舒展）。 */
function searchBaseTree(overrides?: {
  root?: Partial<BTreeSpecNode>;
  left?: Partial<BTreeSpecNode>;
  right?: Partial<BTreeSpecNode>;
  l0?: Partial<BTreeSpecNode>;
  l1?: Partial<BTreeSpecNode>;
  l2?: Partial<BTreeSpecNode>;
  r0?: Partial<BTreeSpecNode>;
  r1?: Partial<BTreeSpecNode>;
  r2?: Partial<BTreeSpecNode>;
}): BTreeSpecNode {
  return {
    id: 'root',
    keys: [30],
    ...overrides?.root,
    children: [
      {
        id: 'left',
        keys: [10, 20],
        ...overrides?.left,
        children: [
          { id: 'l0', keys: [5, 8], ...overrides?.l0 },
          { id: 'l1', keys: [12, 15, 18], ...overrides?.l1 },
          { id: 'l2', keys: [25, 27], ...overrides?.l2 },
        ],
      },
      {
        id: 'right',
        keys: [50, 70],
        ...overrides?.right,
        children: [
          { id: 'r0', keys: [35, 42], ...overrides?.r0 },
          { id: 'r1', keys: [55, 60], ...overrides?.r1 },
          { id: 'r2', keys: [80, 90], ...overrides?.r2 },
        ],
      },
    ],
  };
}

function createSearchScenarios(): BTreeScenario[] {
  const W = 820;
  const H = 310;
  const hitSteps: BTreeStep[] = [
    buildStep(
      '读入根页',
      'accent',
      '这是一棵 4 阶 B 树（每页 1 到 3 个关键字），目标是在其中查找 27。查找总是从根页 [30] 开始。',
      searchBaseTree({ root: { state: 'active', note: '第 1 次读页' } }),
      { viewW: W, viewH: H, action: '目标 27 · 读入根页 [30]' },
    ),
    buildStep(
      '根页区间判定',
      'accent',
      '在根页比较 27 与 30：27 < 30，目标若存在一定落在左侧子页 P0，沿 P0 读入第二层页面 [10, 20]。',
      searchBaseTree({
        root: { state: 'active', keyRoles: { 0: 'compare' } },
        left: { state: 'highlight', note: '第 2 页', notePos: 'left' },
      }),
      {
        viewW: W,
        viewH: H,
        action: '27 < 30 → 沿 P0 进入 [10, 20]',
        activeEdges: [['root', 'left']],
      },
    ),
    buildStep(
      '内部页有序比较',
      'accent',
      '在 [10, 20] 内有序比较：27 > 10 且 27 > 20，落入最右侧区间 P2，沿 P2 读入叶页 [25, 27]。',
      searchBaseTree({
        left: { state: 'active', keyRoles: { 0: 'compare', 1: 'compare' } },
        l2: { state: 'highlight', note: '第 3 次读页' },
      }),
      {
        viewW: W,
        viewH: H,
        action: '27 > 20 → 沿 P2 进入叶页 [25, 27]',
        activeEdges: [['root', 'left'], ['left', 'l2']],
      },
    ),
    buildStep(
      '叶页内比较',
      'accent',
      '叶页已载入内存缓冲池，在页内直接比较：先看第一个键 25，27 > 25，继续向右检查下一个键。',
      searchBaseTree({ l2: { state: 'active', keyRoles: { 0: 'compare' } } }),
      {
        viewW: W,
        viewH: H,
        action: '页内比较：27 > 25，继续向右',
        activeEdges: [['root', 'left'], ['left', 'l2']],
      },
    ),
    buildStep(
      '命中返回',
      'success',
      '第二个键正好等于 27，查找命中并返回 (叶页, 下标 1)。整棵 17 键的树仅读 3 页即完成定位。',
      searchBaseTree({ l2: { state: 'done', keyRoles: { 1: 'match' }, note: '命中 27' } }),
      {
        viewW: W,
        viewH: H,
        action: '命中 27 · 累计读页 3 次',
        activeEdges: [['root', 'left'], ['left', 'l2']],
      },
    ),
  ];

  const missSteps: BTreeStep[] = [
    buildStep(
      '读入根页',
      'accent',
      '在同一棵 4 阶 B 树里查找不存在的 16。读入根页 [30] 比较：16 < 30，沿左指针 P0 进入 [10, 20]。',
      searchBaseTree({
        root: { state: 'active', keyRoles: { 0: 'compare' } },
        left: { state: 'highlight', note: '第 2 页', notePos: 'left' },
      }),
      {
        viewW: W,
        viewH: H,
        action: '目标 16 · 16 < 30 → 沿 P0 进入 [10, 20]',
        activeEdges: [['root', 'left']],
      },
    ),
    buildStep(
      '锁定中间区间',
      'accent',
      '在 [10, 20] 内比较：10 < 16 < 20，夹在两个关键字之间，沿中间指针 P1 读入叶页 [12, 15, 18]。',
      searchBaseTree({
        left: { state: 'active', keyRoles: { 0: 'compare', 1: 'compare' } },
        l1: { state: 'highlight', note: '第 3 次读页' },
      }),
      {
        viewW: W,
        viewH: H,
        action: '10 < 16 < 20 → 沿 P1 进入 [12, 15, 18]',
        activeEdges: [['root', 'left'], ['left', 'l1']],
      },
    ),
    buildStep(
      '叶页内定位',
      'warning',
      '在叶页 [12, 15, 18] 中比较：15 < 16 < 18，按区间规则理应沿 15 与 18 之间的槽位 P2 继续向下。',
      searchBaseTree({ l1: { state: 'active', keyRoles: { 1: 'compare', 2: 'compare' } } }),
      {
        viewW: W,
        viewH: H,
        action: '页内比较：15 < 16 < 18 → 指向槽位 P2',
        activeEdges: [['root', 'left'], ['left', 'l1']],
      },
    ),
    buildStep(
      '落入空槽失败',
      'danger',
      '当前已经是叶页，P2 指向空槽位（NULL）。证明整棵树中不存在 16，查找安全终止并返回空结果。',
      searchBaseTree({
        l1: {
          state: 'underflow',
          keyRoles: { 1: 'compare', 2: 'compare' },
          missSlot: 2,
        },
      }),
      {
        viewW: W,
        viewH: H,
        action: '未命中 · P2 为空指针（NULL），返回空',
        activeEdges: [['root', 'left'], ['left', 'l1']],
      },
    ),
  ];

  return [
    { id: 'hit', label: '命中（查找 27）', order: 4, minKeys: 1, maxKeys: 3, meta: '4 阶 B 树 · 查找命中', viewW: W, viewH: H, steps: hitSteps },
    { id: 'miss', label: '失败（查找 16）', order: 4, minKeys: 1, maxKeys: 3, meta: '4 阶 B 树 · 落入空槽', viewW: W, viewH: H, steps: missSteps },
  ];
}

function createInsertScenarios(): BTreeScenario[] {
  const W1 = 640;
  const H1 = 236;
  const basicSteps: BTreeStep[] = [
    buildStep(
      '准备插入 30',
      'accent',
      '这是一棵 3 阶 B 树，每个结点最多放 2 个键。当前根页 [10, 20] 正好写满，准备插入 30。',
      { id: 'n_root', keys: [10, 20], state: 'active', note: '已满（2/2）' },
      { viewW: W1, viewH: H1, action: '待插 30 · 根页 [10, 20] 已满' },
    ),
    buildStep(
      '写入叶子并上溢',
      'danger',
      '将 30 按序写入页尾，得到 [10, 20, 30]。键数达到 3 超过上限 2，触发页上溢，选中中间键 20 准备上提。',
      {
        id: 'n_root',
        keys: [10, 20, 30],
        state: 'overflow',
        keyRoles: { 1: 'promoted', 2: 'new' },
        note: '上溢（3/2），选中中间键 20',
      },
      { viewW: W1, viewH: H1, action: '写入 30 触发上溢 · 选中中间键 20 上提' },
    ),
    buildStep(
      '根分裂：向上长高',
      'success',
      '按 20 一分为二：左页留 [10]，新右页拿 [30]，中间键 20 上提建新根。树高从 1 变成 2，这是 B 树长高的唯一方式。',
      {
        id: 'n_top',
        keys: [20],
        state: 'done',
        keyRoles: { 0: 'promoted' },
        note: '新根（20 上提）',
        children: [
          { id: 'n_root', keys: [10], state: 'highlight' },
          { id: 'n_right', keys: [30], state: 'highlight' },
        ],
      },
      {
        viewW: W1,
        viewH: H1,
        action: '20 上提建新根 · 拆出 [10] 与 [30] · 树高 1 → 2',
        activeEdges: [['n_top', 'n_root'], ['n_top', 'n_right']],
      },
    ),
    buildStep(
      '普通叶页插入 40',
      'accent',
      '继续插入 40：40 > 20，下降到右叶 [30] 并写入，变成 [30, 40]。未超过上限 2，插入直接结束。',
      {
        id: 'n_top',
        keys: [20],
        children: [
          { id: 'n_root', keys: [10] },
          { id: 'n_right', keys: [30, 40], state: 'done', keyRoles: { 1: 'new' }, note: '未上溢（2/2）' },
        ],
      },
      {
        viewW: W1,
        viewH: H1,
        action: '插入 40 → 落入右叶 [30, 40]，未触发分裂',
        activeEdges: [['n_top', 'n_right']],
      },
    ),
    buildStep(
      '插入 50 触发上溢',
      'danger',
      '插入 50：沿右指针落进 [30, 40]，写入后变成 [30, 40, 50]，键数达到 3 再次上溢，选中中间键 40。',
      {
        id: 'n_top',
        keys: [20],
        children: [
          { id: 'n_root', keys: [10] },
          {
            id: 'n_right',
            keys: [30, 40, 50],
            state: 'overflow',
            keyRoles: { 1: 'promoted', 2: 'new' },
            note: '上溢（3/2），40 上提',
          },
        ],
      },
      {
        viewW: W1,
        viewH: H1,
        action: '写入 50 触发上溢 · 选中 40 上提至父页 [20]',
        activeEdges: [['n_top', 'n_right']],
      },
    ),
    buildStep(
      '父页吸收上提键',
      'success',
      '右叶裂成 [30] 和 [50]，40 上提并入父页 [20] 变成 [20, 40]（未超上限）。三个叶页仍严格齐平在第二层。',
      {
        id: 'n_top',
        keys: [20, 40],
        state: 'done',
        keyRoles: { 1: 'promoted' },
        note: '父页已吸收 40',
        children: [
          { id: 'n_root', keys: [10] },
          { id: 'n_right', keys: [30], state: 'highlight' },
          { id: 'n_right2', keys: [50], state: 'highlight' },
        ],
      },
      {
        viewW: W1,
        viewH: H1,
        action: '父页吸收 40 → 树高维持 2 层',
        activeEdges: [['n_top', 'n_right'], ['n_top', 'n_right2']],
      },
    ),
  ];

  const W2 = 640;
  const H2 = 296;
  const cascadeSteps: BTreeStep[] = [
    buildStep(
      '准备插入 28',
      'accent',
      '现在根页 [20, 40] 和中间叶页 [25, 30] 都已经写满（2/2）。准备插入 28，观察两级连锁页分裂。',
      {
        id: 'r',
        keys: [20, 40],
        state: 'highlight',
        note: '根页已满（2/2）',
        children: [
          { id: 'c0', keys: [10] },
          { id: 'c1', keys: [25, 30], state: 'highlight', note: '叶页已满（2/2）' },
          { id: 'c2', keys: [50] },
        ],
      },
      { viewW: W2, viewH: H2, action: '待插 28 · 根页与中间叶页均已满' },
    ),
    buildStep(
      '定位目标叶页',
      'accent',
      '在根页比较 20 < 28 < 40，沿中间子页指针 P1 下降进入叶页 [25, 30]。',
      {
        id: 'r',
        keys: [20, 40],
        state: 'active',
        keyRoles: { 0: 'compare', 1: 'compare' },
        children: [
          { id: 'c0', keys: [10] },
          { id: 'c1', keys: [25, 30], state: 'active' },
          { id: 'c2', keys: [50] },
        ],
      },
      {
        viewW: W2,
        viewH: H2,
        action: '20 < 28 < 40 → 沿 P1 下降到 [25, 30]',
        activeEdges: [['r', 'c1']],
      },
    ),
    buildStep(
      '叶页上溢',
      'danger',
      '将 28 写入叶页得到 [25, 28, 30]，键数变成 3 触发上溢，中间键 28 必须向上提取进父页。',
      {
        id: 'r',
        keys: [20, 40],
        children: [
          { id: 'c0', keys: [10] },
          {
            id: 'c1',
            keys: [25, 28, 30],
            state: 'overflow',
            keyRoles: { 1: 'promoted' },
            note: '叶页上溢（3/2），28 上提',
          },
          { id: 'c2', keys: [50] },
        ],
      },
      {
        viewW: W2,
        viewH: H2,
        action: '[25, 28, 30] 上溢 → 拆成 [25] 与 [30]，28 上提',
        activeEdges: [['r', 'c1']],
      },
    ),
    buildStep(
      '上溢传导至根页',
      'warning',
      '叶子拆成 [25] 与 [30]，28 上提进入根页后根变成 [20, 28, 40]（4 个子页）。根页也发生连锁上溢！',
      {
        id: 'r',
        keys: [20, 28, 40],
        state: 'overflow',
        keyRoles: { 1: 'promoted' },
        note: '根页连锁上溢（3/2）',
        children: [
          { id: 'c0', keys: [10] },
          { id: 'c1', keys: [25], state: 'highlight' },
          { id: 'c1b', keys: [30], state: 'highlight' },
          { id: 'c2', keys: [50] },
        ],
      },
      {
        viewW: W2,
        viewH: H2,
        action: '根页收到 28 后连锁上溢 → 再次选中 28 上提建新根',
        activeEdges: [['r', 'c1'], ['r', 'c1b']],
      },
    ),
    buildStep(
      '根分裂并平分四子树',
      'success',
      '28 升为全新根页，左半 [20] 带走 [10] 和 [25]，右半 [40] 带走 [30] 和 [50]。树高从 2 长到 3，四叶仍齐平。',
      {
        id: 'newroot',
        keys: [28],
        state: 'done',
        keyRoles: { 0: 'promoted' },
        note: '新根（树高 2 → 3）',
        children: [
          {
            id: 'r',
            keys: [20],
            state: 'highlight',
            children: [
              { id: 'c0', keys: [10] },
              { id: 'c1', keys: [25] },
            ],
          },
          {
            id: 'rr',
            keys: [40],
            state: 'highlight',
            children: [
              { id: 'c1b', keys: [30] },
              { id: 'c2', keys: [50] },
            ],
          },
        ],
      },
      {
        viewW: W2,
        viewH: H2,
        action: '级联分裂完成 · 树高 2 → 3 层，四叶严格齐平',
        activeEdges: [['newroot', 'r'], ['newroot', 'rr']],
      },
    ),
  ];

  return [
    { id: 'basic', label: '根分裂与父吸收', order: 3, minKeys: 1, maxKeys: 2, meta: '3 阶 B 树 · 基础分裂', viewW: W1, viewH: H1, steps: basicSteps },
    { id: 'cascade', label: '级联分裂（2 → 3 层）', order: 3, minKeys: 1, maxKeys: 2, meta: '3 阶 B 树 · 连锁分裂', viewW: W2, viewH: H2, steps: cascadeSteps },
  ];
}

function createDeleteScenarios(): BTreeScenario[] {
  const W = 640;
  const H = 304;
  const borrowSteps: BTreeStep[] = [
    buildStep(
      '定位目标 10',
      'accent',
      '在 3 阶 B 树（非根页至少 1 个键）中删除叶页里的 10。先定位到最左侧叶页 [10]。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [15],
            children: [
              { id: 'l0', keys: [10], state: 'active', keyRoles: { 0: 'deleted' }, note: '待删目标' },
              { id: 'l1', keys: [20, 25] },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '删除目标 10 · 定位到叶页 [10]',
        activeEdges: [['r', 'l'], ['l', 'l0']],
      },
    ),
    buildStep(
      '删后下溢，检查右兄弟',
      'danger',
      '删掉 10 后叶页变空（0 键 < 下限 1），触发下溢。检查右兄弟 [20, 25]：它有 2 个键，有富余可借。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [15],
            state: 'highlight',
            keyRoles: { 0: 'separator' },
            note: '父分隔键 15',
            notePos: 'left',
            children: [
              { id: 'l0', keys: [], state: 'underflow', note: '下溢（0/1）' },
              { id: 'l1', keys: [20, 25], state: 'highlight', keyRoles: { 0: 'borrowed' }, note: '右兄够借（2/1）' },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '叶页下溢 · 右兄弟够借 → 准备父键 15 下沉，20 上提',
        activeEdges: [['l', 'l0'], ['l', 'l1']],
      },
    ),
    buildStep(
      '父键下移，兄弟键上提',
      'warning',
      '绕父页转一圈保持有序：父分隔键 15 下沉补进空页，右兄弟最小键 20 上提顶替 15，右兄弟留 [25]。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [20],
            state: 'active',
            keyRoles: { 0: 'borrowed' },
            note: '20 上提',
            notePos: 'left',
            children: [
              { id: 'l0', keys: [15], state: 'active', keyRoles: { 0: 'separator' }, note: '15 下沉补位' },
              { id: 'l1', keys: [25], state: 'highlight' },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '旋转借键完成：父键 15 ↓ 左叶，兄弟键 20 ↑ 父页',
        activeEdges: [['l', 'l0'], ['l', 'l1']],
      },
    ),
    buildStep(
      '借键修复完成',
      'success',
      '修复结束！键序 [15] < 20 < [25] < 30 < [40] < 50 < [60] 完好无损，父页键数未变，树高不受影响。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [20],
            state: 'done',
            children: [
              { id: 'l0', keys: [15], state: 'done' },
              { id: 'l1', keys: [25], state: 'done' },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
            ],
          },
        ],
      },
      { viewW: W, viewH: H, action: '全部结点满足 [1, 2]，树高维持 3 层' },
    ),
  ];

  const W_INT = 680;
  const internalSteps: BTreeStep[] = [
    buildStep(
      '定位内部键 30',
      'accent',
      '删除根页里的内部关键字 30。内部键夹在两棵子树之间不能直接挖掉，需找左子树最大键（直接前驱）顶班。',
      {
        id: 'r',
        keys: [30],
        state: 'active',
        keyRoles: { 0: 'deleted' },
        note: '待删内部键 30',
        children: [
          {
            id: 'l',
            keys: [15],
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20] },
            ],
          },
          {
            id: 'ri',
            keys: [50, 70],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
              { id: 'r2', keys: [80] },
            ],
          },
        ],
      },
      { viewW: W_INT, viewH: H, action: '删除内部键 30 · 寻找左子树最右端的直接前驱' },
    ),
    buildStep(
      '找到直接前驱 20',
      'accent',
      '进入 30 的左子树 [15]，一路贴右到底拿到叶页里的 20。用 20 替换 30 后，归约成删除叶页里的 20。',
      {
        id: 'r',
        keys: [30],
        keyRoles: { 0: 'deleted' },
        children: [
          {
            id: 'l',
            keys: [15],
            state: 'active',
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20], state: 'highlight', keyRoles: { 0: 'promoted' }, note: '直接前驱 20' },
            ],
          },
          {
            id: 'ri',
            keys: [50, 70],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
              { id: 'r2', keys: [80] },
            ],
          },
        ],
      },
      {
        viewW: W_INT,
        viewH: H,
        action: '用直接前驱 20 顶替根里的 30，再删叶子里的 20',
        activeEdges: [['r', 'l'], ['l', 'l1']],
      },
    ),
    buildStep(
      '删叶触发下溢与合并',
      'danger',
      '根已换成 20，删掉叶页里的 20 后变空下溢。左兄弟 [10] 只有 1 个键不够借，只能拉下父键 15 三合一合并。',
      {
        id: 'r',
        keys: [20],
        state: 'highlight',
        keyRoles: { 0: 'promoted' },
        children: [
          {
            id: 'l',
            keys: [15],
            keyRoles: { 0: 'separator' },
            children: [
              { id: 'l0', keys: [10], state: 'highlight', note: '左兄不够借' },
              { id: 'l1', keys: [], state: 'underflow', note: '下溢（0/1）' },
            ],
          },
          {
            id: 'ri',
            keys: [50, 70],
            children: [
              { id: 'r0', keys: [40] },
              { id: 'r1', keys: [60] },
              { id: 'r2', keys: [80] },
            ],
          },
        ],
      },
      {
        viewW: W_INT,
        viewH: H,
        action: '左兄弟不够借 → 拉下父键 15 合并为 [10, 15]',
        activeEdges: [['l', 'l0'], ['l', 'l1']],
      },
    ),
    buildStep(
      '下溢上传：内部借键并过继子树',
      'warning',
      '合并出 [10, 15] 后，父页 [15] 变空下溢！右兄弟 [50, 70] 有 2 个键够借：根键 20 下沉，50 上提，边界子树 [40] 同步过继。',
      {
        id: 'r',
        keys: [20],
        keyRoles: { 0: 'separator' },
        note: '根键 20 将下沉',
        children: [
          {
            id: 'l',
            keys: [],
            state: 'underflow',
            note: '下溢上传',
            notePos: 'left',
            children: [{ id: 'l0', keys: [10, 15], state: 'highlight' }],
          },
          {
            id: 'ri',
            keys: [50, 70],
            state: 'highlight',
            keyRoles: { 0: 'borrowed' },
            note: '右兄够借（50 上提）',
            notePos: 'right',
            children: [
              { id: 'r0', keys: [40], state: 'active', note: '待过继子树' },
              { id: 'r1', keys: [60] },
              { id: 'r2', keys: [80] },
            ],
          },
        ],
      },
      {
        viewW: W_INT,
        viewH: H,
        action: '内部借键：20 ↓ 左页 · 50 ↑ 根页 · 子树 [40] 过继给左页',
        activeEdges: [['r', 'l'], ['r', 'ri']],
        dashedEdges: [['ri', 'r0']],
      },
    ),
    buildStep(
      '修复完成',
      'success',
      '50 成为新根，[20] 接管 [10, 15] 与过继来的 [40]，右兄弟剩 [70] 带 [60] 与 [80]。全部有序且平衡。',
      {
        id: 'r',
        keys: [50],
        state: 'done',
        keyRoles: { 0: 'borrowed' },
        children: [
          {
            id: 'l',
            keys: [20],
            state: 'done',
            keyRoles: { 0: 'separator' },
            children: [
              { id: 'l0', keys: [10, 15] },
              { id: 'r0', keys: [40], state: 'done', note: '已过继为右子' },
            ],
          },
          {
            id: 'ri',
            keys: [70],
            state: 'done',
            children: [
              { id: 'r1', keys: [60] },
              { id: 'r2', keys: [80] },
            ],
          },
        ],
      },
      {
        viewW: W_INT,
        viewH: H,
        action: '内部借键与子树过继完成 · 整棵树恢复平衡',
        activeEdges: [['r', 'l'], ['l', 'r0']],
      },
    ),
  ];

  const collapseSteps: BTreeStep[] = [
    buildStep(
      '紧凑 3 层树删 40',
      'accent',
      '这棵 3 阶 B 树每个页都卡在最少 1 个键上。删掉叶页 [40]，看合并如何一路向上传导让树变矮。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [15],
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20] },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            children: [
              { id: 'r0', keys: [40], state: 'active', keyRoles: { 0: 'deleted' }, note: '待删目标' },
              { id: 'r1', keys: [60] },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '删除 40 · 全树所有结点均卡在下限 1 键',
        activeEdges: [['r', 'ri'], ['ri', 'r0']],
      },
    ),
    buildStep(
      '叶页下溢，兄弟不够借',
      'danger',
      '删去 40 后出现空叶，右兄弟 [60] 只有 1 键借不出。只能拉下父键 50，将空叶，50 与 [60] 合并成 [50, 60]。',
      {
        id: 'r',
        keys: [30],
        children: [
          {
            id: 'l',
            keys: [15],
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20] },
            ],
          },
          {
            id: 'ri',
            keys: [50],
            state: 'highlight',
            keyRoles: { 0: 'separator' },
            note: '拉下 50 合并',
            notePos: 'right',
            children: [
              { id: 'r0', keys: [], state: 'underflow', note: '下溢（0/1）' },
              { id: 'r1', keys: [60], state: 'highlight', note: '不够借' },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '一级合并：拉下父键 50 与 [60] 合成 [50, 60]',
        activeEdges: [['ri', 'r0'], ['ri', 'r1']],
      },
    ),
    buildStep(
      '第二层继续下溢',
      'warning',
      '父页 [50] 交出唯一键后变空，下溢传到第二层。左兄弟 [15] 也只有 1 键不够借，必须拉下根键 30 再次合并。',
      {
        id: 'r',
        keys: [30],
        state: 'highlight',
        keyRoles: { 0: 'separator' },
        note: '根键 30 将下沉',
        children: [
          {
            id: 'l',
            keys: [15],
            state: 'highlight',
            note: '左兄不够借',
            notePos: 'left',
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20] },
            ],
          },
          {
            id: 'ri',
            keys: [],
            state: 'underflow',
            note: '下溢上传（0/1）',
            notePos: 'right',
            children: [{ id: 'r1', keys: [50, 60], state: 'highlight' }],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '二级合并：拉下根键 30，将 [15] 与空页合成 [15, 30]',
        activeEdges: [['r', 'l'], ['r', 'ri']],
      },
    ),
    buildStep(
      '根页被掏空',
      'warning',
      '根键 30 下沉与 [15] 合成 [15, 30]，接管全部三棵子树。原根页已空且只剩这一个孩子，准备摘除空根。',
      {
        id: 'r',
        keys: [],
        state: 'underflow',
        note: '空根待摘除',
        children: [
          {
            id: 'l',
            keys: [15, 30],
            state: 'active',
            keyRoles: { 1: 'separator' },
            children: [
              { id: 'l0', keys: [10] },
              { id: 'l1', keys: [20] },
              { id: 'r1', keys: [50, 60] },
            ],
          },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '根页已空且仅余唯一孩子 [15, 30] → 摘除空根',
        dashedEdges: [['r', 'l']],
      },
    ),
    buildStep(
      '根塌缩：树变矮一层',
      'success',
      '摘除空根，唯一孩子 [15, 30] 升为新根！树高从 3 降到 2，三个叶页仍齐平。这是 B 树变矮的唯一方式。',
      {
        id: 'l',
        keys: [15, 30],
        state: 'done',
        note: '新根（树高 3 → 2）',
        children: [
          { id: 'l0', keys: [10], state: 'done' },
          { id: 'l1', keys: [20], state: 'done' },
          { id: 'r1', keys: [50, 60], state: 'done' },
        ],
      },
      {
        viewW: W,
        viewH: H,
        action: '根塌缩完成 · 树高 3 → 2 层，所有叶子齐平',
        activeEdges: [['l', 'l0'], ['l', 'l1'], ['l', 'r1']],
      },
    ),
  ];

  return [
    { id: 'borrow', label: '借键旋转', order: 3, minKeys: 1, maxKeys: 2, meta: '3 阶 B 树 · 向兄弟借键', viewW: W, viewH: H, steps: borrowSteps },
    { id: 'internal', label: '内部删除与合并', order: 3, minKeys: 1, maxKeys: 2, meta: '3 阶 B 树 · 前驱替换 + 带指针借键', viewW: W_INT, viewH: H, steps: internalSteps },
    { id: 'collapse', label: '级联合并与根塌缩', order: 3, minKeys: 1, maxKeys: 2, meta: '3 阶 B 树 · 树高 3 → 2', viewW: W, viewH: H, steps: collapseSteps },
  ];
}

export function createBTreeTrace(mode: BTreeMode): BTreeTrace {
  if (mode === 'search') {
    return {
      mode,
      title: 'B 树查找：页内有序比较与区间下降',
      legend: [
        ['active', '当前访问页 / 路径'],
        ['highlight', '下一跳目标页'],
        ['done', '命中键'],
        ['danger', '落空（NULL）'],
      ],
      scenarios: createSearchScenarios(),
    };
  }
  if (mode === 'insert') {
    return {
      mode,
      title: 'B 树插入：叶结点写入，上溢分裂与向上长高',
      legend: [
        ['active', '当前操作页'],
        ['danger', '上溢待分裂'],
        ['warning', '上提中间键 / 新页'],
        ['done', '插入或分裂完成'],
      ],
      scenarios: createInsertScenarios(),
    };
  }
  return {
    mode,
    title: 'B 树删除：前驱替换，借键旋转与合并塌缩',
    legend: [
      ['active', '当前定位 / 旋转页'],
      ['danger', '待删键 / 下溢空页'],
      ['warning', '父分隔键 / 借出兄弟'],
      ['done', '平衡已恢复'],
    ],
    scenarios: createDeleteScenarios(),
  };
}
