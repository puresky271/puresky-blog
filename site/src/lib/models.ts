/**
 * models.ts — 构建期的 OpenRouter 模型目录快照。
 *
 * 榜单 json 里只有主观评价，价格、上下文长度、发布日期都从这份目录里按 model id 匹配。
 * 抓取失败不能拖垮构建：缓存里上一次的结果先用着，实在没有就返回 null，页面把价格显示成「—」。
 *
 * 缓存位置和 GitHub / 网易云快照一致（node_modules/.cache/puresky），
 * 开发模式下六小时内直接复用，免得每次热更新都打一遍 OpenRouter。
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { CatalogSnapshot } from './leaderboard';
import { fetchCatalog } from './openrouter.mjs';

const CACHE_DIR = path.resolve('node_modules/.cache/puresky');
const CACHE_KEY = 'openrouter-models';
const DEV_TTL_MS = 6 * 60 * 60 * 1000;

async function cachedCatalog(): Promise<CatalogSnapshot | null> {
  const file = path.join(CACHE_DIR, `${CACHE_KEY}.json`);

  let previous: CatalogSnapshot | null = null;
  try {
    const raw = JSON.parse(await readFile(file, 'utf8')) as { at: number; version?: number; value: CatalogSnapshot };
    if (raw.value?.models && Object.keys(raw.value.models).length && Number.isFinite(Date.parse(raw.value.fetchedAt))) {
      previous = raw.value;
      if (import.meta.env.DEV && raw.version === 2 && Date.now() - raw.at < DEV_TTL_MS) return previous;
    }
  } catch {
    // 没有缓存或者缓存坏了，往下走正常抓取。
  }

  try {
    const models = await fetchCatalog('puresky-blog-build');
    const value: CatalogSnapshot = { fetchedAt: new Date().toISOString(), models };
    // 缓存目录不可写时，本次成功获取的报价依然可用。
    try {
      await mkdir(CACHE_DIR, { recursive: true });
      await writeFile(file, JSON.stringify({ version: 2, at: Date.now(), value }));
    } catch (error) {
      console.warn(`[models] OpenRouter 缓存写入失败：${(error as Error).message}`);
    }
    return value;
  } catch (error) {
    console.warn(`[models] OpenRouter 目录抓取失败${previous ? '，沿用上次的结果' : ''}：${(error as Error).message}`);
    return previous;
  }
}

let catalogPromise: Promise<CatalogSnapshot | null> | null = null;

/** 构建期的模型目录。同一进程里只抓一次。 */
export function getModelCatalog(): Promise<CatalogSnapshot | null> {
  catalogPromise ??= cachedCatalog();
  return catalogPromise;
}
