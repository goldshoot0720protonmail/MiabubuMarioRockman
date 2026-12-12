'use strict';
// 與 check_*_route.cjs 共用 Playwright 和本機伺服器。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.ARCADE_URL || 'http://127.0.0.1:8000';
const games = [
  { url: '/', start: '#start', resume: '#action', back: '#back' },
  { url: '/rockman/?stage=cut', start: '#play', resume: '#resume', back: '#return' },
];
const sizes = [[390,844], [320,568], [480,360], [560,320], [568,320], [640,360], [844,390], [768,1024], [1280,720]];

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

async function checkInput(page, game) {
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start).click();
  await page.evaluate(() => {
    const pad = { index:0, connected:true, axes:[0,0], buttons:[] };
    navigator.getGamepads = () => [pad];
    window.pressPad = (button, pressed) => {
      pad.buttons[button] = { pressed };
      window.__arcadeShell.poll();
    };
  });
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
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('p');
  await page.locator('#overlay').waitFor({state:'visible'});
  assert(!await pressed(), '暫停應放開所有按鍵');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('p');
  await page.locator('#overlay').waitFor({state:'hidden'});
}

async function checkLayout(page, game) {
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.goto(new URL(game.url, base).href);
    await page.locator(game.start+':enabled').waitFor();
    await checkButtons(page, '#settings, nav a, #full');
    await page.locator('#settings').click();
    await checkButtons(page, '#preferences .tool');
    await page.keyboard.press('Escape');
    await page.locator('#preferences').waitFor({state:'hidden'});
    await page.locator(game.start).click();
    const controls = '#auto-scope, #autoplay, #full, #pause, #settings, .touch button, #weapons';
    await checkButtons(page, controls);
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

async function checkHud(page, game) {
  await page.goto(new URL(game.url, base).href);
  await page.locator(game.start).click();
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
      await checkInput(page,game);
      await checkHud(page,game);
      await checkLayout(page,game);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS  兩款遊戲的工具列、觸控按鍵與暫停選單');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
