export type PathSumMode = 'rec' | 'bfs' | 'dfs-iter' | 'bfs-parent' | 'backtrack' | 'copy-257';

export const PATH_SUM_MODES = [
  'rec',
  'bfs',
  'dfs-iter',
  'bfs-parent',
  'backtrack',
  'copy-257',
] as const;

export const PATH_SUM_LIMITS = {
  minTarget: -1000,
  maxTarget: 1000,
  defaultTarget: 22,
} as const;

export interface PathSumModeMeta {
  label: string;
  shortLabel: string;
  problemTag: string;
  subtitle: string;
  supportsTarget: boolean;
  supportsBugToggle: boolean;
}

export const PATH_SUM_MODE_INFO: Record<PathSumMode, PathSumModeMeta> = {
  rec: {
    label: '路径总和 I · 自顶向下递归',
    shortLabel: '112 递归',
    problemTag: 'LC 112',
    subtitle: '每往下一层就把 targetSum 减去当前节点值，到达叶子判是否相等，命中即短路返回 true',
    supportsTarget: true,
    supportsBugToggle: false,
  },
  bfs: {
    label: '路径总和 I · BFS 队列',
    shortLabel: '112 BFS',
    problemTag: 'LC 112',
    subtitle: '队列成对保存（节点，根到该节点的累计和），按层向外扩散',
    supportsTarget: true,
    supportsBugToggle: false,
  },
  'dfs-iter': {
    label: '路径总和 I · 迭代 DFS 显式栈',
    shortLabel: '112 迭代 DFS',
    problemTag: 'LC 112',
    subtitle: '把 BFS 里的队列直接换成栈，同样存（节点，累计和），后进先出一路扎向叶底',
    supportsTarget: true,
    supportsBugToggle: false,
  },
  'bfs-parent': {
    label: '路径总和 II · BFS + parent 还原路径',
    shortLabel: '113 BFS 还原',
    problemTag: 'LC 113',
    subtitle: '入队时顺手记下 parent[child] = node，命中目标叶子再沿父指针逆推并反转',
    supportsTarget: true,
    supportsBugToggle: false,
  },
  backtrack: {
    label: '路径总和 II · DFS 回溯与 &path',
    shortLabel: '113 DFS 回溯',
    problemTag: 'LC 113',
    subtitle: '所有递归栈帧通过 & 共享同一根 path 容器，离开节点必须 pop_back 恢复现场',
    supportsTarget: true,
    supportsBugToggle: true,
  },
  'copy-257': {
    label: '二叉树的所有路径 · 值拷贝对照',
    shortLabel: '257 值拷贝',
    problemTag: 'LC 257',
    subtitle: '形参 string path 不加 &，每层栈帧各自持有独立副本，回退时天然无需 pop_back',
    supportsTarget: false,
    supportsBugToggle: false,
  },
};

export interface PathTreeNode {
  id: string;
  val: number;
  /** 用于中文解说里区分同值节点，例如右子树里的 4。 */
  note: string;
  x: number;
  y: number;
  left: string | null;
  right: string | null;
}

export type TreeEdge = [string, string];

export type PathSumPhase =
  | 'start'
  | 'enter'
  | 'enqueue'
  | 'dequeue'
  | 'push'
  | 'pop'
  | 'check'
  | 'match'
  | 'reconstruct'
  | 'backtrack'
  | 'bug'
  | 'done';

/** 右侧栈帧条目（用于递归，迭代栈，回溯与值拷贝模式）。 */
export interface FrameItem {
  id: string;
  title: string;
  detail: string;
  /** 值拷贝模式下展示该栈帧独享的字符串副本，引用模式下展示“共享 &path”。 */
  payload?: string;
  tone?: 'normal' | 'accent' | 'success' | 'warning' | 'danger';
}

/** 右侧队列条目（用于 BFS 模式）。 */
export interface QueuePairItem {
  nodeId: string;
  val: number;
  sum: number;
}

/** 父指针映射条目（用于 LC 113 BFS 还原路径）。 */
export interface ParentEntry {
  childId: string;
  childLabel: string;
  parentLabel: string;
  active?: boolean;
}

/** 共享 path 容器中的单个格子（用于 LC 113 回溯模式）。 */
export interface SharedPathSlot {
  nodeId: string;
  val: number;
  /** 忘记 pop_back 时，残留自已退出兄弟分支的脏元素标记为 true。 */
  stale?: boolean;
  /** 本步刚 push 或即将 pop 的格子。 */
  fresh?: boolean;
}

