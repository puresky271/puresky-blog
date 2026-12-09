/**
 * archive.ts — 归档页的数据整理。
 *
 * 年月分组键用 formatDateISO（作者时区）取，不要用 Date 的本地年月：
 * 构建机时区不同会把月初的文章分错月份，首页日历依赖的 #YYYY-MM 锚点也会对不上。
 * 分组结果一次算好，页面和组件只负责渲染。
 */

import { CATEGORIES, SUBCATEGORIES_BY_CATEGORY, type SubcategoryId } from '@/config';
import { categoryOf, postMinutes, postWords, type Post } from '@/lib/content';
import { formatDateISO } from '@/lib/format';

const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

export interface ArchiveEntry {
  post: Post;
  /** 两位补零的日号。条目里只显示它，年月由分组标题交代。 */
  day: string;
  /** 标题下方的分类名。 */
  category: string;
}

export interface ArchiveMonth {
  /** 锚点，YYYY-MM。首页日历点一天多篇的日子时直接跳这个。 */
  key: string;
  month: number;
  /** 目录里的中文月份。 */
  label: string;
  count: number;
  /** 概览视图里条形图的宽度百分比，按同一年的最多月份归一。 */
  percent: number;
  entries: ArchiveEntry[];
}

export interface ArchiveYear {
  year: string;
  count: number;
  months: ArchiveMonth[];
}

export interface ArchiveStats {
  posts: number;
  words: number;
  minutes: number;
  categories: number;
  tags: number;
}

export interface Archive {
  years: ArchiveYear[];
  tags: { label: string; ids: string[] }[];
  categories: {
    label: string;
    count: number;
    subcategories: { label: string; posts: Post[] }[];
  }[];
  stats: ArchiveStats;
  /** 最早的一篇，页头那句「从哪天写到现在」用它。 */
  first?: Post;
}

export function buildArchive(posts: Post[]): Archive {
  const years = new Map<string, { months: Map<string, ArchiveEntry[]>; count: number }>();
  const bySubcategory = new Map<SubcategoryId, Post[]>();
  const byTag = new Map<string, string[]>();

  for (const post of posts) {
    const subId = post.data.subcategory;
    if (!bySubcategory.has(subId)) bySubcategory.set(subId, []);
    bySubcategory.get(subId)!.push(post);
    const labels = post.data.tags.length ? new Set(post.data.tags) : ['无标签'];
    for (const label of labels) {
      if (!byTag.has(label)) byTag.set(label, []);
      byTag.get(label)!.push(post.id);
    }
    const [year, month, day] = formatDateISO(post.data.pubDate).split('-');
    const entry: ArchiveEntry = {
      post,
      day,
      category: categoryOf(post.data.category).label,
    };
    const bucket = years.get(year) ?? { months: new Map(), count: 0 };
    bucket.count += 1;
    bucket.months.set(month, [...(bucket.months.get(month) ?? []), entry]);
    years.set(year, bucket);
  }

  const categories = CATEGORIES.map((category) => {
    const subcategories = SUBCATEGORIES_BY_CATEGORY[category.id].flatMap(({ id, label }) => {
      const group = bySubcategory.get(id);
      return group ? [{ label, posts: group }] : [];
    });
    return {
      label: category.label,
      count: subcategories.reduce((total, group) => total + group.posts.length, 0),
      subcategories,
    };
  }).filter((category) => category.count > 0);

  return {
    categories,
    tags: [...byTag].map(([label, ids]) => ({ label, ids })).sort(
      (a, b) => b.ids.length - a.ids.length || a.label.localeCompare(b.label, 'zh-CN')
    ),
    // getPosts 已按发布日期倒序，Map 的插入顺序天然就是年、月倒序。
    years: [...years].map(([year, bucket]) => {
      const months = [...bucket.months].map(([month, entries]) => ({
        key: `${year}-${month}`,
        month: Number(month),
        label: MONTHS[Number(month) - 1],
        count: entries.length,
        percent: 0,
        entries,
      }));
      // 条形图最短也要有一小截，空月份不渲染，所以最大月的比例一定有 100。
      const most = Math.max(...months.map((m) => m.count), 1);
      for (const month of months) month.percent = Math.max(6, Math.round((month.count / most) * 100));
      return { year, count: bucket.count, months };
    }),
    stats: {
      posts: posts.length,
      words: posts.reduce((n, post) => n + postWords(post), 0),
      minutes: posts.reduce((n, post) => n + postMinutes(post), 0),
      categories: categories.length,
      tags: new Set(posts.flatMap((post) => post.data.tags)).size,
    },
    first: posts.at(-1),
  };
}
