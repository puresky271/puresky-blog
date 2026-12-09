type Group = 'time' | 'category' | 'tag';
type View = 'relaxed' | 'dense' | 'skim';
const viewKey = 'puresky:archive:view';

function readView(value: string | null): View {
  return value === 'dense' || value === 'skim' ? value : 'relaxed';
}

export function initArchive() {
  const root = document.querySelector<HTMLElement>('[data-archive]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'true';
  const trees = [...root.querySelectorAll<HTMLElement>('[data-tree]')];
  const groupButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-group-btn]')];
  const viewButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-view-btn]')];
  const options = root.querySelector<HTMLDetailsElement>('.options')!;
  const bulk = root.querySelector<HTMLButtonElement>('[data-bulk]')!;
  const skim = root.querySelector<HTMLElement>('[data-skim]')!;
  const current = root.querySelector<HTMLElement>('[data-current]')!;
  const count = root.querySelector<HTMLElement>('[data-count]')!;
  const rows = new Map([...root.querySelectorAll<HTMLElement>('[data-post]')].map((row) => [row.dataset.post!, row]));
  const params = new URLSearchParams(location.search);
  const initialGroup = params.get('group');
  let group: Group = initialGroup === 'category' || initialGroup === 'tag' ? initialGroup : 'time';
  let storedView: string | null = null;
  try { storedView = localStorage.getItem(viewKey); } catch {}
  let view = readView(params.get('view') ?? storedView);

  function showRows(tree: HTMLElement) {
    for (const target of tree.querySelectorAll<HTMLElement>('[data-posts]')) {
      // 收起的分支等第一次展开再填充，避免多标签文章在首屏重复创建。
      if (target.closest('details:not([open])')) continue;
      const ids: string[] = JSON.parse(target.dataset.posts!);
      for (const id of ids) {
        const row = rows.get(id);
        if (row) target.append(row.cloneNode(true));
      }
      delete target.dataset.posts;
    }
  }

  function syncBulk(tree: HTMLElement) {
    const expand = !tree.querySelector('details[open]');
    bulk.toggleAttribute('data-expand', expand);
    bulk.querySelector('span')!.textContent = expand ? '全部展开' : '全部收起';
  }

  function render() {
    if (group !== 'time' && view === 'skim') view = 'relaxed';
    root!.dataset.view = view;
    skim.hidden = view !== 'skim';
    bulk.hidden = view === 'skim' || !rows.size;
    for (const tree of trees) {
      tree.hidden = tree.dataset.tree !== group || view === 'skim';
      if (!tree.hidden) {
        showRows(tree);
        syncBulk(tree);
      }
    }
    for (const button of groupButtons) {
      const active = button.dataset.groupBtn === group;
      button.setAttribute('aria-pressed', String(active));
      if (active) {
        current.textContent = button.textContent!.trim();
        count.textContent = button.dataset.count!;
      }
    }
    for (const button of viewButtons) {
      button.hidden = button.dataset.viewBtn === 'skim' && group !== 'time';
      button.setAttribute('aria-pressed', String(button.dataset.viewBtn === view));
    }
  }

  function writeUrl(hash = '') {
    const url = new URL(location.href);
    if (group === 'time') url.searchParams.delete('group');
    else url.searchParams.set('group', group);
    if (view === 'relaxed') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    url.hash = hash;
    history.replaceState(history.state, '', url);
  }

  function revealMonth(hash: string) {
    if (!/^#\d{4}-\d{2}$/.test(hash)) return;
    const month = document.getElementById(hash.slice(1));
    if (!(month instanceof HTMLDetailsElement)) return;
    group = 'time';
    if (view === 'skim') view = 'relaxed';
    month.open = true;
    const year = month.parentElement?.closest('details');
    if (year) year.open = true;
    render();
    month.scrollIntoView({ block: 'start' });
  }

  for (const tree of trees) {
    // 原生 details 的 toggle 事件不冒泡。
    tree.addEventListener('toggle', () => {
      if (!tree.hidden) {
        showRows(tree);
        syncBulk(tree);
      }
    }, true);
  }
  for (const button of groupButtons) {
    button.addEventListener('click', () => {
      group = button.dataset.groupBtn as Group;
      options.open = false;
      render();
      writeUrl();
    });
  }
  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      view = readView(button.dataset.viewBtn!);
      try { localStorage.setItem(viewKey, view); } catch {}
      options.open = false;
      options.querySelector('summary')?.focus();
      render();
      writeUrl();
    });
  }
  bulk.addEventListener('click', () => {
    const tree = trees.find((item) => !item.hidden);
    if (!tree) return;
    const expand = bulk.hasAttribute('data-expand');
    for (const folder of tree.querySelectorAll('details')) folder.open = expand;
    showRows(tree);
    syncBulk(tree);
  });
  skim.addEventListener('click', (event) => {
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('[data-jump]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    revealMonth(link.hash);
    try { localStorage.setItem(viewKey, view); } catch {}
    writeUrl(link.hash);
    document.getElementById(link.hash.slice(1))?.querySelector('summary')?.focus({ preventScroll: true });
  });

  const lifetime = new AbortController();
  const { signal } = lifetime;
  document.addEventListener('astro:before-swap', () => lifetime.abort(), { once: true });
  document.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && !options.contains(event.target)) options.open = false;
  }, { signal });
  options.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      options.open = false;
      options.querySelector('summary')?.focus();
    }
  });
  window.addEventListener('hashchange', () => revealMonth(location.hash), { signal });
  render();
  revealMonth(location.hash);
}
