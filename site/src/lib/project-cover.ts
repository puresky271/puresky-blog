import type { ImageMetadata } from 'astro';
import { coverArt, type Project } from '@/lib/content';

const covers = import.meta.glob<ImageMetadata>('../content/projects/covers/*.{webp,png,jpg,avif}', {
  eager: true,
  import: 'default',
});

export function projectCover(project: Project): ImageMetadata | undefined {
  // 开发服务热更新时，内容集合可能先返回 frontmatter 相对路径，再补齐图片元数据。
  const cover: unknown = project.data.cover;
  if (typeof cover === 'string') return covers[cover.replace(/^\.\//, '../content/projects/')];
  return coverArt(cover);
}
