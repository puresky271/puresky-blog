/**
 * terminal.ts — 正文终端块（:::terminal）的渐进增强：复制命令按钮与超长折叠。
 *
 * 文章页（PostEnhance.astro）和本地编辑器预览（Writer.svelte）共用这一份：
 *   - 会话模式（data-mode="session"，含显式提示符与输出日志）：只复制命令和续行，自动跳过提示符和输出。
 *   - 命令清单模式（data-mode="script"，无输出日志）：复制干净的命令与注释，剥离装饰性的视觉提示符。
 *   - 超过 24 行的长终端块复用 setupCodeCollapse 收起。
 */
import { setupCodeCollapse } from '@/lib/code-collapse';
import { iCheck, iCopy } from '@/lib/icons.generated';

const svg = (icon: { size: number; body: string }) =>
  `<svg width="15" height="15" viewBox="0 0 ${icon.size} ${icon.size}" aria-hidden="true">${icon.body}</svg>`;

/** 从终端块 DOM 提取干净可粘贴的命令文本，跳过提示符与输出行。 */
function extractCommands(block: HTMLElement): string {
  const isSession = block.dataset.mode === 'session';
  const lines: string[] = [];

  block.querySelectorAll<HTMLElement>('.term-line').forEach((line) => {
    const kind = line.dataset.kind;
    if (kind === 'cmd' || kind === 'cont') {
      lines.push(line.querySelector('.term-text')?.textContent ?? '');
    } else if (!isSession && kind === 'comment') {
      lines.push(line.querySelector('.term-comment')?.textContent ?? '');
    } else if (!isSession && kind === 'blank') {
      lines.push('');
    }
  });

  while (lines.length > 0 && lines[0] === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n');
}

export function setupTerminals(root: ParentNode = document): void {
  const copySvg = svg(iCopy);
  const checkSvg = svg(iCheck);

  root.querySelectorAll<HTMLElement>('.terminal-block:not([data-enhanced])').forEach((block) => {
    block.dataset.enhanced = '';
    const head = block.querySelector<HTMLElement>('.terminal-head');
    const pre = block.querySelector<HTMLPreElement>('pre.terminal-body');

    if (head) {
      const labelText = block.dataset.mode === 'session' ? '复制命令' : '复制';
      const idle = `${copySvg}<span>${labelText}</span>`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'code-copy';
      button.innerHTML = idle;
      button.addEventListener('click', async () => {
        const payload = extractCommands(block);
        try {
          await navigator.clipboard.writeText(payload);
          button.innerHTML = `${checkSvg}<span>已复制</span>`;
          button.dataset.copied = '';
          setTimeout(() => {
            button.innerHTML = idle;
            delete button.dataset.copied;
          }, 1600);
        } catch {
          button.innerHTML = `${copySvg}<span>复制失败</span>`;
        }
      });
      head.append(button);
    }

    if (pre) {
      setupCodeCollapse(pre);
    }
  });
}
