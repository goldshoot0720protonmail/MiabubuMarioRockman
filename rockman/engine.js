'use strict';
class RockGame {
  constructor(levels,notify=()=>{},progress={}){
    this.invincible=false;
    this.levels=levels;this.notify=notify;this.progress=cleanRockProgress(progress);
    this.mode='title';this.weapon='buster';this.lives=3;this.totalTime=0;this.score=0;
  }
  unlocked(id){return ROCK_MASTERS.includes(id)||(this.progress.cleared.length===6 && Number(id.slice(4))<=this.progress.fortress);}
  weapons(){return ROCK_WEAPON_ORDER.filter(id=>id==='buster'||(id==='magnet'?this.progress.magnet||this.invincible:this.progress.cleared.includes(id)));}
  weaponEnergy(id){
    return this.invincible || id==='buster' ? Infinity : this.ammo[id];
  }
  setInvincible(enabled){
    this.invincible=!!enabled;
    if(!this.weapons().includes(this.weapon)){if(this.player)this.player.rock=false;this.weapon='buster';}
    this.notify('weapons');
  }
  changeWeapon(id){if(!this.weapons().includes(id))return;if(this.player&&id!=='guts')this.player.rock=false;this.weapon=id;this.notify('equip');}
  cycleWeapon(dir=1){const ids=this.weapons();this.changeWeapon(ids[(ids.indexOf(this.weapon)+dir+ids.length)%ids.length]);}
  start(id){
    const level=this.levels.find(l=>l.id===id);
    if(!level || !this.unlocked(id))return false;
    this.level=level;this.lives=3;this.checkpoint={...level.spawn};this.weapon='buster';
    this.ammo=Object.fromEntries(ROCK_WEAPON_ORDER.map(k=>[k,28]));
    this.collected=new Set();this.clearedRooms=new Set();this.destroyed=new Set();this.elapsed=0;this.killCount=0;
    this.spawnPlayer();this.notify('start');return true;
  }
  spawnPlayer(){
    this.player={x:0,y:0,w:13,h:22,hp:28,face:1,vx:0,vy:0,ground:false,climb:false,
      invul:0.65,shoot:0,flash:0,shield:0,coyote:0,buffer:0,rock:false,stride:0,stun:0};
    this.enter(this.checkpoint.room,this.checkpoint.x,this.checkpoint.y);
    this.mode='play';
  }
  makeRoomState(index,cx){
    const room=this.level.rooms[index],tiles=room.tiles.map(row=>Array.from(row));
    for(const key of this.destroyed){const [r,x,y]=key.split('/').map(Number);if(r===index)tiles[y][x]='.';}
    const stream=this.level.current;
    const current=stream && index>=stream.from && index<=stream.through?stream.speed:0;
    return {
      current,level:this.level,roomIndex:index,room,tiles,roomTime:0,heroShots:[],foeShots:[],particles:[],
      enemies:(room.enemies||[]).map((e,i)=>createRockEnemy(e,i)),
      items:(room.items||[]).map((e,i)=>({...e,token:index+'/'+i})).filter(e=>!this.collected.has(e.token)),
      platforms:(room.platforms||[]).map(p=>{
        const lift={...p,baseX:p.x,baseY:p.y,w:p.w||32,h:p.h||6};
        if(lift.kind==='vanish')lift.h=16;
        if(lift.kind==='vanish'||lift.kind==='foot')this.positionIcePlatform(lift,0);
        if(lift.kind==='rail')this.positionRail(lift);
        return lift;
      }),
      gates:(room.gates||[]).map(gate=>({...gate,opening:cx>=gate.x-18 && cx<=gate.x+gate.w+18?gate.h:0,locked:false})),
      hazards:(room.hazards||[]).map(h=>({...h})),beams:[],frozen:new Map(),warpTimer:0,
      boss:room.boss&&!this.clearedRooms.has(index)?createRockBoss(room.boss,room):null
    };
  }
  hallNeighbor(index,dir){
    const room=this.level.rooms[index],next=room.links?.[dir];
    if(!Number.isInteger(next))return null;
    const other=this.level.rooms[next],right=dir==='right',back=right?'left':'right';
    if(other.links?.[back]!==index || room.boss || other.boss)return null;
    const shutter=(r,edge)=>r.gates?.some(g=>edge==='right'?g.x+g.w>=256:g.x<=0);
    return shutter(room,dir)||shutter(other,back)?null:next;
  }
  enter(index,cx,feet){
    Object.assign(this,this.makeRoomState(index,cx));
    this.safeGround=null;this.scroll=null;this.previousRoom=null;this.entryShift=0;
    this.player.x=cx-this.player.w/2;this.player.y=feet-this.player.h;
    if(this.room.checkpoint && !this.clearedRooms.has(index)){
      const cp=this.room.checkpoint;
      this.checkpoint={room:index,x:cp.x??cx,y:cp.y??feet};
    }
    this.notify('room');
  }
  tile(tx,ty){return ty>=0 && ty<15 && tx>=0 && tx<16?this.tiles[ty][tx]:'.';}
  tileAt(x,y){return this.tile(Math.floor(x/16),Math.floor(y/16));}
  key(tx,ty){return this.roomIndex+'/'+tx+'/'+ty;}
  activeTile(c,tx,ty,state=this){
    if(c==='V')return ((state.roomTime+(tx+ty)*.32)%2.8)<1.95;
    return c==='#'||c==='B'||c==='I';
  }
  solidAt(x,y){
    if(this.boss && this.room.seal && x>=this.room.seal.x && x<this.room.seal.x+this.room.seal.w && y>=this.room.seal.y && y<this.room.seal.y+this.room.seal.h)return true;
    const tx=Math.floor(x/16),ty=Math.floor(y/16);return this.activeTile(this.tile(tx,ty),tx,ty);
  }
  blockBounds(tx,ty,state=this){
    const px=tx*16+8,py=ty*16+8;
    const block=state.room.blocks?.find(b=>px>=b.x&&px<b.x+b.w&&py>=b.y&&py<b.y+b.h);
    if(block){
      return {x0:Math.floor(block.x/16),y0:Math.floor(block.y/16),
        x1:Math.ceil((block.x+block.w)/16),y1:Math.ceil((block.y+block.h)/16),
        cx:block.x+block.w/2,cy:block.y+block.h/2};
    }
    return {x0:tx,y0:ty,x1:tx+1,y1:ty+1,cx:tx*16+8,cy:ty*16+8};
  }
  removeBlock(tx,ty){
    if(this.tile(tx,ty)!=='B')return false;
    const {x0,y0,x1,y1,cx,cy}=this.blockBounds(tx,ty);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      if(this.tile(x,y)==='B'){this.tiles[y][x]='.';this.destroyed.add(this.key(x,y));}
    }
    this.burst(cx,cy,'#e8b980',12);
    return true;
  }
  liftableBlock(){
    const p=this.player,dir=p.face,front=p.x+(dir>0?p.w:0);
    const c0=Math.floor((front+dir*8)/16),c1=Math.floor((front+dir*16)/16);
    const rows=[Math.floor((p.y+p.h-4)/16),Math.floor((p.y+4)/16),Math.floor((p.y-6)/16),Math.floor((p.y+p.h+8)/16)];
    for(const ty of rows)if(this.tile(c0,ty)==='B')return [c0,ty];
    for(const ty of rows)if(!this.activeTile(this.tile(c0,ty),c0,ty)&&this.tile(c1,ty)==='B')return [c1,ty];
    return null;
  }
  move(actor,dx,dy,oneWay=true){
    let wall=false,floor=false,ceiling=false;
    for(const [axis,amount] of [['x',dx],['y',dy]]){
      if(!amount)continue;
      const oldBottom=actor.y+actor.h;
      actor[axis]+=amount;
      const minX=Math.max(0,Math.floor(actor.x/16)),maxX=Math.min(15,Math.floor((actor.x+actor.w-.001)/16));
      const minY=Math.max(0,Math.floor(actor.y/16)),maxY=Math.min(14,Math.floor((actor.y+actor.h-.001)/16));
      const resolve=r=>{
        if(!intersects(actor,r))return;
        if(axis==='x'){actor.x=amount>0?Math.min(actor.x,r.x-actor.w):Math.max(actor.x,r.x+r.w);wall=true;}
        else if(amount>0){actor.y=Math.min(actor.y,r.y-actor.h);floor=true;}
        else{actor.y=Math.max(actor.y,r.y+r.h);ceiling=true;}
      };
      for(let ty=minY;ty<=maxY;ty++)for(let tx=minX;tx<=maxX;tx++){
        const c=this.tile(tx,ty),top=ty*16;
        const solid=this.activeTile(c,tx,ty);
        const platform=c==='='||(c==='H' && this.tile(tx,ty-1)!=='H');
        if(solid || (oneWay && platform && axis==='y' && amount>0 && oldBottom<=top+.1))resolve({x:tx*16,y:top,w:16,h:16});
      }
      if(oneWay && axis==='y' && amount>0)for(const pad of [...this.platforms,...this.beams]){
        if(!pad.off && oldBottom<=pad.y+1)resolve(pad);
      }
      if(this.boss && this.room.seal)resolve(this.room.seal);
    }
    if(floor||ceiling)actor.vy=0;
    return {wall,floor,ceiling};
  }
  burst(x,y,color,count=5){
    for(let i=0;i<count;i++){const a=i*Math.PI*2/count;this.particles.push({x,y,vx:Math.cos(a)*50,vy:Math.sin(a)*50,life:.32,col:color});}
  }
  harm(damage,source){
    const p=this.player;if(this.invincible || p.invul || this.mode!=='play')return;
    p.hp=Math.max(0,p.hp-damage);this.notify('hit');
    if(!p.hp){this.die();return;}
    p.invul=1.45;p.stun=.14;p.climb=false;p.vx=(p.x+p.w/2<source?-1:1)*65;p.vy=-55;
  }
  die(){
    if(this.mode!=='play')return;
    this.player.hp=0;this.lives--;this.mode='death';this.delay=.92;
    this.burst(this.player.x+7,this.player.y+9,'#9dedff',12);this.notify('death');
  }
  awardItem(it){
    const p=this.player,t=it.type;
    if(t==='magnet'){
      if(!this.progress.magnet){this.progress.magnet=true;this.notify('magnet');this.notify('save');}
      this.ammo.magnet=28;
    } else if(t==='life'||t==='1up'||t==='oneUp')this.lives++;
    else if(t==='yashichi'){p.hp=28;for(const key of this.weapons())this.ammo[key]=28;}
    else if(t==='score'||t==='point'){this.score+=1000;}
    else if(t.includes('weapon')||t.includes('ammo')||t.startsWith('energy')){
      const key=this.weapon!=='buster'?this.weapon:this.weapons().find(k=>k!=='buster'&&this.ammo[k]<28);
      if(key)this.ammo[key]=Math.min(28,this.ammo[key]+(t.toLowerCase().includes('small')?2:10));
    }else p.hp=Math.min(28,p.hp+(t.toLowerCase().includes('small')?2:10));
    if(it.token)this.collected.add(it.token);it.gone=true;this.notify('item');
  }
  finishBoss(id){
    this.boss=null;this.foeShots=[];this.heroShots=[];this.clearedRooms.add(this.roomIndex);this.score+=5000;this.notify('victory');
    if(this.room.warpOnClear){
      this.warpTimer=1.05;this.notify('rematch');return;
    }
    if(Object.values(this.room.links||{}).some(i=>Number.isInteger(i)&&i>this.roomIndex)){
      this.notify('rematch');return;
    }
    if(ROCK_MASTERS.includes(this.level.id)){
      if(!this.progress.cleared.includes(this.level.id))this.progress.cleared.push(this.level.id);
    }else if(this.level.id==='wily4')this.progress.complete=true;
    else this.progress.fortress=Math.max(this.progress.fortress,Number(this.level.id.slice(4))+1);
    this.mode=this.level.id==='wily4'?'ending':'clear';this.notify('save');
  }
  travel(dir){
    const p=this.player,link=this.room.links?.[dir],next=typeof link==='object'?link?.room:link;
    if(dir==='up' && this.tileAt(p.x+p.w/2,0)!=='H'){
      p.y=0;p.vy=0;return;
    }
    if(this.boss || !Number.isInteger(next)){
      if(dir==='down' && this.invincible){
        if(this.safeGround){
          p.x=this.safeGround.x;p.y=this.safeGround.y;
          p.vx=p.vy=p.buffer=p.coyote=p.stun=0;p.climb=false;p.ground=true;
        }else{
          this.enter(this.checkpoint.room,this.checkpoint.x,this.checkpoint.y);
          p.vx=p.vy=p.buffer=p.coyote=p.stun=0;p.ground=p.climb=false;
        }
      }else if(dir==='down')this.die();
      else if(dir==='left')p.x=0;else if(dir==='right')p.x=256-p.w;else {p.y=0;p.vy=0;}
      return;
    }
    let cx=rockClamp(p.x+p.w/2,7,249),feet=rockClamp(p.y+p.h,18,237);
    if(dir==='right')cx=p.w/2+.3;
    else if(dir==='left')cx=256-p.w/2-.3;
    else if(dir==='up'){feet=239;p.ground=false;}
    else {feet=p.h+.3;p.ground=false;}
    if(typeof link==='object'){cx=link.x??cx;feet=link.y??feet;}
    // Keep the outgoing scene still while its neighbor moves into view.
    const previous={...this,player:{...p},previousRoom:null,scroll:null};
    const continuous=(dir==='left'||dir==='right') && this.hallNeighbor(this.roomIndex,dir)===next;
    this.enter(next,cx,feet);
    this.previousRoom=previous;
    if(continuous){
      const dx=dir==='right'?256:-256;
      this.entryShift=previous.player.x-dx-p.x;
    }else{
      // The NES scroll routine advances four logical pixels per video frame.
      const horizontal=dir==='left'||dir==='right';
      this.scroll={dir,elapsed:0,duration:(horizontal?256:240)/240};
    }
  }
  shot(team,type,x,y,vx,vy,extra={}){
    const base={x,y,vx,vy,w:5,h:4,type,time:0,life:2,damage:3,dir:Math.sign(vx)||1,...extra};
    (team==='hero'?this.heroShots:this.foeShots).push(base);return base;
  }
  fire(){
    const p=this.player,key=this.weapon,dir=p.face,cost=ROCK_WEAPONS[key][3];
    const energy=this.weaponEnergy(key);
    if(p.shoot>0||energy<cost)return;
    const x=p.x+(dir>0?p.w:-5),y=p.y+8;
    const shoot=(type,vx,vy,extra)=>this.shot('hero',type,x,y,vx,vy,extra);
    if(key==='guts' && !p.rock){
      const block=this.liftableBlock();if(!block)return;
      this.removeBlock(...block);
      p.rock=true;p.shoot=.23;this.notify('lift');return;
    }
    if(key==='buster' && this.heroShots.filter(s=>s.type==='buster').length>=3)return;
    if(key==='cut' && this.heroShots.some(s=>s.type==='cut'))return;
    if(key==='magnet'){
      this.beams.push({x:rockClamp(x+(dir<0?-45:0),0,209),y:p.ground?p.y+10:p.y+p.h,w:48,h:4,life:3.2,magnet:true});
    }else if(key==='bomb'){shoot(key,dir*116,-120,{w:9,h:9,life:1.15});}
    else if(key==='guts'){p.rock=false;shoot(key,dir*178,-35,{x:p.x+(dir>0?p.w:-16),y:p.y+2,w:16,h:16,levelId:this.level.id});}
    else if(key==='elec'){
      shoot(key,dir*235,0,{w:18,h:8,pierces:true});shoot(key,0,-215,{w:7,h:16,pierces:true});shoot(key,0,215,{w:7,h:16,pierces:true});
    }else if(key==='fire'){shoot(key,dir*185,0,{w:9,h:12});p.shield=.49;}
    else if(key==='cut'){shoot(key,dir*172,-80,{w:10,h:10,life:1.35});}
    else shoot(key,dir*(key==='ice'?198:240),0,{w:key==='ice'?9:6,h:key==='ice'?8:4});
    if(energy!==Infinity)this.ammo[key]-=cost;
    p.flash=.18;p.shoot=key==='buster'?.14:key==='magnet'?.32:.29;this.notify('fire');
  }
  drop(e){
    this.score+=120;this.burst(e.x+e.w/2,e.y+e.h/2,'#ffca74');
    const n=(++this.killCount+this.roomIndex*3)%9;
    if(n===2||n===6)this.items.push({type:n===2?'healthSmall':'ammoSmall',x:e.x+e.w/2,y:e.y+e.h/2,life:8,vy:-30});
  }
  hitTargets(s){
    let hit=false;
    for(const e of this.enemies){
      if(e.gone||!intersects(s,e))continue;
      if(s.type==='ice' && e.type!=='flame'){e.frozen=2.8;hit=true;continue;}
      if(e.guarded && s.type==='buster'){s.gone=true;return;}
      if((e.type==='spine'&&s.type==='buster')||e.hurt>0){hit=true;continue;}
      e.hp-=s.type==='buster'?1:s.type==='guts'||s.type==='blast'?7:3;e.hurt=.12;hit=true;
      if(e.hp<=0){e.gone=true;this.drop(e);}
    }
    const b=this.boss;
    // The exposed cockpit can be hit from range through its surrounding chassis.
    const target=b?.type==='machine' && b.phase && b.weakBox ? b.weakBox : b;
    if(target && intersects(s,target)){
      hit=true;
      if(b.hurt<=0 && b.vulnerable){
        const weapon=s.type==='blast'?'bomb':s.type==='shard'?'guts':s.type;
        const col=ROCK_WEAPON_ORDER.indexOf(weapon);
        const d=ROCK_DAMAGE[rockBossForm(b)]?.[col]||0;
        const hurtbox=b.weakBox;
        if(d && (!hurtbox || intersects(s,hurtbox))){
          b.hp=Math.max(0,b.hp-d);b.hurt=.24;this.notify('bossHit');
          if(b.hp===0){
            if(b.type==='machine'&&!b.phase){b.phase=1;b.hp=28;b.hurt=1.2;this.burst(b.x+24,b.y+18,'#ffbf7d',12);}
            else if(b.type==='bubbles'&&b.unit<7){b.unit++;b.hp=20;b.hurt=.4;b.clock=.1;}
            else {this.burst(b.x+b.w/2,b.y+b.h/2,'#ffd36b',14);this.finishBoss(b.type);}
          }
        }
      }
    }
    if(hit&&!s.pierces&&s.type!=='cut')s.gone=true;
  }
  shots(dt){
    for(const s of this.heroShots){
      if(s.gone)continue;s.time+=dt;s.life-=dt;
      if(s.type==='bomb'||s.type==='guts'||s.type==='shard')s.vy+=360*dt;
      if(s.type==='cut'){
        if(s.time>.52){const p=this.player;const dx=p.x+6-s.x,dy=p.y+9-s.y,dist=Math.hypot(dx,dy);if(dist<7){s.gone=true;continue;}s.vx=dx/dist*215;s.vy=dy/dist*215;}
        else s.vy+=270*dt;
      }
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      const tx=Math.floor((s.x+s.w/2)/16),ty=Math.floor((s.y+s.h/2)/16),tile=this.tile(tx,ty);
      if(s.type==='elec'&&tile==='B')this.removeBlock(tx,ty);
      if(s.type==='ice'){
        for(const h of this.hazards)if(h.type==='fire' && intersects(s,h))h.frozenUntil=this.roomTime+3;
      }
      if(s.type==='ice'&&tile==='!')this.frozen.set(tx+'/'+ty,this.roomTime+3);
      if(s.type==='bomb' && (this.activeTile(tile,tx,ty)||s.life<=0)){
        s.type='blast';s.x-=19;s.y-=19;s.w=s.h=46;s.vx=s.vy=0;s.life=.2;s.pierces=true;this.notify('boom');
      }else if(!['blast','cut','elec'].includes(s.type)&&this.activeTile(tile,tx,ty))s.gone=true;
      if(!s.gone)this.hitTargets(s);
      if(s.type==='guts' && s.gone){
        for(const vy of [-90,30])this.shot('hero','shard',s.x,s.y,s.dir*118,vy,{w:5,h:5,life:.55});
      }
      if(s.life<=0||s.x< -30||s.x>270||s.y< -30||s.y>252)s.gone=true;
    }
    const p=this.player;
    for(const s of this.foeShots){
      s.time+=dt;s.life-=dt;
      if(s.kind==='arc')s.vy+=s.gravity*dt;
      if(s.kind==='return'&&s.time>.6)s.vx=-s.dir*100;
      if(s.kind==='wave')s.vy=Math.cos(s.time*7)*65;
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      if(s.type==='bomb'&&s.y>197){s.vx=s.vy=0;s.y=197;}
      if(s.type==='bomb'&&s.life<=0){s.type='blast';s.x-=15;s.y-=15;s.w=s.h=36;s.life=.26;s.kind='';}
      if(intersects(s,p)){this.harm(s.damage,s.x);if(!s.pierces)s.gone=true;}
      if(s.life<=0||s.x< -65||s.x>300||s.y< -80||s.y>259)s.gone=true;
    }
    this.heroShots=this.heroShots.filter(s=>!s.gone);this.foeShots=this.foeShots.filter(s=>!s.gone);
  }
  positionRail(lift){
    // Neighboring rooms express the same rail in their own coordinates.
    const cycle=(this.elapsed/lift.period+(lift.phase||0))%1;
    lift.x=lift.baseX+lift.dx*(1-Math.abs(2*cycle-1));
    const center=lift.x+lift.w/2;
    lift.off=lift.gaps.some(([from,to])=>center>=from && center<to);
  }
  positionIcePlatform(lift,roomTime){
    if(lift.kind==='vanish'){
      const phase=(roomTime/lift.period+lift.phase)%1;
      lift.off=phase>=lift.active;
      lift.frame=Math.min(3,Math.floor(phase*lift.period*16));
      return;
    }
    const angle=(this.elapsed/lift.period+lift.phase)*Math.PI*2;
    lift.x=rockClamp(lift.baseX+Math.sin(angle)*lift.dx,-6,230);
    lift.y=lift.baseY+Math.sin(angle*.5+lift.phase*7)*lift.dy;
  }
  mechanics(dt){
    const p=this.player;
    for(const h of this.hazards){
      h.on=(this.roomTime/h.period+h.phase)%1<.5 && !(h.frozenUntil>this.roomTime);
      if(h.on && intersects(p,h))this.harm(4,h.x+h.w/2);
    }
    for(const gate of this.gates){
      const left=p.x-(gate.x+gate.w),right=gate.x-(p.x+p.w);
      const distance=Math.max(left,right);
      if(this.boss && distance>=5)gate.locked=true;
      const target=!gate.locked && distance<50?gate.h:0;
      gate.opening+=rockClamp(target-gate.opening,-155*dt,155*dt);
      if(gate.locked && gate.opening<gate.h-8 && p.y<gate.y+gate.h && p.y+p.h>gate.y){
        if(gate.x===0)p.x=Math.max(p.x,gate.x+gate.w);
        else if(gate.x+gate.w===256)p.x=Math.min(p.x,gate.x-p.w);
      }
    }
    for(const lift of this.platforms){
      const oldX=lift.x,oldY=lift.y;
      if(lift.kind==='rail')this.positionRail(lift);
      else if(lift.kind==='vanish'||lift.kind==='foot'){
        this.positionIcePlatform(lift,this.roomTime);
        if(lift.kind==='foot'){
          lift.shotClock=(lift.shotClock??(1.2+lift.phase))-dt;
          if(lift.shotClock<=0){
            for(const dir of [-1,1])this.shot('foe','pellet',lift.x+(dir>0?lift.w:-4),lift.y+6,dir*95,0,{damage:2});
            lift.shotClock=2.15;
          }
        }
      }else{
        const phase=this.roomTime*(lift.speed||.9)+(lift.phase||0);
        const dx=lift.dx??lift.rangeX??0,dy=lift.dy??lift.rangeY??0;
        lift.x=lift.baseX+Math.sin(phase)*dx;lift.y=lift.baseY+Math.sin(phase)*dy;
        lift.off=!!lift.drop && ((phase%(Math.PI*2))>4.65 && (phase%(Math.PI*2))<5.23);
      }
      if(!lift.off && p.ground && Math.abs(p.y+p.h-oldY)<2 && p.x<oldX+lift.w && p.x+p.w>oldX)
        this.move(p,lift.x-oldX,lift.y-oldY,false);
    }
    this.beams=this.beams.filter(b=>(b.life-=dt)>0);
  }
  step(dt,input={}){
    this.totalTime+=dt;
    if(['title','menu','paused','clear','ending','over'].includes(this.mode))return;
    for(const e of this.particles){e.x+=e.vx*dt;e.y+=e.vy*dt;e.life-=dt;}
    this.particles=this.particles.filter(e=>e.life>0);
    if(this.mode==='death'){if((this.delay-=dt)<=0){if(this.lives>0)this.spawnPlayer();else{this.mode='over';this.notify('over');}}return;}
    if(this.scroll){
      this.scroll.elapsed+=dt;
      if(this.scroll.elapsed+1e-8>=this.scroll.duration)this.scroll=null;
      return;
    }
    this.roomTime+=dt;this.elapsed+=dt;this.mechanics(dt);
    const p=this.player,xMid=p.x+p.w/2,feet=p.y+p.h;
    const water=this.tileAt(xMid,p.y+11)==='~'||this.room.water;
    const ladder=this.tileAt(xMid,feet-3)==='H'||this.tileAt(xMid,p.y+5)==='H'||this.tileAt(xMid,feet+1)==='H';
    p.invul=Math.max(0,p.invul-dt);p.shoot=Math.max(0,p.shoot-dt);p.flash=Math.max(0,p.flash-dt);p.stun=Math.max(0,p.stun-dt);p.shield=Math.max(0,p.shield-dt);
    if((input.up||input.down)&&ladder&&!p.stun){p.climb=true;p.x=Math.floor(xMid/16)*16+8-p.w/2;}
    if(!ladder)p.climb=false;
    if(input.jumpPressed)p.buffer=.12;else p.buffer=Math.max(0,p.buffer-dt);p.coyote=p.ground?.07:Math.max(0,p.coyote-dt);
    const dir=Number(!!input.right)-Number(!!input.left);
    if(!p.stun){
      if(dir)p.face=dir;
      if(p.climb){p.vx=0;p.vy=(Number(!!input.down)-Number(!!input.up))*81;}
      else{
        const target=dir*103;
        if(this.tileAt(xMid,feet+1)==='I')p.vx+=rockClamp(target-p.vx,-210*dt,210*dt);
        else p.vx=target;
      }
      if(p.buffer>0 && (p.coyote||p.climb)){p.vy=water?-207:-238;p.buffer=0;p.coyote=0;p.climb=false;p.ground=false;this.notify('jump');}
    }
    if(!p.climb)p.vy=Math.min(water?124:284,p.vy+dt*(water?300:p.vy<0&&input.jump?465:780));
    const drift=this.current*(this.room.flood?Math.min(1,this.roomTime):1);
    const hit=this.move(p,(p.vx+drift)*dt,p.vy*dt,!p.climb);p.ground=hit.floor;
    if(hit.wall)p.vx=0;
    if(hit.floor && p.climb)p.climb=false;
    if(p.climb && p.vy<0 && !ladder)p.climb=false;
    p.stride+=Math.abs(p.vx*dt)*.09;
    if(input.fire)this.fire();
    for(const yy of [p.y+5,p.y+p.h-2])for(const xx of [p.x+3,p.x+p.w-3]){
      const c=this.tileAt(xx,yy);
      if(c==='^' && !this.invincible){this.die();return;}
      if(c==='!' && this.tileHazard(xx,yy))this.harm(4,xx);
    }
    if(p.stun>0)p.x=rockClamp(p.x,0,256-p.w);
    if(p.x+p.w/2>256){this.travel('right');return;}if(p.x+p.w/2<0){this.travel('left');return;}
    if(p.y< -2 && p.vy<=0){this.travel('up');return;}if(p.y+p.h>241 && p.vy>=0){this.travel('down');return;}
    if(p.ground && [p.x+1,p.x+p.w-1].every(x=>['#','I'].includes(this.tileAt(x,p.y+p.h+1)))){
      this.safeGround={x:p.x,y:p.y};
    }
    for(const it of this.items){if(it.gone)continue;
      if(it.life){it.life-=dt;if(it.life<=0){it.gone=true;continue;}it.vy+=280*dt;
        if(this.solidAt(it.x,it.y+6)&&it.vy>=0)it.vy=0;else it.y+=it.vy*dt;}
      if(intersects(p,{x:it.x-6,y:it.y-6,w:12,h:12}))this.awardItem(it);
    }
    this.items=this.items.filter(i=>!i.gone);
    for(const e of this.enemies){if(e.gone)continue;moveRockEnemy(this,e,dt);if(e.gone)continue;
      if(intersects(p,e)){if(p.shield>0 && !e.guarded && !e.hurt){e.hp-=3;e.hurt=.2;if(e.hp<=0){e.gone=true;this.drop(e);}}else if(!e.frozen)this.harm(e.damage,e.x+e.w/2);}}
    this.enemies=this.enemies.filter(e=>!e.gone);
    if(this.warpTimer>0){
      this.warpTimer-=dt;
      if(this.warpTimer<=0){
        const next=this.roomIndex+1,target=this.level.rooms[next];
        if(target){
          this.checkpoint={room:next,x:target.entry?.x??32,y:target.entry?.y??192};
          this.enter(next,this.checkpoint.x,this.checkpoint.y);
          this.notify('start');
          return;
        }
      }
    }
    const tp=this.room.teleporter;
    // A teleporter is a doorway: anything at its floor level in the alcove enters it.
    if(tp && p.y+p.h<=72 && intersects(p,{x:tp.x-30,y:tp.y-24,w:48,h:44})){
      const target=this.level.rooms[tp.to];
      if(target){
        this.burst(tp.x,tp.y,'#ef9eed',12);
        this.enter(tp.to,target.entry?.x??32,target.entry?.y??192);
        this.notify('start');
        return;
      }
    }
    if(this.boss){moveRockBoss(this,this.boss,dt);if(this.boss?.active && intersects(p,this.boss) && this.boss.contact)this.harm(this.boss.contact,this.boss.x+this.boss.w/2);}
    this.shots(dt);
  }
  tileHazard(x,y,state=this){const tx=Math.floor(x/16),ty=Math.floor(y/16);return (state.frozen.get(tx+'/'+ty)||0)<state.roomTime && (state.roomTime+.2*tx)%2.4<1.35;}
}
