/** 构建和编辑器共用 OpenRouter 目录解析，缓存分别由调用方管理。 */
const VENDOR_BY_PREFIX = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  meta: 'Meta',
  'meta-llama': 'Meta',
  deepseek: 'DeepSeek',
  moonshotai: 'MoonshotAI',
  minimax: 'MiniMax',
  nvidia: 'NVIDIA',
  mistralai: 'Mistral',
  qwen: 'Qwen',
  'z-ai': 'Z.ai',
  stepfun: 'StepFun',
  inclusionai: 'inclusionAI',
  reflection: 'Reflection',
  'particle-ai': 'Particle AI',
  xai: 'xAI',
  cohere: 'Cohere',
  amazon: 'Amazon',
  microsoft: 'Microsoft',
};

function vendorOf(id, name) {
  const prefix = id.split('/')[0] ?? '';
  const known = Object.hasOwn(VENDOR_BY_PREFIX, prefix) && VENDOR_BY_PREFIX[prefix];
  if (known) return known;
  // OpenRouter 的 name 一般写成「厂商: 模型名」，兜底就从里面取。
  const fromName = name.split(':')[0]?.trim();
  if (fromName && fromName !== name) return fromName;
  return prefix ? prefix[0].toUpperCase() + prefix.slice(1) : '未知';
}

/** 空字符串和负价格表示缺数据，只有明确的 0 才能标成免费。 */
function perMillion(value) {
  if (typeof value === 'string' && !value.trim()) return;
  if (typeof value !== 'string' && typeof value !== 'number') return;
  const amount = Number(value) * 1_000_000;
  if (Number.isFinite(amount) && amount >= 0) return Number(amount.toPrecision(12));
}

/** @returns {import('./leaderboard').Catalog} */
export function parseCatalog(payload) {
  if (!Array.isArray(payload?.data)) throw new Error('OpenRouter 返回的 data 不是数组');
  const models = Object.create(null);
  for (const item of payload.data) {
    const id = item?.id;
    if (typeof id !== 'string' || !id.trim() || /\s/.test(id)) continue;
    const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : id;
    const time = Number.isFinite(item.created) && item.created > 0 ? new Date(item.created * 1000) : null;
    const score = item.benchmarks?.artificial_analysis?.intelligence_index;
    models[id] = {
      id,
      name: name.replace(/^[^:]+:\s+/, ''),
      vendor: vendorOf(id, name),
      contextLength: Number.isSafeInteger(item.context_length) && item.context_length > 0 ? item.context_length : undefined,
      created: time && Number.isFinite(time.getTime()) ? time.toISOString().slice(0, 10) : undefined,
      priceIn: perMillion(item.pricing?.prompt),
      priceOut: perMillion(item.pricing?.completion),
      intelligenceIndex: Number.isFinite(score) ? score : undefined,
    };
  }
  if (Object.keys(models).length === 0) throw new Error('OpenRouter 返回了空目录');
  return models;
}

export async function fetchCatalog(userAgent) {
  const response = await fetch('https://openrouter.ai/api/v1/models', {
    headers: { accept: 'application/json', 'user-agent': userAgent },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`OpenRouter 返回 ${response.status}`);
  return parseCatalog(await response.json());
}

/**
 * 待评清单只记录明确选中的版本。正式评测入榜后自动从清单移除，不把同系列的价格相互套用。
 * @param {string[]} ids
 * @param {import('./leaderboard').LeaderboardModel[]} ranked
 * @param {import('./leaderboard').Catalog | undefined} catalog
 */
export function watchlistEntries(ids, ranked, catalog) {
  const reviewed = new Set(ranked.map((model) => model.id));
  const icons = new Map(ranked.filter((model) => model.icon).map((model) => [model.vendor, model.icon]));
  return [...new Set(ids)].flatMap((id) => {
    const item = catalog?.[id];
    if (!item || reviewed.has(id)) return [];
    return [{ ...item, icon: icons.get(item.vendor) }];
  }).sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''));
}
