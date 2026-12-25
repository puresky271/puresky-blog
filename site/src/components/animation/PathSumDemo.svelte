<script lang="ts">
  import { untrack } from 'svelte';

  import Icon from '@/components/ui/Icon.svelte';
  import { iArrowClockwise } from '@/lib/icons.generated';
  import {
    createPathSumTrace,
    PATH_SUM_LIMITS,
    PATH_SUM_MODE_INFO,
    PATH_SUM_MODES,
    type PathSumMode,
    type PathSumPhase,
    type PathSumTrace,
    type TreeEdge,
  } from '@/lib/animations/path-sum';

  import AnimationControls from './AnimationControls.svelte';
  import AnimationField from './AnimationField.svelte';
  import AnimationShell from './AnimationShell.svelte';
  import StepExplanation from './StepExplanation.svelte';
  import type { AnimationProps } from './mount';
  import { createPlayback } from './playback.svelte';

  let { config }: AnimationProps = $props();

  const defaults = untrack(() => {
    const rawMode = typeof config.mode === 'string' ? config.mode : 'rec';
    const mode: PathSumMode = (PATH_SUM_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as PathSumMode)
      : 'rec';
    const rawTarget =
      typeof config.target === 'number' && Number.isInteger(config.target)
        ? config.target
        : PATH_SUM_LIMITS.defaultTarget;
    const omitPopBack = mode === 'backtrack' && config.bug === true;
    return { mode, target: rawTarget, omitPopBack };
  });

  let mode = $state<PathSumMode>(defaults.mode);
  let targetDraft = $state(String(defaults.target));
  let appliedTarget = $state(defaults.target);
  let omitPopBack = $state(defaults.omitPopBack);
  let trace = $state<PathSumTrace>(
    createPathSumTrace(defaults.mode, defaults.target, defaults.omitPopBack),
  );
  let error = $state('');

  const rawInstanceId = $props.id();
  const instanceId = rawInstanceId.replace(/[^a-zA-Z0-9_-]/g, '');
  const arrowAccentId = `ps-ar-accent-${instanceId}`;
  const arrowSuccessId = `ps-ar-success-${instanceId}`;

  const player = createPlayback(() => trace.steps.length);
  const step = $derived(trace.steps[player.index]);
  const info = $derived(PATH_SUM_MODE_INFO[mode]);
  const nodeMap = $derived(new Map(trace.nodes.map((node) => [node.id, node])));
  const visitedSet = $derived(new Set(step.visited));
  const memberSet = $derived(new Set(step.members));
  const matchedSet = $derived(new Set(step.matchedNodes));

  const PHASE_LABELS: Record<PathSumPhase, string> = {
    start: '初始化',
    enter: '进入节点',
    enqueue: '出队扩展',
    dequeue: '出队检查',
    push: '弹栈扩展',
    pop: '弹栈检查',
    check: '叶子未命中',
    match: '命中目标',
    reconstruct: '逆推还原',
    backtrack: '回溯退栈',
    bug: '脏路径污染',
    done: '执行完成',
  };

  const phaseLabel = $derived(PHASE_LABELS[step.phase]);

  const shellMeta = $derived.by(() => {
    const base = `${info.problemTag} · ${trace.steps.length} 步`;
    if (!info.supportsTarget) return `${base} · ${trace.nodes.length} 个节点`;
    const suffix = mode === 'backtrack' && omitPopBack ? ' · 模拟漏写 pop_back' : '';
    return `${base} · targetSum = ${trace.target}${suffix}`;
  });

  const treeAriaLabel = $derived(`${info.label}。第 ${player.index + 1} 步：${step.description}`);

  /** 计算两个节点圆心之间扣除半径空隙后的连线端点。 */
  function edgeLine(pair: TreeEdge, pad = 25) {
    const from = nodeMap.get(pair[0]);
    const to = nodeMap.get(pair[1]);
    if (!from || !to) return null;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    if (dist <= pad * 2) {
      return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
    }
    const dx = (to.x - from.x) / dist;
    const dy = (to.y - from.y) / dist;
    return {
      x1: from.x + dx * pad,
      y1: from.y + dy * pad,
      x2: to.x - dx * pad,
      y2: to.y - dy * pad,
    };
  }

  function mapEdgeLines(pairs: TreeEdge[], pad = 24) {
    return pairs
      .map((pair) => {
        const line = edgeLine(pair, pad);
        return line ? { key: `${pair[0]}>${pair[1]}`, ...line } : null;
      })
      .filter((item): item is { key: string; x1: number; y1: number; x2: number; y2: number } => item !== null);
  }

  const pathLines = $derived(mapEdgeLines(step.pathEdges, 23));
  const spentLines = $derived(mapEdgeLines(step.spentEdges, 23));
  const traceLines = $derived(mapEdgeLines(step.traceEdges, 25));
  const activeLine = $derived(step.activeEdge ? edgeLine(step.activeEdge, 25) : null);

  function queueRole(index: number) {
    if (index === 0 && step.queue.length === 1) return '头/尾';
    if (index === 0) return '队头';
    if (index === step.queue.length - 1) return '队尾';
    return '';
  }

  function rebuild(nextMode: PathSumMode, nextTargetRaw: string | number, nextOmitPopBack: boolean) {
    if (player.playing) player.toggle();
    try {
      const nextTrace = createPathSumTrace(nextMode, nextTargetRaw, nextOmitPopBack);
      mode = nextMode;
      omitPopBack = nextMode === 'backtrack' ? nextOmitPopBack : false;
      if (nextMode !== 'copy-257') {
        appliedTarget = nextTrace.target;
        targetDraft = String(nextTrace.target);
      }
      trace = nextTrace;
      player.reset();
      error = '';
    } catch (cause) {
      error = (cause as Error).message;
    }
  }

  function switchMode(nextMode: PathSumMode) {
    if (nextMode === mode) return;
    rebuild(nextMode, appliedTarget, nextMode === 'backtrack' ? omitPopBack : false);
  }

  function toggleBugMode(nextBug: boolean) {
    if (nextBug === omitPopBack) return;
    rebuild('backtrack', appliedTarget, nextBug);
  }

  function applyTarget() {
    rebuild(mode, targetDraft, omitPopBack);
  }
