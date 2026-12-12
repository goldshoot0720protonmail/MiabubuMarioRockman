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
const failed=[];
for(const id of ['2','3','4','5','6','X','X2','X3','X4']){
  const {RingGame,RingZones,RingOrder,ringPilot,ringPassword,readPassword,RingId}=vm.runInNewContext(
    source+'\n;({RingGame,RingZones,RingOrder,ringPilot,ringPassword,readPassword,RingId})',
    {URLSearchParams,location:{search:'?game='+id}});
  assert.equal(RingId,id);
  assert.equal(new Set(RingOrder).size,RingZones.length);
  assert.equal(new Set(RingZones.slice(0,8).map(z=>z.effect)).size,8);
  const game=new RingGame();
  assert.equal(game.start(8,[]),false,'Final stage must be locked');
  assert.equal(game.start(9,[0,1,2,3,4,5,6,7]),false,'Gate sequence');
  assert.equal(readPassword(ringPassword([8])),null);
  checkMoves(id,new RingGame(),ringPilot);
  for(const mode of id==='X4'?['normal','invincible','zero']:['normal','invincible']){
    game.invincible=mode==='invincible'; game.zero=mode==='zero';
    const wins=[];
    let duration=0,stars=0;
    for(const zone of RingOrder){
      assert(game.start(zone.index,wins));
      assert.equal(game.map.drops.filter(d=>d.kind==='star').length,3);
      for(let i=0;i<120*110;i++){
        game.step(tick,ringPilot(game));
        if(game.mode==='lost')game.spawn();
        if(game.mode!=='play')break;
      }
      if(game.mode!=='clear'||game.stars.size!==3)failed.push([id,mode,zone.name,game.mode,game.stars.size,game.lives,Math.round(game.p.x),game.boss?.hp]);
      if(id==='5')assert(game.p.assist>0,'Star companion should be active');
      stars+=game.stars.size;
      wins.push(zone.index);
      assert.deepEqual([...readPassword(ringPassword(wins))],wins.slice().sort((a,b)=>a-b));
      duration+=game.time;
    }
    console.log(id,mode,wins.length,'stages',stars,'stars',Math.round(duration)+'s');
  }
}
assert.deepEqual(failed,[]);
