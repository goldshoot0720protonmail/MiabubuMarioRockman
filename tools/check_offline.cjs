'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = new URL((process.env.ARCADE_URL || 'http://127.0.0.1:8000').replace(/\/?$/, '/'));
const games = [
  {path:'', stage:'2-1', start:'#start'},
  {path:'rockman/', stage:'elec', start:'#play'},
  ...['2','3','4','5','6','X','X2','X3','X4'].map(edition=>({path:'rockman2/',edition,start:'#play'})),
  {path:'ninja/', start:'#play'}
];

async function firstVisit(browser, {path, stage, edition, start}) {
  // 各款都從沒有註冊過 Service Worker 的全新瀏覽器環境開始。
  const context = await browser.newContext({ hasTouch:true, viewport:{width:390,height:844} });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(request.url()));
    await page.addInitScript(() => { caches.open('other-app'); });
    const ready = () => page.locator('#offline-status[data-state="ready"]').waitFor({state:'attached'});
    await page.goto(new URL(path + (edition ? '?game=' + edition : '?first=1'), base).href);
    await ready();
    assert(await page.evaluate(() => caches.has('other-app')), '啟用遊戲不應刪除其他應用的快取');
    await page.locator('#settings').click();
    assert(await page.locator('#offline-status').isVisible());
    await page.keyboard.press('Escape');

    await context.setOffline(true);
    const query = edition ? '?game=' + edition : stage ? '?stage=' + stage : '';
    await page.goto(new URL(path + 'index.html' + query, base).href);
    await ready();
    if (edition) {
      assert.equal(await page.textContent('#number'), edition);
      await page.locator(start + ':enabled').waitFor();
    }
    if (stage) {
      const avatars = page.locator('#avatar input');
      assert.equal(await avatars.count(), 6);
      for (const avatar of await avatars.all()) {
        await avatar.check();
        await page.locator(start + ':enabled').waitFor();
      }
      if (!path) {
        assert.equal(await page.inputValue('#course'), stage);
        assert(await page.evaluate(async () => (await fetch(document.querySelector('#map-link').href)).ok));
      }
    }
    await page.locator(start).click();
    if (path === 'ninja/') await page.locator('#fight').click();
    if (edition === 'X4') await page.locator(start).click();
    if (edition && !edition.startsWith('X')) await page.locator('#stages button[data-id="stage1"]').click();
    await page.locator('#screen').waitFor();
    if (path === 'rockman/') assert.equal(await page.textContent('#mission'), '電力人');
    if(await page.locator('#story').count())await page.locator('#story-skip').click();
    await page.locator('#pause').click();
    await page.locator('#overlay').waitFor();
    if (path) {
      await page.goto(base.href);
      await ready();
      assert.equal(page.url(), new URL(path + (edition ? query : ''), base).href);
    }
    assert.deepEqual(errors, []);
    console.log('PASS  首次載入後離線開啟、進入關卡及暫停', path || '/', edition || '');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    for (const game of games) await firstVisit(browser, game);
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
