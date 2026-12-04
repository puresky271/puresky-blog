/**
 * remark-terminal.mjs — 正文终端块（:::terminal）。
 *
 * 语法（单层容器，内部原文保留，不被 Markdown 把 `#` / `>` / `*` / 空行 当作格式解析）：
 *
 *   :::terminal linux ~/project
 *   $ git status
 *   On branch main
 *   nothing to commit, working tree clean
 *   :::
 *
 *   :::terminal bash
 *   # 创建本地仓库
 *   git init
 *   git add .
 *   :::
 *
 * 首行参数：`:::terminal [preset] [title...]`
 *   - 识别的 preset：linux / bash / sh / shell / zsh / powershell / pwsh / ps1。
 *   - 不写参数时显示 terminal；首个词不是 preset 时整体当作路径或标题。
 *
 * 行分类自动判别两种模式：
 *   1. 会话模式（块内出现显式提示符，如 `$ `、`user@host:~$ `、`root@host:~# `、`PS> `）：
 *      提示符行及其续行/heredoc 为命令，其余非注释非空行为输出日志；复制时自动跳过提示符和输出。
 *   2. 命令清单模式（块内没有显式提示符，兼容直接写命令 + `# 注释` 的用法）：
 *      每条命令首行自动渲染不可选中的视觉提示符，续行与 heredoc 对齐不加提示符；复制时剥离提示符。
 *
 * 样式在 prose.css 的「终端块」一段，复制按钮和超长折叠由 lib/terminal.ts 渐进增强。
 */

const COLON = 58; // ':'
const SPACE = 32; // ' '
const TAB = 9; // '\t'
const KEYWORD = 'terminal';

const PRESETS = {
  linux: { shell: 'linux', label: 'linux', prompt: '$' },
  bash: { shell: 'bash', label: 'bash', prompt: '$' },
  sh: { shell: 'sh', label: 'sh', prompt: '$' },
  shell: { shell: 'shell', label: 'shell', prompt: '$' },
  zsh: { shell: 'zsh', label: 'zsh', prompt: '%' },
  powershell: { shell: 'powershell', label: 'powershell', prompt: 'PS>' },
  pwsh: { shell: 'powershell', label: 'powershell', prompt: 'PS>' },
  ps1: { shell: 'powershell', label: 'powershell', prompt: 'PS>' },
};

