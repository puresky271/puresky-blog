import { fromHtml } from 'hast-util-from-html';

/**
 * 跨文章链接应跟着目标文章的发布状态变化。只在构建时处理，不改 Markdown 或渲染缓存。
 * 按原始位置去掉链接外壳，保留强调、公式和 Astro 尚未替换的图片占位符。
 * @param {string} html
 * @param {Set<string>} draftIds
 */
export function unwrapDraftLinks(html, draftIds) {
  if (!html.includes('/posts/') || ![...draftIds].some((id) => html.includes(`/posts/${id}/`))) return html;
  const parts = [];
  let cursor = 0;
  function visit(node) {
    if (node.tagName === 'a') {
      const slug = /^\/posts\/([^/?#]+)\/(?:[?#].*)?$/.exec(node.properties.href ?? '')?.[1];
      if (slug && draftIds.has(slug) && node.position) {
        parts.push(html.slice(cursor, node.position.start.offset));
        if (node.children.length) {
          parts.push(html.slice(node.children[0].position.start.offset, node.children.at(-1).position.end.offset));
        }
        cursor = node.position.end.offset;
      }
    } else {
      for (const child of node.children ?? []) visit(child);
    }
  }
  visit(fromHtml(html, { fragment: true }));
  return parts.join('') + html.slice(cursor);
}
