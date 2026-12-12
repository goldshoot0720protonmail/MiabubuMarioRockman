'use strict';

// 每一個鍵盤鍵、手把鍵、觸控點各自持有動作。最後一個來源放開才結束長按。
function bindArcadeInput({ game, screen, keys, commands = {}, tapFrames, shortMoveFrames = 0 }) {
  const buttons = [...document.querySelectorAll('button[data-key]')];
  const launch = document.querySelector('.launch');
  const pause = document.getElementById('pause');
  const preferences = document.getElementById('preferences');
  const sources = new Map();
  const held = new Set();
  const pending = new Set();
  const taps = new Map();
  const opposite = { left:'right', right:'left', up:'down', down:'up' };
  const buttonKey = button => button.dataset.key === 'switch' ? 'next' : button.dataset.key;

  function mark(key, down) {
    for (const button of buttons) {
      if (buttonKey(button) === key) button.classList.toggle('pressed', down);
    }
  }
  function press(id, key) {
    if (sources.has(id)) return;
    sources.set(id, key);
    if (held.has(key)) return;
    held.add(key);
    mark(key, true);
    if (commands[key]) return commands[key]();
    if (opposite[key]) taps.delete(opposite[key]);
    pending.add(key);
  }
  function release(id, cancelled = false) {
    const key = sources.get(id);
    if (!sources.delete(id)) return;
    for (const other of sources.values()) if (key === other) return;
    held.delete(key);
    mark(key, false);
    if (cancelled) {
      taps.delete(key);
      pending.delete(key);
    }
  }
  function clear() {
    for (const key of held) mark(key, false);
    sources.clear();
    held.clear();
    pending.clear();
    taps.clear();
  }
  const down = key => held.has(key) || pending.has(key) || taps.has(key);
  function read() {
    // 兩次更新之間按下又放開的方向鍵仍要能移動一小步。
    if (shortMoveFrames && pending.size && !held.has('left') && !held.has('right')) {
      for (const key of ['left', 'right']) {
        if (pending.has(key) && !taps.has(key)) taps.set(key, shortMoveFrames);
      }
    }
    const state = {
      left:down('left'), right:down('right'), up:down('up'), down:down('down'),
      jump:down('jump'), jumpPressed:pending.has('jump'), run:down('run'), runPressed:pending.has('run'), fire:down('fire'),
    };
    pending.clear();
    for (const [key, frames] of taps) {
      if (frames > 1) taps.set(key, frames - 1);
      else taps.delete(key);
    }
    return state;
  }

  function codeOf(event) {
    if (event.code && event.code !== 'Unidentified') return event.code;
    if (event.key === ' ') return 'Space';
    if (event.key === 'Shift') return 'ShiftLeft';
    return /^[a-z]$/i.test(event.key) ? 'Key' + event.key.toUpperCase() : event.key;
  }
  const sourceId = event => (event.__arcadeRaw ? 'pad:' : 'key:') + codeOf(event);
  function keydown(event) {
    const target = event.target;
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing ||
        preferences?.open || target instanceof HTMLSelectElement || target.isContentEditable) return;
    const code = codeOf(event);
    if (target instanceof HTMLInputElement && !(code === 'Enter' && target.type === 'radio')) return;
    if (code === 'Escape' && !pause.hidden) {
      event.preventDefault();
      if (!event.repeat) pause.click();
      return;
    }
    if (!event.__arcadeRaw && (code === 'Enter' || code === 'Space') && target.closest?.('button,a')) return;
    if (code === 'Enter' && game.mode === 'title') {
      event.preventDefault();
      if (!event.repeat) launch.click();
      return;
    }
    if (game.mode !== 'play' || !Object.hasOwn(keys, code)) return;
    event.preventDefault();
    if (!event.repeat) press(sourceId(event), keys[code]);
  }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('keyup', event => release(sourceId(event)), true);

  function focus() {
    if (game.mode === 'play') screen.focus({preventScroll:true});
  }
  screen.addEventListener('pointerdown', focus);
  // 捕捉指標後事件仍會送到起始按鍵，換方向時以拇指當下的位置為準。
  document.querySelector('.handheld .directions')?.addEventListener('pointermove', event => {
    const id = event.pointerId, previous = sources.get(id);
    if (!previous || event.pointerType === 'mouse') return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('button[data-key]');
    if (!target || target.parentElement !== event.currentTarget || target.disabled) return;
    const key = buttonKey(target);
    if (key === previous) return;
    release(id, true);
    press(id, key);
    taps.set(key, tapFrames);
  });
  for (const button of buttons) {
    const key = buttonKey(button);
    button.addEventListener('pointerdown', event => {
      if (game.mode !== 'play' || event.button !== 0) return;
      event.preventDefault();
      focus();
      button.setPointerCapture(event.pointerId);
      press(event.pointerId, key);
      if (opposite[key]) taps.set(key, tapFrames);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => release(event.pointerId, type !== 'pointerup'));
    }
    // 鍵盤或輔助技術也能啟動按鈕。實體點擊已在 pointerdown 處理。
    button.addEventListener('click', event => {
      if (event.detail !== 0 || game.mode !== 'play') return;
      press(button, key);
      if (!commands[key]) taps.set(key, tapFrames);
      release(button);
    });
    button.addEventListener('contextmenu', event => event.preventDefault());
  }
  return { read, clear, focus, setEnabled(on) {
    for (const button of buttons) button.disabled = !on;
  } };
}
