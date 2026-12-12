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

function buildRoute(index,scene){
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
function ringMap(zone) {
  const path=[], ledges=[], foes=[], drops=[], traps=[];
  let x=0, checkpoint;
  const route=zone.route,seed=zone.index+RingSeed*17;
  for(let i=0;i<route.length;i++){
    const [tier,kind]=route[i], y=296-Number(tier)*32;
    const w=i===0?390:kind==='m'?148:kind==='!'?288:kind==='+'?300:192+(i*43+seed*35)%72;
    const mid=x+w/2;
    const floor={x,y,w,kind,base:y,phase:i*1.5};
    path.push(floor);
    if(kind==='*'){
      ledges.push({x:mid-52,y:y-100,w:104,thin:true});
      drops.push({x:mid,y:y-127,kind:'star'});
    }else if(kind==='+'){
      if(!checkpoint)checkpoint={x:x+45,y};
      drops.push({x:mid,y:y-30,kind:'life'});
    }else if(kind==='!'){
      traps.push({x:mid-34,w:68,y});
    }else if(kind==='^'){
      floor.pad=x+w-45;
    }else if(kind && kind!=='m'){
      const flying=kind==='f';
      foes.push({kind,x:mid,y:y-(flying?88:17),cx:mid,cy:y-17,range:w/2-22,
        hp:kind==='r'?4:3,t:i,cd:1.1,hit:0});
    }
    if(i>0 && i%3===1) drops.push({x:x+w-22,y:y-31,kind:'cell'});
    x+=w+((i===0||kind==='+')?0:kind==='^'?158:46+((i*57+seed*39)%55));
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
