<script lang="ts">
  import { untrack } from 'svelte';

  import Icon from '@/components/ui/Icon.svelte';
  import { iArrowClockwise } from '@/lib/icons.generated';
  import {
    createMinStackTrace,
    MIN_STACK_DEFAULT_OPS,
    MIN_STACK_LIMITS,
    MIN_STACK_MODE_INFO,
    MIN_STACK_MODES,
    type MinStackMode,
    type MinStackTrace,
  } from '@/lib/animations/min-stack';

  import AnimationControls from './AnimationControls.svelte';
  import AnimationField from './AnimationField.svelte';
  import AnimationShell from './AnimationShell.svelte';
  import StepExplanation from './StepExplanation.svelte';
  import type { AnimationProps } from './mount';
  import { createPlayback } from './playback.svelte';

  let { config }: AnimationProps = $props();

  const defaults = untrack(() => {
    const rawMode = typeof config.mode === 'string' ? config.mode : 'sync';
    const mode: MinStackMode = (MIN_STACK_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as MinStackMode)
      : 'sync';
    const ops = typeof config.ops === 'string' && config.ops.trim()
      ? config.ops
      : MIN_STACK_DEFAULT_OPS[mode];
    return { mode, ops };
  });

  let mode = $state<MinStackMode>(defaults.mode);
  let draft = $state(defaults.ops);
  let appliedOps = $state(defaults.ops);
  let trace = $state<MinStackTrace>(createMinStackTrace(defaults.mode, defaults.ops));
  let error = $state('');

  const player = createPlayback(() => trace.steps.length);
  const step = $derived(trace.steps[player.index]);
  const info = $derived(MIN_STACK_MODE_INFO[mode]);

  const phaseLabel = $derived(
    {
      start: '准备',
      push: '入栈',
      pop: '出栈',
      top: '查栈顶',
      getMin: '查极值',
      done: '完成',
    }[step.phase],
  );

  function opCellState(index: number) {
    if (index === step.opIndex) return 'current' as const;
    if (index < step.processed) return 'matched' as const;
    return 'idle' as const;
  }

  function switchMode(nextMode: MinStackMode) {
    if (nextMode === mode) return;
    if (player.playing) player.toggle();
    mode = nextMode;
    try {
      trace = createMinStackTrace(nextMode, appliedOps);
      player.reset();
      error = '';
    } catch (cause) {
      error = (cause as Error).message;
    }
  }

  function applyOps() {
    if (player.playing) player.toggle();
    try {
      const next = createMinStackTrace(mode, draft);
      trace = next;
      appliedOps = draft;
      player.reset();
      error = '';
    } catch (cause) {
      error = (cause as Error).message;
    }
  }
</script>

<AnimationShell
  title={`最小栈：${info.label}`}
  meta={`${trace.ops.length} 步操作 · 逻辑 ${step.logicalSize} / 槽位 ${step.physicalSlots}`}
