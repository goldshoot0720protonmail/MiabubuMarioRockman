const overlaps = (a,b) => a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const approach = (v,target,d) => v<target ? Math.min(target,v+d) : Math.max(target,v-d);
const comboAwards = [100,200,400,500,800,1000,2000,4000,8000];

class Adventure {
  constructor(signal = () => {}) {
    this.invincible=false;
    this.signal=signal; this.view=400; this.restart(); this.mode='title';
  }
  restart(id='1-1') {
    this.score=0;this.coins=0;this.lives=3;this.epoch=0;
    this.loadCourse(id,0);
  }
  loadCourse(id,form) {
    this.epoch=0;
    this.courseId=COURSE_IDS.includes(id)?id:'1-1';this.checkpoint=null;
    this.newLife(form);
  }
  nextCourse() {
    const next=COURSE_IDS[COURSE_IDS.indexOf(this.courseId)+1];
    if(!next || this.mode!=='won')return false;
    this.loadCourse(next,this.player.form);return true;
  }
  newLife(form=0) {
    this.course=createCourse(this.courseId);
    this.surface=this.course.areas[0];this.cellar=this.course.areas.find(a=>a.underground);
    this.player={x:40,y:0,w:12,h:form?30:16,form,face:1,
      vx:0,vy:0,onGround:false,crouch:false,invul:0,star:0,chain:0,walk:0,shotDelay:0};
    this.time=courseTime(this.courseId);this.phase=0;this.flagDrop=0;
    this.fireworks=0;this.sparksMade=0;
    this.enterLocation(0);
    if(this.checkpoint){
      this.selectArea(this.checkpoint.area);
      this.player.x=this.checkpoint.x;this.player.y=this.checkpoint.y-this.player.h;
      this.player.onGround=true;this.autoWalk=false;this.positionCamera();
    }
  }
  selectArea(index) {
    this.areaIndex=index;this.area=this.course.areas[index];
    this.safeGround=null;
    this.mode='play';this.transition='';this.phase=0;this.autoWalk=false;
    this.jumpBuffer=0;this.coyote=0;this.riding=null;this.climbing=null;
    this.area.sectionMarks.clear();this.area.sectionDecisions=new Set();
    Object.assign(this.player,{vx:0,vy:0,onGround:false,crouch:false});
  }
  positionCamera() {
    this.camera=clamp(this.player.x-this.view*.32,0,Math.max(0,this.area.width-this.view));
  }
  enterLocation(target) {
    if(typeof target==='object'){
      if(COURSE_IDS.includes(target.map))this.loadCourse(target.map,this.player.form);
      return;
    }
    const loc=this.course.locations[target];
    if(!loc)return;
    this.selectArea(loc.area??0);
    const p=this.player,pipe=this.area.pipes.find(item=>item.entrance===target);
    if(loc.entry==='PipeVertical' && pipe){
      p.x=pipe.x+(pipe.w-p.w)/2;p.y=pipe.y+2;
      // The plant stays below this pipe while the player emerges, including on a return visit.
      const plant=this.area.enemies.find(e=>e.type==='piranha' && e.homeX===pipe.x+8 && e.homeY===pipe.y);
      if(plant)Object.assign(plant,{h:0,y:pipe.y,state:'waiting',actionTime:1.1});
      this.startPipe('up',pipe);
    }else{
      p.x=loc.xloc!=null?loc.xloc*2:target===0?40:32;
      p.y=loc.entry==='Castle'?GROUND-96-p.h:target===0?GROUND-p.h:2*TILE;
      if(loc.entry==='Vine' || this.area.setting.startsWith('Sky'))p.y=GROUND-2*TILE;
      this.autoWalk=loc.entry==='Walking';
    }
    this.positionCamera();
  }
  pause() {
    if (this.mode==='paused') this.mode=this.resumeMode;
    else if (['play','pipe','death','flag','castle','axe','rescue'].includes(this.mode)) {
      this.resumeMode=this.mode;this.mode='paused';
    }
  }
  nearby(body, hidden=false) {
    const out=[];
    const x0=Math.max(0,Math.floor(body.x/TILE)), x1=Math.floor((body.x+body.w-.00001)/TILE);
    const y0=Math.max(0,Math.floor(body.y/TILE)), y1=Math.min(14,Math.floor((body.y+body.h-.00001)/TILE));
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
      const t=this.area.tiles.get(y*1024+x);
      if(t && (!t.hidden || hidden))out.push(t);
    }
    return out.concat(this.area.pipes.filter(p=>overlaps(body,p)),this.area.solids.filter(s=>overlaps(body,s)));
  }
  move(body,dx,dy,head=false) {
    let wall=false,floor=false,ceiling=null,support=null;
    if(dx) {
      body.x+=dx;
      for(const tile of this.nearby(body)) if(overlaps(body,tile)){
        body.x=dx>0?tile.x-body.w:tile.x+tile.w;wall=true;
      }
    }
    if(dy) {
      const oldTop=body.y;
      body.y+=dy;
      const hits=this.nearby(body,head && dy<0)
        .filter(t=>overlaps(body,t) && (!t.hidden || oldTop>=t.y+t.h-.01));
      if(hits.length){
        if(dy>0){support=hits.reduce((a,b)=>a.y<=b.y?a:b);body.y=support.y-body.h;floor=true;}
        else {
          const bottom=Math.max(...hits.map(t=>t.y+t.h));
          body.y=bottom;
          ceiling=hits.filter(t=>t.y+t.h===bottom).sort((a,b)=>
            Math.abs(body.x+body.w/2-a.x-a.w/2)-Math.abs(body.x+body.w/2-b.x-b.w/2))[0];
        }
        body.vy=0;
      }
    }
    return {wall,floor,ceiling,support};
  }
  effect(type,x,y,value='',vx=0,vy=-26,life=.65) {
    this.area.effects.push({type,x,y,value,vx,vy,life,total:life});
  }
  award(points,x,y) {
    this.score+=points;
    if(x!==undefined)this.effect('text',x,y,String(points));
  }
  extraLife(x,y) {this.lives++;this.effect('text',x,y,'1UP');this.signal('oneUp');}
  coin(x,y,fromBlock=false) {
    this.coins++;this.score+=200;this.signal('coin');
    if(fromBlock)this.effect('coin',x,y,'',0,-140,.42);
    if(this.coins>=100){this.coins-=100;this.extraLife(x,y);}
  }
  bump(tile) {
    if(!tile.art || tile.bump>0)return;
    const {x,y,content}=tile, p=this.player;
    if(!['brick','bluebrick','question'].includes(tile.art))return;
    tile.hidden=false;tile.bump=.16;this.signal('bump');
    const above={x:x+1,y:y-4,w:14,h:6};
    for(const e of this.area.enemies)if(!e.dead && overlaps(e,above))this.defeat(e,100);
    if(content==='coin'||content==='multi') {
      this.coin(x+8,y,true);
      if(content==='multi'){
        tile.coinDeadline??=this.epoch+4;
        if(--tile.coins>0 && this.epoch<tile.coinDeadline)return;
      }
    } else if(content==='vine') {
      this.area.vines.push({x:x+4,y,w:8,h:0,base:y,target:tile.target});
      this.signal('reveal');
    } else if(content) {
      const type=content==='power'?(p.form?'flower':'mushroom'):content;
      this.area.items.push({type,x:x+1,y:y+1,w:14,h:14,vy:0,vx:type==='flower'?0:44,emerge:.45,base:y});
      this.signal('reveal');
    } else {
      if(p.form>0){
        this.area.tiles.delete(y/TILE*1024+x/TILE);this.score+=50;
        for(const [dx,dy] of [[-45,-115],[45,-115],[-32,-70],[32,-70]])this.effect('piece',x+8,y+6,'',dx,dy,.65);
        this.signal('break');
      }
      return;
    }
    tile.art='spent';tile.content='';
  }
  resizePlayer(h) {
    const p=this.player;const test={...p,h,y:p.y+p.h-h};
    if(h>p.h && this.nearby(test).some(t=>overlaps(test,t)))return false;
    p.y=test.y;p.h=h;return true;
  }
  takeItem(it) {
    const p=this.player;
    if(it.type==='oneUp')this.extraLife(it.x,it.y);
    else {
      this.award(1000,it.x,it.y);this.signal('power');
      if(it.type==='star'){p.star=10;p.chain=0;}
      else {p.form=it.type==='flower'?2:Math.max(1,p.form);this.resizePlayer(30);}
    }
    it.remove=true;
  }
  defeat(e,points) {if(e.dead)return;e.dead=.32;e.flipped=true;e.vy=-90;if(points)this.award(points,e.x,e.y);}
  combo(n,x,y) {if(n>=comboAwards.length)this.extraLife(x,y);else this.award(comboAwards[n],x,y);}
  hurt() {
    const p=this.player;
    if(this.invincible||p.invul>0||p.star>0||this.mode!=='play')return;
    if(!p.form){this.die();return;}
    p.form=0;this.resizePlayer(16);p.invul=2;this.signal('hurt');
  }
  die() {
    if(this.mode!=='play')return;
    if(this.invincible){
      if(!this.safeGround){this.newLife(this.player.form);return;}
      const p=this.player, floor=this.safeGround;
      p.x=floor.x;p.y=floor.feet-p.h;p.vx=p.vy=0;p.onGround=true;
      this.riding=this.climbing=null;this.coyote=this.jumpBuffer=0;
      this.positionCamera();
      return;
    }
    this.mode='death';this.phase=0;this.player.vy=-210;this.lives--;this.signal('death');
  }
  startPipe(kind,pipe) {
    const p=this.player;this.mode='pipe';this.transition=kind;this.phase=0;p.vx=p.vy=0;
    this.pipe=pipe;this.autoWalk=false;this.riding=null;
    if(kind==='down')p.x=pipe.x+(pipe.w-p.w)/2;
    this.pipeX=p.x;this.pipeY=p.y;this.signal('pipe');
  }
  enterNearbyPipe(input) {
    const p=this.player;
    for(const pipe of this.area.pipes){
      if(pipe.target==null)continue;
      if(pipe.side){
        const inset=Math.min(5,pipe.h/4),cy=p.y+p.h/2;
        if(input.right && Math.abs(p.x+p.w-pipe.x)<=3 && cy>=pipe.y+inset && cy<=pipe.y+pipe.h-inset){
          this.startPipe('side',pipe);return true;
        }
      }else if(input.down && p.onGround && Math.abs(p.x+p.w/2-pipe.x-pipe.w/2)<=9 && Math.abs(p.y+p.h-pipe.y)<=1){
        this.startPipe('down',pipe);return true;
      }
    }
    return false;
  }
  updatePipe(dt) {
    const p=this.player;this.phase+=dt;
    const progress=Math.min(1,this.phase/.68);
    if(this.transition==='side')p.x=this.pipeX+progress*(p.w+4);
    else if(this.transition==='down')p.y=this.pipeY+progress*(p.h+4);
    else p.y=this.pipeY-progress*(p.h+3);
    if(this.phase<.68)return;
    if(this.transition==='up'){
      p.y=this.pipe.y-p.h;p.onGround=true;this.mode='play';this.transition='';
    }else this.enterLocation(this.pipe.target);
    this.jumpBuffer=0;
  }
  stepPlatforms(dt) {
    const p=this.player;
    for(const lift of this.area.platforms){
      lift.oldX=lift.x;lift.oldY=lift.y;
    }
    for(const lift of this.area.platforms){
      const ridden=this.riding===lift;
      if(lift.kind==='slide' || lift.kind==='float'){
        const axis=lift.kind==='slide'?'x':'y';
        lift.sign??=1;
        lift[axis]+=lift.sign*lift.speed*dt;
        if(lift[axis]>=lift.high){lift[axis]=lift.high;lift.sign=-1;}
        if(lift[axis]<=lift.low){lift[axis]=lift.low;lift.sign=1;}
      }else if(lift.kind==='lift'){
        lift.y+=lift.sign*52*dt;
        if(lift.y>248)lift.y-=264;
        if(lift.y< -16)lift.y+=264;
      }else if(lift.kind==='fall'){
        if(ridden)lift.triggered=true;
        if(lift.triggered){lift.vy=Math.min(205,(lift.vy||0)+140*dt);lift.y+=lift.vy*dt;}
      }else if(lift.kind==='ferry'){
        if(ridden)lift.triggered=true;
        if(lift.triggered)lift.x+=76*dt;
      }else if(lift.kind==='scale' && ridden){
        const distance=Math.min(54*dt,Math.max(0,lift.other.y-lift.ropeY));
        lift.y+=distance;lift.other.y-=distance;
      }
    }
    if(this.riding){
      const lift=this.riding,dy=lift.y-lift.oldY;
      if(Math.abs(dy)>16){this.riding=null;p.onGround=false;}
      else this.move(p,lift.x-lift.oldX,dy);
    }
  }
  landOnPlatform(oldFeet) {
    const p=this.player,previous=this.riding;
    this.riding=null;
    if(p.vy<0)return;
    let support=null;
    for(const lift of this.area.platforms){
      if(lift.x>=p.x+p.w || lift.x+lift.w<=p.x)continue;
      const top=lift===previous?lift.y:lift.oldY;
      if(Math.abs(lift.oldY-lift.y)>16 || oldFeet>top+.8 || p.y+p.h<lift.y-.05)continue;
      if(!support || lift.y<support.y)support=lift;
    }
    if(support){p.y=support.y-p.h;p.vy=0;p.onGround=true;this.riding=support;}
  }
  updateVines(dt,input) {
    const p=this.player;
    for(const vine of this.area.vines){
      vine.h=Math.min(vine.base+24,vine.h+100*dt);vine.y=vine.base-vine.h;
      if(!this.climbing && input.up && overlaps(vine,p))this.climbing=vine;
    }
    if(!this.climbing)return false;
    const vine=this.climbing;
    if(input.left || input.right || input.jumpPressed){
      this.climbing=null;p.vy=input.jumpPressed?-180:0;return false;
    }
    p.x=vine.x+(vine.w-p.w)/2;p.vx=p.vy=0;p.onGround=false;
    p.y=clamp(p.y+((input.down?1:0)-(input.up?1:0))*75*dt,vine.y-p.h/2,vine.base-p.h/2);
    if(p.y<=0 && vine.target!=null)this.enterLocation(vine.target);
    return true;
  }
  maze() {
    const a=this.area,p=this.player,cx=p.x+p.w/2;
    for(const gate of a.gates){
      if(!gate.decide&&!gate.loop){
        if(gate.pass && overlaps(p,gate))a.sectionMarks.add(gate.section);
        continue;
      }
      if(cx<gate.x || a.sectionDecisions.has(gate))continue;
      a.sectionDecisions.add(gate);
      const first=gate.loop?gate.section:gate.fail;
      const required=a.gates.filter(m=>m.pass && m.section>=first && m.section<=gate.section);
      if(!gate.loop && required.every(m=>a.sectionMarks.has(m.section)))continue;
      const x=a.sections[first]+2;
      for(const s of [...a.sectionMarks])if(s>=first)a.sectionMarks.delete(s);
      for(const d of [...a.sectionDecisions])if(d.section>=first)a.sectionDecisions.delete(d);
      p.x=x;p.vx=p.vy=0;this.riding=null;
      // Pick the walkable level at the loop entrance closest to the corridor just taken.
      const floors=a.solids.filter(s=>x+p.w>s.x && x<s.x+s.w && s.y>=64)
        .sort((l,r)=>Math.abs(l.y-(p.y+p.h))-Math.abs(r.y-(p.y+p.h)));
      if(floors.length)p.y=floors[0].y-p.h;
      this.positionCamera();break;
    }
  }
  actors(dt) {
    const a=this.area,p=this.player;
    for(const it of a.items){
      if(it.emerge>0){
        it.emerge=Math.max(0,it.emerge-dt);it.y=it.base-it.h*(1-it.emerge/.45);
        continue;
      }
      it.vy=Math.min(it.vy+650*dt,290);
      const hit=this.move(it,it.vx*dt,it.vy*dt);
      if(hit.wall)it.vx*=-1;
      if(hit.floor&&it.type==='star')it.vy=-210;
      if(overlaps(it,p))this.takeItem(it);
    }
    a.items=a.items.filter(i=>!i.remove && i.y<260);
    for(const e of a.enemies){
      if(e.dead){
        e.dead-=dt;if(e.flipped){e.vy+=550*dt;e.y+=e.vy*dt;}
        if(e.dead<=0)e.remove=true;
        continue;
      }
      if(e.x<this.camera+this.view && e.x+e.w>this.camera)e.active=true;
      if(!e.active)continue;
      if(stepCourseEnemy(this,e,dt))continue;
      e.safe=Math.max(0,e.safe-dt);e.vy=Math.min(e.vy+700*dt,300);
      const hit=this.move(e,e.vx*dt,e.vy*dt);
      if(hit.wall)e.vx*=-1;
      if(e.type==='shell' && e.vx){
        for(const other of a.enemies)if(other!==e && !other.dead && !other.remove && overlaps(e,other)){
          this.defeat(other,0);this.combo(Math.min(++e.chain,9),other.x,other.y);
        }
      }else if(e.type==='shell' && (e.shellTime-=dt)<=0){
        e.type='koopa';e.y-=8;e.h+=8;e.vx=-29;
      }
      if(e.y>250 || e.x+e.w<this.camera-48)e.remove=true;
    }
    a.enemies=a.enemies.filter(e=>!e.remove);
    for(const shot of a.shots){
      shot.vy+=620*dt;const hit=this.move(shot,shot.vx*dt,shot.vy*dt);
      if(hit.wall)shot.remove=true;if(hit.floor)shot.vy=-130;
      if(!shot.remove)for(const e of a.enemies)if(!e.dead && e.h>0 && overlaps(shot,e)){
        if(!hitCourseEnemy(this,e))this.defeat(e,100);
        shot.remove=true;break;
      }
    }
    a.shots=a.shots.filter(s=>!s.remove && s.y<245 && s.x>this.camera-8 && s.x<this.camera+this.view+8);
  }
  contact(oldFeet,falling) {
    const p=this.player;
    for(const e of this.area.enemies){
      if(e.dead || !e.active || e.safe>0 || !overlaps(e,p))continue;
      if(courseContact(this,e,oldFeet,falling))continue;
      if(p.star>0){this.defeat(e,0);this.combo(p.chain++,e.x,e.y);continue;}
      const stomp=falling && oldFeet<=e.y+5;
      if(e.type==='shell' && !e.vx){
        e.vx=p.x+p.w/2<e.x+e.w/2?190:-190;e.chain=0;e.safe=.16;this.signal('kick');
        if(stomp){p.vy=-150;p.y=e.y-p.h;}
      }else if(stomp){
        p.vy=-160;p.y=e.y-p.h;p.onGround=false;this.combo(p.chain++,e.x,e.y);
        if(e.type==='goomba'){e.dead=.22;e.flipped=false;}
        else {
          if(e.type==='koopa'){e.y+=8;e.h-=8;}
          e.type='shell';e.vx=0;e.safe=.14;e.shellTime=7;
        }
        this.signal('stomp');
      }else this.hurt();
    }
  }
  finish() {
    const goal=this.area.goal,p=this.player;
    if(goal.type==='axe'){
      this.mode='axe';this.phase=0;p.vx=p.vy=0;this.riding=null;
      this.bridge=this.area.solids.find(s=>s.bossBridge);this.bridgeWidth=this.bridge?.w??0;
      this.area.hostileShots=[];
      goal.taken=true;this.signal('flag');return;
    }
    const height=goal.base-(p.y+p.h);
    const points=height>=145?5000:height>=110?2000:height>=78?800:height>=42?400:100;
    this.award(points,goal.pole+9,p.y);p.x=goal.pole-p.w;p.face=1;p.vx=p.vy=0;
    this.fireworks=[1,3,6].includes(Math.ceil(this.time)%10)?Math.ceil(this.time)%10:0;
    this.mode='flag';this.phase=0;this.signal('flag');
  }
  updateFinish(dt) {
    const p=this.player,goal=this.area.goal;this.phase+=dt;
    if(this.mode==='axe'){
      if(this.bridge){
        const width=Math.max(0,this.bridgeWidth-16*Math.floor(this.phase/.075));
        if(width<this.bridge.w)this.signal('bridge');
        this.bridge.w=width;
      }
      const boss=this.area.enemies.find(e=>e.type==='bowser');
      if(boss && !boss.dead && this.bridge && (this.bridge.w===0 || this.bridge.x+this.bridge.w<=boss.x+boss.w/2)){
        boss.dead=1;boss.flipped=true;boss.vy=0;
      }
      if(boss?.dead)this.actors(dt);
      if(this.phase>1.55 && (!boss || boss.y>=240)){this.mode='rescue';this.phase=0;p.face=1;}
      return;
    }
    if(this.mode==='rescue'){
      const distance=Math.min(68*dt,Math.max(0,goal.door-p.x));
      p.x+=distance;p.walk+=dt*10;
      const floor=p.x<goal.x+48?goal.base-64:goal.base;
      p.vy=Math.min(300,p.vy+650*dt);p.y=Math.min(floor-p.h,p.y+p.vy*dt);
      if(p.y===floor-p.h)p.vy=0;
      if(p.x>=goal.door && this.phase>3.8){this.mode='won';this.signal('won');}
      return;
    }
    if(this.mode==='flag'){
      this.flagDrop=Math.min(1,this.flagDrop+dt*1.1);p.y=Math.min(goal.base-TILE-p.h,p.y+110*dt);
      if(this.phase>1.25){p.x=goal.pole+4;this.mode='castle';this.phase=0;}
    }else if(p.x<goal.door){
      p.x=Math.min(goal.door,p.x+64*dt);p.y=Math.min(goal.base-p.h,p.y+90*dt);p.walk+=dt*11;
    }else{
      const remaining=Math.ceil(this.time);
      if(remaining>0){const amount=Math.min(remaining,6);this.time=remaining-amount;this.score+=50*amount;this.phase=0;}
      else if(this.sparksMade<this.fireworks && this.phase>=.3){
        const i=this.sparksMade++;this.phase=0;this.score+=500;this.signal('boom');
        const x=goal.door+[-18,15,0][i%3], y=[73,52,66][i%3];
        for(let k=0;k<12;k++){
          const angle=k*Math.PI/6;this.effect('spark',x,y,'',Math.cos(angle)*40,Math.sin(angle)*40,.5);
        }
      }else if(this.sparksMade===this.fireworks && this.phase>.65){this.mode='won';this.signal('won');}
    }
  }
  update(dt,input={}) {
    if(!['play','pipe','death','flag','castle','axe','rescue'].includes(this.mode))return;
    this.epoch+=dt;
    for(const e of this.area.effects){e.life-=dt;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.type==='piece'||e.type==='coin')e.vy+=480*dt;}
    this.area.effects=this.area.effects.filter(e=>e.life>0);
    if(this.mode==='pipe'){this.updatePipe(dt);return;}
    if(['flag','castle','axe','rescue'].includes(this.mode)){this.updateFinish(dt);this.follow();return;}
    const p=this.player;
    if(this.mode==='death'){
      this.phase+=dt;if(this.phase>.22){p.y+=p.vy*dt;p.vy+=560*dt;}
      if(this.phase>1.65){if(this.lives)this.newLife();else {this.mode='over';this.signal('over');}}
      return;
    }
    if(!this.invincible){
      this.time=Math.max(0,this.time-dt*2.5);
      if(this.time<=0){this.die();return;}
    }
    for(const tile of this.area.tiles.values())if(tile.bump>0)tile.bump=Math.max(0,tile.bump-dt);
    if(p.star>0 && p.star<=dt)p.chain=0;
    p.invul=Math.max(0,p.invul-dt);p.star=Math.max(0,p.star-dt);p.shotDelay=Math.max(0,p.shotDelay-dt);
    if(this.autoWalk)input={right:true};
    if(this.enterNearbyPipe(input))return;
    this.stepPlatforms(dt);
    if(this.updateVines(dt,input)){
      this.actors(dt);this.contact(p.y+p.h,false);stepCourseHazards(this,dt);this.follow();return;
    }
    const water=this.area.water;
    p.crouch=!water && !!input.down && p.onGround;
    if(p.form){if(!this.resizePlayer(p.crouch?16:30))p.crouch=true;}
    const dir=Number(!!input.right)-Number(!!input.left), speed=water?79:input.run?168:102;
    if(dir && !p.crouch)p.face=dir;
    p.vx=approach(p.vx,dir && !p.crouch?dir*speed:0,dt*(dir?400:530));
    this.jumpBuffer=input.jumpPressed?.105:Math.max(0,this.jumpBuffer-dt);
    this.coyote=p.onGround?.065:Math.max(0,this.coyote-dt);
    if(water && input.jumpPressed){
      p.vy=-110;p.onGround=false;this.jumpBuffer=0;
      if(p.y>18 && this.epoch>=(p.nextSwimSound??0)){this.signal('swim');p.nextSwimSound=this.epoch+.35;}
    }else if(this.jumpBuffer>0 && this.coyote>0){
      p.vy=Math.abs(p.vx)>112?-269:-254;p.onGround=false;this.coyote=this.jumpBuffer=0;this.signal('jump');
    }
    if(input.fire && p.form===2 && p.shotDelay===0 && this.area.shots.length<2){
      this.area.shots.push({x:p.x+(p.face>0?p.w:-6),y:p.y+p.h*.45,w:6,h:6,vx:p.face*208,vy:35});
      p.shotDelay=.2;this.signal('fire');
    }
    const oldFeet=p.y+p.h;
    p.vy=Math.min(water?69:310,p.vy+dt*(water?188:p.vy<0 && input.jump?435:790));
    const falling=p.vy>=0;
    const hit=this.move(p,p.vx*dt,p.vy*dt,true);
    if(hit.wall)p.vx=0;
    p.onGround=hit.floor;
    this.landOnPlatform(oldFeet);
    if(water && p.y<12){p.y=12;p.vy=Math.max(0,p.vy);}
    if(hit.support?.spring){p.vy=input.jump?-420:-312;p.onGround=false;this.signal('jump');}
    if(hit.floor && p.star===0)p.chain=0;
    if(hit.ceiling)this.bump(hit.ceiling);
    p.x=clamp(p.x,this.camera,this.area.width-p.w);
    p.walk+=Math.abs(p.vx)*dt*.11;
    this.actors(dt);this.contact(oldFeet,falling);
    if(stepCourseHazards(this,dt))return;
    for(const c of this.area.coins)if(!c.taken && overlaps(p,c)){c.taken=true;this.coin(c.x,c.y);}
    if(this.mode==='play' && p.y>250){
      if(this.area.exit!=null)this.enterLocation(this.area.exit);
      else this.die();
      return;
    }
    if(this.mode==='play'){
      const a=this.area,goal=a.goal;
      const floor=hit.support;
      if(p.onGround && floor && !floor.spring && !floor.bossBridge &&
          p.x>=floor.x && p.x+p.w<=floor.x+floor.w){
        this.safeGround={x:p.x,feet:floor.y};
      }
      if(!this.checkpoint && p.onGround && this.course.checkpoint && this.areaIndex===(this.course.checkpointArea||0) && p.x>=this.course.checkpoint){
        const known=this.course.checkpointGround??GROUND;
        this.checkpoint={area:this.areaIndex,x:this.course.checkpoint,y:known};
      }
      if(a.gates.length)this.maze();
      if(goal?.type==='flag' && p.x+p.w>=goal.pole && p.y+p.h>goal.base-168 && p.y<goal.base)this.finish();
      if(goal?.type==='axe' && overlaps(p,goal))this.finish();
    }
    this.follow();
  }
  follow() {
    this.camera=Math.max(this.camera,clamp(this.player.x-this.view*.43,0,Math.max(0,this.area.width-this.view)));
  }
}
