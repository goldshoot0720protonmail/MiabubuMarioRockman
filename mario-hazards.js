// All positions and velocities use game pixels. Map coordinates are converted by the course loader.
const COURSE_ENEMIES = {
  Goomba:['goomba',14,15], Koopa:['koopa',14,22], Beetle:['beetle',14,14],
  Piranha:['piranha',16,24], Blooper:['blooper',14,22], CheepCheep:['fish',16,14],
  Lakitu:['lakitu',18,22], Spiny:['spiny',14,14], SpinyEgg:['spinyEgg',12,13],
  HammerBro:['hammerBro',16,23], Bowser:['bowser',30,31], BulletBill:['bullet',16,12],
  Podoboo:['lavaDrop',12,16]
};

function makeCourseEnemy(rawName,x,y,props={}) {
  const [type,w,h]=COURSE_ENEMIES[rawName];
  const e={type,x,y,w,h,homeX:x,homeY:y,vx:-29,vy:0,face:-1,active:false,
    age:0,dead:0,chain:0,safe:0,shellTime:0,actionTime:1.2,attackTime:1.2,
    smart:!!props.smart,jumping:!!props.jumping,floating:!!props.floating,winged:!!(props.jumping||props.flying||props.floating)};
  if(e.floating){
    e.upper=GROUND-2*(props.end??80);e.lower=GROUND-2*(props.begin??16);
    if(e.upper>e.lower)[e.upper,e.lower]=[e.lower,e.upper];
    e.vy=-30;
  }
  if(type==='piranha'){e.h=0;e.state='waiting';e.actionTime=.65;e.vx=0;}
  if(type==='bowser'){e.hp=5;e.throwing=!!props.throwing;e.disguise=props.spawnType;e.actionTime=1.7;}
  if(type==='bullet')e.vx=props.vx??-115;
  if(type==='lavaDrop'){e.y=e.homeY=Math.max(y,GROUND+1);e.actionTime=.65;e.vy=0;}
  if(type==='fish'){e.vx=e.smart?-43:-31;e.flying=!!props.flying;}
  return e;
}

function courseProjectile(g,type,x,y,vx,vy){
  const shots=g.area.hostileShots??=[];
  const [w,h]=type==='hammer'?[10,9]:[22,8];
  shots.push({type,x,y,w,h,vx,vy,age:0});
}

function courseWalk(g,e,dt,gravity=690){
  e.vy=Math.min(300,e.vy+gravity*dt);
  const hit=g.move(e,e.vx*dt,e.vy*dt);
  if(hit.wall)e.vx*=-1;
  if(hit.floor && e.smart && e.vx){
    const probe={x:e.vx>0?e.x+e.w+1:e.x-2,y:e.y+e.h,w:1,h:3};
    if(!g.nearby(probe).some(t=>overlaps(t,probe)))e.vx*=-1;
  }
  return hit;
}

function coursePiranha(g,e,dt){
  const close=Math.abs(g.player.x+g.player.w/2-(e.x+e.w/2))<25;
  if(e.state==='waiting'){
    if(close){e.actionTime=.35;return;}
    if(e.actionTime<=0)e.state='rising';
  }else if(e.state==='rising'){
    e.h=Math.min(24,e.h+25*dt);
    if(e.h>=24){e.state='out';e.actionTime=.9;}
  }else if(e.state==='out'){
    if(e.actionTime<=0)e.state='sinking';
  }else{
    e.h=Math.max(0,e.h-27*dt);
    if(!e.h){e.state='waiting';e.actionTime=1.1;}
  }
  e.y=e.homeY-e.h;
}

function courseLakitu(g,e,dt){
  const p=g.player;
  if(e.flee)e.vx=160;
  else{
    const target=p.x+53+Math.sin(e.age*1.1)*30;
    e.vx=approach(e.vx,clamp((target-e.x)*2,-117,147),dt*82);
  }
  e.x+=e.vx*dt;e.y=e.homeY+Math.sin(e.age*2.2)*6;
  if(e.flee || e.attackTime>0)return;
  const egg=makeCourseEnemy('SpinyEgg',e.x+4,e.y+7);
  egg.vy=-82;egg.vx=clamp((p.x-e.x)*.53,-58,58);egg.active=true;
  g.area.enemies.push(egg);e.attackTime=2.7;
}