export interface PathSumStep {
  phase: PathSumPhase;
  tone: 'accent' | 'success' | 'warning' | 'danger';
  focus: string | null;
  /** 正在推进或刚弹出的有向边。 */
  activeEdge: TreeEdge | null;
  /** 当前活跃路径上的边（实线强调）。 */
  pathEdges: TreeEdge[];
  /** 已走过并退回的边（虚线警告色）。 */
  spentEdges: TreeEdge[];
  /** BFS 命中叶子时沿 parent 指针逆推高亮的边。 */
  traceEdges: TreeEdge[];
  /** 已经访问过的节点。 */
  visited: string[];
  /** 当前位于队列或栈里的节点（虚线圈标出）。 */
  members: string[];
  /** 命中的叶子或路径节点（绿色高亮）。 */
  matchedNodes: string[];
  /** 正在回溯离开的节点（警告色高亮）。 */
  leaving: string | null;
  /** 节点下方显示的辅助值徽标，例如 rem=13 或 sum=20 或 "1->2->"。 */
  nodeNotes: Record<string, string>;
  /** 栈视图（调用栈或显式栈），栈底在前，栈顶在后。 */
  frames: FrameItem[];
  /** 队列视图（队头在前，队尾在后）。 */
  queue: QueuePairItem[];
  /** LC 113 共享 vector<int>& path 的当前内存快照。 */
  sharedPath: SharedPathSlot[] | null;
  /** LC 113 共享 path 的本步动作提示。 */
  sharedPathOp: string | null;
  /** LC 113 BFS 的 parent 哈希表快照。 */
  parentMap: ParentEntry[] | null;
  /** 已收集的答案列表（LC 113 路径数组或 LC 257 字符串路径）。 */
  results: string[];
  /** LC 112 当前布尔结果状态。 */
  boolResult: boolean | null;
  /** 当前步的中文说明，不使用破折号。 */
  description: string;
}

export interface PathSumTrace {
  mode: PathSumMode;
  target: number;
  omitPopBack: boolean;
  nodes: PathTreeNode[];
  edges: TreeEdge[];
  viewBoxWidth: number;
  viewBoxHeight: number;
  steps: PathSumStep[];
}

/** LC 112 示例 1：[5,4,8,11,null,13,4,7,2,null,null,null,1] */
const TREE_112: PathTreeNode[] = [
  { id: 'n0', val: 5, note: '5', x: 270, y: 46, left: 'n1', right: 'n2' },
  { id: 'n1', val: 4, note: '4（左）', x: 148, y: 128, left: 'n3', right: null },
  { id: 'n2', val: 8, note: '8', x: 392, y: 128, left: 'n4', right: 'n5' },
  { id: 'n3', val: 11, note: '11', x: 92, y: 212, left: 'n6', right: 'n7' },
  { id: 'n4', val: 13, note: '13', x: 318, y: 212, left: null, right: null },
  { id: 'n5', val: 4, note: '4（右）', x: 456, y: 212, left: null, right: 'n8' },
  { id: 'n6', val: 7, note: '7', x: 48, y: 296, left: null, right: null },
  { id: 'n7', val: 2, note: '2', x: 144, y: 296, left: null, right: null },
  { id: 'n8', val: 1, note: '1', x: 496, y: 296, left: null, right: null },
];

/** LC 113 示例 1：[5,4,8,11,null,13,4,7,2,null,null,5,1] */
const TREE_113: PathTreeNode[] = [
  { id: 'n0', val: 5, note: '5（根）', x: 266, y: 46, left: 'n1', right: 'n2' },
  { id: 'n1', val: 4, note: '4（左）', x: 144, y: 128, left: 'n3', right: null },
  { id: 'n2', val: 8, note: '8', x: 384, y: 128, left: 'n4', right: 'n5' },
  { id: 'n3', val: 11, note: '11', x: 92, y: 212, left: 'n6', right: 'n7' },
  { id: 'n4', val: 13, note: '13', x: 312, y: 212, left: null, right: null },
  { id: 'n5', val: 4, note: '4（右）', x: 444, y: 212, left: 'n8', right: 'n9' },
  { id: 'n6', val: 7, note: '7', x: 48, y: 296, left: null, right: null },
  { id: 'n7', val: 2, note: '2', x: 140, y: 296, left: null, right: null },
  { id: 'n8', val: 5, note: '5（叶）', x: 398, y: 296, left: null, right: null },
  { id: 'n9', val: 1, note: '1', x: 492, y: 296, left: null, right: null },
];

/** LC 257 示例 1：[1,2,3,null,5] */
const TREE_257: PathTreeNode[] = [
  { id: 'n0', val: 1, note: '1', x: 272, y: 54, left: 'n1', right: 'n2' },
  { id: 'n1', val: 2, note: '2', x: 162, y: 152, left: null, right: 'n3' },
  { id: 'n2', val: 3, note: '3', x: 382, y: 152, left: null, right: null },
  { id: 'n3', val: 5, note: '5', x: 226, y: 250, left: null, right: null },
];

function buildEdges(nodes: PathTreeNode[]): TreeEdge[] {
  const edges: TreeEdge[] = [];
  for (const node of nodes) {
    if (node.left) edges.push([node.id, node.left]);
    if (node.right) edges.push([node.id, node.right]);
  }
  return edges;
}

function makeNodeMap(nodes: PathTreeNode[]): Map<string, PathTreeNode> {
  return new Map(nodes.map((node) => [node.id, node]));
}

function isLeaf(node: PathTreeNode): boolean {
  return node.left === null && node.right === null;
}

function edgesFromIds(ids: string[]): TreeEdge[] {
  const result: TreeEdge[] = [];
  for (let i = 0; i < ids.length - 1; i++) {
    result.push([ids[i], ids[i + 1]]);
  }
  return result;
}

function computeSpentEdges(allEdges: TreeEdge[], visited: Set<string>, currentPathEdges: TreeEdge[]): TreeEdge[] {
  const pathKeys = new Set(currentPathEdges.map(([from, to]) => `${from}>${to}`));
  return allEdges.filter(([from, to]) => visited.has(from) && visited.has(to) && !pathKeys.has(`${from}>${to}`));
}

