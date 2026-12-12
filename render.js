class GameView {
  constructor(canvas,atlas,cat){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.atlas=atlas;this.cat=cat;this.patterns=new Map();
  }
  sprite(name,x,y,w,h,flip=false){
    const c=this.ctx,frame=WORLD_ART[name];if(!frame)return;
    w=w??frame[2];h=h??frame[3];x=Math.round(x*2)/2;y=Math.round(y*2)/2;
    if(flip){c.save();c.translate(x+w,y);c.scale(-1,1);x=y=0;}
    c.drawImage(this.atlas,...frame,x,y,w,h);
    if(flip)c.restore();
  }
  scenery(camera,width){
    const paint=(name,x,y,w,h)=>{if(x+w>=camera && x<camera+width)this.sprite(name,x,y,w,h);};
    for(let start=Math.floor((camera-85)/768)*768;start<camera+width;start+=768){
      for(const [dx,y,n] of [[136,48,1],[312,32,1],[440,48,3],[584,32,2]]){
        paint('cloud'+n,start+dx,y,32+(n-1)*16,22);
      }
      for(const [dx,big] of [[0,true],[256,false]]){
        const h=big?36:20,w=big?81:49;paint(big?'hillBig':'hillSmall',start+dx,GROUND-h+1,w,h);
      }
      for(const [dx,n] of [[184,3],[376,1],[664,2]])paint('bush'+n,start+dx,GROUND-16,16+n*16,16);
    }
  }
  pipe(pipe){
    const {x,y,w,h}=pipe;
    if(pipe.side){
      this.sprite('pipeNeck',x+5,y+2,w-5,h-4);this.sprite('pipeMouth',x,y,8,h);
    }else{
      this.sprite('pipeStem',x+2,y+7,w-4,h-7);this.sprite('pipeLip',x,y,w,9);
    }
  }
  hero(g,mode) {
    const p=g.player,c=this.ctx;
    if(mode==='castle' && p.x>=g.area.goal?.door)return;
    if(p.invul && Math.floor(p.invul*12)%2 && mode==='play')return;
    let frame=0;
    if(mode==='flag')frame=5;
    else if(mode==='death')frame=3;
    else if(mode==='castle')frame=1+(Math.floor(p.walk)%2);
    else if(p.crouch)frame=4;
    else if(!p.onGround && mode!=='pipe')frame=3;
    else if(Math.abs(p.vx)>3)frame=1+(Math.floor(p.walk)%2);
    const height=p.form?32:21, w=height*.9;
    c.save();c.translate(Math.round((p.x+p.w/2)*2)/2, Math.round((p.y+p.h)*2)/2);
    c.scale(p.face,1);
    if(p.star>0)c.filter='brightness(1.3) hue-rotate('+Math.floor(g.epoch*700)%360+'deg) saturate(2)';
    c.imageSmoothingEnabled=true; c.imageSmoothingQuality='high';
    c.drawImage(this.cat,frame*144,p.form===2?160:0,144,160,-w/2,-height,w,height);
    c.restore();
  }
  terrain(block,camera,view){
    const {x,y,w,h,art}=block;
    if(x+w<=camera || x>=camera+view || h<=0 || w<=0 || !WORLD_ART[art])return;
    if(!this.patterns.has(art)){
      const texture=document.createElement('canvas');texture.width=texture.height=16;
      const ctx=texture.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.drawImage(this.atlas,...WORLD_ART[art],0,0,16,16);
      this.patterns.set(art,this.ctx.createPattern(texture,'repeat'));
    }
    const c=this.ctx;c.save();c.translate(x,y);c.fillStyle=this.patterns.get(art);
    const left=Math.max(0,Math.floor(camera-x)),right=Math.min(w,Math.ceil(camera+view-x));
    c.fillRect(left,0,right-left,h);c.restore();
  }
  courseScenery(g,camera,mode,view){
    const c=this.ctx,a=g.area,goal=a.goal;
    if(!a.underground && !a.fort && !a.water && !a.cloudBackdrop)this.scenery(camera,view);
    if(a.water){
      c.fillStyle='#65bfed';c.fillRect(camera,0,view,13);c.fillStyle='#9bd7f1';
      for(let x=Math.floor(camera/16)*16;x<camera+view;x+=16)c.fillRect(x,12,8,2);
    }
    for(const d of a.decor){
      if(d.x+d.w<camera||d.x>camera+view)continue;
      if(['castle','cloud1','cloud2','bush1'].includes(d.art))this.sprite(d.art,d.x,d.y,d.w,d.h);
      else this.terrain(d,camera,view);
    }
    if(goal?.type==='flag'){
      const {pole,door,base}=goal, size=goal.large?176:80;
      if(goal.large){
        const x=goal.castleX,w=112+16*goal.walls;
        this.terrain({x,y:base-88,w,h:88,art:'castlebrick'},camera,view);
        c.fillStyle='#bd6747';
        for(let i=0;i<w;i+=16)c.fillRect(x+i,base-96,10,8);
        c.fillStyle='#292c36';
        const arch=(dx,dy)=>{
          c.fillRect(x+dx+4,base-dy-4,8,4);
          c.fillRect(x+dx,base-dy,16,32);
        };
        for(const dx of [32,64,96])arch(dx,32);
        for(const dx of [48,80])arch(dx,64);
        this.sprite('castle',x+32,base-size,80,80);
      }else this.sprite('castle',door-size/2,base-size,size,size);
      if(mode==='castle' && g.player.x>=door){
        c.fillStyle='#2e594a';c.fillRect(door,base-size-4,1,14);
        this.sprite('flag',door-10,base-size-4,10,9);
      }
      c.fillStyle='#2d6247';c.fillRect(pole-1,base-162,2,148);
      c.fillStyle='#c4e786';c.fillRect(pole-1,base-161,1,146);
      c.fillStyle='#2b5a43';c.fillRect(pole-3,base-167,6,6);
      c.fillStyle='#87c859';c.fillRect(pole-2,base-167,4,4);
      this.sprite('flag',pole-16,base-159+g.flagDrop*125,16,14);
    }
    for(const liquid of a.liquids){
      if(liquid.x+liquid.w<camera||liquid.x>camera+view)continue;
      const left=Math.max(camera,liquid.x),right=Math.min(camera+view,liquid.x+liquid.w);
      c.fillStyle=liquid.lava?'#cb4d36':'#428cc8';c.fillRect(left,liquid.y,right-left,liquid.h);
      c.fillStyle=liquid.lava?'#ffa553':'#a2e5ef';
      for(let x=Math.max(liquid.x,Math.floor(left/12)*12);x<right;x+=12)
        c.fillRect(x,liquid.y+(Math.floor(x/12+g.epoch*5)%2),Math.min(9,right-x),2);
    }
    for(const block of a.solids)this.terrain(block,camera,view);
    for(const platform of a.platforms){
      if(platform.x+platform.w<camera||platform.x>camera+view)continue;
      if(platform.kind==='scale'){
        c.fillStyle='#a77852';const mid=platform.x+platform.w/2;
        c.fillRect(mid,platform.ropeY,2,Math.max(0,platform.y-platform.ropeY));
        if(platform.other && platform.other.x>platform.x)c.fillRect(mid,platform.ropeY,platform.other.x+platform.other.w/2-mid,2);
      }
      this.terrain({...platform,art:'lift'},camera,view);
    }
    for(const v of a.vines)this.terrain({...v,art:'vine'},camera,view);
    if(goal?.type==='axe'){
      if(!goal.taken){
        this.sprite('castleChain',goal.x-16,goal.base-56,8,8);
        this.sprite('castleChain',goal.x-8,goal.base-64,8,8);
        this.sprite('axe',goal.x,goal.y,16,22);
      }
      this.sprite(goal.npc,goal.door+12,goal.base-23,18,23);
    }
  }
  draw(g,frameWidth=g.view) {
    const c=this.ctx,canvas=this.canvas;
    const view=Math.min(g.view,frameWidth),H=240;
    if(canvas.width!==view*3 || canvas.height!==H*3){canvas.width=view*3;canvas.height=H*3;}
    c.setTransform(3,0,0,3,0,0);c.imageSmoothingEnabled=false;
    const a=g.area, mode=g.mode==='paused'?g.resumeMode:g.mode;
    const right=Math.min(g.camera+g.view,a.width)-view;
    const camera=Math.round(clamp(g.player.x-view*.43,g.camera,Math.max(g.camera,right))*3)/3;
    c.fillStyle=a.water?'#438ccc':a.underground||a.fort||a.night?'#171c30':'#7ab9e6';c.fillRect(0,0,view,H);
    const offset=a.underground?Math.max(0,Math.floor((view-a.width)/2)):0;
    c.save();c.translate(offset-camera,0);
    if(a.underground){c.beginPath();c.rect(0,0,a.width,H);c.clip();}
    this.courseScenery(g,camera,mode,view);
    for(const it of a.items)this.sprite(it.type,it.x-1,it.y-1,16,16);
    const coinFrame='coin'+(Math.floor(g.epoch*7)%4);
    for(const item of a.coins)if(!item.taken)this.sprite(coinFrame,item.x-3,item.y-1,16,16);
    for(const t of a.tiles.values()){
      if(t.hidden || t.x+16<camera || t.x>camera+view)continue;
      let art=t.art;
      if(art==='question' && Math.floor(g.epoch*3)%4===3)art='question2';
      this.sprite(art,t.x,t.y-(t.bump>0?Math.sin(t.bump/.16*Math.PI)*4:0),16,16);
    }
    drawCourseHazards(this,g);
    for(const e of a.enemies){
      if(e.x+20<camera||e.x>camera+view)continue;
      if(drawCourseEnemy(this,g,e))continue;
      const walk=Math.floor(g.epoch*6)%2;
      const name=e.type==='shell'?'shell':e.type+walk;
      const h=e.dead && !e.flipped?6:(e.type==='koopa'?23:16);
      this.sprite(name,e.x-1,e.y+e.h-h,16,h,e.vx>0);
    }
    if(mode==='pipe')this.hero(g,mode);
    for(const pipe of a.pipes)if(pipe.x+pipe.w>=camera && pipe.x<camera+view)this.pipe(pipe);
    if(mode!=='pipe')this.hero(g,mode);
    for(const s of a.shots)this.sprite('fireball',s.x,s.y,7,7);
    for(const e of a.effects){
      if(e.type==='coin')this.sprite(coinFrame,e.x-8,e.y-12,16,16);
      else if(e.type==='text' && e.value!=='0'){
        c.font='bold 8px monospace';c.textAlign='center';c.lineWidth=2;c.strokeStyle='#383145';c.strokeText(e.value,e.x,e.y-4);
        c.fillStyle='#fff3be';c.fillText(e.value,e.x,e.y-4);
      }else if(e.type==='piece'){this.sprite('brick',e.x,e.y,5,5);}
      else if(e.type==='spark'){c.fillStyle=e.life>.25?'#fff5c7':'#ffc566';c.fillRect(e.x,e.y,2,2);}
    }
    c.restore();
  }
}
