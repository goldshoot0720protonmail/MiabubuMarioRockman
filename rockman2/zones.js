'use strict';

// A route describes the terrain from left to right. Each step is 32px above the previous tier.
// The marker after the tier gives that platform a feature. Stars are always on optional ledges.
const terrain=[
  '0 0r 1 2* 1h 0^ 2f 3 1m 0+ 1r 2* 3f 1 0^ 2r 1* 0+',
  '0 1r 0! 1* 2r 1^ 3f 2! 0h 0+ 1r 2* 0! 2m 1f 0^ 2* 1r 0+',
  '0 1h 2* 1f 2^ 4r 2m 1* 0h 1+ 2r 1f 2m 3f 1! 2* 0^ 3r 1+',
  '0 0f 2m 3* 2f 1r 0^ 3h 1! 0+ 2f 1* 2! 3m 2r 0^ 3* 1f 0+',
  '0 0r 1* 0! 2f 3m 2h 1^ 3r 1+ 0! 1r 2* 1f 3m 1! 0^ 2* 1r 0+',
  '0 1f 3m 2* 0h 1f 2m 1! 2r 0+ 1r 0^ 3* 2f 0h 2m 3f 1* 2r 0+',
  '0 0h 1^ 3* 1! 0r 1f 2^ 4m 2f 1+ 0! 2* 3r 1h 0^ 3f 1* 0! 1r 0+',
  '0 1r 2! 1* 2f 1m 0h 1! 2r 1^ 3+ 1f 2* 0! 2m 1h 0^ 3* 2r 1f 0+',
  '0 0r 2f 3* 1! 0^ 3m 2r 0h 1^ 3f 1+ 0! 2* 1r 2f 1h 3m 2r 0^ 3* 1! 2f 0+',
].map(route=>route.split(' '));