/** 校验并解析用户输入的 targetSum。 */
export function parseTargetSum(raw: string | number): number {
  const text = String(raw).trim();
  if (!text) {
    throw new Error('请输入目标和 targetSum，范围为 -1000 到 1000 的整数。');
  }
  if (!/^-?\d+$/.test(text)) {
    throw new Error('targetSum 必须是整数，例如 22，26 或 18。');
  }
  const value = Number.parseInt(text, 10);
  if (!Number.isSafeInteger(value) || value < PATH_SUM_LIMITS.minTarget || value > PATH_SUM_LIMITS.maxTarget) {
    throw new Error(`targetSum 需在 ${PATH_SUM_LIMITS.minTarget} 到 ${PATH_SUM_LIMITS.maxTarget} 之间。`);
  }
  return value;
}

/** 生成 LC 112 自顶向下递归步骤快照。 */
function buildRecTrace(target: number): PathSumTrace {
  const nodes = TREE_112;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const stack: { id: string; rem: number }[] = [];
  const nodeNotes: Record<string, string> = {};
  let matchedPath: string[] = [];

  function pushStep(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    leaving: string | null,
    boolResult: boolean | null,
    description: string,
  ) {
    const pathIds = stack.map((item) => item.id);
    const pathEdges = edgesFromIds(pathIds);
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges,
      spentEdges: computeSpentEdges(edges, visited, pathEdges),
      traceEdges: [],
      visited: [...visited],
      members: pathIds,
      matchedNodes: [...matchedPath],
      leaving,
      nodeNotes: { ...nodeNotes },
      frames: stack.map((frame, idx) => ({
        id: `${frame.id}-${idx}`,
        title: `hasPathSum(${map.get(frame.id)!.note}, ${frame.rem})`,
        detail: `rem = ${frame.rem}`,
        tone: idx === stack.length - 1 ? (tone === 'success' ? 'success' : 'accent') : 'normal',
      })),
      queue: [],
      sharedPath: null,
      sharedPathOp: null,
      parentMap: null,
      results: [],
      boolResult,
      description,
    });
  }

  pushStep(
    'start',
    'accent',
    null,
    null,
    null,
    null,
    `准备从根节点 5 出发，初始目标和 targetSum = ${target}。每向下一层就用按值传递的剩余额度减去当前节点值。`,
  );

  function dfs(nodeId: string | null, rem: number, parentId: string | null): boolean {
    if (!nodeId) return false;
    const node = map.get(nodeId)!;
    visited.add(nodeId);
    stack.push({ id: nodeId, rem });
    nodeNotes[nodeId] = `rem=${rem}`;
    const incoming: TreeEdge | null = parentId ? [parentId, nodeId] : null;

    pushStep(
      'enter',
      'accent',
      nodeId,
      incoming,
      null,
      null,
      `进入节点 ${node.note}，本层收到的剩余目标和 rem = ${rem}。`,
    );

    if (isLeaf(node)) {
      const ok = node.val === rem;
      if (ok) {
        matchedPath = stack.map((frame) => frame.id);
        pushStep(
          'match',
          'success',
          nodeId,
          null,
          null,
          true,
          `节点 ${node.note} 是叶子节点，且 val (${node.val}) == rem (${rem})，命中目标！函数直接返回 true，沿调用栈短路向上汇合。`,
        );
        return true;
      }
      pushStep(
        'check',
        'warning',
        nodeId,
        null,
        null,
        null,
        `节点 ${node.note} 是叶子节点，但 val (${node.val}) != rem (${rem})，此路不通，返回 false。`,
      );
      stack.pop();
      pushStep(
        'backtrack',
        'warning',
        parentId,
        null,
        nodeId,
        null,
        `从叶子 ${node.note} 回退到上一层 ${parentId ? map.get(parentId)!.note : '调用方'}，上一层栈帧自己的 rem 原封不动。`,
      );
      return false;
    }

    const nextRem = rem - node.val;
    if (node.left) {
      if (dfs(node.left, nextRem, nodeId)) {
        return true;
      }
    }
    if (node.right) {
      if (dfs(node.right, nextRem, nodeId)) {
        return true;
      }
    }

    stack.pop();
    pushStep(
      'backtrack',
      'warning',
      parentId,
      null,
      nodeId,
      null,
      `节点 ${node.note} 的左右子树都返回 false，本层栈帧退出并向上返回 false。`,
    );
    return false;
  }

  const found = dfs('n0', target, null);
  if (found) {
    const labelPath = matchedPath.map((id) => map.get(id)!.val).join(' -> ');
    pushStep(
      'done',
      'success',
      matchedPath.at(-1) ?? null,
      null,
      null,
      true,
      `搜索提前短路结束，返回 true。找到满足 targetSum = ${target} 的根到叶路径：${labelPath}。`,
    );
  } else {
    pushStep(
      'done',
      'danger',
      null,
      null,
      null,
      false,
      `整棵树所有根到叶路径都已检查完毕，不存在和为 ${target} 的路径，返回 false。`,
    );
  }

  return {
    mode: 'rec',
    target,
    omitPopBack: false,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 352,
    steps,
  };
}

