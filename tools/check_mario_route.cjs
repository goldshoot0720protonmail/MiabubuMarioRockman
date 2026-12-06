'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function checkScope(browser, {first, scope, expected, manualStart, switchAtGoal}) {
  const page = await browser.newPage();
  try {
    await page.goto(new URL('/?stage='+first, process.env.ARCADE_URL || 'http://127.0.0.1:8000').href);
    await page.waitForFunction(() => !document.querySelector('#start').disabled);
    await page.clock.install();
    await page.evaluate(() => {
      const reset = MarioAutoPlayer.prototype.reset;
      MarioAutoPlayer.prototype.reset = function(...args) {
        window.testPilot = this;
        return reset.apply(this,args);
      };
      const load = Adventure.prototype.loadCourse;
      window.enteredCourses = [];
      Adventure.prototype.loadCourse = function(id, form) {
        window.testGame = this;
        window.enteredCourses.push(id);
        return load.call(this, id, form);
      };
    });

    const picker = page.getByRole('combobox', {name:'自動遊玩範圍'});
    const auto = page.locator('#autoplay');
    assert.equal(await picker.inputValue(), 'series');
    if (manualStart) {
      await page.locator('#start').click();
      await page.clock.runFor(250);
      await page.locator('#pause').click();
    }
    await picker.selectOption(scope);
    await auto.check();
    for (const [index,id] of expected.entries()) {
      assert.equal(await page.evaluate(() => testGame.courseId), id);
      assert(await auto.isChecked());
      if (manualStart) {
        const outcome = await page.evaluate(() => {
          for (let n=0; n<18000 && testGame.mode!=='won'; n++) {
            testGame.update(1/120, testPilot.step(1/120));
          }
          return testGame.mode;
        });
        assert.equal(outcome,'won');
      } else await page.evaluate(() => { testGame.mode='won'; });
      await page.clock.runFor(100);
      if (switchAtGoal && index === expected.length-1) await picker.selectOption('single');
      await page.clock.runFor(1800);
    }
    assert.equal(await auto.isChecked(), false);
    assert.equal(await page.evaluate(() => testGame.mode), 'won');
    assert.deepEqual(await page.evaluate(() => enteredCourses), expected);
    await page.locator('#action').click();
    const replay = scope==='single'||switchAtGoal ? expected.at(-1) : '1-1';
    assert.equal(await page.evaluate(() => testGame.courseId), replay);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    await checkScope(browser, {first:'7-2',scope:'single',expected:['7-2'],manualStart:true});
    await checkScope(browser, {first:'7-4',scope:'series',expected:['7-4','8-1','8-2','8-3','8-4']});
    await checkScope(browser, {first:'4-3',scope:'series',expected:['4-3'],switchAtGoal:true});
    console.log('Single-course stop, continuous play through 8-4, and cancellation between courses passed.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
