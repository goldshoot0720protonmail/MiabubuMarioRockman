// Miabubu 外殼腳本 —— 網頁與 Avalonia 桌面外殼共用同一份。
//   * 瀏覽器（http/https）：手把支援、P 鍵暫停、遊戲頁的全螢幕與快捷鍵維持原生行為。
//   * 桌面外殼（file://，由 Avalonia 注入）：額外把全螢幕與快捷鍵轉給原生視窗。
// 頁面若沒有 invokeCSharpAction（瀏覽器），所有送給原生端的訊息都會被忽略。
(() => {
  try {
    const bridge = typeof invokeCSharpAction === 'function';
    const existing = window.__arcadeShell;
    if (existing) {
      // 頁面自己載入的那一份若已經是原生模式（或仍在純瀏覽器環境），就不重來。
      // 若原生橋接是後來才出現的（桌面外殼注入），就讓舊實例失效並重新初始化成原生模式。
      if (existing.hosted || !bridge) return;
      try {
        existing.setGamepad(false, { silent: true });
        existing.setRemap(null);
      } catch (e) { /* 舊實例收尾失敗不影響新的 */ }
    }

    const hosted = bridge;
    const shell = (window.__arcadeShell = { version: 2, hosted });
    // 重新初始化後，舊實例的所有進入點都必須失效，否則會出現兩套手把輪詢同時送鍵。
    const active = () => window.__arcadeShell === shell;
    const send = (payload) => {
      if (!hosted) return;
      try { invokeCSharpAction(JSON.stringify(payload)); } catch (e) { /* 原生端不在就忽略 */ }
    };
    const game = document.getElementById('cab')?.dataset?.game === 'ninja' || /\/ninja\//i.test(location.pathname) ? 'ninja' :
      document.getElementById('cab')?.dataset?.game === 'rockman2' || /\/rockman2\//i.test(location.pathname) ? 'rockman2' :
      /\/rockman\//i.test(location.pathname) ? 'rockman' : 'mario';
    shell.game = game;
    shell.stats = { keydown: 0, keyup: 0, activate: 0 };
    shell.state = { gamepad: false, remap: false, fullscreen: false };

    const $ = (id) => document.getElementById(id);
    const shown = (el) => !!el && !el.hidden;

    // ───────── 1. 全螢幕橋接（只有桌面外殼需要） ─────────
    // 瀏覽器本來就有 requestFullscreen，覆寫它會把網頁版全螢幕弄壞，所以只在原生外殼裡安裝。
    let fsElement = null;
    const fireFullscreenChange = () => document.dispatchEvent(new Event('fullscreenchange'));
    const defineGetter = (target, name, getter) => {
      try { Object.defineProperty(target, name, { configurable: true, get: getter }); } catch (e) { /* 已經有不可設定的屬性就算了 */ }
    };
    if (hosted) {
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
    }

    // 原生端狀態改變時（選單、系統 Esc 離開全螢幕）同步回頁面。
    shell.syncFullscreen = (on) => {
      if (!active()) return;
      on = !!on;
      shell.state.fullscreen = on;
      if (!hosted) return;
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
      if (!active()) return;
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

    const overlayOn = () => shown($('overlay')) || shown($('story'));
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
      if (shown($('story'))) return click($('story-next'));
      if (overlayOn()) return click($('action')) || click($('resume'));
      if (game === 'mario') {
        if (!shown($('cover'))) return false;
        dispatchKey('keydown', 'Enter');
        dispatchKey('keyup', 'Enter');
        return true;
      }
      if (game === 'rockman2' && shown($('menu'))) return click($('play'));
      if (game === 'ninja') {
        if (shown($('title'))) return click($('cab').classList.contains('duo') ? $('duo') : $('play'));
        if (shown($('menu'))) return click($('fight'));
      }
      if (shown($('title'))) return click($('play'));
      if (shown($('menu'))) {
        const active = document.activeElement;
        if (active && active.closest && active.closest('#stages')) return click(active);
        return click(document.querySelector('#stages button:not([disabled])'));
      }
      return false;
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
        start: button(9),
      };
    };
    const want = new Set();
    const collectGameplayKeys = (s, second) => {
      if (second) {
        if (s.left) want.add('KeyA');
        if (s.right) want.add('KeyD');
        if (s.up) want.add('KeyW');
        if (s.down) want.add('KeyS');
        if ((s.a && !s.confirming) || s.b) want.add('KeyG');
        if (s.x) want.add('KeyF');
        if (s.y) want.add('KeyH');
        if (s.rb || s.rt) want.add('KeyR');
        if (s.lb || s.lt) want.add('KeyT');
        return;
      }
      if (s.left) want.add('ArrowLeft');
      if (s.right) want.add('ArrowRight');
      if (s.up) want.add('ArrowUp');
      if (s.down) want.add('ArrowDown');
      if ((s.a && !s.confirming) || s.b) want.add('Space');
      if (game === 'mario') {
        if (s.x || s.y || s.rb || s.rt) want.add('ShiftLeft');
      } else {
        if (s.x || (s.y && game !== 'ninja' && game !== 'rockman2')) want.add('KeyX');
        if (s.y && (game === 'ninja' || game === 'rockman2')) want.add('KeyC');
        if (s.rb || s.rt) want.add('KeyE');
        if (s.lb || s.lt) want.add('KeyQ');
      }
    };

    const held = new Set();
    const previous = new Map();
    const releaseAll = () => {
      for (const code of held) dispatchKey('keyup', code);
      held.clear();
    };
    let focused = document.hasFocus();
    const canPoll = () => active() && shell.state.gamepad && focused && !document.hidden;
    const poll = () => {
      let pads;
      try { pads = navigator.getGamepads?.(); } catch { /* 瀏覽器可能禁止手把存取 */ }
      for (const index of previous.keys()) {
        if (!pads?.[index] || pads[index].connected === false) previous.delete(index);
      }
      if (!pads?.length) return releaseAll();
      const settingsOpen = $('preferences')?.open || $('restore')?.open;
      const menu = settingsOpen || inMenu();
      let pause = false, confirm = false, move, count = 0;
      const duo = game === 'ninja' && $('cab').classList.contains('duo');
      want.clear();
      for (const pad of pads) {
        if (!pad || pad.connected === false) continue;
        const second = duo && count === 1;
        count++;
        if (duo && count > 2) continue;
        const now = readPad(pad);
        const before = previous.get(pad.index) || {};
        // 一次按壓只能確認或跳躍。切換畫面後等 A 放開才重新接受跳躍。
        now.confirming = now.a && (menu || !!before.confirming);
        previous.set(pad.index, now);
        if (settingsOpen) continue;
        if (now.start && !before.start) pause = true;
        if (menu) {
          if (now.a && !before.a) confirm = true;
          if (now.left && !before.left) move = second ? 'KeyA' : 'ArrowLeft';
          if (now.right && !before.right) move = second ? 'KeyD' : 'ArrowRight';
          if (now.up && !before.up) move = second ? 'KeyW' : 'ArrowUp';
          if (now.down && !before.down) move = second ? 'KeyS' : 'ArrowDown';
        } else {
          collectGameplayKeys(now, second);
        }
      }
      // 先讀完所有手把再切換畫面，同一幀只會執行一次選單操作。
      if (pause || menu) {
        releaseAll();
        if (pause) {
          dispatchKey('keydown', 'Escape');
          dispatchKey('keyup', 'Escape');
        } else if (confirm) activate();
        else if (move && (game === 'ninja' || ((game === 'rockman' || game === 'rockman2') && shown($('menu'))))) {
          dispatchKey('keydown', move);
          dispatchKey('keyup', move);
        }
        return;
      }
      if (want.size) focusCanvas();
      for (const code of held) if (!want.has(code)) { dispatchKey('keyup', code); held.delete(code); }
      for (const code of want) if (!held.has(code)) { dispatchKey('keydown', code); held.add(code); }
    };

    let scheduled = false;
    // 輪詢一定要有保護：一次例外就會讓手把功能永久停擺，使用者只會覺得「手把壞了」。
    const safePoll = () => {
      if (!canPoll()) return;
      try {
        poll();
      } catch (error) {
        releaseAll();
        send({ type: 'error', message: '手把輪詢失敗：' + String((error && error.message) || error) });
      }
    };
    const wakePad = () => {
      if (scheduled || !canPoll() || !navigator.getGamepads) return;
      scheduled = true;
      requestAnimationFrame(loop);
    };
    const loop = () => {
      scheduled = false;
      safePoll();
      // 最後一支手把斷線後，等下一次連線通知再開始輪詢。
      if (previous.size) wakePad();
    };
    shell.poll = safePoll;

    const padToggle = $('gamepad');
    const store = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* 無痕模式等情況 */ } };
    const load = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    shell.setGamepad = (on, options) => {
      if (!active()) return;
      on = !!on;
      shell.state.gamepad = on;
      if (padToggle && padToggle.checked !== on) padToggle.checked = on;
      if (on) wakePad();
      else { releaseAll(); previous.clear(); }
      if (options && options.silent) return;
      if (hosted) send({ type: 'gamepad', on });
      else store('miabubu.gamepad', on ? 'on' : 'off');
    };
    if (padToggle) {
      padToggle.addEventListener('change', () => shell.setGamepad(padToggle.checked));
    }
    window.addEventListener('gamepadconnected', wakePad);
    window.addEventListener('gamepaddisconnected', ({ gamepad }) => {
      // 編號可能在下一幀前重用，斷線時就清掉這支手把的長按紀錄。
      if (!active() || !previous.delete(gamepad.index)) return;
      if (!previous.size) releaseAll();
    });
    window.addEventListener('blur', () => { focused = false; releaseAll(); });
    window.addEventListener('focus', () => { focused = true; wakePad(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAll();
      else wakePad();
    });

    // ───────── 4. 外殼快捷鍵轉發（只有桌面外殼需要） ─────────
    // Windows／Linux 的 WebView 會吃掉 Ctrl 組合鍵，所以由頁面轉發給原生端；
    // 瀏覽器不能攔截這些組合鍵（Ctrl+R 重新整理、Ctrl+F 尋找都要留給使用者）。
    if (hosted) {
      const shortcuts = {
        Digit1: 'mario', Digit2: 'rockman', Digit3: 'ninja', Digit4: 'rockman2', KeyR: 'reload', Comma: 'settings',
        KeyF: 'fullscreen', KeyG: 'gamepad', KeyQ: 'quit', F11: 'fullscreen',
      };
      window.addEventListener('keydown', (e) => {
        if (e.altKey || !(e.metaKey || e.ctrlKey)) return;
        const name = shortcuts[e.code];
        if (!name) return;
        e.preventDefault();
        send({ type: 'shortcut', name });
      }, true);
    }

    // ───────── 5. 原生端 API ─────────
    shell.configure = (cfg) => {
      if (!active() || !cfg) return;
      if ('gamepad' in cfg) shell.setGamepad(cfg.gamepad, { silent: true });
      if ('remap' in cfg) shell.setRemap(cfg.remap);
      if ('fullscreen' in cfg) shell.syncFullscreen(cfg.fullscreen);
    };
    shell.status = () => JSON.stringify({
      game,
      hosted,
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

    // ───────── 6. 預設值 ─────────
    if (hosted) {
      // 原生端注入後會立刻用 configure 覆寫，這裡只是先給合理的初值。
      shell.setGamepad(true, { silent: true });
    } else {
      // 瀏覽器：P 一律可以暫停（iOS 全螢幕沒有 Esc）；手把開關記在 localStorage。
      shell.setRemap({ KeyP: { code: 'Escape', key: 'Escape' } });
      shell.setGamepad(load('miabubu.gamepad') !== 'off', { silent: true });
    }

    send({ type: 'ready', game, title: document.title });
  } catch (error) {
    try { invokeCSharpAction(JSON.stringify({ type: 'error', message: String((error && error.stack) || error) })); } catch (e) { /* 忽略 */ }
  }
})();
