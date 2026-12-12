// 播放器：解碼 CodeAudio，讓聲音和 SMIL 時間軸一起從 0 秒開始。
(() => {
  const svg = document.documentElement;
  const DURATION = 4.4;
  const hint = document.getElementById("hint");
  const hintText = document.getElementById("hint-text");
  let context = null, buffer = null, source = null, endTimer = 0;

  const showHint = text => { hintText.textContent = text; hint.removeAttribute("display"); };
  const hideHint = () => hint.setAttribute("display", "none");

  function prepareAudio() {
    const track = document.getElementsByTagNameNS(CodeAudio.NS, "audio")[0];
    const decoded = CodeAudio.decode(track);
    const samples = CodeAudio.limit(decoded);
    context = new AudioContext();
    buffer = context.createBuffer(1, samples.length, decoded.rate);
    buffer.copyToChannel(samples, 0);
  }

  function play(withSound) {
    clearTimeout(endTimer);
    if (source) { source.stop(); source = null; }
    svg.setCurrentTime(0);
    svg.unpauseAnimations();
    if (!withSound) return showHint("點一下畫面播放聲音");
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    hideHint();
    endTimer = setTimeout(() => showHint("點一下重播"), DURATION * 1000 + 200);
  }

  // 截圖與逐格輸出用：停在第 t 秒
  function seek(t) {
    clearTimeout(endTimer);
    hideHint();
    svg.pauseAnimations();
    svg.setCurrentTime(t);
  }

  svg.addEventListener("click", async () => {
    if (!context) return play(false);
    await context.resume();
    play(true);
  });

  try { prepareAudio(); } catch (error) { console.error("CodeAudio 解碼失敗", error); }
  play(Boolean(context) && context.state === "running");
  window.teaScene = { play, seek };
})();
