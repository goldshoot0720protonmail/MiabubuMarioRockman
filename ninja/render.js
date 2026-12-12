'use strict';

class NinjaView {
  constructor(canvas,art){
    this.c=canvas.getContext('2d',{alpha:false});
    this.art=art;
    this.street=new NinjaStreet(art.backgrounds);
    this.playerColors=['#2473f9','#ea3244'];
  }
  rect(x,y,w,h,col){
    this.c.fillStyle=col;this.c.fillRect(x,y,w,h);
  }
  label(text,x,y,size=9,col='#fff',align='center',outline=0){
    const c=this.c;
    c.font='900 '+size+'px Menlo, "PingFang TC", monospace';
    c.textBaseline='middle';c.textAlign=align;
    if(outline){c.strokeStyle='#12081a';c.lineWidth=outline;c.strokeText(text,x,y);}
    c.fillStyle=col;c.fillText(text,x,y);
  }
  oval(x,y,w,h,fill,line,width=1){
    const c=this.c;
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
  }
  panel(g,p,x){
    const c=this.c,blue=this.playerColors[p.id];
    c.save();c.translate(x,0);
    this.rect(3,7,144,1,'white');this.rect(3,43,144,1,'white');
    for(const i of [0,149]){
      this.rect(i,10,1,31,'white');
      for(let j=1;j<=2;j++){
        this.rect(i+(i?-j:j),10-j,1,1,'white');this.rect(i+(i?-j:j),40+j,1,1,'white');
      }
    }
    this.rect(8,2,18,11,blue);
    this.label(p.id+1+'P',17,8,9);
    this.rect(26,2,52,11,'#000');
    this.label(Ninja.cats[p.cat].name,52,8,10);
    const pts=String(g.score).padStart(6,'0');
    this.label(pts+' PTS',143,15,9,'white','right');
    this.label('LIFE',8,23,10,'#b3ff53','left');
    for(let i=0;i<12;i++){
      const x=38+i*8.9,on=p.hp>i*3;
      this.rect(x,20,7.4,7,on?'#fa6632':'#423a46');
      if(on){
        this.rect(x,21,7.4,2,'#fffeeb');
        this.rect(x,23,7.4,2,'#ffc742');
      }
    }
    this.label('REST '+g.revives,8,35,9,'#ffda61','left');
    this.label(p.energy===100?'MAX':'NIN',66,35,8,p.energy===100?'#ffda61':'#6cf5ff');
    this.rect(79,32,64,5,'#14255b');
    this.rect(79,32,p.energy*.64,5,p.energy<100?'#28abfe':g.t%0.3<.15?'#ffe466':'#ff7d39');
    this.rect(79,32,p.energy*.64,1,'#fff');
    c.restore();
  }
  hud(g){
    const c=this.c;
    this.rect(0,0,Ninja.W,50,'#000');
    this.panel(g,g.players[0],8);
    if(g.players.length===2)this.panel(g,g.players[1],162);
    else{
      c.save();c.translate(236,21);c.transform(1,0,-.14,1,0,0);
      this.rect(-47,9,98,12,'#db4214');
      this.label('忍者喵',-8,1,23,'#ef5b11','center',3);
      this.label('忍者喵',-8,-1,23,'#70e947','center',1);
      this.label('2',43,-1,30,'#ffcd37','center',2);
      this.label('NINJA CAT II',2,15,10);
      c.restore();
    }
    const info=g.boss?g.stage.boss:'STAGE '+(g.index+1)+'  •  '+g.wave+'/4';
    this.rect(0,50,g.boss?89:94,14,'#100d24e6');
    this.label(info,5,57.5,9,g.boss?'#ffd454':'#fff','left');
    if(g.boss){
      this.rect(89,50,231,14,'#130e20e6');
      this.rect(90,54,225,6,'#602344');
      this.rect(90,54,225*g.boss.hp/g.boss.max,6,'#ff4e58');
      this.rect(90,54,225*g.boss.hp/g.boss.max,2,'#ffc03b');
    }
    if(g.noticeTime){
      const w=Math.max(c.measureText(g.notice).width,g.notice.length*10)+24;
      this.rect(160-w/2,71,w,18,'#0c091de6');
      this.label(g.notice,160,80,10,'#ffefb1');
    }
    if(g.advance){
      const x=Math.sin(g.t*11)*4;
      this.label('GO ➜',282+x,112,18,'#ffe633','center',3);
    }
    if(g.combo>=3){
      this.label(g.combo+' HIT',311,78,13,'#ffeb63','right',2.4);
    }
  }
  telegraph(e,t){
    if(e.phase==='seek'||!e.hp)return;
    const c=this.c,flash=e.phase==='active';
    const alpha=(.4+.18*Math.cos(t*23));
    c.save();
    c.globalAlpha=flash?.93:alpha;
    c.strokeStyle='#ffec67';c.lineWidth=1.3;
    if(!flash)c.setLineDash([4,2]);
    if(e.move==='jab'){
      this.oval(e.x+e.dir*17,e.y,24,13,'#fa2337','#fff');
    }else if(e.move==='dash'){
      c.beginPath();c.moveTo(e.fromX,e.fromY);c.lineTo(e.aimX,e.aimY);
      c.lineWidth=17;c.strokeStyle='#ff413c';c.stroke();
      c.setLineDash([]);c.lineWidth=1.6;c.strokeStyle='#ffeb58';c.stroke();
    }else{
      const quake=e.move==='quake',x=quake?e.x:e.aimX,y=quake?e.y:e.aimY;
      const r=quake?(e.boss?99:55):(e.boss?62:35);
      this.oval(x,y,r,r/(quake?1.6:1.45),'#fa2337','#fff592',2);
      if(flash && (e.move!=='leap'||e.timer<.1)){
        for(let k=1;k<=4;k++)this.oval(x,y-k*4,r*k/4,r*.15*k,null,'#ffe665',2);
      }
    }
    c.restore();
  }
  enemy(e,g){
    const c=this.c;
    const h=e.boss?74:[47,50,48,48,45,44][e.type],img=this.art.foes[e.type];
    const w=h*img.width/img.height;
    const sway=!e.cold&&!e.stun&&e.phase==='seek'?Math.sin(e.walk*.24):0;
    const y=e.y-e.z-Math.abs(sway)*2;
    c.save();c.translate(Math.round(e.x),Math.round(y));
    c.scale(-e.dir,1);
    if(!e.hp){c.globalAlpha=e.dead/.34;c.rotate((e.dead-.34)*3);}
    if(e.spawn){c.globalAlpha=Math.max(.06,1-e.spawn*1.6);c.translate(0,-e.spawn*33);}
    if(e.phase==='warn')c.rotate(.13);
    else if(e.phase==='active')c.rotate(-.19);
    else if(e.stun)c.rotate(.18);
    else c.rotate(sway*.052);
    c.drawImage(img,-w/2,-h,w,h);
    if(e.flash){
      c.globalCompositeOperation='lighter';
      c.globalAlpha=.85;c.drawImage(img,-w/2,-h,w,h);
    }
    c.restore();
    if(!e.hp)return;
    if(e.cold)this.oval(e.x,y-h/2,w*.52,h*.53,'#40eeffa1','#aafcff',2);
    if(e.phase==='warn')this.label('!',e.x,y-h-9,16,'#ffe858','center',3);
    if(e.phase==='active' && e.move==='jab')this.arc(e.x,y-h*.5,e.dir,32,'#ff5d46',.55);
    if(!e.boss && e.hp<e.max){
      this.rect(e.x-12,y-h-3,24,3,'#110d1c');this.rect(e.x-11,y-h-2,22*e.hp/e.max,1,'#ff9355');
    }
  }
  arc(x,y,dir,r,color,k){
    const c=this.c;
    c.save();c.translate(x,y);c.scale(dir,1);c.rotate((k-.5)*1.3);
    for(let j=0;j<3;j++){
      c.beginPath();c.arc(-j*5,0,r,-.93,.73);
      c.strokeStyle=j===0?'#fffec9':color;c.lineWidth=3-j*.6;c.stroke();
    }
    c.restore();
  }
  fighter(p,g){
    const c=this.c,col=Ninja.cats[p.cat].color,x=Math.round(p.x),y=Math.round(p.y-p.z);
    if(!p.hp){
      if(p.revive)this.label((p.id+1)+'P  +1',x,p.y-20,11,'#9affa8','center',2);
      return;
    }
    const frame=p.attack||p.special?4:p.z>0?3:p.walking?1+Math.floor(p.run)%2:0;
    const bob=frame===0?Math.round(Math.sin(g.t*6)):0;
    c.save();c.translate(x,y+bob);c.scale(p.dir,1);
    if(p.immune && !p.special && Math.floor(g.t*16)%2)c.globalAlpha=.52;
    if(p.stun)c.rotate(-.22);
    if(p.air && p.attack)c.rotate(.19);
    c.drawImage(this.art.heroes[p.cat][frame],-29,-58,58,58);
    c.restore();
    if(p.attack){
      const fin=p.chain===3;
      this.arc(x,y-22,p.dir,fin?46:34,col,1-p.attack/(fin?.235:.16));
    }
    if(p.special){
      const k=1-p.special/.52;
      c.save();c.globalAlpha=1-k*.8;
      if(p.cat===0)this.arc(x,y-30,p.dir,50+100*k,col,k);
      if(p.cat===1||p.cat===4){
        for(const q of p.cat===4?g.players:g.enemies){
          this.oval(q.x,q.y-q.z-24,25+k*9,32+k*10,col+'44',col,2);
          if(p.cat===4)this.label('+',q.x,q.y-55-k*25,21,col,'center',2);
        }
      }
      if(p.cat===2)for(let i=0;i<6;i++)this.oval(x,y-12*i,14+40*k+i*10,11,null,col,3);
      if(p.cat===3)for(let j=-1;j<=1;j+=2){
        for(let i=0;i<7;i++)this.oval(x+j*(k*285-i*6),y-18-i*3,14,26,col+'44','#88f7ff',2);
      }
      if(p.cat===5)for(let i=0;i<7;i++)this.rect(x-(p.dir>0?140:0),y-6-i*6,140,2,col);
      c.restore();
    }
  }
  markers(g){
    // 最後繪製標記，隊員貼近同一隻頭目時仍可追蹤兩人的位置。
    const live=g.players.filter(p=>p.hp);
    const close=live.length===2&&Math.abs(live[0].x-live[1].x)<22&&
      Math.abs((live[0].y-live[0].z)-(live[1].y-live[1].z))<14;
    for(const p of live){
      const sign=close?(p.x<live[1-p.id].x?-1:p.x>live[1-p.id].x?1:p.id?1:-1):0;
      const x=Math.round(Ninja.clamp(p.x+sign*11,g.cam+10,g.cam+Ninja.W-10));
      let pos=Math.max(72,Math.round(p.y-p.z)-61);
      if(close&&p.id===1&&(p.x-g.cam<23||g.cam+Ninja.W-p.x<23))pos-=14;
      this.rect(x-9,pos-5,18,10,this.playerColors[p.id]);
      this.label(p.id+1+'P',x,pos+.6,8,'#fff');
      this.rect(x-2,pos+5,4,2,'#fff');
    }
  }
  draw(g){
    const c=this.c,t=g.t;
    c.setTransform(3,0,0,3,0,0);
    c.save();
    this.street.draw(c,g);
    const dx=g.shake?Math.round(Math.sin(181*t)*2):0;
    c.translate(-Math.round(g.cam)+dx,g.shake?Math.round(Math.cos(103*t)*2):0);
    for(const e of g.enemies)this.telegraph(e,t);
    for(const item of g.items){
      const x=item.x,y=item.y-7+Math.sin(t*7)*2;
      this.oval(x,item.y,9,3,'#10173088');
      this.rect(x-8,y-7,16,12,'#170e22');
      this.rect(x-7,y-6,14,9,'#fff6de');
      this.rect(x-7,y-6,14,5,item.kind==='food'?'#ff5739':'#22d2ff');
      this.rect(x-2,y-6,4,10,'#101e2c');
    }
    const actors=[...g.enemies,...g.players].sort((a,b)=>a.y-b.y);
    for(const q of actors)if(q.hp)this.oval(q.x,q.y,q.boss?27:17,4.5,'#0a122599');
    c.imageSmoothingEnabled=true;
    for(const q of actors){
      if(q.cat===undefined)this.enemy(q,g);
      else this.fighter(q,g);
    }
    this.markers(g);
    for(const a of g.effects){
      this.rect(a.x,a.y,2,2,a.color);
      if(a.life>.15)this.rect(a.x-1,a.y+1,4,1,'#fff');
    }
    c.restore();
    c.imageSmoothingEnabled=false;
    this.street.foreground(c,g);
    this.hud(g);
  }
}