function courseHammerBro(g,e,dt){
  const p=g.player;e.face=p.x<e.x?-1:1;
  e.vx=e.x<e.homeX-14?26:e.x>e.homeX+14?-26:e.vx;
  const hit=courseWalk(g,e,dt);
  if(hit.floor && e.actionTime<=0){e.vy=-245;e.jumpingUp=true;e.actionTime=2.3;}
  // Hammer Bros jump up through the brick shelf overhead, then land on top.
  if(e.jumpingUp && e.vy<0){
    const above={...e,y:e.y-3};
    const bricks=g.nearby(above).filter(t=>t.art==='brick'||t.art==='bluebrick');
    if(bricks.length && e.y<=bricks[0].y+bricks[0].h+3 && e.y>=bricks[0].y+bricks[0].h-1){
      e.y=bricks[0].y-e.h;e.vy=-65;e.jumpingUp=false;
    }
  }
  if(e.vy>=0)e.jumpingUp=false;
  if(e.attackTime>0 || Math.abs(p.x-e.x)>225)return;
  e.volley=(e.volley||0)+1;
  courseProjectile(g,'hammer',e.x+(e.face<0?-3:e.w-4),e.y+1,e.face*69,-179);
  e.attackTime=e.volley%3===0?1.65:.34;
}

function courseBowser(g,e,dt){
  e.face=g.player.x<e.x?-1:1;
  e.vx=e.x<e.homeX-40?22:e.x>e.homeX+13?-22:e.vx;
  const hit=courseWalk(g,e,dt,445);
  if(hit.floor && e.actionTime<=0){e.vy=-167;e.actionTime=1.6+Math.abs(Math.sin(e.age))*.6;}
  if(e.attackTime<=0){
    courseProjectile(g,'flame',e.x+(e.face<0?-16:e.w),e.y+9,e.face*88,0);
    e.attackTime=2.1;e.breath=.36;
  }
  e.breath=Math.max(0,(e.breath||0)-dt);
  if(e.throwing){
    e.hammerTime=(e.hammerTime??1.5)-dt;
    if(e.hammerTime<=0){
      e.volley=(e.volley||0)+1;
      courseProjectile(g,'hammer',e.x+e.w/2,e.y,e.face*(57+(e.volley%3)*20),-188);
      e.hammerTime=e.volley%4===0?2.3:.27;
    }
  }
}

function stepCourseEnemy(g,e,dt){
  if(e.type==='goomba')return false;
  if(e.type==='shell'){
    if(e.shellOrigin==='beetle' && !e.vx && e.shellTime<=dt){
      e.type='beetle';e.vx=-29;e.shellTime=0;e.smart=true;
    }else return false;
  }
  if(e.type==='koopa' && !e.smart && !e.winged)return false;
  e.safe=Math.max(0,e.safe-dt);e.age+=dt;e.actionTime-=dt;e.attackTime-=dt;
  switch(e.type){
    case 'piranha': coursePiranha(g,e,dt);break;
    case 'koopa':
      if(e.floating){
        e.y+=e.vy*dt;
        if(e.y<=e.upper){e.y=e.upper;e.vy=30;}
        if(e.y>=e.lower){e.y=e.lower;e.vy=-30;}
      }else if(courseWalk(g,e,dt,e.winged?405:690).floor && e.winged)e.vy=-158;
      break;
    case 'beetle':case 'spiny':courseWalk(g,e,dt);break;
    case 'spinyEgg':
      if(courseWalk(g,e,dt,440).floor){e.type='spiny';e.vx=g.player.x<e.x?-33:33;}
      break;
    case 'hammerBro':courseHammerBro(g,e,dt);break;
    case 'bowser':courseBowser(g,e,dt);break;
    case 'lakitu':courseLakitu(g,e,dt);break;
    case 'fish':
      e.x+=e.vx*dt;
      if(e.flying){e.vy+=295*dt;e.y+=e.vy*dt;}
      else e.y=e.homeY+Math.sin(e.age*1.75)*9;
      break;
    case 'blooper':{
      const pulse=e.age%1.75;
      e.vx=pulse<.55?clamp((g.player.x-e.x)*1.6,-71,71):0;
      e.y=clamp(e.y+(pulse<.55?-61:30)*dt,28,GROUND-e.h-4);
      g.move(e,e.vx*dt,0);break;
    }
    case 'bullet':e.x+=e.vx*dt;break;
    case 'lavaDrop':
      if(e.actionTime<=0 && !e.leaping){e.leaping=true;e.vy=-236;}
      if(e.leaping){e.vy+=360*dt;e.y+=e.vy*dt;}
      if(e.y>=e.homeY && e.vy>0){e.y=e.homeY;e.vy=0;e.leaping=false;e.actionTime=1.05;}
      break;
    default:return false;
  }
  if(e.x+e.w<g.camera-48 || e.y>285 || (e.flee && e.x>g.camera+g.view+70))e.remove=true;
  return true;
}

