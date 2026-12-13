'use strict';
// 與 check_*_route.cjs 共用 Playwright 和本機伺服器。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.ARCADE_URL || 'http://127.0.0.1:8000';
const games = [
  { url: '/', start: '#start', resume: '#action', back: '#back' },
  { url: '/rockman/?stage=cut', start: '#play', resume: '#resume', back: '#return' },
];
const sizes = [[390,844], [320,568], [480,360], [560,320], [568,320], [640,360], [844,390], [768,1024], [1280,720], [1280,800]];

// 元素即使被父層裁切也可能回報 visible。檢查中心和四邊，避開圓角。
async function checkButtons(page, selector) {
  const clipped = await page.locator(selector).evaluateAll(elements => elements.flatMap(el => {
    const {left, top, right, bottom, width, height} = el.getBoundingClientRect();
    const x = left + width / 2, y = top + height / 2;
    const points = [[x,y], [left+4,y], [right-4,y], [x,top+4], [x,bottom-4]];
    if (width && height && points.every(([px,py]) => el.contains(document.elementFromPoint(px, py)))) return [];
    return [el.id || el.dataset.key || el.textContent.trim()];
  }));
  const {width, height} = page.viewportSize();
  assert.deepEqual(clipped, [], page.url() + ' ' + width + '×' + height + ' 有控制項被裁切或遮住');
}

async function checkArtwork(page, game) {
  const mario = game.start === '#start';
  const key = mario ? 'miabubu.mario.art' : 'miabubu.rockman.art';
  await page.addInitScript(key => localStorage.setItem(key, 'old'), key);
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start + ':enabled').waitFor();
  assert.equal(await page.locator('#art-style').count(), 0, '不再提供構圖切換');
  const images = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => new URL(entry.name).pathname).filter(path => path.endsWith('.png')));
  if (mario) {
    assert(images.includes('/assets/world-atlas-new.png'));
    assert(!images.includes('/assets/world-atlas.png'));
  } else {
    const bosses = ['cut','elec','ice','fire','bomb','guts'];
    const stages = [...bosses, 'wily1','wily2','wily3','wily4'];
    for (const name of ['robots', ...bosses, ...stages.map(id => id + '-rooms')]) {
      assert(images.includes('/rockman/assets/new/' + name + '.png'), '未載入新版圖片 ' + name);
      assert(!images.includes('/rockman/assets/' + name + '.png'));
    }
    for (const id of stages) assert(!images.includes('/rockman/level-data/' + id + '.png'));
  }
}

async function checkInput(page, game) {
  await page.setViewportSize({width:390,height:844});
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start).click();
  if (game.start === '#play') await page.locator('#story-skip').click();
  await page.evaluate(installPad);
  const right = page.locator('.touch [data-key="right"]');
  const pressed = () => right.evaluate(el => el.classList.contains('pressed'));
  await page.evaluate(() => pressPad(15, true));
  assert(await pressed(), '手把方向鍵應在觸控區顯示按下狀態');
  await page.keyboard.down('ArrowRight');
  await page.evaluate(() => pressPad(15, false));
  assert(await pressed(), '放開手把不能取消鍵盤仍按住的方向');
  await page.keyboard.up('ArrowRight');
  assert(!await pressed());
  const box = await right.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  assert(await pressed());
  await page.mouse.move(1, 1);
  await page.mouse.up();
  assert(!await pressed(), '移出按鈕後放開也應結束操作');
  await checkMultiTouch(page);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('p');
  await page.locator('#overlay').waitFor({state:'visible'});
  assert(!await pressed(), '暫停應放開所有按鍵');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('p');
  await page.locator('#overlay').waitFor({state:'hidden'});
}

async function checkMultiTouch(page) {
  const points = await page.evaluate(() => ['right','jump'].map((key,id) => {
    const box = document.querySelector(`.touch [data-key="${key}"]`).getBoundingClientRect();
    return {id, x:box.x+box.width/2, y:box.y+box.height/2};
  }));
  const client = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const held = () => page.locator('.touch .pressed').evaluateAll(keys => keys.map(el => el.dataset.key).sort());
  try {
    await touch('touchStart', [points[0]]);
    await touch('touchStart', points);
    assert.deepEqual(await held(), ['jump','right'], '雙指應可同時移動和跳躍');
    const left = await page.locator('.touch [data-key="left"]').boundingBox();
    await touch('touchMove', [{...points[0], x:left.x+left.width/2, y:left.y+left.height/2}, points[1]]);
    assert.deepEqual(await held(), ['jump','left'], '滑動換方向不應中斷另一指的跳躍');
    await touch('touchCancel', []);
    assert.deepEqual(await held(), [], '觸控中斷時應放開所有觸控鍵');
  } finally {
    await client.detach();
  }
}

