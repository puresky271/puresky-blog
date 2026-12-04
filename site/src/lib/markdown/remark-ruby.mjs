/**
 * remark-ruby.mjs — 振假名与行内旁注（HTML <ruby>）。
 *
 * 两种写法，共用同一对花括号和竖线：
 *
 *   1. 整体旁注 / 整词振假名：
 *      {端程山|はるかやま}        → <ruby>端程山<rp>(</rp><rt>はるかやま</rt><rp>)</rp></ruby>
 *      {理直气壮|其实心里很虚}    → <ruby>理直气壮<rp>(</rp><rt>其实心里很虚</rt><rp>)</rp></ruby>
 *
 *   2. 逐字振假名（注音段数等于基文的 Unicode 字符数，空段跳过该字）：
 *      {端程山|はる|か|やま}      → 端(はる) 程(か) 山(やま)
 *      {言い訳|い||わけ}          → 言(い) い 訳(わけ)
 *
 * 约定与防误伤：
 *   - 只处理普通正文文本，不碰代码块、行内代码、数学公式、原生 HTML 和容器配置。
 *   - 要求花括号紧贴内容（`{` 后和 `}` 前不能是空白），避开未加公式定界符的集合写法 `{ x | x > 0 }`。
 *   - 逐字写法的注音段数与基文字数对不上，或者基文/旁注全空时，按字面原样保留。
 *   - 表格单元格里写成 `{端程山\|はるかやま}`：GFM 先把 `\|` 还原成 `|`，本插件照常生效。
 *   - 排在 remark-math、remark-cjk-lines 和 remark-animation 之后，公式与动画 YAML 已拆出，中文折行已合并。
 */

const RUBY_RE = /\{([^}\r\n{|]+)\|([^}\r\n{]+)\}/g;

/** 不往里走的节点：代码、公式、原始 HTML、链接定义、动画挂载块等。 */
const SKIP_TYPES = new Set([
  'code',
  'inlineCode',
  'math',
  'inlineMath',
  'html',
  'definition',
  'yaml',
  'toml',
  'animationDemo',
  'terminal',
  'terminalBlock',
]);

function textNode(value) {
  return { type: 'text', value };
}

function rpNode(value) {
  return {
    type: 'rubyParenthesis',
    data: { hName: 'rp' },
    children: [textNode(value)],
  };
}

function rtNode(value) {
  return {
    type: 'rubyText',
    data: { hName: 'rt' },
    children: [textNode(value)],
  };
}

function rubyNode(children) {
  return {
    type: 'ruby',
    data: { hName: 'ruby' },
    children,
  };
}

/**
 * 尝试把一条 `{base|rawNote}` 解析成 <ruby> 节点；不合法返回 null（调用方原样保留）。
 */
function buildRuby(base, rawNote) {
  // 首尾不允许空白，避开 `{ x | x > 0 }` 之类的数学/集合写法。
  if (!base || /^\s|\s$/.test(base)) return null;
  if (!rawNote || /^\s|\s$/.test(rawNote)) return null;

  if (!rawNote.includes('|')) {
    return rubyNode([textNode(base), rpNode('('), rtNode(rawNote), rpNode(')')]);
  }

  // 逐字振假名：按 Unicode 码点切开基文，段数必须与字数一致，且至少有一段有内容。
  const chars = [...base];
  const readings = rawNote.split('|');
  if (readings.length !== chars.length) return null;
  if (readings.every((item) => item.trim() === '')) return null;
  if (readings.some((item) => item !== '' && /^\s|\s$/.test(item))) return null;

  const children = [];
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const rt = readings[i];
    children.push(textNode(ch));
    if (rt) {
      children.push(rpNode('('), rtNode(rt), rpNode(')'));
    } else {
      // 该字不标假名时放空 <rt>，防止前后注音跨字错位。
      children.push({ type: 'rubyText', data: { hName: 'rt' }, children: [] });
    }
  }
  return rubyNode(children);
}

/** 把单个文本节点里的 `{基文|旁注}` 拆成文本与 ruby 节点序列；没有命中时返回 null。 */
function splitText(value) {
  if (!value.includes('{') || !value.includes('|')) return null;

  RUBY_RE.lastIndex = 0;
  let lastIndex = 0;
  let out = null;
  let match;

  while ((match = RUBY_RE.exec(value)) !== null) {
    const node = buildRuby(match[1], match[2]);
    if (!node) continue;

    if (!out) out = [];
    if (match.index > lastIndex) {
      out.push(textNode(value.slice(lastIndex, match.index)));
    }
    out.push(node);
    lastIndex = match.index + match[0].length;
  }

  if (!out) return null;
  if (lastIndex < value.length) {
    out.push(textNode(value.slice(lastIndex)));
  }
  return out;
}

function visit(node) {
  if (!node || !Array.isArray(node.children) || SKIP_TYPES.has(node.type)) return;

  const children = node.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.type === 'text') {
      const replaced = splitText(child.value);
      if (replaced) {
        children.splice(i, 1, ...replaced);
        i += replaced.length - 1;
      }
    } else if (!SKIP_TYPES.has(child.type)) {
      visit(child);
    }
  }
}

export function remarkRuby() {
  return (tree) => {
    visit(tree);
  };
}
