'use strict';
const clampRing=(n,a,b)=>Math.min(b,Math.max(a,n));
const ringDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ringOn=(floor,x)=>x>=floor.x-7 && x<=floor.x+floor.w+7;

class RingGame {
  constructor(sound=()=>{}){
    this.sound=sound;
    this.mode='menu';
    this.invincible=false;
  }
  start(index,clears=[]){
    const zone=index===-1?RingIntro:RingZones[index];
    if(!zone||!ringOpen(zone,clears))return false;
    this.zone=zone;
    this.unlocked=[0,...RingZones.slice(0,8).filter(z=>clears.includes(z.index)).map(z=>z.index+1)];
    this.armour=RingX?Math.floor((this.unlocked.length-1)/2):0;
    this.maxHp=20+this.armour*2;
    this.power=0;
    this.lives=3;
    this.stars=new Set();
    this.time=0;
    this.savePoint=0;
    this.spawn();
    return true;
  }
  spawn(){
    this.map=ringMap(this.zone);
    const {arena,checkpoint}=this.map;
    const start=[{x:72,y:this.map.path[0].y},checkpoint,{x:arena+70,y:296}][this.savePoint];
    this.p={x:start.x,y:start.y,vx:0,vy:0,hp:this.maxHp,face:1,iframes:1,energy:100,cool:0,
      dash:0,recover:0,airDash:true,fuel:1,charge:0,assist:0,slash:0,wall:0,
      jumps:2,buffer:0,coyote:0,flash:0,shield:0,floor:this.map.path.find(a=>ringOn(a,start.x))};
    this.boss=null;
    this.shots=[];
    this.bolts=[];
    this.fx=[];
    this.shake=0;
    this.cam=Math.max(0,start.x-185);
    this.mode='play';
    this.banner=this.zone.name;
    this.bannerTime=1.6;
    this.sound('start');
    if(this.savePoint===2)this.summon();
  }
  select(delta){
    if(this.mode!=='play')return;
    const list=this.unlocked;
    this.power=list[(list.indexOf(this.power)+delta+list.length)%list.length];
    this.banner=list.length===1?'擊敗守衛解鎖新能力':this.zero&&!this.power?'光弧連斬':RingPowers[this.power];
    this.bannerTime=1;
    this.sound('select');
  }
  burst(x,y,color,count=9,speed=105){
    for(let i=0;i<count;i++){
      const a=Math.PI*2*i/count,v=speed*(.5+(i*31%17)/20);
      this.fx.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a),age:0,color:i%3?color:'#fff'});
    }
  }
  summon(){
    const index=this.zone.index;
    this.savePoint=2;
    this.cam=this.map.arena;
    this.bolts=[];this.shots=[];
    const hp=this.zone.intro?30:this.zone.final?86:index>=8?58+index%4*3:40+index*2;
    this.boss={x:this.cam+516,y:245,hp,max:hp,age:0,cycle:0,timer:1.6,hit:0,face:-1};
    this.p.hp=Math.min(this.maxHp,this.p.hp+6);
    this.p.energy=100;
    this.banner='警報  ·  '+this.zone.boss;
    this.bannerTime=1.5;
    this.sound('alarm');
  }
  hurt(amount){
    const p=this.p;
    if(this.invincible||p.iframes>0||this.mode!=='play')return;
    p.hp=Math.max(0,p.hp-amount);p.iframes=1.35;this.shake=.21;
    this.sound('hurt');this.burst(p.x,p.y-20,'#ff8553');
    if(!p.hp)this.fall();
  }
  fall(){
    this.burst(this.p.x,Math.min(this.p.y,330),'#77dfff',24,170);
    if(!this.invincible)this.lives--;
    this.mode=this.lives?'lost':'over';
    this.sound('lost');
  }
  step(dt,input){
    if(this.mode!=='play')return;
    this.time+=dt;
    this.bannerTime-=dt;
    this.shake=Math.max(0,this.shake-dt);
    for(const f of this.fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.age+=dt;f.vy+=260*dt;}
    this.fx=this.fx.filter(f=>f.age<.38);
    this.move(dt,input);
    if(this.mode!=='play')return;
    const p=this.p;
    if(!this.boss && p.x>=this.map.arena+45)this.summon();
    if(!this.boss){
      this.cam=clampRing(p.x-192,0,this.map.arena);
      if(!this.savePoint && p.x>=this.map.checkpoint.x){
        this.savePoint=1;this.banner='已記錄中繼站';this.bannerTime=1.4;this.sound('star');
      }
      this.patrol(dt);
      for(const d of this.map.drops){
        if(d.taken||this.stars.has(d.x)||Math.abs(d.x-p.x)>26||Math.abs(d.y-p.y+22)>34)continue;
        d.taken=true;
        if(d.kind==='star'){this.stars.add(d.x);p.hp=Math.min(this.maxHp,p.hp+2);}
        if(d.kind==='life')p.hp=Math.min(this.maxHp,p.hp+8);
        p.energy=Math.min(100,p.energy+25);
        this.burst(d.x,d.y,'#ffdf5d');this.sound('star');
      }
      for(const t of this.map.traps){
        if(t.pulse){
          const phase=(this.time+t.phase)%2;
          t.warning=phase>=.9&&phase<1.4;
          t.active=phase>=1.4;
          if(!t.active)continue;
        }
        if(p.x>t.x-6&&p.x<t.x+t.w+6&&Math.abs(p.y-t.y)<(t.pulse?62:17))this.hurt(3);
      }
    }else this.guard(dt);
    if(this.mode!=='play')return;
    const melee=RingId==='X4'&&this.zero&&!this.power;
    if(input.fire&&p.cool<=0)this.fire(input,melee);
    if((RingX||Number(RingId)>=4)&&!melee){
      if(input.fire)p.charge=Math.min(1,p.charge+dt*(.96+this.armour*.12));
      else{
        if(p.charge>=1){
          this.pulse(0);
          if(RingId==='X2')this.pulse(1);
          this.sound('cast');
        }
        p.charge=0;
      }
    }
    if(RingId==='5'&&this.stars.size&&(p.assist-=dt)<=0){
      this.shots.push({x:p.x-23*p.face,y:p.y-64,k:4,vx:395*p.face,vy:0,age:0,r:5,damage:3,hits:new Set()});
      p.assist=1.4/this.stars.size;
    }
    this.resolveShots(dt);
  }
  pulse(echo){
    const p=this.p;
    this.shots.push({x:p.x+(16-52*echo)*p.face,y:p.y-24-echo*12,k:5,vx:550*p.face,vy:0,
      age:0,damage:10,r:17,hits:new Set(),charged:true});
  }
  move(dt,input){
    const p=this.p;
    for(const f of this.map.path){
      if(f.kind==='m')f.y=f.base+29*Math.sin(this.time*2+f.phase);
      else if(f.kind==='v')f.y=clampRing(f.y+dt*(p.floor===f?62:-86),f.base,f.base+62);
      else continue;
      if(p.floor===f)p.y=f.y;
    }
    p.iframes-=dt;p.cool-=dt;p.shield-=dt;p.flash-=dt;
    p.energy=Math.min(100,p.energy+dt*5);
    const dir=Number(!!input.right)-Number(!!input.left);
    if(dir)p.face=dir;
    p.dash-=dt;p.recover-=dt;p.slash-=dt;
    if(p.floor){p.airDash=true;p.fuel=1;}
    if(input.runPressed&&p.recover<=0&&((RingX&&p.airDash)||(['3','4','5'].includes(RingId)&&p.floor))){
      p.dash=.19;p.recover=.53;p.iframes=Math.max(p.iframes,.23);
      if(!p.floor)p.airDash=false;
      if(RingId==='X3')p.shield=.5;
      this.burst(p.x,p.y-12,this.zone.color);this.sound('select');
    }
    const speed=216,accel=this.zone.scene===7&&p.floor?1040:2400;
    p.vx+=clampRing(dir*speed-p.vx,-accel*dt,accel*dt);
    if(p.dash>0){p.vx=p.face*(RingX?460:390);if(!p.floor&&RingX)p.vy=0;}
    if(RingId==='6'&&!p.floor&&input.run&&p.fuel>0){
      p.fuel-=dt;p.vy=Math.max(-240,p.vy-1950*dt);
    }
    const ladder=p.floor?.ladder;
    if(ladder && input.up && !input.jumpPressed && Math.abs(ladder.x-p.x)<30){
      p.ladder=ladder;p.floor=null;p.vx=0;p.vy=0;p.x=ladder.x;
    }
    if(p.ladder){
      if(input.jumpPressed||(dir<0&&!input.up)){
        p.ladder=null;p.jumps=2;
      }else{
        p.vx=0;p.vy=0;
        p.y=Math.max(p.ladder.landing.y,p.y-154*dt);
        if(p.y===p.ladder.landing.y){
          p.floor=p.ladder.landing;
          p.jumps=2;p.ladder=null;
        }
        return;
      }
    }
    const fromX=p.x;
    p.x=clampRing(p.x+(p.vx+(p.floor?.belt||0))*dt,this.boss?this.map.arena+18:16,this.map.width-18);
    // Keep the climber at the base of the shaft until they climb or jump up.
    if(RingId==='2'&&!this.boss){
      for(const f of this.map.path){
        if(f.ladder&&fromX<f.x+f.w&&p.y>f.ladder.landing.y&&p.x>f.ladder.x+17){
          p.x=f.ladder.x+17;
          break;
        }
      }
    }
    p.wall=0;
    if(RingX&&!p.floor&&p.y<375){
      // Catch the vertical faces of solid platforms, including the boss-room walls.
      for(const f of this.map.path){
        if(f.kind==='m'||p.y<f.y+2)continue;
        if(dir>0&&fromX<=f.x-9&&p.x>=f.x-9){p.x=f.x-9;p.wall=1;}
        if(dir<0&&fromX>=f.x+f.w+9&&p.x<=f.x+f.w+9){p.x=f.x+f.w+9;p.wall=-1;}
      }
      if(dir<0&&p.x<=(this.boss?this.map.arena+18:16))p.wall=-1;
      if(dir>0&&p.x>=this.map.width-18)p.wall=1;
      if(p.wall){p.vy=Math.min(p.vy,72);p.vx=0;p.airDash=true;}
    }
    if(p.floor&&!ringOn(p.floor,p.x)){p.floor=null;p.coyote=.09;}
    p.coyote-=dt;
    if(!p.floor && p.coyote<=0)p.jumps=Math.min(p.jumps,1);
    p.buffer=input.jumpPressed?.12:p.buffer-dt;
    if(p.buffer>0&&p.wall){
      p.vx=-p.wall*246;p.face=-p.wall;p.jumps=2;p.dash=0;
    }
    if(p.buffer>0 && p.jumps>0){
      p.jumps--;p.buffer=0;p.coyote=0;p.floor=null;
      p.vy=-452;
      this.burst(p.x,p.y,'#76e6ff',7,65);this.sound('jump');
    }
    if(!p.floor){
      const old=p.y;
      p.vy=Math.min(660,p.vy+dt*(this.zone.scene===5?1010:1180));p.y+=p.vy*dt;
      if(p.y<45){p.y=45;p.vy=Math.max(0,p.vy);}
      if(p.vy>=0){
        for(const f of this.map.platforms){
          if(!ringOn(f,p.x)||f.y<old-.6||p.y<f.y || (f.thin&&input.down))continue;
          p.y=f.y;p.floor=f;p.vy=0;p.jumps=2;
        }
      }
      if(p.y>402){this.fall();return;}
    }
    if(p.floor?.pad && Math.abs(p.x-p.floor.pad)<18){
      p.floor=null;p.vy=-610;p.jumps=1;this.sound('jump');this.burst(p.x,p.y,'#ffcd35');
    }
  }
  get enemies(){return this.boss?[this.boss]:this.map.foes;}
  fire(input,melee){
    const p=this.p;
    if(melee){
      p.cool=.225;p.slash=.155;p.flash=.155;
      this.shots.push({k:0,x:p.x+p.face*39,y:p.y-26,vx:p.face*170,vy:0,age:0,r:41,damage:9,hits:new Set(),slash:true});
      this.sound('cast');return;
    }
    let k=this.power?RingZones[this.power-1].effect:0;
    const cost=[0,4,13,10,7,9,6,12,24][k];
    if(p.energy<cost)k=0;
    if(k)p.energy-=cost;
    p.cool=[.18,.105,.36,.27,.202,.23,.19,.29,.8][k];p.flash=.115;
    const x=p.x+p.face*17,y=p.y-23;
    const target=this.enemies.filter(e=>e.hp>0 && (e.x-x)*p.face>-15 && Math.abs(e.y-y)<=(this.boss?84:55))
      .sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];
    let angle=input.up?-.72:input.down?.65:target?Math.atan2(target.y-y,Math.abs(target.x-x)):0;
    if(k===8)p.shield=1.25;
    const speed=k===6?348:520;
    for(const off of (k===7?[-.32,0,.32]:k===1?[-.06,.06]:[0])){
      this.shots.push({x,y,k,slot:k?this.power:0,vx:Math.cos(angle+off)*speed*p.face,vy:Math.sin(angle+off)*speed,age:0,
        damage:[2,1,7,4,4,5,3,2,6][k],r:[5,4,9,8,5,10,8,5,10][k],hits:new Set()});
    }
    this.sound('fire');
  }
  bolt(e,angle,speed,kind='spark',gravity=0){
    this.bolts.push({x:e.x,y:e.y,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),kind,gravity,age:0});
  }
  patrol(dt){
    const p=this.p;
    for(const e of this.map.foes){
      if(e.hp<=0||e.x<this.cam-80||e.x>this.cam+690)continue;
      e.cd-=dt;e.t+=dt;e.hit-=dt;
      if(e.kind==='h'){
        e.x=e.cx+e.range*Math.sin(e.t*2.6);
        e.y=e.cy-54*Math.max(0,Math.sin(e.t*4));
      }else{
        if(e.kind==='f'){e.x=e.cx+54*Math.sin(e.t*2);e.y=e.cy-58+38*Math.cos(e.t*3);}
        if(e.cd<=0 && Math.abs(p.x-e.x)<355){
          this.bolt(e,Math.atan2(p.y-20-e.y,p.x-e.x),155);e.cd=2.45;
        }
      }
      if(Math.abs(e.x-p.x)<25 && Math.abs(e.y-p.y+21)<32)this.hurt(2);
    }
  }
  guard(dt){
    const b=this.boss,p=this.p,left=this.map.arena;
    b.age+=dt;b.timer-=dt;b.hit-=dt;
    const n=this.zone.index,angry=b.hp<b.max/2;
    const base=this.zone.style;
    const style=n>=8?(base+Math.floor(b.cycle/2)*3)%8:base;
    b.face=p.x<b.x?-1:1;
    const t=b.age*(1+RingSeed*.015),slow=Math.sin(t*1.6);
    let x=490+slow*66,y=244;
    switch(style){
      case 0:y=198+Math.cos(t*2.7)*52;x=428+136*slow;break;
      case 1:x=320+220*Math.tanh(3*Math.cos(t*1.65));break;
      case 2:x=320+178*Math.cos(t*1.48);y-=94*Math.max(0,Math.sin(t*3));break;
      case 3:x=380+165*Math.cos(t*2);y=185+63*Math.sin(t*3.7);break;
      case 4:x=320+210*Math.cos(t*1.24);y=182+68*Math.cos(t*2.48);break;
      case 5:y=211+37*Math.cos(t*2.7);break;
      case 6:x=320+202*Math.cos(t*1.9);y-=112*Math.abs(Math.sin(t*1.9));break;
      case 7:x=390+135*slow;break;
    }
    b.x+=clampRing(x+left-b.x,-550*dt,550*dt);
    b.y+=clampRing(y-b.y,-360*dt,360*dt);
    if(b.timer<=0){
      const aim=Math.atan2(p.y-24-b.y,p.x-b.x);
      const speed=angry?210:174;
      const fan=(count,spread,kind)=>{for(let i=0;i<count;i++)this.bolt(b,aim+spread*(i-(count-1)/2),speed,kind);};
      switch(style){
        case 0:fan(3,.28);break;
        case 1:this.bolt({x:b.x,y:278},b.face<0?Math.PI:0,244,'wave');break;
        case 2:fan(2,.4,'blade');break;
        case 3:fan(1,0);break;
        case 4:for(let i=0;i<8;i++)this.bolt(b,t+i*Math.PI/4,145,'wave');break;
        case 5:fan(3,.38,'bubble');break;
        case 6:for(const vx of [0,.38,.76])this.bolt(b,-Math.PI/2+vx*b.face,238,'star',490);break;
        case 7:for(let i=0;i<5;i++)this.bolt({x:left+60+i*124+(b.cycle%2)*48,y:28},Math.PI/2,speed,'ice');break;
      }
      b.cycle++;b.timer=[1.52,1.8,1.25,.72,1.85,1.64,1.52,1.7][style]*(angry?.82:1);
      this.sound('cast');
    }
    if(Math.abs(b.x-p.x)<49 && Math.abs(b.y-p.y+22)<50)this.hurt(3);
  }
  resolveShots(dt){
    const p=this.p;
    const visible=s=>s.age<(s.slash?.15:3) && s.x>this.cam-48 && s.x<this.cam+690 && s.y>-50 && s.y<378;
    for(const s of this.shots){
      s.age+=dt;
      if(s.k===4){
        const target=this.enemies.filter(e=>e.hp>0).sort((a,b)=>ringDistance(a,s)-ringDistance(b,s))[0];
        if(target){
          const a=Math.atan2(target.y-s.y,target.x-s.x);
          s.vx=Math.cos(a)*465;s.vy=Math.sin(a)*465;
        }
      }
      if(s.k===3 && s.age>.52){
        s.vx+=(p.x-s.x)*9*dt;s.vy+=(p.y-24-s.y)*9*dt;
        if(!s.back){s.back=true;s.hits.clear();}
      }
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      if(s.k===6)s.y+=Math.sin(s.age*18)*dt*172;
      for(const e of this.enemies){
        if(e.hp<=0||s.hits.has(e)||ringDistance(s,e)>s.r+(this.boss?45:18))continue;
        s.hits.add(e);
        e.hp-=s.damage*(this.boss&&s.slot===this.zone.weak+1&&s.slot?2:1);
        e.hit=.09;
        this.burst(s.x,s.y,RingColors[s.k],5);
        if(s.k===2){
          this.burst(s.x,s.y,RingColors[2],22,285);
          for(const bolt of this.bolts)if(ringDistance(bolt,s)<104)bolt.age=9;
        }
        if(e.hp<=0){
          this.burst(e.x,e.y,this.zone.color,24,170);
          this.sound('burst');
          if(this.boss){
            this.bolts=[];this.mode='clear';this.shake=0;this.sound('clear');return;
          }
          p.energy=Math.min(100,p.energy+8);
        }
        if(!s.slash&&s.k!==3 && s.k!==5){s.age=9;break;}
      }
    }
    this.shots=this.shots.filter(visible);
    for(const s of this.bolts){
      s.age+=dt;s.vy+=s.gravity*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
      if(s.kind==='bubble')s.y+=Math.sin(s.age*9)*dt*102;
      if(s.kind==='blade' && s.age>1.1)s.vx-=s.vx*dt*3;
      if(s.age>3)continue;
      const distance=Math.hypot(s.x-p.x,s.y-p.y+21);
      if((p.shield>0&&distance<46)||(p.slash>0&&distance<79&&(s.x-p.x)*p.face>0)){s.age=9;this.burst(s.x,s.y,'#91efff',4);}
      else if(Math.abs(s.x-p.x)<17&&Math.abs(s.y-p.y+21)<25){s.age=9;this.hurt(2);}
    }
    this.bolts=this.bolts.filter(visible);
  }
}
