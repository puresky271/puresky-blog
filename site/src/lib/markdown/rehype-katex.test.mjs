import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

import { rehypeKatex } from './rehype-katex.mjs';

test('本地公式插件能处理行内公式和整段公式，字号类与样式表匹配', async () => {
  const code = (name) => ({
    type: 'element', tagName: 'code', properties: { className: [name] },
    children: [{ type: 'text', value: 'x^2' }],
  });
  const tree = {
    type: 'root',
    children: [code('math-inline'), { type: 'element', tagName: 'pre', children: [code('language-math')] }],
  };
  rehypeKatex()(tree);
  assert.deepEqual(tree.children.map((node) => node.properties.className), [['katex'], ['katex-display']]);
  assert.match(JSON.stringify(tree), /"katex-sizing"/);
  const css = await readFile(new URL(import.meta.resolve('katex/dist/katex.min.css')), 'utf8');
  assert.match(css, /\.katex-sizing\b/);
});

test('KaTeX 样式表引用的本地字体都已安装，避免构建留下无效的相对路径', async () => {
  const url = new URL(import.meta.resolve('katex/dist/katex.min.css'));
  const css = await readFile(url, 'utf8');
  const fonts = new Set([...css.matchAll(/url\(["']?(fonts\/[^)"']+)/g)].map((match) => match[1]));
  assert.ok(fonts.size > 0);
  for (const font of fonts) await access(new URL(font, url));
});
