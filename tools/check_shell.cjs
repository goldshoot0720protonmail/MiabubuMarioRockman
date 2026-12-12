'use strict';
// 外殼腳本（arcade-shell.js）的行為驗證，不需要瀏覽器。
// 重點在兩種模式不能互相污染：
//   * 瀏覽器：不得覆寫 requestFullscreen、不得攔截 Ctrl/Cmd 快捷鍵，但要有手把與 P 鍵暫停。
//   * 桌面外殼：全螢幕與快捷鍵要轉給原生端。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'arcade-shell.js'), 'utf8');

function makeElement(props = {}) {
  const listeners = {};
  const element = {
    hidden: false,
    disabled: false,
    checked: false,
    id: props.id || '',
    tagName: props.tagName || 'DIV',
    _listeners: listeners,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((f) => f !== fn); },
    click() { element._clicked = (element._clicked || 0) + 1; },
    focus() { context.document.activeElement = element; },
    scrollIntoView() {},
    closest() { return null; },
    ...props,
  };
  return element;
}

function makeTarget() {
  const listeners = {};
  return {
    _listeners: listeners,
    addEventListener(type, fn, capture) {
      const bucket = (listeners[type] ||= { capture: [], bubble: [] });
      (capture ? bucket.capture : bucket.bubble).push(fn);
    },
    removeEventListener() {},
  };
}

let context;

function build({ hosted, pathname = '/index.html' }) {
  const dispatched = [];
  const bridge = [];
  const nativeCalls = { fullscreen: 0, exit: 0 };

  class KeyboardEvent {
    constructor(type, init = {}) {
      this.type = type;
      this._code = init.code || '';
      this._key = init.key || '';
      this.bubbles = !!init.bubbles;
      this.cancelable = !!init.cancelable;
      this.composed = !!init.composed;
      this.defaultPrevented = false;
      this.target = null;
      this.ctrlKey = !!init.ctrlKey;
      this.metaKey = !!init.metaKey;
      this.altKey = !!init.altKey;
      this.repeat = !!init.repeat;
    }
    get code() { return this._code; }
    get key() { return this._key; }
    preventDefault() { this.defaultPrevented = true; }
  }

  class Event {
    constructor(type) { this.type = type; this.defaultPrevented = false; }
    preventDefault() { this.defaultPrevented = true; }
  }

  class Element {}
  const nativeRequest = function () { nativeCalls.fullscreen++; return Promise.resolve(); };
  const nativeExit = function () { nativeCalls.exit++; return Promise.resolve(); };
  Element.prototype.requestFullscreen = nativeRequest;
  Element.prototype.webkitRequestFullscreen = nativeRequest;

  class HTMLInputElement {}
  class HTMLSelectElement {}
  class HTMLTextAreaElement {}

  const elements = new Map();
  for (const id of ['overlay', 'cover', 'hud', 'screen', 'machine', 'cab', 'title', 'menu', 'arena', 'full', 'gamepad', 'action', 'resume', 'play', 'start']) {
    elements.set(id, makeElement({ id, tagName: id === 'gamepad' ? 'INPUT' : 'DIV' }));
  }
  // 瑪利歐進行中狀態：封面隱藏、對話框隱藏、HUD 顯示。
  elements.get('cover').hidden = true;
  elements.get('overlay').hidden = true;
  elements.get('hud').hidden = false;
  elements.get('full').hidden = true; // 洛克人頁面在沒有全螢幕 API 時會藏起來

  const windowTarget = makeTarget();
  const documentTarget = makeTarget();
  const body = makeElement({ tagName: 'BODY' });
  body.dispatchEvent = (event) => {
    dispatched.push(event);
    event.target = body;
    for (const fn of (windowTarget._listeners[event.type]?.capture || [])) fn(event);
    return !event.defaultPrevented;
  };
  const documentElement = makeElement({ tagName: 'HTML' });
  for (const element of [...elements.values(), body, documentElement]) Object.setPrototypeOf(element, Element.prototype);

  const document = {
    ...documentTarget,
    body,
    documentElement,
    activeElement: body,
    hidden: false,
    hasFocus: () => true,
    getElementById: (id) => elements.get(id) || null,
    querySelector: (selector) => (selector.includes('select') ? makeElement({ tagName: 'SELECT' }) : null),
    querySelectorAll: () => [],
    dispatchEvent: (event) => { dispatched.push(event); return true; },
    exitFullscreen: nativeExit,
  };

  const pad = {
    index: 0,
    connected: true,
    id: 'fake',
    mapping: 'standard',
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
  };

  const store = new Map();
  const frames = [];
  const sandbox = {
    window: null,
    document,
    location: { pathname, protocol: 'https:', href: 'https://example.test' + pathname },
    navigator: { getGamepads: () => [pad], userAgent: 'node' },
    KeyboardEvent,
    Event,
    Element,
    HTMLInputElement,
    HTMLSelectElement,
    HTMLTextAreaElement,
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
    },
    requestAnimationFrame(fn) { return frames.push(fn); },
    console,
    JSON,
    Object,
    Promise,
    Map,
    Set,
    Array,
    String,
    Math,
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = windowTarget.addEventListener;
  sandbox.window.removeEventListener = windowTarget.removeEventListener;
  if (hosted) sandbox.invokeCSharpAction = (body) => bridge.push(JSON.parse(body));

  context = vm.createContext(sandbox);
  function emit(type, data = {}) {
    const event = Object.assign(new Event(type), data);
    for (const fn of windowTarget._listeners[type]?.bubble || []) fn(event);
  }
  return { sandbox, elements, dispatched, bridge, nativeRequest, nativeExit, nativeCalls, pad, store, windowTarget, frames, emit };
}

