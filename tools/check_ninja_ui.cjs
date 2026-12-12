'use strict';
// 以瀏覽器的 Gamepad API 模擬兩個標準控制器，可傳入封裝後的 HTML 路徑測試離線版。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME_BIN});
  try{
    const file=process.argv[2];
    const page=await b.newPage({hasTouch:true,viewport:{width:1280,height:840},offline:!!file});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>errors.push(r.url().slice(0,80)));
    page.setDefaultTimeout(6000);
    await page.goto(file?pathToFileURL(path.resolve(file)).href:
      new URL('/ninja/',process.env.ARCADE_URL||'http://127.0.0.1:8000').href);
    await page.waitForSelector('#play:enabled');
    await page.evaluate(()=>{
      const draw=NinjaView.prototype.draw;
      NinjaView.prototype.draw=function(game){window.current=game;draw.call(this,game);};
      const pads=[0,1].map(index=>({index,connected:true,axes:[0,0],buttons:[]}));
      navigator.getGamepads=()=>pads;
      window.setButton=(id,key,on)=>{
        pads[id].buttons[key]={pressed:on};window.__arcadeShell.poll();
      };
      window.tap=(i,k)=>{setButton(i,k,true);setButton(i,k,false);};
      tap(0,13);tap(0,0);
    });
    await page.waitForSelector('#menu');
    assert.equal(await page.locator('#fighters button').count(),6);
    assert(await page.locator('#p2').isVisible());
    await page.evaluate(()=>{tap(0,15);tap(1,15);tap(0,0);});
    await page.waitForFunction(()=>window.current?.mode==='play');
    assert.deepEqual(await page.evaluate(()=>current.players.map(p=>p.cat)),[1,5]);
    await page.evaluate(()=>{setButton(0,15,true);setButton(1,14,true);tap(1,0);});
    await page.waitForFunction(()=>current.players[0].x>76 && current.players[1].x<104 && current.players[1].z>5);
    await page.evaluate(()=>{setButton(0,15,false);setButton(1,14,false);tap(0,5);tap(1,4);});
    await page.waitForFunction(()=>current.players[0].cat===2&&current.players[1].cat===4);
    await page.evaluate(()=>{tap(0,2);tap(1,2);});
    await page.waitForFunction(()=>current.players.every(p=>p.attack>0));
    await page.evaluate(()=>{tap(1,9);});
    assert(await page.locator('#overlay').isVisible());
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>current.mode==='play');
    await page.keyboard.down('ArrowDown');await page.keyboard.down('w');
    await page.waitForFunction(()=>current.players[0].y>190 && current.players[1].y<205);
    await page.keyboard.up('w');await page.keyboard.up('ArrowDown');
    await page.click('#pause');await page.click('#back');
    await page.setViewportSize({width:390,height:844});
    await page.tap('#play');await page.tap('#fight');
    await page.waitForFunction(()=>current.players.length===1 && current.mode==='play');
    const client=await page.context().newCDPSession(page);
    const points=await page.evaluate(()=>['right','jumpPressed'].map((name,id)=>{
      const b=document.querySelector('[data-key="'+name+'"]').getBoundingClientRect();
      return {id,x:b.x+b.width/2,y:b.y+b.height/2};
    }));
    const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',points.slice(0,1));await touch('touchStart',points);
    await page.waitForFunction(()=>current.players[0].z>4&&current.players[0].x>75);
    assert.equal(await page.locator('.touch .pressed').count(),2);
    await touch('touchCancel',[]);await client.detach();
    assert.equal(await page.locator('.touch .pressed').count(),0);
    const guard=page.locator('.rail').getByRole('checkbox',{name:'測試無敵'});
    const autoplay=page.locator('.rail').getByRole('checkbox',{name:'自動遊玩',exact:true});
    assert(await guard.isVisible(),'遊戲上方應可直接切換測試無敵');
    assert(!await guard.isChecked());
    await guard.check();await autoplay.check();
    await page.waitForFunction(()=>current.mode==='play'&&current.invincible);
    const hit=()=>page.evaluate(()=>{
      const p=current.players[0],hp=p.hp;
      p.immune=0;current.hurt(p,{x:p.x-1});
      return hp-p.hp;
    });
    assert.equal(await hit(),0);
    await page.click('#settings');assert(await page.isChecked('#invincible'));
    await page.uncheck('#invincible');await page.click('#preferences .tool');
    await page.waitForFunction(()=>current.mode==='play'&&!current.invincible);
    assert(!await guard.isChecked());assert(await autoplay.isChecked());
    assert.equal(await hit(),3);
    await autoplay.uncheck();
    await page.click('#settings');await page.check('#invincible');await page.click('#preferences .tool');
    await page.waitForFunction(()=>current.mode==='play'&&current.invincible);
    assert(await guard.isChecked());
    for(const [width,height] of [[320,568],[390,844],[480,360],[568,320],[844,390],[768,1024],[1280,720]]){
      await page.setViewportSize({width,height});
      for(const toggle of [guard,autoplay]){
        assert(await toggle.evaluate(el=>{
          const r=el.getBoundingClientRect();
          return r.left>=0&&r.right<=innerWidth&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
        }),width+'×'+height+' 開關被遮住');
      }
    }
    await page.keyboard.press('p');assert(await page.locator('#overlay').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS 忍者喵 2 選角、雙手把模擬、鍵盤雙人、暫停、雙指觸控、自動遊玩與測試無敵');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
