'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const files=['characters.js','ninja/game.js','ninja/pilot.js'];
const {Game,cats,stages,pilot,roster,health,span}=vm.runInThisContext('(()=>{'+files.map(file=>
  fs.readFileSync(path.join(__dirname,'..',file),'utf8')).join('\n')+
  '\nreturn {...Ninja,pilot:ninjaPilot,roster:ArcadeCharacters.list}})()');
const dt=1/120;
assert.deepEqual(cats.map(c=>c.name),roster.map(c=>c.name));
assert.equal(cats.length,6);
assert.equal(stages.length,6);
let cleared=0;
// 所有角色的單人以及有序雙人組合都走完整條路線，每關只准送出玩家的按鍵。
for(const invincible of [false,true])for(let c=0;c<6;c++)for(let d=-1;d<6;d++){
  if(c===d)continue;
  const team=d<0?[c]:[c,d];
  let bank=0;
  const g=new Game();
  g.invincible=invincible;
  for(let i=0;i<stages.length;i++){
    g.start(i,team,bank);
    let bossSeen=false;
    for(let n=0;n<120*80&&g.mode==='play';n++){
      g.step(dt,pilot(g));
      if(g.boss)bossSeen=true;
    }
    const msg=team.join('/')+' '+stages[i].name;
    assert.equal(g.mode,i===5?'ending':'clear',msg);
    assert.equal(g.kos,stages[i].waves.join('').length+(d<0?0:4),msg);
    assert.equal(g.cam,span*3,msg);
    assert(bossSeen&&!g.boss,msg);
    assert(g.score>bank&&g.bestCombo>=3,msg);
    if(invincible)assert(g.players.every(p=>p.hp===health));
    bank=g.score;
    cleared++;
  }
}
const g=new Game();
g.start(0,[0,1]);
let [a,b]=g.players;
g.step(dt,[{up:true,right:true,jumpPressed:true},{down:true,left:true}]);
assert(a.y<186&&a.x>72&&a.z>0);
assert(b.y>210&&b.x<108&&b.z===0);
g.swap(a);assert.equal(a.cat,2);
g.swap(b,-1);assert.equal(b.cat,0);
g.start();
a=g.players[0];
const e=g.enemies[0];
e.x=a.x+24;e.y=a.y+30;e.spawn=0;
g.strike(a);assert.equal(e.hp,e.max,'不同深度不可命中');
e.y=a.y;g.strike(a);assert(e.hp<e.max);
g.start(3,[4,1]);
[a,b]=g.players;
a.energy=b.energy=100;
b.hp=10;
g.special(a);
assert.equal(b.hp,22);assert.equal(a.energy,0);
g.special(b);
assert(g.enemies.every(foe=>foe.cold>0));
g.start(1,[0],7800);
a=g.players[0];
for(let n=0;n<3;n++){
  a.hp=1;a.immune=0;
  g.hurt(a,g.enemies[0]);
  if(n===2)break;
  assert.equal(g.revives,1-n);
  for(let i=0;i<170;i++)g.step(dt,[{}]);
  assert.equal(a.hp,health);
}
assert.equal(g.mode,'over');assert.equal(g.bank,7800);
g.start(1,[0,2],g.bank);assert.equal(g.score,7800);
g.revives=0;
for(const p of g.players){
  p.hp=1;g.hurt(p,g.enemies[0]);
  assert.equal(g.mode,p.id===0?'play':'over');
}
console.log('PASS 忍者喵 2　'+cleared+' 次通關，另驗證走位、換角、忍術、復活及重試');
