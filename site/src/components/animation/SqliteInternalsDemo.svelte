<script lang="ts">
  import {
    buildBtreeLookupScenarios,
    buildVdbeScenarios,
    buildWalScenarios,
    type SqliteAnimMode,
  } from '@/lib/animations/sqlite-internals';

  import AnimationControls from './AnimationControls.svelte';
  import AnimationShell from './AnimationShell.svelte';
  import { createPlayback } from './playback.svelte';
  import StepExplanation from './StepExplanation.svelte';

  let { config }: { config: Record<string, unknown> } = $props();

  const mode = $derived<SqliteAnimMode>(
    config.mode === 'btree-lookup' || config.mode === 'wal' ? config.mode : 'vdbe',
  );

  const vdbeScenarios = buildVdbeScenarios();
  const btreeScenarios = buildBtreeLookupScenarios();
  const walScenarios = buildWalScenarios();

  let scenarioIdx = $state(0);

  $effect(() => {
    void mode;
    scenarioIdx = 0;
  });

  const activeScenarioList = $derived(
    mode === 'vdbe' ? vdbeScenarios : mode === 'btree-lookup' ? btreeScenarios : walScenarios,
  );

  const activeTotal = $derived(
    mode === 'vdbe'
      ? (vdbeScenarios[scenarioIdx] ?? vdbeScenarios[0]).steps.length
      : mode === 'btree-lookup'
        ? (btreeScenarios[scenarioIdx] ?? btreeScenarios[0]).steps.length
        : (walScenarios[scenarioIdx] ?? walScenarios[0]).steps.length,
  );

  const player = createPlayback(() => activeTotal);

  function selectScenario(idx: number) {
    if (idx === scenarioIdx) return;
    scenarioIdx = idx;
    player.reset();
  }

  const vdbeStep = $derived(
    (vdbeScenarios[scenarioIdx] ?? vdbeScenarios[0]).steps[
      Math.min(player.index, (vdbeScenarios[scenarioIdx] ?? vdbeScenarios[0]).steps.length - 1)
    ],
  );

  const btreeStep = $derived(
    (btreeScenarios[scenarioIdx] ?? btreeScenarios[0]).steps[
      Math.min(player.index, (btreeScenarios[scenarioIdx] ?? btreeScenarios[0]).steps.length - 1)
    ],
  );

  const walStep = $derived(
    (walScenarios[scenarioIdx] ?? walScenarios[0]).steps[
      Math.min(player.index, (walScenarios[scenarioIdx] ?? walScenarios[0]).steps.length - 1)
    ],
  );

  const shellTitle = $derived(
    mode === 'vdbe'
      ? 'SQL 编译与 VDBE 虚拟机'
      : mode === 'btree-lookup'
        ? '双 B 树回表与 Pager 页缓存'
        : '回滚日志与 WAL 并发机制',
  );

  const shellEyebrow = $derived(
    mode === 'vdbe' ? 'SQLite · 查询执行引擎' : mode === 'btree-lookup' ? 'SQLite · 存储与索引引擎' : 'SQLite · Pager 与事务并发',
  );

  const shellMeta = $derived(
    mode === 'vdbe'
      ? 'Tokenizer → VDBE'
      : mode === 'btree-lookup'
        ? '4 KB 页 · 双 B 树'
        : 'ACID · WAL 快照',
  );

  const activePhase = $derived(
    mode === 'vdbe' ? vdbeStep.phase : mode === 'btree-lookup' ? btreeStep.phase : walStep.phase,
  );
  const activeHeadline = $derived(
    mode === 'vdbe' ? vdbeStep.headline : mode === 'btree-lookup' ? btreeStep.headline : walStep.headline,
  );
  const activeDescription = $derived(
    mode === 'vdbe' ? vdbeStep.description : mode === 'btree-lookup' ? btreeStep.description : walStep.description,
  );
  const activeTone = $derived(
    mode === 'vdbe' ? vdbeStep.tone : mode === 'btree-lookup' ? btreeStep.tone : walStep.tone,
  );

  const PIPELINE_STAGES = ['原始 SQL', 'Tokenizer', 'Lemon Parser', 'CodeGen', 'VDBE 执行'];
  const LOCK_STATES = ['UNLOCKED', 'SHARED', 'RESERVED', 'PENDING', 'EXCLUSIVE'] as const;

  function curvePath(x1: number, y1: number, x2: number, y2: number): string {
    const midY = (y1 + y2) / 2;
    return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
  }
</script>

