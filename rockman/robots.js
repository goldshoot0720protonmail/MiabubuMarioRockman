'use strict';
// Stage actors use feet-centred placements from the map, and rectangles while active.
const ROBOT_STATS={
  met:[16,16,1,3],turret:[16,17,3,3],watcher:[15,20,2,3],bat:[17,13,2,2],flea:[12,12,1,3],
  sniper:[19,23,8,4],bigeye:[29,34,16,6],bombomb:[14,16,2,3],picker:[17,22,5,3],
  spine:[18,10,3,3],penguin:[16,16,2,3],flame:[12,16,2,3],cutter:[13,15,5,3],
  octopus:[19,16,3,3],gunner:[16,20,3,3],worm:[15,13,2,3],platform:[22,12,3,3],
  fly:[16,12,2,2],screw:[15,13,3,3],electric:[13,15,3,3],bullet:[10,8,1,3],eye:[13,15,2,3]
};
function createRockEnemy(source,index){
  const type=source.type,[w,h,hp,damage]=ROBOT_STATS[type]||ROBOT_STATS.gunner;
  return {...source,type,x:source.x-w/2,y:source.y-h,w,h,hp,damage,baseX:source.x-w/2,baseY:source.y-h,
    face:-1,vx:0,vy:0,timer:.55+(index%4)*.31,age:0,frozen:0,hurt:0,ground:false};
}
function aimedRockShot(g,e,type,speed,damage){
  const x=e.x+e.w/2,y=e.y+e.h*.5;
  const angle=Math.atan2(g.player.y+10-y,g.player.x+6-x);
  g.shot('foe',type,x,y,Math.cos(angle)*speed,Math.sin(angle)*speed,{damage});
}
function groundRobot(g,e,dt,speed,bounce){
  e.vy=Math.min(e.vy+560*dt,230);
  const hit=g.move(e,speed*dt,e.vy*dt);
  if(hit.floor&&bounce)e.vy=-bounce;
  if(hit.wall)e.face*=-1;
  e.ground=hit.floor;
}
function moveRockEnemy(g,e,dt){
  e.hurt=Math.max(0,e.hurt-dt);
  if(e.frozen>0){e.frozen=Math.max(0,e.frozen-dt);return;}
  e.age+=dt;e.timer-=dt;const p=g.player,aim=Math.sign(p.x-e.x)||1;
  switch(e.type){
    case 'met':case 'screw':case 'turret':
      e.face=aim;e.guarded=e.type!=='turret' && e.timer>.57;
      if(e.timer<=0){for(const vy of [-37,0,37])g.shot('foe','pellet',e.x+7,e.y+6,aim*95,vy,{damage:2});e.timer=2.5;}
      break;
    case 'sniper':case 'picker':case 'gunner':
      e.face=aim;e.guarded=e.type==='sniper'&&e.timer>.92;
      if(e.timer<=0){g.shot('foe',e.type==='picker'?'pick':'pellet',e.x+8,e.y+7,aim*108,e.type==='picker'?-102:0,
        {kind:e.type==='picker'?'arc':'',gravity:265,damage:3});e.timer=e.type==='sniper'?2.1:1.85;}
      groundRobot(g,e,dt,0,0);break;
    case 'flea':case 'bigeye':
      if(e.ground||!e.vx){e.face=aim;e.vx=aim*(e.type==='bigeye'?31:49);}
      groundRobot(g,e,dt,e.vx,e.type==='bigeye'?220:153);break;
    case 'spine':case 'worm':
      if(e.x<0)e.face=1;if(e.x+e.w>256)e.face=-1;
      if(e.ground && !g.solidAt(e.x+(e.face>0?e.w+2:-2),e.y+e.h+3))e.face*=-1;
      groundRobot(g,e,dt,e.face*(Math.abs(p.y-e.y)<18?95:29),0);break;
    case 'watcher':case 'electric':
      e.y=e.baseY+Math.sin(e.age*2)*20;if(e.timer<=0){for(const vy of [-6,6])g.shot('foe','elec',e.x+7,e.y+7+vy,aim*100,0,{damage:3});e.timer=2.1;}break;
    case 'flame':case 'cutter':case 'bombomb':
      e.x=e.baseX+Math.sin(e.age*1.8)*10;e.y=e.baseY-Math.abs(Math.sin(e.age*1.65))*42;
      if(e.type==='bombomb'&&e.timer<=0){g.shot('foe','bomb',e.x,e.y,aim*63,-85,{kind:'arc',gravity:225,life:1.4,damage:3});e.timer=3.1;}break;
    default:
      e.face=aim;e.y=e.baseY+Math.sin(e.age*3.5)*9;e.x+=aim*(e.type==='penguin'?55:29)*dt;
      if(e.timer<=0 && ['octopus','platform','eye'].includes(e.type)){aimedRockShot(g,e,'pellet',85,2);e.timer=2.4;}
      break;
  }
  if(e.y>251)e.gone=true;
}
const BOSS_SIZE={guts:[31,32],devil:[52,52],machine:[55,42],bubbles:[30,30],copy:[15,22]};
function createRockBoss(type,room){
  const [w,h]=BOSS_SIZE[type]||[21,26];
  const cx=room.bossSpawn?.x??194;
  const col=rockClamp(Math.floor(cx/16),0,15);
  let feet=room.bossSpawn?.y;
  if(feet===undefined){const row=room.tiles.findIndex((line,i)=>i>=8 && '#IB='.includes(line[col]));feet=row<0?208:row*16;}
  return {type,x:cx-w/2,y:feet-h,w,h,home:feet,hp:type==='bubbles'?20:28,unit:1,phase:0,age:0,clock:.75,
    vx:0,vy:0,hurt:0,face:-1,ground:false,active:false,vulnerable:false,contact:4,cycle:0,air:false,side:-1};
}
function moveRockBoss(g,b,dt){
  b.age+=dt;b.hurt=Math.max(0,b.hurt-dt);
  if(b.age<.85)return;
  const p=g.player,sign=Math.sign(p.x+6-b.x-b.w/2)||-1;
  b.active=true;b.vulnerable=true;b.clock-=dt;b.face=sign;b.weakBox=null;
  const shoot=(type,vx,vy,extra={})=>g.shot('foe',type,b.x+b.w/2,b.y+b.h*.46,vx,vy,extra);
  const ready=b.clock<=0;
  switch(b.type){
    case 'cut':
      if(ready){b.cycle++;if(b.cycle%2)shoot('cut',sign*139,-16,{w:10,h:9,kind:'return',life:1.4});else{b.vy=-191;b.vx=sign*84;}b.clock=1.15;}
      break;
    case 'guts':
      if(ready&&b.ground){b.vy=-183;b.vx=sign*37;b.clock=1.75;b.air=true;}
      break;
    case 'ice':{
      const step=b.cycle%6;
      const height=step===0 && b.clock>.7?0:[32,16,0,0,16,32][step];
      const target=b.home-b.h-height;
      b.y+=rockClamp(target-b.y,-72*dt,72*dt);
      if(ready){
        shoot('ice',sign*132,0,{w:10,h:5,damage:6});
        b.cycle++;
        b.clock=step===5?1.5:.37;
      }
      return;
    }
    case 'bomb':
      if(ready){shoot('bomb',sign*(68+(b.cycle%3)*24),-111,{w:9,h:9,kind:'arc',gravity:239,life:1.2,damage:4});b.cycle++;if(b.cycle%2===0){b.vy=-193;b.vx=sign*88;}b.clock=1.06;}
      break;
    case 'fire':
      b.vx=Math.abs(p.x-b.x)>85?sign*35:0;
      if(ready){g.shot('foe','fire',b.x,b.y+3,sign*160,0,{w:9,h:21,damage:4});g.shot('foe','ember',p.x,b.home-10,0,0,{w:7,h:10,life:.51,damage:3});b.clock=.93;}
      break;
    case 'elec':
      if(ready){shoot('elec',sign*183,0,{w:17,h:6,damage:7});if(b.cycle++%3===1){b.vy=-190;b.vx=sign*58;}b.clock=.97;}
      break;
    case 'copy':
      b.vx=Math.abs(p.x-b.x)>55?sign*55:0;
      if(!p.ground && b.ground)b.vy=-191;
      if(ready){shoot(g.weapon==='buster'?'pellet':g.weapon,sign*154,0,{damage:3});b.clock=.75;}break;
    case 'devil':{
      const t=(b.age-.85)%6.0,side=Math.floor((b.age-.85)/6)%2===0;
      b.x=side?186:20;b.y=b.home-b.h;b.contact=t<2.9?0:5;b.vulnerable=t>3 && t<5.85;
      b.build=rockClamp((t-1.9)/1.05,0,1);
      b.weakBox={x:b.x+14,y:b.y+8,w:23,h:17};
      if(ready){
        if(t<2.7){const rows=[0,2,1,3,0,2,3,1];g.shot('foe','piece',side?0:244,b.home-12-rows[b.cycle++%8]*12,side?150:-150,0,{w:11,h:11,damage:3});b.clock=.26;}
        else if(t>3.3 && t<4.55){aimedRockShot(g,b,'plasma',109,4);b.clock=1.3;}else b.clock=.16;
      }return;
    }
    case 'bubbles':{
      const orbit=b.age*(.84+b.unit*.11);b.x=111+Math.cos(orbit)*88;b.y=b.home-71+Math.sin(orbit)*39;
      if(ready){aimedRockShot(g,b,'bubble',80+b.unit*3,3);b.clock=1.45;}return;
    }
    case 'machine':{
      b.x=178+Math.sin(b.age*1.55)*18;b.y=b.home-64+Math.sin(b.age*2.4)*14;
      b.weakBox=b.phase?{x:b.x+18,y:b.y+1,w:26,h:23}:{x:b.x,y:b.y+14,w:42,h:28};
      if(ready){if(!b.phase){shoot('plasma',-125,-40,{kind:'wave',w:9,h:9,damage:4});b.clock=.68;}
        else{aimedRockShot(g,b,'plasma',138,4);b.clock=.64;}}return;
    }
  }
  b.vy=Math.min(284,b.vy+500*dt);const hit=g.move(b,b.vx*dt,b.vy*dt);
  b.x=rockClamp(b.x,0,256-b.w);if(hit.wall)b.vx=0;b.ground=hit.floor;
  if(hit.floor){if(b.air){
    b.air=false;if(p.ground)p.stun=Math.max(p.stun,.22);
    for(const offset of [-35,26,83])g.shot('foe','rock',rockClamp(p.x+offset,8,245),3,0,60,{kind:'arc',gravity:180,w:12,h:12,damage:3});
    g.notify('quake');
  }
  if(!['fire','copy'].includes(b.type))b.vx=0;}
  if(b.y>246){b.y=b.home-b.h;b.x=190;b.vy=b.vx=0;}
}
