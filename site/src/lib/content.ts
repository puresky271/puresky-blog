/**
 * content.ts — 内容查询的唯一入口。
 *
 * 草稿过滤、排序、分类与标签统计只在这里实现一次。
 * 页面不要直接调 getCollection，否则草稿会在某个角落漏出去。
 */

import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

import { CATEGORIES, SERIES, SUBCATEGORIES, SUBCATEGORIES_BY_CATEGORY, TAG_GROUPS, TAGS, type CategoryId, type SubcategoryId } from '@/config';
import { formatDateISO, readingStats, seriesAnchor } from '@/lib/format';
import { unwrapDraftLinks } from './markdown/draft-links.mjs';

export type Post = CollectionEntry<'posts'>;
export type Illustration = CollectionEntry<'illustrations'>;
export type Project = CollectionEntry<'projects'>;
export const projectStatus = {
  active: '进行中',
  maintained: '维护中',
  paused: '暂停',
  archived: '已归档',
} as const;
export type Friend = CollectionEntry<'friends'>;

const showDrafts = import.meta.env.DEV;

let allCache: Promise<Post[]> | null = null;

/**
 * 全部文章，包括归档的，按发布日期倒序。开发模式下包含草稿。
 * 归档的文章不进列表，原链接仍然有效。链接到草稿的文字在正式站只显示原文。
 */
export function getAllPosts(): Promise<Post[]> {
  allCache ??= getCollection('posts').then((posts) => {
    const drafts = new Set(posts.filter((p) => p.data.draft).map((p) => p.id));
    return posts
      .filter((post) => showDrafts || !post.data.draft)
      .map((post) => {
        if (showDrafts || !drafts.size || !post.rendered) return post;
        const html = unwrapDraftLinks(post.rendered.html, drafts);
        return html === post.rendered.html ? post : { ...post, rendered: { ...post.rendered, html } };
      })
      .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
  });
  return allCache;
}

/** 出现在列表里的文章（不含归档），按发布日期倒序。首页、列表、归档页、分类标签、RSS 都用它。 */
export async function getPosts(): Promise<Post[]> {
  return (await getAllPosts()).filter((p) => !p.data.archived);
}

export async function getPost(id: string): Promise<Post | undefined> {
  return (await getAllPosts()).find((p) => p.id === id);
}

// 同一篇文章会出现在多个索引里。正文没变时，字数和时长只需要一起算一次。
const statsCache = new WeakMap<Post, { body: string; words: number; minutes: number }>();

function postStats(post: Post) {
  const body = post.body ?? '';
  const cached = statsCache.get(post);
  if (cached?.body === body) return cached;
  const stats = { body, ...readingStats(body) };
  statsCache.set(post, stats);
  return stats;
}

export function postMinutes(post: Post): number {
  return postStats(post).minutes;
}

export function postWords(post: Post): number {
  return postStats(post).words;
}

/**
 * 封面交给 <Image> 之前的一道检查。
 *
 * 正常情况内容集合的 image() 已经把 frontmatter 里的封面路径转成了 ImageMetadata。
 * 但开发模式下 Astro 的图片资源表是异步重建的：刚往文章目录里放一张新封面、或者 dev 和构建
 * 同时跑的时候，这一篇的 cover 还会停在字符串路径上。字符串传给 <Image> 会抛
 * LocalImageUsedWrongly，整页变成 500。这时只跳过封面，别让一张图的时序问题打挂整篇文章；
 * 资源表接上以后刷新一次，封面自己就回来了。
 */
export function coverArt(cover: unknown): ImageMetadata | undefined {
  if (typeof cover === 'string') {
    if (import.meta.env.DEV) console.warn(`[cover] 图片资源表还没接上，本次跳过封面：${cover}`);
    return undefined;
  }
  if (!cover || typeof cover !== 'object') return undefined;
  return typeof (cover as Partial<ImageMetadata>).src === 'string' ? (cover as ImageMetadata) : undefined;
}

