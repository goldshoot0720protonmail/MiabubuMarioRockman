'use strict';
// Browser integration. Actual movement through every stage is tested separately in check_rockman2.cjs.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=new URL('/rockman2/',process.env.ARCADE_URL||'http://127.0.0.1:8000');
const lengths={2:14,3:19,4:16,5:16,6:16,X:12,X2:13,X3:12,X4:12};
async function check(browser){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:800}});
  page.setDefaultTimeout(5500);
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('request',req=>{
    if(/\/menu(?:[2-6]|X[2-4]?)\.png/i.test(req.url()))errors.push('舊版選單圖 '+req.url());
  });
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  async function launch(id){
    await page.goto(base+'?game='+id);
    await page.waitForSelector('#play:enabled');
    assert.equal(await page.locator('#number').innerText(),id);
    assert.equal(await page.evaluate(()=>__arcadeShell.game),'rockman2');
    await page.evaluate(()=>{
      const saved=RingGame.prototype.start;
      RingGame.prototype.start=function(...args){window.currentRun=this;return saved.apply(this,args);};
    });
  }
  const key=code=>page.keyboard.press(code);
  const click=selector=>page.locator(selector).click();
  const text=selector=>page.locator(selector).innerText();
  const state=()=>page.locator('#stages').getAttribute('data-view');
  const skip=async()=>{
    if(await page.locator('#story').count())await click('#story-skip');
  };
  const win=async()=>{
    await page.evaluate(()=>{
      const game=currentRun;
      game.summon();game.boss.hp=1;
      game.shots.push({x:game.boss.x,y:game.boss.y,k:0,damage:2,r:6,hits:new Set(),vx:0,vy:0,age:0});
    });
    await skip();
    await page.waitForSelector('#overlay:not([hidden])');
  };
  for(const [id,count] of Object.entries(lengths)){
    await launch(id);
    assert.equal(await text('#progress'),'0 / '+count);
    assert.equal(await page.locator('.editions a').count(),9);
    if(id==='3'){
      await key('ArrowDown');await key('Enter');
      await page.fill('#pass','3-0000-01');await click('#restore .primary');
      assert.match(await text('#error'),/無效/);
      await page.fill('#pass',await text('#current'));await click('#restore .primary');
    }else await key('Enter');
    if(id==='X4'){
      assert.equal(await state(),'players');
      await key('ArrowRight');await key('Enter');
    }
    if(id.startsWith('X')){
      assert.equal(await page.evaluate(()=>currentRun.zone.id),'intro');
      await skip();await win();await click('#resume');
      assert.equal(await text('#progress'),'0 / '+count);
      assert(await page.locator('#intro').isVisible());
    }
    assert.equal(await state(),'stages');
    assert.equal(await page.locator('#stages button').count(),9);
    assert.equal(await page.locator('#stages button[aria-disabled=true]').count(),1);
    const before=await text('#sectionTitle');
    await key('ArrowRight');
    assert.notEqual(await text('#sectionTitle'),before);
    await click('#stages button[data-id="stage1"]');
    await page.waitForSelector('#screen:visible');
    assert.equal(await page.evaluate(()=>currentRun.zone.index),0);
    if(id==='X4')assert.equal(await page.evaluate(()=>currentRun.zero),true);
    await skip();
    await key('p');assert.equal(await text('#heading'),'暫停遊戲');
    await click('#resume');await key('z');
    await page.waitForFunction(()=>currentRun.p.vy<0);
    assert.equal(await page.getAttribute('#guard','aria-pressed'),'false');
    await click('#guard');
    assert.equal(await page.getAttribute('#guard','aria-pressed'),'true');
    assert.equal(await page.getAttribute('#pilot','aria-pressed'),'false');
    await click('#pilot');assert.equal(await page.getAttribute('#pilot','aria-pressed'),'true');
    await page.waitForFunction(()=>currentRun.p.x>85);
    const takeHit=()=>page.evaluate(()=>{
      const {p}=currentRun, hp=p.hp;
      p.iframes=0;currentRun.hurt(2);
      return hp-p.hp;
    });
    assert.equal(await takeHit(),0);
    await click('#pilot');
    assert.equal(await page.evaluate(()=>currentRun.invincible),true);
    await click('#settings');assert(await page.isChecked('#invincible'));
    await page.uncheck('#invincible');await key('Escape');
    await page.waitForFunction(()=>currentRun.mode==='play');
    assert.equal(await page.getAttribute('#guard','aria-pressed'),'false');
    assert.equal(await takeHit(),2);
    await win();await click('#back');
    assert.equal(await text('#progress'),'1 / '+count);
    await click('#password');const pass=await text('#current');await click('#restore .close');
    await launch(id);
    assert.equal(await text('#progress'),'1 / '+count);
    await click('#password');assert.equal(await text('#current'),pass);
    await page.fill('#pass',await page.evaluate(()=>ringPassword([0,1,2,3,4,5,6,7])));
    await click('#restore .primary');assert.equal(await text('#progress'),'8 / '+count);
    assert.equal(await page.locator('#stages button[aria-disabled=true]').count(),0);
    await click('#play');
    assert.equal(await page.evaluate(()=>currentRun.zone.index),8);
    await skip();
    await key('e');assert.equal(await page.evaluate(()=>currentRun.power),1);
    await click('#leave');await click('#password');
    await page.fill('#pass',await page.evaluate(()=>ringPassword(RingZones.slice(0,-1).map(z=>z.index))));
    await click('#restore .primary');await click('#play');
    await skip();await win();assert.match(await text('#heading'),/全破/);
    await click('#resume');assert.equal(await state(),'title');
    assert.equal(await text('#progress'),count+' / '+count);
    console.log('PASS',id,'title, controls, password, fortress, ending');
  }
  await launch('2');await page.evaluate(()=>localStorage.clear());await launch('2');
  const artHash=()=>page.evaluate(()=>document.querySelector('#art').toDataURL());
  const oldHero=await artHash();
  await click('#settings');await page.locator('#avatar button').nth(4).click();
  await page.waitForFunction(()=>document.getElementById('playerName').textContent==='背包白貓');
  assert.notEqual(await artHash(),oldHero,'換角時標題應重畫');
  await page.keyboard.press('Escape');
  await click('#demo');await skip();
  assert.equal(await page.evaluate(()=>currentRun.zone.index),5);
  await click('#guard');
  await win();
  await skip();
  await page.waitForFunction(()=>currentRun.zone.index===4&&currentRun.mode==='play');
  assert(await page.evaluate(()=>currentRun.invincible));
  await click('#guard');
  assert.equal(await page.getAttribute('#pilot','aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>currentRun.invincible),false);
  await click('#leave');
  // Standard gamepad A confirms the selected tile, Y triggers the chapter skill.
  await launch('X2');
  await page.evaluate(()=>{
    window.pad={connected:true,buttons:Array.from({length:16},()=>({pressed:false,value:0})),axes:[0,0],index:0};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    window.dispatchEvent(new Event('gamepadconnected'));
  });
  async function tap(i){
    await page.evaluate(i=>pad.buttons[i].pressed=true,i);await page.waitForTimeout(80);
    await page.evaluate(i=>pad.buttons[i].pressed=false,i);await page.waitForTimeout(65);
  }
  await tap(0);await skip();await win();await click('#resume');
  assert.equal(await state(),'stages');
  await tap(15);await tap(0);await page.waitForSelector('#screen:visible');
  assert.equal(await page.evaluate(()=>currentRun.zone.index),1);
  await skip();await tap(3);assert(await page.evaluate(()=>currentRun.p.recover>0));
  for(const [width,height] of [[320,568],[375,812],[390,844],[568,320],[844,390],[768,1024],[1280,720]]){
    await page.setViewportSize({width,height});
    for(const toggle of ['#pilot','#guard'])assert(await page.locator(toggle).isVisible());
    const clipped=await page.evaluate(()=>[...document.querySelectorAll('.tools button,#arena .touch button,.running button,#screen')]
      .filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width>0&&(r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.top<-.5);
      }).map(el=>el.id||el.dataset.key));
    assert.deepEqual(clipped,[],width+'×'+height+' control clipping');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS continuous play, gamepad, responsive layout');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  try{await check(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
