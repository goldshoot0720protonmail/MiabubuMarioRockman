// Miabubu Arcade 的 Service Worker：讓遊戲可以離線遊玩。
// 策略：文件／腳本／樣式走「網路優先、快取備援」（避免改版後拿到舊檔），
//       圖片走「快取優先」（載入快、數量多）。快取名稱帶版本，換版時自動清掉舊的。
const VERSION = 'v1';
const CACHE = `miabubu-${VERSION}`;
const IMAGE = /\.(png|jpe?g|gif|webp|svg|ico)$/i;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (IMAGE.test(url.pathname)) event.respondWith(cacheFirst(request));
  else event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      // 離線時直接打開過的網址若沒有快取，退回網站首頁。
      const home = await cache.match(new URL('./', self.registration.scope).href);
      if (home) return home;
    }
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}