</script>

<AnimationShell title={info.label} meta={shellMeta}>
  {#snippet configuration()}
    <div class="ps-modes" role="tablist" aria-label="路径总和算法模式切换">
      {#each PATH_SUM_MODES as item}
        <button
          type="button"
          role="tab"
          class="ps-mode-btn"
          class:active={mode === item}
          aria-selected={mode === item}
          onclick={() => switchMode(item)}
        >
          {PATH_SUM_MODE_INFO[item].shortLabel}
        </button>
      {/each}
    </div>
    <p class="ps-subtitle">{info.subtitle}</p>

    {#if info.supportsTarget || info.supportsBugToggle}
      <div class="ps-controls-row">
        {#if info.supportsTarget}
          <form
            class="ps-target-form"
            onsubmit={(event) => {
              event.preventDefault();
              applyTarget();
            }}
          >
            <AnimationField
              bind:value={targetDraft}
              label="目标和 targetSum"
              hint="推荐 22，26，27，18 或无解 20"
              maxlength={6}
              invalid={Boolean(error)}
            />
            <button class="ps-apply" type="submit">
              <Icon icon={iArrowClockwise} size={14} />重新演示
            </button>
          </form>
        {/if}

        {#if info.supportsBugToggle}
          <div class="ps-bug-switch" role="group" aria-label="回溯撤销行为对比">
            <span class="ps-bug-label">&amp;path 离开节点行为</span>
            <div class="ps-seg">
              <button
                type="button"
                class="ps-seg-btn"
                class:active={!omitPopBack}
                aria-pressed={!omitPopBack}
                onclick={() => toggleBugMode(false)}
              >
                正常 pop_back()
              </button>
              <button
                type="button"
                class="ps-seg-btn is-danger"
                class:active={omitPopBack}
                aria-pressed={omitPopBack}
                onclick={() => toggleBugMode(true)}
              >
                去掉 pop_back()
              </button>
            </div>
          </div>
        {/if}
      </div>
      {#if error}<p class="ps-error" role="alert">{error}</p>{/if}
    {/if}
  {/snippet}

  <div class="ps-stage">
    <div class="ps-tree-panel">
      <div class="ps-tree-scroll">
        <svg
          viewBox={`0 0 ${trace.viewBoxWidth} ${trace.viewBoxHeight}`}
          class="ps-svg"
          role="img"
          aria-label={treeAriaLabel}
        >
          <defs>
            <marker
              id={arrowAccentId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" class="ps-marker-accent" />
            </marker>
            <marker
              id={arrowSuccessId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" class="ps-marker-success" />
            </marker>
          </defs>

          <!-- 基础树边 -->
          <g class="ps-edges">
            {#each trace.edges as [fromId, toId]}
              {@const from = nodeMap.get(fromId)!}
              {@const to = nodeMap.get(toId)!}
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} class="ps-edge-base" />
            {/each}
            {#each spentLines as line (line.key)}
              <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} class="ps-edge-spent" />
            {/each}
            {#each pathLines as line (line.key)}
              <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} class="ps-edge-path" />
            {/each}
            {#each traceLines as line (line.key)}
              <line
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                class="ps-edge-trace"
                marker-end={`url(#${arrowSuccessId})`}
              />
            {/each}
            {#if activeLine}
              <line
                x1={activeLine.x1}
                y1={activeLine.y1}
                x2={activeLine.x2}
                y2={activeLine.y2}
                class="ps-edge-active"
                marker-end={`url(#${arrowAccentId})`}
              />
            {/if}
          </g>

          <!-- 节点与状态标注 -->
          <g class="ps-nodes">
            {#each trace.nodes as node (node.id)}
              {@const isFocus = step.focus === node.id}
              {@const isVisited = visitedSet.has(node.id)}
              {@const isMember = memberSet.has(node.id) && !isFocus}
              {@const isMatched = matchedSet.has(node.id)}
              {@const isLeaving = step.leaving === node.id && !isFocus}
              {@const noteText = step.nodeNotes[node.id]}
              {@const isLeafNode = node.left === null && node.right === null}
              <g
                class="ps-node"
                class:is-visited={isVisited}
                class:is-member={isMember}
                class:is-matched={isMatched}
                class:is-leaving={isLeaving}
                class:is-focus={isFocus}
                class:is-bug={isFocus && step.phase === 'bug'}
                transform={`translate(${node.x} ${node.y})`}
              >
                <circle class="ps-halo" r="28" />
                <circle class="ps-member-ring" r="25" />
                <circle class="ps-body" r="21" />
                <text class="ps-val" y="0" dy="0.35em">{node.val}</text>
                {#if isLeafNode}
                  <text class="ps-leaf-mark" x="22" y="-14">叶</text>
                {/if}
                {#if noteText}
                  {@const pillW = Math.max(46, noteText.length * 6.8 + 12)}
                  <g class="ps-note-pill" transform="translate(0 32)">
                    <rect x={-pillW / 2} y="-9" width={pillW} height="17" rx="5" />
                    <text y="0" dy="0.33em">{noteText}</text>
                  </g>
                {/if}
              </g>
            {/each}
          </g>
        </svg>
      </div>

      <div class="ps-legend">
        <span><i class="ps-l-line is-path"></i>当前路径/已发现边</span>
        {#if mode === 'bfs-parent'}
          <span><i class="ps-l-line is-trace"></i>沿 parent 逆推</span>
        {:else if mode !== 'bfs'}
          <span><i class="ps-l-line is-spent"></i>已探完退回</span>
        {/if}
        <span><i class="ps-l-dot is-member"></i>在栈或队列中</span>
        <span><i class="ps-l-dot is-matched"></i>命中目标</span>
      </div>
    </div>

    <aside class="ps-side">
      <!-- 113 回溯模式专属：唯一共享的 &path 内存面板 -->
      {#if step.sharedPath !== null}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>共享容器 &amp;path</span>
            <small>唯一地址 0x7f10</small>
          </div>
          {#if step.sharedPathOp}
            <div
              class="ps-op-badge"
              class:is-danger={step.phase === 'bug'}
              class:is-warning={step.phase === 'backtrack'}
              class:is-success={step.phase === 'match'}
            >
              {step.sharedPathOp}
            </div>
          {/if}
          <div class="ps-vec-track">
            {#each step.sharedPath as slot, idx (idx)}
              <span class="ps-vec-cell" class:is-stale={slot.stale} class:is-fresh={slot.fresh}>
                <b>{slot.val}</b>
                {#if slot.stale}<small>脏</small>{/if}
              </span>
            {/each}
            {#if step.sharedPath.length === 0}<span class="ps-empty">[]（空）</span>{/if}
          </div>
          <p class="ps-note">
            {omitPopBack
              ? '带“脏”字的格子来自已退出的分支，因漏写 pop_back 而残留在同一块 vector 内存中。'
              : '所有递归帧指向同一块 vector，离开节点必须 pop_back 弹尾恢复现场。'}
          </p>
        </section>
      {/if}

      <!-- BFS 队列面板 -->
      {#if mode === 'bfs' || mode === 'bfs-parent'}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>队列 queue</span>
            <small>{step.queue.length} 项 · FIFO</small>
          </div>
          <div class="ps-queue-scroll">
            <div class="ps-queue-track">
              {#each step.queue as item, idx (item.nodeId + '-' + idx)}
                <span
                  class="ps-queue-item"
                  class:is-front={idx === 0}
                  class:is-rear={idx === step.queue.length - 1}
                >
                  <small>{queueRole(idx)}</small>
                  <b>({item.val}, {item.sum})</b>
                </span>
              {/each}
              {#if step.queue.length === 0}<span class="ps-empty">队列已空</span>{/if}
            </div>
          </div>
          <p class="ps-note">每项保存 (节点值, 根到该节点的累计和)，队头出队，子节点入队尾。</p>
        </section>
      {/if}

      <!-- 113 BFS 父指针映射表 -->
      {#if step.parentMap !== null}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>哈希表 parent</span>
            <small>{step.parentMap.length} 条映射</small>
          </div>
          <div class="ps-parent-grid">
            {#each step.parentMap as entry (entry.childId)}
              <span class="ps-parent-chip" class:is-active={entry.active}>
                {entry.childLabel} → {entry.parentLabel}
              </span>
            {/each}
          </div>
        </section>
      {/if}

      <!-- 栈面板（112 递归，112 迭代栈，113 回溯调用栈，257 值拷贝调用栈） -->
      {#if mode === 'rec' || mode === 'dfs-iter' || mode === 'backtrack' || mode === 'copy-257'}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>
              {mode === 'dfs-iter'
                ? '显式栈 stack'
                : mode === 'copy-257'
                  ? '调用栈与独立副本'
                  : '递归调用栈'}
            </span>
            <small>{step.frames.length} 帧 · LIFO</small>
          </div>
          <div class="ps-stack-list">
            {#each [...step.frames].reverse() as frame, depth (frame.id)}
              <div class="ps-frame" class:is-top={depth === 0} data-tone={frame.tone ?? 'normal'}>
                <div class="ps-frame-main">
                  <b>{frame.title}</b>
                  {#if depth === 0}<small class="ps-top-tag">栈顶</small>{/if}
                </div>
                {#if frame.payload}
                  <div class="ps-frame-sub">
                    <span>{frame.detail}</span>
                    <code>{frame.payload}</code>
                  </div>
                {/if}
              </div>
            {/each}
            {#if step.frames.length === 0}<span class="ps-empty">栈已空</span>{/if}
          </div>
          {#if mode === 'copy-257'}
            <p class="ps-note">每层栈帧各持有一份独立拷贝的 string，子帧返回销毁时父帧副本原封不动。</p>
          {:else if mode === 'dfs-iter'}
            <p class="ps-note">与 BFS 同样存 (节点, 累计和)，仅换用栈就改为后进先出深度探索。</p>
          {/if}
        </section>
      {/if}

      <!-- LC 112 布尔结果卡 或 LC 113 / 257 结果集合面板 -->
      {#if mode === 'rec' || mode === 'bfs' || mode === 'dfs-iter'}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>返回值判定</span>
            <small>bool</small>
          </div>
          <div
            class="ps-bool-card"
            class:is-true={step.boolResult === true}
            class:is-false={step.boolResult === false}
          >
            {#if step.boolResult === true}
              <b>true</b>
              <span>已命中目标叶子，立即短路返回</span>
            {:else if step.boolResult === false}
              <b>false</b>
              <span>所有根到叶路径均不等于 {trace.target}</span>
            {:else}
              <b>搜索中</b>
              <span>正在寻找和为 {trace.target} 的根到叶路径</span>
            {/if}
          </div>
        </section>
      {:else}
        <section class="ps-panel">
          <div class="ps-panel-head">
            <span>结果集 {mode === 'copy-257' ? '&paths' : '&res'}</span>
            <small>已收集 {step.results.length} 条</small>
          </div>
          <div class="ps-results">
            {#each step.results as item, idx (idx)}
              <code class="ps-result-chip" class:is-danger={omitPopBack}>{item}</code>
            {/each}
            {#if step.results.length === 0}<span class="ps-empty">暂未收集到路径</span>{/if}
          </div>
        </section>
      {/if}
    </aside>
  </div>

  <StepExplanation phase={phaseLabel} description={step.description} tone={step.tone} />

  {#snippet controls()}
    <AnimationControls {player} total={trace.steps.length} />
  {/snippet}
</AnimationShell>

<style>
  .ps-modes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 0.55rem;
  }
  .ps-mode-btn {
    padding: 0.34rem 0.72rem;
    border: 1px solid var(--anim-line);
    border-radius: 999px;
    background: var(--anim-inset);
    color: var(--fg-muted);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
  }
  .ps-mode-btn:hover {
    border-color: var(--accent);
    color: var(--fg);
  }
  .ps-mode-btn.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent-strong);
  }
  .ps-subtitle {
    margin: 0 0 0.75rem;
    color: var(--anim-muted);
    font-size: 0.74rem;
    line-height: 1.55;
  }
  .ps-controls-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.85rem 1.2rem;
  }
  .ps-target-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.55rem 0.65rem;
    flex: 1 1 15rem;
    min-width: 0;
  }
  .ps-target-form :global(.field) {
    flex: 1 1 11rem;
    min-width: 10.5rem;
  }
  .ps-apply {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    height: 2.25rem;
    padding: 0 0.9rem;
    border: 1px solid var(--accent);
    border-radius: var(--radius-control);
    background: var(--accent-soft);
    color: var(--accent-strong);
    font-size: 0.74rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 160ms ease, color 160ms ease;
  }
  .ps-apply:hover {
    background: var(--accent);
    color: var(--accent-fg);
  }
  .ps-bug-switch {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .ps-bug-label {
    color: var(--fg-muted);
    font-size: 0.7rem;
    font-weight: 600;
  }
  .ps-seg {
    display: inline-flex;
    padding: 0.18rem;
    border: 1px solid var(--anim-line);
    border-radius: var(--radius-control);
    background: var(--anim-panel);
    gap: 0.2rem;
  }
  .ps-seg-btn {
    padding: 0.3rem 0.65rem;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--fg-muted);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 150ms ease, color 150ms ease;
  }
  .ps-seg-btn.active {
    background: var(--surface);
    color: var(--accent-strong);
    box-shadow: var(--shadow-sm);
  }
  .ps-seg-btn.is-danger.active {
    background: color-mix(in oklab, var(--danger) 14%, var(--surface));
    color: var(--danger);
  }
  .ps-error {
    margin: 0.5rem 0 0;
    color: var(--danger);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .ps-stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 14.5rem;
    gap: 1.15rem;
    align-items: start;
  }
  .ps-tree-panel {
    min-width: 0;
  }
  .ps-tree-scroll {
    overflow-x: auto;
    padding-bottom: 0.35rem;
  }
  .ps-svg {
    display: block;
    width: 100%;
    min-width: 20rem;
    height: auto;
    color: var(--fg);
    overflow: visible;
  }
  .ps-marker-accent { fill: var(--accent); }
  .ps-marker-success { fill: var(--success); }
  .ps-edge-base { stroke: var(--anim-edge); stroke-width: 1.7; }
  .ps-edge-spent {
    stroke: var(--warning);
    stroke-width: 2.1;
    stroke-linecap: round;
    stroke-dasharray: 5 4;
  }
  .ps-edge-path {
    stroke: var(--accent);
    stroke-width: 3.1;
    stroke-linecap: round;
  }
  .ps-edge-trace {
    stroke: var(--success);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: 6 3;
  }
  .ps-edge-active {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .ps-node .ps-halo {
    fill: color-mix(in oklab, var(--accent) 16%, transparent);
    opacity: 0;
    transition: opacity 180ms ease;
  }
  .ps-node .ps-member-ring {
    fill: none;
    stroke: var(--accent-strong);
    stroke-width: 1.8;
    stroke-dasharray: 4 3;
    opacity: 0;
    transition: opacity 180ms ease;
  }
  .ps-node .ps-body {
    fill: var(--anim-node-bg);
    stroke: var(--anim-line-strong);
    stroke-width: 1.8;
    transition: fill 200ms ease, stroke 200ms ease, stroke-width 200ms ease;
  }
  .ps-node .ps-val {
    fill: currentColor;
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 700;
    text-anchor: middle;
  }
  .ps-leaf-mark {
    fill: var(--anim-muted);
    font-size: 9px;
    font-weight: 700;
    text-anchor: middle;
  }
  .ps-note-pill rect {
    fill: var(--surface);
    stroke: var(--anim-line-strong);
    stroke-width: 1;
  }
  .ps-note-pill text {
    fill: var(--fg-muted);
    font-family: var(--font-mono);
    font-size: 9.5px;
    font-weight: 600;
    text-anchor: middle;
  }
  .ps-node.is-visited .ps-body {
    fill: color-mix(in oklab, var(--accent) 15%, var(--anim-node-bg));
    stroke: var(--accent);
  }
  .ps-node.is-visited .ps-val { fill: var(--accent-strong); }
  .ps-node.is-member .ps-member-ring { opacity: 1; }
  .ps-node.is-leaving .ps-body {
    fill: color-mix(in oklab, var(--warning) 16%, var(--anim-node-bg));
    stroke: var(--warning);
  }
  .ps-node.is-leaving .ps-val { fill: var(--warning); }
  .ps-node.is-matched .ps-body {
    fill: color-mix(in oklab, var(--success) 20%, var(--anim-node-bg));
    stroke: var(--success);
    stroke-width: 2.2;
  }
  .ps-node.is-matched .ps-val { fill: var(--success); }
  .ps-node.is-focus .ps-halo { opacity: 1; }
  .ps-node.is-focus .ps-body {
    fill: var(--accent);
    stroke: var(--accent-strong);
    stroke-width: 2.4;
  }
  .ps-node.is-focus .ps-val { fill: var(--accent-fg); }
  .ps-node.is-focus.is-matched .ps-body {
    fill: var(--success);
    stroke: var(--success);
  }
  .ps-node.is-focus.is-matched .ps-val { fill: var(--accent-fg); }
  .ps-node.is-focus.is-bug .ps-body {
    fill: var(--danger);
    stroke: var(--danger);
  }
  .ps-node.is-focus.is-bug .ps-val { fill: var(--accent-fg); }
  .ps-node.is-focus .ps-note-pill rect {
    fill: var(--accent-soft);
    stroke: var(--accent);
  }
  .ps-node.is-focus .ps-note-pill text { fill: var(--accent-strong); }

  .ps-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem 0.9rem;
    margin-top: 0.4rem;
    color: var(--anim-muted);
    font-size: 0.68rem;
  }
  .ps-legend > span {
    display: inline-flex;
    align-items: center;
    gap: 0.32rem;
  }
  .ps-l-line {
    width: 1.1rem;
    height: 0;
    border-top: 2.8px solid var(--accent);
    border-radius: 2px;
  }
  .ps-l-line.is-spent { border-top: 2.2px dashed var(--warning); }
  .ps-l-line.is-trace { border-top: 2.6px dashed var(--success); }
  .ps-l-dot {
    width: 0.62rem;
    height: 0.62rem;
    border-radius: 999px;
  }
  .ps-l-dot.is-member { border: 1.5px dashed var(--accent-strong); }
  .ps-l-dot.is-matched {
    border: 1.5px solid var(--success);
    background: color-mix(in oklab, var(--success) 24%, var(--surface));
  }

  .ps-side {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    min-width: 0;
    padding-left: 1.1rem;
    border-left: 1px solid var(--anim-line);
  }
  .ps-panel + .ps-panel {
    padding-top: 0.85rem;
    border-top: 1px solid var(--anim-line);
  }
  .ps-panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
    color: var(--fg-muted);
    font-size: 0.74rem;
    font-weight: 650;
  }
  .ps-panel-head small {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.62rem;
    font-weight: 400;
  }
  .ps-op-badge {
    display: inline-block;
    margin-bottom: 0.45rem;
    padding: 0.16rem 0.5rem;
    border-radius: 6px;
    background: var(--accent-soft);
    color: var(--accent-strong);
    font-family: var(--font-mono);
    font-size: 0.66rem;
    font-weight: 700;
  }
  .ps-op-badge.is-warning {
    background: color-mix(in oklab, var(--warning) 16%, var(--surface));
    color: var(--warning);
  }
  .ps-op-badge.is-danger {
    background: color-mix(in oklab, var(--danger) 15%, var(--surface));
    color: var(--danger);
  }
  .ps-op-badge.is-success {
    background: color-mix(in oklab, var(--success) 16%, var(--surface));
    color: var(--success);
  }

  .ps-vec-track {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    min-height: 2rem;
    align-items: center;
  }
  .ps-vec-cell {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
    padding: 0.22rem 0.48rem;
    border: 1.5px solid var(--anim-line-strong);
    border-radius: 7px;
    background: var(--anim-panel);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--fg);
  }
  .ps-vec-cell.is-fresh {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent-strong);
  }
  .ps-vec-cell.is-stale {
    border-color: var(--danger);
    border-style: dashed;
    background: color-mix(in oklab, var(--danger) 12%, var(--surface));
    color: var(--danger);
  }
  .ps-vec-cell small {
    font-size: 0.56rem;
    font-weight: 700;
  }

  .ps-queue-scroll {
    overflow-x: auto;
    padding-bottom: 0.15rem;
  }
  .ps-queue-track {
    display: flex;
    align-items: stretch;
    gap: 0.6rem;
    min-height: 2.6rem;
    width: max-content;
    min-width: 100%;
  }
  .ps-queue-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.08rem;
    padding: 0.2rem 0.35rem;
    border-bottom: 2px solid var(--anim-line);
    font-family: var(--font-mono);
  }
  .ps-queue-item:not(:last-child)::after {
    content: '→';
    position: absolute;
    left: calc(100% + 0.14rem);
    top: 52%;
    color: var(--anim-muted);
    font-size: 0.62rem;
    transform: translateY(-50%);
  }
  .ps-queue-item small {
    min-height: 0.62rem;
    color: var(--anim-muted);
    font-size: 0.52rem;
    white-space: nowrap;
  }
  .ps-queue-item b {
    color: var(--fg);
    font-size: 0.74rem;
    font-weight: 650;
    white-space: nowrap;
  }
  .ps-queue-item.is-front { border-bottom-color: var(--accent); }
  .ps-queue-item.is-front b { color: var(--accent-strong); }
  .ps-queue-item.is-rear:not(.is-front) {
    border-bottom-color: color-mix(in oklab, var(--accent) 45%, var(--anim-line));
  }

  .ps-parent-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .ps-parent-chip {
    padding: 0.16rem 0.42rem;
    border: 1px solid var(--anim-line);
    border-radius: 6px;
    background: var(--anim-panel);
    color: var(--fg-muted);
    font-family: var(--font-mono);
    font-size: 0.64rem;
  }
  .ps-parent-chip.is-active {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 16%, var(--surface));
    color: var(--success);
    font-weight: 700;
  }

  .ps-stack-list {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-height: 2rem;
  }
  .ps-frame {
    padding: 0.32rem 0.45rem 0.32rem 0.55rem;
    border-left: 2.5px solid var(--anim-line);
    color: var(--fg-muted);
    font-family: var(--font-mono);
    font-size: 0.68rem;
  }
  .ps-frame.is-top {
    border-left-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 55%, transparent);
    color: var(--accent-strong);
    border-radius: 0 6px 6px 0;
  }
  .ps-frame.is-top[data-tone='success'] {
    border-left-color: var(--success);
    background: color-mix(in oklab, var(--success) 12%, transparent);
    color: var(--success);
  }
  .ps-frame.is-top[data-tone='danger'] {
    border-left-color: var(--danger);
    background: color-mix(in oklab, var(--danger) 12%, transparent);
    color: var(--danger);
  }
  .ps-frame-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }
  .ps-frame-main b {
    font-weight: 650;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ps-top-tag {
    flex-shrink: 0;
    font-size: 0.58rem;
    font-weight: 700;
  }
  .ps-frame-sub {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    margin-top: 0.16rem;
    font-size: 0.62rem;
    color: var(--anim-muted);
  }
  .ps-frame-sub code {
    padding: 0.04rem 0.3rem;
    border-radius: 4px;
    background: var(--surface);
    color: var(--fg);
    font-size: 0.62rem;
  }

  .ps-bool-card {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.55rem 0.7rem;
    border: 1px solid var(--anim-line);
    border-radius: var(--radius-control);
    background: var(--anim-panel);
  }
  .ps-bool-card b {
    font-family: var(--font-mono);
    font-size: 0.9rem;
    color: var(--fg);
  }
  .ps-bool-card span {
    color: var(--anim-muted);
    font-size: 0.68rem;
    line-height: 1.5;
  }
  .ps-bool-card.is-true {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 12%, var(--surface));
  }
  .ps-bool-card.is-true b { color: var(--success); }
  .ps-bool-card.is-false {
    border-color: var(--danger);
    background: color-mix(in oklab, var(--danger) 10%, var(--surface));
  }
  .ps-bool-card.is-false b { color: var(--danger); }

  .ps-results {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    min-height: 1.8rem;
    align-items: center;
  }
  .ps-result-chip {
    padding: 0.2rem 0.48rem;
    border: 1px solid color-mix(in oklab, var(--success) 55%, var(--anim-line));
    border-radius: 6px;
    background: color-mix(in oklab, var(--success) 12%, var(--surface));
    color: var(--success);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 650;
  }
  .ps-result-chip.is-danger {
    border-color: var(--danger);
    background: color-mix(in oklab, var(--danger) 12%, var(--surface));
    color: var(--danger);
  }

  .ps-empty {
    color: var(--anim-muted);
    font-size: 0.68rem;
  }
  .ps-note {
    margin: 0.42rem 0 0;
    color: var(--anim-muted);
    font-size: 0.65rem;
    line-height: 1.55;
  }

  @media (width < 54rem) {
    .ps-stage { grid-template-columns: 1fr; }
    .ps-side {
      padding: 0.9rem 0 0;
      border-left: 0;
      border-top: 1px solid var(--anim-line);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ps-mode-btn,
    .ps-apply,
    .ps-seg-btn,
    .ps-node .ps-halo,
    .ps-node .ps-member-ring,
    .ps-node .ps-body {
      transition: none;
    }
  }
</style>
