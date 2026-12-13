'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=['episodes','zones','game','pilot'].map(file=>fs.readFileSync(path.join(__dirname,'../rockman2',file+'.js'),'utf8')).join('\n');
const tick=1/120;
function checkMoves(id,game,pilot){
  const xSeries=id.startsWith('X');
  game.start(0,[0,1,2,3,4,5,6,7]);
  assert.equal(game.maxHp,xSeries?28:20);
  for(let i=1;i<=9;i++){
    game.select(1);
    assert.equal(game.power,i%9);
  }
  game.step(tick,{runPressed:true});
  assert.equal(game.p.dash>0,xSeries||['3','4','5'].includes(id));
  game.spawn();
  game.step(tick,{jumpPressed:true});
  if(xSeries){
    game.step(tick,{runPressed:true});
    assert(game.p.dash>0&&!game.p.airDash);
    assert.equal(game.p.shield>0,id==='X3');
    game.spawn();
    for(let i=0;i<60;i++)game.step(tick,{left:true,jumpPressed:i===50});
    assert.equal(game.p.wall,-1);
    game.step(tick,{left:true,jumpPressed:true});
    assert(game.p.vx>0&&game.p.vy<0,'Wall jump');
  }else if(id==='6'){
    for(let i=0;i<60;i++)game.step(tick,{});
    assert(game.p.vy>0);
    for(let i=0;i<30;i++)game.step(tick,{run:true});
    assert(game.p.fuel<1&&game.p.vy<0,'Jet pack');
  }
  // Hand a full manual charge to the pilot, including after switching to melee.
  game.spawn();
  for(let i=0;i<130;i++)game.step(tick,{fire:true});
  game.step(tick,pilot(game));
  const beams=id==='X2'?2:Number(xSeries||Number(id)>=4);
  assert.equal(game.shots.filter(s=>s.charged).length,beams,id+' charge');
  if(id==='X4'){
    game.zero=true;
    game.spawn();
    game.select(1);
    for(let i=0;i<130;i++)game.step(tick,{fire:true});
    assert.equal(game.p.charge,1);
    game.select(-1);
    for(let i=0;i<120&&game.p.slash<=0;i++)game.step(tick,pilot(game));
    assert(game.p.slash>0,'ZERO should resume slashing after a charged power');
  }
}
function checkStarRing(game,zones){
  const dt=1/120;
  function stand(index,kind){
    game.start(index);
    const f=game.map.path.find(f=>f.kind===kind);
    Object.assign(game.p,{x:f.x+f.w/2,y:f.y,floor:f});
    return f;
  }
  assert.equal(new Set(zones.map(z=>z.route.join(' '))).size,14);
  for(const z of zones){
    game.start(z.index,zones.slice(0,z.index).map(a=>a.index));
    const {path:floor,arena,sceneChange}=game.map;
    assert.equal(arena,z.route.length*512);
    assert.equal(game.p.y,game.p.floor.y);
    assert.equal(floor.filter(f=>f.exit).length,z.route.length);
    for(const f of floor){
      assert.equal(f.x%32,0);
      assert.equal(f.w%32,0);
      assert.equal((f.base-8)%24,0);
      if(f.exit==='up')assert(f.ladder&&f.ladder.landing.y<f.y);
    }
    assert.equal(sceneChange<arena,[0,7].includes(z.index));
    game.savePoint=1;
    game.spawn();
    assert.equal(game.p.x,game.map.checkpoint.x);
    assert.equal(game.p.floor.kind,'+');
  }
  for(const dir of ['>','<']){
    const f=stand(5,dir),x=game.p.x;
    game.step(dt,{});
    assert.equal(Math.sign(game.p.x-x),dir==='>'?1:-1);
  }
  const leaf=stand(4,'v');
  game.step(dt,{});
  assert(game.p.y>leaf.base);
  game.step(dt,{jumpPressed:true});
  game.step(dt,{});
  game.step(dt,{});
  assert.equal(leaf.y,leaf.base);
  const shaft=stand(7,'l');
  for(let i=0;i<100;i++)game.step(dt,{right:true});
  assert(game.p.x<shaft.x+shaft.w);
  game.step(dt,{up:true});
  assert(game.p.ladder);
  for(let i=0;i<160;i++)game.step(dt,{});
  assert.equal(game.p.floor,shaft.ladder.landing);
  assert.equal(game.p.y,shaft.ladder.landing.y);
  stand(2,'|');
  const gate=game.map.traps.find(t=>t.pulse);
  game.p.iframes=0;
  game.time=3.1-gate.phase;
  game.step(dt,{});
  assert(gate.warning&&!gate.active);
  assert.equal(game.p.hp,game.maxHp);
  game.time=3.5-gate.phase;
  game.step(dt,{});
  assert(gate.active&&!gate.warning);
  assert.equal(game.p.hp,game.maxHp-3);
}
const failed=[];
for(const id of ['2','3','4','5','6','X','X2','X3','X4']){
  const {RingGame,RingZones,RingOrder,RingIntro,ringPilot,ringPassword,readPassword,RingId}=vm.runInNewContext(
    source+'\n;({RingGame,RingZones,RingOrder,RingIntro,ringPilot,ringPassword,readPassword,RingId})',
    {URLSearchParams,location:{search:'?game='+id}});
  assert.equal(RingId,id);
  assert.equal(new Set(RingOrder).size,RingZones.length);
  assert.equal(new Set(RingZones.slice(0,8).map(z=>z.effect)).size,8);
  assert.equal(!!RingIntro,id.startsWith('X'));
  if(RingIntro){
    const {rows,movie}=require('./fc/x-scenes.cjs')[id];
    assert.equal(rows.length,RingZones.length+1);
    assert.equal(movie.length,8);
    for(const [name,height] of [['world',rows.length*192],['story',(rows.length+4)*144]]){
      const atlas=fs.readFileSync(path.join(__dirname,'../rockman2/'+name+id+'.png'));
      assert.equal(atlas.readUInt32BE(16),512);
      assert.equal(atlas.readUInt32BE(20),height);
    }
  }
  if(['2','3','4','5'].includes(id)){
    const atlas=fs.readFileSync(path.join(__dirname,'../rockman2/fc'+id+'.png'));
    assert.equal(atlas.readUInt32BE(16),512);
    assert.equal(atlas.readUInt32BE(20),192*RingZones.length);
    const scenes=require('./fc/scenes'+id+'.cjs');
    assert.equal(scenes.length,RingZones.length);
    assert(scenes.every(pair=>pair.length===2));
  }
  const game=new RingGame();
  assert.equal(game.start(8,[]),false,'Final stage must be locked');
  assert.equal(game.start(9,[0,1,2,3,4,5,6,7]),false,'Gate sequence');
  assert.equal(readPassword(ringPassword([8])),null);
  checkMoves(id,new RingGame(),ringPilot);
  if(id==='2')checkStarRing(new RingGame(),RingZones);
  for(const mode of id==='X4'?['normal','invincible','zero']:['normal','invincible']){
    game.invincible=mode==='invincible'; game.zero=mode==='zero';
    const wins=[];
    let duration=0,stars=0;
    for(const zone of RingIntro?[RingIntro,...RingOrder]:RingOrder){
      assert(game.start(zone.index,wins));
      if(zone.intro)assert.equal(game.map.sceneChange,game.map.checkpoint.x);
      assert.equal(game.map.drops.filter(d=>d.kind==='star').length,3);
      for(let i=0;i<120*110;i++){
        game.step(tick,ringPilot(game));
        if(game.mode==='lost')game.spawn();
        if(game.mode!=='play')break;
      }
      if(id==='2')assert.equal(game.lives,3,zone.name);
      if(game.mode!=='clear'||game.stars.size!==3)failed.push([id,mode,zone.name,game.mode,game.stars.size,game.lives,Math.round(game.p.x),game.boss?.hp]);
      if(id==='5')assert(game.p.assist>0,'Star companion should be active');
      stars+=game.stars.size;
      if(!zone.intro)wins.push(zone.index);
      assert.deepEqual([...readPassword(ringPassword(wins))],wins.slice().sort((a,b)=>a-b));
      duration+=game.time;
    }
    console.log(id,mode,wins.length+Number(!!RingIntro),'stages',stars,'stars',Math.round(duration)+'s');
  }
}
assert.deepEqual(failed,[]);
