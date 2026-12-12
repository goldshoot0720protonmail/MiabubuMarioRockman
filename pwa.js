// 桌面 WebView 與單檔版使用本機資源，不需要 Service Worker。
(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const scope = new URL(document.currentScript.dataset.root || './', location.href);
  const game = document.querySelector('[data-game]')?.dataset.game;
  const status = document.getElementById('offline-status');
  function report(state, message) {
    if (!status) return;
    status.hidden = false;
    status.dataset.state = state;
    status.querySelector('span').textContent = message;
  }
  const failed = () => report('error', '請連線後重新載入');

  // 第一次開啟時，註冊前的文件、腳本、樣式和圖片都還沒經過 Service Worker。
  // 只補這一款遊戲的資源，角色切換和地圖連結也要能在離線時使用。
  function prepare(worker) {
    const urls = performance.getEntriesByType('resource').map(entry => entry.name);
    for (const link of document.querySelectorAll('link[href]')) urls.push(link.href);
    const sprites = game === 'rockman2' ? 'rockman' : game;
    if (sprites === 'mario' || sprites === 'rockman') {
      for (const character of ArcadeCharacters.list) urls.push(new URL(character[sprites], scope).href);
    }
    const map = document.getElementById('map-link');
    if (map) urls.push(map.href);
    worker.postMessage({ type: 'prepare-game', urls });
  }

  navigator.serviceWorker.addEventListener('message', ({data}) => {
    if (data?.type !== 'game-prepared') return;
    if (data.ok) report('ready', game === 'rockman2' ? '本篇章已就緒' : '本款已就緒');
    else failed();
  });
  window.addEventListener('load', async () => {
    report('pending', '準備中…');
    try {
      await navigator.serviceWorker.register(new URL('sw.js', scope), {scope});
      const registration = await navigator.serviceWorker.ready;
      prepare(registration.active);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (navigator.serviceWorker.controller) prepare(navigator.serviceWorker.controller);
      });
    } catch {
      failed();
    }
  }, {once:true});
})();