/** 生成 LC 112 BFS 队列步骤快照。 */
function buildBfs112Trace(target: number): PathSumTrace {
  const nodes = TREE_112;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const discovered = new Set<string>();
  const parentOf = new Map<string, string | null>();
  const nodeNotes: Record<string, string> = {};
  const queue: QueuePairItem[] = [];

  function traceBackPath(leafId: string): string[] {
    const path: string[] = [];
    let cur: string | null = leafId;
    while (cur) {
      path.push(cur);
      cur = parentOf.get(cur) ?? null;
    }
    return path.reverse();
  }

  function snapshot(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    matchedNodes: string[],
    boolResult: boolean | null,
    description: string,
  ) {
    const discoveryEdges = edges.filter(([, to]) => discovered.has(to));
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges: matchedNodes.length > 0 ? edgesFromIds(matchedNodes) : discoveryEdges,
      spentEdges: [],
      traceEdges: [],
      visited: [...visited],
      members: queue.map((item) => item.nodeId),
      matchedNodes,
      leaving: null,
      nodeNotes: { ...nodeNotes },
      frames: [],
      queue: queue.map((item) => ({ ...item })),
      sharedPath: null,
      sharedPathOp: null,
      parentMap: null,
      results: [],
      boolResult,
      description,
    });
  }

  discovered.add('n0');
  parentOf.set('n0', null);
  nodeNotes.n0 = 'sum=5';
  queue.push({ nodeId: 'n0', val: 5, sum: 5 });
  snapshot(
    'start',
    'accent',
    'n0',
    null,
    [],
    null,
    `根节点 5 与其累计和打包成二元组 (5, 5) 入队，目标和 targetSum = ${target}。`,
  );

  let foundLeaf: string | null = null;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const node = map.get(cur.nodeId)!;
    visited.add(cur.nodeId);

    if (isLeaf(node) && cur.sum === target) {
      foundLeaf = cur.nodeId;
      const matched = traceBackPath(cur.nodeId);
      snapshot(
        'match',
        'success',
        cur.nodeId,
        null,
        matched,
        true,
        `队头 (${node.note}, ${cur.sum}) 出队。它是叶子节点且累计和等于 ${target}，直接返回 true！`,
      );
      break;
    }

    if (isLeaf(node)) {
      snapshot(
        'dequeue',
        'warning',
        cur.nodeId,
        null,
        [],
        null,
        `队头 (${node.note}, ${cur.sum}) 出队。它是叶子节点，但累计和 ${cur.sum} != ${target}，继续检查队列其余节点。`,
      );
      continue;
    }

    const pushedLabels: string[] = [];
    let lastEdge: TreeEdge | null = null;
    if (node.left) {
      const leftNode = map.get(node.left)!;
      const nextSum = cur.sum + leftNode.val;
      discovered.add(node.left);
      parentOf.set(node.left, cur.nodeId);
      nodeNotes[node.left] = `sum=${nextSum}`;
      queue.push({ nodeId: node.left, val: leftNode.val, sum: nextSum });
      pushedLabels.push(`(${leftNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.left];
    }
    if (node.right) {
      const rightNode = map.get(node.right)!;
      const nextSum = cur.sum + rightNode.val;
      discovered.add(node.right);
      parentOf.set(node.right, cur.nodeId);
      nodeNotes[node.right] = `sum=${nextSum}`;
      queue.push({ nodeId: node.right, val: rightNode.val, sum: nextSum });
      pushedLabels.push(`(${rightNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.right];
    }

    snapshot(
      'enqueue',
      'accent',
      cur.nodeId,
      lastEdge,
      [],
      null,
      `队头 (${node.note}, ${cur.sum}) 出队，不是叶子。把子节点与新累计和 ${pushedLabels.join('，')} 依次排入队尾。`,
    );
  }

  if (foundLeaf) {
    const matched = traceBackPath(foundLeaf);
    snapshot(
      'done',
      'success',
      foundLeaf,
      null,
      matched,
      true,
      `BFS 提前结束并返回 true。命中的根到叶路径为 ${matched.map((id) => map.get(id)!.val).join(' -> ')}，总和 ${target}。`,
    );
  } else {
    snapshot(
      'done',
      'danger',
      null,
      null,
      [],
      false,
      `队列已清空，没有找到累计和等于 ${target} 的叶子节点，返回 false。`,
    );
  }

  return {
    mode: 'bfs',
    target,
    omitPopBack: false,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 352,
    steps,
  };
}