function installPad() {
  const pad = { index:0, connected:true, axes:[0,0], buttons:[] };
  navigator.getGamepads = () => [pad];
  window.pressPad = (button, pressed) => {
    pad.buttons[button] = { pressed };
    window.__arcadeShell.poll();
  };
}

async function checkMenu(page) {
  for (const [width, height, below] of [[1280,720,'fire'], [390,844,'ice']]) {
    await page.setViewportSize({width,height});
    await page.goto(new URL('/rockman/', base).href);
    await page.evaluate(installPad);
    await page.locator('#play').click();
    const selected = () => page.evaluate(() => document.activeElement.dataset.stage);
    assert.equal(await selected(), 'cut', '進入選關時焦點應在第一個可玩關卡');
    await page.evaluate(() => { pressPad(13,true); pressPad(13,false); });
    assert.equal(await selected(), below, '手把向下應跳到正下方的關卡');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await selected(), below, '在最左欄按左鍵不應跳到上一列');
    await page.keyboard.press('ArrowUp');
    assert.equal(await selected(), 'cut');
    await page.keyboard.press('ArrowRight');
    assert.equal(await selected(), 'elec');
    await page.evaluate(() => { pressPad(0,true); pressPad(0,false); });
    assert.equal(await page.locator('#mission').textContent(), '電力人');
    await page.locator('#story-skip').click();
    await page.keyboard.press('Escape');
    await page.locator('#return').click();
    assert.equal(await selected(), 'elec', '返回選關時應保留剛才的關卡');
    await page.keyboard.press('Escape');
    assert(await page.locator('#play:focus').isVisible(), '選關時按 Esc 應回到標題的進入按鈕');
  }
}

async function checkDeferredStart(page, game) {
  const image = game.start === '#start' ? '**/world-atlas-new.png' : '**/new/robots.png';
  let release;
  const loading = new Promise(resolve => { release = resolve; });
  await page.route(image, async route => { await loading; await route.continue(); }, {times:1});
  try {
    await page.goto(new URL(game.url, base).href, {waitUntil:'domcontentloaded'});
    await page.locator('#autoplay').check();
    await page.locator('#settings').click();
  } finally {
    release();
  }
  await page.locator(game.start + ':enabled').waitFor({state:'attached'});
  assert(await page.locator(game.start).isVisible(), '圖片載入完成時，設定仍開著就應留在首頁');
  await page.keyboard.press('Escape');
  if (game.start === '#play') await page.locator('#story-skip').click();
  await page.locator('#pause').waitFor({state:'visible'});
}

async function checkResume(page, game) {
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start + ':enabled').waitFor();
  await page.clock.install();
  const overlay = page.locator('#overlay');
  const changeFocus = type => page.evaluate(type => window.dispatchEvent(new Event(type)), type);
  await page.locator('#autoplay').check();
  if (game.start === '#play') await page.locator('#story-skip').click();
  await overlay.waitFor({state:'hidden'});
  await changeFocus('blur');
  assert(await overlay.isVisible(), '遊戲失焦應暫停');
  await changeFocus('focus');
  await changeFocus('blur');
  await page.clock.runFor(800);
  assert(await overlay.isVisible(), '短暫切回後再次離開，不應在背景恢復自動遊玩');
  await changeFocus('focus');
  await page.clock.runFor(800);
  assert(await overlay.isHidden(), '穩定回到前景後應恢復自動遊玩');
  await changeFocus('blur');
  await changeFocus('focus');
  await page.locator('#settings').click();
  await page.clock.runFor(800);
  assert(await overlay.isVisible(), '開啟設定時不可在對話框下方恢復遊戲');
  await page.locator('#preferences .tool').click();
  await overlay.waitFor({state:'hidden'});
  await changeFocus('blur');
  await changeFocus('focus');
  await page.keyboard.press('p');
  assert(await overlay.isHidden(), '可以提前手動繼續');
  await page.keyboard.press('p');
  await page.clock.runFor(800);
  assert(await overlay.isVisible(), '玩家再次暫停後，先前的計時器不可恢復自動遊玩');
}

