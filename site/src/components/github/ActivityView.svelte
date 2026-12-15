<script lang="ts">
  /**
   * ActivityView.svelte — 关于页下方的编码记录与 GitHub 动态区块。
   *
   * 上方把 GitHub 贡献热力图与力扣提交热力图放进同一个可切换面板，
   * 并在同张面板内附带语言构成或提交摘要；下方左右排布最近动态与活跃仓库。
   * 首屏展示构建期快照，挂载后经 githubLive 从 worker 刷新。
   */
  import { onMount } from 'svelte';

  import type { GitHubOverview } from '@shared/github';

  import SubmissionGraph from '@/components/leetcode/SubmissionGraph.svelte';
  import Icon from '@/components/ui/Icon.svelte';
  import { LEETCODE } from '@/config';
  import { formatCount, formatDate, formatRelative } from '@/lib/format';
  import { githubLive } from '@/lib/github-live.svelte';
  import type { LeetCodeSubmissionCalendar } from '@/lib/leetcode';
  import { iArrowUpRight, iGitFork, iGithubLogo, iStar } from '@/lib/icons.generated';

  import ActivityList from './ActivityList.svelte';
  import ContributionGraph from './ContributionGraph.svelte';

  let {
    snapshot,
    username,
    leetcode,
  }: { snapshot: GitHubOverview | null; username: string; leetcode: LeetCodeSubmissionCalendar } = $props();

  // 只用首屏快照做一次初始化，后续更新交由 githubLive。
  // svelte-ignore state_referenced_locally
  githubLive.seed(snapshot);
  const data = $derived(githubLive.data as GitHubOverview | null);

  let now = $state<Date | null>(null);
  let activeHeatmap = $state<'github' | 'leetcode'>('github');

  onMount(() => {
    now = new Date();
    void githubLive.refresh().then(() => (now = new Date()));
  });

  const repos = $derived(
    data && 'repos' in data
      ? [...data.repos]
          .filter((r) => !r.archived)
          .sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt))
          .slice(0, 6)
      : []
  );
  const totalLangRepos = $derived(data?.languages.reduce((n, l) => n + l.repos, 0) ?? 0);
  const leetcodeBusiest = $derived(
    leetcode.days.reduce((best, day) => (day.count > best.count ? day : best), { date: '', count: 0, level: 0 })
  );
</script>

