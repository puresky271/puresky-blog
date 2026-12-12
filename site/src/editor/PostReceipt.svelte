<script lang="ts">
  import { onMount, untrack } from 'svelte';

  import { api, type PostReceipt } from './client';

  let { slug, mtime, dirty, draft, busy }: {
    slug: string | null; mtime: number | null; dirty: boolean; draft: boolean; busy: boolean;
  } = $props();

  let receipt = $state<PostReceipt | null>(null);
  let loading = $state(false);
  let error = $state('');
  let request = 0;

  async function check(force = false) {
    const token = ++request;
    receipt = null;
    error = '';
    loading = false;
    if (!slug || dirty || busy) return;
    loading = true;
    try {
      const result = await api.receipt(slug, force);
      if (token !== request) return;
      if (result.slug !== slug || result.mtime !== mtime) {
        error = '磁盘上的文章已变化，请重新打开这篇文章';
        return;
      }
      receipt = result;
    } catch (e) {
      if (token === request) error = e instanceof Error ? e.message : '暂时无法核对';
    } finally {
      if (token === request) loading = false;
    }
  }

  $effect(() => {
    void [slug, mtime, dirty, busy];
    untrack(() => { void check(); });
    return () => { request++; };
  });

  onMount(() => {
    const onFocus = () => { if (document.visibilityState === 'visible' && !loading) void check(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  });

  const missing = $derived(receipt?.missing ?? []);
  const confirmed = $derived(!dirty && !draft && !busy && receipt?.state === 'match');
  const status = $derived.by(() => {
    if (dirty || !slug) return draft ? '草稿尚未保存' : '保存后核对当前版本';
    if (busy) return '操作完成后核对';
    if (loading) return '正在核对…';
    if (error) return error;
    if (!receipt) return '等待核对';
    if (draft && receipt.url) return '本机为草稿，线上仍有公开版本';
    if (draft && receipt.state === 'absent') return '草稿，正式站未收录';
    if (draft) return receipt.state === 'no-receipt' ? '草稿，正式站尚无回执' : '草稿，暂未确认线上状态';
    if (missing.length) return '配图缺失或引用路径不可用';
    switch (receipt.state) {
      case 'match': return '当前版本已上线';
      case 'different': return '线上与本机版本不同';
      case 'absent': return '本篇尚未上线';
      case 'no-receipt': return '正式站尚无发布回执';
      case 'unavailable': return '暂时无法读取正式站回执';
    }
  });

  const sourceLabel = {
    pushed: '正文已推送', uncommitted: '正文未提交', unpushed: '正文未推送', unknown: 'Git 同步状态未知',
  };
</script>

<div class="receipt" aria-label="正式站发布回执">
  <div class="line">
    <span class="label">正式站</span>
    <span class:confirmed role="status">{status}</span>
    {#if receipt && !dirty && !busy}
      <span class="source">{sourceLabel[receipt.source]}</span>
      {#if receipt.generatedAt}
        <time datetime={receipt.generatedAt} title={`构建版本 ${receipt.version}`}>
          构建于 {new Date(receipt.generatedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </time>
      {/if}
      {#if receipt.url}<a href={receipt.url} target="_blank" rel="noopener noreferrer">{confirmed ? '查看正式文章' : '查看线上版本'} ↗</a>{/if}
    {/if}
    {#if slug && !dirty}
      <button type="button" class="refresh" disabled={busy || loading} onclick={() => void check(true)}>重新核对</button>
    {/if}
  </div>
  {#if missing.length && !dirty && !busy}
    <details>
      <summary>查看 {missing.length} 个待检查的素材路径</summary>
      <ul>{#each missing as file}<li><code>{file}</code></li>{/each}</ul>
    </details>
  {/if}
</div>

<style>
  .receipt { padding: .35rem .9rem; border-bottom: 1px solid var(--line); font-size: .75rem; }
  .line { display: flex; align-items: baseline; flex-wrap: wrap; gap: .2rem .7rem; }
  .label, .source, time { color: var(--fg-muted); }
  .confirmed { color: var(--success); }
  a, .refresh { color: var(--accent); }
  .refresh { margin-left: auto; }
  a:hover, .refresh:hover:not(:disabled) { text-decoration: underline; }
  details { margin-top: .22rem; }
  summary { width: fit-content; cursor: pointer; color: var(--warning); }
  ul { max-height: 7rem; overflow-y: auto; margin: .35rem 0; padding-left: 1.1rem; }
  li { overflow-wrap: anywhere; }
</style>
