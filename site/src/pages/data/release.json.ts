import { fileURLToPath } from 'node:url';
import type { APIRoute } from 'astro';
import { root } from 'astro:config/server';

import { getAllPosts } from '@/lib/content';
import { createRelease } from '../../../scripts/release.mjs';

/** 与文章页使用同一个集合，保留仍可访问的归档文章。 */
export const GET: APIRoute = async () => {
  const entries = (await getAllPosts()).filter((post) => !post.data.draft);
  const manifest = await createRelease(fileURLToPath(root), entries);
  return Response.json(manifest);
};
