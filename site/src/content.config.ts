/**
 * content.config.ts — 内容集合 schema。
 *
 * category 和 tags 都约束到 config.ts 里声明的分类和标签词表，写了未声明的值构建直接失败，
 * 而不是渲染出一个没有名字的分类页，或者长出第二个意思相同的标签。
 */

import { existsSync } from 'node:fs';

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import { CATEGORY_IDS, POST_DESCRIPTION_LENGTH, SUBCATEGORIES, SUBCATEGORY_IDS, TAG_NAMES } from './config';

/**
 * 文章图片（posts/images/）不进仓库，只在本机。没有这张图的构建（CI、别人 clone）当作没有封面，
 * 而不是让 image() 报错、整个文章集合加载失败。正文里的图片由 remark-local-images.mjs 做同样的回退。
 */
const POSTS_DIR = new URL('./content/posts/', import.meta.url);
const localCover = (value: unknown) => (typeof value === 'string' && value.startsWith('./') && !existsSync(new URL(value, POSTS_DIR)) ? undefined : value);

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(80),
      /** 摘要。列表页、搜索结果和 OG 卡片都用它，所以别留空。 */
      description: z.string().min(POST_DESCRIPTION_LENGTH.min).max(POST_DESCRIPTION_LENGTH.max),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      /** 原文作者。精选收录这类外部文章写原作者，没有就回落到站点作者。 */
      author: z.string().max(80).optional(),
      category: z.enum(CATEGORY_IDS),
      subcategory: z.enum(SUBCATEGORY_IDS),
      /**
       * 关联的力扣题目 slug。一篇算法解题笔记可以同时关联多道题，
       * 页面按这里的顺序列出；算法解题分类至少要有一个题源（力扣题目或 problemSource）。
       */
      leetcodeSlugs: z.array(z.string().regex(/^[a-z0-9-]{1,120}$/)).default([]),
      /**
       * 非力扣题目的出处。整题拆解类的算法文章（比如东大入试真题）没有对应的力扣题，
       * 就用这个字段记来源，页面顶部会显示一条出处提示条。
       */
      problemSource: z.string().max(160).optional(),
      /** 题目原文链接。有 problemSource 时才会显示。 */
      problemUrl: z.url().optional(),
      /** 建议三到五个，最多六个，只能从 config.ts 的 TAGS 里选。 */
      tags: z.array(z.enum(TAG_NAMES)).max(6).default([]),

      /** 系列名。同系列文章在文末互相串联。 */
      series: z.string().optional(),
      seriesOrder: z.number().int().positive().optional(),

      /** 封面插画。列表卡片和文章头部都会用到。 */
      cover: z.preprocess(localCover, image().optional()),
      coverAlt: z.string().optional(),

      /** 置顶到首页「精选」。 */
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
      /**
       * 归档：从首页、文章列表、归档页、分类和标签页、RSS 和站内搜索里收起来，但文章页照常生成，
       * 原链接仍然能打开（页面顶部会提示已归档）。和草稿的区别是草稿线上根本没有这一页。
       */
      archived: z.boolean().default(false),
      commentsOff: z.boolean().default(false),
      /** 结论可能已过期但仍有参考价值时打开，正文顶部会显示一条时效提醒。 */
      mayBeStale: z.boolean().default(false),
      /** 文章专属曲目（如 `local:端程山`）。进入文章时右下角播放器切换为该曲目的特殊形态。 */
      song: z.string().optional(),
    }).superRefine((data, ctx) => {
      const subcategory = SUBCATEGORIES.find((item) => item.id === data.subcategory);
      if (!subcategory || subcategory.category !== data.category) {
        ctx.addIssue({ code: 'custom', path: ['subcategory'], message: '子类不属于当前一级分类' });
      }
      if (data.category === 'algorithms' && data.leetcodeSlugs.length === 0 && !(data.problemSource ?? '').trim()) {
        ctx.addIssue({ code: 'custom', path: ['leetcodeSlugs'], message: '算法解题文章要有关联的力扣题目或 problemSource 题目出处' });
      }
      if (new Set(data.leetcodeSlugs).size !== data.leetcodeSlugs.length) {
        ctx.addIssue({ code: 'custom', path: ['leetcodeSlugs'], message: '同一道力扣题目不要重复关联' });
      }
    }),
});

/** 插画。画廊页全部展示，featured 的那张放首页 hero。 */
const illustrations = defineCollection({
  loader: glob({ base: './src/content/illustrations', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(40),
      image: image(),
      /** 暗色模式下替换显示的版本。可选，白天和夜晚各一张时首页 hero 会跟着主题切换。 */
      imageDark: image().optional(),
      alt: z.string().min(2),
      date: z.coerce.date(),
      description: z.string().max(160).optional(),
      /** 作者或出处。自己画的可以不填。 */
      credit: z.string().optional(),
      creditUrl: z.url().optional(),
      featured: z.boolean().default(false),
      /** 生成的占位图。页面上会标注，换成真插画后删掉这个字段。 */
      placeholder: z.boolean().default(false),
    }),
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
  schema: ({ image }) =>
    z.object({
      name: z.string().max(60),
      tagline: z.string().max(120),
      /** 排序权重，大的在前。 */
      weight: z.number().int().default(0),
      status: z.enum(['active', 'maintained', 'paused', 'archived']),
      since: z.string(),
      stack: z.array(z.string()).default([]),
      privateRepo: z.boolean().default(false),
      /** GitHub 仓库 owner/name。填了就显示实时 star、语言和最近推送。 */
      repo: z
        .string()
        .regex(/^[\w.-]+\/[\w.-]+$/, 'repo 写成 owner/name')
        .optional(),
      demo: z.url().optional(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverIncludesTitle: z.boolean().default(false),
      relatedPosts: z.array(z.string()).default([]),
      featured: z.boolean().default(false),
    }),
});

const friends = defineCollection({
  loader: glob({ base: './src/content/friends', pattern: '**/*.{json,yaml}' }),
  schema: z.object({
    name: z.string().max(40),
    url: z.url(),
    blurb: z.string().max(80),
    avatar: z.url().optional(),
    since: z.coerce.date(),
  }),
});

export const collections = { posts, illustrations, projects, friends };
