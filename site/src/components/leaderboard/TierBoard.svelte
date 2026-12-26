<script lang="ts">
  /** 站点与编辑器预览共用。切换分项只改变显示的指标，保留作者的档内顺序。 */
  import { groupByTier, tierVar, type RankedModel, type ScoreKey } from '@/lib/leaderboard';
  import ModelCard from './ModelCard.svelte';

  let { items, selectedId, onselect, metric = null }: {
    items: RankedModel[];
    selectedId?: string;
    onselect?: (id: string) => void;
    metric?: ScoreKey | null;
  } = $props();

  const groups = $derived(groupByTier(items));
</script>

<div class="board">
  {#each groups as group (group.tier.id)}
    <section class="tier" style:--tier={tierVar(group.tier.id)} aria-labelledby={`tier-${group.tier.id}`}>
      <div class="tier-head">
        <h2 id={`tier-${group.tier.id}`}>{group.tier.name}<span>{group.items.length}<span class="sr-only"> 个模型</span></span></h2>
        <p>{group.tier.blurb}</p>
      </div>
      {#if group.items.length}
        <ul class="tier-cards">
          {#each group.items as item (item.id)}
            <li class:selected={selectedId === item.id}>
              <ModelCard model={item} {onselect} {metric} />
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">这一档还没有模型。</p>
      {/if}
    </section>
  {/each}
</div>

<style>
  /* 以实际版心为准，同一个榜单在编辑器的窄栏里也能完整显示。 */
  .board { container: tier-board / inline-size; }
  .tier {
    display: grid;
    grid-template-columns: 17% minmax(0, 1fr);
    gap: 1.35rem;
    padding-block: 1.25rem;
    border-bottom: 1px solid var(--line);
  }
  .tier-head { padding-top: 0.7rem; }
  h2 { display: flex; align-items: center; gap: 0.6rem; font-size: 1.2rem; font-weight: 670; letter-spacing: -0.02em; }
  h2::before { content: ''; width: 5px; height: 1.25rem; border-radius: 4px; background: var(--tier); }
  h2 > span { font-size: 0.875rem; color: var(--fg-muted); font-variant-numeric: tabular-nums; font-weight: 450; }
  p { font-size: 0.8125rem; color: var(--fg-muted); line-height: 1.65; }
  .tier-head p { margin-top: 0.4rem; }
  .tier-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.85rem; }
  li { min-width: 0; border-radius: 14px; }
  .selected { box-shadow: 0 0 0 2px var(--tier); }
  .empty { align-self: center; }
  @container tier-board (width < 62rem) {
    .tier { grid-template-columns: minmax(0, 1fr); gap: 0.8rem; }
    .tier-head { display: flex; align-items: baseline; gap: 0.4rem 1rem; flex-wrap: wrap; padding: 0; }
    .tier-head p { margin: 0; }
    h2 { font-size: 1.05rem; }
  }
  @container tier-board (width < 49rem) {
    .tier-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container tier-board (width < 38rem) {
    .tier-cards { grid-template-columns: minmax(0, 1fr); gap: 0.5rem; }
    .tier-head { display: block; }
    .tier-head p { margin-top: 0.25rem; }
  }
</style>
