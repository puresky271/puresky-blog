export type MinStackMode = 'sync' | 'compressed' | 'diff' | 'inline';

export const MIN_STACK_MODES = ['sync', 'compressed', 'diff', 'inline'] as const;

export const MIN_STACK_MODE_INFO: Record<
  MinStackMode,
  { label: string; shortLabel: string; subtitle: string; primaryTitle: string; auxTitle: string | null }
> = {
  sync: {
    label: '同步辅助栈',
    shortLabel: '同步辅助栈',
    subtitle: '双栈等高，每层记录前缀最小值',
    primaryTitle: 'dataStack',
    auxTitle: 'minStack',
  },
  compressed: {
    label: '压缩辅助栈',
    shortLabel: '压缩辅助栈',
    subtitle: '仅在 val <= top 时压入辅助栈',
    primaryTitle: 'dataStack',
    auxTitle: 'minStack',
  },
  diff: {
    label: '单栈差值编码',
    shortLabel: '单栈差值',
    subtitle: '单栈存 diff = val - oldMin，负值暗藏旧最小值',
    primaryTitle: 'diffStack',
    auxTitle: null,
  },
  inline: {
    label: '单栈内联备份',
    shortLabel: '单栈内联',
    subtitle: '刷新最小值前把旧 minVal 垫在脚下',
    primaryTitle: 'st（含备份槽）',
    auxTitle: null,
  },
};

export const MIN_STACK_DEFAULT_OPS: Record<MinStackMode, string> = {
  sync: 'push(-2) push(0) push(-2) push(-3) getMin pop top getMin pop pop getMin',
  compressed: 'push(-2) push(0) push(-2) push(-3) getMin pop top getMin pop pop getMin',
  diff: 'push(-2) push(0) push(-3) getMin pop top getMin',
  inline: 'push(-2) push(0) push(-3) getMin pop top getMin',
};

export const MIN_STACK_LIMITS = {
  maxOps: 18,
  maxInputLength: 180,
  minValue: -2147483648,
  maxValue: 2147483647,
} as const;

export type MinStackOp =
  | { kind: 'push'; value: number; label: string }
  | { kind: 'pop' | 'top' | 'getMin'; label: string };

export type MinStackPhase = 'start' | 'push' | 'pop' | 'top' | 'getMin' | 'done';

export interface StackSlot {
  /** 格子里显示的文本。 */
  value: string;
  /** 格子语义角色，除颜色外同时驱动徽标文字。 */
  kind: 'normal' | 'min' | 'backup' | 'neg-diff' | 'pos-diff';
  /** 紧贴在数值旁的非颜色语义标签。 */
  tag?: string;
  /** 当前步刚写入或刚读取的高亮槽位。 */
  active?: boolean;
}

export interface ActionRow {
  label: string;
  value: string;
  tone?: 'accent' | 'success' | 'warning' | 'danger';
}

export interface MinStackStep {
  phase: MinStackPhase;
  opIndex: number | null;
  processed: number;
  primaryStack: StackSlot[];
  auxStack: StackSlot[] | null;
  /** 单栈模式下的 minVal 寄存器，双栈模式下为当前全局最小值。 */
  minVal: string;
  /** 逻辑元素个数（内联备份模式中不含备份槽）。 */
  logicalSize: number;
  /** 实际占用槽位总数（含辅助栈或备份槽）。 */
  physicalSlots: number;
  formula: string | null;
  actionRows: ActionRow[];
  tone: 'accent' | 'success' | 'warning' | 'danger';
  description: string;
}

export interface MinStackTrace {
  mode: MinStackMode;
  ops: MinStackOp[];
  steps: MinStackStep[];
}

