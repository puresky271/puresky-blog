/**
 * metrics.ts — 浏览数与点赞。
 *
 * 两者都不需要登录。去重靠按天加盐的访客哈希，
 * 目的是挡刷新和爬虫，不是识别用户。
 *
 * 写接口按 IP 限流。去重键里有 UA，换个 UA 就能绕过去重继续写新行，
 * 不拦的话单个 IP 就能把 D1 的每日写配额烧光，两张去重表也会被灌大。
 */

import { Hono } from 'hono';
import type { Context } from 'hono';

import type { Env, Variables } from '../types.ts';
import { utcDay, visitorHash } from '../lib/crypto.ts';
import { isValidSlug } from '../lib/slug.ts';

const metrics = new Hono<{ Bindings: Env; Variables: Variables }>();

type Ctx = Context<{ Bindings: Env; Variables: Variables }>;

/**
 * 按 IP 限流。浏览数和点赞分开计数：一篇文章的浏览不该挤掉点赞的额度。
 * 正常读者每分钟打开不了 30 个页面，共享出口被误伤的概率很低。
 */
async function allowWrite(c: Ctx, scope: 'views' | 'likes'): Promise<boolean> {
  const ip = c.req.header('cf-connecting-ip') ?? 'unknown';
  const { success } = await c.env.METRICS_LIMITER.limit({ key: `${scope}:${ip}` });
  return success;
}

/**
 * 去重表只对当天有意义（哈希按天加盐，昨天的行永远匹配不上），
 * 但 D1 没有定时任务，所以写入时顺手清一次。
 *
 * 每次写都清是白白多两行写操作，所以只有 2% 的请求触发清理，
 * 删除走去重表的时间索引。
 */
function maybeCleanup(c: Ctx): void {
  if (Math.random() > 0.02) return;

  const task = c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM view_dedupe WHERE day < date('now', '-7 day')"),
    c.env.DB.prepare("DELETE FROM like_dedupe WHERE created_at < datetime('now', '-7 day')"),
  ]).catch((error) => console.warn('清理去重表失败', error));

  try {
    c.executionCtx.waitUntil(task);
  } catch {
    // 没有 ExecutionContext 的运行时（比如单测）就跳过这次清理，别把写请求打成 500。
  }
}

async function totalViews(db: D1Database, slug: string): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(count), 0) AS total FROM views WHERE slug = ?')
    .bind(slug)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

metrics.get('/views/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (!isValidSlug(slug)) return c.json({ error: 'slug 格式不合法' }, 400);
  return c.json({ slug, views: await totalViews(c.env.DB, slug) });
});

/** 记一次浏览。同一访客同一天同一篇只记一次。 */
metrics.post('/views/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (!isValidSlug(slug)) return c.json({ error: 'slug 格式不合法' }, 400);

  if (!(await allowWrite(c, 'views'))) {
    // 限流时不写库，但没必要让阅读数显示空白：直接把当前值回去。
    return c.json({ slug, views: await totalViews(c.env.DB, slug), counted: false });
  }

  const day = utcDay();
  const hash = await visitorHash(c.req.raw, c.env.SESSION_SECRET, day);

  // D1 的 batch 是同一笔事务：仅在没有去重行时累加，任一步失败都能安全重试。
  const results = await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO views (slug, day, count)
       SELECT ?1, ?2, 1 WHERE NOT EXISTS (
         SELECT 1 FROM view_dedupe WHERE slug = ?1 AND day = ?2 AND visitor_hash = ?3
       )
       ON CONFLICT (slug, day) DO UPDATE SET count = count + 1`
    ).bind(slug, day, hash),
    c.env.DB.prepare(
      `INSERT INTO view_dedupe (slug, day, visitor_hash) VALUES (?, ?, ?)
       ON CONFLICT (slug, day, visitor_hash) DO NOTHING`
    ).bind(slug, day, hash),
  ]);

  maybeCleanup(c);

  return c.json({ slug, views: await totalViews(c.env.DB, slug), counted: results[0]!.meta.changes > 0 });
});

/** 读点赞数，以及当前访客今天是否已经点过。 */
metrics.get('/likes/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (!isValidSlug(slug)) return c.json({ error: 'slug 格式不合法' }, 400);

  const hash = await visitorHash(c.req.raw, c.env.SESSION_SECRET, utcDay());
  const [row, mine] = await Promise.all([
    c.env.DB.prepare('SELECT count FROM likes WHERE slug = ?').bind(slug).first<{ count: number }>(),
    c.env.DB.prepare('SELECT 1 AS hit FROM like_dedupe WHERE slug = ? AND visitor_hash = ?')
      .bind(slug, hash)
      .first<{ hit: number }>(),
  ]);

  return c.json({ count: row?.count ?? 0, liked: Boolean(mine) });
});

/**
 * 点赞。去重主键是 slug + 访客哈希，而哈希按天变化，
 * 所以实际效果是「每天能点一次」：技术文会被反复回看，允许重新表态。
 */
metrics.post('/likes/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (!isValidSlug(slug)) return c.json({ error: 'slug 格式不合法' }, 400);

  if (!(await allowWrite(c, 'likes'))) return c.json({ error: '请求过于频繁' }, 429);

  const hash = await visitorHash(c.req.raw, c.env.SESSION_SECRET, utcDay());
  const results = await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO likes (slug, count)
       SELECT ?1, 1 WHERE NOT EXISTS (
         SELECT 1 FROM like_dedupe WHERE slug = ?1 AND visitor_hash = ?2
       )
       ON CONFLICT (slug) DO UPDATE SET count = count + 1`
    ).bind(slug, hash),
    c.env.DB.prepare(
      `INSERT INTO like_dedupe (slug, visitor_hash) VALUES (?, ?)
       ON CONFLICT (slug, visitor_hash) DO NOTHING`
    ).bind(slug, hash),
  ]);

  maybeCleanup(c);

  return c.json({ ok: true, counted: results[0]!.meta.changes > 0 });
});

export default metrics;