function courseContact(g,e,oldFeet,falling){
  const p=g.player;
  if(e.type==='shell'||e.type==='goomba'||(e.type==='koopa'&&!e.winged))return false;
  if((e.type==='piranha'&&e.h<2)||(e.type==='lavaDrop'&&!e.leaping))return true;
  if(p.star>0){
    if(e.type!=='lavaDrop'){g.defeat(e,0);g.combo(p.chain++,e.x,e.y);}
    return true;
  }
  const stomp=falling && oldFeet<=e.y+5;
  const canStomp=e.type==='koopa'||e.type==='beetle'||e.type==='bullet'||e.type==='hammerBro'||
    e.type==='lakitu'||(e.type==='fish' && e.flying);
  if(!stomp || !canStomp){g.hurt();return true;}
  p.y=e.y-p.h;p.vy=-160;p.onGround=false;g.signal('stomp');
  g.combo(p.chain++,e.x,e.y);
  if(e.type==='koopa'){
    e.floating=e.jumping=e.winged=false;e.safe=.14;e.vy=0;e.vx=-29;
  }else if(e.type==='beetle'){
    e.type='shell';e.shellOrigin='beetle';e.vx=0;e.safe=.14;e.shellTime=7;
  }else g.defeat(e,0);
  return true;
}

function hitCourseEnemy(g,e){
  if(e.type==='beetle'||e.type==='bullet'||e.type==='lavaDrop'||(e.type==='shell'&&e.shellOrigin==='beetle'))return true;
  if(e.type==='bowser'){
    if(--e.hp<=0){e.revealed=true;g.defeat(e,5000);}
    return true;
  }
  return false;
}

function courseFireBar(h,epoch,visit){
  const angle=(h.direction||-1)*(h.speed||1)*1.85*epoch+Math.PI*.5;
  const dx=Math.cos(angle)*8,dy=Math.sin(angle)*8;
  for(let i=0;i<(h.count??6);i++)visit(h.x+dx*i,h.y+dy*i);
}

