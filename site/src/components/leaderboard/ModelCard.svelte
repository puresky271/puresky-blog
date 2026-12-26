<script lang="ts">
  import Icon from '@/components/ui/Icon.svelte';
  import { iCaretRight } from '@/lib/icons.generated';
  import { SCORE_LABELS, type RankedModel, type ScoreKey } from '@/lib/leaderboard';
  import ModelIcon from './ModelIcon.svelte';

  let { model, onselect, metric = null, compact = false }: {
    model: RankedModel;
    onselect?: (id: string) => void;
    metric?: ScoreKey | null;
    compact?: boolean;
  } = $props();

  const score = $derived(metric ? model.subscores[metric] : undefined);
</script>

{#snippet body()}
  <span class="head">
    <ModelIcon vendor={model.vendor} name={model.name} icon={model.icon} size={compact ? 30 : 36} />
    <span class="identity">
      <span class="name">{model.name}</span>
      <span class="vendor">{model.vendor}</span>
    </span>
    {#if onselect}<span class="arrow"><Icon icon={iCaretRight} size={14} /></span>{/if}
  </span>
  {#if !compact}<span class="blurb">{model.blurb}</span>{/if}
  {#if metric}
    <span class="detail score">
      <span>{SCORE_LABELS[metric]}</span>
      <span class="track" aria-hidden="true"><span style:width={`${score ?? 0}%`}></span></span>
      <b>{score ?? '—'}</b>
    </span>
  {:else if model.catalog}
    <span class="detail prices">
      <span>输入 <b>{model.priceInLabel}</b></span>
      <span>输出 <b>{model.priceOutLabel}</b></span>
      <span class="context" title={model.catalog.contextLength?.toLocaleString('zh-CN')}>
        上下文 {model.contextLabel}
      </span>
    </span>
  {:else}
    <span class="detail">暂无报价</span>
  {/if}
{/snippet}

{#if onselect}
  <button type="button" class="model-card" class:compact onclick={() => onselect(model.id)} aria-haspopup="dialog">
    {@render body()}
  </button>
{:else}
  <div class="model-card" class:compact>{@render body()}</div>
{/if}

<style>
  .model-card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.65rem;
    width: 100%;
    height: 100%;
    min-width: 0;
    padding: 1rem 1.1rem 0.9rem;
    text-align: left;
    color: var(--fg);
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 14px;
    transition: border-color 180ms, box-shadow 180ms;
  }
  .head { display: flex; align-items: center; gap: 0.7rem; }
  .identity { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; }
  .name { font-size: 1rem; font-weight: 620; letter-spacing: -0.015em; line-height: 1.35; overflow-wrap: anywhere; }
  .vendor, .arrow { color: var(--fg-muted); font-size: 0.75rem; }
  .arrow { margin-left: auto; transition: transform 180ms var(--ease-out-expo); }
  .blurb { color: var(--fg-muted); font-size: 0.84375rem; line-height: 1.55; }
  .detail {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    margin-top: auto;
    padding-top: 0.55rem;
    border-top: 1px solid var(--line);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-muted);
    min-height: 1.75rem;
  }
  .prices { flex-wrap: wrap; gap: 0.15rem 0.65rem; }
  .detail b { color: var(--fg); font-weight: 560; font-size: 0.8125rem; }
  .context { margin-left: auto; }
  .score b { min-width: 1.5rem; text-align: right; }
  .track { flex: 1; background: var(--surface-3); height: 5px; border-radius: 99px; }
  .track > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--tier, var(--accent));
    transition: width 240ms var(--ease-out-expo);
  }
  .compact { padding: 0.75rem 1rem; }
  @media (hover: hover) {
    button:hover {
      border-color: color-mix(in oklab, var(--tier, var(--accent)) 56%, var(--line));
      box-shadow: var(--shadow-sm);
    }
    button:hover .arrow { color: var(--accent); transform: translateX(2px); }
  }
  @container tier-board (width < 38rem) {
    .model-card { gap: 0.38rem; padding: 0.85rem 0.95rem; }
    .head { gap: 0.6rem; }
    .identity { flex-flow: row wrap; align-items: baseline; column-gap: 0.45rem; }
    .name { font-size: 0.9375rem; }
    .blurb { font-size: 0.8125rem; }
    .detail { min-height: 1.35rem; padding-top: 0; border-top: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .model-card, .track > span, .arrow { transition: none; }
  }
</style>
