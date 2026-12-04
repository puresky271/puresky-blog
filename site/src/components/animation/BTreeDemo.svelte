<script lang="ts">
  import { untrack } from 'svelte';

  import {
    KEY_CELL_W,
    NODE_H,
    createBTreeTrace,
    slotX,
    type BTreeLayoutEdge,
    type BTreeLayoutNode,
    type BTreeMode,
  } from '@/lib/animations/b-tree';

  import AnimationControls from './AnimationControls.svelte';
  import AnimationShell from './AnimationShell.svelte';
  import StepExplanation from './StepExplanation.svelte';
  import type { AnimationProps } from './mount';
  import { createPlayback } from './playback.svelte';

  const { config }: AnimationProps = $props();
  const mode = untrack<BTreeMode>(() => {
    const value = typeof config.mode === 'string' ? config.mode : 'insert';
    return (['search', 'insert', 'delete'] as const).includes(value as BTreeMode)
      ? (value as BTreeMode)
      : 'insert';
  });

  const trace = createBTreeTrace(mode);
  let scenarioIndex = $state(0);
  const scenario = $derived(trace.scenarios[scenarioIndex] ?? trace.scenarios[0]);
  const player = createPlayback(() => scenario.steps.length);
  const step = $derived(scenario.steps[player.index] ?? scenario.steps[0]);

  interface NodeBox {
    x: number;
    y: number;
    width: number;
  }

  /** 补间过渡时长，短于自动播放步长，保证连播平滑不追赶。 */
  const MORPH_MS = 420;

  let displayed = $state<Record<string, NodeBox>>({});
  let fromEdges = $state<BTreeLayoutEdge[]>([]);
  let toEdges = $state<BTreeLayoutEdge[]>([]);
  let morph = $state(1);
  let frame = 0;

  function boxesOf(nodes: readonly BTreeLayoutNode[]): Record<string, NodeBox> {
    const map: Record<string, NodeBox> = {};
    for (const n of nodes) map[n.id] = { x: n.x, y: n.y, width: n.width };
    return map;
  }

  // 步骤切换时，按结点 id 对 (x, y, width) 做三次缓出补间，连线做交叉淡入淡出。
  $effect(() => {
    const targetNodes = step.nodes;
    const targetEdges = step.edges;
    const targetBoxes = boxesOf(targetNodes);
    const prevBoxes = untrack(() => ({ ...displayed }));
    const prevEdges = untrack(() => toEdges);
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    cancelAnimationFrame(frame);

    const hasPrev = Object.keys(prevBoxes).length > 0;
    if (reduce || !hasPrev) {
      displayed = targetBoxes;
      fromEdges = targetEdges;
      toEdges = targetEdges;
      morph = 1;
      return;
    }

    fromEdges = prevEdges;
    toEdges = targetEdges;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / MORPH_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      const next: Record<string, NodeBox> = {};
      for (const node of targetNodes) {
        const from = prevBoxes[node.id];
        if (from) {
          next[node.id] = {
            x: from.x + (node.x - from.x) * eased,
            y: from.y + (node.y - from.y) * eased,
            width: from.width + (node.width - from.width) * eased,
          };
        } else {
          next[node.id] = {
            x: node.x,
            y: node.y - 8 * (1 - eased),
            width: node.width,
          };
        }
      }
      displayed = next;
      morph = eased;
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  function selectScenario(idx: number) {
    if (idx === scenarioIndex) return;
    displayed = {};
    scenarioIndex = idx;
    player.reset();
  }

  function bezierEdge(edge: BTreeLayoutEdge): string {
    const midY = (edge.y1 + edge.y2) / 2;
    return `M ${edge.x1.toFixed(1)} ${edge.y1.toFixed(1)} C ${edge.x1.toFixed(1)} ${midY.toFixed(1)}, ${edge.x2.toFixed(1)} ${midY.toFixed(1)}, ${edge.x2.toFixed(1)} ${edge.y2.toFixed(1)}`;
  }
</script>

<AnimationShell
  title={trace.title}
  meta={`${scenario.meta} · ${scenario.steps.length} 步`}
>
  {#snippet configuration()}
    <div class="btree-toolbar">
      <div class="btree-scenarios" role="group" aria-label="切换演示场景">
        {#each trace.scenarios as item, idx}
          <button
            type="button"
            class="btree-pill"
            class:is-active={idx === scenarioIndex}
            aria-pressed={idx === scenarioIndex}
            onclick={() => selectScenario(idx)}
          >
            {item.label}
          </button>
        {/each}
      </div>

      <div class="btree-specs" aria-label="当前 B 树参数">
        <span>阶数 <b>m = {scenario.order}</b></span>
        <span class="btree-sep" aria-hidden="true">·</span>
        <span>键数 <b>[{scenario.minKeys}, {scenario.maxKeys}]</b></span>
        <span class="btree-sep" aria-hidden="true">·</span>
        <span>树高 <b>{step.treeHeight}</b></span>
      </div>
    </div>
  {/snippet}

  <div class={`btree-action tone-${step.tone}`}>
    <span class="btree-action-tag">{step.phase}</span>
    <span class="btree-action-text">{step.action}</span>
  </div>

  <div class="btree-stage">
    <svg
      viewBox={`0 0 ${scenario.viewW} ${scenario.viewH}`}
      class="btree-svg"
      class:is-wide={scenario.viewW > 700}
      style={`max-width: ${scenario.viewW}px`}
      role="img"
      aria-label={`${trace.title}（${scenario.label}）。第 ${player.index + 1} 步：${step.description}`}
    >
      <!-- 第 1 层：平滑三次贝塞尔连线 -->
      <g class="btree-edges">
        {#if morph < 0.99}
          <g style={`opacity: ${(1 - morph).toFixed(3)}`}>
            {#each fromEdges as edge (edge.id)}
              <path
                d={bezierEdge(edge)}
                class="btree-edge"
                class:is-active={edge.active}
                class:is-dashed={edge.dashed}
              />
            {/each}
          </g>
        {/if}
        <g style={`opacity: ${morph.toFixed(3)}`}>
          {#each toEdges as edge (edge.id)}
            <path
              d={bezierEdge(edge)}
              class="btree-edge"
              class:is-active={edge.active}
              class:is-dashed={edge.dashed}
            />
          {/each}
        </g>
      </g>

      <!-- 第 2 层：大间距结点盒子、清晰分隔的键格、底边子指针槽点 -->
      <g class="btree-nodes">
        {#each step.nodes as node (node.id)}
          {@const box = displayed[node.id] ?? { x: node.x, y: node.y, width: node.width }}
          <g class={`btree-node state-${node.state}`}>
            <rect
              x={box.x}
              y={box.y}
              width={box.width}
              height={NODE_H}
              rx="10"
              class="btree-box"
            />

            {#if node.keys.length === 0}
              <text
                x={box.x + box.width / 2}
                y={box.y + NODE_H / 2}
                dy="0.35em"
                text-anchor="middle"
                class="btree-empty"
              >
                空
              </text>
            {:else}
              {@const startX = box.x + (box.width - node.keys.length * KEY_CELL_W) / 2}
              {#each node.keys as key, kIdx}
                {@const cellX = startX + kIdx * KEY_CELL_W}
                {@const role = node.keyRoles[kIdx] ?? 'normal'}
                {#if role !== 'normal'}
                  <rect
                    x={cellX + 4}
                    y={box.y + 5}
                    width={KEY_CELL_W - 8}
                    height={NODE_H - 10}
                    rx="6"
                    class={`btree-key-bg role-${role}`}
                  />
                {/if}
                {#if kIdx > 0}
                  <line
                    x1={cellX}
                    y1={box.y + 8}
                    x2={cellX}
                    y2={box.y + NODE_H - 8}
                    class="btree-divider"
                  />
                {/if}
                <text
                  x={cellX + KEY_CELL_W / 2}
                  y={box.y + NODE_H / 2}
                  dy="0.35em"
                  text-anchor="middle"
                  class={`btree-key role-${role}`}
                >
                  {key}
                </text>
              {/each}
            {/if}

            {#if node.isInternal}
              {@const slotCount = node.keys.length === 0 ? 1 : node.keys.length + 1}
              {#each Array.from({ length: slotCount }, (_, i) => i) as sIdx}
                <circle
                  cx={slotX(box.x, box.width, node.keys.length, sIdx)}
                  cy={box.y + NODE_H}
                  r="2.6"
                  class="btree-slot-dot"
                />
              {/each}
            {/if}

            {#if node.missSlot !== undefined}
              {@const sx = slotX(box.x, box.width, node.keys.length, node.missSlot)}
              <line
                x1={sx}
                y1={box.y + NODE_H}
                x2={sx}
                y2={box.y + NODE_H + 22}
                class="btree-miss-line"
              />
              <rect
                x={sx - 26}
                y={box.y + NODE_H + 22}
                width="52"
                height="22"
                rx="6"
                class="btree-miss-box"
              />
              <text
                x={sx}
                y={box.y + NODE_H + 33}
                dy="0.35em"
                text-anchor="middle"
                class="btree-miss-text"
              >
                NULL
              </text>
            {/if}

            {#if node.note}
              {@const tx =
                node.notePos === 'left'
                  ? box.x - 12
                  : node.notePos === 'right'
                    ? box.x + box.width + 12
                    : box.x + box.width / 2}
              {@const ty =
                node.notePos === 'bottom'
                  ? box.y + NODE_H + 19
                  : node.notePos === 'left' || node.notePos === 'right'
                    ? box.y + NODE_H / 2
                    : box.y - 12}
              {@const anchor =
                node.notePos === 'left'
                  ? 'end'
                  : node.notePos === 'right'
                    ? 'start'
                    : 'middle'}
              <text
                x={tx}
                y={ty}
                dy={node.notePos === 'left' || node.notePos === 'right' ? '0.35em' : '0'}
                text-anchor={anchor}
                class={`btree-note state-${node.state}`}
              >
                {node.note}
              </text>
            {/if}
          </g>
        {/each}
      </g>
    </svg>
  </div>

  <div class="btree-legend">
    {#each trace.legend as [tone, label]}
      <span><i class={`btree-dot dot-${tone}`}></i>{label}</span>
    {/each}
  </div>

  <StepExplanation
    phase={step.phase}
    description={step.description}
    tone={step.tone}
  />

  {#snippet controls()}
    <AnimationControls {player} total={scenario.steps.length} />
  {/snippet}
</AnimationShell>

<style>
  .btree-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem 1rem;
  }
  .btree-scenarios {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .btree-pill {
    padding: 0.3rem 0.78rem;
    border: 1px solid var(--anim-line);
    border-radius: 999px;
    background: var(--anim-inset);
    color: var(--fg-muted);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
  }
  .btree-pill:hover {
    border-color: var(--accent);
    color: var(--fg);
  }
  .btree-pill.is-active {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent) 14%, var(--surface));
    color: var(--accent-strong);
  }
  .btree-specs {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.45rem;
    color: var(--anim-muted);
    font-size: 0.72rem;
  }
  .btree-specs b {
    color: var(--fg);
    font-family: var(--font-mono);
    font-weight: 650;
  }
  .btree-sep {
    opacity: 0.45;
  }

  /* 动作摘要条：位于树图上方独立一行，绝不覆盖画布 */
  .btree-action {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem 0.75rem;
    margin-bottom: 0.9rem;
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--anim-line);
    border-radius: 10px;
    background: var(--anim-panel);
    font-size: 0.78rem;
    line-height: 1.5;
  }
  .btree-action-tag {
    display: inline-flex;
    align-items: center;
    padding: 0.12rem 0.55rem;
    border-radius: 999px;
    font-size: 0.69rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .btree-action.tone-accent .btree-action-tag {
    background: color-mix(in oklab, var(--accent) 16%, var(--surface));
    color: var(--accent-strong);
  }
  .btree-action.tone-success .btree-action-tag {
    background: color-mix(in oklab, var(--success) 16%, var(--surface));
    color: var(--success);
  }
  .btree-action.tone-warning .btree-action-tag {
    background: color-mix(in oklab, var(--warning) 18%, var(--surface));
    color: var(--warning);
  }
  .btree-action.tone-danger .btree-action-tag {
    background: color-mix(in oklab, var(--danger) 16%, var(--surface));
    color: var(--danger);
  }
  .btree-action-text {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.76rem;
  }

  /* 全宽树图画布 */
  .btree-stage {
    overflow-x: auto;
    padding: 0.35rem 0 0.65rem;
  }
  .btree-svg {
    display: block;
    width: 100%;
    height: auto;
    margin: 0 auto;
    overflow: visible;
  }
  .btree-svg.is-wide {
    min-width: 540px;
  }

  .btree-edge {
    fill: none;
    stroke: var(--anim-edge);
    stroke-width: 1.75;
    stroke-linecap: round;
  }
  .btree-edge.is-active {
    stroke: var(--accent);
    stroke-width: 2.5;
  }
  .btree-edge.is-dashed {
    stroke: var(--warning);
    stroke-width: 2;
    stroke-dasharray: 5 4;
  }

  .btree-box {
    fill: var(--anim-node-bg);
    stroke: var(--anim-line-strong);
    stroke-width: 1.65;
    transition: fill 200ms ease, stroke 200ms ease, stroke-width 200ms ease;
  }
  .btree-node.state-active .btree-box {
    fill: color-mix(in oklab, var(--accent) 10%, var(--surface));
    stroke: var(--accent);
    stroke-width: 2.15;
  }
  .btree-node.state-highlight .btree-box {
    fill: color-mix(in oklab, var(--warning) 10%, var(--surface));
    stroke: var(--warning);
    stroke-width: 2.05;
  }
  .btree-node.state-overflow .btree-box {
    fill: color-mix(in oklab, var(--danger) 12%, var(--surface));
    stroke: var(--danger);
    stroke-width: 2.25;
  }
  .btree-node.state-underflow .btree-box {
    fill: color-mix(in oklab, var(--danger) 10%, var(--surface));
    stroke: var(--danger);
    stroke-width: 2.05;
    stroke-dasharray: 5 3;
  }
  .btree-node.state-done .btree-box {
    fill: color-mix(in oklab, var(--success) 10%, var(--surface));
    stroke: var(--success);
    stroke-width: 2.15;
  }

  .btree-slot-dot {
    fill: var(--surface);
    stroke: var(--anim-line-strong);
    stroke-width: 1.35;
  }
  .btree-node.state-active .btree-slot-dot { stroke: var(--accent); }
  .btree-node.state-highlight .btree-slot-dot { stroke: var(--warning); }
  .btree-node.state-overflow .btree-slot-dot,
  .btree-node.state-underflow .btree-slot-dot { stroke: var(--danger); }
  .btree-node.state-done .btree-slot-dot { stroke: var(--success); }

  .btree-divider {
    stroke: var(--anim-line);
    stroke-width: 1.15;
  }
  .btree-key {
    fill: var(--fg);
    font-family: var(--font-mono);
    font-size: 14.5px;
    font-weight: 700;
  }
  .btree-empty {
    fill: var(--danger);
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 700;
  }

  .btree-key-bg.role-compare { fill: color-mix(in oklab, var(--accent) 18%, var(--surface)); }
  .btree-key-bg.role-match,
  .btree-key-bg.role-new { fill: color-mix(in oklab, var(--success) 20%, var(--surface)); }
  .btree-key-bg.role-promoted,
  .btree-key-bg.role-borrowed { fill: color-mix(in oklab, var(--warning) 24%, var(--surface)); }
  .btree-key-bg.role-separator { fill: color-mix(in oklab, var(--accent) 20%, var(--surface)); }
  .btree-key-bg.role-deleted { fill: color-mix(in oklab, var(--danger) 20%, var(--surface)); }

  .btree-key.role-match,
  .btree-key.role-new { fill: var(--success); }
  .btree-key.role-promoted,
  .btree-key.role-borrowed { fill: var(--warning); }
  .btree-key.role-deleted { fill: var(--danger); }

  /* 轻盈无框外侧文字注释 */
  .btree-note {
    fill: var(--anim-muted);
    font-family: var(--font-sans);
    font-size: 11.5px;
    font-weight: 600;
  }
  .btree-note.state-active { fill: var(--accent-strong); }
  .btree-note.state-highlight { fill: var(--warning); }
  .btree-note.state-overflow,
  .btree-note.state-underflow { fill: var(--danger); }
  .btree-note.state-done { fill: var(--success); }

  .btree-miss-line {
    stroke: var(--danger);
    stroke-width: 1.7;
    stroke-dasharray: 4 3;
  }
  .btree-miss-box {
    fill: color-mix(in oklab, var(--danger) 12%, var(--surface));
    stroke: var(--danger);
    stroke-width: 1.45;
    stroke-dasharray: 3 2;
  }
  .btree-miss-text {
    fill: var(--danger);
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-weight: 700;
  }

  .btree-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem 1.1rem;
    padding-top: 0.65rem;
    border-top: 1px solid var(--anim-line);
    color: var(--anim-muted);
    font-size: 0.7rem;
  }
  .btree-legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.34rem;
  }
  .btree-dot {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 3px;
    border: 1.2px solid currentcolor;
  }
  .dot-active { color: var(--accent); background: color-mix(in oklab, var(--accent) 20%, var(--surface)); }
  .dot-highlight,
  .dot-warning { color: var(--warning); background: color-mix(in oklab, var(--warning) 20%, var(--surface)); }
  .dot-done { color: var(--success); background: color-mix(in oklab, var(--success) 20%, var(--surface)); }
  .dot-danger { color: var(--danger); background: color-mix(in oklab, var(--danger) 20%, var(--surface)); }

  @media (prefers-reduced-motion: reduce) {
    .btree-box,
    .btree-pill {
      transition: none;
    }
  }
</style>
