<script lang="ts">
  /**
   * LeaderboardView.svelte — 模型榜单页的主体（Svelte 岛屿）。
   *
   * 在榜模型按个人档位排列，待评模型只展示外部目录数据。
   */
  import { onMount } from 'svelte';

  import Icon from '@/components/ui/Icon.svelte';
  import { iArchive, iCaretDown } from '@/lib/icons.generated';
  import { anchorOf, retiredModels, SCORE_KEYS, SCORE_LABELS } from '@/lib/leaderboard';
  import type { CatalogEntry, RankedModel, ScoreKey } from '@/lib/leaderboard';

  import ModelCard from './ModelCard.svelte';
  import ModelDrawer from './ModelDrawer.svelte';
  import ModelWatchlist from './ModelWatchlist.svelte';
  import TierBoard from './TierBoard.svelte';

  let { models, pending, hasCatalog }: {
    models: RankedModel[];
    pending: (CatalogEntry & { icon?: string })[];
    hasCatalog: boolean;
  } = $props();

  let metric = $state<ScoreKey | null>(null);
  let selectedId = $state<string | null>(null);

  const retired = $derived(retiredModels(models));
  const selected = $derived(models.find((model) => model.id === selectedId) ?? null);

  /** 只替换地址栏的 hash，不新增历史记录。 */
  function writeHash(hash: string | null) {
    if (typeof history === 'undefined') return;
    const path = `${location.pathname}${location.search}${hash ? `#${hash}` : ''}`;
    try {
      history.replaceState(history.state, '', path);
    } catch {
      // 沙箱或特殊环境里改不了地址栏时不阻断交互。
    }
  }

  function select(id: string) {
    const model = models.find((item) => item.id === id);
    if (!model) return;
    selectedId = model.id;
    writeHash(anchorOf(model.id));
  }

  function close() {
    selectedId = null;
    writeHash(null);
  }

  function syncHash() {
    const raw = location.hash.replace(/^#/, '');
    let target = raw;
    try {
      target = decodeURIComponent(raw);
    } catch {
      // hash 不是合法编码就按原样比。
    }
    const model = models.find((item) => anchorOf(item.id) === target);
    selectedId = model?.id ?? null;
  }

  onMount(() => {
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  });
</script>

<div class="leaderboard">
  <div class="toolbar">
    <div class="metrics" role="group" aria-label="卡片显示内容">
      <button type="button" aria-pressed={metric === null} onclick={() => (metric = null)}>总览</button>
      {#each SCORE_KEYS as key (key)}
        <button type="button" aria-pressed={metric === key} onclick={() => (metric = key)}>{SCORE_LABELS[key]}</button>
      {/each}
    </div>
    <p aria-live="polite">
      {#if metric}个人评分 · 满分 100，保留档内顺序
      {:else if hasCatalog}输入 / 输出 · 美元 / 百万 token
      {:else}暂时无法获取 OpenRouter 报价{/if}
    </p>
  </div>

  <TierBoard items={models} selectedId={selectedId ?? undefined} onselect={select} {metric} />

  {#if retired.length}
    <details class="retired">
      <summary class="retired-summary">
        <Icon icon={iArchive} size={16} class="text-fg-subtle" />
        <span>已下榜</span>
        <span class="retired-count tabular">{retired.length}</span>
        <span class="retired-hint">看看为什么不用了</span>
        <span class="caret"><Icon icon={iCaretDown} size={14} /></span>
      </summary>
      <ul class="retired-list">
        {#each retired as model (model.id)}
          <li>
            <ModelCard model={model} onselect={select} compact />
          </li>
        {/each}
      </ul>
    </details>
  {/if}
  {#if pending.length}<ModelWatchlist items={pending} />{/if}
</div>

<ModelDrawer model={selected} onclose={close} />

<style>
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem 1rem;
    border-bottom: 1px solid var(--line-strong);
  }
  .toolbar p { color: var(--fg-muted); font-size: 0.78rem; }
  .metrics { display: flex; gap: 1.6rem; }
  .metrics button {
    font-size: 0.90625rem;
    font-weight: 540;
    padding: 0.8rem 0.1rem;
    color: var(--fg-muted);
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    transition: color 160ms, border-color 160ms;
  }
  .metrics button:hover { color: var(--fg); }
  .metrics button[aria-pressed='true'] { color: var(--accent-strong); border-color: var(--accent); }
  @media (width < 48rem) {
    .toolbar { border-bottom: 0; }
    .toolbar p { margin-top: 0.35rem; font-size: 0.75rem; }
    .metrics { width: 100%; justify-content: space-between; gap: 0.2rem; border-bottom: 1px solid var(--line-strong); }
    .metrics button { font-size: 0.84375rem; }
  }

  .retired {
    margin-top: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .retired-summary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.95rem 1.1rem;
    font-size: 0.9375rem;
    font-weight: 500;
    color: var(--fg);
    list-style: none;
    cursor: pointer;
    user-select: none;
  }
  .retired-summary::-webkit-details-marker {
    display: none;
  }
  .retired-summary:hover {
    color: var(--accent);
  }
  .retired-count {
    display: inline-grid;
    place-items: center;
    min-width: 1.5rem;
    height: 1.5rem;
    padding-inline: 0.4rem;
    border-radius: 999px;
    background: var(--surface-2);
    font-size: 0.75rem;
    color: var(--fg-muted);
  }
  .retired-hint {
    margin-left: auto;
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--fg-subtle);
  }
  .caret {
    display: inline-grid;
    place-items: center;
    color: var(--fg-subtle);
    transition: transform 200ms var(--ease-out-expo);
  }
  .retired[open] .caret {
    transform: rotate(180deg);
  }

  .retired-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 0.75rem;
    padding: 0 1rem 1rem;
  }

  @media (width < 40rem) {
    .retired-hint {
      display: none;
    }
  }
</style>
