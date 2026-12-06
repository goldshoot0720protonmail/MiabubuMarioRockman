'use strict';
const ROCK_MASTERS=['cut','elec','ice','fire','bomb','guts'];
const ROCK_MISSIONS=[...ROCK_MASTERS,'wily1','wily2','wily3','wily4'];
const ROCK_META={
  cut:['剪刀人','Cut Man','#ef7756','#574251','伐木工場'],
  guts:['力量人','Guts Man','#efab51','#594b3a','採石場'],
  ice:['冰凍人','Ice Man','#94dce5','#3a5979','極地研究所'],
  bomb:['炸彈人','Bomb Man','#b7d777','#3d5551','拆除工地'],
  fire:['火焰人','Fire Man','#f17b50','#703b45','焚化設施'],
  elec:['電力人','Elec Man','#ffda65','#44476b','發電塔'],
  wily1:['威利城 I','Yellow Devil','#f2c257','#554461','黃色惡魔'],
  wily2:['威利城 II','Copy Robot','#78d7e3','#365361','複製機器人'],
  wily3:['威利城 III','CWU-01P','#8ad7cb','#375575','泡泡機器群'],
  wily4:['威利城 IV','Wily Machine','#fba96d','#544768','威利機械一號']
};
const ROCK_BOSSES={cut:'剪刀人',guts:'力量人',ice:'冰凍人',bomb:'炸彈人',fire:'火焰人',elec:'電力人',devil:'黃色惡魔',copy:'複製機器人',bubbles:'CWU-01P',machine:'威利機械一號'};
const ROCK_WEAPONS={
  buster:['P','手炮','#63d4ed',0],cut:['C','迴旋剪刀','#eed4c5',1],guts:['G','超級手臂','#efb758',2],
  ice:['I','冰凍斬','#aae8ff',1],bomb:['B','超級炸彈','#a8d77c',1],fire:['F','火焰風暴','#ff9666',1],
  elec:['E','雷電光束','#ffdc5e',1],magnet:['M','磁力光束','#dd96e7',1]
};
const ROCK_WEAPON_ORDER=Object.keys(ROCK_WEAPONS);
// FC damage per hit, in P, C, G, I, B, F, E order: https://gcgx.games/rockman/enemy.html
const ROCK_DAMAGE={
 cut:[3,1,14,0,2,3,1],guts:[2,1,1,0,10,2,1],ice:[1,2,0,0,4,1,10],
 bomb:[2,2,0,0,1,4,2],fire:[2,2,0,4,1,1,1],elec:[1,10,4,0,2,1,1],
 devil:[2,2,0,0,0,2,4],copy:[1,1,0,0,2,2,2],
 bubbles:[2,2,20,0,7,2,4],machine:[1,1,1,1,1,4,1],capsule:[1,1,1,0,1,1,1]
};
const ROCK_WEAKNESS={cut:'guts',elec:'cut',ice:'elec',fire:'ice',bomb:'fire',guts:'bomb',
  devil:'elec',copy:'fire',bubbles:'guts',machine:'fire',capsule:'buster'};
function rockBossForm(boss){return boss.type==='machine'&&boss.phase?'capsule':boss.type;}
function rockBossHealth(boss){return boss.type==='bubbles'?(8-boss.unit)*4:boss.hp;}
const ROCK_WIDTH=256,ROCK_HEIGHT=240;
const rockClamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const intersects=(a,b)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
function cleanRockProgress(value={}){
  return {cleared:ROCK_MASTERS.filter(id=>value?.cleared?.includes?.(id)),magnet:value?.magnet===true,
    fortress:rockClamp(Number.isInteger(value?.fortress)?value.fortress:1,1,4),complete:value?.complete===true};
}