>
  {#snippet configuration()}
    <div class="ms-modes" role="tablist" aria-label="最小栈实现方式切换">
      {#each MIN_STACK_MODES as item}
        <button
          type="button"
          role="tab"
          class="ms-mode-btn"
          class:active={mode === item}
          aria-selected={mode === item}
          onclick={() => switchMode(item)}
        >
          {MIN_STACK_MODE_INFO[item].shortLabel}
        </button>
      {/each}
    </div>
    <p class="ms-subtitle">{info.subtitle}</p>
    <form
      class="ms-inputs"
      onsubmit={(event) => {
        event.preventDefault();
        applyOps();
      }}
    >
      <AnimationField
        bind:value={draft}
        label="操作序列"
        hint="支持 push(x) / 整数 / pop / top / getMin，最多 18 步"
        maxlength={MIN_STACK_LIMITS.maxInputLength}
        invalid={Boolean(error)}
      />
      <button class="ms-apply" type="submit"><Icon icon={iArrowClockwise} size={14} />重新演示</button>
    </form>
    {#if error}<p class="ms-error" role="alert">{error}</p>{/if}
  {/snippet}

  <div class="ms-ops" aria-label="操作序列执行进度">
    {#each trace.ops as op, index}
      <span class="ms-op-chip" data-state={opCellState(index)}>{op.label}</span>
    {/each}
  </div>

  <div class="ms-stage">
    <div class="ms-stacks" aria-label="栈内存状态视图">
      <!-- 主栈（双栈模式下为 dataStack，单栈模式下为 diffStack 或内联栈） -->
      <div class="ms-stack-col">
        <div class="ms-stack-head">
          <span class="ms-stack-name">{info.primaryTitle}</span>
          <span class="ms-stack-count">{step.primaryStack.length} 格</span>
        </div>
        <div class="ms-stack-well">
          <span class="ms-mark top">栈顶</span>
          <div class="ms-stack-body">
            {#each [...step.primaryStack].reverse() as slot, idx}
              <div
                class="ms-slot"
                class:is-top={idx === 0}
                class:is-active={slot.active}
                class:is-backup={slot.kind === 'backup'}
                class:is-neg={slot.kind === 'neg-diff'}
              >
                <b class="ms-slot-val">{slot.value}</b>
                {#if slot.tag}<span class="ms-slot-tag">{slot.tag}</span>{/if}
              </div>
            {/each}
            {#if step.primaryStack.length === 0}<p class="ms-empty">栈为空</p>{/if}
          </div>
          <span class="ms-mark bottom">栈底</span>
        </div>
      </div>

      <!-- 辅助栈（仅双栈模式显示）或 minVal 寄存器（单栈模式显示） -->
      {#if step.auxStack !== null && info.auxTitle}
        <div class="ms-stack-col">
          <div class="ms-stack-head">
            <span class="ms-stack-name aux">{info.auxTitle}</span>
            <span class="ms-stack-count">{step.auxStack.length} 格</span>
          </div>
          <div class="ms-stack-well aux">
            <span class="ms-mark top">栈顶</span>
            <div class="ms-stack-body aux">
              {#each [...step.auxStack].reverse() as slot, idx}
                <div class="ms-slot is-min" class:is-top={idx === 0} class:is-active={slot.active}>
                  <b class="ms-slot-val">{slot.value}</b>
                  {#if slot.tag}<span class="ms-slot-tag">{slot.tag}</span>{/if}
                </div>
              {/each}
              {#if step.auxStack.length === 0}<p class="ms-empty">栈为空</p>{/if}
            </div>
            <span class="ms-mark bottom">栈底</span>
          </div>
        </div>
      {:else}
        <div class="ms-register-col">
          <div class="ms-register-card" data-tone={step.tone}>
            <span class="ms-reg-label">寄存器 minVal</span>
            <strong class="ms-reg-value">{step.minVal}</strong>
            <span class="ms-reg-note">
              {mode === 'diff' ? '负差值槽位暗藏旧 minVal' : '虚线槽位为旧 minVal 备份'}
            </span>
          </div>
          <div class="ms-legend">
            {#if mode === 'diff'}
              <span class="ms-legend-item"><i class="ms-swatch normal"></i>diff &gt;= 0（未更新极值）</span>
              <span class="ms-legend-item"><i class="ms-swatch warn"></i>diff &lt; 0（刷新极值，藏旧 min）</span>
            {:else}
              <span class="ms-legend-item"><i class="ms-swatch normal"></i>真实入栈元素</span>
              <span class="ms-legend-item"><i class="ms-swatch dashed"></i>内联垫底的旧 minVal 备份</span>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <aside class="ms-side">
      <div class="ms-panel-head">
        <span>当前动作</span>
        <small>{phaseLabel}</small>
      </div>
      {#if step.actionRows.length === 0}
        <p class="ms-side-empty">点击播放或单步按钮，逐条观察入栈、出栈与极值回退过程。</p>
      {:else}
        {#each step.actionRows as row}
          <div class="ms-op-row" data-tone={row.tone}>
            <span>{row.label}</span>
            <b>{row.value}</b>
          </div>
        {/each}
      {/if}
      {#if step.formula}
        <div class="ms-formula" data-tone={step.tone}>{step.formula}</div>
      {/if}
    </aside>
  </div>

  <StepExplanation phase={phaseLabel} description={step.description} tone={step.tone} />

  {#snippet controls()}
    <AnimationControls {player} total={trace.steps.length} />
  {/snippet}
</AnimationShell>

<style>
  .ms-modes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 0.55rem;
  }
  .ms-mode-btn {
    padding: 0.32rem 0.72rem;
    border: 1px solid var(--anim-line);
    border-radius: 999px;
    background: var(--anim-inset);
    color: var(--fg-muted);
    font-size: 0.74rem;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
  }
  .ms-mode-btn:hover {
    border-color: var(--accent);
    color: var(--fg);
  }
  .ms-mode-btn.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent-strong);
  }
  .ms-subtitle {
    margin: 0 0 0.75rem;
    color: var(--anim-muted);
    font-size: 0.74rem;
  }
  .ms-inputs {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 0.75rem;
  }
  .ms-apply {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    height: 2.5rem;
    padding-inline: 0.85rem;
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--accent-strong);
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 160ms ease, transform 160ms var(--ease-out-expo);
  }
  .ms-apply:hover {
    background: color-mix(in oklab, var(--accent) 18%, var(--surface));
  }
  .ms-apply:active {
    transform: translateY(1px);
  }
  .ms-error {
    margin: 0.65rem 0 0;
    color: var(--danger);
    font-size: 0.75rem;
  }
  .ms-ops {
    display: flex;
    flex-wrap: wrap;
    gap: 0.36rem;
    overflow-x: auto;
    padding: 0.2rem 0.2rem 1rem;
    border-bottom: 1px solid var(--anim-line);
  }
  .ms-op-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2rem;
    padding: 0.22rem 0.58rem;
    border: 1px solid var(--anim-line);
    border-radius: 7px;
    background: transparent;
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 600;
    white-space: nowrap;
    transition: border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease, color 180ms ease;
  }
  .ms-op-chip[data-state='current'] {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent) 16%, var(--surface));
    box-shadow: 0 0 0 2px color-mix(in oklab, var(--accent) 13%, transparent);
    color: var(--accent-strong);
  }
  .ms-op-chip[data-state='matched'] {
    border-color: color-mix(in oklab, var(--success) 55%, var(--anim-line));
    background: color-mix(in oklab, var(--success) 10%, transparent);
    color: var(--fg);
  }
  .ms-stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 15.5rem;
    gap: 1.25rem;
    margin-top: 0.9rem;
  }
  .ms-stacks {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 1.5rem;
    overflow-x: auto;
    min-width: 0;
    padding-bottom: 0.25rem;
  }
  .ms-stack-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 8.4rem;
  }
  .ms-stack-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    width: 100%;
    margin-bottom: 0.35rem;
  }
  .ms-stack-name {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 700;
  }
  .ms-stack-name.aux {
    color: var(--accent-strong);
  }
  .ms-stack-count {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.66rem;
  }
  .ms-stack-well {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    width: 8.6rem;
    min-height: 12.2rem;
  }
  .ms-stack-body {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.24rem;
    min-height: 9.8rem;
    padding: 0.35rem 0.35rem 0.4rem;
    border: 2px solid var(--anim-line-strong);
    border-top: 0;
    border-bottom-left-radius: 10px;
    border-bottom-right-radius: 10px;
    background: color-mix(in oklab, var(--anim-panel) 45%, transparent);
  }
  .ms-stack-body.aux {
    border-color: color-mix(in oklab, var(--accent) 65%, var(--anim-line-strong));
    background: color-mix(in oklab, var(--accent-soft) 35%, transparent);
  }
  .ms-mark {
    padding: 0.24rem 0;
    color: var(--anim-muted);
    font-size: 0.66rem;
    text-align: center;
  }
  .ms-mark.top {
    color: var(--accent-strong);
    font-weight: 600;
  }
  .ms-slot {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-height: 2.15rem;
    padding: 0.2rem 0.45rem;
    border: 1px solid var(--anim-line-strong);
    border-radius: 7px;
    background: var(--anim-inset);
    transition: background-color 180ms ease, border-color 180ms ease;
  }
  .ms-slot-val {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.9rem;
    font-weight: 700;
  }
  .ms-slot-tag {
    padding: 0.06rem 0.34rem;
    border-radius: 999px;
    background: color-mix(in oklab, var(--fg) 10%, transparent);
    color: var(--fg-muted);
    font-size: 0.6rem;
    font-weight: 700;
    line-height: 1.3;
    white-space: nowrap;
  }
  .ms-slot.is-min {
    border-color: color-mix(in oklab, var(--accent) 45%, var(--anim-line));
    background: var(--accent-soft);
  }
  .ms-slot.is-min .ms-slot-val {
    color: var(--accent-strong);
  }
  .ms-slot.is-min .ms-slot-tag {
    background: color-mix(in oklab, var(--accent) 18%, var(--surface));
    color: var(--accent-strong);
  }
  .ms-slot.is-backup {
    border-style: dashed;
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 14%, var(--surface));
  }
  .ms-slot.is-backup .ms-slot-val,
  .ms-slot.is-backup .ms-slot-tag {
    color: var(--warning);
  }
  .ms-slot.is-neg {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 16%, var(--surface));
  }
  .ms-slot.is-neg .ms-slot-val,
  .ms-slot.is-neg .ms-slot-tag {
    color: var(--warning);
  }
  .ms-slot.is-active {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent) 22%, var(--surface));
  }
  .ms-slot.is-active .ms-slot-val {
    color: var(--accent-strong);
  }
  .ms-slot.is-neg.is-active,
  .ms-slot.is-backup.is-active {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 26%, var(--surface));
  }
  .ms-slot.is-neg.is-active .ms-slot-val,
  .ms-slot.is-backup.is-active .ms-slot-val {
    color: var(--warning);
  }
  .ms-empty {
    margin: 0;
    padding: 0 0 0.7rem;
    color: var(--anim-muted);
    font-size: 0.72rem;
    text-align: center;
  }
  .ms-register-col {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.75rem;
    min-width: 10.5rem;
    max-width: 12.5rem;
    padding-bottom: 1.55rem;
  }
  .ms-register-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.9rem 0.85rem;
    border: 1.5px solid var(--accent);
    border-radius: 12px;
    background: color-mix(in oklab, var(--accent) 10%, var(--surface));
    text-align: center;
  }
  .ms-register-card[data-tone='warning'] {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 12%, var(--surface));
  }
  .ms-register-card[data-tone='success'] {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 10%, var(--surface));
  }
  .ms-reg-label {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    font-weight: 600;
  }
  .ms-reg-value {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1.25;
  }
  .ms-reg-note {
    color: var(--anim-muted);
    font-size: 0.66rem;
    line-height: 1.45;
  }
  .ms-legend {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    color: var(--anim-muted);
    font-size: 0.68rem;
  }
  .ms-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
  }
  .ms-swatch {
    display: inline-block;
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 4px;
    flex-shrink: 0;
  }
  .ms-swatch.normal {
    border: 1px solid var(--anim-line-strong);
    background: var(--anim-inset);
  }
  .ms-swatch.warn {
    border: 1px solid var(--warning);
    background: color-mix(in oklab, var(--warning) 18%, var(--surface));
  }
  .ms-swatch.dashed {
    border: 1px dashed var(--warning);
    background: color-mix(in oklab, var(--warning) 14%, var(--surface));
  }
  .ms-side {
    min-width: 0;
    padding-left: 1.1rem;
    border-left: 1px solid var(--anim-line);
  }
  .ms-panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    color: var(--fg-muted);
    font-size: 0.74rem;
    font-weight: 650;
  }
  .ms-panel-head small {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.64rem;
    font-weight: 500;
  }
  .ms-side-empty {
    margin: 0;
    padding: 0.2rem 0 0;
    color: var(--anim-muted);
    font-size: 0.73rem;
    line-height: 1.65;
  }
  .ms-op-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.42rem 0;
    border-bottom: 1px dashed var(--anim-line);
    color: var(--anim-muted);
    font-size: 0.72rem;
  }
  .ms-op-row b {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.84rem;
    font-weight: 650;
    text-align: right;
  }
  .ms-op-row[data-tone='accent'] b {
    color: var(--accent-strong);
  }
  .ms-op-row[data-tone='success'] b {
    color: var(--success);
  }
  .ms-op-row[data-tone='warning'] b {
    color: var(--warning);
  }
  .ms-op-row[data-tone='danger'] b {
    color: var(--danger);
  }
  .ms-formula {
    margin-top: 0.65rem;
    padding: 0.52rem 0.62rem;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: color-mix(in oklab, var(--accent) 12%, var(--surface));
    color: var(--accent-strong);
    font-family: var(--font-mono);
    font-size: 0.76rem;
    font-weight: 650;
    text-align: center;
    word-break: break-word;
  }
  .ms-formula[data-tone='warning'] {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 12%, var(--surface));
    color: var(--warning);
  }
  .ms-formula[data-tone='success'] {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 10%, var(--surface));
    color: var(--success);
  }
  @media (width < 44rem) {
    .ms-stage {
      grid-template-columns: 1fr;
    }
    .ms-side {
      padding: 0.9rem 0 0;
      border-top: 1px solid var(--anim-line);
      border-left: 0;
    }
  }
  @media (width < 28rem) {
    .ms-inputs {
      grid-template-columns: 1fr;
    }
    .ms-apply {
      width: 100%;
    }
    .ms-stacks {
      justify-content: flex-start;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ms-mode-btn,
    .ms-apply,
    .ms-op-chip,
    .ms-slot {
      transition: none;
    }
  }
</style>
