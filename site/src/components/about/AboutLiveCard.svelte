<script lang="ts">
  /**
   * AboutLiveCard.svelte — 关于页右侧的站点与开发概览卡。
   *
   * 集中展示博客与 GitHub 的核心统计、时间线与关注方向；
   * 头像与身份信息已移至左侧简介开头，让左右两栏顶底自然对齐。
   */
  import { onMount } from 'svelte';

  import type { GitHubOverview } from '@shared/github';

  import { formatCount, formatRelative } from '@/lib/format';
  import { githubLive } from '@/lib/github-live.svelte';

  interface Props {
    snapshot: GitHubOverview | null;
    focus: readonly string[];
    postCount: number;
    tagCount: number;
    totalWords: number;
    firstPostDate: string;
  }

  let { snapshot, focus, postCount, tagCount, totalWords, firstPostDate }: Props = $props();

  // 只用首屏快照初始化一次，后续更新走 githubLive。
  // svelte-ignore state_referenced_locally
  githubLive.seed(snapshot);
  const data = $derived(githubLive.data as GitHubOverview | null);

  let now = $state<Date | null>(null);
  onMount(() => {
    now = new Date();
    void githubLive.refresh().then(() => (now = new Date()));
  });

  const contribTotal = $derived(data?.calendar?.total ?? null);
  const repoCount = $derived(data ? githubLive.repoCount : null);
  const starsTotal = $derived(data?.totals.stars ?? null);
</script>

<aside class="card live-card" aria-label="站点与开发概览">
  <div class="card-head">
    <p class="card-title">现在</p>
    {#if data}
      <p class="freshness" title={new Date(data.fetchedAt).toLocaleString('zh-CN')}>
        <span class="state-dot" class:is-live={githubLive.status === 'live'} aria-hidden="true"></span>
        {#if githubLive.status === 'live'}
          实时数据
        {:else if githubLive.status === 'refreshing'}
          同步中
        {:else}
          {now ? formatRelative(data.fetchedAt, now) : '构建快照'}
        {/if}
      </p>
    {/if}
  </div>

  <dl class="metrics">
    <div>
      <dt>文章</dt>
      <dd class="tabular">{postCount} 篇</dd>
    </div>
    <div>
      <dt>全站字数</dt>
      <dd class="tabular">{totalWords.toLocaleString('zh-CN')} 字</dd>
    </div>
    <div>
      <dt>年度贡献</dt>
      <dd class="tabular">{contribTotal !== null ? `${formatCount(contribTotal)} 次` : '—'}</dd>
    </div>
    <div>
      <dt>公开仓库</dt>
      <dd class="tabular">{repoCount !== null ? `${formatCount(repoCount)} 个` : '—'}</dd>
    </div>
  </dl>

  <dl class="ledger">
    <div>
      <dt>第一篇</dt>
      <dd class="tabular">{firstPostDate}</dd>
    </div>
    <div>
      <dt>标签词表</dt>
      <dd class="tabular">{tagCount} 个</dd>
    </div>
    {#if starsTotal !== null}
      <div>
        <dt>获得 Star</dt>
        <dd class="tabular">{formatCount(starsTotal)}</dd>
      </div>
    {/if}
  </dl>

  <div class="focus-block">
    <p class="focus-title">关注方向</p>
    <p class="focus-copy">{focus.join(' · ')}</p>
  </div>
</aside>

<style>
  .live-card {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    height: 100%;
    padding: 1.5rem;
  }
  @media (width >= 64rem) {
    .live-card {
      justify-content: space-between;
    }
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .card-title {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--fg);
  }
  .freshness {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8125rem;
    color: var(--fg-subtle);
  }
  .state-dot {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--fg-subtle);
  }
  .state-dot.is-live {
    background: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 20%, transparent);
  }

  .metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.15rem 1rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--line);
  }
  .metrics dt {
    font-size: 0.8125rem;
    color: var(--fg-muted);
  }
  .metrics dd {
    margin-top: 0.2rem;
    font-size: 1.25rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--fg);
  }

  .ledger {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--line);
  }
  .ledger > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1rem;
    font-size: 0.875rem;
  }
  .ledger dt {
    color: var(--fg-muted);
  }
  .ledger dd {
    color: var(--fg);
  }

  .focus-block {
    padding-top: 1.25rem;
    border-top: 1px solid var(--line);
  }
  .focus-title {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--fg);
  }
  .focus-copy {
    margin-top: 0.4rem;
    font-size: 0.875rem;
    line-height: 1.75;
    color: var(--fg-muted);
  }
</style>
