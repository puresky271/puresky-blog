import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';

import metrics from '../src/routes/metrics.ts';

let platform;
let db;
let env;

before(async () => {
  metrics.onError((error, c) => c.text(error.message, 500));
  platform = await getPlatformProxy({
    configPath: fileURLToPath(new URL('./wrangler.jsonc', import.meta.url)),
    persist: false,
  });
  db = platform.env.DB;
  env = { DB: db, SESSION_SECRET: 'test', METRICS_LIMITER: { limit: async () => ({ success: true }) } };
  const schema = await readFile(new URL('../migrations/0001_baseline.sql', import.meta.url), 'utf8');
  await db.batch(unstable_splitSqlQuery(schema).map((sql) => db.prepare(sql)));
});

after(async () => { await platform?.dispose(); });

for (const [metric, dedupe] of [['views', 'view_dedupe'], ['likes', 'like_dedupe']]) {
  test(`${metric}：中途出错后重试，同一访客并发只记一次`, async () => {
    const slug = 'sample-post';
    const post = (ip) => metrics.request(`/${metric}/${slug}`, {
      method: 'POST', headers: { 'cf-connecting-ip': ip },
    }, env, platform.ctx);
    const total = () => db.prepare(`SELECT COALESCE(SUM(count), 0) AS n FROM ${metric} WHERE slug = ?`).bind(slug).first('n');
    const dedupeCount = () => db.prepare(`SELECT COUNT(*) AS n FROM ${dedupe} WHERE slug = ?`).bind(slug).first('n');

    // 第二条语句故障时，第一条已经执行的累加也必须回滚。
    await db.prepare(`CREATE TRIGGER fail_dedupe BEFORE INSERT ON ${dedupe}
      BEGIN SELECT RAISE(ABORT, 'fixture: dedupe unavailable'); END`).run();
    const failed = await post('192.0.2.1');
    assert.equal(failed.status, 500);
    assert.match(await failed.text(), /fixture: dedupe unavailable/);
    assert.equal(await total(), 0);
    assert.equal(await dedupeCount(), 0);
    await db.prepare('DROP TRIGGER fail_dedupe').run();

    const responses = await Promise.all([post('192.0.2.1'), post('192.0.2.1'), post('192.0.2.1')]);
    const results = await Promise.all(responses.map((response) => response.json()));
    assert.deepEqual(results.map((result) => result.counted).sort(), [false, false, true]);
    assert.equal((await (await post('192.0.2.2')).json()).counted, true);
    assert.equal(await total(), 2);
    assert.equal(await dedupeCount(), 2);
  });
}