<AnimationShell title={shellTitle} eyebrow={shellEyebrow} meta={shellMeta}>
  {#snippet configuration()}
    <div class="sq-scenarios" role="tablist" aria-label="切换演示场景">
      {#each activeScenarioList as sc, i (sc.id)}
        <button
          type="button"
          role="tab"
          aria-selected={scenarioIdx === i}
          class="sq-tab"
          class:is-active={scenarioIdx === i}
          onclick={() => selectScenario(i)}
        >
          <span class="sq-tab-label">{sc.label}</span>
          <span class="sq-tab-sub">{sc.summary}</span>
        </button>
      {/each}
    </div>
  {/snippet}

  <div class="sq-stage">
    <div class="sq-banner" data-tone={activeTone}>
      <span class="sq-badge">{activePhase}</span>
      <span class="sq-headline">{activeHeadline}</span>
    </div>

    {#if mode === 'vdbe'}
      <div class="sq-pipeline" aria-label="SQL 编译与执行阶段">
        {#each PIPELINE_STAGES as label, i (label)}
          <div
            class="sq-pipe-node"
            class:is-done={i < vdbeStep.stageIndex}
            class:is-current={i === vdbeStep.stageIndex}
          >
            <span class="sq-pipe-idx">{i + 1}</span>
            <span>{label}</span>
          </div>
          {#if i < PIPELINE_STAGES.length - 1}
            <span class="sq-pipe-arrow" aria-hidden="true">→</span>
          {/if}
        {/each}
      </div>

      {#if vdbeStep.view === 'sql'}
        <div class="sq-card sq-sql-hero">
          <span class="sq-card-eyebrow">INPUT · RAW UTF-8 STRING</span>
          <span class="sq-sql-big">{vdbeStep.sql}</span>
          <span class="sq-sql-caption">对于引擎而言，此刻它还只是 {vdbeStep.sql.length} 个字节的普通字符串</span>
        </div>
      {:else if vdbeStep.view === 'tokens'}
        <div class="sq-card sq-tokens-box">
          <span class="sq-card-eyebrow">TOKENIZE.C · 手写词法分析输出</span>
          <div class="sq-token-row">
            {#each vdbeStep.tokens as tok, idx (idx)}
              <div class="sq-token" data-kind={tok.kind}>
                <span class="sq-token-text">{tok.text}</span>
                <span class="sq-token-kind">{tok.label}</span>
              </div>
            {/each}
          </div>
        </div>
      {:else if vdbeStep.view === 'ast' && vdbeStep.astNodes && vdbeStep.astEdges}
        <div class="sq-card sq-ast-box">
          <div class="sq-ast-head">
            <span class="sq-card-eyebrow">LEMON LALR(1) · 抽象语法树</span>
            <span class="sq-valid-pill">✓ 语法校验通过</span>
          </div>
          <div class="sq-svg-scroll">
            <svg viewBox="0 0 520 260" class="sq-ast-svg" role="img" aria-label="SELECT 语句抽象语法树">
              {#each vdbeStep.astEdges as edge (`${edge.from}-${edge.to}`)}
                {@const fromNode = vdbeStep.astNodes.find((n) => n.id === edge.from)}
                {@const toNode = vdbeStep.astNodes.find((n) => n.id === edge.to)}
                {#if fromNode && toNode}
                  <path
                    d={curvePath(fromNode.x, fromNode.y + 22, toNode.x, toNode.y - 22)}
                    class="sq-edge is-active"
                  />
                {/if}
              {/each}
              {#each vdbeStep.astNodes as node (node.id)}
                <g transform={`translate(${node.x}, ${node.y})`}>
                  <rect
                    x="-62"
                    y="-22"
                    width="124"
                    height="44"
                    rx="10"
                    class="sq-svg-node"
                    class:is-accent={node.tone === 'accent'}
                  />
                  <text y="-2" text-anchor="middle" class="sq-svg-key">{node.label}</text>
                  {#if node.sub}
                    <text y="14" text-anchor="middle" class="sq-svg-sub">{node.sub}</text>
                  {/if}
                </g>
              {/each}
            </svg>
          </div>
        </div>
      {:else}
        <div class="sq-vm-layout">
          <div class="sq-card sq-bytecode-card">
            <div class="sq-card-head">
              <span class="sq-card-eyebrow">VDBE BYTECODE PROGRAM</span>
              <span class="sq-sql-inline">{vdbeStep.sql}</span>
            </div>
            <div class="sq-code-list" role="list">
              {#each vdbeStep.instructions as ins (ins.addr)}
                <div
                  class="sq-code-row"
                  class:is-pc={vdbeStep.activeAddr === ins.addr}
                  class:is-jump={vdbeStep.jumpFromAddr === ins.addr}
                  role="listitem"
                >
                  <span class="sq-pc-dot" aria-hidden="true">{vdbeStep.activeAddr === ins.addr ? '▶' : ''}</span>
                  <span class="sq-addr">{ins.addr}</span>
                  <span class="sq-op">{ins.opcode}</span>
                  <span class="sq-args">{ins.p1}, {ins.p2}, {ins.p3}{ins.p4 ? `, ${ins.p4}` : ''}</span>
                  {#if vdbeStep.activeAddr === ins.addr}
                    <span class="sq-code-note">{ins.hint}</span>
                  {/if}
                </div>
              {/each}
              {#if vdbeStep.activeAddr === null}
                <div class="sq-code-foot">共生成 {vdbeStep.instructions.length} 条线性寄存器指令，点击“下一步”观察 PC 指针推进</div>
              {/if}
            </div>
          </div>

          <div class="sq-vm-side">
            <div class="sq-card sq-inset-card">
              <span class="sq-card-eyebrow">寄存器数组（REGISTERS）</span>
              <div class="sq-reg-list">
                {#each vdbeStep.registers as reg (reg.name)}
                  <div class="sq-reg-chip" class:is-changed={reg.changed}>
                    <span class="sq-reg-name">{reg.name}</span>
                    <span class="sq-reg-sep">=</span>
                    <span class="sq-reg-val">{reg.value}</span>
                  </div>
                {/each}
              </div>
            </div>

            {#each vdbeStep.cursors as cur (cur.id)}
              <div class="sq-card sq-inset-card">
                <div class="sq-cursor-head">
                  <span class="sq-card-eyebrow">{cur.title}</span>
                  <span class="sq-cursor-meta">{cur.rootPage}</span>
                </div>
                <div class="sq-cursor-rows">
                  {#each cur.rows as row (row.key)}
                    <div
                      class="sq-crow"
                      class:is-active={row.active}
                      class:is-matched={row.matched && !row.active}
                    >
                      <span class="sq-crow-ptr">{row.active ? '→' : ' '}</span>
                      <span class="sq-crow-key">{row.key}</span>
                      <span class="sq-crow-cols">{row.cols.join(' · ')}</span>
                    </div>
                  {/each}
                </div>
                {#if cur.pointerLabel}
                  <div class="sq-cursor-foot">{cur.pointerLabel}</div>
                {/if}
              </div>
            {/each}

            <div class="sq-card sq-inset-card">
              <div class="sq-cursor-head">
                <span class="sq-card-eyebrow">宿主程序输出（sqlite3_step）</span>
                <span class="sq-cursor-meta">{vdbeStep.outputRows.length} 行</span>
              </div>
              {#if vdbeStep.outputRows.length === 0}
                <div class="sq-empty-out">等待 ResultRow 产出数据行</div>
              {:else}
                <div class="sq-out-list">
                  {#each vdbeStep.outputRows as out, idx (idx)}
                    <span class="sq-out-pill">{out}</span>
                  {/each}
                </div>
              {/if}
              {#if vdbeStep.stepStatus}
                <div class="sq-step-status">{vdbeStep.stepStatus}</div>
              {/if}
            </div>
          </div>
        </div>
      {/if}

    {:else if mode === 'btree-lookup'}
      <div class="sq-sql-bar">
        <span class="sq-sql-tag">SQL</span>
        <span class="sq-sql-text">{btreeStep.sql}</span>
      </div>

      <div class="sq-svg-scroll">
        <svg
          viewBox="0 0 840 318"
          class="sq-btree-svg"
          role="img"
          aria-label="SQLite 索引 B 树与主表 B+ 树协同查找示意图"
        >
          <defs>
            <marker id="sq-bridge-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" class="sq-bridge-arrow-head" />
            </marker>
          </defs>

          <rect x="16" y="8" width="344" height="300" rx="14" class="sq-zone-bg" />
          <text x="188" y="30" text-anchor="middle" class="sq-zone-title">索引 B 树 · idx_users_name</text>

          <rect
            x="476"
            y="8"
            width="348"
            height="300"
            rx="14"
            class="sq-zone-bg"
            class:is-skipped={btreeStep.tableSkipped}
          />
          <text x="650" y="30" text-anchor="middle" class="sq-zone-title" class:is-dim={btreeStep.tableSkipped}>
            {btreeStep.tableSkipped ? '主表 B+ 树 · 已跳过（覆盖索引）' : '主表 B+ 树 · users（按 rowid）'}
          </text>

          {#each btreeStep.edges as edge, idx (idx)}
            <path
              d={curvePath(edge.x1, edge.y1, edge.x2, edge.y2)}
              class="sq-edge"
              class:is-active={edge.active}
              class:is-dim={edge.dim}
            />
          {/each}

          {#if btreeStep.bridge?.active}
            <path
              d="M 347 262 L 418 262 L 418 66 L 579 66"
              class="sq-bridge-line"
              marker-end="url(#sq-bridge-arrow)"
            />
            <g transform="translate(418, 162)">
              <rect x="-54" y="-22" width="108" height="44" rx="10" class="sq-bridge-pill" />
              <text y="-2" text-anchor="middle" class="sq-bridge-key">{btreeStep.bridge.label}</text>
              <text y="14" text-anchor="middle" class="sq-bridge-sub">{btreeStep.bridge.detail}</text>
            </g>
          {/if}

          {#each btreeStep.nodes as node (node.id)}
            <g
              transform={`translate(${node.x}, ${node.y})`}
              class="sq-node-group"
              data-state={node.state}
            >
              <rect
                x={-node.w / 2}
                y={-node.h / 2}
                width={node.w}
                height={node.h}
                rx="9"
                class="sq-tree-rect"
              />
              <rect
                x={-node.w / 2 + 6}
                y={-node.h / 2 - 9}
                width="36"
                height="17"
                rx="5"
                class="sq-pg-tag"
              />
              <text x={-node.w / 2 + 24} y={-node.h / 2 + 3} text-anchor="middle" class="sq-pg-text">{node.pageNo}</text>
              <text y="1" text-anchor="middle" class="sq-tree-key">{node.keys}</text>
              {#if node.sub}
                <text y="15.5" text-anchor="middle" class="sq-tree-sub">{node.sub}</text>
              {/if}
            </g>
          {/each}
        </svg>
      </div>

      <div class="sq-pager-bar">
        <div class="sq-pager-head">
          <span class="sq-card-eyebrow">PAGER 页缓存（PCache）与 4 KB 物理 I/O</span>
          <div class="sq-pager-metrics">
            <span class="sq-metric is-hit">缓存命中：{btreeStep.cacheHits} 页</span>
            <span class="sq-metric is-disk">磁盘读取：{btreeStep.diskReads} 页（{btreeStep.diskReads * 4} KB）</span>
          </div>
        </div>
        <div class="sq-cache-strip">
          {#each btreeStep.cacheSlots as slot (slot.pageNo)}
            <div class="sq-cache-chip" data-tier={slot.tier} data-state={slot.state}>
              <div class="sq-cache-top">
                <span class="sq-cache-pg">{slot.pageNo}</span>
                <span class="sq-cache-tier">
                  {#if slot.state === 'hit'}本次命中
                  {:else if slot.state === 'warm-hit'}已命中 RAM
                  {:else if slot.state === 'miss-load'}磁盘读 4KB
                  {:else if slot.state === 'loaded'}已读入 4KB
                  {:else if slot.tier === 'ram'}常驻内存
                  {:else}位于磁盘{/if}
                </span>
              </div>
              <span class="sq-cache-role">{slot.role}</span>
            </div>
          {/each}
        </div>
        {#if btreeStep.resultBanner}
          <div class="sq-result-strip">{btreeStep.resultBanner}</div>
        {/if}
      </div>

    {:else}
      {#if walStep.variant === 'rollback' && walStep.lockState}
        <div class="sq-lock-track" aria-label="Rollback Journal 五级文件锁状态机">
          <span class="sq-lock-title">文件锁状态</span>
          <div class="sq-lock-pills">
            {#each LOCK_STATES as st, i (st)}
              <span
                class="sq-lock-pill"
                class:is-current={walStep.lockState === st}
                class:is-power-lost={walStep.powerLost && walStep.lockState === st}
                class:is-passed={!walStep.powerLost && LOCK_STATES.indexOf(walStep.lockState) > i}
                data-lock={st}
              >
                {walStep.powerLost && st === 'UNLOCKED' ? 'UNLOCKED（断电掉锁）' : st}
              </span>
            {/each}
          </div>
        </div>
      {/if}

      {#if walStep.walMeter}
        <div class="sq-meter-card" data-danger={walStep.walMeter.current > walStep.walMeter.threshold}>
          <div class="sq-meter-head">
            <span class="sq-card-eyebrow">WAL 帧水位与自动检查点</span>
            <span class="sq-meter-label">{walStep.walMeter.label}</span>
          </div>
          <div class="sq-meter-track">
            <div
              class="sq-meter-fill"
              style={`width: ${Math.min(100, (walStep.walMeter.current / walStep.walMeter.threshold) * 100)}%`}
            ></div>
            <div class="sq-meter-mark" title="wal_autocheckpoint = 1000 帧"></div>
          </div>
        </div>
      {/if}

      <div class="sq-files-grid" class:is-three={walStep.variant !== 'rollback'}>
        <div class="sq-card sq-file-card" class:is-power-lost={walStep.powerLost}>
          <div class="sq-card-head">
            <span class="sq-card-eyebrow">app.db（主数据库文件）</span>
            <span class="sq-file-badge">{walStep.powerLost ? '半写状态' : '4096 B / 页'}</span>
          </div>
          <div class="sq-pages-grid">
            {#each walStep.mainPages as pg (pg.id)}
              <div class="sq-page-box" data-state={pg.state}>
                <span class="sq-page-id">{pg.label}</span>
                {#if pg.sub}
                  <span class="sq-page-sub">{pg.sub}</span>
                {/if}
              </div>
            {/each}
          </div>
        </div>

        {#if walStep.variant === 'rollback'}
          <div class="sq-card sq-file-card" class:is-deleted={walStep.journalDeleted}>
            <div class="sq-card-head">
              <span class="sq-card-eyebrow">{walStep.journalTitle ?? 'app.db-journal'}</span>
              <span class="sq-file-badge">{walStep.journalMeta ?? ''}</span>
            </div>
            {#if walStep.journalPages && walStep.journalPages.length > 0}
              <div class="sq-journal-list">
                {#each walStep.journalPages as jpg (jpg.id)}
                  <div class="sq-page-box" data-state={jpg.state}>
                    <span class="sq-page-id">{jpg.label}</span>
                    {#if jpg.sub}
                      <span class="sq-page-sub">{jpg.sub}</span>
                    {/if}
                  </div>
                {/each}
              </div>
            {:else}
              <div class="sq-journal-empty">
                {walStep.journalDeleted ? '日志已安全删除，事务原子收尾' : '当前尚无旧页备份'}
              </div>
            {/if}

            {#if walStep.fsyncStatus}
              <div class="sq-fsync-bar" data-tone={walStep.fsyncStatus.tone}>
                <strong>{walStep.fsyncStatus.label}</strong>
                <span>{walStep.fsyncStatus.detail}</span>
              </div>
            {/if}
          </div>
        {:else}
          <div class="sq-card sq-file-card">
            <div class="sq-card-head">
              <span class="sq-card-eyebrow">app.db-wal（预写日志）</span>
              <span class="sq-file-badge">顺序追加帧</span>
            </div>
            <div class="sq-wal-frames">
              {#each walStep.walFrames ?? [] as fr (fr.frameNo)}
                <div class="sq-wal-frame" data-state={fr.state}>
                  <div class="sq-wf-top">
                    <span class="sq-wf-no">F{fr.frameNo}</span>
                    <span class="sq-wf-pg">{fr.pageNo}</span>
                    {#if fr.isCommit}
                      <span class="sq-wf-commit">COMMIT</span>
                    {/if}
                  </div>
                  <span class="sq-wf-val">{fr.value}</span>
                </div>
              {/each}
            </div>
          </div>

          <div class="sq-card sq-file-card">
            <div class="sq-card-head">
              <span class="sq-card-eyebrow">app.db-shm（WAL-index）</span>
              <span class="sq-file-badge">共享内存哈希</span>
            </div>
            <div class="sq-shm-list">
              {#each walStep.shmMarks ?? [] as mk (mk.reader)}
                <div class="sq-shm-row" class:is-hi={mk.highlight}>
                  <span class="sq-shm-name">{mk.reader}</span>
                  <span class="sq-shm-val">mxFrame = {mk.mxFrame}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>

      <div class="sq-actors-row">
        {#each walStep.actors as act (act.name)}
          <div class="sq-actor" data-tone={act.tone}>
            <span class="sq-actor-name">{act.name}</span>
            <span class="sq-actor-status">{act.status}</span>
          </div>
        {/each}
      </div>
    {/if}

    <StepExplanation phase={activePhase} description={activeDescription} tone={activeTone} />
  </div>

  {#snippet controls()}
    <AnimationControls {player} total={activeTotal} />
  {/snippet}
</AnimationShell>

<style>
  .sq-scenarios {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
  }
  .sq-tab {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.1rem;
    padding: 0.5rem 0.9rem;
    border: 1px solid var(--anim-line);
    border-radius: 12px;
    background: var(--anim-inset);
    color: var(--fg);
    text-align: left;
    transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
  }
  .sq-tab:hover {
    border-color: var(--anim-line-strong);
    background: var(--anim-panel);
  }
  .sq-tab.is-active {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 72%, var(--surface) 28%);
  }
  .sq-tab-label {
    font-size: 0.78rem;
    font-weight: 650;
    line-height: 1.35;
  }
  .sq-tab.is-active .sq-tab-label {
    color: var(--accent-strong);
  }
  .sq-tab-sub {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.66rem;
    line-height: 1.3;
  }

  .sq-stage {
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
  }

  .sq-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem 0.75rem;
    padding: 0.6rem 0.9rem;
    border: 1px solid color-mix(in oklab, var(--accent) 28%, var(--anim-line) 72%);
    border-radius: 11px;
    background: color-mix(in oklab, var(--accent-soft) 45%, var(--anim-panel) 55%);
  }
  .sq-banner[data-tone='success'] {
    border-color: color-mix(in oklab, var(--success) 34%, var(--anim-line) 66%);
    background: color-mix(in oklab, var(--success) 10%, var(--anim-panel) 90%);
  }
  .sq-banner[data-tone='warning'] {
    border-color: color-mix(in oklab, var(--warning) 36%, var(--anim-line) 64%);
    background: color-mix(in oklab, var(--warning) 11%, var(--anim-panel) 89%);
  }
  .sq-banner[data-tone='danger'] {
    border-color: color-mix(in oklab, var(--danger) 40%, var(--anim-line) 60%);
    background: color-mix(in oklab, var(--danger) 11%, var(--anim-panel) 89%);
  }
  .sq-badge {
    padding: 0.14rem 0.52rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-fg);
    font-size: 0.68rem;
    font-weight: 700;
    white-space: nowrap;
  }
  .sq-banner[data-tone='success'] .sq-badge { background: var(--success); }
  .sq-banner[data-tone='warning'] .sq-badge { background: var(--warning); }
  .sq-banner[data-tone='danger'] .sq-badge { background: var(--danger); }
  .sq-headline {
    font-size: 0.82rem;
    font-weight: 620;
    color: var(--fg);
    line-height: 1.45;
  }

  .sq-pipeline {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem 0.45rem;
  }
  .sq-pipe-node {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--anim-line);
    border-radius: 999px;
    background: var(--anim-inset);
    color: var(--anim-muted);
    font-size: 0.72rem;
    font-weight: 550;
    transition: border-color 180ms ease, background-color 180ms ease, color 180ms ease;
  }
  .sq-pipe-node.is-done {
    border-color: color-mix(in oklab, var(--success) 45%, var(--anim-line) 55%);
    color: var(--fg);
  }
  .sq-pipe-node.is-current {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 75%, var(--surface) 25%);
    color: var(--accent-strong);
    font-weight: 700;
  }
  .sq-pipe-idx {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 999px;
    background: color-mix(in oklab, var(--anim-line) 65%, transparent 35%);
    font-family: var(--font-mono);
    font-size: 0.64rem;
  }
  .sq-pipe-node.is-current .sq-pipe-idx {
    background: var(--accent);
    color: var(--accent-fg);
  }
  .sq-pipe-arrow {
    color: var(--anim-line-strong);
    font-size: 0.75rem;
  }

  .sq-card {
    border: 1px solid var(--anim-line);
    border-radius: 13px;
    background: var(--anim-panel);
    padding: 0.9rem 1rem;
  }
  .sq-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    margin-bottom: 0.65rem;
  }
  .sq-card-eyebrow {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .sq-sql-hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.7rem;
    min-height: 11.5rem;
    text-align: center;
  }
  .sq-sql-big {
    padding: 0.65rem 1.25rem;
    border: 1px solid color-mix(in oklab, var(--accent) 42%, var(--anim-line) 58%);
    border-radius: 10px;
    background: var(--anim-inset);
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 1.02rem;
    font-weight: 600;
  }
  .sq-sql-caption {
    color: var(--anim-muted);
    font-size: 0.76rem;
  }

  .sq-tokens-box {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-height: 11.5rem;
    justify-content: center;
  }
  .sq-token-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.65rem;
  }
  .sq-token {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    min-width: 4.5rem;
    padding: 0.55rem 0.85rem;
    border: 1px solid var(--anim-line);
    border-radius: 10px;
    background: var(--anim-inset);
  }
  .sq-token[data-kind='keyword'] {
    border-color: color-mix(in oklab, var(--accent) 55%, var(--anim-line) 45%);
    background: color-mix(in oklab, var(--accent-soft) 55%, var(--anim-inset) 45%);
  }
  .sq-token[data-kind='literal'] {
    border-color: color-mix(in oklab, var(--success) 55%, var(--anim-line) 45%);
  }
  .sq-token-text {
    font-family: var(--font-mono);
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--fg);
  }
  .sq-token[data-kind='keyword'] .sq-token-text {
    color: var(--accent-strong);
  }
  .sq-token-kind {
    color: var(--anim-muted);
    font-size: 0.66rem;
  }

  .sq-ast-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.35rem;
  }
  .sq-valid-pill {
    padding: 0.14rem 0.55rem;
    border-radius: 999px;
    background: color-mix(in oklab, var(--success) 16%, transparent 84%);
    color: var(--success);
    font-size: 0.68rem;
    font-weight: 700;
  }
  .sq-ast-svg {
    display: block;
    width: 100%;
    max-width: 520px;
    height: auto;
    margin: 0 auto;
  }
  .sq-svg-node {
    fill: var(--anim-inset);
    stroke: var(--anim-line-strong);
    stroke-width: 1.4;
  }
  .sq-svg-node.is-accent {
    fill: color-mix(in oklab, var(--accent-soft) 65%, var(--anim-inset) 35%);
    stroke: var(--accent);
    stroke-width: 1.7;
  }
  .sq-svg-key {
    fill: var(--fg);
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 700;
  }
  .sq-svg-sub {
    fill: var(--anim-muted);
    font-size: 10.5px;
  }

  /* VDBE 执行双栏：字节码四列对齐不截断，当前 PC 指令展开完整中文注释 */
  .sq-vm-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
    gap: 0.85rem;
    align-items: start;
  }
  .sq-sql-inline {
    padding: 0.18rem 0.55rem;
    border: 1px solid var(--anim-line);
    border-radius: 6px;
    background: var(--anim-inset);
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.69rem;
  }
  .sq-code-list {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
  }
  .sq-code-row {
    display: grid;
    grid-template-columns: 0.9rem 1.45rem 6.8rem minmax(0, 1fr);
    align-items: center;
    gap: 0.22rem 0.45rem;
    padding: 0.34rem 0.55rem;
    border: 1px solid transparent;
    border-radius: 8px;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1.35;
    transition: background-color 180ms ease, border-color 180ms ease;
  }
  .sq-code-row.is-pc {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 72%, var(--surface) 28%);
    padding-block: 0.44rem;
  }
  .sq-code-row.is-jump {
    border-color: color-mix(in oklab, var(--warning) 45%, transparent 55%);
    background: color-mix(in oklab, var(--warning) 10%, transparent 90%);
  }
  .sq-pc-dot { color: var(--accent-strong); font-size: 0.68rem; font-weight: 700; }
  .sq-addr { color: var(--anim-muted); text-align: right; }
  .sq-op { color: var(--fg); font-weight: 700; white-space: nowrap; }
  .sq-code-row.is-pc .sq-op { color: var(--accent-strong); }
  .sq-args { color: var(--anim-muted); font-size: 0.69rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sq-code-note {
    grid-column: 3 / -1;
    color: var(--fg);
    font-family: var(--font-sans);
    font-size: 0.7rem;
    line-height: 1.45;
  }
  .sq-code-foot {
    margin-top: 0.35rem;
    padding-top: 0.45rem;
    border-top: 1px dashed var(--anim-line);
    color: var(--anim-muted);
    font-size: 0.7rem;
  }

  .sq-vm-side {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .sq-inset-card {
    padding: 0.72rem 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .sq-reg-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .sq-reg-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    padding: 0.32rem 0.68rem;
    border: 1px solid var(--anim-line);
    border-radius: 8px;
    background: var(--anim-inset);
    font-family: var(--font-mono);
    font-size: 0.74rem;
  }
  .sq-reg-chip.is-changed {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 13%, var(--anim-inset) 87%);
  }
  .sq-reg-name { color: var(--anim-muted); font-weight: 600; }
  .sq-reg-sep { color: var(--anim-line-strong); }
  .sq-reg-val { color: var(--fg); font-weight: 700; }

  .sq-cursor-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem 0.4rem;
  }
  .sq-cursor-meta {
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.64rem;
    white-space: nowrap;
  }
  .sq-cursor-rows {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .sq-crow {
    display: grid;
    grid-template-columns: 0.85rem auto 1fr;
    align-items: center;
    gap: 0.4rem;
    padding: 0.28rem 0.5rem;
    border: 1px solid var(--anim-line);
    border-radius: 7px;
    background: var(--anim-inset);
    font-family: var(--font-mono);
    font-size: 0.7rem;
  }
  .sq-crow.is-active {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 68%, var(--anim-inset) 32%);
  }
  .sq-crow.is-matched {
    border-color: color-mix(in oklab, var(--success) 45%, var(--anim-line) 55%);
  }
  .sq-crow-ptr { color: var(--accent-strong); font-weight: 700; }
  .sq-crow-key { color: var(--fg); font-weight: 700; }
  .sq-crow-cols { color: var(--anim-muted); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sq-cursor-foot {
    color: var(--anim-muted);
    font-size: 0.7rem;
  }
  .sq-empty-out {
    color: var(--anim-muted);
    font-size: 0.72rem;
    font-style: italic;
  }
  .sq-out-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .sq-out-pill {
    padding: 0.2rem 0.55rem;
    border: 1px solid color-mix(in oklab, var(--success) 48%, var(--anim-line) 52%);
    border-radius: 999px;
    background: color-mix(in oklab, var(--success) 12%, var(--anim-inset) 88%);
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.71rem;
    font-weight: 600;
  }
  .sq-step-status {
    padding-top: 0.3rem;
    border-top: 1px dashed var(--anim-line);
    color: var(--accent-strong);
    font-family: var(--font-mono);
    font-size: 0.68rem;
  }

  /* 模式 2：两棵 B 树 SVG 与 Pager 栏 */
  .sq-sql-bar {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.48rem 0.8rem;
    border: 1px solid var(--anim-line);
    border-radius: 10px;
    background: var(--anim-panel);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    overflow-x: auto;
  }
  .sq-sql-tag {
    padding: 0.12rem 0.45rem;
    border: 1px solid var(--anim-line);
    border-radius: 5px;
    background: var(--anim-inset);
    color: var(--accent-strong);
    font-size: 0.64rem;
    font-weight: 700;
  }
  .sq-sql-text {
    color: var(--fg);
    font-weight: 600;
    white-space: nowrap;
  }

  .sq-svg-scroll {
    overflow-x: auto;
    padding-bottom: 0.2rem;
  }
  .sq-btree-svg {
    display: block;
    width: 100%;
    min-width: 680px;
    height: auto;
  }
  .sq-zone-bg {
    fill: color-mix(in oklab, var(--anim-panel) 82%, transparent 18%);
    stroke: var(--anim-line);
    stroke-width: 1.1;
  }
  .sq-zone-bg.is-skipped {
    stroke-dasharray: 6 4;
    opacity: 0.52;
  }
  .sq-zone-title {
    fill: var(--anim-muted);
    font-size: 12px;
    font-weight: 700;
  }
  .sq-zone-title.is-dim {
    opacity: 0.68;
  }
  .sq-edge {
    fill: none;
    stroke: var(--anim-edge);
    stroke-width: 1.45;
    transition: stroke 200ms ease, stroke-width 200ms ease, opacity 200ms ease;
  }
  .sq-edge.is-active {
    stroke: var(--accent);
    stroke-width: 2.4;
  }
  .sq-edge.is-dim {
    opacity: 0.28;
  }
  .sq-bridge-line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.2;
    stroke-dasharray: 5 3;
  }
  .sq-bridge-arrow-head {
    fill: var(--accent);
  }
  .sq-bridge-pill {
    fill: color-mix(in oklab, var(--accent-soft) 86%, var(--surface) 14%);
    stroke: var(--accent);
    stroke-width: 1.6;
  }
  .sq-bridge-key {
    fill: var(--accent-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
  }
  .sq-bridge-sub {
    fill: var(--fg);
    font-size: 10px;
  }

  .sq-tree-rect {
    fill: var(--anim-inset);
    stroke: var(--anim-line-strong);
    stroke-width: 1.35;
    transition: fill 200ms ease, stroke 200ms ease, opacity 200ms ease;
  }
  .sq-node-group[data-state='visited'] .sq-tree-rect {
    fill: color-mix(in oklab, var(--accent-soft) 40%, var(--anim-inset) 60%);
    stroke: color-mix(in oklab, var(--accent) 62%, var(--anim-line) 38%);
  }
  .sq-node-group[data-state='active'] .sq-tree-rect {
    fill: color-mix(in oklab, var(--accent-soft) 80%, var(--surface) 20%);
    stroke: var(--accent);
    stroke-width: 2.2;
  }
  .sq-node-group[data-state='found'] .sq-tree-rect {
    fill: color-mix(in oklab, var(--success) 16%, var(--anim-inset) 84%);
    stroke: var(--success);
    stroke-width: 2.2;
  }
  .sq-node-group[data-state='dim'] {
    opacity: 0.35;
  }
  .sq-pg-tag {
    fill: var(--anim-panel);
    stroke: var(--anim-line);
    stroke-width: 1;
  }
  .sq-node-group[data-state='active'] .sq-pg-tag {
    fill: var(--accent);
    stroke: var(--accent);
  }
  .sq-node-group[data-state='found'] .sq-pg-tag {
    fill: var(--success);
    stroke: var(--success);
  }
  .sq-pg-text {
    fill: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 9.5px;
    font-weight: 700;
  }
  .sq-node-group[data-state='active'] .sq-pg-text,
  .sq-node-group[data-state='found'] .sq-pg-text {
    fill: var(--accent-fg);
  }
  .sq-tree-key {
    fill: var(--fg);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
  }
  .sq-tree-sub {
    fill: var(--anim-muted);
    font-size: 9.5px;
  }

  .sq-pager-bar {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.85rem 1rem;
    border: 1px solid var(--anim-line);
    border-radius: 13px;
    background: var(--anim-panel);
  }
  .sq-pager-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .sq-pager-metrics {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .sq-metric {
    padding: 0.16rem 0.58rem;
    border-radius: 999px;
    font-family: var(--font-mono);
    font-size: 0.69rem;
    font-weight: 700;
  }
  .sq-metric.is-hit {
    background: color-mix(in oklab, var(--success) 15%, var(--anim-inset) 85%);
    color: var(--success);
  }
  .sq-metric.is-disk {
    background: color-mix(in oklab, var(--warning) 16%, var(--anim-inset) 84%);
    color: var(--warning);
  }
  .sq-cache-strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.45rem;
  }
  .sq-cache-chip {
    display: flex;
    flex-direction: column;
    gap: 0.18rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid var(--anim-line);
    border-radius: 9px;
    background: var(--anim-inset);
    transition: border-color 180ms ease, background-color 180ms ease, opacity 180ms ease;
  }
  .sq-cache-chip[data-state='hit'] {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 15%, var(--anim-inset) 85%);
  }
  .sq-cache-chip[data-state='warm-hit'] {
    border-color: color-mix(in oklab, var(--success) 52%, var(--anim-line) 48%);
    background: color-mix(in oklab, var(--success) 7%, var(--anim-inset) 93%);
  }
  .sq-cache-chip[data-state='miss-load'] {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 16%, var(--anim-inset) 84%);
  }
  .sq-cache-chip[data-state='loaded'] {
    border-color: color-mix(in oklab, var(--warning) 52%, var(--anim-line) 48%);
    background: color-mix(in oklab, var(--warning) 8%, var(--anim-inset) 92%);
  }
  .sq-cache-chip[data-state='dim'] {
    opacity: 0.4;
  }
  .sq-cache-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
  }
  .sq-cache-pg {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--fg);
  }
  .sq-cache-tier {
    font-size: 0.61rem;
    font-weight: 650;
    color: var(--anim-muted);
    white-space: nowrap;
  }
  .sq-cache-chip[data-state='hit'] .sq-cache-tier,
  .sq-cache-chip[data-state='warm-hit'] .sq-cache-tier { color: var(--success); }
  .sq-cache-chip[data-state='miss-load'] .sq-cache-tier,
  .sq-cache-chip[data-state='loaded'] .sq-cache-tier { color: var(--warning); }
  .sq-cache-role {
    color: var(--anim-muted);
    font-size: 0.66rem;
  }
  .sq-result-strip {
    padding: 0.45rem 0.75rem;
    border: 1px solid color-mix(in oklab, var(--success) 45%, var(--anim-line) 55%);
    border-radius: 9px;
    background: color-mix(in oklab, var(--success) 12%, var(--anim-inset) 88%);
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    font-weight: 650;
  }

  /* 模式 3：锁状态机，文件页块与 WAL 帧 */
  .sq-lock-track {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem 0.75rem;
    padding: 0.6rem 0.85rem;
    border: 1px solid var(--anim-line);
    border-radius: 11px;
    background: var(--anim-panel);
  }
  .sq-lock-title {
    color: var(--anim-muted);
    font-size: 0.7rem;
    font-weight: 700;
  }
  .sq-lock-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .sq-lock-pill {
    padding: 0.2rem 0.56rem;
    border: 1px solid var(--anim-line);
    border-radius: 7px;
    background: var(--anim-inset);
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.67rem;
    font-weight: 600;
  }
  .sq-lock-pill.is-passed {
    border-color: color-mix(in oklab, var(--accent) 40%, var(--anim-line) 60%);
    color: var(--fg);
  }
  .sq-lock-pill.is-current {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-fg);
    font-weight: 700;
  }
  .sq-lock-pill.is-current[data-lock='PENDING'] {
    border-color: var(--warning);
    background: var(--warning);
  }
  .sq-lock-pill.is-current[data-lock='EXCLUSIVE'],
  .sq-lock-pill.is-power-lost {
    border-color: var(--danger);
    background: var(--danger);
    color: var(--accent-fg);
  }

  .sq-meter-card {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--anim-line);
    border-radius: 11px;
    background: var(--anim-panel);
  }
  .sq-meter-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }
  .sq-meter-label {
    color: var(--fg);
    font-family: var(--font-mono);
    font-size: 0.71rem;
    font-weight: 650;
  }
  .sq-meter-track {
    position: relative;
    height: 10px;
    border-radius: 999px;
    background: var(--anim-inset);
    border: 1px solid var(--anim-line);
    overflow: hidden;
  }
  .sq-meter-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 320ms var(--ease-out-expo);
  }
  .sq-meter-card[data-danger='true'] .sq-meter-fill {
    background: var(--danger);
  }
  .sq-meter-mark {
    position: absolute;
    top: 0;
    right: 0;
    width: 2px;
    height: 100%;
    background: var(--warning);
  }

  .sq-files-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }
  .sq-files-grid.is-three {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 0.9fr);
  }
  .sq-file-card {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .sq-file-card.is-power-lost {
    border-color: color-mix(in oklab, var(--danger) 65%, var(--anim-line) 35%);
  }
  .sq-file-card.is-deleted {
    border-style: dashed;
    opacity: 0.82;
  }
  .sq-file-badge {
    padding: 0.12rem 0.48rem;
    border-radius: 6px;
    background: var(--anim-inset);
    color: var(--anim-muted);
    font-family: var(--font-mono);
    font-size: 0.64rem;
  }

  .sq-pages-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.42rem;
  }
  .sq-journal-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.45rem;
  }
  .sq-page-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.14rem;
    min-height: 3.15rem;
    padding: 0.35rem 0.25rem;
    border: 1px solid var(--anim-line);
    border-radius: 9px;
    background: var(--anim-inset);
    text-align: center;
    transition: border-color 180ms ease, background-color 180ms ease;
  }
  .sq-page-box[data-state='active'],
  .sq-page-box[data-state='original'] {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 65%, var(--anim-inset) 35%);
  }
  .sq-page-box[data-state='dirty'] {
    border-color: var(--warning);
    background: color-mix(in oklab, var(--warning) 16%, var(--anim-inset) 84%);
  }
  .sq-page-box[data-state='synced'],
  .sq-page-box[data-state='restored'] {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 15%, var(--anim-inset) 85%);
  }
  .sq-page-box[data-state='corrupt'] {
    border-color: var(--danger);
    background: color-mix(in oklab, var(--danger) 17%, var(--anim-inset) 83%);
  }
  .sq-page-id {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--fg);
  }
  .sq-page-sub {
    color: var(--anim-muted);
    font-size: 0.62rem;
    line-height: 1.2;
    white-space: nowrap;
  }
  .sq-journal-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 4.5rem;
    padding: 0.7rem;
    border: 1px dashed var(--anim-line);
    border-radius: 9px;
    color: var(--anim-muted);
    font-size: 0.73rem;
    text-align: center;
  }
  .sq-fsync-bar {
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
    margin-top: auto;
    padding: 0.5rem 0.68rem;
    border: 1px solid var(--anim-line);
    border-radius: 9px;
    background: var(--anim-inset);
    font-size: 0.71rem;
  }
  .sq-fsync-bar[data-tone='success'] {
    border-color: color-mix(in oklab, var(--success) 50%, var(--anim-line) 50%);
  }
  .sq-fsync-bar[data-tone='warning'] {
    border-color: color-mix(in oklab, var(--warning) 50%, var(--anim-line) 50%);
  }
  .sq-fsync-bar[data-tone='danger'] {
    border-color: color-mix(in oklab, var(--danger) 55%, var(--anim-line) 45%);
  }
  .sq-fsync-bar strong { font-family: var(--font-mono); font-size: 0.72rem; color: var(--fg); }
  .sq-fsync-bar span { color: var(--anim-muted); font-size: 0.68rem; }

  .sq-wal-frames {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.42rem;
  }
  .sq-wal-frame {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    padding: 0.42rem 0.52rem;
    border: 1px solid var(--anim-line);
    border-radius: 9px;
    background: var(--anim-inset);
  }
  .sq-wal-frame[data-state='visible'] {
    border-color: var(--success);
    background: color-mix(in oklab, var(--success) 13%, var(--anim-inset) 87%);
  }
  .sq-wal-frame[data-state='new'] {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 68%, var(--anim-inset) 32%);
  }
  .sq-wal-frame[data-state='ignored'] {
    border-style: dashed;
    opacity: 0.52;
  }
  .sq-wal-frame[data-state='checkpointed'] {
    border-color: color-mix(in oklab, var(--success) 36%, var(--anim-line) 64%);
    opacity: 0.72;
  }
  .sq-wf-top {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-family: var(--font-mono);
    font-size: 0.68rem;
  }
  .sq-wf-no { color: var(--anim-muted); font-weight: 700; }
  .sq-wf-pg { color: var(--fg); font-weight: 700; }
  .sq-wf-commit {
    margin-left: auto;
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
    background: color-mix(in oklab, var(--success) 20%, transparent 80%);
    color: var(--success);
    font-size: 0.58rem;
    font-weight: 700;
  }
  .sq-wf-val { color: var(--anim-muted); font-size: 0.67rem; }

  .sq-shm-list {
    display: flex;
    flex-direction: column;
    gap: 0.42rem;
  }
  .sq-shm-row {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
    padding: 0.48rem 0.65rem;
    border: 1px solid var(--anim-line);
    border-radius: 9px;
    background: var(--anim-inset);
  }
  .sq-shm-row.is-hi {
    border-color: var(--accent);
    background: color-mix(in oklab, var(--accent-soft) 65%, var(--anim-inset) 35%);
  }
  .sq-shm-name { font-size: 0.68rem; color: var(--anim-muted); }
  .sq-shm-val { font-family: var(--font-mono); font-size: 0.76rem; font-weight: 700; color: var(--fg); }

  .sq-actors-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
  }
  .sq-actor {
    flex: 1 1 12rem;
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
    padding: 0.52rem 0.78rem;
    border: 1px solid var(--anim-line);
    border-left: 3px solid var(--anim-line-strong);
    border-radius: 10px;
    background: var(--anim-panel);
  }
  .sq-actor[data-tone='accent'] { border-left-color: var(--accent); }
  .sq-actor[data-tone='success'] { border-left-color: var(--success); }
  .sq-actor[data-tone='warning'] { border-left-color: var(--warning); }
  .sq-actor[data-tone='danger'] { border-left-color: var(--danger); }
  .sq-actor-name {
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--fg);
  }
  .sq-actor-status {
    font-size: 0.7rem;
    color: var(--anim-muted);
  }

  @media (width < 52rem) {
    .sq-vm-layout,
    .sq-files-grid,
    .sq-files-grid.is-three {
      grid-template-columns: 1fr;
    }
    .sq-cache-strip {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (width < 36rem) {
    .sq-code-row {
      grid-template-columns: 0.85rem 1.3rem 6.3rem minmax(0, 1fr);
    }
    .sq-cache-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .sq-pages-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sq-tab,
    .sq-pipe-node,
    .sq-code-row,
    .sq-edge,
    .sq-tree-rect,
    .sq-cache-chip,
    .sq-meter-fill,
    .sq-page-box {
      transition: none;
    }
  }
</style>