function stepCourseHazards(g,dt){
  const a=g.area,p=g.player;
  for(const liquid of a.liquids||[]){
    if(liquid.lava && overlaps(p,liquid)){g.die();return true;}
  }
  for(const h of a.hazards||[]){
    if(h.type==='lakituStop'){
      if(p.x>=h.x)for(const e of a.enemies)if(e.type==='lakitu')e.flee=true;
      continue;
    }
    if(h.type==='fishZone'||h.type==='bulletZone'){
      if(p.x<h.x || p.x>=h.end)continue;
      h.wait=(h.wait??.5)-dt;
      if(h.wait>0)continue;
      h.serial=(h.serial??0)+1;
      if(h.type==='fishZone'){
        // Fish breach near the player to stay visible on widescreen and narrow displays.
        const launch=Math.min(g.camera+g.view-12,p.x+125+(h.serial%3)*23);
        const fish=makeCourseEnemy('CheepCheep',launch,GROUND+24,{flying:true});
        fish.vx=-47-h.serial%4*7;fish.vy=-220-(h.serial%3)*16;fish.active=true;
        a.enemies.push(fish);
      }else{
        const bullet=makeCourseEnemy('BulletBill',g.camera+g.view-1,GROUND-24-(h.serial%4)*25);
        bullet.active=true;a.enemies.push(bullet);
      }
      h.wait=h.type==='fishZone'?1.48:2.45;continue;
    }
    if(h.x<g.camera-100 || h.x>g.camera+g.view+60)continue;
    if(h.type==='firebar'){
      courseFireBar(h,g.epoch,(x,y)=>{if(overlaps(p,{x:x-3,y:y-3,w:6,h:6}))g.hurt();});
    }else if(h.type==='cannon'&&!h.nofire){
      h.wait=(h.wait??1.5)-dt;
      if(h.wait>0 || Math.abs(p.x-h.x)<40)continue;
      const dir=p.x<h.x?-1:1;
      const bullet=makeCourseEnemy('BulletBill',h.x+(dir<0?-14:15),h.y+2,{vx:dir*115});
      bullet.active=true;a.enemies.push(bullet);h.wait=3.3;
    }
  }
  if(!a.hostileShots)return;
  for(const s of a.hostileShots){
    s.age+=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
    if(s.type==='hammer')s.vy+=278*dt;
    if(overlaps(s,p))g.hurt();
  }
  a.hostileShots=a.hostileShots.filter(s=>s.x>g.camera-75&&s.x<g.camera+g.view+75&&s.y<266&&s.age<9);
}

function drawCourseHazards(view,g){
  const c=view.ctx;
  for(const h of g.area.hazards||[]){
    if(h.type!=='firebar'||h.x+104<g.camera||h.x-104>g.camera+g.view)continue;
    courseFireBar(h,g.epoch,(x,y)=>view.sprite('fireball',x-4,y-4,8,8));
  }
  for(const s of g.area.hostileShots||[]){
    if(s.type==='hammer'){
      c.save();c.translate(s.x+s.w/2,s.y+s.h/2);c.rotate(s.age*12);
      view.sprite('hammer',-6,-6,12,12);c.restore();
    }else view.sprite('bowserFlame',s.x,s.y-1,24,10,s.vx>0);
  }
}

function drawCourseEnemy(view,g,e){
  const flip=(e.type==='hammerBro'||e.type==='bowser')?e.face>0:e.vx>0;
  const f=Math.floor(g.epoch*6)%2;
  if(e.type==='koopa' && (e.winged||e.smart)){
    const c=view.ctx;c.save();if(e.smart)c.filter='hue-rotate(264deg)';
    view.sprite('koopa'+f,e.x-1,e.y-1,16,24,flip);c.restore();
    if(e.winged)view.sprite('wing',e.x+(flip?-4:8),e.y+3+f*2,11,10,flip);
    return true;
  }
  if(e.type==='shell' && e.shellOrigin==='beetle'){view.sprite('beetleShell',e.x-1,e.y-2,16,16);return true;}
  const types={beetle:'beetle',lavaDrop:'lavaDrop',fish:'fish',blooper:'squid',hammerBro:'hammerBro',
    bowser:'bowser',piranha:'piranha',spiny:'spiny',spinyEgg:'spinyEgg',lakitu:'lakitu',bullet:'bullet'};
  const name=types[e.type];if(!name)return false;
  if(e.type==='piranha'){
    if(e.h<1)return true;
    view.ctx.save();view.ctx.beginPath();view.ctx.rect(e.x-1,e.y,18,e.h);
    view.ctx.clip();view.sprite(name+f,e.x,e.y,16,24);view.ctx.restore();return true;
  }
  if(e.type==='lavaDrop'&&!e.leaping)return true;
  const sprite=e.revealed && e.disguise && e.disguise!=='Bowser'?
    ({Goomba:'goomba0',Shell:'shell',Beetle:'beetle0',SpinyEgg:'spinyEgg',Lakitu:'lakitu0',Blooper:'squid0',HammerBro:'hammerBro0'}[e.disguise]):
    null;
  const animated=!['lavaDrop','spinyEgg','bullet'].includes(e.type);
  view.sprite(sprite||name+(animated?f:''),e.x-1,e.y-1,e.w+2,e.h+2,flip);
  return true;
}
