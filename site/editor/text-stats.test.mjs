import assert from 'node:assert/strict';
import test from 'node:test';

import { countText } from '../src/lib/markdown/text-stats.mjs';
import { countWords } from './frontmatter.mjs';

test('编辑器与站点都只计基文，不把表情的两个代理码元算作汉字', () => {
  const body = '写给{端程山|はる|か|やま} 😀 hello 2026';
  const expected = { cjk: 5, latin: 2, words: 7 };
  assert.deepEqual(countText(body), expected);
  assert.deepEqual(countText(body, 'editor'), expected);
  assert.equal(countWords(body), expected.words);
});

test('双语正文里的终端记录只计入阅读量，终端内的标记不切换语言', () => {
  const body = [
    ':::bi', 'English original', ':::zh', '译文', ':::',
    '::::terminal bash', 'echo hello', ':::', '> ::::', 'still here', '::::',
    ':::figure', 'Figure caption', ':::zh', '图注', ':::',
  ].join('\r\n');
  assert.deepEqual(countText(body), { cjk: 4, latin: 4, words: 8 });
  assert.equal(countWords(body), 4);
});

test('按同层分隔线截取译文，忽略代码示例和嵌套容器内的标记', () => {
  const body = [
    ':::bi', 'original', '```md', ':::zh', '```', 'still English',
    ':::animation kmp', 'text: abc', ':::', ':::zh', '正文', ':::',
    '> ````md', '> ```', '> code', '> ````', '     ~~~js', '     code', '     ~~~', '结尾',
  ].join('\n');
  assert.equal(countWords(body), 4);
  assert.equal(countWords(':::bi\n尚未翻译'), 4);
});

test('站点保留代码里的比较运算符，编辑器跳过代码围栏', () => {
  const body = '示例\n```js\nif (x < 3 && y > 0)\n```';
  assert.equal(countText(body).words, 8);
  assert.equal(countWords(body), 2);
  assert.equal(countText('<strong>示例</strong>').words, 2);
});
