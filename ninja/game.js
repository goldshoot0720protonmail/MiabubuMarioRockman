'use strict';

// 地面用 x、y 表示街道上的位置，z 單獨表示離地高度。所有計時以秒為單位。
const Ninja = (() => {
  const W=320, H=280, top=156, bottom=234, span=164;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const approach=(x,to,step)=>x+clamp(to-x,-step,step);
  const cats=[
    {name:'喵布布',skill:'焰爪',hint:'前方連擊',color:'#ff673f',delay:.225,power:5},
    {name:'企鵝女孩',skill:'冰封',hint:'凍結全場',color:'#59e9ff',delay:.21,power:4},
    {name:'眼鏡青年',skill:'龍捲',hint:'旋風吹散',color:'#c79dff',delay:.27,power:6},
    {name:'藍鯨女僕',skill:'海嘯',hint:'橫掃街道',color:'#589aff',delay:.24,power:5},
    {name:'背包白貓',skill:'月光',hint:'全隊回血',color:'#69efc9',delay:.235,power:5},
    {name:'灰衣少年',skill:'瞬步',hint:'閃身突襲',color:'#ffda4e',delay:.176,power:4}
  ];
  const stages=[
    {name:'燈籠夜市',boss:'赤虎大將',waves:['002','010','2102','6'],style:'dash'},
    {name:'夕照貨港',boss:'鐵鉗船長',waves:['110','321','2013','70'],style:'quake'},
    {name:'夜行快線',boss:'閃電列車長',waves:['2201','442','2142','82'],style:'rush'},
    {name:'紫藤神社',boss:'幻狐御前',waves:['3523','4045','3153','93'],style:'flare'},
    {name:'齒輪熔爐',boss:'熔爐金剛',waves:['4101','1544','45120','A1'],style:'crash'},
    {name:'星環天城',boss:'星蝕獅王',waves:['5324','41532','20451','B50'],style:'king'}
  ];
  const foes=[
    {name:'影狸',hp:16,speed:57,style:'jab'}, {name:'拳甲',hp:25,speed:39,style:'quake'},
    {name:'飛兔',hp:13,speed:79,style:'dash'}, {name:'斗笠狸',hp:22,speed:49,style:'jab'},
    {name:'青鬼',hp:19,speed:60,style:'flare'}, {name:'幽影',hp:17,speed:72,style:'dash'}
  ];
  const health=36;
  function distance(a,b){return Math.hypot(a.x-b.x,(a.y-b.y)*1.6);}
  function countDown(obj,keys,dt){
    for(const key of keys)obj[key]=Math.max(0,obj[key]-dt);
  }
  class Game {
    constructor(cue=()=>{}){
      this.cue=cue;
      this.mode='title';
      this.invincible=false;
    }
    start(index=0,team=[0],bank=0){
      this.index=index;
      this.stage=stages[index];
      this.mode='play';
      this.bank=this.score=bank;
      this.wave=this.t=this.cam=this.shake=this.freeze=0;
      this.combo=this.comboTime=this.bestCombo=this.kos=0;
      this.effects=[];
      this.items=[];
      this.revives=2;
      this.players=team.map((cat,id)=>({
        id,cat,x:72+id*36,y:186+id*24,z:0,vz:0,dir:1,hp:health,energy:36,immune:0,
        stun:0,attack:0,delay:0,series:0,chain:0,special:0,tag:0,run:0,
        walking:false,air:false,revive:0,knock:0
      }));
      this.spawn();
      this.cue('start');
    }
    say(text,seconds=1.1){this.notice=text;this.noticeTime=seconds;}
    spawn(){
      this.advance=false;
      this.wave++;
      this.cam=(this.wave-1)*span;
      const code=this.stage.waves[this.wave-1];
      this.boss=null;
      const entries=[...code];
      if(this.players.length===2)entries.push(String((this.index+this.wave)%6));
      this.enemies=entries.map((ch,i)=>{
        const type=parseInt(ch,16),boss=type>=6;
        const spec=boss?{name:this.stage.boss,hp:115+this.index*19,speed:62,style:this.stage.style}:foes[type];
        const max=Math.ceil((spec.hp+(boss?0:this.index))*(this.players.length===2?(boss?1.5:1.15):1));
        const left=i>0 && i%3===2;
        const e={...spec,type,max,hp:max,id:i,boss,x:this.cam+(left?23:W-50-(i%3)*48-(i>2?23:0)),y:162+((i*32+this.wave*17)%68),
          z:0,dir:left?1:-1,stun:0,cold:0,flash:0,knock:0,walk:0,phase:'seek',timer:0,
          cooldown:.58+i*.2,pattern:0,move:'',spawn:.25+i*.11,dead:0};
        if(boss)this.boss=e;
        return e;
      });
      if(this.boss){this.say('頭目登場　'+this.boss.name,1.25);this.cue('alarm');}
      else this.say(this.wave===1?this.stage.name+'　清除街區敵人':'第 '+this.wave+' 波',1.05);
    }
    swap(p,d=1){
      if(this.mode!=='play'||!p.hp||p.tag||p.special||p.stun)return;
      let next=p.cat;
      do{next=(next+d+cats.length)%cats.length;}while(this.players.some(q=>q.cat===next));
      p.cat=next;
      p.attack=p.chain=0;
      p.tag=.42;
      this.burst(p.x,p.y-18-p.z,cats[next].color,12);
      this.say((p.id+1)+'P　'+cats[next].name+' · '+cats[next].skill,.75);
      this.cue('swap');
    }
    burst(x,y,color,n=8){
      for(let i=0;i<n;i++){
        const a=i*6.283/n,s=45+i*33%104;
        this.effects.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-35,life:.21+i%4*.04,color});
      }
    }
    hurt(p,e){
      if(!p.hp || p.immune || this.invincible)return;
      p.hp=Math.max(0,p.hp-(e.boss?5:e.type===1?4:3));
      p.immune=1.12;p.stun=.21;p.knock=115*(p.x>=e.x?1:-1);
      p.attack=p.chain=0;
      p.energy=Math.min(100,p.energy+14);
      this.comboTime=this.combo=0;
      this.shake=.095;
      this.burst(p.x,p.y-20,'#ff6554');
      this.cue('hurt');
      if(!p.hp){
        if(this.revives>0){this.revives--;p.revive=1.35;}
        if(!this.players.some(q=>q.hp||q.revive)){
          this.mode='over';this.cue('over');
        }
      }
    }
    hit(e,p,damage,knock,skill=false){
      if(e.hp<=0 || e.spawn>0)return;
      const armored=e.boss && ['warn','active'].includes(e.phase);
      e.hp=Math.max(0,e.hp-damage);
      e.flash=.085;
      e.knock=(p.x<=e.x?1:-1)*knock*(e.boss ? .18:1);
      if(!armored){
        e.stun=e.boss ? .07:.235;
        e.phase='seek';e.timer=0;
      }
      if(!skill)p.energy=Math.min(100,p.energy+8);
      this.combo++;this.comboTime=1.32;
      this.bestCombo=Math.max(this.combo,this.bestCombo);
      this.score+=10+Math.min(15,this.combo)*2;
      this.burst(e.x,e.y-e.z-23,cats[p.cat].color,knock>130?11:6);
      this.freeze=Math.max(this.freeze,knock>130 ? .046:.024);
      this.cue('hit');
      if(e.hp===0){
        this.kos++;
        this.score+=e.boss?2000:180;
        e.dead=.34;
        e.knock=p.x<=e.x?165:-165;
        this.shake=e.boss ? .22:.07;
        if(!e.boss && (this.kos%4===0 || this.kos===2)){
          this.items.push({x:e.x,y:e.y,kind:this.kos%8===0?'charge':'food'});
        }
        if(e.boss)this.boss=null;
      }
    }
    special(p){
      if(p.energy<100){
        this.say('忍術蓄力　'+p.energy+' / 100',.62);return;
      }
      p.energy=0;p.special=.52;p.immune=1.05;p.attack=0;p.delay=.32;
      this.cue('power');this.shake=.13;
      const cat=cats[p.cat];
      this.say((p.id+1)+'P　'+cat.skill+'！',.7);
      this.burst(p.x,p.y-22,cat.color,21);
      if(p.cat===4){
        for(const q of this.players)if(q.hp)q.hp=Math.min(health,q.hp+12);
      }
      for(const e of this.enemies){
        const dx=e.x-p.x,dist=distance(e,p);
        if((p.cat===0 && (dist>160||dx*p.dir<-30)) ||
           (p.cat===2 && dist>130) || (p.cat===4 && dist>80) ||
           (p.cat===5 && (dx*p.dir<-24||Math.abs(e.y-p.y)>43)))continue;
        if(p.cat===1)e.cold=e.boss?1.25:2.65;
        this.hit(e,p,[32,13,26,20,12,33][p.cat],220,true);
      }
      if(p.cat===5)p.x=clamp(p.x+p.dir*143,this.cam+18,this.cam+W-18);
    }
    strike(p){
      const cat=cats[p.cat];
      p.air=p.z>3;
      p.chain=p.air?3:p.series>0?p.chain%3+1:1;
      p.series=.72;
      const finish=p.chain===3;
      p.delay=cat.delay+(finish ? .155:0);
      p.attack=finish ? .235:.16;
      this.cue(p.air?'wind':finish?'claw':'jab');
      // 在同一走位帶才會命中。背對時可用方向鍵轉身。
      const reach=(finish?56:44)+(p.air?9:0);
      for(const e of this.enemies){
        const dx=(e.x-p.x)*p.dir;
        if(dx>=-11 && dx<=reach+(e.boss?11:0) &&
           Math.abs(e.y-p.y)<(e.boss?25:18) && Math.abs(e.z-p.z)<(p.air?55:32)){
          this.hit(e,p,cat.power+(finish?5:0),finish?220:38);
        }
      }
    }
    updatePlayer(p,dt,key){
      if(!p.hp){
        if(p.revive>0 && (p.revive-=dt)<=0){
          p.revive=0;p.hp=health;p.immune=2;p.z=0;p.vz=0;p.stun=0;p.knock=0;
          this.burst(p.x,p.y-16,'#84ffbb');this.cue('bell');
        }
        return;
      }
      countDown(p,['attack','delay','immune','stun','tag','series','special'],dt);
      if(key.prev||key.next)this.swap(p,key.prev?-1:1);
      const dx=Number(!!key.right)-Number(!!key.left),dy=Number(!!key.down)-Number(!!key.up);
      p.walking=!!(dx||dy)&&!p.stun&&!p.special;
      if(p.walking){
        const speed=(p.attack && !p.air?70:130)/(dx&&dy?Math.SQRT2:1);
        if(dx)p.dir=dx;
        p.x+=dx*dt*speed;
        p.y+=dy*dt*speed*.80;
        p.run+=dt*12;
      }
      p.x+=p.knock*dt;p.knock*=Math.exp(-12*dt);
      p.x=clamp(p.x,this.cam+14,this.cam+W-14);
      p.y=clamp(p.y,top,bottom);
      if(!p.stun && !p.special){
        if(key.jumpPressed && p.z===0){p.vz=274;p.delay=0;this.cue('jump');}
        if(key.runPressed)this.special(p);
        if(key.fire && !p.delay && !p.special)this.strike(p);
      }
      p.vz-=860*dt;p.z+=p.vz*dt;
      if(p.z<=0){p.z=0;p.vz=0;}
      for(const item of this.items){
        if(item.used||p.z>12||distance(item,p)>20)continue;
        item.used=true;
        if(item.kind==='food')p.hp=Math.min(health,p.hp+10);
        else p.energy=100;
        this.score+=75;this.burst(item.x,item.y-8,'#ffdb58');this.cue('fish');
      }
    }
    enemyMove(e,p){
      const patterns={
        dash:['dash','jab','dash'],quake:['quake','dash','quake'],rush:['dash','leap','dash'],
        flare:['flare','leap','flare'],crash:['leap','quake','quake'],king:['dash','leap','flare','quake']
      };
      const cycle=patterns[e.style];
      e.move=e.boss?cycle[e.pattern++%cycle.length]:e.style;
      e.phase='warn';
      e.timer=e.move==='jab' ? .32:e.move==='dash' ? .54:.68;
      e.aimX=p.x;e.aimY=p.y;
      e.fromX=e.x;e.fromY=e.y;
      e.dir=p.x>=e.x?1:-1;
      if(e.move==='dash')e.aimX=clamp(p.x+e.dir*68,this.cam+22,this.cam+W-22);
    }
    danger(e,p){
      if(e.move==='leap'||e.move==='flare')return Math.hypot(e.aimX-p.x,(e.aimY-p.y)*1.45)<(e.boss?62:35);
      if(e.move==='quake')return distance(e,p)<(e.boss?99:55);
      const d=(p.x-e.x)*e.dir;
      return Math.abs(p.y-e.y)<18 && (e.move==='dash'?Math.abs(d)<30:d>=-8&&d<42);
    }
    updateEnemy(e,dt,targets){
      if(!e.hp){
        e.dead-=dt;e.x+=e.knock*dt;e.z=Math.sin(Math.PI*clamp(e.dead/.34,0,1))*22;
        return;
      }
      countDown(e,['spawn','flash','cold','stun','cooldown'],dt);
      e.x=clamp(e.x+e.knock*dt,this.cam+18,this.cam+W-18);
      e.knock*=Math.exp(-9*dt);
      if(e.spawn||e.stun||e.cold||!targets.length)return;
      if(e.phase==='seek'){
        const p=targets.reduce((best,q)=>distance(q,e)<distance(best,e)?q:best);
        const d=distance(e,p),sign=p.x>=e.x?1:-1;
        e.dir=sign;
        const reach=e.boss?155:e.style==='flare'?142:e.style==='dash'?102:36;
        const rate=e.speed*(e.boss && e.hp<e.max/2?1.32:1);
        if(!e.cooldown && d<reach && (Math.abs(p.y-e.y)<14 || e.style==='flare' || e.boss)){
          this.enemyMove(e,p);
        }else{
          const x=p.x-sign*(e.cooldown?43:22);
          const y=p.y+(e.cooldown?(e.id%3-1)*12:0);
          const oldX=e.x,oldY=e.y;
          e.x=approach(e.x,x,rate*dt);e.y=approach(e.y,y,dt*rate*.76);
          e.walk+=Math.hypot(e.x-oldX,e.y-oldY);
        }
      }else{
        e.timer-=dt;
        if(e.phase==='warn' && e.timer<=0){
          e.phase='active';e.timer=e.length=e.move==='dash' ? .4:e.move==='leap' ? .55:.18;
          this.cue(e.move==='jab'?'jab':'wind');
        }
        if(e.phase==='active'){
          const progress=clamp(1-e.timer/e.length,0,1);
          if(e.move==='dash'||e.move==='leap'){
            e.x=e.fromX+(e.aimX-e.fromX)*progress;
            e.y=e.fromY+(e.aimY-e.fromY)*progress;
            if(e.move==='leap')e.z=Math.sin(progress*Math.PI)*65;
          }
          if(e.move!=='leap'||progress>.94){
            for(const q of targets)if(q.z<18 && this.danger(e,q))this.hurt(q,e);
          }
          if(e.timer<=0){
            if(e.move==='quake'||e.move==='leap')this.shake=.16;
            e.phase='seek';e.cooldown=e.boss ? .72:1.02;e.z=0;
          }
        }
      }
    }
    separate(){
      const list=this.enemies;
      for(let i=0;i<list.length;i++){
        const e=list[i];
        if(!e.hp || e.phase!=='seek')continue;
        for(let j=0;j<list.length;j++){
          const f=list[j];
          if(i===j || !f.hp || Math.abs(e.y-f.y)>17 || Math.abs(e.x-f.x)>24)continue;
          e.y+=e.y>f.y ? .24:-.24;
          e.x+=e.x>f.x ? .23:-.23;
        }
        e.y=clamp(e.y,top,bottom);e.x=clamp(e.x,this.cam+18,this.cam+W-18);
      }
    }
    nextArea(dt){
      const lead=Math.max(...this.players.filter(p=>p.hp).map(p=>p.x));
      const stop=this.wave*span;
      this.cam=approach(this.cam,clamp(lead-128,this.cam,stop),dt*180);
      if(this.cam>=stop)this.spawn();
    }
    step(dt,inputs){
      if(this.mode!=='play')return;
      if(this.freeze>0){this.freeze-=dt;return;}
      this.t+=dt;
      countDown(this,['shake','noticeTime','comboTime'],dt);
      if(!this.comboTime)this.combo=0;
      for(const p of this.players)this.updatePlayer(p,dt,inputs[p.id]||{});
      const targets=this.players.filter(p=>p.hp>0);
      for(const e of this.enemies)this.updateEnemy(e,dt,targets);
      this.separate();
      this.enemies=this.enemies.filter(e=>e.hp>0||e.dead>0);
      for(const a of this.effects){
        a.life-=dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=260*dt;
      }
      this.effects=this.effects.filter(a=>a.life>0);
      this.items=this.items.filter(i=>!i.used && i.x>this.cam-22);
      if(this.mode!=='play')return;
      if(this.advance)this.nextArea(dt);
      else if(this.enemies.length===0){
        if(this.wave===this.stage.waves.length){
          this.mode=this.index===stages.length-1?'ending':'clear';
          this.score+=1000;this.cue('clear');
        }else{
          this.advance=true;this.cue('bell');
        }
      }
    }
  }
  return {cats,stages,Game,health,W,H,top,bottom,span,distance,clamp};
})();
