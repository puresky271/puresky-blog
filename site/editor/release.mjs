/** 正式站回执只从固定地址读取，编辑器不会向它发送文章、文件路径或凭据。 */
import { isReleaseManifest, slugKey } from '../scripts/release.mjs';

const ORIGIN = 'https://pureskyblog.dpdns.org';

async function fetchReceipt() {
  try {
    const response = await fetch(`${ORIGIN}/data/release.json`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4500),
    });
    if (response.status === 404) return { state: 'no-receipt' };
    if (!response.ok) return { state: 'unavailable' };
    const data = await response.json();
    if (!isReleaseManifest(data)) return { state: 'unavailable' };
    return { state: 'ready', data };
  } catch {
    return { state: 'unavailable' };
  }
}

export function createReceiptReader() {
  let entry;
  let pending;

  async function read(refresh) {
    if (pending) return pending;
    if (!refresh && entry && Date.now() < entry.expires) return entry.result;
    pending = fetchReceipt().then((result) => {
      entry = { result, expires: Date.now() + (result.state === 'ready' ? 60_000 : 15_000) };
      return result;
    }).finally(() => { pending = undefined; });
    return pending;
  }

  return async function publishedPost(slug, refresh) {
    const result = await read(refresh);
    if (result.state !== 'ready') return { state: result.state };
    const { generatedAt, version, posts } = result.data;
    const fingerprint = posts[slugKey(slug)] ?? null;
    return {
      state: 'ready', generatedAt, version, fingerprint,
      url: fingerprint ? `${ORIGIN}/posts/${slug.split('/').map(encodeURIComponent).join('/')}/` : null,
    };
  };
}
