'use strict';
class RockView {
  constructor(canvas,robots,hero,art){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.robots=robots;this.hero=hero;
    this.art=art;
  }
  robot(name,x,y,w,h,flip=false,hurt=false){
    const frame=ROBOT_ART[name]||ROBOT_ART.gunner0,c=this.ctx;
    c.save();c.translate(Math.round(x)+(flip?w:0),Math.round(y));if(flip)c.scale(-1,1);
    if(hurt)c.filter='brightness(1.7)';
    c.drawImage(this.robots,...frame,0,0,w,h);c.restore();
  }
  character(p,frame,weapon,ghost=false,levelId='cut'){
    if(!this.hero)return;
    const c=this.ctx,h=31,w=28,scale=p.face||1;
    c.save();c.translate(Math.round(p.x+p.w/2),Math.round(p.y+p.h));c.scale(scale,1);
    if(ghost)c.filter='contrast(1.2) saturate(.7) hue-rotate(140deg)';
    if(!ghost&&p.invul>0&&Math.floor(p.invul*12)%2)c.globalAlpha=.55;
    c.drawImage(this.hero,frame*144,0,144,160,-w/2,-h,w,h);c.restore();
    if(p.rock){this.bigBlock(p.x+p.w/2-16,p.y-39,32,32,levelId);}
    if(p.shield>0){for(let i=0;i<3;i++){const a=p.shield*15+i*2.09;this.ball(p.x+6+Math.cos(a)*14,p.y+11+Math.sin(a)*14,3,'#ff9b44');}}
    if(weapon!=='buster'&&p.flash){this.ball(p.x+(scale>0?p.w:0),p.y+9,2,ROCK_WEAPONS[weapon][2]);}
  }
  rect(x,y,w,h,color){this.ctx.fillStyle=color;this.ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
  ball(x,y,r,color){const c=this.ctx;c.fillStyle=color;c.beginPath();c.arc(Math.round(x),Math.round(y),r,0,Math.PI*2);c.fill();}
  backdrop(g){
    const c=this.ctx,meta=ROCK_META[g.level.id],accent=meta[2],base=meta[3];
    c.fillStyle='#111b29';c.fillRect(0,0,256,240);
    const grd=c.createLinearGradient(0,0,0,240);grd.addColorStop(0,base);grd.addColorStop(1,'#15232c');
    c.fillStyle=grd;c.fillRect(0,0,256,240);
    // Distant machinery is deliberately darker than interactive foreground geometry.
    c.save();c.globalAlpha=.25;
    for(let j=0;j<4;j++){const xx=(g.roomIndex*47+j*83)%270-10;
      this.rect(xx,0,9,240,'#152a36');this.rect(xx+9,0,2,240,accent);
      for(let yy=8;yy<240;yy+=34)this.rect(xx-3,yy,17,3,'#132131');
    }
    for(let k=0;k<6;k++){
      const x=(g.roomIndex*17+k*51)%260-8,y=48+((k*41+g.roomIndex*11)%135);
      this.rect(x,y,26,25,'#142131');for(let i=0;i<4;i++)this.rect(x+3,y+4+5*i,20,2,accent);
    }
    c.restore();
  }
  bigBlock(x,y,w,h,id){
    const bx=Math.round(x),by=Math.round(y),bw=Math.ceil(w),bh=Math.ceil(h);
    const art=this.art.get('level-data/'+id+'-block.png');
    if(art?.complete&&art.naturalWidth>0){
      this.ctx.drawImage(art,0,0,art.naturalWidth,art.naturalHeight,bx,by,bw,bh);
      return;
    }
    const r=(a,b,ww,hh,col)=>this.rect(bx+a,by+b,ww,hh,col);
    r(0,0,bw,bh,'#0a1725');
    r(1,1,bw-2,bh-2,'#916b4e');
    r(1,1,bw-2,2,'#ffd49a');
    r(1,3,2,bh-4,'#ffd49a');
    r(3,bh-3,bw-4,2,'#20313f');
    r(bw-3,3,2,bh-6,'#20313f');
    const pad=Math.max(4,Math.round(bw*.22));
    if(bw-pad*2>=6 && bh-pad*2>=6){
      r(pad,pad,bw-pad*2,bh-pad*2,'#5a3f34');
      r(pad+1,pad+1,bw-pad*2-2,bh-pad*2-2,'#a97f5c');
      r(pad+1,pad+1,bw-pad*2-2,2,'#e6b888');
      r(pad+1,pad+3,2,bh-pad*2-4,'#e6b888');
      r(pad+3,bh-pad-3,bw-pad*2-4,2,'#6c4d40');
      r(bw-pad-3,pad+3,2,bh-pad*2-6,'#6c4d40');
    }
    if(bw>=24 && bh>=24){
      for(const [rx,ry] of [[4,4],[bw-6,4],[4,bh-6],[bw-6,bh-6]]){
        r(rx,ry,2,2,'#ffd49a');r(rx+1,ry+1,1,1,'#5a3f34');
      }
    }
  }
  tile(ch,x,y,frame,id,tx){
    const accent=ROCK_META[id][2],base=ROCK_META[id][3],r=(a,b,w,h,col)=>this.rect(x+a,y+b,w,h,col);
    if(ch==='#'||ch==='I'||ch==='B'){
      const edge=ch==='I'?'#bcf6ff':ch==='B'?'#ffd49a':accent;
      r(0,0,16,16,'#0a1725');r(1,1,14,14,ch==='B'?'#916b4e':ch==='I'?'#408fb5':base);
      r(1,1,14,2,edge);r(1,3,2,11,edge);r(3,13,11,2,'#20313f');
      if(ch==='B'){r(5,5,7,2,'#6c4d40');r(8,7,2,5,'#614838');}
      else if(ch==='I'){r(9,5,3,1,'#d8f9fc');r(7,6,2,1,'#d8f9fc');}
      else if(id==='cut'){r(5,5,6,6,'#23384b');r(6,6,4,4,'#77909a');r(7,6,2,2,'#a7b9ba');}
      else {r(3,3,2,2,'#e6ddcb');r(11,10,2,2,'#20313f');}
    }else if(ch==='H'){r(1,0,3,16,'#684c38');r(12,0,3,16,'#684c38');r(2,0,1,16,'#ffd584');r(12,0,1,16,'#ffd584');for(const yy of [3,11]){r(3,yy,10,3,'#946d4d');r(3,yy,10,1,'#fad397');}}
    else if(ch==='^'){for(let i=0;i<4;i++){const c=this.ctx;c.fillStyle='#ebded0';c.beginPath();c.moveTo(x+i*4,y+16);c.lineTo(x+i*4+2,y+3);c.lineTo(x+i*4+4,y+16);c.fill();}}
    else if(ch==='='||ch==='V'){r(0,0,16,4,ch==='V'?'#ffc4fe':'#e5cf95');r(1,4,14,3,'#4f6673');r(3,7,9,1,'#85949d');}
    else if(ch==='~'){const c=this.ctx;c.fillStyle='#489cc85e';c.fillRect(x,y,16,16);if((tx+frame)%7===0)r(7,8,2,2,'#68b8d8');}
    else if(ch==='!'){r(3,10,10,6,'#ea573d');r(5,4+frame%3,6,10,'#ffb44c');r(7,1,2,12,'#ffe889');}
  }
  ballistics(s,foe){
    const c=this.ctx,x=Math.round(s.x),y=Math.round(s.y),w=s.w,h=s.h;
    const color=ROCK_WEAPONS[s.type]?.[2]||({rock:'#c9ad89',pick:'#d6e6e5',piece:'#f5b731',plasma:'#de85c5',pellet:'#ffe3a0',bubble:'#8ee9eb',ember:'#ffb267'}[s.type])||'#ff9780';
    if(s.type==='guts'&&w>=12){this.bigBlock(x,y,w,h,s.levelId||'guts');return;}
    if(s.type==='blast'){c.save();c.globalAlpha=.48;this.ball(x+w/2,y+h/2,w*.5,color);c.restore();return;}
    if(s.type==='ice'){
      const tip=s.vx<0?x:x+w-2,body=s.vx<0?x+2:x;
      this.rect(body,y,w-2,h,'#3e95bf');this.rect(body,y+1,w-2,h-2,'#d3faff');
      this.rect(tip,y+Math.floor(h/2),2,1,'#fff');return;
    }
    if(s.type==='cut'||s.type==='pick'){c.save();c.translate(x+w/2,y+h/2);c.rotate(s.time*13);c.fillStyle=color;c.fillRect(-6,-1,11,3);c.fillRect(-1,-6,3,11);c.restore();return;}
    if(s.type==='elec'){c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(x,y+h*.6);c.lineTo(x+w*.4,y+h*.2);c.lineTo(x+w*.6,y+h*.9);c.lineTo(x+w,y+h*.4);c.stroke();return;}
    this.rect(x,y,w,h,'#283246');this.rect(x+1,y+1,Math.max(2,w-2),Math.max(2,h-2),color);
    if(!foe||s.type==='plasma')this.rect(x+1,y+1,Math.max(1,w/3),1,'#fff5d5');
  }
  item(it,t){
    const colors=it.type==='magnet'?['#e590f6','#fff6f9']:it.type.toLowerCase().includes('energy')?['#58c7ed','#c1fbff']:['#ffc47b','#fff5d7'];
    const x=it.x-5,y=it.y-5+Math.sin(t*4)*1.1;
    this.rect(x,y+1,10,8,'#122131');this.rect(x+1,y,8,10,'#122131');this.rect(x+2,y+2,6,6,colors[0]);
    if(it.type==='magnet'){this.rect(x+3,y+3,4,2,'#432e52');this.rect(x+4,y+3,2,4,'#432e52');}
    else{this.rect(x+3,y+4,4,2,colors[1]);if(it.type.toLowerCase().includes('life'))this.rect(x+4,y+3,2,4,colors[1]);}
  }
  cameraX(game,state){
    const center=this.heroX(state)+state.player.w/2;
    const left=game.hallNeighbor(state.roomIndex,'left')===null?0:-128;
    const right=game.hallNeighbor(state.roomIndex,'right')===null?0:128;
    return Math.round(rockClamp(center-128,left,right));
  }
  heroX(state){
    return state.player.x+state.entryShift*Math.max(0,1-state.roomTime/.1);
  }
  preview(game,index){
    if(game.previousRoom?.roomIndex===index)return game.previousRoom;
    if(!this.previews.has(index))this.previews.set(index,game.makeRoomState(index));
    return this.previews.get(index);
  }
  strip(game,state,camera){
    const c=this.ctx;
    const paint=(room,x)=>{
      c.save();c.translate(x,0);c.beginPath();c.rect(0,0,256,240);c.clip();
      this.roomArt(game,room);c.restore();
    };
    paint(state,-camera);
    if(camera===0)return;
    const dir=camera>0?'right':'left',index=game.hallNeighbor(state.roomIndex,dir);
    if(index!==null)paint(this.preview(game,index),(camera>0?256:-256)-camera);
  }
  roomArt(game,g){
    const c=this.ctx;
    const sheet=this.art.get(g.level.background), painted=sheet?.complete && sheet.naturalWidth>0;
    if(g.room.boss==='machine'){
      this.rect(0,0,256,240,'#000');
      for(let x=0;x<256;x+=64)c.drawImage(this.art.get('assets/new/fc1.png'),96,624,64,40,x,192,64,48);
    }else if(painted){
      const cols=Math.floor(sheet.naturalWidth/256);
      c.drawImage(sheet,(g.roomIndex%cols)*256,Math.floor(g.roomIndex/cols)*240,256,240,0,0,256,240);
    }else this.backdrop(g);
    if(g.current){
      const left=g.room.flood?Math.max(0,256-g.roomTime*256):0;
      const right=g.room.flood?256-left:256;
      this.rect(0,96,right,64,'#326bc16b');
      for(let line=0;line<4;line++){
        const x=Math.floor((g.roomTime*g.current*1.7+line*73)%256);
        if(x<right)this.rect(x,105+line*14,Math.min(12,right-x),1,'#9de9f0');
      }
    }
    const f=Math.floor(g.roomTime*7);
    const covered=new Set();
    for(const b of (g.room.blocks||[])){
      const x0=Math.floor(b.x/16),y0=Math.floor(b.y/16),x1=Math.ceil((b.x+b.w)/16),y1=Math.ceil((b.y+b.h)/16);
      let intact=false;
      for(let ty=y0;ty<y1;ty++)for(let tx=x0;tx<x1;tx++){
        covered.add(tx+','+ty);
        if(g.tiles[ty]?.[tx]==='B')intact=true;
      }
      if(intact)this.bigBlock(b.x,b.y,b.w,b.h,g.level.id);
    }
    for(let y=0;y<15;y++)for(let x=0;x<16;x++){
      const ch=g.tiles[y][x];if(ch==='.'||ch===' '||(ch==='V'&&!game.activeTile(ch,x,y,g))||(ch==='!'&&!game.tileHazard(x*16,y*16,g)))continue;
      if(ch==='B'&&covered.has(x+','+y))continue;
      if(painted && !['B','V','!','='].includes(ch))continue;
      this.tile(ch,x*16,y*16,f,g.level.id,x);
    }
    const shutter=this.art.get('level-data/cut-gate.png');
    for(const gate of g.gates){
      if(g.room.boss==='machine')continue;
      const raised=Math.min(gate.h,Math.round(gate.opening/4)*4),height=gate.h-raised;
      if(!height)continue;
      if(g.level.id==='cut' && shutter?.naturalWidth){
        c.drawImage(shutter,0,raised,gate.w,height,gate.x,gate.y,gate.w,height);
      }else{
        this.rect(gate.x,gate.y,gate.w,height,'#25364b');
        for(let y=0;y<height;y+=4)this.rect(gate.x+1,gate.y+y,gate.w-2,2,ROCK_META[g.level.id][2]);
      }
    }
    for(const pad of [...g.platforms,...g.beams]){
      if(g!==game && pad.kind==='rail')game.positionRail(pad);
      if(g!==game && pad.kind==='foot')game.positionIcePlatform(pad,g.roomTime);
      if(pad.off){
        if(pad.kind==='rail'){this.rect(pad.x+13,pad.y,6,16,'#895f51');this.rect(pad.x+14,pad.y,3,14,'#f0bb78');}
        continue;
      }
      if(pad.kind==='foot'){
        const {x,y}=pad;
        this.rect(x,y,32,4,'#213b54');this.rect(x+1,y,30,2,'#e4f5e8');
        this.rect(x+3,y+3,26,5,'#a2b4bf');this.rect(x,y+5,5,3,'#253346');this.rect(x+27,y+5,5,3,'#253346');
        this.rect(x+8,y+8,16,5,'#283950');this.rect(x+10,y+8,12,3,'#f5ae63');
        this.rect(x+12,y+13,8,2+f%2,'#69cfe0');continue;
      }
      if(pad.kind==='vanish' && g.level.id==='ice'){
        const block=this.art.get('level-data/ice-platform.png');
        if(block?.naturalWidth){c.drawImage(block,pad.frame*16,0,16,16,pad.x,pad.y,16,16);continue;}
      }
      const col=pad.magnet?'#ee95fc':pad.kind==='vanish'?'#d68edb':'#e5af67';
      this.rect(pad.x,pad.y,pad.w,pad.h,'#1d2636');this.rect(pad.x+1,pad.y,pad.w-2,2,col);
      this.rect(pad.x+3,pad.y+3,pad.w-6,2,col);
    }
    if(g.boss && g.room.seal){
      const s=g.room.seal;
      for(let sx=s.x;sx<s.x+s.w;sx+=16)for(let sy=s.y;sy<s.y+s.h;sy+=16)this.tile('#',sx,sy,f,g.level.id,sx/16);
    }
    if(g.room.teleporter){
      const t=g.room.teleporter,f=Math.floor(g.roomTime*7),pulse=.5+.5*Math.sin(g.roomTime*5);
      c.save();
      this.rect(t.x-18,t.y-20,36,36,'#241735');
      c.globalAlpha=.35+.35*pulse;
      this.rect(t.x-16,t.y-18,32,32,'#9a55d8');
      c.globalAlpha=1;
      this.rect(t.x-15,t.y-17,30,30,'#3a2159');
      this.rect(t.x-13,t.y-15,26,26,'#7a3fb0');
      this.rect(t.x-10,t.y-12,20,20,f%2?'#c98af2':'#a763dd');
      this.rect(t.x-6,t.y-10,12,16,f%2?'#ffe2ff':'#e4b6ff');
      for(let i=0;i<3;i++){
        const yy=Math.round(t.y+8-((g.roomTime*16+i*7)%22));
        this.rect(t.x-5,yy,10,2,'#fff0ff');
        this.rect(t.x-3,yy-2,6,2,'#fff0ff');
      }
      this.rect(t.x-18,t.y+14,36,3,'#ef9eed');
      this.rect(t.x-12,t.y+13,24,2,'#ffd9ff');
      c.restore();
    }
    for(const h of g.hazards){if(!h.on)continue;this.rect(h.x,h.y,h.w,h.h,h.type==='electric'?'#f6dd8066':'#fd773e88');for(let k=1;k<h.h;k+=5)this.rect(h.x+2+(Math.floor(k/5)%2)*2,h.y+k,Math.max(2,h.w-6),2,h.type==='electric'?'#fff38d':'#ffd173');}
    for(const it of g.items)this.item(it,g.roomTime);
    for(const e of g.enemies){this.robot(e.type+(f%2),e.x,e.y,e.w,e.h,e.face<0,e.hurt>0||e.frozen>0);}
    const b=g.boss;
    if(b){
      if(b.type==='machine'){
        // Both forms share the same cockpit anchor and the existing combat hitboxes.
        c.save();
        if(b.hurt>0&&f%2)c.filter='brightness(1.6)';
        c.drawImage(this.art.get('assets/new/fc1.png'),104*b.phase,448,104,112,
          Math.min(174,Math.round(b.x)-12),Math.min(104,Math.round(b.y)-32),82,88);
        c.restore();
      }else if(b.type==='copy')this.character({...b,invul:b.hurt},b.ground?1+(f%2):3,game.weapon,true,g.level.id);
      else{
        c.save();if(b.type==='devil'&&b.build!==undefined){c.beginPath();c.rect(b.x,b.y+b.h*(1-b.build),b.w,b.h*b.build);c.clip();}
        const sprite=rockBossForm(b);
        this.robot(sprite+(f%2),b.x,b.y,b.w,b.h,b.face<0,b.hurt>0);c.restore();
      }
    }
    for(const s of g.heroShots)this.ballistics(s,false);for(const s of g.foeShots)this.ballistics(s,true);
    for(const e of g.particles){c.globalAlpha=Math.min(1,e.life*5);this.rect(e.x,e.y,3,3,e.col);}
    c.globalAlpha=1;
  }
  draw(g){
    if(!g?.room)return;
    const c=this.ctx,p=g.player;c.setTransform(3,0,0,3,0,0);c.imageSmoothingEnabled=false;
    if(this.visibleTiles!==g.tiles){this.visibleTiles=g.tiles;this.previews=new Map();}
    const camera=this.cameraX(g,g);
    let heroX=this.heroX(g)-camera,heroY=p.y;
    if(g.scroll){
      const before=g.previousRoom,{dir,elapsed,duration}=g.scroll,t=rockClamp(elapsed/duration,0,1);
      const dx=dir==='right'?256:dir==='left'?-256:0,dy=dir==='up'?-240:dir==='down'?240:0;
      const x=-Math.round(t*dx),y=-Math.round(t*dy),oldCamera=this.cameraX(g,before);
      const scene=(state,cam,ox,oy)=>{
        c.save();c.translate(ox,oy);c.beginPath();c.rect(0,0,256,240);c.clip();
        this.strip(g,state,cam);c.restore();
      };
      scene(before,oldCamera,x,y);scene(g,camera,x+dx,y+dy);
      heroX=heroX*t+(this.heroX(before)-oldCamera)*(1-t);heroY=p.y*t+before.player.y*(1-t);
    }else this.strip(g,g,camera);
    if(g.mode!=='death'&&g.mode!=='over'){
      const frame=p.climb?5:p.flash?4:!p.ground?3:Math.abs(p.vx)>4?1+Math.floor(p.stride)%2:0;
      this.character({...p,x:heroX,y:heroY},frame,g.weapon,false,g.level.id);
    }
    const b=g.boss;
    if(b?.type==='machine'){
      c.fillStyle='white';c.textAlign='center';c.font='bold 11px monospace';
      c.fillText(String(g.score).padStart(7,'0'),128,23);
      for(let i=0;i<28;i++){
        if(b.hp>i)this.rect(17,79-2*i,6,1,'#ff6227');
        if(p.hp>i)this.rect(25,79-2*i,6,1,'#fff2b0');
      }
    }else if(b){
      this.rect(241,9,9,59,'#0c1721');this.rect(243,11,5,55,'#344754');
      const amount=rockBossHealth(b);
      for(let i=0;i<amount;i++)this.rect(243,65-i*2,5,1,'#ffb362');
    }
  }
}
