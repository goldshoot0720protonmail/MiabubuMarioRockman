// 同一網域可部署多套遊戲。只管理目前安裝路徑的快取。
const SCOPE = self.registration.scope;
const PREFIX = 'miabubu:' + SCOPE + ':';
const CACHE = PREFIX + 'v2';
const OFFLINE_START = SCOPE + '__offline_start__';
const IMAGE = /\.(png|jpe?g|gif|webp|svg|ico)$/i;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// 關卡參數由頁面自行讀取。同一款遊戲的首頁和 index.html 共用一份文件。
function cacheKey(href) {
  const url = new URL(href);
  if (!url.href.startsWith(SCOPE) || url.pathname.endsWith('/sw.js')) return;
  if (/\/(index\.html)?$/.test(url.pathname)) {
    return new URL('./', url).href;
  }
  if (IMAGE.test(url.pathname) || /\.(js|css|webmanifest)$/.test(url.pathname)) return url.href;
}

self.addEventListener('message', event => {
  if (event.data?.type !== 'prepare-game' || !event.source) return;
  event.waitUntil((async () => {
    let ok = false;
    try {
      const cache = await caches.open(CACHE);
      const entry = cacheKey(event.source.url);
      if (!entry || !entry.endsWith('/')) return;
      const keys = new Set([entry, ...event.data.urls.map(cacheKey).filter(Boolean)]);
      const missing = [];
      await Promise.all([...keys].map(async key => {
        if (!await cache.match(key)) missing.push(new Request(key, {cache:'force-cache'}));
      }));
      if (missing.length) await cache.addAll(missing);
      // 從子頁直接安裝時，主畫面捷徑仍會開網站根目錄。保留已備妥的遊戲入口。
      if (entry !== SCOPE) {
        const start = new URL(entry);
        const edition = new URL(event.source.url).searchParams.get('game');
        if (edition) start.searchParams.set('game', edition);
        await cache.put(OFFLINE_START, Response.redirect(start.href));
      }
      ok = true;
    } catch {
      // 儲存空間不足或下載失敗時，遊戲仍可在線上執行。
    }
    event.source.postMessage({type:'game-prepared', ok});
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const key = cacheKey(request.url);
  if (!key) return;
  event.respondWith(serve(request, key));
});

async function serve(request, key) {
  const cache = await caches.open(CACHE).catch(() => null);
  if (!cache) return fetch(request);
  if (IMAGE.test(new URL(key).pathname)) {
    const image = await cache.match(key);
    if (image) return image;
  }
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    if (request.mode === 'navigate' && request.url === SCOPE) {
      const start = await cache.match(OFFLINE_START);
      if (start) return start;
    }
    throw error;
  }
  if (response.ok) await cache.put(key, response.clone()).catch(() => {});
  return response;
}
