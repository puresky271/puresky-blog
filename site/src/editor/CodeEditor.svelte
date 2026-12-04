<script lang="ts">
  /**
   * CodeEditor.svelte — 基于 CodeMirror 6 的 Markdown 编辑区。
   *
   * 正文用无衬线（写中文更舒服），行内代码和代码块用等宽；代码块按语言高亮（language-data 按需加载）。
   * 列表回车自动续写、Tab 缩进、Ctrl+F 搜索替换；粘贴或拖进图片会调用 onimage 上传并插入 Markdown；
   * 选中文字后粘贴一个网址，会直接变成链接。
   * 颜色全部走站点的 CSS 变量，亮暗主题切换时编辑器跟着变，不需要重建。
   *
   * 对外的方法（bind:this 后调用）：load 换文档（清空撤销历史）；wrap / prefix / insert / heading / codeBlock /
   * formatCode / callout / annotation / photo / photoWidth / footnote 给工具栏用；jumpTo 给大纲用；undo / redo / focus。
   */
  import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
  import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, redo as redoCommand, undo as undoCommand } from '@codemirror/commands';
  import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
  import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
  import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
  import { EditorSelection, EditorState, Prec, type Extension } from '@codemirror/state';
  import {
    drawSelection,
    dropCursor,
    EditorView,
    highlightActiveLine,
    highlightSpecialChars,
    keymap,
    placeholder,
  } from '@codemirror/view';
  import { tags as t } from '@lezer/highlight';
  import { onMount } from 'svelte';

  import { api } from './client';
  import { codeBodyAt, fencedCodeAt, fencedCodeCompletion } from './code-completion';
  import { codeLanguage, normalizeCodeLanguage } from './code-languages';
  import {
    clampWidth,
    countImages,
    findPhotoContainer,
    NO_PHOTO,
    photoMarker,
    PHOTO_LABELS,
    PHOTO_SKELETON_WIDTH,
    PHOTO_WIDTH_DEFAULT,
    type PhotoContainer,
    type PhotoContext,
    type PhotoLayout,
  } from './photo';

  let {
    initial = '',
    onchange,
    oncursor,
    onimage,
    onphoto,
    onnotice,
  }: {
    /** 挂载时的初始内容；之后换文章用 load()。 */
    initial?: string;
    onchange: (value: string) => void;
    oncursor?: (pos: { line: number; col: number; lines: number; selected: number }) => void;
    onimage?: (file: File) => Promise<string>;
    /** 光标位置的 :::photo 容器现状，工具栏的图片容器面板据此回填。 */
    onphoto?: (context: PhotoContext) => void;
    /** 编辑操作的提示（比如多张图自动改成横排），接到编辑器的轻提示上。 */
    onnotice?: (kind: 'info' | 'error', text: string) => void;
  } = $props();

  let host = $state<HTMLDivElement>();
  let view: EditorView | null = null;
  let formatting = false;

  const highlight = HighlightStyle.define([
    { tag: t.heading1, fontSize: '1.42em', fontWeight: '700', color: 'var(--fg)' },
    { tag: t.heading2, fontSize: '1.24em', fontWeight: '700', color: 'var(--fg)' },
    { tag: t.heading3, fontSize: '1.1em', fontWeight: '650', color: 'var(--fg)' },
    { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '650', color: 'var(--fg)' },
    { tag: t.strong, fontWeight: '700', color: 'var(--fg)' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.strikethrough, textDecoration: 'line-through' },
    { tag: t.link, color: 'var(--accent)' },
    { tag: t.url, color: 'var(--fg-subtle)' },
    { tag: t.monospace, fontFamily: 'var(--font-mono)', fontSize: '0.9em', color: 'var(--accent-strong)' },
    { tag: t.quote, color: 'var(--fg-muted)' },
    { tag: [t.processingInstruction, t.contentSeparator], color: 'var(--cm-mark)' },
    { tag: t.list, color: 'var(--fg)' },
    { tag: t.meta, color: 'var(--cm-mark)' },
    // 代码块里的语言
    { tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword], color: 'var(--cm-keyword)' },
    { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--cm-string)' },
    { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--cm-comment)', fontStyle: 'italic' },
    { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--cm-number)' },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--cm-function)' },
    { tag: [t.typeName, t.className, t.namespace], color: 'var(--cm-type)' },
    { tag: [t.propertyName, t.attributeName], color: 'var(--cm-property)' },
    { tag: [t.tagName], color: 'var(--cm-keyword)' },
    { tag: [t.operator, t.punctuation], color: 'var(--fg-muted)' },
    { tag: [t.character, t.attributeValue, t.escape], color: 'var(--cm-string)' },
    { tag: [t.macroName, t.annotation, t.standard(t.variableName)], color: 'var(--cm-function)' },
    { tag: t.inserted, color: 'var(--success)' },
    { tag: t.deleted, color: 'var(--danger)' },
  ]);

  const theme = EditorView.theme({
    '&': { height: '100%', color: 'var(--fg)', backgroundColor: 'transparent', fontSize: '15.5px' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-sans)', lineHeight: '1.85', overflow: 'auto' },
    '.cm-content': { padding: '8px 0 40vh', caretColor: 'var(--accent)', maxWidth: '46rem', margin: '0 auto' },
    '.cm-line': { padding: '0 4px' },
    '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--accent)' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'color-mix(in oklab, var(--accent) 22%, transparent) !important',
    },
    '.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--accent) 4%, transparent)' },
    '.cm-selectionMatch': { backgroundColor: 'color-mix(in oklab, var(--accent) 12%, transparent)' },
    '.cm-placeholder': { color: 'var(--fg-subtle)' },
    '.cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--fg)', borderColor: 'var(--line)' },
    '.cm-panels-top': { borderBottom: '1px solid var(--line)' },
    '.cm-search': { fontFamily: 'var(--font-sans)', fontSize: '13px', padding: '8px 10px', display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' },
    '.cm-search input, .cm-search button': { fontFamily: 'inherit', fontSize: '13px' },
    '.cm-textfield': { border: '1px solid var(--line-strong)', borderRadius: '8px', padding: '3px 8px', background: 'var(--bg)', color: 'var(--fg)' },
    '.cm-button': { backgroundImage: 'none', background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: '8px', color: 'var(--fg)', padding: '3px 10px' },
    '.cm-searchMatch': { backgroundColor: 'color-mix(in oklab, var(--warning) 30%, transparent)' },
    '.cm-searchMatch-selected': { backgroundColor: 'color-mix(in oklab, var(--warning) 55%, transparent)' },
    '.cm-tooltip-autocomplete': { backgroundColor: 'var(--surface)', color: 'var(--fg)', borderColor: 'var(--line-strong)', borderRadius: '8px' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent-soft)', color: 'var(--fg)' },
  });

  async function insertImages(files: File[], at?: number) {
    if (!view || !onimage) return;
    for (const file of files) {
      // 选中了东西时用图片替换它（图片容器骨架里的占位行就是这样被粘贴的图片换掉的），否则插在光标处。
      const range = view.state.selection.main;
      const pos = at ?? range.from;
      const to = at === undefined ? range.to : pos;
      const token = `![上传中：${file.name || '图片'}…]()`;
      view.dispatch({ changes: { from: pos, to, insert: token }, selection: { anchor: pos + token.length } });
      try {
        const path = await onimage(file);
        const alt = (file.name || '图片').replace(/\.[a-z0-9]+$/i, '');
        replaceToken(token, `![${alt}](${path})`);
      } catch (error) {
        replaceToken(token, '');
        throw error;
      }
    }
  }

  function replaceToken(token: string, text: string) {
    if (!view) return;
    const index = view.state.doc.toString().indexOf(token);
    if (index >= 0) view.dispatch({ changes: { from: index, to: index + token.length, insert: text } });
  }

  function extensions(): Extension[] {
    return [
      history(),
      drawSelection(),
      dropCursor(),
      highlightSpecialChars(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      indentOnInput(),
      bracketMatching(),
      EditorState.allowMultipleSelections.of(true),
      EditorView.lineWrapping,
      markdown({ base: markdownLanguage, codeLanguages: codeLanguage, addKeymap: true, completeHTMLTags: false }),
      syntaxHighlighting(highlight),
      autocompletion({ override: [fencedCodeCompletion], defaultKeymap: false, interactionDelay: 0 }),
      closeBrackets(),
      Prec.high(EditorState.languageData.of((state, pos) => [
        { closeBrackets: { brackets: codeBodyAt(state, pos) ? ['{'] : [] } },
      ])),
      search({ top: true }),
      placeholder('从这里开始写。支持 Markdown，粘贴或拖进图片会自动上传。'),
      keymap.of([
        { key: 'Mod-b', run: () => (wrap('**', '**', '加粗'), true) },
        { key: 'Mod-i', run: () => (wrap('*', '*', '斜体'), true) },
        { key: 'Mod-k', run: () => (wrap('[', '](https://)', '链接文字'), true) },
        { key: 'Mod-e', run: () => (wrap('`', '`', 'code'), true) },
        { key: 'Mod-Alt-0', run: () => (heading(0), true) },
        { key: 'Mod-Alt-2', run: () => (heading(2), true) },
        { key: 'Mod-Alt-3', run: () => (heading(3), true) },
        { key: 'Mod-Alt-4', run: () => (heading(4), true) },
        ...completionKeymap,
        ...closeBracketsKeymap,
        { key: 'Tab', run: acceptCompletion },
        indentWithTab,
        ...searchKeymap,
        ...historyKeymap,
        ...defaultKeymap,
      ]),
      theme,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onchange(update.state.doc.toString());
        if (update.selectionSet || update.docChanged) report(update.state);
      }),
      EditorView.domEventHandlers({
        paste(event, v) {
          const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
          if (files.length) {
            event.preventDefault();
            void insertImages(files);
            return true;
          }
          // 选中文字后粘贴网址：变成 [文字](网址)，不用先按 Ctrl+K 再把网址填进去。
          const text = event.clipboardData?.getData('text/plain').trim() ?? '';
          const range = v.state.selection.main;
          if (range.empty || !/^https?:\/\/\S+$/.test(text)) return false;
          event.preventDefault();
          const label = v.state.sliceDoc(range.from, range.to);
          v.dispatch({ changes: { from: range.from, to: range.to, insert: `[${label}](${text})` }, selection: { anchor: range.from + label.length + text.length + 4 } });
          return true;
        },
        drop(event, v) {
          const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith('image/'));
          if (!files.length) return false;
          event.preventDefault();
          const pos = v.posAtCoords({ x: event.clientX, y: event.clientY }) ?? undefined;
          void insertImages(files, pos);
          return true;
        },
      }),
    ];
  }

  function report(state: EditorState) {
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    const selected = state.selection.ranges.reduce((n, r) => n + (r.to - r.from), 0);
    oncursor?.({ line: line.number, col: head - line.from + 1, lines: state.doc.lines, selected });
    onphoto?.(photoContext(state));
  }

  /** 光标所在 :::photo 容器的现状；不在容器里就是一份空状态。 */
  function photoContext(state: EditorState): PhotoContext {
    const container = findPhotoContainer(state.doc.toString(), state.selection.main.head);
    if (!container) return NO_PHOTO;
    return {
      inside: true,
      layout: container.layout,
      width: container.width ?? PHOTO_WIDTH_DEFAULT,
      widthSet: container.width !== null,
      images: container.images,
      line: container.openLine + 1,
      marker: container.marker,
      issues: container.issues,
    };
  }

  onMount(() => {
    view = new EditorView({ parent: host!, state: EditorState.create({ doc: initial, extensions: extensions() }) });
    report(view.state);
    return () => {
      view?.destroy();
      view = null;
    };
  });

  /** 换一篇文章：整个状态重建，撤销历史不会跨文章。 */
  export function load(doc: string) {
    if (!view) return;
    view.setState(EditorState.create({ doc, extensions: extensions() }));
    view.scrollDOM.scrollTop = 0;
    report(view.state);
  }

  /** 用 before / after 包住选区；没有选区时插入占位文字并选中它。 */
  export function wrap(before: string, after: string, fallback = '') {
    if (!view) return;
    const state = view.state;
    view.dispatch(
      state.changeByRange((range) => {
        const text = state.sliceDoc(range.from, range.to) || fallback;
        // 已经被同样的符号包着时，再按一次就是取消。
        if (
          range.from >= before.length &&
          state.sliceDoc(range.from - before.length, range.from) === before &&
          state.sliceDoc(range.to, range.to + after.length) === after
        ) {
          return {
            changes: [
              { from: range.from - before.length, to: range.from },
              { from: range.to, to: range.to + after.length },
            ],
            range: EditorSelection.range(range.from - before.length, range.to - before.length),
          };
        }
        return {
          changes: { from: range.from, to: range.to, insert: `${before}${text}${after}` },
          range: EditorSelection.range(range.from + before.length, range.from + before.length + text.length),
        };
      })
    );
    view.focus();
  }

  /** 插入振假名 / 行内旁注 `{基文|旁注}`：有选区时包住并选中旁注位，已是注音语法时再点一次还原基文。 */
  export function ruby() {
    if (!view) return;
    const state = view.state;
    view.dispatch(
      state.changeByRange((range) => {
        if (range.empty) {
          const base = '正文';
          const note = '旁注';
          return {
            changes: { from: range.from, to: range.to, insert: `{${base}|${note}}` },
            range: EditorSelection.range(range.from + 1, range.from + 1 + base.length),
          };
        }
        const selected = state.sliceDoc(range.from, range.to);
        const unwrapped = /^\{([^}\r\n{|]+)\|[^}\r\n{]+\}$/.exec(selected);
        if (unwrapped) {
          const base = unwrapped[1]!;
          return {
            changes: { from: range.from, to: range.to, insert: base },
            range: EditorSelection.range(range.from, range.from + base.length),
          };
        }
        const note = '旁注';
        const insert = `{${selected}|${note}}`;
        const noteStart = range.from + 1 + selected.length + 1;
        return {
          changes: { from: range.from, to: range.to, insert },
          range: EditorSelection.range(noteStart, noteStart + note.length),
        };
      })
    );
    view.focus();
  }

  /** 给选中的每一行加（或去掉）行首前缀，例如 "> "、"- "、"## "。 */
  export function prefix(mark: string) {
    if (!view) return;
    const state = view.state;
    const changes: { from: number; to?: number; insert?: string }[] = [];
    const seen = new Set<number>();
    for (const range of state.selection.ranges) {
      for (let pos = range.from; pos <= range.to; ) {
        const line = state.doc.lineAt(pos);
        if (!seen.has(line.number)) {
          seen.add(line.number);
          const heading = /^#{1,6}\s/.exec(line.text);
          if (line.text.startsWith(mark)) changes.push({ from: line.from, to: line.from + mark.length });
          else if (heading && mark.startsWith('#')) changes.push({ from: line.from, to: line.from + heading[0].length, insert: mark });
          else changes.push({ from: line.from, insert: mark });
        }
        pos = line.to + 1;
      }
    }
    view.dispatch({ changes });
    view.focus();
  }

  /** 在光标处插入一段文字（独占几行的块会自动补上前后空行）。 */
  export function insert(text: string, block = false) {
    if (!view) return;
    const state = view.state;
    const { from, to } = state.selection.main;
    let insertText = text;
    if (block) {
      const before = state.sliceDoc(Math.max(0, from - 2), from);
      const lead = from === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      insertText = `${lead}${text}\n`;
    }
    view.dispatch({ changes: { from, to, insert: insertText }, selection: { anchor: from + insertText.length } });
    view.focus();
  }

  /**
   * 在 from..to 处放一个独占几行的块（前后补空行），选中块里的 inner 部分，方便接着输入。
   * 默认位置是当前选区。
   */
  function insertBlock(head: string, tail: string, inner = '', from?: number, to?: number) {
    if (!view) return;
    const state = view.state;
    const start = from ?? state.selection.main.from;
    const end = to ?? state.selection.main.to;
    const before = state.sliceDoc(Math.max(0, start - 2), start);
    const lead = start === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const next = state.sliceDoc(end, end + 1);
    const trail = end === state.doc.length || next === '\n' ? '\n' : '\n\n';
    const anchor = start + lead.length + head.length;
    view.dispatch({
      changes: { from: start, to: end, insert: `${lead}${head}${inner}${tail}${trail}` },
      selection: { anchor, head: anchor + inner.length },
      scrollIntoView: true,
    });
    view.focus();
  }

  /** 选区覆盖的整行范围。 */
  function selectedLines() {
    const state = view!.state;
    const { from, to } = state.selection.main;
    return { from: state.doc.lineAt(from).from, to: state.doc.lineAt(to).to, empty: from === to };
  }

  /** 把选中的行设成 level 级标题；0 表示变回正文。 */
  export function heading(level: number) {
    if (!view) return;
    const state = view.state;
    const mark = level ? `${'#'.repeat(level)} ` : '';
    const changes: { from: number; to: number; insert: string }[] = [];
    const seen = new Set<number>();
    for (const range of state.selection.ranges) {
      for (let pos = range.from; pos <= range.to; ) {
        const line = state.doc.lineAt(pos);
        if (!seen.has(line.number)) {
          seen.add(line.number);
          const current = /^#{1,6}\s+/.exec(line.text);
          changes.push({ from: line.from, to: line.from + (current?.[0].length ?? 0), insert: mark });
        }
        pos = line.to + 1;
      }
    }
    view.dispatch({ changes });
    view.focus();
  }

  /** 插入代码块；有选区时把选中的行包进去。 */
  export function codeBlock(lang: string) {
    if (!view) return;
    const fence = '```';
    const lines = selectedLines();
    if (lines.empty) insertBlock(`${fence}${lang}\n`, `\n${fence}`);
    else insertBlock(`${fence}${lang}\n`, `\n${fence}`, view.state.sliceDoc(lines.from, lines.to), lines.from, lines.to);
  }

  /** 插入 :::terminal 终端块；有选区时把选中的行包进去。 */
  export function terminalBlock(preset = 'linux') {
    if (!view) return;
    const head = preset ? `:::terminal ${preset}\n` : ':::terminal\n';
    const lines = selectedLines();
    if (lines.empty) insertBlock(head, '\n:::');
    else insertBlock(head, '\n:::', view.state.sliceDoc(lines.from, lines.to), lines.from, lines.to);
  }

  /** 格式化一次事务只替换围栏之间的内容。 */
  export async function formatCode() {
    if (!view || formatting) return;
    const state = view.state;
    const { from: selectionStart, to: selectionEnd } = state.selection.main;
    const fence = fencedCodeAt(state, selectionStart);
    const opening = fence?.firstChild;
    const closing = fence?.lastChild;
    if (!fence || !opening || !closing || closing.name !== 'CodeMark' || closing.from === opening.from || selectionEnd > fence.to) {
      onnotice?.('info', '请把光标放在一个已闭合的代码块中');
      return;
    }
    const info = fence.getChild('CodeInfo');
    if (!info) {
      onnotice?.('info', '请先为代码块指定语言');
      return;
    }
    const openLine = state.doc.lineAt(opening.from);
    const closeLine = state.doc.lineAt(closing.from);
    const from = openLine.to + 1;
    const to = closeLine.from;
    const openingPrefix = state.sliceDoc(openLine.from, opening.from);
    const prefix = openingPrefix.replace(/(?:[-+*]|\d{1,9}[.)])(?=[ \t])/g, (mark) => ' '.repeat(mark.length));
    const source = state.sliceDoc(from, to);
    const language = normalizeCodeLanguage(state.sliceDoc(info.from, info.to));
    // 引用和列表的续行前缀由 Markdown 解析器区分。
    let code = fence.getChildren('CodeText').map((node) => state.sliceDoc(node.from, node.to)).join('');
    if (/^ +$/.test(openingPrefix)) {
      const indent = new RegExp('^ {1,' + openingPrefix.length + '}', 'gm');
      code = code.replace(indent, '');
    }
    view.focus();
    if (!code.trim()) return;

    formatting = true;
    try {
      const { source: formatted } = await api.formatCode(language, code);
      if (!view || view.state.doc !== state.doc) return;
      const body = formatted.replace(/\n$/, '');
      const marker = state.sliceDoc(opening.from, opening.to);
      if (body.split('\n').some((line) => {
        const trimmed = line.trim();
        return trimmed.startsWith(marker) && [...trimmed].every((ch) => ch === marker[0]);
      })) {
        onnotice?.('info', '格式化结果包含与外层冲突的围栏，请先加长外层围栏');
        return;
      }
      const insert = body ? body.split('\n').map((line) => prefix + line).join('\n') + '\n' : '';
      if (source === insert) return;
      const cursor = view.state.selection.main;
      const changes = view.state.changes({ from, to, insert });
      const selection = view.state.selection.map(changes);
      const nextSelection = cursor.empty && cursor.head >= from && cursor.head < to
        ? EditorSelection.cursor(from + Math.min(cursor.head - from, Math.max(0, insert.length - 1)))
        : selection;
      view.dispatch({ changes, selection: nextSelection, annotations: isolateHistory.of('full') });
    } catch (error) {
      if (view?.state.doc === state.doc) onnotice?.('error', '格式化失败：' + (error as Error).message.split('\n')[0]);
    } finally {
      formatting = false;
    }
  }

  /** 插入提示块（> [!NOTE] 之类）；有选区时把选中的行变成提示块的内容。 */
  export function callout(kind: string) {
    if (!view) return;
    const lines = selectedLines();
    if (lines.empty) insertBlock(`> [!${kind}]\n> `, '');
    else {
      const quoted = view.state
        .sliceDoc(lines.from, lines.to)
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
      insertBlock(`> [!${kind}]\n`, '', quoted, lines.from, lines.to);
    }
  }

  /** 插入注解块（:::annotation，论文对照文章里的批注卡）；有选区时把选中的行包进去。 */
  export function annotation() {
    if (!view) return;
    const lines = selectedLines();
    if (lines.empty) insertBlock(':::annotation\n', '\n:::');
    else insertBlock(':::annotation\n', '\n:::', view.state.sliceDoc(lines.from, lines.to), lines.from, lines.to);
  }

  /**
   * 图片容器预设（左浮 / 右浮 / 加宽 / 横排 / 普通）：
   * 光标已经在 :::photo 里时改这个容器的参数，有选区时把选中的行包进去，什么都没有就插入一个骨架。
   */
  export function photo(layout: PhotoLayout) {
    if (!view) return;
    const state = view.state;
    const container = findPhotoContainer(state.doc.toString(), state.selection.main.head);
    if (container) {
      retargetPhoto(container, layout);
      return;
    }
    const lines = selectedLines();
    if (lines.empty) insertPhotoSkeleton(layout);
    else wrapPhoto(layout, lines);
  }

  /** 改现有容器的位置，只替换开标记那一行。多张图塞 left / right 时自动改成横排并提示。 */
  function retargetPhoto(container: PhotoContainer, layout: PhotoLayout) {
    if (!view) return;
    const next = floatLayout(layout, container.images);
    const marker = photoMarker(next.layout, container.width);
    const line = view.state.doc.line(container.openLine + 1);
    if (line.text.trim() !== marker) view.dispatch({ changes: { from: line.from, to: line.to, insert: marker } });
    if (next.notice) onnotice?.('info', next.notice);
    view.focus();
  }

  /** 把选中的行包进 :::photo；选中的图多于一张时自动用横排。 */
  function wrapPhoto(layout: PhotoLayout, lines: { from: number; to: number }) {
    if (!view) return;
    const text = view.state.sliceDoc(lines.from, lines.to);
    const next = floatLayout(layout, countImages(text));
    insertBlock(`${photoMarker(next.layout)}\n`, '\n:::', text, lines.from, lines.to);
    if (next.notice) onnotice?.('info', next.notice);
  }

  /** 没有选区时插入的骨架：开标记、带占位图注的图片行、闭合标记。占位行会选中，粘贴图片直接替换。 */
  function insertPhotoSkeleton(layout: PhotoLayout) {
    const width = layout === 'left' || layout === 'right' ? PHOTO_SKELETON_WIDTH : null;
    insertBlock(`${photoMarker(layout, width)}\n`, '\n:::', '![图片说明](图片地址)');
    onnotice?.('info', '插入了图片容器骨架，占位的那一行已经选中，粘贴图片会直接替换它。');
  }

  /** 参数面板的宽度滑块，25% 到 60%，写回光标所在容器的开标记。 */
  export function photoWidth(width: number) {
    if (!view) return;
    const state = view.state;
    const container = findPhotoContainer(state.doc.toString(), state.selection.main.head);
    if (!container) return;
    if (container.layout !== 'left' && container.layout !== 'right') {
      onnotice?.('info', '宽度只对左浮和右浮生效。');
      return;
    }
    const marker = photoMarker(container.layout, clampWidth(width));
    const line = state.doc.line(container.openLine + 1);
    if (line.text.trim() === marker) return;
    view.dispatch({ changes: { from: line.from, to: line.to, insert: marker } });
  }

  /** left / right 只能放一张图，多了就和 remark-figure 一样改成 row，并给出提示。 */
  function floatLayout(layout: PhotoLayout, images: number): { layout: PhotoLayout; notice: string } {
    if ((layout === 'left' || layout === 'right') && images > 1) {
      return { layout: 'row', notice: `容器里有 ${images} 张图，${PHOTO_LABELS[layout]}只能放一张，已经改成横排。` };
    }
    return { layout, notice: '' };
  }

  /** 在光标处插入下一个编号的脚注引用，在文末补上定义，光标跳到定义处接着写。 */
  export function footnote() {
    if (!view) return;
    const state = view.state;
    const doc = state.doc.toString();
    const used = [...doc.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]));
    const ref = `[^${(used.length ? Math.max(...used) : 0) + 1}]`;
    const def = `${doc.endsWith('\n') ? '' : '\n'}\n${ref}: `;
    const { head } = state.selection.main;
    view.dispatch({
      changes: [
        { from: head, insert: ref },
        { from: doc.length, insert: def },
      ],
      selection: { anchor: doc.length + ref.length + def.length },
      scrollIntoView: true,
    });
    view.focus();
  }

  /** 跳到第 line 行（大纲点击用），这一行滚到视口上方。 */
  export function jumpTo(line: number) {
    if (!view) return;
    const target = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
    view.dispatch({ selection: { anchor: target.from }, effects: EditorView.scrollIntoView(target.from, { y: 'start', yMargin: 24 }) });
    view.focus();
  }

  export function scrollToLine(line: number) {
    if (!view || !view.scrollDOM.clientHeight) return;
    const scroller = view.scrollDOM;
    if (line <= 0) {
      scroller.scrollTop = 0;
      return;
    }
    const number = Math.min(Math.max(1, Math.floor(line)), view.state.doc.lines);
    const position = view.state.doc.line(number).from;
    const block = view.lineBlockAt(position);
    const margin = 24 - (line % 1) * block.height;
    // 让 CodeMirror 先测量目标行的实际换行高度，再定位到文档位置。
    view.dispatch({ effects: EditorView.scrollIntoView(position, { y: 'start', yMargin: margin }) });
  }

  export function lineCount() {
    return view?.state.doc.lines ?? 0;
  }

  export function undo() {
    if (view) undoCommand(view);
    view?.focus();
  }

  export function redo() {
    if (view) redoCommand(view);
    view?.focus();
  }

  export function pickImages(files: File[]) {
    void insertImages(files);
  }

  export function focus() {
    view?.focus();
  }
</script>

<div class="code-editor" bind:this={host}></div>

<style>
  .code-editor {
    height: 100%;
    min-height: 0;
    /* 代码块里的语法色，亮暗各一套。 */
    --cm-mark: color-mix(in oklab, var(--accent) 45%, var(--fg-subtle));
    --cm-keyword: #cf222e;
    --cm-string: #0a3069;
    --cm-comment: #6e7781;
    --cm-number: #0550ae;
    --cm-function: #8250df;
    --cm-type: #953800;
    --cm-property: #0550ae;
  }
  :global([data-theme='dark']) .code-editor {
    --cm-keyword: #f47067;
    --cm-string: #96d0ff;
    --cm-comment: #768390;
    --cm-number: #6cb6ff;
    --cm-function: #dcbdfb;
    --cm-type: #f69d50;
    --cm-property: #6cb6ff;
  }
  .code-editor :global(.cm-editor) {
    height: 100%;
  }
</style>
