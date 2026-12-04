/**
 * format.ts — 展示层格式化与路径拼接。
 *
 * 服务端和客户端都会 import，所以这里不能碰 astro:content 之类的构建期模块。
 */

import { CJK_CHARS_PER_MINUTE, LATIN_WORDS_PER_MINUTE, SITE, TAGS } from '@/config';

const DATE_FULL = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: SITE.timeZone,
});

const DATE_ISO = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: SITE.timeZone,
});

const MONTH_DAY = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  timeZone: SITE.timeZone,
});

const WEEKDAY = new Intl.DateTimeFormat('zh-CN', { weekday: 'long', timeZone: SITE.timeZone });

/** 2026年7月30日 */
export function formatDate(date: Date | string): string {
  return DATE_FULL.format(new Date(date));
}

/** 2026年7月30日 星期四。随笔和文学创作的页头用，手记的日期要带星期才像日记。 */
export function formatDateWeekday(date: Date | string): string {
  const value = new Date(date);
  return `${DATE_FULL.format(value)} ${WEEKDAY.format(value)}`;
}

/** 2026-07-30，按作者时区。也用作日历里「哪天有文章」的键。 */
export function formatDateISO(date: Date | string): string {
  return DATE_ISO.format(new Date(date));
}

/** 7月30日 */
export function formatMonthDay(date: Date | string): string {
  return MONTH_DAY.format(new Date(date));
}

/**
 * 相对时间。一周内用相对表述，更久给绝对日期：
 * 「3 个月前」对判断一篇技术文的时效没有帮助。
 */
export function formatRelative(date: Date | string, now: Date = new Date()): string {
  const then = new Date(date);
  const diff = (now.getTime() - then.getTime()) / 1000;

  if (diff < 0) return formatMonthDay(then);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  if (diff < 172800) return '昨天';
  if (diff < 604800) return `${Math.floor(diff / 86400)} 天前`;
  return then.getFullYear() === now.getFullYear() ? formatMonthDay(then) : formatDate(then);
}

/** 1234 → 1,234；大于一万用「万」。 */
export function formatCount(value: number): string {
  if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}万`;
  return value.toLocaleString('zh-CN');
}

/** 毫秒 → 3:07 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * 双语对照文章（:::bi / :::figure）里英文原文那一半默认不显示，字数不该把它算进去，
 * 否则一篇论文会被数成两篇。按行扫标记：进入 :::bi / :::figure 后跳过，遇到同层 :::zh 恢复，
 * 其他容器（:::annotation / :::tabs 等）照常计数。普通文章原样返回，数字不变。
 */
function stripBilingualEnglish(markdown: string): string {
  if (!/^:::+\s*(?:bi|figure)\b/m.test(markdown)) return markdown;
  const out: string[] = [];
  // true 表示这一层的内容是英文原文那一半，不计入字数。
  const stack: boolean[] = [];
  for (const line of markdown.split('\n')) {
    const marker = /^:::+\s*([a-z][a-z0-9-]*)?\s*$/i.exec(line.trim());
    if (marker) {
      const name = marker[1]?.toLowerCase() ?? '';
      if (!name) stack.pop();
      else if (name === 'zh' && stack[stack.length - 1] === true) stack[stack.length - 1] = false;
      else stack.push(name === 'bi' || name === 'figure');
      out.push('');
      continue;
    }
    out.push(stack.includes(true) ? '' : line);
  }
  return out.join('\n');
}

/** 振假名 / 行内旁注 `{基文|旁注}` 只计基文，不把旁注重复算进正文字数。 */
function stripRubyAnnotations(markdown: string): string {
  return markdown.replace(/\{([^}\r\n{|]+)\|[^}\r\n{]+\}/g, (match, base: string) =>
    /^\s|\s$/.test(base) ? match : base
  );
}

/** 正文的汉字数和西文词数。去掉 frontmatter、标签和 Markdown 符号后再数。 */
function countText(markdown: string): { cjk: number; latin: number } {
  const text = stripRubyAnnotations(stripBilingualEnglish(markdown))
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^ {0,3}:::+\s*terminal\b[^\r\n]*$/gim, '')
    .replace(/^ {0,3}:::+\s*$/gm, '')
    .replace(/<![^<>]*>|<\/?[a-zA-Z][^<>]*>/g, ' ')
    .replace(/[#>*_`~[\]()!|-]/g, ' ');
  const cjk = text.match(/[㐀-鿿豈-﫿]/g)?.length ?? 0;
  const latin = text.replace(/[㐀-鿿豈-﫿]/g, ' ').match(/[A-Za-z0-9]+/g)?.length ?? 0;
  return { cjk, latin };
}

/**
 * 阅读时长。中文按字、西文按词分别估算再相加。
 * 代码块按西文算，比按字数估得准。
 */
export function readingMinutes(markdown: string): number {
  const { cjk, latin } = countText(markdown);
  return Math.max(1, Math.round(cjk / CJK_CHARS_PER_MINUTE + latin / LATIN_WORDS_PER_MINUTE));
}

/** 字数：汉字按字、西文按词，和常见的中文字数统计口径一致。 */
export function wordCount(markdown: string): number {
  const { cjk, latin } = countText(markdown);
  return cjk + latin;
}

/** 拼接 base path。站点可能部署在子路径下，站内链接一律经过这里。 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;
  return `${normalizedBase}${normalizedPath}`;
}

export const postPath = (id: string) => withBase(`posts/${id}/`);
/** 标签页用词表里的英文 slug，地址干净、不用转义。 */
const TAG_SLUGS = new Map<string, string>(TAGS.map((t) => [t.name, t.slug]));
export const tagPath = (tag: string) => withBase(`tags/${TAG_SLUGS.get(tag) ?? encodeURIComponent(tag)}/`);
export const categoryPath = (id: string) => withBase(`categories/${id}/`);
export const subcategoryPath = (category: string, subcategory: string) => withBase(`categories/${category}/${subcategory}/`);
/** 系列在分类页卷宗抽屉里的稳定锚点 id。保留中文，空白归一为连字符。 */
export const seriesAnchor = (name: string) => `series-${name.trim().replace(/\s+/g, '-')}`;
export const categorySeriesPath = (category: string, seriesName: string) =>
  `${categoryPath(category)}#${encodeURIComponent(seriesAnchor(seriesName))}`;

/** 去掉 base 前缀后的路径，用于导航高亮比较。 */
export function stripBase(pathname: string): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/' && pathname.startsWith(base)) return `/${pathname.slice(base.length)}`;
  return pathname;
}
