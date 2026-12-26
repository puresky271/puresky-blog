/**
 * 文章、编辑器状态栏和本地文章列表共用。只扫正文，不在每次按键时重跑 Markdown 渲染。
 * 站点把代码和终端输出算进阅读量，编辑器只统计撰写的文字。
 */
function visibleText(markdown, editing) {
  if (!/:::|`{3}|~{3}/.test(markdown)) return markdown;
  const bilingual = /^ {0,3}:{3,}[ \t]*(?:bi|figure)\b/im.test(markdown);
  const lines = [];
  const stack = [];
  let fence = '';

  for (const line of markdown.split(/\r?\n/)) {
    // 列表和引用块里的代码也要排除。只在识别围栏时去掉缩进与引用前缀。
    const block = line.replace(/^[ \t>]+/, '');
    // 围栏内的 :::zh 和 ::: 是示例内容，不能用来切换正文的中英文。
    if (fence) {
      const end = fence.startsWith(':')
        ? /^ {0,3}(:{3,})[ \t]*$/.exec(line)
        : /^(`{3,}|~{3,})[ \t]*$/.exec(block);
      if (end?.[1].startsWith(fence)) fence = '';
      if (!editing) lines.push(line);
      continue;
    }
    const code = /^(`{3,}|~{3,})/.exec(block);
    if (code) {
      fence = code[1];
      if (!editing) lines.push(line);
      continue;
    }
    const terminal = /^ {0,3}(:{3,})[ \t]*terminal(?:[ \t]|$)/i.exec(line);
    if (terminal) {
      fence = terminal[1];
      continue;
    }

    if (bilingual) {
      const marker = /^ {0,3}:{3,}[ \t]*([a-z][a-z0-9-]*)?(?:[ \t]+(\S.*))?[ \t]*$/i.exec(line);
      if (marker) {
        const name = marker[1]?.toLowerCase();
        // 只在同一层遇到译文时撤掉原文。尚未写完 :::zh 时保留已有文字。
        if (!name) stack.pop();
        else if (name === 'zh') {
          const start = stack.at(-1);
          if (start != null) {
            lines.length = start;
            stack[stack.length - 1] = null;
          }
        } else {
          stack.push(name === 'bi' || name === 'figure' ? lines.length : null);
        }
        // 带参数的容器（如 :::animation kmp）参与层级匹配，保留原有的参数计数。
        if (!marker[2]) continue;
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}

/**
 * @param {string} markdown
 * @param {'article' | 'editor'} [mode]
 */
export function countText(markdown, mode = 'article') {
  let text = visibleText(markdown, mode === 'editor')
    // 振假名和行内旁注只计基文，保留带空白的集合表达式。
    .replace(/\{([^}\r\n{|]+)\|[^}\r\n{]+\}/g, (match, base) => (/^\s|\s$/.test(base) ? match : base));
  if (mode === 'article') {
    text = text.replace(/^---[\s\S]*?---/, '').replace(/<![^<>]*>|<\/?[a-zA-Z][^<>]*>/g, ' ');
  }
  const cjk = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0;
  const latin = text.match(/[A-Za-z0-9]+/g)?.length ?? 0;
  return { cjk, latin, words: cjk + latin };
}
