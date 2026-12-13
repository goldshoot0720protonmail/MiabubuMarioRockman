'use strict';
// Run with Playwright available and the local arcade server running.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const missions = ['cut', 'elec', 'ice', 'fire', 'bomb', 'guts', 'wily1', 'wily2', 'wily3', 'wily4'];
const masters = missions.slice(0, 6);

async function check(browser, shortcut, save) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(progress => {
      localStorage.setItem('miabubu.rockman.v1', JSON.stringify(progress));
      localStorage.setItem('miabubu.rockman.audio', 'off');
    }, save);
    const page = await context.newPage();
    const base = process.env.ARCADE_URL || 'http://127.0.0.1:8000';
    await page.goto(new URL('/rockman/' + shortcut, base).href);
    await page.waitForFunction(() => !document.querySelector('#play').disabled);
    await page.evaluate(() => {
      const start = RockGame.prototype.start;
      RockGame.prototype.start = function (id) {
        window.testGame = this;
        return start.call(this, id);
      };
    });
    assert.deepEqual(await page.locator('#route-stops .stop-name').allTextContents(),
      ['剪刀人', '電力人', '冰凍人', '火焰人', '炸彈人', '力量人']);
    await page.locator('#autoplay').check();
    for (const [i, id] of missions.entries()) {
      await page.locator('#story-skip').click();
      await page.waitForFunction(id => window.testGame?.mode === 'play' && window.testGame.level.id === id, id);
      assert.equal(await page.locator('#route-stops [data-state="done"]').count(), Math.min(i, 6));
      assert.equal(await page.locator('#route-stops [aria-current="step"]').count(), i < 6 ? 1 : 0);
      // Exercise the real victory, save, overlay and stage-selection paths.
      // check_autoplay.cjs separately plays the missions through their rooms.
      await page.evaluate(() => {
        const g = window.testGame;
        g.enter(g.level.rooms.length - 1, 32, 192);
        g.finishBoss(g.boss.type);
      });
      await page.locator('#story-skip').click();
      await page.locator('#overlay').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#route-stops [data-state="done"]').count(), Math.min(i + 1, 6));
      // Cover both automatic advance and the victory dialog's next button.
      if (i > 0 && i < missions.length - 1) await page.locator('#resume').click();
    }
    assert.equal(await page.locator('#autoplay').isChecked(), false);
    assert.match(await page.locator('#route-status').innerText(), /6\/6.*完成/);
  } finally {
    await context.close();
  }
}

// Advance the browser clock through the actual victory overlay and its auto timer.
async function checkSelected(browser, stage, scope, expected) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(masters => {
      localStorage.setItem('miabubu.rockman.v1', JSON.stringify({cleared:masters, fortress:4, magnet:true}));
      localStorage.setItem('miabubu.rockman.audio', 'off');
    }, masters);
    const p = await context.newPage();
    await p.goto(new URL('/rockman/', process.env.ARCADE_URL || 'http://127.0.0.1:8000').href);
    await p.waitForFunction(() => !document.getElementById('play').disabled);
    await p.clock.install();
    await p.evaluate(() => {
      const start = RockGame.prototype.start;
      window.startedStages = [];
      RockGame.prototype.start = function(id) {
        window.currentGame = this;
        startedStages.push(id);
        return start.call(this, id);
      };
    });
    await p.locator('#play').click();
    await p.locator('[data-stage="' + stage + '"]').click();
    await p.locator('#story-skip').click();
    await p.locator('#pause').click();
    await p.getByRole('combobox', {name:'自動遊玩範圍'}).selectOption(scope);
    if (scope === 'series' && masters.includes(stage)) {
      assert.deepEqual(await p.locator('#route-stops .stop-number').allTextContents(),
        expected.map(id => String(masters.indexOf(id)+1)));
    }
    await p.locator('#autoplay').check();
    for (const id of expected) {
      assert.equal(await p.evaluate(() => currentGame.level.id), id);
      assert(await p.locator('#autoplay').isChecked());
      await p.evaluate(() => {
        currentGame.enter(currentGame.level.rooms.length - 1, 32, 192);
        currentGame.finishBoss(currentGame.boss.type);
      });
      await p.clock.runFor(40);
      await p.locator('#story-skip').click();
      await p.clock.runFor(1650);
      if (await p.locator('#story').isVisible()) await p.locator('#story-skip').click();
    }
    await p.clock.runFor(1800);
    assert.deepEqual(await p.evaluate(() => startedStages), expected);
    assert.equal(await p.locator('#autoplay').isChecked(), false);
    assert.match(await p.locator('#route-status').innerText(), /完成/);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    await check(browser, '', { cleared: masters, magnet: true, fortress: 3 });
    await check(browser, '?stage=wily4', { cleared: masters, magnet: true, fortress: 4, complete: true });
    await checkSelected(browser, 'elec', 'single', ['elec']);
    await checkSelected(browser, 'wily2', 'single', ['wily2']);
    await checkSelected(browser, 'fire', 'series', ['fire','bomb','guts','cut','elec','ice']);
    for (let i = 6; i < missions.length; i++) {
      await checkSelected(browser, missions[i], 'series', missions.slice(i));
    }
    console.log('Single missions stopped on clear, Fire Man rotated through all six, and each fortress entry continued through IV.');
    console.log('Both saved campaigns replayed all six masters before the four fortress stages.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
