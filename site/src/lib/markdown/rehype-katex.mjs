/**
 * rehype-katex.mjs — 用站点顶层 katex（0.19+）把数学节点渲染成 KaTeX HTML + MathML。
 *
 * 为什么不直接用 npm 上的 rehype-katex@7.0.1：
 *   rehype-katex@7 锁定了 katex@^0.16.0，npm 会在它底下单独塞一份旧版 katex（输出 class="sizing"），
 *   而站点顶层装的是 katex@0.19+（prose.css 引用的 katex.min.css 已把类名改为 class="katex-sizing"）。
 *   两边版本错位会导致所有上下标、分式与算子下标（如 \min_{...}、\max_{...}）字号缩放失效并互相重叠。
 *   放到本地插件里直接 import 顶层 'katex'，保证生成的 HTML 与样式表永远锁在同一版本。
 */

import { fromHtmlIsomorphic } from 'hast-util-from-html-isomorphic';
import katex from 'katex';

/** @param {import('katex').KatexOptions} [options] */
export function rehypeKatex(options = {}) {
  return (tree) => visit(tree, null);

  function visit(node, parent) {
    if (!node || typeof node !== 'object') return;

    if (node.type === 'element') {
      const classes = Array.isArray(node.properties?.className) ? node.properties.className : [];
      const languageMath = classes.includes('language-math');
      const mathDisplay = classes.includes('math-display');
      const mathInline = classes.includes('math-inline');

      if ((languageMath || mathDisplay || mathInline) && parent) {
        let scope = node;
        let targetParent = parent;
        let displayMode = mathDisplay;

        if (node.tagName === 'code' && languageMath && parent.type === 'element' && parent.tagName === 'pre' && parent.__parent) {
          scope = parent;
          targetParent = parent.__parent;
          displayMode = true;
        }

        const value = textOf(scope);
        let children;
        try {
          const html = katex.renderToString(value, {
            ...options,
            displayMode,
            strict: 'ignore',
            throwOnError: false,
          });
          children = fromHtmlIsomorphic(html, { fragment: true }).children;
        } catch (err) {
          children = [
            {
              type: 'element',
              tagName: 'span',
              properties: {
                className: ['katex-error'],
                style: `color:${options.errorColor || '#cc0000'}`,
                title: String(err),
              },
              children: [{ type: 'text', value }],
            },
          ];
        }

        const idx = targetParent.children.indexOf(scope);
        if (idx !== -1) {
          targetParent.children.splice(idx, 1, ...children);
          return idx + children.length;
        }
      }
    }

    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; ) {
        const child = node.children[i];
        if (child && typeof child === 'object') child.__parent = node;
        const nextIdx = visit(child, node);
        if (child && typeof child === 'object') delete child.__parent;
        i = typeof nextIdx === 'number' ? nextIdx : i + 1;
      }
    }
  }
}

function textOf(node) {
  if (node.type === 'text') return node.value;
  if (!Array.isArray(node.children)) return '';
  return node.children.map(textOf).join('');
}