async function checkLayout(page, game) {
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.goto(new URL(game.url, base).href);
    await page.locator(game.start+':enabled').waitFor();
    await checkButtons(page, '#settings, nav a, #full');
    assert(await page.locator('.mast').evaluate(mast => {
      const nav = mast.querySelector('nav').getBoundingClientRect();
      return [...mast.querySelectorAll('.brand img, .brand span, .mast-actions')].every(item => {
        const box = item.getBoundingClientRect();
        return box.bottom <= nav.top || box.right <= nav.left || box.left >= nav.right;
      });
    }), '切換遊戲的分頁不能和標誌或工具列重疊');
    await page.locator('#settings').click();
    await checkButtons(page, '#preferences .tool, #preferences .primary');
    await page.keyboard.press('Escape');
    await page.locator('#preferences').waitFor({state:'hidden'});
    await page.locator(game.start).click();
    if (game.start === '#play') await page.locator('#story-skip').click();
    const controls = '#auto-scope, #autoplay, #quick-invincible, #full, #pause, #settings, .touch button, #weapons';
    await checkButtons(page, controls);
    if (height > width && width <= 760) {
      assert(await page.locator('.handheld button').evaluateAll(buttons =>
        buttons.every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)), '直向手把的按鍵至少要有 44 像素');
    }
    if (game.url === '/' && height > width) {
      assert(await page.locator('#world-label').evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth),
        '直向畫面要能看清關卡編號');
    }
    if (width === 320 || width === 640) {
      await page.locator('#full').click();
      await page.getByRole('button', {name:'離開全螢幕'}).waitFor();
      await checkButtons(page, controls);
      await page.locator('#settings').click();
      await page.locator('#preferences').waitFor({state:'visible'});
      await page.locator('#overlay').waitFor({state:'visible'});
      await page.locator('#preferences .tool').click();
      await page.locator('#overlay').waitFor({state:'hidden'});
      await page.locator('#full').click();
      await page.getByRole('button', {name:'全螢幕', exact:true}).waitFor();
    }
    await page.locator('#pause').click();
    await checkButtons(page, game.resume + ', ' + game.back);
    await page.locator(game.resume).click();
    await page.locator('#overlay').waitFor({state:'hidden'});
  }
}

async function checkPlayModes(page, game) {
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start+':enabled').waitFor();
  const auto = page.locator('#autoplay');
  const guard = page.locator('#quick-invincible');
  assert(!await auto.isChecked() && !await guard.isChecked());
  await page.evaluate(mario => {
    const pilot = (mario ? MarioAutoPlayer : RockAutoPlayer).prototype;
    const step = pilot.step;
    pilot.step = function(dt) {
      window.activeGame = this.game;
      return step.call(this, dt);
    };
  }, game.start === '#start');
  await guard.check();
  await auto.check();
  if (game.start === '#play') await page.locator('#story-skip').click();
  await page.waitForFunction(() => window.activeGame?.mode === 'play');
  await checkButtons(page, '.rail #autoplay, .rail #quick-invincible');
  const damage = () => page.evaluate(() => {
    const g = window.activeGame, p = g.player;
    p.invul = 0;
    if (g.harm) {
      const hp = p.hp;
      g.harm(1, p.x - 1);
      return hp - p.hp;
    }
    const lives = g.lives;
    p.star = p.form = 0;
    g.hurt();
    return lives - g.lives;
  });
  assert.equal(await damage(), 0, '自動遊玩和測試無敵可以同時生效');
  await auto.uncheck();
  assert(await guard.isChecked());
  await page.click('#settings');
  assert(await page.isChecked('#invincible'));
  await page.uncheck('#invincible');
  await page.click('#preferences .primary');
  await page.waitForFunction(() => window.activeGame.mode === 'play');
  assert(!await guard.isChecked());
  assert.equal(await damage(), 1, '關閉測試無敵後應恢復受傷');
}

async function checkHud(page, game) {
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start).click();
  if (game.start === '#play') await page.locator('#story-skip').click();
  const lives = page.locator('#lives');
  const before = await lives.textContent();
  await lives.evaluate(el => {
    window.lifeUpdates = 0;
    new MutationObserver(() => window.lifeUpdates++).observe(el, {childList:true, subtree:true, characterData:true});
  });
  if (game.url === '/') {
    const time = await page.locator('#time').textContent();
    await page.waitForFunction(previous => document.querySelector('#time').textContent !== previous, time);
  } else {
    await page.locator('#settings').click();
    await page.locator('#invincible').check();
    assert.equal(await page.locator('#health').textContent(), '∞');
    await page.locator('#preferences .tool').click();
  }
  assert.equal(await lives.textContent(), before);
  assert.equal(await page.evaluate(() => window.lifeUpdates), 0, '時間或能量改變時不應重寫生命數');
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    for (const game of games) {
      const page = await browser.newPage({hasTouch:true, serviceWorkers:'block'});
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      });
      await checkArtwork(page,game);
      await checkInput(page,game);
      await checkPlayModes(page,game);
      await checkHud(page,game);
      await checkLayout(page,game);
      if (game.start === '#play') await checkMenu(page);
      await checkDeferredStart(page,game);
      await checkResume(page,game);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS  兩款遊戲的新版構圖、混合輸入、狀態顯示、工具列、全螢幕、暫停與恢復、延遲載入及洛克人選關');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
