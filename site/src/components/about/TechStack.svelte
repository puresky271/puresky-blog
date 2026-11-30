<script lang="ts">
  /**
   * TechStack.svelte — 关于页的技术栈展示区。
   *
   * 数据来自 config.ts 的 TECH_STACK，官方彩色 SVG 存放在 public/tech/icons/。
   * 顶部提供分组切换条，默认按五大领域分栏展示，点击某一领域时聚焦查看。
   */
  import type { TechStackGroup } from '@/config';
  import { withBase } from '@/lib/format';

  let { groups }: { groups: readonly TechStackGroup[] } = $props();

  let selected = $state<string>('all');

  const totalCount = $derived(groups.reduce((sum, group) => sum + group.items.length, 0));
  const visibleGroups = $derived(selected === 'all' ? groups : groups.filter((group) => group.id === selected));
</script>

<section class="stack-section" aria-labelledby="stack-title">
  <div class="stack-head">
    <div class="min-w-0">
      <h2 id="stack-title" class="section-title">技术栈</h2>
      <p class="stack-desc">日常写代码、搭系统与折腾工具的主力组合，共 <span class="tabular">{totalCount}</span> 项。</p>
    </div>

    <div class="stack-tabs" role="tablist" aria-label="技术栈分类筛选">
      <button
        type="button"
        role="tab"
        class="tab-btn"
        aria-selected={selected === 'all'}
        onclick={() => (selected = 'all')}
      >
        全部
      </button>
      {#each groups as group (group.id)}
        <button
          type="button"
          role="tab"
          class="tab-btn"
          aria-selected={selected === group.id}
          onclick={() => (selected = group.id)}
        >
          {group.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="card stack-board">
    {#each visibleGroups as group (group.id)}
      <div class="stack-band">
        <div class="band-meta">
          <h3 class="band-title">{group.label}</h3>
          <span class="band-count tabular">{group.items.length} 项</span>
        </div>

        <ul class="stack-grid">
          {#each group.items as item (item.name)}
            <li class="tech-item">
              <span class="tech-icon" class:is-pair={Boolean(item.secondIcon)} aria-hidden="true">
                {#if item.darkIcon}
                  <img
                    src={withBase(item.icon)}
                    alt=""
                    width="26"
                    height="26"
                    decoding="async"
                    class="theme-light"
                  />
                  <img
                    src={withBase(item.darkIcon)}
                    alt=""
                    width="26"
                    height="26"
                    decoding="async"
                    class="theme-dark"
                  />
                {:else}
                  <img
                    src={withBase(item.icon)}
                    alt=""
                    width={item.secondIcon ? 20 : 26}
                    height={item.secondIcon ? 20 : 26}
                    decoding="async"
                    class:mono-invert={item.invertDark}
                  />
                  {#if item.secondIcon}
                    <img
                      src={withBase(item.secondIcon)}
                      alt=""
                      width="20"
                      height="20"
                      decoding="async"
                    />
                  {/if}
                {/if}
              </span>
              <span class="tech-copy">
                <span class="tech-name">{item.name}</span>
                <span class="tech-note">{item.note}</span>
              </span>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
</section>

<style>
  .stack-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 1rem 1.5rem;
    margin-bottom: 1.25rem;
  }
  .stack-desc {
    margin-top: 0.35rem;
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--fg-muted);
  }

  /* 连接式分段切换条，窄屏时单行横向滚动。 */
  .stack-tabs {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    max-width: 100%;
    padding: 3px;
    overflow-x: auto;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface-2);
    scrollbar-width: none;
  }
  .stack-tabs::-webkit-scrollbar {
    display: none;
  }
  .tab-btn {
    flex-shrink: 0;
    height: 2rem;
    padding-inline: 0.8rem;
    border-radius: 999px;
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--fg-muted);
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
      color 180ms cubic-bezier(0.22, 1, 0.36, 1),
      box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tab-btn:hover {
    color: var(--fg);
  }
  .tab-btn[aria-selected='true'] {
    background: var(--surface);
    color: var(--fg);
    box-shadow: var(--shadow-sm);
  }

  .stack-board {
    overflow: hidden;
  }
  .stack-band {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    padding: 1.25rem;
  }
  .stack-band + .stack-band {
    border-top: 1px solid var(--line);
  }
  @media (width >= 56rem) {
    .stack-band {
      grid-template-columns: 11.5rem minmax(0, 1fr);
      align-items: start;
      gap: 1.5rem;
      padding: 1.35rem 1.5rem;
    }
  }

  .band-meta {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    padding-top: 0.45rem;
  }
  @media (width >= 56rem) {
    .band-meta {
      flex-direction: column;
      gap: 0.2rem;
    }
  }
  .band-title {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--fg);
  }
  .band-count {
    font-size: 0.8125rem;
    color: var(--fg-subtle);
  }

  .stack-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr));
    gap: 0.35rem 0.65rem;
  }
  @media (width < 32rem) {
    .stack-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .tech-item {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-width: 0;
    padding: 0.6rem 0.7rem;
    border-radius: var(--radius-control);
    transition:
      background-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
      transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tech-item:hover {
    background: var(--surface-2);
    transform: translateY(-1px);
  }

  .tech-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 2.35rem;
    height: 2.35rem;
    padding: 0.32rem;
    border-radius: var(--radius-control);
    background: var(--surface-2);
    border: 1px solid color-mix(in oklab, var(--line) 85%, transparent);
    transition: background-color 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tech-item:hover .tech-icon {
    background: var(--surface);
  }
  .tech-icon.is-pair {
    gap: 2px;
    padding-inline: 0.2rem;
  }
  .tech-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .tech-icon.is-pair img {
    width: 0.95rem;
    height: 0.95rem;
  }

  /* 暗色模式下切换专用图标或反相纯黑单色图标。 */
  .theme-dark {
    display: none;
  }
  :global([data-theme='dark']) .theme-light {
    display: none;
  }
  :global([data-theme='dark']) .theme-dark {
    display: block;
  }
  :global([data-theme='dark']) .mono-invert {
    filter: invert(1) brightness(1.08);
  }

  .tech-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .tech-name {
    font-size: 0.9375rem;
    font-weight: 550;
    line-height: 1.35;
    color: var(--fg);
  }
  .tech-note {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.8125rem;
    line-height: 1.45;
    color: var(--fg-muted);
  }
</style>
