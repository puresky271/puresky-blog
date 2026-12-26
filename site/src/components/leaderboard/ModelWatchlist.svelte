<script lang="ts">
  import Icon from '@/components/ui/Icon.svelte';
  import { iArrowUpRight } from '@/lib/icons.generated';
  import { formatContext, formatPrice, type CatalogEntry } from '@/lib/leaderboard';
  import ModelIcon from './ModelIcon.svelte';

  let { items }: { items: (CatalogEntry & { icon?: string })[] } = $props();
</script>

<section id="watchlist" aria-labelledby="watchlist-title">
  <h2 id="watchlist-title">待评新模型 <span class="tabular">{items.length}</span></h2>
  <p>按 OpenRouter 收录日期排列，价格为美元 / 百万 token。<a href="https://artificialanalysis.ai/leaderboards/models" target="_blank" rel="noopener noreferrer">Artificial Analysis 智能指数</a>仅供参考，不计入个人评分。</p>
  <table>
    <thead>
      <tr>
        <th scope="col">模型</th>
        <th scope="col" class="extra">收录日期</th>
        <th scope="col" class="extra">上下文</th>
        <th scope="col">输入</th>
        <th scope="col">输出</th>
        <th scope="col">智能指数</th>
      </tr>
    </thead>
    <tbody>
      {#each items as item (item.id)}
        <tr>
          <th scope="row">
            <a href={`https://openrouter.ai/${item.id}`} target="_blank" rel="noopener noreferrer">
              <span class="mark"><ModelIcon vendor={item.vendor} name={item.name} icon={item.icon} size={32} /></span>
              <span>{item.name}<small>{item.created ?? '—'} · {formatContext(item.contextLength)}</small></span>
              <span class="external"><Icon icon={iArrowUpRight} size={13} /></span>
            </a>
          </th>
          <td class="extra">{item.created ?? '—'}</td>
          <td class="extra" title={item.contextLength?.toLocaleString('zh-CN')}>{formatContext(item.contextLength)}</td>
          <td>{formatPrice(item.priceIn)}</td>
          <td>{formatPrice(item.priceOut)}</td>
          <td>{item.intelligenceIndex ?? '—'}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>

<style>
  section { container-type: inline-size; margin-top: 2.5rem; scroll-margin-top: 6rem; }
  h2 { font-size: 1.375rem; font-weight: 650; letter-spacing: -0.025em; }
  h2 span { margin-left: 0.3rem; font-size: 0.9375rem; font-weight: 450; color: var(--fg-muted); }
  p { color: var(--fg-muted); font-size: 0.84375rem; line-height: 1.75; margin: 0.5rem 0 1rem; }
  p a { color: var(--accent-strong); }
  a:hover { color: var(--accent); }
  table { width: 100%; border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  td, th { padding: 0.8rem 0.75rem; text-align: right; border-bottom: 1px solid var(--line); }
  th:first-child { text-align: left; padding-left: 0; font-weight: 550; }
  th:last-child, td:last-child { padding-right: 0; }
  thead th { color: var(--fg-muted); font-weight: 500; font-size: 0.8125rem; white-space: nowrap; }
  th a { display: inline-flex; align-items: center; gap: 0.75rem; vertical-align: middle; }
  .external { color: var(--fg-subtle); }
  small { display: none; }
  @container (width < 48rem) {
    .extra, .external { display: none; }
    small { display: block; margin-top: 0.2rem; color: var(--fg-muted); font-size: 0.6875rem; font-weight: 450; }
    table, thead th { font-size: 0.8rem; }
    td, th { padding-inline: 0.35rem; }
  }
  @container (width < 29rem) {
    .mark { display: none; }
    td, th { padding-inline: 0.22rem; }
    th:first-child { overflow-wrap: anywhere; }
  }
</style>
