'use strict';
// World coordinates are independent of the pixel density of the canvas.
const ringArt=src=>new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>resolve(img);img.onerror=()=>reject(new Error(src));
  img.dataset.source=src;
  img.src=window.ringBundle?.[src]||src;
});
function ringSprite(ctx,atlas,n,x,y,size){
  const w=atlas.width/3,h=atlas.height/3;
  let sx=w*(n%3),sy=h*Math.floor(n/3),sw=w,sh=h;
  // The original atlas has a slightly wider gutter below its last row.
  if(atlas.dataset.source==='guardians.png'){
    [sx,sy,sw,sh]=[[10,16,400,392],[412,20,414,383],[835,16,410,387],
      [18,421,392,378],[416,421,407,377],[825,418,420,381],
      [8,803,377,423],[401,816,412,418],[825,805,424,434]][n];
  }else{sx+=3;sy+=3;sw-=6;sh-=6;}
  const scale=size/Math.max(sw,sh);
  ctx.drawImage(atlas,sx,sy,sw,sh,x-sw*scale/2,y-sh*scale/2,sw*scale,sh*scale);
}
class RingView{
  constructor(canvas,art){
    this.c=canvas.getContext('2d',{alpha:false});
    this.art=art;
    this.tiled=RingX||RingEpisode.world.startsWith('fc');
  }
  rect(x,y,w,h,color){
    this.c.fillStyle=color;this.c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
  }
  circle(x,y,r,color){
    const c=this.c;
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  poly(points,color){
    const c=this.c;
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  print(text,x,y,size,color='#fff',align='left'){
    const c=this.c;
    c.fillStyle=color;c.font='900 '+size+'px "PingFang TC", system-ui, sans-serif';c.textAlign=align;c.fillText(text,x,y);
  }
  // A row contains the approach and the arena. Pan the distant scenery
  // independently, reflecting at the edges to keep the sky continuous.
  tiledBackdrop(g){
    const c=this.c,atlas=this.art.worlds,sy=(g.zone.index+Number(RingX))*192;
    const scroll=Math.floor(g.cam*.18);
    const split=Math.round(g.map.sceneChange-g.cam);
    c.imageSmoothingEnabled=false;
    for(const side of [0,1]){
      const start=side?Math.max(0,split):0,end=side?640:Math.min(640,split);
      if(start>=end)continue;
      c.save();c.beginPath();c.rect(start,0,end-start,360);c.clip();
      for(let i=Math.floor(scroll/640);i*640-scroll<640;i++){
        c.save();
        c.translate(i*640-scroll+(i%2?640:0),0);
        if(i%2)c.scale(-1,1);
        c.drawImage(atlas,side*256,sy,256,144,0,0,640,360);
        c.restore();
      }
      c.restore();
    }
    const entry=Math.round(g.map.arena-g.cam);
    if(entry<640)c.drawImage(atlas,256,sy,256,144,entry,0,640,360);
    const shade=c.createLinearGradient(0,0,0,360);
    shade.addColorStop(0,'#04081e52');shade.addColorStop(.55,'#050a2145');shade.addColorStop(1,'#030523aa');
    this.rect(0,0,640,360,shade);
  }
  backdrop(g){
    if(this.tiled)return this.tiledBackdrop(g);
    const c=this.c,z=g.zone,n=z.scene,t=g.time;
    const img=this.art.worlds,w=img.width/3,h=img.height/3;
    c.imageSmoothingEnabled=false;
    c.drawImage(img,n%3*w+3,Math.floor(n/3)*h+3,w-6,h-6,-g.cam/g.map.arena*85,-9,730,402);
    const shade=c.createLinearGradient(0,0,0,360);
    shade.addColorStop(0,'#020e3433');shade.addColorStop(.5,'#06153805');shade.addColorStop(1,'#070f324d');
    this.rect(0,0,640,360,shade);
    // Mid-ground towers and suspended guide cables move independently of the horizon.
    const shift=Math.floor(g.cam*.34);
    for(let i=Math.floor(shift/310);i*310-shift<680;i++){
      const x=i*310-shift,y=192+(i*47+n*9)%92;
      c.globalAlpha=.48;
      this.rect(x+13,y-46,3,56,'#24305d');
      this.rect(x+12,y-47,5,5,'#ffedd2');
      this.poly([x-8,y+12,x+4,y,x+29,y,x+44,y+12,x+44,360,x-8,360],'#1a315c');
      this.rect(x,y+19,5,165,'#5683bc');
      for(let v=0;v<5;v++)this.rect(x+12,y+19+v*8,22,3,z.color);
      c.lineWidth=2;c.strokeStyle='#223663';c.beginPath();c.moveTo(x+10,y-14);
      c.quadraticCurveTo(x+155,340,x+320,178+((i+1)*47+n*9)%92);c.stroke();
    }
    c.globalAlpha=1;
    for(let j=0;j<42;j++){
      const x=((j*211-g.cam*.63-t*12)%655+655)%655;
      const y=(j*53+(n===7?t*36:360-(t*14%360)))%360;
      this.rect(x,y,j%3===0?3:1.5,2,n===1?'#ffcc61':'#fffaffad');
    }
  }
  tiledPlatform(g,f,y,floating){
    const c=this.c,atlas=this.art.worlds;
    const sx=f.x>=g.map.sceneChange?256:0,sy=(g.zone.index+Number(RingX))*192+144;
    if(RingId==='2'&&!sx&&g.zone.index<=1)floating=true;
    const depth=floating?24:Math.max(32,370-y);
    c.save();
    c.beginPath();c.rect(f.x,y,f.w,depth);c.clip();
    for(let x=f.x;x<f.x+f.w;x+=512){
      c.drawImage(atlas,sx,sy,256,16,x,y,512,32);
      for(let dy=32;dy<depth;dy+=64)c.drawImage(atlas,sx,sy+16,256,32,x,y+dy,512,64);
    }
    this.rect(f.x,y,f.w,2,'#fffbd4b3');
    this.rect(f.x,y+2,2,depth,'#fffcd953');
    this.rect(f.x+f.w-3,y+2,3,depth,'#05081c88');
    if(floating)this.rect(f.x,y+depth-3,f.w,3,'#060819');
    c.restore();
  }
  platform(f,color,t,g){
    const c=this.c,{x,w}=f,y=Math.round(f.y),floating=f.thin||f.kind==='m'||f.kind==='v';
    const dark='#08152e';
    if(this.tiled){
      this.tiledPlatform(g,f,y,floating);
    }else if(!floating){
      const depth=Math.max(190,360-y);
      this.rect(x+9,y+8,w-18,depth,dark);
      for(let u=x+14;u<x+w-18;u+=46){
        const width=Math.min(42,x+w-u-13);
        this.rect(u,y+18,width,depth-20,'#1d3250');
        this.rect(u+2,y+20,width-4,depth-20,'#10223c');
        if(width>28){
          this.rect(u+6,y+30,5,depth-44,'#30476b');
          for(let v=0;v<4;v++)this.rect(u+17,y+33+v*7,width-22,3,v===1?color:'#203d5f');
          this.rect(u+4,y+77,width-9,4,'#080f2b');
        }
      }
    }else{
      for(const dx of [12,w-28]){
        this.rect(x+dx,y+17,16,5,'#123457');this.rect(x+dx+3,y+22,10,3,color);
        this.poly([x+dx+4,y+25,x+dx+12,y+25,x+dx+8,y+34+Math.sin(t*36)*3],'#80ffffbc');
      }
    }
    if(!this.tiled){
      this.rect(x,y,w,19,dark);this.rect(x+2,y+2,w-4,6,color);
      this.rect(x+2,y+1,w-4,2,'#e2ffff');this.rect(x+3,y+10,w-6,6,'#3a5274');
      for(let u=x+17;u<x+w-13;u+=34){
        this.poly([u,y+2,u+5,y+2,u,y+8,u-5,y+8],'#0b1b3755');
        this.rect(u+4,y+12,9,2,dark);
      }
      for(const u of [x+3,x+w-12]){this.rect(u,y+9,9,9,'#7e9db5');this.rect(u+3,y+12,3,3,dark);}
    }
    if(f.belt){
      const step=Math.sign(f.belt);
      this.rect(x+4,y+2,w-8,14,'#261e35');
      for(let u=x+14+(t*f.belt%24+24)%24;u<x+w-10;u+=24){
        const d=step*6;
        this.poly([u-d,y+3,u,y+3,u+d,y+9,u,y+15,u-d,y+15,u,y+9],'#ffcf4d');
      }
    }
    if(f.ladder){
      const {x:cx,landing}=f.ladder;
      const top=landing.y;
      this.rect(cx-18,top,36,y-top,'#0a193ecc');
      for(let v=y-14;v>top;v-=14){
        this.rect(cx-16,v,32,6,'#b35518');
        this.rect(cx-16,v,32,3,'#ffe184');
      }
      for(const dx of [-19,13]){
        this.rect(cx+dx,top,6,y-top,'#15254b');
        this.rect(cx+dx+1,top,3,y-top,'#f6ab45');
      }
      this.rect(cx-19,y-44,38,32,'#102145');
      this.print('↑',cx,y-19,23,'#fff6b6','center');
    }
    if(f.kind==='v'){
      for(let u=x+4;u<x+w-18;u+=22){
        const drop=8+Math.sin(t*3+u)*3;
        this.poly([u,y+10,u+22,y+10,u+17,y+23+drop,u+5,y+19],'#086758');
        this.poly([u,y+6,u+22,y+6,u+13,y+19+drop,u+6,y+16],'#79dc63');
      }
    }
    if(f.kind==='~'){
      for(let j=0;j<10;j++){
        const a=(t*1.3+j/10)%1;
        c.globalAlpha=1-a;
        this.circle(f.pad+Math.sin(j*37+a*5)*19,y-10-a*92,3+4*a,'#99fbff');
      }
      c.globalAlpha=1;
    }
    if(f.pad){
      this.rect(f.pad-22,y-5,44,9,'#ffba21');
      for(let i=0;i<3;i++){
        const v=y-9-i*9+Math.sin(t*5)*2;
        this.poly([f.pad-12,v,f.pad,v-7,f.pad+12,v,f.pad+12,v+4,f.pad,v-2,f.pad-12,v+4],i?'#ffeb77':'#ffb529');
      }
    }
    c.globalAlpha=1;
  }
  foe(e){
    const c=this.c;
    c.save();c.translate(Math.round(e.x),Math.round(e.y));
    if(e.hit>0)c.filter='brightness(2.6)';
    const dark='#110f2d',metal=e.kind==='f'?'#ff853a':e.kind==='h'?'#e76899':'#ffe03a';
    if(e.kind==='f'){
      for(const s of [-1,1]){
        this.rect(s*17-3,-7,6,13,dark);
        this.rect(s*17-8,-7,16,4,'#dcecff');
        this.rect(s*17-2,6,4,3+Math.sin(e.t*50)*3,'#5af4ff');
      }
    }else if(e.kind==='h'){
      this.rect(-8,-23,5,13,dark);this.rect(4,-25,5,14,dark);
      this.rect(-7,-22,3,7,metal);this.rect(5,-24,3,8,metal);
    }else{
      this.rect(-19,-2,14,8,dark);this.rect(-18,-1,10,4,'#9caccf');
    }
    for(const x of [-15,4]){this.rect(x,7,12,10,dark);this.rect(x+2,10,8,4,'#748bb1');}
    this.poly([-17,-5,-10,-16,9,-16,17,-7,17,10,-17,10],dark);
    this.poly([-15,-4,-9,-14,7,-14,14,-7,14,6,-15,6],metal);
    this.rect(-8,-13,13,3,'#fff2bb');this.rect(-15,-6,24,12,dark);
    this.rect(-10,-4,9,7,'#fa2946');this.rect(-9,-3,6,4,'#fff7c0');
    this.rect(8,1,7,3,'#bd4561');c.restore();
  }
  hero(g){
    const {p,time}=g,c=this.c;
    const frame=p.ladder?1+Math.floor(time*9)%2:!p.floor?3:p.flash>0?4:Math.abs(p.vx)>10?1+Math.floor(time*11)%2:0;
    c.save();c.translate(Math.round(p.x),Math.round(p.y));c.scale(p.face,1);
    if(p.floor){c.fillStyle='#11183070';c.beginPath();c.ellipse(0,0,21,3,0,0,7);c.fill();}
    if(p.iframes>0&&p.hp<g.maxHp&&Math.floor(p.iframes*15)%2)c.globalAlpha=.46;
    c.imageSmoothingEnabled=true;
    if(p.dash>0||p.fuel<1&&p.vy<0){
      for(let i=0;i<3;i++)this.rect(-52-i*8,-15-i*8,39+i*5,3,i===1?'#fff':'#4beaff');
    }
    if(p.charge>.12){
      c.strokeStyle=p.charge>=1?'#ffde53':'#8aefff';c.lineWidth=2;
      c.beginPath();c.arc(0,-25,33,time*7,time*7+6.28*p.charge);c.stroke();
      this.circle(18,-23,3+p.charge*7,'#fff9a0');
    }
    if(g.armour){
      for(let i=0;i<g.armour;i++){
        this.rect(-17-i*3,-22+i*5,13,4,i%2?'#fff':'#65faff');
      }
    }
    const sliding=p.dash>0&&!RingX;
    c.drawImage(this.art.hero,144*frame,0,144,160,-26,sliding?-36:-56,51,sliding?36:56);
    if(RingId==='5'&&g.stars.size){
      c.save();c.translate(-23,-64+4*Math.sin(time*6));
      this.poly([-13,-7,3,0,12,-4,6,7,-8,6],'#ffca3f');
      this.poly([-9,3,-17,-6*Math.sin(time*21),-1,-2],'white');this.rect(3,0,2,2,'#293055');
      c.restore();
    }
    if(g.zero){
      this.poly([-13,-37,-37,-33,-48,-40,-39,-30,-10,-33],'#ff495e');
      if(p.slash>0){
        c.lineWidth=9;c.strokeStyle='#44ffb2';c.beginPath();c.arc(12,-28,56,-1.15,1.22);c.stroke();
        c.lineWidth=4;c.strokeStyle='white';c.stroke();
      }
    }
    if(p.shield>0){c.strokeStyle='#c1ffff';c.lineWidth=2;this.circle(0,-22,36,'#a5ffff4b');c.stroke();}
    c.restore();
  }
  draw(g){
    const c=this.c,t=g.time,z=g.zone,b=g.boss,p=g.p;
    c.setTransform(2,0,0,2,0,0);
    this.backdrop(g);
    c.save();c.translate(-Math.round(g.cam),Math.round(g.shake*12*Math.sin(t*122)));
    for(const f of g.map.platforms){
      if(f.x+f.w<g.cam-20||f.x>g.cam+660)continue;
      this.platform(f,z.color,t,g);
    }
    for(const trap of g.map.traps){
      const {x,y}=trap;
      if(trap.pulse){
        if(x<g.cam-40||x>g.cam+680)continue;
        const lamp=trap.active?'#ff395e':trap.warning?'#ffce45':'#6dfdef';
        this.rect(x-14,y-7,46,13,'#101327');
        this.rect(x-10,y-5,38,5,lamp);
        if(trap.active){
          this.rect(x-4,y-62,26,60,'#fd23585e');
          this.rect(x,y-62,18,60,lamp);
          this.rect(x+6,y-61,6,59,'#fff6c5');
        }else if(trap.warning){
          for(let i=0;i<6;i++)this.rect(x+7,y-12-i*10,4,6,lamp);
          this.print('!',x+9,y-69,19,lamp,'center');
        }
        continue;
      }
      for(let i=x;i<x+68;i+=14){
        this.poly([i-2,y,i+7,y-22,i+15,y],'#4d142e');
        this.poly([i,y,i+7,y-18,i+13,y],'#ff345a');
        this.poly([i+3,y-5,i+7,y-18,i+7,y-5],'#fff1a4');
      }
    }
    const marker=g.map.checkpoint;
    this.rect(marker.x,marker.y-72,4,72,'#13203e');
    this.poly([marker.x+4,marker.y-72,marker.x+39,marker.y-61,marker.x+4,marker.y-48],g.savePoint?'#50ffba':'#ffcc29');
    if(g.cam<300){
      c.save();c.translate(0,g.map.path[0].y-296);
      for(const x of [181,196,211]){
        this.poly([x,239,x+8,239,x+19,250,x+8,261,x,261,x+10,250],'#082546');
        this.poly([x+2,240,x+7,240,x+17,250,x+7,260,x+2,260,x+12,250],'#ffe360');
      }
      c.restore();
    }
    for(const d of g.map.drops){
      if(d.taken||g.stars.has(d.x)||Math.abs(d.x-g.cam-320)>360)continue;
      const y=d.y+Math.sin(t*4+d.x)*4,x=d.x;
      if(d.kind==='star'){
        c.lineWidth=2.8;c.strokeStyle='#99510c';
        const points=[];
        for(let a=0;a<10;a++){const r=a%2?7:14;points.push(x+r*Math.sin(a*Math.PI/5),y-r*Math.cos(a*Math.PI/5));}
        this.poly(points,'#ffe526');c.closePath();c.stroke();this.circle(x-2,y-2,3,'white');
      }else{
        this.rect(x-10,y-11,20,22,'#0d183a');this.rect(x-8,y-9,16,18,d.kind==='cell'?'#178afa':'#eb335f');
        this.rect(x-2,y-6,4,12,'white');if(d.kind==='life')this.rect(x-6,y-2,12,4,'white');
      }
    }
    if(!b)for(const e of g.map.foes)if(e.hp>0&&Math.abs(e.x-g.cam-320)<355)this.foe(e);
    if(b){
      c.save();c.translate(b.x,b.y);c.scale(-b.face,1);
      if(b.hit>0)c.filter='brightness(2.3)';
      c.imageSmoothingEnabled=true;
      if(b.timer<.34){c.strokeStyle='#ffed95';c.lineWidth=2;this.circle(0,0,56,'#ff451933');c.stroke();}
      const classic=RingId==='2'&&z.index<8;
      const sprite=classic?z.index+Number(z.index>=4):z.final||z.intro?8:z.index%8;
      const atlas=classic?this.art.classic:this.art.guardians;
      ringSprite(c,atlas,sprite,0,Math.sin(t*6)*2,z.index>=8?120:106);
      if(z.index>=8){
        for(let i=0;i<3;i++)this.circle(Math.cos(i*2.094+t*3)*58,Math.sin(i*2.094+t*3)*39,4,z.color);
      }
      c.restore();
    }
    this.hero(g);
    for(const s of g.shots){
      if(s.slash)continue;
      const color=s.charged?'#ffdb60':RingColors[s.slot||s.k];
      c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vy,s.vx));
      this.poly([-27,0,0,-s.r,0,s.r],color+'bf');
      this.circle(0,0,s.r+2,'#122144');this.circle(0,0,s.r+1,color);this.circle(1,0,s.r*.65,'#fff');c.restore();
    }
    for(const s of g.bolts){
      const r=s.kind==='wave'?10:7;
      this.circle(s.x,s.y,r+2,'#58122d');this.circle(s.x,s.y,r,'#ff2459');this.circle(s.x,s.y,r-3,'#fff19a');
    }
    for(const f of g.fx)this.rect(f.x,f.y,5-f.age*10,5-f.age*10,f.color);
    c.restore();
    this.hud(g);
  }
  hud(g){
    const c=this.c,p=g.p,b=g.boss;
    c.save();
    c.fillStyle='#06142dea';c.beginPath();c.roundRect(10,10,g.invincible?204:180,40,8);c.fill();
    c.imageSmoothingEnabled=true;
    c.drawImage(this.art.hero,0,0,144,90,11,13,46,31);
    this.print('×'+g.lives,29,46,11,'#fff','center');
    for(let i=0;i<g.maxHp;i++){
      this.rect(55+i*126/g.maxHp,18,126/g.maxHp-1.5,12,i<p.hp?(p.hp<=6?'#ff496d':'#61ffbd'):'#314364');
    }
    this.rect(55,35,125,6,'#263b62');this.rect(55,35,p.energy*1.25,6,RingColors[g.power]);
    if(b){
      this.rect(300,14,328,28,'#0f122eed');
      this.print(g.zone.boss,310,33,g.zone.boss.length>5?10:13);
      this.rect(382,23,234,10,'#57173a');
      this.rect(382,23,234*Math.max(0,b.hp/b.max),10,'#ff536e');
    }else{
      this.rect(450,14,178,28,'#061637da');
      this.print('★ '+g.stars.size+' / 3',462,33,14,'#ffe15c');
      this.rect(524,25,94,6,'#395079');this.rect(524,25,94*Math.min(1,p.x/g.map.arena),6,'#4fd8ff');
    }
    if(g.bannerTime>0){
      c.globalAlpha=Math.min(1,g.bannerTime*3);
      const width=Math.max(126,g.banner.length*17+28);
      this.poly([320-width/2,57,328+width/2,57,320+width/2,87,312-width/2,87],'#061635e6');
      this.print(g.banner,320,78,15,g.zone.color,'center');
    }
    if(RingX)this.print('◆ '+(g.zero?'ZERO':'X')+'  ARM '+g.armour,18,65,12,'#fff');
    if(RingId==='6'&&p.fuel<1)this.rect(55,45,p.fuel*125,3,'#ffe074');
    if(g.invincible)this.print('∞',197,35,18,'#ffda65','center');
    c.restore();
  }
}