<section class="activity-wrap" aria-labelledby="activity-heading">
  <div class="activity-head">
    <div class="min-w-0">
      <h2 id="activity-heading" class="section-title">编码动态</h2>
      <p class="activity-desc">过去一年的开源提交、力扣刷题节奏与最近活跃的仓库。</p>
    </div>

    <div class="heat-tabs" role="tablist" aria-label="热力图来源切换">
      <button
        id="heat-tab-github"
        type="button"
        role="tab"
        class="heat-tab"
        aria-selected={activeHeatmap === 'github'}
        aria-controls="heat-panel-github"
        onclick={() => (activeHeatmap = 'github')}
      >
        <span>GitHub</span>
        {#if data?.calendar}
          <span class="tab-num tabular">{formatCount(data.calendar.total)}</span>
        {/if}
      </button>
      <button
        id="heat-tab-leetcode"
        type="button"
        role="tab"
        class="heat-tab"
        aria-selected={activeHeatmap === 'leetcode'}
        aria-controls="heat-panel-leetcode"
        onclick={() => (activeHeatmap = 'leetcode')}
      >
        <span>力扣</span>
        {#if leetcode.fetchedAt}
          <span class="tab-num tabular">{formatCount(leetcode.total)}</span>
        {/if}
      </button>
    </div>
  </div>

  <!--
    两个面板都保持在模板里并用 hidden 切换，而不是用 {#if activeHeatmap === ...} 条件挂载：
    Svelte 5 的 SSR 编译会剥掉 onclick，Rollup/Rolldown 会把默认未选中的分支当死代码裁掉，
    连带丢弃 SubmissionGraph 的作用域样式，导致构建产物里切到力扣热力图时完全没样式。
  -->
  <div class="card heat-stage">
    <div
      id="heat-panel-github"
      class="stage-panel"
      role="tabpanel"
      aria-labelledby="heat-tab-github"
      hidden={activeHeatmap !== 'github'}
    >
      <div class="stage-bar">
        <div class="min-w-0">
          <h3 class="stage-title">
            过去一年 <span class="tabular">{formatCount(data?.calendar?.total ?? 0)}</span> 次 GitHub 贡献
          </h3>
          {#if data}
            <p class="stage-meta" title={new Date(data.fetchedAt).toLocaleString('zh-CN')}>
              {githubLive.status === 'live'
                ? '实时数据'
                : `快照更新于 ${now ? formatRelative(data.fetchedAt, now) : '构建时'}`}
            </p>
          {/if}
        </div>
        <a
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          class="stage-link"
        >
          @{username}
          <Icon icon={iArrowUpRight} size={13} />
        </a>
      </div>

      <div class="stage-graph">
        {#if data?.calendar}
          <ContributionGraph calendar={data.calendar} cell={12} />
        {:else if !data}
          <div class="empty-inline">
            <Icon icon={iGithubLogo} size={22} class="text-fg-subtle" />
            <p>GitHub 数据暂时拉不到，可以稍后再看或直接去主页。</p>
          </div>
        {:else}
          <p class="text-sm text-fg-muted">贡献日历这次没拉到。</p>
        {/if}
      </div>

      {#if data?.languages.length}
        <div class="stage-foot">
          <div class="lang-head">
            <span class="foot-label">公开仓库语言分布</span>
            <span class="foot-note tabular">{totalLangRepos} 个带语言标记的仓库</span>
          </div>
          <div
            class="langbar"
            role="img"
            aria-label={data.languages.map((l) => `${l.name} ${l.repos} 个仓库`).join('，')}
          >
            {#each data.languages as lang}
              <span
                style="flex: {lang.repos}; background: {lang.color}"
                title={`${lang.name} · ${lang.repos} 个仓库`}
              ></span>
            {/each}
          </div>
          <ul class="langs">
            {#each data.languages as lang}
              <li>
                <span class="dot" style="background: {lang.color}"></span>
                <span class="text-fg">{lang.name}</span>
                <span class="tabular text-fg-subtle">{Math.round((lang.repos / totalLangRepos) * 100)}%</span>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>

    <div
      id="heat-panel-leetcode"
      class="stage-panel"
      role="tabpanel"
      aria-labelledby="heat-tab-leetcode"
      hidden={activeHeatmap !== 'leetcode'}
    >
      <div class="stage-bar">
        <div class="min-w-0">
          <h3 class="stage-title">
            过去一年 <span class="tabular">{leetcode.total.toLocaleString('zh-CN')}</span> 次力扣提交
          </h3>
          {#if leetcode.fetchedAt}
            <p class="stage-meta">同步于 {formatDate(leetcode.fetchedAt)}</p>
          {/if}
        </div>
        <a href={LEETCODE.profileUrl} target="_blank" rel="noopener noreferrer" class="stage-link">
          @{LEETCODE.username}
          <Icon icon={iArrowUpRight} size={13} />
        </a>
      </div>

      <div class="stage-graph">
        {#if leetcode.fetchedAt}
          <SubmissionGraph calendar={leetcode} cell={12} />
        {:else}
          <p class="text-sm text-fg-muted">提交热力数据将在首次同步后显示。</p>
        {/if}
      </div>

      {#if leetcode.fetchedAt}
        <div class="stage-foot lc-summary">
          <span>活跃天数 <strong class="tabular font-medium text-fg">{leetcode.days.length}</strong> 天</span>
          {#if leetcodeBusiest.count > 0}
            <span>
              单日最高 <strong class="tabular font-medium text-fg">{leetcodeBusiest.count}</strong> 次（{formatDate(leetcodeBusiest.date)}）
            </span>
          {/if}
        </div>
      {/if}
    </div>
  </div>

  {#if data}
    <div class="feed-split">
      <section class="card panel" aria-labelledby="events-title">
        <div class="panel-head">
          <h3 id="events-title" class="panel-title">最近动态</h3>
          <a
            href={`https://github.com/${username}`}
            target="_blank"
            rel="noopener noreferrer"
            class="panel-link"
          >
            GitHub
            <Icon icon={iArrowUpRight} size={13} />
          </a>
        </div>
        <div class="mt-4">
          {#if data.events.length}
            <ActivityList events={data.events} limit={12} />
          {:else}
            <p class="text-sm text-fg-muted">最近没有公开动态。</p>
          {/if}
        </div>
      </section>

      <section class="card panel" aria-labelledby="repos-title">
        <div class="panel-head">
          <h3 id="repos-title" class="panel-title">活跃仓库</h3>
          <a
            href={`https://github.com/${username}?tab=repositories`}
            target="_blank"
            rel="noopener noreferrer"
            class="panel-link"
          >
            全部仓库
            <Icon icon={iArrowUpRight} size={13} />
          </a>
        </div>
        {#if repos.length}
          <ul class="mt-3 divide-y divide-line">
            {#each repos as repo (repo.fullName)}
              <li>
                <a href={repo.url} target="_blank" rel="noopener noreferrer" class="repo">
                  <span class="flex items-center justify-between gap-2">
                    <span class="truncate font-medium text-fg repo-name">{repo.name}</span>
                    <Icon icon={iArrowUpRight} size={13} class="shrink-0 text-fg-subtle" />
                  </span>
                  {#if repo.description}
                    <span class="desc">{repo.description}</span>
                  {/if}
                  <span class="meta flex flex-wrap items-center gap-x-3 gap-y-1">
                    {#if repo.language}
                      <span class="inline-flex items-center gap-1.5">
                        <span class="dot" style="background: {repo.languageColor ?? 'var(--fg-subtle)'}"></span>
                        {repo.language}
                      </span>
                    {/if}
                    <span class="inline-flex items-center gap-1 tabular">
                      <Icon icon={iStar} size={13} />
                      {formatCount(repo.stars)}
                    </span>
                    <span class="inline-flex items-center gap-1 tabular">
                      <Icon icon={iGitFork} size={13} />
                      {formatCount(repo.forks)}
                    </span>
                    <span>{now ? formatRelative(repo.pushedAt, now) : formatDate(repo.pushedAt)}</span>
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="mt-3 text-sm text-fg-muted">还没有公开仓库。</p>
        {/if}
      </section>
    </div>
  {/if}
</section>

<style>
  .activity-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem 1.5rem;
    margin-bottom: 1.25rem;
  }
  .activity-desc {
    margin-top: 0.35rem;
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--fg-muted);
  }

  .heat-tabs {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface-2);
  }
  .heat-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    height: 2rem;
    padding-inline: 0.9rem;
    border-radius: 999px;
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--fg-muted);
    cursor: pointer;
    transition:
      background-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
      color 180ms cubic-bezier(0.22, 1, 0.36, 1),
      box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .heat-tab:hover {
    color: var(--fg);
  }
  .heat-tab[aria-selected='true'] {
    background: var(--surface);
    color: var(--fg);
    box-shadow: var(--shadow-sm);
  }
  .tab-num {
    font-size: 0.8125rem;
    color: var(--fg-subtle);
  }
  .heat-tab[aria-selected='true'] .tab-num {
    color: var(--accent);
  }

  .heat-stage {
    min-width: 0;
    padding: 1.35rem 1.45rem;
  }
  .stage-panel[hidden] {
    display: none;
  }
  .stage-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem 1rem;
  }
  .stage-title {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--fg);
  }
  .stage-meta {
    margin-top: 0.15rem;
    font-size: 0.8125rem;
    color: var(--fg-muted);
  }
  .stage-link {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    color: var(--fg-muted);
    transition: color 160ms ease;
  }
  .stage-link:hover {
    color: var(--accent);
  }

  .stage-graph {
    margin-top: 1.1rem;
  }
  .empty-inline {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding-block: 1rem;
    font-size: 0.875rem;
    color: var(--fg-muted);
  }

  .stage-foot {
    margin-top: 1.35rem;
    padding-top: 1.15rem;
    border-top: 1px solid var(--line);
  }
  .lang-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 1rem;
  }
  .foot-label {
    font-size: 0.8125rem;
    font-weight: 550;
    color: var(--fg);
  }
  .foot-note {
    font-size: 0.8125rem;
    color: var(--fg-subtle);
  }
  .langbar {
    display: flex;
    gap: 2px;
    height: 7px;
    margin-top: 0.7rem;
    border-radius: 999px;
    overflow: hidden;
  }
  .langs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem 1.25rem;
    margin-top: 0.75rem;
    font-size: 0.8125rem;
  }
  .langs li {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .lc-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.5rem;
    font-size: 0.8125rem;
    color: var(--fg-muted);
  }

  .feed-split {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
    margin-top: 1.25rem;
  }
  @media (width >= 64rem) {
    .feed-split {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
      align-items: start;
    }
  }
  .panel {
    min-width: 0;
    padding: 1.35rem 1.45rem;
  }
  .panel-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1rem;
  }
  .panel-title {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--fg);
  }
  .panel-link {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font-size: 0.8125rem;
    color: var(--fg-muted);
    transition: color 160ms ease;
  }
  .panel-link:hover {
    color: var(--accent);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
  }
  .repo {
    display: grid;
    gap: 0.3rem;
    padding: 0.8rem 0;
  }
  .repo:hover .repo-name {
    color: var(--accent);
  }
  .repo-name {
    font-size: 0.9375rem;
    transition: color 160ms ease;
  }
  .desc {
    font-size: 0.8125rem;
    line-height: 1.55;
    color: var(--fg-muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
</style>