// Visible terrain traced from the supplied FC playthrough, in selection order.
// A room has 16 columns and 15 rows of 16px cells. The first character is
// the surface row in hex, or . for a gap. For example, a:6* puts a star on a six-column
// platform at row 10. Width defaults to a full room.
// ↑ and ↓ mark vertical cuts in the footage. The arcade camera unrolls
// them left to right, using ladders, stepped platforms and drops.
// > < conveyors, l ladder, v sinking platform, ~ current, | pulse gate,
// ! spikes, ^ spring, m lift, f drone, h hopper, r sentry, * star, + checkpoint.
const starRingRooms=[
  // 珊瑚井 — waterfall, two drops into the water, spiked channel.
  ['7:4 .:2 7:6 .:2 a:2','a:3 .:2 a:5h .:2 8:4','7:4 .:2 9:3m .:2 8:5*','7:6 .:3 6:7↓',
   '6:6r .:2 8:8↓','c~','cf','c:12 9:4','c:3 a:3 c:3 8:3! a:4','a:4 c:3 9:4 c:5+',
   'c:5 8:5* .:2 c:4','ch','c:4 8:4~ c:4 a:4','a:7r 9:9*','9:6 .:2 8:8','8+'],
  // 雲端航港 — horned clouds, moving lifts, two drops, lower runway.
  ['8','8:5 .:2 7:5f .:2 7:2','7:3 .:2 6:4 .:2 6:5*','6:6m .:3 7:7','7:4 .:2 6:5f .:2 7:3',
   '7:5 .:3 8:5m .:3','8:8f .:3 7:5','8','8h','8+↓','7:6 .:2 8:8↓',
   'b:6 .:2 9:8','9:7m .:2 8:7','8:5 .:2 8:7f .:2','8:5* .:2 6:4 .:2 5:3','8:5 .:2 8:5m .:2 8:2',
   '8:4 .:2 8:4f .:2 6:4','6:5* .:2 5:7 .:2','8:4 .:2 6:4 .:2 6:4','8r','8+','8'],
  // 赤色快線 — the upper and lower beam shafts are separated by a runway.
  ['a:10 d:6↓','8:6 b:10↓','7:8| a:8↓','9:7 c:9>↓','b:8 9:8|↓','7:6 a:10↓',
   '8:7* b:9↓','6|','6:7 9:9>↓','9:6 b:10↓','7:8| a:8↓','a:7 c:9+↓',
   '7:8> a:8↓','a:7 b:9|↓','6:8* 9:8↓','8:7 c:9↓','c>','c:6 a:10r','a:7* b:9','8+','8'],
  // 熔岩回廊 — lava, narrow pillars, two shafts and a disappearing bridge.
  ['b','b:4 .:2 b:5h .:2 b:3','b:7 .:2 b:7*','b:4 .:2 8:5 .:2 a:3','a:4 .:2 8:5f .:2 a:3','a:5 .:2 a:4 .:2 9:3',
   'b:6m .:2 8:8','8:5 .:2 5:9↓','b+↓','a:5 .:2 9:5 .:2 8:2','8!','a:7m .:2 7:7*',
   'a:4 .:2 8:4 .:2 8:4m','8:5 .:2 6:5 .:2 8:2','8:8f 8:8m','a*↓','9:6 b:10↓','a+','a'],
  // 螢光林地 — canopy, burrows, open branches and the return to the forest.
  ['c','b:8h c:8','a:12r b:4','b:4 c:12','c:10 9:6↓','7:7 c:9↓',
   'b:6h a:5 b:5','a:10 8:6','b:4 9:4 8:8','8:7f c:9↑','8:7* c:9↑',
   '8:4 8:4 7:4 6:4','8:7v .:2 6:7v','6:5 .:2 a:9+','8:4v .:2 6:6* .:2 5:2','5:8 b:8↓',
   'b:6h c:10↓','6:5 8:4 a:4 c:3↓','c:6 9:5 7:5↓','7:5 c:11','a:8 8:8*','8h','8+','8'],
  // 齒輪工場 — upper belts, service shaft, exposed gears and steps.
  ['b>','b:10 8:6','8<','8r','c:8 .:2 c:6','a:7 .:2 c:7','8>','b','b:4 9:6* .:2 7:4',
   '6:7 .:2 a:7↓','a+↓','bl','6:5 .:2 8:6 .:1 8:2','8<','b:5 .:2 8:7 .:2','b:8h c:8',
   'c:4 a:4 8:4 6:4','6:4 5:4 .:2 7:6*','b:6 .:2 c:8','a:6* 8:8 a:2','8+','8'],
  // 極夜稜鏡 — corridors above seven successive drops.
  ['a','ar','a:7 .:2 a:7*','a:6 d:10','a:6 d:10!↓','7:4 b:12↓','a:7 c:9↓','7:7 c:9↓',
   'b:6f c:10↓','a:5 b:6 d:5↓','7:5 8:5* b:6↓','6:8 d:8+↓','d','d:6 9:10',
   'd:7* b:9','b:6h b:10','b:4 .:2 8:6 .:2 6:2','9+','9'],
  // 雷電高塔 — alternate gantries and ladder climbs.
  ['c:8 c:8↑','8:6 6:6* b:4↑','7:5 a:6 b:5','7:7 b:9↑','8:6 b:10↑','7:7m a:9↑',
   '6:5 b:11','b:6f 9:7 .:1 8:2','7:6 9:8* c:2↑','6:6 a:10↑','7:6+ c:10↑','8:6 b:10↑',
   '7:5f b:11↑','7:6 a:10↑','6:6 9:8* c:2↑','6:5 a:11↑','6:6 a:10↑','8:6 b:10↑','7:6 8:6 a:4','8+','8'],
  // Castle 1 — the outer wall and the isolated blocks above the chasm.
  ['c','b:4 a:4 b:4 c:4','b:4 c:4 b:4 a:4','b:4 c:12h','c:8 6:8*','c:8 b:4 c:4','b:4 a:4 b:4 a:4',
   'c:6 6:8 .:2','a:6 c:10↑','7:7 b:9↑','7:7 9:9↑','6:6 c:10↑','8:7m b:9↑',
   '6:5 9:7* b:4↑','7+','c','c:5 .:2 b:7 .:2','b:8 .:2 9:6*','9:5 .:2 7:5 .:2 8:2','8'],
  // Castle 2 — turbine hall, belts and spike pit.
  ['9:6 5:8 a:2','a:6 c:6 d:4','c:8! c:8','c>','a:8f c:8','c*↓','7:8 b:8↓',
   '7:6* b:10↓','a:6 c:10↓','a+','a<','ah','a:10 6:6','7*','6>↓','8:9 c:7↓','c'],
  // Castle 3 — water shaft and the channel of raised columns.
  ['a:9 d:7↓','7:7 b:9↓','8:5 c:11↓','a:6~ .:2 a:8','a:4 .:2 b:4 .:2 a:4','a:5 .:2 a:7* .:2',
   'c:6 8:10','8+↓','b~↓','7:8* b:8↓','a:8 d:8↓','8:6 b:10↓','c:6 8:10','c*','c','c'],
  // Castle 4 — ladder banks, lift maze and approach.
  ['c:8 c:8↑','8:8* a:8↑','6:6 a:10↑','7:6 9:8! c:2↑','8:6m b:10↑','6:6 9:6* c:4↑',
   '7+','b↓','9:7m .:2 7:7↓','7:5 .:2 9:8m .:1↓','8:4 .:2 a:6m .:2 a:2↓',
   '7:7* a:9↓','c','ch','c:8 .:2 c:6','c'],
  // Castle 5 — the teleporter hub and eight return visits.
  ['c','b*','a>','9h','b+','9*','a!','bf','a*','c'],
  // Castle 6 — descending tunnel and last chamber.
  ['a*','b:8 c:8+','b:7 9:9*','9|','9*','9:6 6:6 a:4','c']
];

