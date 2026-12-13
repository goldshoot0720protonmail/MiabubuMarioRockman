'use strict';
// Verify dialogue coverage independently of the full controller replays.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.ARCADE_URL||'http://127.0.0.1:8000';
async function check(browser,id){
  const p=await browser.newPage({serviceWorkers:'block',viewport:{width:320,height:568}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const first=id===1,click=name=>p.locator('#'+name).click();
  try{
    await p.goto(new URL(first?'/rockman/':'/rockman2/?game='+id,base).href);
    await p.waitForSelector('#play:enabled');
    const scenes=await p.evaluate(first=>{
      const proto=first?RockGame.prototype:RingGame.prototype,original=proto.start;
      proto.start=function(...args){window.run=this;return original.apply(this,args);};
      return first?ROCK_MISSIONS.map(id=>[RockStory.start(id,true),RockStory.clear(id)]):
        RingZones.map(z=>[RingStory.start(z,true),RingStory.clear(z,z.index===7)]);
    },first);
    assert.equal(scenes.length,[0,10,14,19,16,16,16][id]);
    for(const page of scenes.flat(2)){
      for(const field of ['scene','label','who','text'])assert(page[field]?.length,JSON.stringify(page));
    }
    assert.equal(new Set(scenes.map(([start])=>start.at(-1).text)).size,scenes.length);
    assert(scenes.at(-1)[1].some(p=>p.scene===(first?'mountains':'ending')));
    if(!first)assert.equal(scenes[7][1][1].scene,'gate');
    await p.clock.install();
    if(first)await p.locator('#autoplay').check();
    else await click('demo');
    await p.waitForSelector('#story:visible');
    assert.equal(await p.evaluate(()=>run.mode),'story');
    await click('settings');
    await p.clock.runFor(4000);
    assert.equal(await p.locator('.story-count').textContent(),first?'1 / 2':'1 / 3');
    await p.keyboard.press('Escape');
    await p.clock.runFor(12500);
    assert.equal(await p.evaluate(()=>run.mode),'play');
    await p.evaluate(first=>{
      if(first){
        run.enter(run.level.rooms.length-1,32,192);
        run.finishBoss(run.boss.type);
      }else run.mode='clear';
    },first);
    await p.clock.runFor(50);
    assert.equal(await p.locator('#story').getAttribute('data-scene'),'clear');
    assert(await p.evaluate(()=>{const s=document.getElementById('story');return s.scrollHeight<=s.clientHeight+1;}));
    await p.clock.runFor(10000);
    assert(await p.evaluate(first=>first?run.level.id!=='cut':run.zone.index!==RingOrder[0].index,first));
    assert.deepEqual(errors,[]);
    console.log('PASS',id,scenes.length,'stages, dialogue, settings, automatic advance');
  }finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{for(let id=1;id<=6;id++)await check(browser,id);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
