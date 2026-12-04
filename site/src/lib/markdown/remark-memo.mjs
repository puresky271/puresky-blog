/**
 * remark-memo.mjs — 核心结论卡片容器（:::memo [标题]）。
 *
 *   :::memo 点，边，度与空指针
 *   - 核心公式与性质要点，支持列表、加粗、表格以及行内 / 行间 KaTeX 公式。
 *   :::
 *
 * 标题省略时默认为「核心结论」。写了自定义标题时，顶栏右侧附一枚「核心结论」胶囊标签；
 * 标题本身就是「核心结论」时不再重复显示右侧标签。
 * 依赖前序的 remark-paper.mjs 先把顶格的 ::: 标记从段落、列表和表格尾部拆回独立段落，
 * 这里按 depth 匹配成对的 :::memo ... :::，原样保留内部子节点，只包上一层带顶栏与手绘图标的
 * <section class="memo-card">。样式在 prose.css 的「核心结论卡片」一段，无 JS 即可完整呈现，
 * 站点正文与本地编辑器预览共用同一套管线。
 */

const OPEN = /^:::\s*memo(?:\s+(.*))?$/i;
const ANY_OPEN = /^:::\s*[a-z][a-z0-9-]*\b/i;
const CLOSE = /^:::+\s*$/;

const DEFAULT_TITLE = '核心结论';

/** 手绘 24×24 描边图标（与 callout-card.mjs 同一线宽与圆角）：一枚带索引横线的速记卡片。 */
const ICON_PATHS = [
  'M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5Z',
  'M4 8.5h16',
  'M8 12.8h8',
  'M8 16.4h5',
];

function markerText(node) {
  if (node?.type !== 'paragraph' || node.children.length !== 1) return '';
  const child = node.children[0];
  return child.type === 'text' ? child.value.trim() : '';
}

function findClose(children, start) {
  let depth = 1;
  for (let i = start + 1; i < children.length; i += 1) {
    const text = markerText(children[i]);
    if (!text) continue;
    if (CLOSE.test(text)) {
      depth -= 1;
      if (depth === 0) return i;
      continue;
    }
    if (ANY_OPEN.test(text)) {
      depth += 1;
    }
  }
  return -1;
}

function memoIconNode() {
  return {
    type: 'memoIcon',
    data: {
      hName: 'svg',
      hProperties: {
        className: ['memo-icon'],
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '2',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        ariaHidden: 'true',
        focusable: 'false',
      },
      hChildren: ICON_PATHS.map((d) => ({
        type: 'element',
        tagName: 'path',
        properties: { d },
        children: [],
      })),
    },
    children: [],
  };
}

function buildMemoCard(title, body) {
  const cleanTitle = title || DEFAULT_TITLE;
  const headChildren = [
    memoIconNode(),
    {
      type: 'memoTitle',
      data: { hName: 'span', hProperties: { className: ['memo-title'] } },
      children: [{ type: 'text', value: cleanTitle }],
    },
  ];
  if (cleanTitle !== DEFAULT_TITLE) {
    headChildren.push({
      type: 'memoBadge',
      data: {
        hName: 'span',
        hProperties: { className: ['memo-badge'], ariaHidden: 'true' },
      },
      children: [{ type: 'text', value: DEFAULT_TITLE }],
    });
  }
  return {
    type: 'memoCard',
    data: {
      hName: 'section',
      hProperties: {
        className: ['memo-card'],
        ariaLabel: cleanTitle,
      },
    },
    children: [
      {
        type: 'memoHead',
        data: { hName: 'header', hProperties: { className: ['memo-head'] } },
        children: headChildren,
      },
      {
        type: 'memoBody',
        data: { hName: 'div', hProperties: { className: ['memo-body'] } },
        children: body,
      },
    ],
  };
}

export function remarkMemo() {
  return (tree) => {
    walk(tree);
  };
}

function walk(node) {
  if (!node || typeof node !== 'object' || !Array.isArray(node.children)) return;
  const next = [];
  const children = node.children;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    const match = markerText(child).match(OPEN);
    if (!match) {
      walk(child);
      next.push(child);
      continue;
    }

    const closeIdx = findClose(children, i);
    if (closeIdx < 0) {
      // 未闭合时原样保留，不吞正文。
      next.push(child);
      continue;
    }

    const title = (match[1] ?? '').trim();
    const inner = children.slice(i + 1, closeIdx);
    const bodyHolder = { type: 'root', children: inner };
    walk(bodyHolder);
    next.push(buildMemoCard(title, bodyHolder.children));
    i = closeIdx;
  }

  node.children = next;
}