export function categoryOf(id: CategoryId) {
  return CATEGORIES.find((c) => c.id === id)!;
}

export function subcategoryOf(id: SubcategoryId) {
  return SUBCATEGORIES.find((c) => c.id === id)!;
}

export async function getCategories() {
  const posts = await getPosts();
  return CATEGORIES.map((c) => ({
    ...c,
    count: posts.filter((p) => p.data.category === c.id).length,
    subcategories: SUBCATEGORIES_BY_CATEGORY[c.id].map((subcategory) => ({
      ...subcategory,
      count: posts.filter((p) => p.data.subcategory === subcategory.id).length,
    })),
  }));
}

export async function getSubcategories(category: CategoryId) {
  const posts = await getPosts();
  return SUBCATEGORIES_BY_CATEGORY[category].map((subcategory) => ({
    ...subcategory,
    count: posts.filter((p) => p.data.subcategory === subcategory.id).length,
  }));
}

/** 标签及其文章数，只含用到过的，按数量降序、同数量按字典序。 */
export async function getTags(): Promise<{ tag: string; count: number }[]> {
  const counts = new Map<string, number>();
  for (const post of await getPosts()) {
    for (const tag of post.data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'));
}

export type TagEntry = (typeof TAGS)[number];
export type TagStat = TagEntry & { count: number };

/** 按名字查词表里的标签。 */
export function tagOf(name: string): TagEntry | undefined {
  return TAGS.find((t) => t.name === name);
}

/** 词表里的每个标签和它的文章数（没用到的为 0），保持词表里的顺序。 */
export async function getTagStats(): Promise<TagStat[]> {
  const counts = new Map((await getTags()).map(({ tag, count }) => [tag, count]));
  return TAGS.map((t) => ({ ...t, count: counts.get(t.name) ?? 0 }));
}

/** 按分组列出词表。标签页展示完整的词表，没写过的标签淡显。 */
export async function getTagGroups() {
  const stats = await getTagStats();
  return TAG_GROUPS.map((group) => ({ ...group, tags: stats.filter((t) => t.group === group.id) }));
}

/** 和某个标签一起出现得最多的标签（共现次数降序）。 */
export async function getRelatedTags(name: string, limit = 6): Promise<TagStat[]> {
  const together = new Map<string, number>();
  for (const post of await getPosts()) {
    if (!post.data.tags.includes(name as never)) continue;
    for (const tag of post.data.tags) if (tag !== name) together.set(tag, (together.get(tag) ?? 0) + 1);
  }
  const stats = await getTagStats();
  return stats
    .filter((t) => together.has(t.name))
    .sort((a, b) => together.get(b.name)! - together.get(a.name)! || b.count - a.count)
    .slice(0, limit);
}

/** 某个分类下最常用的标签。 */
export async function getCategoryTags(id: CategoryId, limit = 8): Promise<TagStat[]> {
  const counts = new Map<string, number>();
  for (const post of await getPosts()) {
    if (post.data.category !== id) continue;
    for (const tag of post.data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const stats = await getTagStats();
  return stats
    .filter((t) => counts.has(t.name))
    .sort((a, b) => counts.get(b.name)! - counts.get(a.name)!)
    .slice(0, limit)
    .map((t) => ({ ...t, count: counts.get(t.name)! }));
}

export interface CategorySeries {
  name: string;
  anchor: string;
  blurb: string;
  posts: Post[];
  subcategories: SubcategoryId[];
  latestDate: Date;
}

const seriesCatalog = new Map<string, { blurb: string; order: number }>(
  SERIES.map((item, order) => [item.name, { blurb: item.blurb, order }])
);
const techRoutes = SUBCATEGORIES_BY_CATEGORY.technology.map((route) => route.id);

function compareChapters(a: Post, b: Post) {
  const ao = a.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  const bo = b.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  if (ao !== bo) return ao - bo;
  return a.data.pubDate.getTime() - b.data.pubDate.getTime();
}

function compareCourses(a: CategorySeries, b: CategorySeries) {
  // 未登记的系列仍然跟着自己的方向，排在该方向已登记的系列之后。
  const route = techRoutes.indexOf(a.subcategories[0]) - techRoutes.indexOf(b.subcategories[0]);
  const ao = seriesCatalog.get(a.name)?.order ?? SERIES.length;
  const bo = seriesCatalog.get(b.name)?.order ?? SERIES.length;
  return route || ao - bo || a.name.localeCompare(b.name, 'zh-CN');
}

/**
 * 从一组文章里聚合出成规模的系列（至少 minCount 篇）。
 * 系列内按 seriesOrder 升序排列，没标序号时按发布时间升序（从头读到尾）；
 * 技术区按学习路线排列，其他分类按篇数降序，同篇数按最近更新降序。
 */
export function buildSeriesGroups(posts: Post[], minCount = 2): CategorySeries[] {
  const buckets = new Map<string, Post[]>();
  for (const post of posts) {
    const name = post.data.series?.trim();
    if (!name) continue;
    const list = buckets.get(name);
    if (list) list.push(post);
    else buckets.set(name, [post]);
  }
  const result: CategorySeries[] = [];
  for (const [name, group] of buckets) {
    if (group.length < minCount) continue;
    const ordered = group.sort(compareChapters);
    const latestDate = ordered.reduce(
      (latest, post) => (post.data.pubDate.getTime() > latest.getTime() ? post.data.pubDate : latest),
      ordered[0].data.pubDate
    );
    const subcategories = [...new Set(ordered.map((post) => post.data.subcategory))];
    result.push({
      name,
      anchor: seriesAnchor(name),
      blurb: seriesCatalog.get(name)?.blurb ?? '',
      posts: ordered,
      subcategories,
      latestDate,
    });
  }
  if (posts[0]?.data.category === 'technology') return result.sort(compareCourses);
  return result.sort(
    (a, b) => b.posts.length - a.posts.length || b.latestDate.getTime() - a.latestDate.getTime()
  );
}

/** 技术区的方向树和篇目沿用书架顺序，单篇系列也有自己的位置，独立文章按时间收在各方向末尾。 */
export function buildCategoryIndex(posts: Post[]) {
  if (posts[0]?.data.category !== 'technology') return { posts, series: buildSeriesGroups(posts) };
  const courses = buildSeriesGroups(posts, 1);
  for (const course of courses) {
    // 隐藏草稿后依旧连续编号，与文章页目录一致。不修改内容集合里的原始序号。
    course.posts = course.posts.map((post, i) =>
      post.data.seriesOrder === i + 1 ? post : { ...post, data: { ...post.data, seriesOrder: i + 1 } }
    );
  }
  return {
    posts: [...courses.flatMap((course) => course.posts), ...posts.filter((post) => !post.data.series?.trim())],
    series: courses.filter((course) => course.posts.length >= 2),
  };
}

/** 总览页用的分类信息：文章数、有文章的子类、成规模的系列与最新两篇标题。 */
export async function getCategoryOverview() {
  const posts = await getPosts();
  return CATEGORIES.map((c) => {
    const catPosts = posts.filter((p) => p.data.category === c.id);
    const subcategories = SUBCATEGORIES_BY_CATEGORY[c.id]
      .map((subcategory) => ({
        ...subcategory,
        count: catPosts.filter((p) => p.data.subcategory === subcategory.id).length,
      }))
      .filter((subcategory) => subcategory.count > 0);
    const series = buildSeriesGroups(catPosts, 2);
    return {
      ...c,
      count: catPosts.length,
      subcategories,
      series,
      recent: catPosts.slice(0, 2),
    };
  });
}

/** 时间上相邻的两篇。newer 是更新的那篇。归档的文章不在时间线上，没有相邻。 */
export async function getAdjacent(post: Post): Promise<{ newer?: Post; older?: Post }> {
  const posts = await getPosts();
  const index = posts.findIndex((p) => p.id === post.id);
  if (index < 0) return {};
  return { newer: posts[index - 1], older: posts[index + 1] };
}

/** 同系列文章，按系列序号排。归档的文章已经移出系列导航，自己的页面上也不再显示。 */
export async function getSeries(post: Post): Promise<Post[]> {
  if (!post.data.series || post.data.archived) return [];
  if (post.data.category === 'technology') {
    return (await getPosts())
      .filter((p) => p.data.category === 'technology' && p.data.series?.trim() === post.data.series?.trim())
      .sort(compareChapters);
  }
  return (await getPosts())
    .filter((p) => p.data.series === post.data.series)
    .sort((a, b) => (a.data.seriesOrder ?? 0) - (b.data.seriesOrder ?? 0));
}

/**
 * 随笔页左栏的篇目流：在系列里就列整个系列，否则列同分类里时间上挨着这一篇的几篇（含自己）。
 * 归档的文章不在任何列表里，自己也不出现篇目流。
 */
export async function getStream(post: Post, limit = 7): Promise<{ label: string; posts: Post[]; total: number }> {
  const series = await getSeries(post);
  if (series.length > 1) return { label: post.data.series!, posts: series, total: series.length };
  if (post.data.archived) return { label: categoryOf(post.data.category).label, posts: [], total: 0 };
  const same = (await getPosts()).filter((p) => p.data.category === post.data.category);
  const index = same.findIndex((p) => p.id === post.id);
  const start = Math.max(0, Math.min(index - Math.floor(limit / 2), same.length - limit));
  return { label: categoryOf(post.data.category).label, posts: same.slice(start, start + limit), total: same.length };
}

/**
 * 相关文章：共同标签数优先，同分类加一分，再按时间。
 * 不在系列里的才算，系列文章已经在系列导航里出现过了。
 */
export async function getRelated(post: Post, limit = 3): Promise<Post[]> {
  const series = new Set((await getSeries(post)).map((p) => p.id));
  const tags = new Set(post.data.tags);
  return (await getPosts())
    .filter((p) => p.id !== post.id && !series.has(p.id))
    .map((p) => ({
      post: p,
      score:
        p.data.tags.filter((t) => tags.has(t)).length +
        (p.data.category === post.data.category ? 1 : 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.post.data.pubDate.getTime() - a.post.data.pubDate.getTime())
    .slice(0, limit)
    .map((x) => x.post);
}

/**
 * 日历用的「哪天发了什么」。键是作者时区下的 YYYY-MM-DD。
 * 只带标题和链接需要的字段，这份数据会序列化进页面。
 */
export async function getPostCalendar(): Promise<Record<string, { id: string; title: string }[]>> {
  const map: Record<string, { id: string; title: string }[]> = {};
  for (const post of await getPosts()) {
    const key = formatDateISO(post.data.pubDate);
    (map[key] ??= []).push({ id: post.id, title: post.data.title });
  }
  return map;
}

export async function getIllustrations(): Promise<Illustration[]> {
  const items = await getCollection('illustrations');
  return items.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** 首页 hero 用的插画：标了 featured 的最新一张，没有就取最新一张。 */
export async function getHeroIllustration(): Promise<Illustration | undefined> {
  const items = await getIllustrations();
  return items.find((i) => i.data.featured) ?? items[0];
}

export async function getProjects(): Promise<Project[]> {
  const items = await getCollection('projects');
  return items.sort((a, b) => b.data.weight - a.data.weight);
}

export async function getFriends(): Promise<Friend[]> {
  const items = await getCollection('friends');
  return items.sort((a, b) => a.data.since.getTime() - b.data.since.getTime());
}
