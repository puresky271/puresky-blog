import assert from 'node:assert/strict';
import test from 'node:test';

import { unwrapDraftLinks } from './draft-links.mjs';

test('正式站隐藏草稿的跳转，保留文字、强调和已归档的链接', () => {
  const body = '<p>接着读<a href="/posts/next/#part"><strong>其五</strong></a>。' +
    '<a href="/posts/archived/">旧文</a><a href="/posts/next/">再读</a></p>';
  assert.equal(unwrapDraftLinks(body, new Set(['next'])),
    '<p>接着读<strong>其五</strong>。<a href="/posts/archived/">旧文</a>再读</p>');
  assert.equal(unwrapDraftLinks(body, new Set()), body);
});

test('同名站外链接、行内示例和图片占位符不被改写', () => {
  const html = '<a href="https://example.org/posts/next/">原文</a>' +
    '<code>&lt;a href="/posts/next/"&gt;</code><img data-astro-image="local" />';
  assert.equal(unwrapDraftLinks(html, new Set(['next'])), html);
});