const INT32_MAX = 2147483647;
const INT32_MIN = -2147483648;

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function parseValue(raw: string): number {
  if (!/^-?\d+$/.test(raw)) {
    throw new Error(`无法识别的整数 ${raw}，请填写 32 位有符号整数。`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < MIN_STACK_LIMITS.minValue || value > MIN_STACK_LIMITS.maxValue) {
    throw new Error(`整数 ${raw} 超出 32 位有符号整数范围（-2147483648 到 2147483647）。`);
  }
  return value;
}

/** 解析操作序列，支持 push(-2) / -2 / pop / top / getMin / min，对智能引号做容错。 */
export function parseMinStackOps(input: string): MinStackOp[] {
  const normalized = input
    .replace(/[“”‘’"'`]/g, ' ')
    .replace(/[,，;；]/g, ' ')
    .trim();
  if (!normalized) throw new Error('请至少输入一个操作，例如 push(-2) push(0) push(-3) getMin pop。');
  if (normalized.length > MIN_STACK_LIMITS.maxInputLength) {
    throw new Error(`操作序列过长，最多 ${MIN_STACK_LIMITS.maxInputLength} 个字符。`);
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length > MIN_STACK_LIMITS.maxOps) {
    throw new Error(`最多支持 ${MIN_STACK_LIMITS.maxOps} 个操作步骤。`);
  }

  const ops: MinStackOp[] = [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower === 'pop' || lower === 'pop()') {
      ops.push({ kind: 'pop', label: 'pop' });
      continue;
    }
    if (lower === 'top' || lower === 'top()') {
      ops.push({ kind: 'top', label: 'top' });
      continue;
    }
    if (lower === 'min' || lower === 'getmin' || lower === 'getmin()') {
      ops.push({ kind: 'getMin', label: 'getMin' });
      continue;
    }
    const pushMatch = /^push\(\s*(-?\d+)\s*\)$/i.exec(token);
    if (pushMatch) {
      const value = parseValue(pushMatch[1]);
      ops.push({ kind: 'push', value, label: `push(${value})` });
      continue;
    }
    if (/^-?\d+$/.test(token)) {
      const value = parseValue(token);
      ops.push({ kind: 'push', value, label: `push(${value})` });
      continue;
    }
    throw new Error(`无法识别的操作 ${token}，可用 push(x)，pop，top，getMin 或直接写整数。`);
  }

  return ops;
}

function buildSyncOrCompressed(mode: 'sync' | 'compressed', ops: MinStackOp[]): MinStackStep[] {
  const steps: MinStackStep[] = [];
  const data: number[] = [];
  const mins: number[] = [];

  const toPrimary = (highlightTop = false): StackSlot[] =>
    data.map((v, i) => ({
      value: String(v),
      kind: 'normal',
      active: highlightTop && i === data.length - 1,
    }));

  const toAux = (highlightTop = false): StackSlot[] =>
    mins.map((v, i) => ({
      value: String(v),
      kind: 'min',
      tag: i === mins.length - 1 ? '最小' : undefined,
      active: highlightTop && i === mins.length - 1,
    }));

  steps.push({
    phase: 'start',
    opIndex: null,
    processed: 0,
    primaryStack: [],
    auxStack: [],
    minVal: '空',
    logicalSize: 0,
    physicalSlots: 0,
    formula: null,
    actionRows: [],
    tone: 'accent',
    description:
      mode === 'sync'
        ? '同步辅助栈准备就绪：每次 push 两栈同步增长，minStack 栈顶永远记录截至当前层的前缀最小值。'
        : '压缩辅助栈准备就绪：仅当新元素小于等于 minStack 栈顶时才压入辅助栈，省掉非极值的重复快照。',
  });

  ops.forEach((op, index) => {
    if (op.kind === 'push') {
      const x = op.value;
      data.push(x);
      let pushedAux = false;
      let formula: string;
      let description: string;
      let tone: MinStackStep['tone'] = 'accent';

      if (mode === 'sync') {
        const prevMin = mins.length > 0 ? mins[mins.length - 1] : null;
        const nextMin = prevMin === null ? x : Math.min(x, prevMin);
        mins.push(nextMin);
        pushedAux = true;
        formula = prevMin === null ? `minStack.push(${x})` : `min(${prevMin}, ${x}) = ${nextMin}`;
        if (prevMin !== null && x < prevMin) tone = 'warning';
        description =
          prevMin === null
            ? `压入首个元素 ${x}，两个栈同时压入 ${x}，当前最小值确立为 ${x}。`
            : x < prevMin
              ? `主栈压入 ${x}，比旧最小值 ${prevMin} 更小，辅助栈同步压入新最小值 ${nextMin}。`
              : `主栈压入 ${x}，未打破旧最小值 ${prevMin}，辅助栈依然同步抄写一份 ${nextMin} 维持两栈等高。`;
      } else {
        const prevMin = mins.length > 0 ? mins[mins.length - 1] : null;
        if (prevMin === null || x <= prevMin) {
          mins.push(x);
          pushedAux = true;
          formula = prevMin === null ? `空栈 -> 压入 ${x}` : `${x} <= ${prevMin} -> 压入 ${x}`;
          tone = prevMin !== null && x === prevMin ? 'warning' : 'accent';
          description =
            prevMin === null
              ? `主栈压入首个元素 ${x}，辅助栈为空，同步压入 ${x}。`
              : x === prevMin
                ? `主栈压入重复最小值 ${x}。因为满足 ${x} <= ${prevMin}，辅助栈也必须压入一个 ${x}，否则将来弹栈时会漏掉底层的同值最小值。`
                : `主栈压入 ${x}，满足 ${x} <= ${prevMin}，刷新当前最小值并压入辅助栈。`;
        } else {
          formula = `${x} > ${prevMin} -> 辅助栈不动`;
          description = `主栈压入 ${x}。由于 ${x} 大于当前最小值 ${prevMin}，它无法改变前缀最小值，辅助栈跳过写入，省下一格空间。`;
        }
      }

      steps.push({
        phase: 'push',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(true),
        auxStack: toAux(pushedAux),
        minVal: String(mins[mins.length - 1]),
        logicalSize: data.length,
        physicalSlots: data.length + mins.length,
        formula,
        actionRows: [
          { label: '执行操作', value: op.label, tone: 'accent' },
          { label: '辅助栈动作', value: pushedAux ? `压入 ${mins[mins.length - 1]}` : '跳过写入', tone: pushedAux ? 'warning' : undefined },
          { label: '当前最小值', value: String(mins[mins.length - 1]), tone: 'success' },
        ],
        tone,
        description,
      });
      return;
    }

    if (data.length === 0) {
      throw new Error(`第 ${index + 1} 步执行 ${op.label} 时栈为空，请先 push 元素。`);
    }

    if (op.kind === 'pop') {
      const removed = data.pop()!;
      let poppedAux = false;
      if (mode === 'sync') {
        mins.pop();
        poppedAux = true;
      } else if (removed === mins[mins.length - 1]) {
        mins.pop();
        poppedAux = true;
      }
      const nextMin = mins.length > 0 ? String(mins[mins.length - 1]) : '空';
      const formula =
        mode === 'sync'
          ? `两栈同步 pop()，新最小值 = ${nextMin}`
          : poppedAux
            ? `removed(${removed}) == minTop -> 辅助栈同步弹出`
            : `removed(${removed}) != minTop(${nextMin}) -> 辅助栈不动`;
      const description =
        mode === 'sync'
          ? `主栈弹出 ${removed}，辅助栈无条件同步弹出顶层快照，新栈顶直接露出上一层的历史最小值 ${nextMin}。`
          : poppedAux
            ? `主栈弹出 ${removed}，恰好等于辅助栈栈顶，辅助栈同步弹出，当前最小值瞬间回退到 ${nextMin}。`
            : `主栈弹出 ${removed}，它不等于当前最小值 ${nextMin}，辅助栈纹丝不动。`;

      steps.push({
        phase: 'pop',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(false),
        auxStack: toAux(poppedAux && mins.length > 0),
        minVal: nextMin,
        logicalSize: data.length,
        physicalSlots: data.length + mins.length,
        formula,
        actionRows: [
          { label: '弹出主栈', value: String(removed), tone: 'danger' },
          { label: '辅助栈动作', value: poppedAux ? '同步弹出' : '保持不变', tone: poppedAux ? 'warning' : undefined },
          { label: '回退后最小值', value: nextMin, tone: 'success' },
        ],
        tone: poppedAux ? 'warning' : 'accent',
        description,
      });
      return;
    }

    if (op.kind === 'top') {
      const topVal = data[data.length - 1];
      steps.push({
        phase: 'top',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(true),
        auxStack: toAux(false),
        minVal: String(mins[mins.length - 1]),
        logicalSize: data.length,
        physicalSlots: data.length + mins.length,
        formula: `top() = ${topVal}`,
        actionRows: [
          { label: '读取栈顶', value: String(topVal), tone: 'accent' },
          { label: '当前最小值', value: String(mins[mins.length - 1]), tone: 'success' },
        ],
        tone: 'accent',
        description: `执行 top()，直接 O(1) 读取主栈栈顶元素 ${topVal}，两栈结构不变。`,
      });
      return;
    }

    const curMin = mins[mins.length - 1];
    steps.push({
      phase: 'getMin',
      opIndex: index,
      processed: index + 1,
      primaryStack: toPrimary(false),
      auxStack: toAux(true),
      minVal: String(curMin),
      logicalSize: data.length,
      physicalSlots: data.length + mins.length,
      formula: `getMin() = ${curMin}`,
      actionRows: [
        { label: '辅助栈栈顶', value: String(curMin), tone: 'success' },
        { label: '查询耗时', value: 'O(1)', tone: 'accent' },
      ],
      tone: 'success',
      description: `执行 getMin()，直接 O(1) 读取辅助栈栈顶，得到当前栈内最小值 ${curMin}。`,
    });
  });

  steps.push({
    phase: 'done',
    opIndex: null,
    processed: ops.length,
    primaryStack: toPrimary(false),
    auxStack: toAux(false),
    minVal: mins.length > 0 ? String(mins[mins.length - 1]) : '空',
    logicalSize: data.length,
    physicalSlots: data.length + mins.length,
    formula: `主栈 ${data.length} 格，辅助栈 ${mins.length} 格`,
    actionRows: [
      { label: '逻辑元素数', value: String(data.length) },
      { label: '实际总槽位', value: `${data.length + mins.length} 格`, tone: 'accent' },
      { label: '最终最小值', value: mins.length > 0 ? String(mins[mins.length - 1]) : '空', tone: 'success' },
    ],
    tone: 'success',
    description:
      mode === 'sync'
        ? `全部 ${ops.length} 步演示完成。同步辅助栈始终与主栈等高，最终各自保留 ${data.length} 格。`
        : `全部 ${ops.length} 步演示完成。压缩辅助栈最终只占 ${mins.length} 格（主栈 ${data.length} 格）。`,
  });

  return steps;
}

function buildDiff(ops: MinStackOp[]): MinStackStep[] {
  const steps: MinStackStep[] = [];
  const diffs: number[] = [];
  let minVal = 0;

  const toPrimary = (highlightTop = false): StackSlot[] =>
    diffs.map((d, i) => ({
      value: formatSigned(d),
      kind: d < 0 ? 'neg-diff' : 'pos-diff',
      tag: d < 0 ? '负差值' : undefined,
      active: highlightTop && i === diffs.length - 1,
    }));

  steps.push({
    phase: 'start',
    opIndex: null,
    processed: 0,
    primaryStack: [],
    auxStack: null,
    minVal: '空',
    logicalSize: 0,
    physicalSlots: 0,
    formula: null,
    actionRows: [],
    tone: 'accent',
    description: '单栈差值编码准备就绪：不建第二栈，每个格子只存 diff = val - oldMin，用差值的正负号编码旧最小值。',
  });

  ops.forEach((op, index) => {
    if (op.kind === 'push') {
      const x = op.value;
      if (diffs.length === 0) {
        diffs.push(0);
        minVal = x;
        steps.push({
          phase: 'push',
          opIndex: index,
          processed: index + 1,
          primaryStack: toPrimary(true),
          auxStack: null,
          minVal: String(minVal),
          logicalSize: 1,
          physicalSlots: 1,
          formula: `minVal = ${x}, push(0)`,
          actionRows: [
            { label: '压入差值', value: '0', tone: 'accent' },
            { label: 'minVal 寄存器', value: String(minVal), tone: 'success' },
          ],
          tone: 'accent',
          description: `空栈压入首个元素 ${x}：将 minVal 设为 ${x}，向 diffStack 压入差值 0（原值 = minVal + 0）。`,
        });
        return;
      }

      const oldMin = minVal;
      const diff = x - oldMin;
      const overflow32 = diff < INT32_MIN || diff > INT32_MAX;
      diffs.push(diff);
      const updated = diff < 0;
      if (updated) minVal = x;

      const overflowNote = overflow32
        ? ' 注意：该差值已经超出 32 位 int 范围，C++ / Java 必须使用 64 位整数存储。'
        : '';

      steps.push({
        phase: 'push',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(true),
        auxStack: null,
        minVal: String(minVal),
        logicalSize: diffs.length,
        physicalSlots: diffs.length,
        formula: `diff = ${x} - (${oldMin}) = ${formatSigned(diff)}`,
        actionRows: [
          { label: '写入差值', value: formatSigned(diff), tone: updated ? 'warning' : 'accent' },
          { label: 'minVal 寄存器', value: updated ? `${oldMin} -> ${minVal}` : `${minVal}（不变）`, tone: updated ? 'warning' : 'success' },
        ],
        tone: updated ? 'warning' : 'accent',
        description: updated
          ? `压入 ${x}，算得负差值 ${formatSigned(diff)}，说明刷新了最小值。将 minVal 更新为 ${x}，把负差值 ${formatSigned(diff)} 存入栈顶，它暗藏了旧最小值 ${oldMin}。${overflowNote}`
          : `压入 ${x}，算得非负差值 ${formatSigned(diff)}，未刷新最小值。minVal 保持 ${minVal} 不变，将来靠 minVal + diff 即可还原 ${x}。${overflowNote}`,
      });
      return;
    }

    if (diffs.length === 0) {
      throw new Error(`第 ${index + 1} 步执行 ${op.label} 时栈为空，请先 push 元素。`);
    }

    if (op.kind === 'pop') {
      const diff = diffs.pop()!;
      const curMin = minVal;
      if (diff < 0) {
        const oldMin = curMin - diff;
        minVal = oldMin;
        steps.push({
          phase: 'pop',
          opIndex: index,
          processed: index + 1,
          primaryStack: toPrimary(false),
          auxStack: null,
          minVal: diffs.length > 0 ? String(minVal) : '空',
          logicalSize: diffs.length,
          physicalSlots: diffs.length,
          formula: `oldMin = ${curMin} - (${diff}) = ${oldMin}`,
          actionRows: [
            { label: '弹出负差值', value: String(diff), tone: 'danger' },
            { label: '还原旧 minVal', value: `${curMin} -> ${oldMin}`, tone: 'success' },
          ],
          tone: 'warning',
          description: `弹出栈顶负差值 ${diff}，说明离场元素正是曾经刷新最小值的 ${curMin}。利用 oldMin = minVal - diff = ${curMin} - (${diff}) = ${oldMin}，无损还原出旧最小值。`,
        });
      } else {
        const realVal = curMin + diff;
        steps.push({
          phase: 'pop',
          opIndex: index,
          processed: index + 1,
          primaryStack: toPrimary(false),
          auxStack: null,
          minVal: diffs.length > 0 ? String(minVal) : '空',
          logicalSize: diffs.length,
          physicalSlots: diffs.length,
          formula: `diff = ${formatSigned(diff)} >= 0，minVal 不变`,
          actionRows: [
            { label: '弹出非负差值', value: formatSigned(diff), tone: 'danger' },
            { label: '对应原值', value: String(realVal) },
            { label: 'minVal 寄存器', value: diffs.length > 0 ? String(minVal) : '空', tone: 'success' },
          ],
          tone: 'accent',
          description: `弹出非负差值 ${formatSigned(diff)}（对应原值 ${realVal}）。它从未改写过最小值，所以 minVal 保持 ${diffs.length > 0 ? minVal : '空'}。`,
        });
      }
      return;
    }

    if (op.kind === 'top') {
      const diff = diffs[diffs.length - 1];
      const realTop = diff < 0 ? minVal : minVal + diff;
      steps.push({
        phase: 'top',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(true),
        auxStack: null,
        minVal: String(minVal),
        logicalSize: diffs.length,
        physicalSlots: diffs.length,
        formula: diff < 0 ? `diff < 0 -> top() = minVal = ${realTop}` : `top() = ${minVal} + ${diff} = ${realTop}`,
        actionRows: [
          { label: '栈顶差值', value: formatSigned(diff), tone: diff < 0 ? 'warning' : 'accent' },
          { label: '解码原值', value: String(realTop), tone: 'success' },
        ],
        tone: 'accent',
        description:
          diff < 0
            ? `栈顶差值 ${diff} 小于 0，说明栈顶元素本身就是当前最小值，直接返回 minVal = ${realTop}。`
            : `栈顶差值 ${formatSigned(diff)} 非负，按 minVal + diff = ${minVal} + ${diff} 解码得到原值 ${realTop}。`,
      });
      return;
    }

    steps.push({
      phase: 'getMin',
      opIndex: index,
      processed: index + 1,
      primaryStack: toPrimary(false),
      auxStack: null,
      minVal: String(minVal),
      logicalSize: diffs.length,
      physicalSlots: diffs.length,
      formula: `getMin() = minVal = ${minVal}`,
      actionRows: [
        { label: 'minVal 寄存器', value: String(minVal), tone: 'success' },
        { label: '查询耗时', value: 'O(1)', tone: 'accent' },
      ],
      tone: 'success',
      description: `执行 getMin()，直接读取寄存器 minVal = ${minVal}，无需访问栈内元素。`,
    });
  });

  steps.push({
    phase: 'done',
    opIndex: null,
    processed: ops.length,
    primaryStack: toPrimary(false),
    auxStack: null,
    minVal: diffs.length > 0 ? String(minVal) : '空',
    logicalSize: diffs.length,
    physicalSlots: diffs.length,
    formula: `单栈仅 ${diffs.length} 格 + 1 个 minVal`,
    actionRows: [
      { label: '额外辅助栈', value: '0 个', tone: 'success' },
      { label: '单栈槽位', value: `${diffs.length} 格（64 位）`, tone: 'accent' },
      { label: '最终最小值', value: diffs.length > 0 ? String(minVal) : '空', tone: 'success' },
    ],
    tone: 'success',
    description: `全部 ${ops.length} 步演示完成。单栈差值编码额外辅助空间为 O(1)，但 C++ / Java 需用 64 位整数防止差值溢出。`,
  });

  return steps;
}

function buildInline(ops: MinStackOp[]): MinStackStep[] {
  const steps: MinStackStep[] = [];
  // 记录每个槽位是真实元素还是旧最小值备份，便于可视化清楚区分。
  const entries: { value: number; isBackup: boolean; sentinel?: boolean }[] = [];
  let minVal = Infinity;
  let logicalCount = 0;

  const fmtMin = (v: number) => (v === Infinity ? 'INT_MAX' : String(v));

  const toPrimary = (highlightCount = 0): StackSlot[] =>
    entries.map((entry, i) => ({
      value: entry.sentinel ? 'INT_MAX' : String(entry.value),
      kind: entry.isBackup ? 'backup' : 'normal',
      tag: entry.isBackup ? '备份' : undefined,
      active: highlightCount > 0 && i >= entries.length - highlightCount,
    }));

  steps.push({
    phase: 'start',
    opIndex: null,
    processed: 0,
    primaryStack: [],
    auxStack: null,
    minVal: 'INT_MAX',
    logicalSize: 0,
    physicalSlots: 0,
    formula: null,
    actionRows: [],
    tone: 'accent',
    description: '单栈内联备份准备就绪：初始化 minVal = INT_MAX，每当 val <= minVal 时先把旧 minVal 压入同一栈垫底，再压入 val。',
  });

  ops.forEach((op, index) => {
    if (op.kind === 'push') {
      const x = op.value;
      const needBackup = x <= minVal;
      const oldMin = minVal;
      if (needBackup) {
        entries.push({ value: oldMin, isBackup: true, sentinel: oldMin === Infinity });
        minVal = x;
      }
      entries.push({ value: x, isBackup: false });
      logicalCount += 1;

      steps.push({
        phase: 'push',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(needBackup ? 2 : 1),
        auxStack: null,
        minVal: fmtMin(minVal),
        logicalSize: logicalCount,
        physicalSlots: entries.length,
        formula: needBackup ? `${x} <= ${fmtMin(oldMin)} -> 先压备份 ${fmtMin(oldMin)}，再压 ${x}` : `${x} > ${fmtMin(oldMin)} -> 直接压入 ${x}`,
        actionRows: [
          { label: '是否垫底备份', value: needBackup ? `压入旧值 ${fmtMin(oldMin)}` : '无需备份', tone: needBackup ? 'warning' : undefined },
          { label: '压入元素', value: String(x), tone: 'accent' },
          { label: 'minVal 寄存器', value: fmtMin(minVal), tone: 'success' },
        ],
        tone: needBackup ? 'warning' : 'accent',
        description: needBackup
          ? `压入 ${x}，满足 ${x} <= ${fmtMin(oldMin)}。先把旧最小值 ${fmtMin(oldMin)} 当作备份槽垫在脚下，更新 minVal = ${x}，再把 ${x} 压在上面。`
          : `压入 ${x}，大于当前最小值 ${fmtMin(oldMin)}，无需备份，直接压入单栈。`,
      });
      return;
    }

    if (logicalCount === 0) {
      throw new Error(`第 ${index + 1} 步执行 ${op.label} 时栈为空，请先 push 元素。`);
    }

    if (op.kind === 'pop') {
      const removed = entries.pop()!;
      logicalCount -= 1;
      const hitMin = removed.value === minVal;
      let restoredLabel = fmtMin(minVal);
      if (hitMin) {
        const backup = entries.pop()!;
        minVal = backup.sentinel ? Infinity : backup.value;
        restoredLabel = fmtMin(minVal);
      }

      steps.push({
        phase: 'pop',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(0),
        auxStack: null,
        minVal: restoredLabel,
        logicalSize: logicalCount,
        physicalSlots: entries.length,
        formula: hitMin ? `removed(${removed.value}) == minVal -> 连弹备份恢复 ${restoredLabel}` : `removed(${removed.value}) != minVal -> 仅弹 1 格`,
        actionRows: [
          { label: '弹出元素', value: String(removed.value), tone: 'danger' },
          { label: '备份槽动作', value: hitMin ? `连带弹出，恢复 ${restoredLabel}` : '无备份槽', tone: hitMin ? 'warning' : undefined },
          { label: '当前 minVal', value: logicalCount > 0 ? restoredLabel : '空（INT_MAX）', tone: 'success' },
        ],
        tone: hitMin ? 'warning' : 'accent',
        description: hitMin
          ? `弹出 ${removed.value}，正好等于当前 minVal，顺手再弹出脚下紧贴的备份槽，立刻把 minVal 恢复为 ${restoredLabel}。`
          : `弹出 ${removed.value}，不等于当前 minVal（${restoredLabel}），只弹这一格即可，minVal 保持不变。`,
      });
      return;
    }

    if (op.kind === 'top') {
      const topVal = entries[entries.length - 1].value;
      steps.push({
        phase: 'top',
        opIndex: index,
        processed: index + 1,
        primaryStack: toPrimary(1),
        auxStack: null,
        minVal: fmtMin(minVal),
        logicalSize: logicalCount,
        physicalSlots: entries.length,
        formula: `top() = ${topVal}`,
        actionRows: [
          { label: '读取栈顶', value: String(topVal), tone: 'accent' },
          { label: 'minVal 寄存器', value: fmtMin(minVal), tone: 'success' },
        ],
        tone: 'accent',
        description: `栈顶永远是真实元素（备份槽只垫在更新过最小值的元素下方），直接 O(1) 返回 ${topVal}。`,
      });
      return;
    }

    steps.push({
      phase: 'getMin',
      opIndex: index,
      processed: index + 1,
      primaryStack: toPrimary(0),
      auxStack: null,
      minVal: fmtMin(minVal),
      logicalSize: logicalCount,
      physicalSlots: entries.length,
      formula: `getMin() = ${fmtMin(minVal)}`,
      actionRows: [
        { label: 'minVal 寄存器', value: fmtMin(minVal), tone: 'success' },
        { label: '查询耗时', value: 'O(1)', tone: 'accent' },
      ],
      tone: 'success',
      description: `执行 getMin()，直接 O(1) 读取寄存器 minVal = ${fmtMin(minVal)}。`,
    });
  });

  steps.push({
    phase: 'done',
    opIndex: null,
    processed: ops.length,
    primaryStack: toPrimary(0),
    auxStack: null,
    minVal: fmtMin(minVal),
    logicalSize: logicalCount,
    physicalSlots: entries.length,
    formula: `逻辑 ${logicalCount} 格，物理 ${entries.length} 格`,
    actionRows: [
      { label: '逻辑元素数', value: String(logicalCount) },
      { label: '含备份总槽位', value: `${entries.length} 格`, tone: 'accent' },
      { label: '最终最小值', value: logicalCount > 0 ? fmtMin(minVal) : '空', tone: 'success' },
    ],
    tone: 'success',
    description: `全部 ${ops.length} 步演示完成。单栈内联备份无需第二栈且纯 32 位 int 零溢出，最终物理占 ${entries.length} 格。`,
  });

  return steps;
}

export function createMinStackTrace(mode: MinStackMode, input?: string): MinStackTrace {
  const source = input === undefined ? MIN_STACK_DEFAULT_OPS[mode] : input;
  const ops = parseMinStackOps(source);
  const steps =
    mode === 'sync' || mode === 'compressed'
      ? buildSyncOrCompressed(mode, ops)
      : mode === 'diff'
        ? buildDiff(ops)
        : buildInline(ops);
  return { mode, ops, steps };
}