function run() {
  vm.runInContext(source, context, { filename: 'arcade-shell.js' });
  return context.window.__arcadeShell;
}

// ───────── 瀏覽器模式 ─────────
{
  const env = build({ hosted: false });
  const shell = run();
  assert.equal(shell.hosted, false, '瀏覽器模式不應自稱為原生外殼');
  assert.equal(env.sandbox.Element.prototype.requestFullscreen, env.nativeRequest, '不得覆寫瀏覽器原生全螢幕');
  assert.equal(env.sandbox.document.exitFullscreen, env.nativeExit, '不得覆寫 document.exitFullscreen');
  assert.equal(env.sandbox.document.fullscreenElement, undefined, '不得偽造 fullscreenElement');
  assert.equal(env.elements.get('full').hidden, true, '不得強行打開被瀏覽器藏起來的全螢幕按鈕');
  assert.equal(env.bridge.length, 0, '瀏覽器不應送出任何原生訊息');

  // P 一律當作暫停（iOS 全螢幕沒有 Esc）。
  const p = new env.sandbox.KeyboardEvent('keydown', { code: 'KeyP', key: 'p' });
  assert.equal(p.code, 'Escape', 'P 應改寫成 Esc');
  assert.equal(p.key, 'Escape', 'key 屬性也要改寫');
  assert.equal(new env.sandbox.KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' }).code, 'ArrowLeft', '其他鍵不受影響');

  // 不得攔截瀏覽器快捷鍵（Ctrl+R 重新整理、Ctrl+F 尋找）。
  const reload = new env.sandbox.KeyboardEvent('keydown', { code: 'KeyR', key: 'r', ctrlKey: true, cancelable: true });
  for (const fn of env.windowTarget._listeners.keydown?.capture || []) fn(reload);
  assert.equal(reload.defaultPrevented, false, '瀏覽器模式不得 preventDefault Ctrl+R');

  // 手把：預設開啟，A 在進行中送出跳躍。
  assert.equal(shell.state.gamepad, true, '手把預設開啟');
  env.pad.buttons[0] = { pressed: true, value: 1 };
  shell.poll();
  const keys = env.dispatched.filter((event) => event.type === 'keydown').map((event) => event.code);
  assert.ok(keys.includes('Space'), '手把 A 應送出跳躍鍵');
  assert.equal(env.dispatched.find((event) => event.code === 'Space').code, 'Space', '合成事件不得再被改寫');

  // 頁面上的「手把」開關要能切換並記住。
  const toggle = env.elements.get('gamepad');
  toggle.checked = false;
  for (const fn of toggle._listeners.change || []) fn({});
  assert.equal(shell.state.gamepad, false, '關掉開關後手把停用');
  assert.equal(env.store.get('miabubu.gamepad'), 'off', '開關狀態寫進 localStorage');

  // 舊實例必須失效：再次執行不應重複初始化。
  const before = shell;
  run();
  assert.equal(context.window.__arcadeShell, before, '瀏覽器模式重複執行不應重建');
  console.log('PASS  瀏覽器模式：全螢幕與快捷鍵維持原生、手把與 P 鍵暫停可用');
}

// 確認、繼續都是一次性操作。跨過選單後，長按同一顆鍵不能再觸發動作。
for (const button of [9, 0]) {
  const env = build({ hosted: false });
  const shell = run();
  const overlay = env.elements.get('overlay');
  overlay.hidden = false;
  env.pad.buttons[button].pressed = true;
  shell.poll();
  if (button === 0) assert.equal(env.elements.get('action')._clicked, 1);
  else assert.equal(shell.stats.keydown, 1);
  overlay.hidden = true;
  const count = shell.stats.keydown;
  shell.poll();
  shell.poll();
  assert.equal(shell.stats.keydown, count, '長按確認或繼續不應立刻跳躍或再次暫停');
  env.pad.buttons[button].pressed = false;
  shell.poll();
  env.pad.buttons[button].pressed = true;
  shell.poll();
  assert.equal(shell.stats.keydown, count + 1, '放開再按應正常操作');
}

{
  const env = build({ hosted: false });
  const shell = run();
  env.pad.connected = false;
  env.frames.shift()();
  assert.equal(env.frames.length, 0, '沒有連接手把時不應逐幀輪詢');
  env.pad.connected = true;
  env.pad.axes[0] = 1;
  env.emit('gamepadconnected');
  env.emit('gamepadconnected');
  assert.equal(env.frames.length, 1, '同一畫面只需一次輪詢');
  env.frames.shift()();
  assert.equal(env.dispatched.at(-1).code, 'ArrowRight');
  env.emit('blur');
  assert.equal(env.dispatched.at(-1).type, 'keyup');
  env.frames.shift()();
  shell.poll();
  assert.equal(shell.stats.keydown, 1, '失焦後不可重新按下方向鍵');
  env.emit('focus');
  env.frames.shift()();
  assert.equal(shell.stats.keydown, 2, '回到遊戲後重新讀取手把');
  env.pad.connected = false;
  env.frames.shift()();
  assert.equal(shell.stats.keyup, 2, '斷線時放開方向鍵');
  assert.equal(env.frames.length, 0);
  console.log('PASS  手把長按、連線、失焦、恢復與斷線');
}

{
  const env = build({ hosted: false });
  const shell = run();
  env.pad.buttons[9].pressed = true;
  env.frames.shift()();
  assert.equal(shell.stats.keydown, 1);
  // 斷線與重連都在兩幀之間，瀏覽器能把相同的編號分給新手把。
  env.emit('gamepaddisconnected', {gamepad:env.pad});
  env.emit('gamepadconnected', {gamepad:env.pad});
  env.frames.shift()();
  assert.equal(shell.stats.keydown, 2, '重連後的第一次 Start 不應當成上一支手把的長按');
  assert.equal(env.frames.length, 1, '重新連線後仍只應有一個輪詢迴圈');
}

{
  const env = build({ hosted: false });
  const shell = run();
  const preferences = makeElement({ open: true });
  env.elements.set('preferences', preferences);
  env.elements.get('overlay').hidden = false;
  env.pad.buttons[0].pressed = true;
  shell.poll();
  assert.equal(shell.stats.activate, 0, '設定視窗開啟時不能按到下方的繼續按鈕');
  preferences.open = false;
  shell.poll();
  assert.equal(shell.stats.activate, 0, '離開設定時必須先放開確認鍵');
  env.pad.buttons[0].pressed = false;
  shell.poll();
  env.pad.buttons[0].pressed = true;
  shell.poll();
  assert.equal(shell.stats.activate, 1);
}

{
  const env = build({ hosted: false });
  const shell = run();
  const other = { ...env.pad, index: 1, buttons: env.pad.buttons.map(b => ({...b})) };
  env.sandbox.navigator.getGamepads = () => [env.pad, other];
  env.pad.buttons[9].pressed = other.buttons[9].pressed = true;
  shell.poll();
  assert.equal(shell.stats.keydown, 1, '兩支手把同時按 Start 只切換一次暫停');
  env.pad.buttons[9].pressed = other.buttons[9].pressed = false;
  env.elements.get('overlay').hidden = false;
  env.pad.buttons[0].pressed = other.buttons[0].pressed = true;
  shell.poll();
  assert.equal(shell.stats.activate, 1, '兩支手把同時確認只觸發一次按鈕');
}

// ───────── 桌面外殼模式 ─────────
{
  const env = build({ hosted: true });
  const shell = run();
  assert.equal(shell.hosted, true, '應偵測到原生橋接');
  assert.notEqual(env.sandbox.Element.prototype.requestFullscreen, env.nativeRequest, '原生外殼要接管全螢幕');
  assert.equal(env.elements.get('full').hidden, false, '原生外殼要把全螢幕按鈕打開');
  assert.ok(env.bridge.some((message) => message.type === 'ready'), '應送出 ready 訊息');

  const machine = env.elements.get('machine');
  machine.requestFullscreen();
  assert.ok(env.bridge.some((message) => message.type === 'fullscreen' && message.on === true), '全螢幕請求轉給原生端');
  assert.equal(env.sandbox.document.fullscreenElement, machine, '頁面應得知自己在全螢幕');
  assert.equal(env.nativeCalls.fullscreen, 0, '不得呼叫瀏覽器原生全螢幕');

  const reload = new env.sandbox.KeyboardEvent('keydown', { code: 'KeyR', key: 'r', ctrlKey: true, cancelable: true });
  for (const fn of env.windowTarget._listeners.keydown?.capture || []) fn(reload);
  assert.equal(reload.defaultPrevented, true, '原生外殼要攔截 Ctrl+R');
  assert.ok(env.bridge.some((message) => message.type === 'shortcut' && message.name === 'reload'), '快捷鍵轉發給原生端');

  shell.configure({ gamepad: true, remap: { KeyC: { code: 'Space', key: ' ' } }, fullscreen: false });
  assert.equal(new env.sandbox.KeyboardEvent('keydown', { code: 'KeyC', key: 'c' }).code, 'Space', '原生端設定的鍵位改寫生效');
  console.log('PASS  桌面外殼模式：全螢幕與快捷鍵轉給原生端、鍵位改寫生效');
}

// ───────── 先瀏覽器、後原生（桌面外殼注入時的情況） ─────────
{
  const env = build({ hosted: false });
  const web = run();
  assert.equal(web.hosted, false);

  // 原生橋接出現後重新執行：必須升級成原生模式，舊實例不得再送鍵。
  env.sandbox.invokeCSharpAction = (body) => env.bridge.push(JSON.parse(body));
  const hosted = run();
  assert.equal(hosted.hosted, true, '應升級為原生模式');
  assert.notEqual(hosted, web, '應建立新實例');

  const before = env.dispatched.length;
  env.pad.buttons[0] = { pressed: true, value: 1 };
  web.poll(); // 舊實例必須是惰性的
  assert.equal(env.dispatched.length, before, '舊實例不得再送出按鍵');

  hosted.poll();
  assert.ok(env.dispatched.length > before, '新實例正常送鍵');
  console.log('PASS  先瀏覽器後原生：升級為原生模式且舊實例失效');
}

console.log('== 外殼腳本行為驗證全部通過 ==');
