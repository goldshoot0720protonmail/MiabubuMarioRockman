// MiabubuArcade 外殼腳本 —— 由 Avalonia 外殼注入每一個遊戲頁面。
// 任務：
//   1. 把頁面的全螢幕請求轉給原生視窗（WKWebView 沒有 requestFullscreen）。
//   2. 鍵盤重新綁定：改寫 KeyboardEvent 的 code / key 存取子，遊戲邏輯不必修改。
//   3. 手把：輪詢 Gamepad API，合成鍵盤事件餵給遊戲。
//   4. 與原生端雙向訊息（invokeCSharpAction / InvokeScript）。
(() => {
  try {
    if (window.__arcadeShell) return;
    const shell = (window.__arcadeShell = { version: 1 });
    const send = (payload) => {
      try { invokeCSharpAction(JSON.stringify(payload)); } catch (e) { /* 原生端不在就忽略 */ }
    };
    const game = /\/rockman\//i.test(location.pathname) ? 'rockman' : 'mario';
    shell.game = game;
    shell.stats = { keydown: 0, keyup: 0, activate: 0 };
    shell.state = { gamepad: false, remap: false, fullscreen: false };

    const $ = (id) => document.getElementById(id);
    const shown = (el) => !!el && !el.hidden;

    // ───────── 1. 原生全螢幕橋接 ─────────
    let fsElement = null;
    const fireFullscreenChange = () => document.dispatchEvent(new Event('fullscreenchange'));
    const defineGetter = (target, name, getter) => {
      try { Object.defineProperty(target, name, { configurable: true, get: getter }); } catch (e) { /* 已經有不可設定的屬性就算了 */ }
    };
    defineGetter(document, 'fullscreenElement', () => fsElement);
    defineGetter(document, 'fullscreenEnabled', () => true);

    Element.prototype.requestFullscreen = function () {
      fsElement = this;
      shell.state.fullscreen = true;
      send({ type: 'fullscreen', on: true });
      fireFullscreenChange();
      return Promise.resolve();
    };
    Element.prototype.webkitRequestFullscreen = Element.prototype.requestFullscreen;
    document.exitFullscreen = function () {
      if (!fsElement) return Promise.resolve();
      fsElement = null;
      shell.state.fullscreen = false;
      send({ type: 'fullscreen', on: false });
      fireFullscreenChange();
      return Promise.resolve();
    };
    // 洛克人頁面在 fullscreenEnabled 為 false 時會把全螢幕按鈕藏起來，原生端一定做得到全螢幕，所以打開它。
    const fullButton = $('full');
    if (fullButton) fullButton.hidden = false;

    // 原生端狀態改變時（選單、系統 Esc 離開全螢幕）同步回頁面。
    shell.syncFullscreen = (on) => {
      on = !!on;
      shell.state.fullscreen = on;
      if (!!fsElement === on) return;
      fsElement = on ? ($('machine') || $('cab') || document.documentElement) : null;
      fireFullscreenChange();
    };

    // ───────── 2. 鍵盤重新綁定 ─────────
    const codeDesc = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, 'code');
    const keyDesc = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, 'key');
    const rawCode = (ev) => (codeDesc && codeDesc.get ? codeDesc.get.call(ev) : ev.code);
    const rawKey = (ev) => (keyDesc && keyDesc.get ? keyDesc.get.call(ev) : ev.key);
    const typing = (ev) => {
      const t = ev.target;
      return t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;
    };
    let remap = null;
    if (codeDesc && codeDesc.get) {
      Object.defineProperty(KeyboardEvent.prototype, 'code', {
        configurable: true,
        get() {
          const raw = rawCode(this);
          if (!remap || this.__arcadeRaw || typing(this)) return raw;
          const hit = remap[raw];
          return hit ? hit.code : raw;
        },
      });
    }
    if (keyDesc && keyDesc.get) {
      Object.defineProperty(KeyboardEvent.prototype, 'key', {
        configurable: true,
        get() {
          const raw = rawKey(this);
          if (!remap || this.__arcadeRaw || typing(this)) return raw;
          const hit = remap[rawCode(this)];
          return hit ? hit.key : raw;
        },
      });
    }
    shell.setRemap = (table) => {
      remap = table && Object.keys(table).length ? table : null;
      shell.state.remap = !!remap;
    };

    // ───────── 3. 手把 ─────────
    const keyOf = (code) => {
      if (code === 'Space') return ' ';
      if (/^Key[A-Z]$/.test(code)) return code[3].toLowerCase();
      if (/^Digit\d$/.test(code)) return code.slice(5);
      if (code.startsWith('Shift')) return 'Shift';
      if (code.startsWith('Control')) return 'Control';
      if (code.startsWith('Alt')) return 'Alt';
      return code;
    };
    const dispatchKey = (type, code) => {
      const key = keyOf(code);
      const ev = new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true, composed: true });
      // 合成事件已經是最終鍵碼，不能再被重新綁定表改寫一次。
      Object.defineProperty(ev, '__arcadeRaw', { value: true });
      Object.defineProperty(ev, 'code', { value: code, configurable: true });
      Object.defineProperty(ev, 'key', { value: key, configurable: true });
      (document.body || document.documentElement).dispatchEvent(ev);
      shell.stats[type] = (shell.stats[type] || 0) + 1;
    };

    const overlayOn = () => shown($('overlay'));
    const inPlay = () => {
      if (overlayOn()) return false;
      if (game === 'mario') { const cover = $('cover'); return !!cover && cover.hidden; }
      return shown($('arena')) && !shown($('title')) && !shown($('menu'));
    };
    const inMenu = () => {
      if (overlayOn()) return true;
      if (game === 'mario') return shown($('cover'));
      return shown($('title')) || shown($('menu'));
    };
    const focusCanvas = () => {
      const canvas = $('screen');
      if (!canvas || document.activeElement === canvas || !inPlay()) return;
      try { canvas.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
    };

    const activate = () => {
      const click = (el) => {
        if (!el || el.disabled) return false;
        el.click();
        shell.stats.activate++;
        return true;
      };
      if (overlayOn()) return click($('action')) || click($('resume'));
      if (game === 'mario') {
        if (!shown($('cover'))) return false;
        dispatchKey('keydown', 'Enter');
        dispatchKey('keyup', 'Enter');
        return true;
      }
      if (shown($('title'))) return click($('play'));
      if (shown($('menu'))) {
        const active = document.activeElement;
        if (active && active.closest && active.closest('#stages')) return click(active);
        return click(document.querySelector('#stages button:not([disabled])'));
      }
      return false;
    };
    const moveFocus = (delta) => {
      const items = [...document.querySelectorAll('#stages button')].filter((b) => !b.disabled);
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const next = items[Math.max(0, Math.min(items.length - 1, index < 0 ? 0 : index + delta))];
      try { next.focus(); next.scrollIntoView({ block: 'nearest' }); } catch (e) { /* 忽略 */ }
    };

    const DEADZONE = 0.45;
    const readPad = (pad) => {
      const button = (i) => { const b = pad.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      return {
        left: button(14) || ax < -DEADZONE,
        right: button(15) || ax > DEADZONE,
        up: button(12) || ay < -DEADZONE,
        down: button(13) || ay > DEADZONE,
        a: button(0), b: button(1), x: button(2), y: button(3),
        lb: button(4), rb: button(5), lt: button(6), rt: button(7),
        back: button(8), start: button(9),
      };
    };
    const gameplayCodes = (s) => {
      const out = [];
      if (s.left) out.push('ArrowLeft');
      if (s.right) out.push('ArrowRight');
      if (s.up) out.push('ArrowUp');
      if (s.down) out.push('ArrowDown');
      if (s.a || s.b) out.push('Space');
      if (game === 'mario') {
        if (s.x || s.y || s.rb || s.rt) out.push('ShiftLeft');
      } else {
        if (s.x || s.y) out.push('KeyX');
        if (s.rb || s.rt) out.push('KeyE');
        if (s.lb || s.lt) out.push('KeyQ');
      }
      if (s.start) out.push('Escape');
      return out;
    };

    const held = new Set();
    const previous = new Map();
    const releaseAll = () => {
      for (const code of [...held]) dispatchKey('keyup', code);
      held.clear();
    };
    const poll = () => {
      if (!shell.state.gamepad) { if (held.size) releaseAll(); return; }
      let pads = [];
      try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : []; } catch (e) { pads = []; }
      const menu = inMenu();
      const want = new Set();
      for (const pad of pads) {
        if (!pad || pad.connected === false) continue;
        const now = readPad(pad);
        const before = previous.get(pad.index) || {};
        previous.set(pad.index, now);
        if (menu) {
          // 選單／對話框：A 確認、Start 當作 Esc、洛克人選關可用方向鍵移動焦點。
          if (now.a && !before.a) activate();
          if (now.start && !before.start) { dispatchKey('keydown', 'Escape'); dispatchKey('keyup', 'Escape'); }
          if (game === 'rockman' && shown($('menu'))) {
            if ((now.left && !before.left) || (now.up && !before.up)) moveFocus(-1);
            if ((now.right && !before.right) || (now.down && !before.down)) moveFocus(1);
          }
          continue;
        }
        for (const code of gameplayCodes(now)) want.add(code);
      }
      if (want.size) focusCanvas();
      for (const code of [...held]) if (!want.has(code)) { dispatchKey('keyup', code); held.delete(code); }
      for (const code of want) if (!held.has(code)) { dispatchKey('keydown', code); held.add(code); }
    };
    let looping = false;
    // 輪詢一定要有保護：一次例外就會讓手把功能永久停擺，使用者只會覺得「手把壞了」。
    const safePoll = () => {
      try {
        poll();
      } catch (error) {
        send({ type: 'error', message: '手把輪詢失敗：' + String((error && error.message) || error) });
      }
    };
    const loop = () => {
      safePoll();
      if (shell.state.gamepad) requestAnimationFrame(loop);
      else looping = false;
    };
    shell.poll = safePoll;
    shell.setGamepad = (on) => {
      shell.state.gamepad = !!on;
      if (on && !looping) { looping = true; requestAnimationFrame(loop); }
      if (!on) releaseAll();
    };
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

    // ───────── 4. 外殼快捷鍵轉發 ─────────
    // Windows／Linux 的 WebView 會吃掉 Ctrl 組合鍵，所以由頁面轉發給原生端；
    // macOS 由系統選單的 key equivalent 處理，兩邊都到時原生端會去重。
    const shortcuts = {
      Digit1: 'mario', Digit2: 'rockman', KeyR: 'reload', Comma: 'settings',
      KeyF: 'fullscreen', KeyG: 'gamepad', KeyQ: 'quit', F11: 'fullscreen',
    };
    window.addEventListener('keydown', (e) => {
      if (e.altKey || !(e.metaKey || e.ctrlKey)) return;
      const name = shortcuts[e.code];
      if (!name) return;
      e.preventDefault();
      send({ type: 'shortcut', name });
    }, true);

    // ───────── 5. 原生端 API ─────────
    shell.configure = (cfg) => {
      if (!cfg) return;
      if ('gamepad' in cfg) shell.setGamepad(cfg.gamepad);
      if ('remap' in cfg) shell.setRemap(cfg.remap);
      if ('fullscreen' in cfg) shell.syncFullscreen(cfg.fullscreen);
    };
    shell.status = () => JSON.stringify({
      game,
      href: location.href,
      title: document.title,
      focus: document.hasFocus(),
      gamepad: shell.state.gamepad,
      remap: !!remap,
      fullscreen: shell.state.fullscreen,
      inPlay: inPlay(),
      inMenu: inMenu(),
      stats: shell.stats,
    });
    shell.ping = () => 'pong';

    send({ type: 'ready', game, title: document.title });
  } catch (error) {
    try { invokeCSharpAction(JSON.stringify({ type: 'error', message: String((error && error.stack) || error) })); } catch (e) { /* 忽略 */ }
  }
})();
