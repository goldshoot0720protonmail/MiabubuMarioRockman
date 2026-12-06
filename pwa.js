// PWA 註冊。桌面外殼以 file:// 載入頁面，Service Worker 不適用，所以直接略過。
// 註冊範圍由腳本標籤上的 data-root 指定：瑪利歐頁用 "./"，洛克人頁用 "../"，
// 這樣從子資料夾或 GitHub Pages 之類的子路徑部署都能涵蓋整個遊戲。
(() => {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;

  const root = (document.currentScript && document.currentScript.dataset.root) || './';
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(root + 'sw.js', { scope: root }).catch(() => {
      // 註冊失敗（例如不支援的環境）不影響遊戲本身。
    });
  });
})();
