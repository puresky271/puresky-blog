<script module lang="ts">
  // ClientRouter 换页会移除按需插入的样式，但 Vite 已经缓存了对应模块。
  // 只在再次进入带演示的文章时接回这些节点，普通页面不保留演示样式。
  const styles = new Set<HTMLLinkElement | HTMLStyleElement>();

  function rememberStyles() {
    const selector = import.meta.env.DEV
      ? 'style[data-vite-dev-id*="/components/animation/"]'
      : 'link[rel="stylesheet"][crossorigin=""]';
    for (const sheet of document.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(selector)) {
      styles.add(sheet);
    }
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte';

  // Astro 会把页面脚本间接引用的 CSS 全部放进 head。注册表只从浏览器端岛屿加载，
  // 让 Vite 随实际用到的演示一起加载样式，编辑器仍复用同一个挂载入口。
  onMount(() => {
    if (import.meta.env.SSR || !document.querySelector('[data-animation]')) return;
    for (const sheet of styles) {
      if (!sheet.isConnected) document.head.append(sheet);
    }
    document.addEventListener('astro:before-swap', rememberStyles, { once: true });
    let disposed = false;
    let cleanup: (() => void) | undefined;

    void import('./mount').then(async ({ mountAnimations }) => {
      if (disposed) return;
      cleanup = await mountAnimations(document);
      if (disposed) cleanup();
    });

    return () => {
      document.removeEventListener('astro:before-swap', rememberStyles);
      disposed = true;
      cleanup?.();
    };
  });
</script>
