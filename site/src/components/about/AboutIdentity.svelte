<script lang="ts">
  /**
   * AboutIdentity.svelte — 关于页简介开头的作者头像与身份栏。
   *
   * 首屏渲染构建期快照，挂载后与右侧概览卡、下方编码动态共用 githubLive 的同一次刷新。
   */
  import { onMount } from 'svelte';

  import type { GitHubOverview } from '@shared/github';

  import Icon from '@/components/ui/Icon.svelte';
  import { githubLive } from '@/lib/github-live.svelte';
  import { iArrowUpRight, iBuildings, iMapPin } from '@/lib/icons.generated';

  let {
    snapshot,
    username,
    authorName,
  }: { snapshot: GitHubOverview | null; username: string; authorName: string } = $props();

  // 只用首屏快照初始化一次，后续更新交由 githubLive。
  // svelte-ignore state_referenced_locally
  githubLive.seed(snapshot);
  const data = $derived(githubLive.data as GitHubOverview | null);

  onMount(() => {
    void githubLive.refresh();
  });

  const avatar = $derived(
    data?.user?.avatarUrl
      ? `${data.user.avatarUrl}${data.user.avatarUrl.includes('?') ? '&' : '?'}s=144`
      : `https://github.com/${username}.png?size=144`
  );
</script>

<div class="intro-identity">
  <img src={avatar} alt="" width="60" height="60" class="avatar" />
  <div class="min-w-0 flex-1">
    <div class="id-row">
      <span class="id-name">{data?.user?.name ?? authorName}</span>
      <a
        href={`https://github.com/${username}`}
        target="_blank"
        rel="noopener noreferrer"
        class="id-handle"
      >
        @{username}
        <Icon icon={iArrowUpRight} size={13} />
      </a>
    </div>
    {#if data?.user?.bio || data?.user?.company || data?.user?.location}
      <p class="id-meta">
        {#if data.user.bio}
          <span>{data.user.bio}</span>
        {/if}
        {#if data.user.company}
          <span class="place"><Icon icon={iBuildings} size={13} />{data.user.company}</span>
        {/if}
        {#if data.user.location}
          <span class="place"><Icon icon={iMapPin} size={13} />{data.user.location}</span>
        {/if}
      </p>
    {/if}
    {#if data?.status?.message || data?.status?.emoji}
      <p class="id-status">
        {#if data.status.emoji}<span aria-hidden="true">{data.status.emoji}</span>{/if}
        <span>{data.status.message ?? ''}</span>
      </p>
    {/if}
  </div>
</div>

<style>
  .intro-identity {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  .avatar {
    flex-shrink: 0;
    width: 60px;
    height: 60px;
    border-radius: 999px;
    background: var(--surface-2);
    box-shadow:
      0 0 0 2px var(--bg),
      0 0 0 3px var(--line);
  }
  .id-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.6rem;
  }
  .id-name {
    font-size: 1.125rem;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--fg);
  }
  .id-handle {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    color: var(--fg-muted);
    transition: color 160ms ease;
  }
  .id-handle:hover {
    color: var(--accent);
  }
  .id-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.9rem;
    margin-top: 0.25rem;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--fg-muted);
  }
  .place {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8125rem;
    color: var(--fg-subtle);
  }
  .id-status {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    padding: 0.25rem 0.65rem;
    border-radius: var(--radius-control);
    background: var(--surface-2);
    font-size: 0.8125rem;
    color: var(--fg);
  }
</style>
