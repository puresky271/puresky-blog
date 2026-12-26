import assert from 'node:assert/strict';
import test from 'node:test';

import { parseCatalog, watchlistEntries } from './openrouter.mjs';

test('按百万 token 换算，零价和缺价分开，第三方指数不写入个人评分', () => {
  const catalog = parseCatalog({ data: [
    { id: 'openai/example', name: 'OpenAI: Example', created: 1767225600, context_length: 1050000,
      pricing: { prompt: '0.0000001405', completion: 0 },
      benchmarks: { artificial_analysis: { intelligence_index: 51 } } },
    { id: 'example/unknown', pricing: { prompt: ' ', completion: '-1' }, created: 1e20 },
  ] });
  const model = catalog['openai/example'];
  assert.equal(model.name, 'Example');
  assert.equal(model.priceIn, 0.1405);
  assert.equal(model.priceOut, 0);
  assert.equal(model.contextLength, 1050000);
  assert.equal(model.intelligenceIndex, 51);
  assert.equal(model.created, '2026-01-01');
  assert.equal(model.subscores, undefined);
  assert.equal(catalog['example/unknown'].priceIn, undefined);
  assert.equal(catalog['example/unknown'].priceOut, undefined);
  assert.equal(catalog['example/unknown'].created, undefined);
  assert.throws(() => parseCatalog({ data: [null, {}] }), /空目录/);
});

test('待评清单按版本精确匹配，排除已有评测与重复项，目录失效时不补造数据', () => {
  const catalog = parseCatalog({ data: [
    { id: 'stepfun/step-5', created: 1767225600 },
    { id: 'openai/next', created: 1767312000 },
    { id: 'openai/past', created: 1767398400 },
  ] });
  const ranked = [
    { id: 'stepfun/step-5-preview', vendor: 'StepFun', icon: '/models/icons/stepfun.svg' },
    { id: 'openai/past', vendor: 'OpenAI', status: 'retired' },
  ];
  const ids = ['stepfun/step-5', 'openai/next', 'openai/next', 'openai/past', 'example/missing'];
  const rows = watchlistEntries(ids, ranked, catalog);
  assert.deepEqual(rows.map((entry) => entry.id), ['openai/next', 'stepfun/step-5']);
  assert.equal(rows[1].icon, ranked[0].icon);
  assert.equal(catalog['stepfun/step-5'].icon, undefined);
  assert.deepEqual(watchlistEntries(ids, ranked, undefined), []);
});
