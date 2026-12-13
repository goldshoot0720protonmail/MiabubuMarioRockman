'use strict';
// Exercise the browser transitions around the fixed-step stage simulations.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const scenes=require('./fc/x-scenes.cjs');
const url=process.argv.includes('--bundle')?pathToFileURL(path.resolve(__dirname,'../build/喵布布洛克人系列.html')):
  new URL('/rockman2/',process.env.ARCADE_URL||'http://127.0.0.1:8000');

async function check(browser,id,zero){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:320,height:568}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(6000);
  const click=selector=>page.locator(selector).click();
  const scene=name=>page.waitForSelector('#story[data-scene="'+name+'"]:visible');
  const skip=()=>click('#story-skip');
  const state=mode=>page.waitForFunction(value=>game.mode===value,mode);
  const launch=async()=>{
    await page.goto(url.href+'?game='+id);
    await page.waitForSelector('#play:enabled');
    await page.evaluate(()=>{
      const start=RingGame.prototype.start;
      RingGame.prototype.start=function(...args){window.game=this;return start.apply(this,args);};
    });
  };
  await launch();
  const result=await page.evaluate(zero=>{
    const zones=[RingIntro,...RingZones],story=RingXStory;
    const pages=zones.flatMap(z=>[...story.start(z,true,zero),...story.clear(z,z.index===7,zero)]);
    pages.push(...story.mid(zero));
    return {pages,zones:zones.length};
  },zero);
  assert.equal(result.zones,scenes[id].rows.length);
  for(const p of result.pages){
    for(const key of ['who','text','scene','label'])assert(p[key]?.length,JSON.stringify(p));
    if(p.shot!==undefined)assert(scenes[id].movie[p.shot]);
  }
  for(const s of ['clear','challenge','gate','ending','rescue'])assert(result.pages.some(p=>p.scene===s));
  assert.equal(result.pages.filter(p=>p.scene==='challenge').length,result.zones-1);
  assert.equal(result.pages.filter(p=>p.scene==='clear').length,result.zones+1);
  await click('#play');
  if(id==='X4')await click('#stages [aria-label="'+(zero?'ZERO':'X')+'"]');
  await scene('opening');
  assert.deepEqual(await page.evaluate(()=>[game.zone.id,game.zero,game.time]),['intro',zero,0]);
  await click('#story-next');
  assert.equal(await page.textContent('#story strong'),zero?'傑洛':'艾克斯');
  assert(await page.evaluate(()=>{
    const story=document.querySelector('#story');
    return story.clientHeight>=story.scrollHeight-1&&story.querySelector('canvas').clientHeight>40;
  }));
  await skip();
  await page.evaluate(()=>{
    const {checkpoint,path}=game.map;
    Object.assign(game.p,checkpoint,{floor:path.find(f=>f.kind==='+')});
  });
  await scene('rescue');
  const paused=await page.evaluate(()=>game.time);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>game.time),paused);
  await skip();
  await page.evaluate(()=>game.fall());
  await click('#resume');
  await state('play');
  await page.waitForFunction(t=>game.time>t+.1,paused);
  assert.equal(await page.evaluate(()=>game.savePoint),1);
  await page.evaluate(()=>game.mode='clear');
  await scene('clear');await skip();await click('#resume');
  await click('#intro');
  await scene('opening');await click('#leave');
  await page.waitForSelector('#stages[data-view=stages]');
  // The password predates the prologue. Existing players keep the stage grid.
  await page.evaluate(()=>localStorage.setItem('miabubu.rockman.'+RingId+'.v1',JSON.stringify({stage1:{clear:true}})));
  await launch();await click('#play');
  if(id==='X4')await click('#play');
  await page.waitForSelector('#stages[data-view=stages]');
  await page.evaluate(()=>localStorage.clear());
  await launch();await click('#demo');await scene('opening');await skip();
  await page.evaluate(()=>game.mode='clear');
  await scene('clear');await skip();await scene('challenge');
  assert(await page.evaluate(()=>game.zone===RingOrder[0]));
  assert.equal(await page.getAttribute('#pilot','aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS',id,zero?'ZERO':'X',result.zones,'stages, checkpoint, replay, legacy saves and auto');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined});
  try{
    for(const id of Object.keys(scenes))await check(browser,id,false);
    await check(browser,'X4',true);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