/** 显式提示符：`$ `、`% `、`PS> `、`PS C:\...> `、`user@host:path$ `、`root@host:path# `。 */
const PROMPT_RE = /^((?:[\w.-]+@[\w.-]+(?::[^\s$#]+)?\s*[$#]|PS(?:\s+[^\s>]+)?>|[$%]))(?:\s+(.*)|\s*)$/;

/** heredoc 起始：`<<'EOF'`、`<<"EOF"`、`<<EOF`、`<<-EOF`。 */
const HEREDOC_RE = /<<-?\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_][\w-]*))/;

function isEolOrEof(code) {
  return code === null || code < 0;
}

function isSpace(code) {
  return code === SPACE || code === TAB;
}

/**
 * micromark 块级词法扩展：识别 `:::terminal ...` 到同级闭合 `:::`，
 * 中间内容按原文逐行读取，避免 Markdown 解析器误把 `#`、`>`、`*`、空行当作富文本。
 */
function terminalSyntax() {
  return {
    flow: {
      [COLON]: {
        name: 'terminalBlock',
        concrete: true,
        tokenize: tokenizeTerminal,
      },
    },
  };

  function tokenizeTerminal(effects, ok, nok) {
    let fenceSize = 0;
    let kwIndex = 0;

    return start;

    function start(code) {
      effects.enter('terminalBlock');
      effects.enter('terminalFence');
      effects.enter('terminalFenceSequence');
      return openSequence(code);
    }

    function openSequence(code) {
      if (code === COLON) {
        fenceSize += 1;
        effects.consume(code);
        return openSequence;
      }
      if (fenceSize < 3) return nok(code);
      effects.exit('terminalFenceSequence');
      return afterOpenSequence(code);
    }

    function afterOpenSequence(code) {
      if (isSpace(code)) {
        effects.consume(code);
        return afterOpenSequence;
      }
      return matchKeyword(code);
    }

    function matchKeyword(code) {
      if (kwIndex < KEYWORD.length) {
        if (code !== null && code >= 0 && String.fromCharCode(code).toLowerCase() === KEYWORD[kwIndex]) {
          kwIndex += 1;
          effects.consume(code);
          return matchKeyword;
        }
        return nok(code);
      }
      // `terminal` 后面必须是行尾或空白，避免匹配 `:::terminal-foo`。
      if (!isEolOrEof(code) && !isSpace(code)) return nok(code);
      return afterKeyword(code);
    }

    function afterKeyword(code) {
      if (isSpace(code)) {
        effects.consume(code);
        return afterKeyword;
      }
      if (isEolOrEof(code)) {
        effects.exit('terminalFence');
        return afterOpenLine(code);
      }
      effects.enter('terminalMeta');
      return consumeMeta(code);
    }

    function consumeMeta(code) {
      if (isEolOrEof(code)) {
        effects.exit('terminalMeta');
        effects.exit('terminalFence');
        return afterOpenLine(code);
      }
      effects.consume(code);
      return consumeMeta;
    }

    function afterOpenLine(code) {
      if (code === null) {
        effects.exit('terminalBlock');
        return ok(code);
      }
      effects.enter('lineEnding');
      effects.consume(code);
      effects.exit('lineEnding');
      return beforeBodyLine;
    }

    function beforeBodyLine(code) {
      if (code === null) {
        effects.exit('terminalBlock');
        return ok(code);
      }
      return effects.attempt(
        { tokenize: tokenizeClose, partial: true },
        afterClose,
        bodyLineStart
      )(code);
    }

    function tokenizeClose(closeEffects, closeOk, closeNok) {
      let indent = 0;
      let count = 0;

      return closeIndent;

      function closeIndent(code) {
        if (code === SPACE && indent < 3) {
          indent += 1;
          closeEffects.consume(code);
          return closeIndent;
        }
        if (code === COLON) {
          closeEffects.enter('terminalCloseFence');
          return closeSequence(code);
        }
        return closeNok(code);
      }

      function closeSequence(code) {
        if (code === COLON) {
          count += 1;
          closeEffects.consume(code);
          return closeSequence;
        }
        if (count < fenceSize) return closeNok(code);
        return closeTrailing(code);
      }

      function closeTrailing(code) {
        if (isSpace(code)) {
          closeEffects.consume(code);
          return closeTrailing;
        }
        if (isEolOrEof(code)) {
          closeEffects.exit('terminalCloseFence');
          return closeOk(code);
        }
        return closeNok(code);
      }
    }

    function afterClose(code) {
      effects.exit('terminalBlock');
      return ok(code);
    }

    function bodyLineStart(code) {
      if (code === null) {
        effects.exit('terminalBlock');
        return ok(code);
      }
      if (code < 0) {
        effects.enter('terminalBlankLine');
        effects.consume(code);
        effects.exit('terminalBlankLine');
        return beforeBodyLine;
      }
      effects.enter('terminalLine');
      return bodyLineBody(code);
    }

    function bodyLineBody(code) {
      if (code === null) {
        effects.exit('terminalLine');
        effects.exit('terminalBlock');
        return ok(code);
      }
      if (code < 0) {
        effects.exit('terminalLine');
        effects.enter('lineEnding');
        effects.consume(code);
        effects.exit('lineEnding');
        return beforeBodyLine;
      }
      effects.consume(code);
      return bodyLineBody;
    }
  }
}

/** mdast-util-from-markdown 扩展：把 token 组装成 mdast 的 `terminal` 节点。 */
function terminalFromMarkdown() {
  return {
    enter: {
      terminalBlock(token) {
        this.enter({ type: 'terminal', meta: '', value: '' }, token);
        this.data.terminalLines = [];
      },
    },
    exit: {
      terminalMeta(token) {
        const node = this.stack[this.stack.length - 1];
        if (node) node.meta = this.sliceSerialize(token).trim();
      },
      terminalLine(token) {
        this.data.terminalLines?.push(this.sliceSerialize(token));
      },
      terminalBlankLine() {
        this.data.terminalLines?.push('');
      },
      terminalBlock(token) {
        const node = this.stack[this.stack.length - 1];
        const lines = this.data.terminalLines ?? [];
        delete this.data.terminalLines;
        // 去掉末尾多余空行，保留段内空行。
        while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
        if (node) node.value = lines.join('\n');
        this.exit(token);
      },
    },
  };
}

/** 解析首行参数：`linux ~/project` → { shell: 'linux', label: 'linux', prompt: '$', title: '~/project' }。 */
function parseMeta(raw) {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { shell: 'terminal', label: 'terminal', prompt: '$', title: '' };
  const match = /^(\S+)(?:\s+([\s\S]+))?$/.exec(trimmed);
  const first = match[1].toLowerCase();
  const preset = PRESETS[first];
  if (preset) {
    return { ...preset, title: (match[2] ?? '').trim() };
  }
  return { shell: 'terminal', label: 'terminal', prompt: '$', title: trimmed };
}

function span(className, children) {
  return {
    type: 'terminalSpan',
    data: { hName: 'span', hProperties: { className: Array.isArray(className) ? className : [className] } },
    children,
  };
}

function text(value) {
  return { type: 'text', value };
}

/** 判断一行命令是否以未转义的反斜杠续行。 */
function endsWithContinuation(line) {
  let count = 0;
  for (let i = line.length - 1; i >= 0 && line[i] === '\\'; i -= 1) count += 1;
  return count % 2 === 1;
}

/** 提取一行命令中启动的 heredoc 结束标记（没有返回 null）。 */
function detectHeredoc(line) {
  const m = HEREDOC_RE.exec(line);
  return m ? (m[1] ?? m[2] ?? m[3] ?? null) : null;
}

/**
 * 轻量的命令行语法着色：区分命令主词、环境变量、选项标志、引号字符串、变量、操作符与行尾注释。
 * 保持克制，不引入重型解析器，构建期毫秒级完成。
 */
function highlightCommand(raw, expectCommand = true) {
  const nodes = [];
  let i = 0;
  let needCmd = expectCommand;
  let plain = '';

  const flush = () => {
    if (plain) {
      nodes.push(text(plain));
      plain = '';
    }
  };

  while (i < raw.length) {
    const ch = raw[i];

    // 空白原样保留。
    if (ch === ' ' || ch === '\t') {
      plain += ch;
      i += 1;
      continue;
    }

    // 行尾注释：前面是空白（或行首）时的 `#`。
    if (ch === '#' && (i === 0 || raw[i - 1] === ' ' || raw[i - 1] === '\t')) {
      flush();
      nodes.push(span('term-comment', [text(raw.slice(i))]));
      return nodes;
    }

    // 字符串：单引号或双引号。
    if (ch === "'" || ch === '"') {
      flush();
      const quote = ch;
      let j = i + 1;
      while (j < raw.length) {
        if (quote === '"' && raw[j] === '\\' && j + 1 < raw.length) {
          j += 2;
          continue;
        }
        if (raw[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      nodes.push(span('term-str', [text(raw.slice(i, j))]));
      needCmd = false;
      i = j;
      continue;
    }

    // 管道、逻辑、重定向、分号、续行反斜杠。
    const opMatch = /^(?:&&|\|\||>>|<<-?|\d*>&\d|\||;|>|\\$)/.exec(raw.slice(i));
    if (opMatch) {
      flush();
      const op = opMatch[0];
      nodes.push(span('term-op', [text(op)]));
      if (op === '|' || op === '&&' || op === '||' || op === ';') needCmd = true;
      i += op.length;
      continue;
    }

    // 变量引用 `$VAR` / `${VAR}`。
    const varMatch = /^\$(?:\{[^}\s]+\}|[A-Za-z_]\w*|\d|[?@$#!*])/.exec(raw.slice(i));
    if (varMatch) {
      flush();
      nodes.push(span('term-var', [text(varMatch[0])]));
      needCmd = false;
      i += varMatch[0].length;
      continue;
    }

    // 读取一个普通词（遇到空白、引号、管道、分号、重定向停止）。
    let j = i;
    while (j < raw.length && !/[\s'"|;&><]/.test(raw[j])) j += 1;
    const word = raw.slice(i, j);
    if (!word) {
      plain += ch;
      i += 1;
      continue;
    }

    if (needCmd) {
      // 环境变量赋值前缀，例如 `NODE_ENV=production npm run build`。
      if (/^[A-Za-z_]\w*=/.test(word)) {
        flush();
        const eq = word.indexOf('=');
        nodes.push(span('term-env', [text(word.slice(0, eq + 1))]));
        if (eq + 1 < word.length) nodes.push(text(word.slice(eq + 1)));
      } else {
        flush();
        nodes.push(span('term-bin', [text(word)]));
        // `sudo` / `env` / `time` / `nohup` 后面的第一个词仍是命令主词。
        needCmd = /^(?:sudo|env|time|nohup|doas|exec)$/.test(word);
      }
    } else if (/^--?[A-Za-z0-9][\w.-]*(?:=.*)?$/.test(word)) {
      flush();
      const eq = word.indexOf('=');
      if (eq > 0) {
        nodes.push(span('term-flag', [text(word.slice(0, eq))]));
        nodes.push(text(word.slice(eq)));
      } else {
        nodes.push(span('term-flag', [text(word)]));
      }
    } else {
      plain += word;
    }

    i = j;
  }

  flush();
  return nodes;
}

/**
 * 把终端原文按行分类为 cmd / cont / comment / out / blank。
 * 返回 `{ mode: 'session' | 'script', entries }`。
 */
function classifyLines(rawValue, defaultPrompt) {
  const rawLines = rawValue ? rawValue.split('\n') : [];

  // 第一遍扫描：判断块内是否存在显式提示符（排除 heredoc 内容行）。
  let hasPrompt = false;
  {
    let heredocEnd = null;
    for (const line of rawLines) {
      if (heredocEnd !== null) {
        if (line.trim() === heredocEnd) heredocEnd = null;
        continue;
      }
      const pm = PROMPT_RE.exec(line);
      if (pm) {
        hasPrompt = true;
        heredocEnd = detectHeredoc(pm[2] ?? '');
      } else {
        heredocEnd = detectHeredoc(line);
      }
    }
  }

  const mode = hasPrompt ? 'session' : 'script';
  const entries = [];
  let inContinuation = false;
  let heredocEnd = null;

  for (const line of rawLines) {
    // 1. 正在 heredoc 内：原文算命令续行，直到遇到结束标记。
    if (heredocEnd !== null) {
      const isEnd = line.trim() === heredocEnd;
      entries.push({ kind: 'cont', text: line, heredoc: true, heredocEnd: isEnd });
      if (isEnd) heredocEnd = null;
      continue;
    }

    // 2. 上一行以 `\` 续行：本行算命令续行。
    if (inContinuation) {
      entries.push({ kind: 'cont', text: line, heredoc: false });
      inContinuation = endsWithContinuation(line);
      if (!inContinuation) heredocEnd = detectHeredoc(line);
      else heredocEnd = detectHeredoc(line) ?? heredocEnd;
      continue;
    }

    // 3. 空行。
    if (line.trim() === '') {
      entries.push({ kind: 'blank', text: '' });
      continue;
    }

    // 4. 注释行（以 `#` 开头）。
    if (/^\s*#/.test(line)) {
      entries.push({ kind: 'comment', text: line });
      continue;
    }

    // 5. 会话模式：带提示符的是命令，其余是输出日志。
    if (mode === 'session') {
      const pm = PROMPT_RE.exec(line);
      if (pm) {
        const prompt = pm[1];
        const cmd = pm[2] ?? '';
        entries.push({ kind: 'cmd', prompt, text: cmd });
        inContinuation = endsWithContinuation(cmd);
        heredocEnd = detectHeredoc(cmd);
      } else {
        entries.push({ kind: 'out', text: line });
      }
      continue;
    }

    // 6. 命令清单模式：非空非注释的行都按命令行处理，自动补视觉提示符。
    entries.push({ kind: 'cmd', prompt: defaultPrompt, text: line });
    inContinuation = endsWithContinuation(line);
    heredocEnd = detectHeredoc(line);
  }

  return { mode, entries };
}

function buildTerminalNode(node) {
  const meta = parseMeta(node.meta);
  const { mode, entries } = classifyLines(node.value, meta.prompt);

  const headChildren = [
    {
      type: 'terminalIcon',
      data: { hName: 'span', hProperties: { className: ['terminal-icon'], 'aria-hidden': 'true' } },
      children: [text('>_')],
    },
    {
      type: 'terminalShell',
      data: { hName: 'span', hProperties: { className: ['terminal-shell'] } },
      children: [text(meta.label)],
    },
  ];
  if (meta.title) {
    headChildren.push({
      type: 'terminalTitle',
      data: { hName: 'span', hProperties: { className: ['terminal-title'] } },
      children: [text(meta.title)],
    });
  }

  const codeChildren = [];
  entries.forEach((entry, index) => {
    const lineChildren = [];
    if (entry.kind === 'cmd') {
      lineChildren.push({
        type: 'terminalPrompt',
        data: { hName: 'span', hProperties: { className: ['term-prompt'], 'aria-hidden': 'true' } },
        children: [text(entry.prompt)],
      });
      lineChildren.push(span('term-text', highlightCommand(entry.text, true)));
    } else if (entry.kind === 'cont') {
      if (entry.heredoc) {
        lineChildren.push(
          span('term-text', entry.heredocEnd ? [span('term-op', [text(entry.text)])] : [text(entry.text)])
        );
      } else {
        lineChildren.push(span('term-text', highlightCommand(entry.text, false)));
      }
    } else if (entry.kind === 'comment') {
      lineChildren.push(span('term-comment', [text(entry.text)]));
    } else if (entry.kind === 'out') {
      lineChildren.push(span('term-out', [text(entry.text)]));
    }

    codeChildren.push({
      type: 'terminalLineNode',
      data: {
        hName: 'span',
        hProperties: {
          className: ['term-line', `term-line-${entry.kind}`],
          'data-kind': entry.kind,
        },
      },
      children: lineChildren,
    });
    if (index < entries.length - 1) codeChildren.push(text('\n'));
  });

  const result = {
    type: 'terminalBlock',
    data: {
      hName: 'div',
      hProperties: {
        className: ['terminal-block'],
        'data-terminal': '',
        'data-shell': meta.shell,
        'data-mode': mode,
      },
    },
    children: [
      {
        type: 'terminalHead',
        data: { hName: 'div', hProperties: { className: ['terminal-head'] } },
        children: headChildren,
      },
      {
        type: 'terminalBody',
        // 直接把行节点放进 <pre>（不包 <code>），避免 Astro 内置的 Shiki 插件把终端行重写成 astro-code。
        data: { hName: 'pre', hProperties: { className: ['terminal-body'] } },
        children: codeChildren,
      },
    ],
  };

  if (node.position) result.position = node.position;
  return result;
}

function transform(node) {
  if (!node || !Array.isArray(node.children)) return;
  for (let i = 0; i < node.children.length; i += 1) {
    const child = node.children[i];
    if (child.type === 'terminal') {
      node.children[i] = buildTerminalNode(child);
    } else {
      transform(child);
    }
  }
}

export function remarkTerminal() {
  const data = this.data();
  const micromarkExtensions = data.micromarkExtensions ?? (data.micromarkExtensions = []);
  const fromMarkdownExtensions = data.fromMarkdownExtensions ?? (data.fromMarkdownExtensions = []);
  micromarkExtensions.push(terminalSyntax());
  fromMarkdownExtensions.push(terminalFromMarkdown());

  return (tree) => {
    transform(tree);
  };
}