/** 生成 LC 112 迭代 DFS 显式栈步骤快照（与文章中先压左再压右的代码完全一致）。 */
function buildDfsIter112Trace(target: number): PathSumTrace {
  const nodes = TREE_112;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const discovered = new Set<string>();
  const parentOf = new Map<string, string | null>();
  const nodeNotes: Record<string, string> = {};
  const stack: QueuePairItem[] = [];

  function traceBackPath(leafId: string): string[] {
    const path: string[] = [];
    let cur: string | null = leafId;
    while (cur) {
      path.push(cur);
      cur = parentOf.get(cur) ?? null;
    }
    return path.reverse();
  }

  function snapshot(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    matchedNodes: string[],
    boolResult: boolean | null,
    description: string,
  ) {
    const currentPath = focus ? traceBackPath(focus) : [];
    const currentPathEdges = matchedNodes.length > 0 ? edgesFromIds(matchedNodes) : edgesFromIds(currentPath);
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges: currentPathEdges,
      spentEdges: computeSpentEdges(edges, visited, currentPathEdges),
      traceEdges: [],
      visited: [...visited],
      members: stack.map((item) => item.nodeId),
      matchedNodes,
      leaving: null,
      nodeNotes: { ...nodeNotes },
      frames: stack.map((item, idx) => ({
        id: `${item.nodeId}-${idx}`,
        title: `(${map.get(item.nodeId)!.note}, ${item.sum})`,
        detail: `sum = ${item.sum}`,
        tone: idx === stack.length - 1 ? 'accent' : 'normal',
      })),
      queue: [],
      sharedPath: null,
      sharedPathOp: null,
      parentMap: null,
      results: [],
      boolResult,
      description,
    });
  }

  discovered.add('n0');
  parentOf.set('n0', null);
  nodeNotes.n0 = 'sum=5';
  stack.push({ nodeId: 'n0', val: 5, sum: 5 });
  snapshot(
    'start',
    'accent',
    'n0',
    null,
    [],
    null,
    `根节点与初始和 (5, 5) 压入显式栈，目标和 targetSum = ${target}。注意容器从队列换成栈后，每次改为弹出栈顶。`,
  );

  let foundLeaf: string | null = null;
  while (stack.length > 0) {
    const cur = stack.pop()!;
    const node = map.get(cur.nodeId)!;
    visited.add(cur.nodeId);

    if (isLeaf(node) && cur.sum === target) {
      foundLeaf = cur.nodeId;
      const matched = traceBackPath(cur.nodeId);
      snapshot(
        'match',
        'success',
        cur.nodeId,
        null,
        matched,
        true,
        `弹出栈顶 (${node.note}, ${cur.sum})。它是叶子节点且累计和刚好等于 ${target}，直接返回 true！`,
      );
      break;
    }

    if (isLeaf(node)) {
      snapshot(
        'pop',
        'warning',
        cur.nodeId,
        null,
        [],
        null,
        `弹出栈顶 (${node.note}, ${cur.sum})。它是叶子节点但 ${cur.sum} != ${target}，继续弹出下一个待探分支。`,
      );
      continue;
    }

    const pushedLabels: string[] = [];
    let lastEdge: TreeEdge | null = null;
    // 与文章 C++ / Java 代码保持一致：先压左孩子，再压右孩子，因此出栈时会先深入右子树。
    if (node.left) {
      const leftNode = map.get(node.left)!;
      const nextSum = cur.sum + leftNode.val;
      discovered.add(node.left);
      parentOf.set(node.left, cur.nodeId);
      nodeNotes[node.left] = `sum=${nextSum}`;
      stack.push({ nodeId: node.left, val: leftNode.val, sum: nextSum });
      pushedLabels.push(`(${leftNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.left];
    }
    if (node.right) {
      const rightNode = map.get(node.right)!;
      const nextSum = cur.sum + rightNode.val;
      discovered.add(node.right);
      parentOf.set(node.right, cur.nodeId);
      nodeNotes[node.right] = `sum=${nextSum}`;
      stack.push({ nodeId: node.right, val: rightNode.val, sum: nextSum });
      pushedLabels.push(`(${rightNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.right];
    }

    snapshot(
      'push',
      'accent',
      cur.nodeId,
      lastEdge,
      [],
      null,
      `弹出栈顶 (${node.note}, ${cur.sum})，把子节点 ${pushedLabels.join('，')} 依次压栈。因为后进先出，后压入的节点站上栈顶，下一步会立刻深入它。`,
    );
  }

  if (foundLeaf) {
    const matched = traceBackPath(foundLeaf);
    snapshot(
      'done',
      'success',
      foundLeaf,
      null,
      matched,
      true,
      `迭代 DFS 提前返回 true。命中路径为 ${matched.map((id) => map.get(id)!.val).join(' -> ')}，总和 ${target}。`,
    );
  } else {
    snapshot(
      'done',
      'danger',
      null,
      null,
      [],
      false,
      `显式栈已清空，整棵树不存在和为 ${target} 的根到叶路径，返回 false。`,
    );
  }

  return {
    mode: 'dfs-iter',
    target,
    omitPopBack: false,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 352,
    steps,
  };
}

/** 生成 LC 113 BFS + parent 哈希表还原路径步骤快照。 */
function buildBfsParent113Trace(target: number): PathSumTrace {
  const nodes = TREE_113;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const discovered = new Set<string>();
  const parentOf = new Map<string, string | null>();
  const parentOrder: string[] = [];
  const nodeNotes: Record<string, string> = {};
  const queue: QueuePairItem[] = [];
  const results: string[] = [];
  const matchedLeaves = new Set<string>();

  function buildParentEntries(activeIds: Set<string>): ParentEntry[] {
    return parentOrder.map((childId) => {
      const parentId = parentOf.get(childId) ?? null;
      return {
        childId,
        childLabel: map.get(childId)!.note,
        parentLabel: parentId ? map.get(parentId)!.note : 'null',
        active: activeIds.has(childId),
      };
    });
  }

  function snapshot(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    traceEdges: TreeEdge[],
    activeParents: Set<string>,
    matchedNodes: string[],
    description: string,
  ) {
    const discoveryEdges = edges.filter(([, to]) => discovered.has(to));
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges: discoveryEdges,
      spentEdges: [],
      traceEdges,
      visited: [...visited],
      members: queue.map((item) => item.nodeId),
      matchedNodes,
      leaving: null,
      nodeNotes: { ...nodeNotes },
      frames: [],
      queue: queue.map((item) => ({ ...item })),
      sharedPath: null,
      sharedPathOp: null,
      parentMap: buildParentEntries(activeParents),
      results: [...results],
      boolResult: null,
      description,
    });
  }

  discovered.add('n0');
  parentOf.set('n0', null);
  parentOrder.push('n0');
  nodeNotes.n0 = 'sum=5';
  queue.push({ nodeId: 'n0', val: 5, sum: 5 });

  snapshot(
    'start',
    'accent',
    'n0',
    null,
    [],
    new Set(['n0']),
    [],
    `根节点 5 入队，记下 parent[5] = null。队列里只存 (节点, 累计和)，不复制整条路径，等命中叶子再靠 parent 表逆推。`,
  );

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const node = map.get(cur.nodeId)!;
    visited.add(cur.nodeId);

    if (isLeaf(node)) {
      if (cur.sum === target) {
        matchedLeaves.add(cur.nodeId);
        const chain: string[] = [];
        const activeParents = new Set<string>();
        const reverseEdges: TreeEdge[] = [];
        let walker: string | null = cur.nodeId;
        while (walker) {
          chain.push(walker);
          activeParents.add(walker);
          const up: string | null = parentOf.get(walker) ?? null;
          if (up) reverseEdges.push([walker, up]);
          walker = up;
        }
        const reversedVals = [...chain].reverse().map((id) => map.get(id)!.val);
        const rawVals = chain.map((id) => map.get(id)!.val);
        results.push(`[${reversedVals.join(', ')}]`);

        snapshot(
          'reconstruct',
          'success',
          cur.nodeId,
          null,
          reverseEdges,
          activeParents,
          chain,
          `叶子 ${node.note} 累计和等于 ${target}！顺着 parent 指针向上摸出 [${rawVals.join(', ')}]，反转后得到 [${reversedVals.join(', ')}] 加入结果集，继续扫描其余节点。`,
        );
      } else {
        snapshot(
          'dequeue',
          'warning',
          cur.nodeId,
          null,
          [],
          new Set(),
          [...matchedLeaves],
          `叶子 ${node.note} 出队，累计和为 ${cur.sum} != ${target}，不满足条件，无需还原路径。`,
        );
      }
      continue;
    }

    const pushedLabels: string[] = [];
    const newlyLinked = new Set<string>();
    let lastEdge: TreeEdge | null = null;
    if (node.left) {
      const leftNode = map.get(node.left)!;
      const nextSum = cur.sum + leftNode.val;
      discovered.add(node.left);
      parentOf.set(node.left, cur.nodeId);
      parentOrder.push(node.left);
      newlyLinked.add(node.left);
      nodeNotes[node.left] = `sum=${nextSum}`;
      queue.push({ nodeId: node.left, val: leftNode.val, sum: nextSum });
      pushedLabels.push(`(${leftNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.left];
    }
    if (node.right) {
      const rightNode = map.get(node.right)!;
      const nextSum = cur.sum + rightNode.val;
      discovered.add(node.right);
      parentOf.set(node.right, cur.nodeId);
      parentOrder.push(node.right);
      newlyLinked.add(node.right);
      nodeNotes[node.right] = `sum=${nextSum}`;
      queue.push({ nodeId: node.right, val: rightNode.val, sum: nextSum });
      pushedLabels.push(`(${rightNode.note}, ${nextSum})`);
      lastEdge = [cur.nodeId, node.right];
    }

    snapshot(
      'enqueue',
      'accent',
      cur.nodeId,
      lastEdge,
      [],
      newlyLinked,
      [...matchedLeaves],
      `队头 (${node.note}, ${cur.sum}) 出队，登记子节点父指针并把 ${pushedLabels.join('，')} 压入队尾。`,
    );
  }

  snapshot(
    'done',
    results.length > 0 ? 'success' : 'warning',
    null,
    null,
    [],
    new Set(),
    [...matchedLeaves],
    results.length > 0
      ? `BFS 扫完整棵树，共还原出 ${results.length} 条总和为 ${target} 的路径：${results.join('，')}。`
      : `BFS 扫完整棵树，没有路径总和等于 ${target}，返回空列表 []。`,
  );

  return {
    mode: 'bfs-parent',
    target,
    omitPopBack: false,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 352,
    steps,
  };
}

/** 生成 LC 113 DFS 回溯步骤快照（支持切换“忘记 pop_back”故障演示）。 */
function buildBacktrack113Trace(target: number, omitPopBack: boolean): PathSumTrace {
  const nodes = TREE_113;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const callStack: { id: string; remAfter: number }[] = [];
  const sharedPath: SharedPathSlot[] = [];
  const nodeNotes: Record<string, string> = {};
  const results: string[] = [];

  function snapshot(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    leaving: string | null,
    matchedNodes: string[],
    sharedPathOp: string | null,
    description: string,
  ) {
    const activeIds = callStack.map((frame) => frame.id);
    const activeSet = new Set(activeIds);
    const pathEdges = edgesFromIds(activeIds);
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges,
      spentEdges: computeSpentEdges(edges, visited, pathEdges),
      traceEdges: [],
      visited: [...visited],
      members: activeIds,
      matchedNodes,
      leaving,
      nodeNotes: { ...nodeNotes },
      frames: callStack.map((frame, idx) => ({
        id: `${frame.id}-${idx}`,
        title: `dfs(${map.get(frame.id)!.note}, rem=${frame.remAfter})`,
        detail: 'rem 按值独立',
        payload: 'path -> 共享 0x7f10',
        tone: idx === callStack.length - 1 ? (tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'accent') : 'normal',
      })),
      queue: [],
      sharedPath: sharedPath.map((slot, idx) => ({
        ...slot,
        stale: !activeSet.has(slot.nodeId),
        fresh: idx === sharedPath.length - 1 && (phase === 'enter' || phase === 'bug'),
      })),
      sharedPathOp,
      parentMap: null,
      results: [...results],
      boolResult: null,
      description,
    });
  }

  snapshot(
    'start',
    omitPopBack ? 'danger' : 'accent',
    null,
    null,
    null,
    [],
    '初始 []',
    omitPopBack
      ? `演示“漏写 path.pop_back()”的后果：所有递归栈帧依然通过 & 共享同一块 vector 内存，但离开节点时不再弹出尾部元素。`
      : `所有递归栈帧通过 vector<int>& path 共享同一块内存（地址 0x7f10），而 int targetSum 按值传递各存一份。目标和 targetSum = ${target}。`,
  );

  function dfs(nodeId: string | null, rem: number, parentId: string | null) {
    if (!nodeId) return;
    const node = map.get(nodeId)!;
    visited.add(nodeId);
    const remAfter = rem - node.val;
    callStack.push({ id: nodeId, remAfter });
    sharedPath.push({ nodeId, val: node.val });
    nodeNotes[nodeId] = `rem=${remAfter}`;
    const incoming: TreeEdge | null = parentId ? [parentId, nodeId] : null;
    const activeSet = new Set(callStack.map((frame) => frame.id));
    const hasStale = sharedPath.some((slot) => !activeSet.has(slot.nodeId));

    snapshot(
      hasStale ? 'bug' : 'enter',
      hasStale ? 'danger' : 'accent',
      nodeId,
      incoming,
      null,
      [],
      `push_back(${node.val})`,
      hasStale
        ? `进入节点 ${node.note} 并 push_back(${node.val})。注意共享 path 里还赖着早已退出的脏元素，变成了 [${sharedPath.map((s) => s.val).join(', ')}]！`
        : `进入节点 ${node.note}：共享 path.push_back(${node.val})，局部副本 targetSum 减为 ${remAfter}。`,
    );

    if (isLeaf(node) && remAfter === 0) {
      const captured = `[${sharedPath.map((s) => s.val).join(', ')}]`;
      results.push(captured);
      snapshot(
        hasStale ? 'bug' : 'match',
        hasStale ? 'danger' : 'success',
        nodeId,
        null,
        null,
        callStack.map((frame) => frame.id),
        'res.push_back(path)',
        hasStale
          ? `叶子 ${node.note} 满足 targetSum == 0，但 res.push_back(path) 把被污染的脏数组 ${captured} 整个拷贝进了结果集！`
          : `叶子 ${node.note} 满足 targetSum == 0！执行 res.push_back(path) 拷贝当前快照 ${captured} 存入结果集。`,
      );
    }

    dfs(node.left, remAfter, nodeId);
    dfs(node.right, remAfter, nodeId);

    callStack.pop();
    if (omitPopBack) {
      snapshot(
        'bug',
        'danger',
        parentId,
        null,
        nodeId,
        [],
        '缺少 pop_back()！',
        `离开节点 ${node.note}，栈帧销毁（rem 自动回退），但因为没写 pop_back()，${node.val} 依然赖在共享 path 尾巴上污染后续分支！`,
      );
    } else {
      sharedPath.pop();
      snapshot(
        'backtrack',
        'warning',
        parentId,
        null,
        nodeId,
        [],
        `pop_back() 移除 ${node.val}`,
        `节点 ${node.note} 左右子树全部探完，执行 path.pop_back() 撤销 ${node.val}，把共享容器恢复成父层干净状态 [${sharedPath.map((s) => s.val).join(', ')}]。`,
      );
    }
  }

  dfs('n0', target, null);

  if (omitPopBack) {
    snapshot(
      'done',
      'danger',
      null,
      null,
      null,
      [],
      `结束残留 [${sharedPath.map((s) => s.val).join(', ')}]`,
      results.length > 0
        ? `搜索结束。因为漏写 pop_back()，共享 path 一路滚雪球，结果集收进去了脏路径：${results.join('，')}。`
        : `搜索结束。虽然没命中目标和 ${target}，但共享 path 堆满了整棵树全部节点，彻底串味。`,
    );
  } else {
    snapshot(
      'done',
      results.length > 0 ? 'success' : 'warning',
      null,
      null,
      null,
      [],
      '回溯完毕，path 归空 []',
      results.length > 0
        ? `整棵树搜完，共享 path 干净归空 []，收集到全部 ${results.length} 条合法路径：${results.join('，')}。`
        : `整棵树搜完，不存在总和为 ${target} 的路径，返回空列表 []。`,
    );
  }

  return {
    mode: 'backtrack',
    target,
    omitPopBack,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 352,
    steps,
  };
}

/** 生成 LC 257 二叉树的所有路径（值拷贝对照）步骤快照。 */
function buildCopy257Trace(): PathSumTrace {
  const nodes = TREE_257;
  const edges = buildEdges(nodes);
  const map = makeNodeMap(nodes);
  const steps: PathSumStep[] = [];
  const visited = new Set<string>();
  const callStack: { id: string; copyId: number; pathStr: string }[] = [];
  const nodeNotes: Record<string, string> = {};
  const results: string[] = [];
  let copySeq = 0;

  function snapshot(
    phase: PathSumPhase,
    tone: PathSumStep['tone'],
    focus: string | null,
    activeEdge: TreeEdge | null,
    leaving: string | null,
    matchedNodes: string[],
    description: string,
  ) {
    const activeIds = callStack.map((frame) => frame.id);
    const pathEdges = edgesFromIds(activeIds);
    steps.push({
      phase,
      tone,
      focus,
      activeEdge,
      pathEdges,
      spentEdges: computeSpentEdges(edges, visited, pathEdges),
      traceEdges: [],
      visited: [...visited],
      members: activeIds,
      matchedNodes,
      leaving,
      nodeNotes: { ...nodeNotes },
      frames: callStack.map((frame, idx) => ({
        id: `${frame.id}-${frame.copyId}`,
        title: `dfs(${map.get(frame.id)!.note})`,
        detail: `独立副本 #${frame.copyId}`,
        payload: `"${frame.pathStr}"`,
        tone: idx === callStack.length - 1 ? (tone === 'success' ? 'success' : 'accent') : 'normal',
      })),
      queue: [],
      sharedPath: null,
      sharedPathOp: null,
      parentMap: null,
      results: [...results],
      boolResult: null,
      description,
    });
  }

  snapshot(
    'start',
    'accent',
    null,
    null,
    null,
    [],
    '观察函数签名 void dfs(TreeNode* root, string path, vector<string>& paths)：path 没有 &，每次递归都会拷贝一份全新的字符串。',
  );

  function dfs(nodeId: string | null, incomingPath: string, parentId: string | null) {
    if (!nodeId) return;
    const node = map.get(nodeId)!;
    visited.add(nodeId);
    copySeq += 1;
    const myCopyId = copySeq;
    let localPath = incomingPath + String(node.val);
    const incoming: TreeEdge | null = parentId ? [parentId, nodeId] : null;

    if (isLeaf(node)) {
      callStack.push({ id: nodeId, copyId: myCopyId, pathStr: localPath });
      nodeNotes[nodeId] = `"${localPath}"`;
      results.push(`"${localPath}"`);
      snapshot(
        'match',
        'success',
        nodeId,
        incoming,
        null,
        callStack.map((frame) => frame.id),
        `进入叶子 ${node.note}，在自己的独立副本 #${myCopyId} 上拼出 "${localPath}"，通过引用 &paths 存入结果集。`,
      );
      callStack.pop();
      const parentFrame = callStack.at(-1);
      snapshot(
        'backtrack',
        'warning',
        parentId,
        null,
        nodeId,
        [],
        parentFrame
          ? `叶子 ${node.note} 返回，副本 #${myCopyId} 随栈帧自动销毁。回到节点 ${map.get(parentFrame.id)!.note}，它的副本 #${parentFrame.copyId} 依然是 "${parentFrame.pathStr}"，毫发无损！`
          : `叶子 ${node.note} 返回，副本 #${myCopyId} 自动销毁。`,
      );
      return;
    }

    localPath += '->';
    callStack.push({ id: nodeId, copyId: myCopyId, pathStr: localPath });
    nodeNotes[nodeId] = `"${localPath}"`;
    snapshot(
      'enter',
      'accent',
      nodeId,
      incoming,
      null,
      [],
      `进入非叶节点 ${node.note}，新拷贝的局部副本 #${myCopyId} 拼接成 "${localPath}"。接下来传给左右子树时，各自都会再复制一份。`,
    );

    if (node.left) dfs(node.left, localPath, nodeId);
    if (node.right) dfs(node.right, localPath, nodeId);

    callStack.pop();
    const parentFrame = callStack.at(-1);
    snapshot(
      'backtrack',
      'warning',
      parentId,
      null,
      nodeId,
      [],
      parentFrame
        ? `节点 ${node.note} 探完返回，副本 #${myCopyId} 销毁。父帧 ${map.get(parentFrame.id)!.note} 的副本 #${parentFrame.copyId} 仍是 "${parentFrame.pathStr}"，无需任何 pop_back！`
        : `根节点 ${node.note} 探完返回，副本 #${myCopyId} 销毁，整个过程没有写过一行撤销代码。`,
    );
  }

  dfs('n0', '', null);

  snapshot(
    'done',
    'success',
    null,
    null,
    null,
    [],
    `全部路径收集完成：${results.join('，')}。按值拷贝省掉了手动回溯，但代价是每层递归都在复制前缀字符串。`,
  );

  return {
    mode: 'copy-257',
    target: 0,
    omitPopBack: false,
    nodes,
    edges,
    viewBoxWidth: 544,
    viewBoxHeight: 316,
    steps,
  };
}

/** 统一入口：根据模式，目标和与故障开关预生成全部不可变快照。 */
export function createPathSumTrace(
  mode: PathSumMode,
  rawTarget: string | number = PATH_SUM_LIMITS.defaultTarget,
  omitPopBack = false,
): PathSumTrace {
  if (mode === 'copy-257') {
    return buildCopy257Trace();
  }
  const target = parseTargetSum(rawTarget);
  switch (mode) {
    case 'rec':
      return buildRecTrace(target);
    case 'bfs':
      return buildBfs112Trace(target);
    case 'dfs-iter':
      return buildDfsIter112Trace(target);
    case 'bfs-parent':
      return buildBfsParent113Trace(target);
    case 'backtrack':
      return buildBacktrack113Trace(target, omitPopBack);
  }
}