function starRingTerrain(rooms){
  const steps=[];
  for(const [index,room] of rooms.entries()){
    const exit=room.endsWith('↑')?'up':room.endsWith('↓')?'down':'right';
    let column=0;
    for(const run of room.replace(/[↑↓]/g,'').split(' ')){
      const [,surface,width,kind]=run.match(/^([.1-9a-e])(?::(\d+))?([<>lrhfvm|!~+*^]?)$/);
      const count=Number(width||16);
      if(surface!=='.'){
        // Map a 256 × 240 room into the widescreen playfield. Anchor row
        // twelve to the arena floor, retaining 16 columns and 15 rows.
        steps.push({x:(index*16+column)*32,w:count*32,y:8+parseInt(surface,16)*24,kind});
      }
      column+=count;
    }
    if(column!==16)throw new Error('Invalid room '+index);
    const last=steps.at(-1);
    last.exit=exit;
    if(exit==='up')last.kind='l';
  }
  return steps;
}

function buildRoute(index,scene){
  if(RingId==='2')return starRingRooms[index];
  const first=terrain[(scene+RingSeed+index)%9];
  const second=terrain[(scene+index*2+RingSeed*4)%9];
  // Combine two halves at a safe rest stop. Each half has a different skyline.
  const route=first.slice(0,first.findIndex(part=>part.endsWith('+'))+1);
  if(index>=8)route.splice(2,0,'1r','2m',index%2?'1h':'0!');
  route.push(...second.slice(second.findIndex(part=>part.endsWith('+'))+1));
  // Three optional stars, including one before the checkpoint.
  const stars=route.flatMap((part,i)=>part.endsWith('*')?[i]:[]);
  if(stars.length>3)route[stars[1]]=route[stars[1]][0]+'r';
  if(stars.length<3)route.splice(2,0,'2*');
  return route;
}
// Keep the prologue outside the numbered slots used by powers, saves and passwords.
const RingIntro=(()=>{
  if(!RingX)return null;
  const [name,boss,scene,style,route]={
    X:['夜襲高速公路','霸法',4,2,'0 0r 0* 1h 1> 0+ 0f 1* 1r 0 0* 0+'],
    X2:['荒漠兵工廠','巨型機械 CF-0',1,7,'0 0> 1* 1f 0r 0+ 1* 2h 1m 0* 0r 0+'],
    X3:['獵人總部','巨型機甲瑪歐',3,6,'0 1f 2* 1r 0h 0+ 1r 1* 2f 1* 0h 0+'],
    X4:['空中都市','巨龍機甲',6,3,'0 0f 1* 1> 2r 1+ 0* 0h 1m 2* 1f 0+']
  }[RingId];
  return {name,boss,scene,style,route:route.split(' '),index:-1,id:'intro',intro:true,weak:-1,color:'#6ee7ff'};
})();
const RingZones=(()=>{
  const {names,bosses,powers,scenes,styles,effects,forts,order}=RingEpisode;
  const colors=['#42d5ff','#ff794b','#63ee99','#ffc83e','#bf8fff','#22e4dc','#ff87bb','#a9ddff','#ff5473'];
  const zones=names.split(' ').map((name,index)=>{
    const scene=Number(scenes[index]);
    return {index,id:'stage'+(index+1),name,scene,boss:bosses.split(' ')[index],power:powers.split(' ')[index],
      color:colors[scene],style:Number(styles[index]),effect:Number(effects[index]),
      weak:Number(order[(order.indexOf(String(index))+7)%8]),route:buildRoute(index,scene)};
  });
  for(const [label,count] of forts)for(let i=1;i<=count;i++){
    const index=zones.length,scene=i===count?8:(index+RingSeed)%8;
    const name=label+(count>1?' '+i:'');
    zones.push({index,id:'gate'+(index-7),name,scene,boss:['流光','鐵壁','風暴','灼熱','時空','潮汐','追星','霜凍'][(index+RingSeed)%8]+'守衛',
      weak:-1,style:(RingSeed+index)%8,route:buildRoute(index,scene),color:colors[scene]});
  }
  const last=zones.at(-1);
  last.final=true;last.boss='暗星核心';
  if(RingX){
    const guards={
      X:['機械蜘蛛','巨壁之眼','機械暴龍','西格瑪'],
      X2:['巴雷恩','薩格斯','亞吉爾','再戰守衛','西格瑪病毒'],
      X3:['合體守衛','霸法','多普拉博士','凱撒西格瑪'],
      X4:['卡尼爾','達布魯','將軍','西格瑪']
    }[RingId];
    guards.forEach((boss,i)=>zones[8+i].boss=boss);
  }
  return zones;
})();
const RingOrder=[...Array.from(RingEpisode.order,Number),...RingZones.slice(8).map(z=>z.index)].map(i=>RingZones[i]);
const ringOpen=(z,wins)=>z.index<8||RingZones.slice(0,z.index).every(a=>wins.includes(a.index));
const RingPowers=['星光彈',...RingZones.slice(0,8).map(z=>z.power)];
const RingColors=['#57ddff',...RingZones.map(z=>z.color)];
function ringMap(zone) {
  const path=[], ledges=[], foes=[], drops=[], traps=[];
  let x=0, checkpoint;
  const rooms=RingId==='2',route=rooms?starRingTerrain(zone.route):zone.route,seed=zone.index+RingSeed*17;
  for(let i=0;i<route.length;i++){
    const step=route[i];
    const kind=rooms?step.kind:step[1],y=rooms?step.y:296-Number(step[0])*32;
    const w=rooms?step.w:(i===0?390:kind==='m'?148:kind==='!'?288:kind==='+'?300:192+(i*43+seed*35)%72);
    if(rooms)x=step.x;
    const mid=x+w/2;
    const floor={x,y,w,kind,base:y,phase:i*1.5};
    if(rooms)floor.exit=step.exit;
    path.push(floor);
    if(kind==='l'){
      const landing={x:x+w-78,y:route[i+1].y,w:78,thin:true,landing:true};
      ledges.push(landing);
      floor.ladder={x:x+w-38,landing};
    }else if(kind==='>'||kind==='<'){
      floor.belt=kind==='>'?68:-68;
    }else if(kind==='|'){
      traps.push({x:mid-9,w:18,y,pulse:true,phase:i*.57});
    }else if(kind==='*'){
      const top=Math.max(94,y-100);
      ledges.push({x:mid-52,y:top,w:104,thin:true});
      drops.push({x:mid,y:top-27,kind:'star'});
    }else if(kind==='+'){
      if(!checkpoint)checkpoint={x:x+45,y};
      drops.push({x:mid,y:y-30,kind:'life'});
    }else if(kind==='!'){
      traps.push({x:mid-34,w:68,y});
    }else if(kind==='^'||kind==='~'){
      floor.pad=x+w-45;
    }else if(['r','f','h'].includes(kind)){
      const flying=kind==='f';
      foes.push({kind,x:mid,y:y-(flying?88:17),cx:mid,cy:y-17,range:w/2-22,
        hp:kind==='r'?4:3,t:i,cd:1.1,hit:0});
    }
    if(i>0 && i%3===1) drops.push({x:x+w-22,y:y-31,kind:'cell'});
    if(!rooms){
      const gap=i===0||kind==='+'?0:kind==='^'?158:46+((i*57+seed*39)%55);
      x+=w+gap;
    }
  }
  const arena=rooms?zone.route.length*512:x;
  // In the video Bubble dives after two drops and Crash reaches the
  // night sky on the seventh climb. Other stages change at the boss door.
  let sceneChange=zone.intro?checkpoint.x:arena;
  if(rooms&&(zone.index===0||zone.index===7)){
    const turn=zone.index===0?path.filter(f=>f.exit==='down')[1]:path.filter(f=>f.exit==='up')[6];
    sceneChange=turn.x+turn.w;
  }
  path.push({x:arena,y:296,w:640,base:296});
  return {path,platforms:path.concat(ledges),foes,drops,traps,checkpoint,sceneChange,arena,width:arena+640};
}

// The password stores clears only. The edition and checksum guard against typos.
function ringPassword(wins){
  const mask=wins.reduce((m,i)=>m|(1<<i),0);
  return RingId+'-'+mask.toString(36).padStart(4,'0').toUpperCase()+'-'+String((mask*31+RingSeed*29+17)%97).padStart(2,'0');
}
function readPassword(input){
  const code=input.trim().toUpperCase();
  const mask=parseInt(code.split('-')[1],36);
  const wins=RingZones.filter(z=>mask&(1<<z.index)).map(z=>z.index);
  if(ringPassword(wins)!==code||!wins.every(index=>ringOpen(RingZones[index],wins)))return null;
  return wins;
}
