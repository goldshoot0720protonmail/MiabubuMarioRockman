'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=['episodes','zones','game','pilot'].map(file=>fs.readFileSync(path.join(__dirname,'../rockman2',file+'.js'),'utf8')).join('\n');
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
  for(const mode of id==='X4'?['normal','invincible','zero']:['normal','invincible']){
    game.invincible=mode==='invincible'; game.zero=mode==='zero';
    const wins=[];
    let duration=0;
    for(const zone of RingOrder){
      assert(game.start(zone.index,wins));
      assert.equal(game.map.drops.filter(d=>d.kind==='star').length,3);
      for(let i=0;i<120*110;i++){
        game.step(1/120,ringPilot(game));
        if(game.mode==='lost')game.spawn();
        if(game.mode!=='play')break;
      }
      if(game.mode!=='clear')failed.push([id,mode,zone.name,game.mode,game.lives,Math.round(game.p.x),game.boss?.hp]);
      wins.push(zone.index);
      assert.deepEqual([...readPassword(ringPassword(wins))],wins.slice().sort((a,b)=>a-b));
      duration+=game.time;
    }
    console.log(id,mode,wins.length,'stages',Math.round(duration)+'s');
  }
}
assert.deepEqual(failed,[]);
