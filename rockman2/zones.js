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

// Episode 2 has individually authored approaches. Each string is a section ending
// at a collectible or rest stop. Short runs alternate with longer climbs.
// > < conveyors, l ladder, v sinking leaf, ~ current, | pulse gate, ! spikes,
// ^ spring, m lift, f drone, h hopper, r sentry, * star, + rest stop.
const starRingRoutes=[
  // 珊瑚井 — descend through the shoals, then ride the current out.
  ['0 1r 2f 3 2h 1m 0~ 0f 1*',
   '1! 2m 3~ 2f 1~ 0h 0! 1r 2m 1+',
   '0~ 1m 2f 3~ 2! 1h 0~ 0f 1*',
   '2m 3f 4 3~ 2r 1! 0~ 1m 2*',
   '2h 1f 0! 1~ 2r 1m 0+'],
  // 雲端航港 — paired launch pads above alternating decks.
  ['0 0f 1^ 4 3m 2f 1 0^ 3*',
   '2f 1m 2^ 4r 3h 2 1f 0+',
   '0^ 3m 2f 1^ 4 3f 2*',
   '2m 3f 1 0r 0^ 3 2^ 4f 3*',
   '2f 1m 0^ 3r 2m 1f 0+'],
  // 赤色快線 — a safe runway introduces each pulse before the downhill sprint.
  ['0 0> 0| 1r 2> 2| 1*',
   '1f 0| 1> 2r 3| 2> 1+',
   '1| 1> 2| 3f 2*',
   '2> 2| 1> 1| 0h 0*',
   '0> 1| 2r 1| 0+'],
  // 熔岩回廊 — island hopping between hot vents.
  ['0 0r 1! 2 1m 0| 1*',
   '1h 0! 2m 2f 1m 0! 1+',
   '2| 2m 1! 2r 3m 2*',
   '1f 0| 1m 2m 1h 0*',
   '1! 2m 3| 2f 1m 0+'],
  // 螢光林地 — solid roots, then a canopy that bends underfoot.
  ['0 0h 1r 2v 2v 1h 0f 1*',
   '2v 3f 2v 1h 0l 5 4v 3f 2+',
   '1h 0v 1v 2r 3v 3f 2*',
   '1l 6 5v 4v 3v 2f 1h 0*',
   '0h 1v 2v 3f 2h 1v 0+'],
  // 齒輪工場 — reverse the belts after the service shaft.
  ['0 0> 0r 1> 1! 2h 1< 1*',
   '1r 0< 0! 1l 6 5f 4> 3r 2+',
   '2< 2h 1< 1! 2r 2> 2*',
   '2> 2f 1! 0< 1r 2< 2*',
   '1h 0> 1! 2< 2r 1> 0+'],
  // 極夜稜鏡 — short, slippery terraces and a high bypass.
  ['0 1h 2 1! 0r 1*',
   '2l 6 5f 4 3h 2+',
   '2f 1! 0 1r 2*',
   '3 2| 1m 0h 1*',
   '2r 1! 0+'],
  // 雷電高塔 — three climbs separated by exposed gantries.
  ['0 0r 1l 6 5f 4m 3h 2 1*',
   '0r 1! 2m 3f 2| 1r 0l 6 5h 4m 3+',
   '2f 1m 0| 1r 2! 3f 2m 1*',
   '0h 1r 2l 6 5f 4| 3r 2m 1*',
   '2! 3f 2| 1h 0m 1r 0+'],
  // 威利城堡 — ascent, machinery, flooded vault, long relay, gauntlet, core.
  ['0 1r 2l 6 5f 4v 3*','2f 1^ 4m 3r 2+','1l 6 5h 4m 3*',
   '2^ 4f 3v 3v 2r 1*','0^ 3m 2f 1h 0+'],
  ['0 0< 1r 2m 1*','1! 2> 2h 1< 0+','0r 1m 2| 2*',
   '2< 1! 2f 1*','0> 1| 1r 0+'],
  ['0 1~ 2f 1*','0! 1m 0+','0~ 1h 2*','1m 2~ 1*','1r 0+'],
  ['0 0r 1| 2m 3f 2> 1! 0*',
   '1v 2v 3h 2| 1l 6 5f 4m 3r 2+',
   '1! 2m 1| 0f 1< 1r 2*',
   '1> 2| 2h 1! 0l 5 4r 3f 2*',
   '1m 0| 1r 2> 2! 1m 0+'],
  ['0 0> 1r 2h 1| 0*','1v 2f 3h 2m 1r 0+',
   '0f 1~ 2! 3r 2*','1< 1h 2m 3f 2*','1| 0r 1h 0+'],
  ['0 0*','0| 1+','1*','0r 0*','0+']
].map(sections=>sections.join(' ').split(' '));

function buildRoute(index,scene){
  if(RingId==='2')return starRingRoutes[index];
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
  return zones;
})();
const RingOrder=[...Array.from(RingEpisode.order,Number),...RingZones.slice(8).map(z=>z.index)].map(i=>RingZones[i]);
const ringOpen=(z,wins)=>z.index<8||RingZones.slice(0,z.index).every(a=>wins.includes(a.index));
const RingPowers=['星光彈',...RingZones.slice(0,8).map(z=>z.power)];
const RingColors=['#57ddff',...RingZones.map(z=>z.color)];
const starRingWidths={'>':324,'<':324,'|':300,'~':220,l:232,v:152};
function ringMap(zone) {
  const path=[], ledges=[], foes=[], drops=[], traps=[];
  let x=0, checkpoint;
  const route=zone.route,seed=zone.index+RingSeed*17;
  for(let i=0;i<route.length;i++){
    const [tier,kind]=route[i], y=296-Number(tier)*32;
    const special=RingId==='2' && starRingWidths[kind];
    const w=special || (i===0?390:kind==='m'?148:kind==='!'?288:kind==='+'?300:192+(i*43+seed*35)%72);
    const mid=x+w/2;
    const floor={x,y,w,kind,base:y,phase:i*1.5};
    path.push(floor);
    if(kind==='l'){
      const landing={x:x+w-78,y:296-Number(route[i+1][0])*32,w:78,thin:true,landing:true};
      ledges.push(landing);
      floor.ladder={x:x+w-38,landing};
    }else if(kind==='>'||kind==='<'){
      floor.belt=kind==='>'?68:-68;
    }else if(kind==='|'){
      traps.push({x:mid-9,w:18,y,pulse:true,phase:i*.57});
    }else if(kind==='*'){
      ledges.push({x:mid-52,y:y-100,w:104,thin:true});
      drops.push({x:mid,y:y-127,kind:'star'});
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
    const joined=RingId==='2'&&(floor.ladder||floor.belt||kind==='|'||route[i+1]?.[1]==='l');
    const gap=joined||i===0||kind==='+'?0:kind==='^'?158:46+((i*57+seed*39)%55);
    x+=w+gap;
  }
  const arena=x;
  path.push({x,y:296,w:640,base:296});
  return {path,platforms:path.concat(ledges),foes,drops,traps,checkpoint,arena,width:x+640};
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
