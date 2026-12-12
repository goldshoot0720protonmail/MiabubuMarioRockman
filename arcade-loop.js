'use strict';

// 兩款遊戲和錄製路線都用 120 Hz 更新。畫面更新較快時，沒有新狀態就不重畫。
function createArcadeLoop({ step, draw, running }) {
  const tick = 1 / 120;
  let request = null;
  let previous = null;
  let elapsed = 0;

  function frame(now) {
    request = null;
    if (document.hidden) return;
    const first = previous === null;
    if (!first) elapsed += Math.min(0.08, (now - previous) / 1000);
    previous = now;
    // 關卡也可能在兩幀之間結束，仍要呈現結算畫面。
    if (first || !running() || elapsed >= tick) {
      while (elapsed >= tick && running()) {
        step(tick);
        elapsed -= tick;
      }
      draw();
    }
    // draw 可能直接換關，新的關卡已經自行排程。
    if (request === null && running()) request = requestAnimationFrame(frame);
  }

  function wake() {
    if (request !== null || document.hidden || !running()) return;
    previous = null;
    elapsed = 0;
    request = requestAnimationFrame(frame);
  }
  function stop() {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
  }
  return { wake, stop };
}
