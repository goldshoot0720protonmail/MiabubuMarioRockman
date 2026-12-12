'use strict';

// Coordinates are in the original menu's logical pixels, independent of CSS scaling.
function ringSlots(){
  if(RingId==='X')return [[82,18],[130,18],[35,66],[179,66],[35,114],[179,114],[82,162],[130,162]]
    .map(([x,y])=>[x,y,43,43]).concat([[83,67,90,89]]);
  if(RingId==='X2'||RingId==='X3'){
    const y=RingId==='X2'?19:14;
    return [0,1,3,4,0,1,3,4,2].map((x,i)=>[x*48+11,i>=4&&i<8?224-y-42:y,42,42]);
  }
  if(RingId==='X4')return Array.from({length:8},(_,i)=>[14+i%4*73,i<4?16:161,70,62])
    .concat([[190,89,77,61]]);
  const stride=RingId==='2'?64:80;
  return [0,1,2,3,5,6,7,8,4].map(pos=>[104+(pos%3-1)*stride,16+64*Math.floor(pos/3),48,48]);
}

// Seven-pixel lettering for the lines covered by the playback controls in the captures.
const RingFont={
  A:[28,54,99,99,127,99,99],B:[126,99,99,126,99,99,126],C:[62,99,96,96,96,99,62],
  D:[124,102,99,99,99,102,124],E:[127,96,96,126,96,96,127],F:[127,96,96,126,96,96,96],
  G:[62,99,96,111,99,99,62],H:[99,99,99,127,99,99,99],I:[63,12,12,12,12,12,63],
  K:[99,102,108,120,108,102,99],L:[96,96,96,96,96,96,127],M:[99,119,127,107,99,99,99],
  N:[99,115,123,111,103,99,99],O:[62,99,99,99,99,99,62],P:[126,99,99,126,96,96,96],
  R:[126,99,99,126,108,102,99],S:[62,99,96,62,3,99,62],T:[126,24,24,24,24,24,24],
  U:[99,99,99,99,99,99,62],V:[99,99,99,99,54,54,28],W:[99,99,99,107,127,119,99],
  Y:[102,102,102,60,24,24,24],7:[127,99,6,12,24,24,24],1:[12,28,12,12,12,12,63],2:[62,99,3,30,48,96,127],
  9:[62,99,99,63,3,99,62],'©':[62,65,93,81,93,65,62]
};
function ringText(c,text,x,y,shadow=true){
  for(const d of shadow?[1,0]:[0]){
    c.fillStyle=d?'#000':'#fff';
    for(let i=0;i<text.length;i++)RingFont[text[i]]?.forEach((row,j)=>{
      for(let k=0;k<7;k++)if(row&(64>>k))c.fillRect(x+i*8+k+d,y+j+d,1,1);
    });
  }
}

class RingMenu{
  constructor(art,data,actions){
    this.art=art;
    this.data=data;
    this.actions=actions;
    this.el=document.getElementById('stages');
    this.canvas=document.getElementById('art');
    this.ctx=this.canvas.getContext('2d');
    this.canvas.width=art.menu.width;
    this.canvas.height=RingId==='X4'?240:224;
    this.slots=ringSlots();
    this.setCampaign();
  }
  setCampaign(){
    const $=id=>document.getElementById(id);
    $('cab').dataset.series=RingX?'x':'classic';
    $('number').textContent=RingId;
    $('subtitle').textContent=RingEpisode.title;
    $('tip').textContent=RingEpisode.hint;
    document.title='喵布布洛克人 '+RingId+'｜'+RingEpisode.title;
    $('tech').hidden=RingId==='2';
    const move=RingX?'衝刺':RingId==='6'?'噴射':'滑壘';
    $('tech').textContent=move;
    if(RingId!=='2')$('moveHint').innerHTML='<kbd>C</kbd> '+move;
    for(const [id,episode] of Object.entries(RingEditions)){
      const link=document.createElement('a');
      link.href='?game='+id;link.textContent=id;
      link.setAttribute('aria-label','洛克人 '+id+' '+episode.title);
      if(RingId===id)link.setAttribute('aria-current','page');
      $(id.startsWith('X')?'future':'classic').append(link);
    }
    $('gate').onchange=()=>this.highlight(this.buttons.find(b=>b.gate),RingZones[Number($('gate').value)]);
    $('home').onclick=()=>this.back();
    $('play').onclick=()=>this.confirm();
    $('password').onclick=this.actions.password;
  }
  show(view,target){
    const $=id=>document.getElementById(id);
    const wins=this.actions.wins();
    this.el.replaceChildren();this.buttons=[];
    this.mode=view;this.el.dataset.view=view;
    this.el.setAttribute('aria-label',{title:'標題選單',players:'選擇戰鬥模式',stages:'選擇關卡'}[view]);
    $('home').hidden=view==='title';
    $('progress').textContent=wins.length+' / '+RingZones.length;
    $('meter').innerHTML=RingZones.map(z=>wins.includes(z.index)?'<i class="done"></i>':'<i></i>').join('');
    $('gate').replaceChildren();
    for(const z of RingZones.slice(8)){
      if(!ringOpen(z,wins))break;
      $('gate').add(new Option(z.name+(wins.includes(z.index)?' ✓':''),z.index));
    }
    if(view==='title'){
      const start=()=>this.show(RingId==='X4'?'players':'stages');
      if(RingId==='X4'){
        this.add([112,120,89,15],'GAME START',start);
        this.add([119,136,73,15],'CONTINUE',()=>this.show('stages',this.actions.next()));
        this.add([127,152,57,15],'OPTION',()=>$('settings').click());
      }else if(RingX){
        this.add([93,121,70,14],'GAME START',start).textContent='GAME START';
        this.add([93,141,70,14],'PASS WORD',this.actions.password).textContent='PASS WORD';
      }else if(RingId==='2')this.add([38,132,91,16],'PRESS START',start);
      else{
        const x=RingId==='3'?54:47,y=['4','5'].includes(RingId)?140:132;
        this.add([x,y,82,16],'GAME START',start);
        this.add([x,y+16,75,16],'PASS WORD',this.actions.password);
      }
    }else if(view==='players'){
      for(const [i,name] of ['ROCKMAN X','ZERO'].entries()){
        this.add([6+i*156,42,150,156],name,()=>{
          this.actions.role(i===1);this.show('stages');
        });
      }
    }else{
      const gate=target?.index>=8?target:RingZones.slice(8).find(z=>!wins.includes(z.index))||RingZones.at(-1);
      for(const [i,rect] of this.slots.entries()){
        const z=i===8?gate:RingZones[i],locked=!ringOpen(z,wins);
        const b=this.add(rect,z.name+' '+z.boss+(locked?' 尚未開放':''),()=>this.actions.start(this.zone));
        b.zone=z;b.gate=i===8;b.dataset.id=z.id;
        if(locked)b.setAttribute('aria-disabled','true');
        if(RingId==='X2'&&i>0&&i<8){
          // The supplied map shows seven empty terminals. Install this chapter's mechs.
          const sprite=document.createElement('canvas');sprite.width=sprite.height=128;
          ringSprite(sprite.getContext('2d'),this.art.guardians,i,64,64,122);b.append(sprite);
        }
        if(locked)b.insertAdjacentHTML('beforeend','<svg><use href="#lock"/></svg>');
        else if(wins.includes(z.index))b.insertAdjacentHTML('beforeend','<small>✓</small>');
      }
    }
    const z=target||this.actions.next();
    const i=view==='stages'?Math.min(z.index,8):view==='players'&&this.data.zero?1:0;
    this.highlight(this.buttons[i]);
  }
  add(rect,label,fn){
    const b=document.createElement('button');
    const [x,y,w,h]=rect,W=this.canvas.width,H=this.canvas.height;
    b.className='choice';b.setAttribute('aria-label',label);
    b.style.cssText='left:'+x/W*100+'%;top:'+y/H*100+'%;width:'+w/W*100+'%;height:'+h/H*100+'%';
    b.x=x+w/2;b.y=y+h/2;b.action=fn;
    b.onpointermove=e=>{if(e.pointerType==='mouse'&&this.active!==b)this.highlight(b);};
    b.onfocus=()=>{if(this.active!==b)this.highlight(b);};
    b.onclick=()=>{if(this.active!==b)this.highlight(b);this.confirm();};
    this.buttons.push(b);this.el.append(b);
    return b;
  }
  highlight(button,gate){
    if(!button)return;
    const $=id=>document.getElementById(id);
    this.active=button;
    for(const b of this.buttons)b.setAttribute('aria-pressed',String(b===button));
    const title=this.mode==='title',stage=this.mode==='stages',locked=button.getAttribute('aria-disabled')==='true';
    if(gate){
      button.zone=gate;button.dataset.id=gate.id;
      button.setAttribute('aria-label',gate.name+' '+gate.boss);
      button.querySelector('small')?.remove();
      if(this.data[gate.id]?.clear)button.insertAdjacentHTML('beforeend','<small>✓</small>');
    }
    const z=this.zone=button.zone||this.actions.next();
    const record=this.data[z.id];
    $('gateLabel').hidden=!button.gate||locked;
    if(button.gate&&!locked)$('gate').value=String(z.index);
    $('play').disabled=locked;
    $('demo').disabled=locked;
    $('cab').style.setProperty('--accent',stage?z.color:'#6ee7ff');
    $('sectionTitle').textContent=stage?z.name:title?'遊戲進度':'選擇戰鬥模式';
    $('play').querySelector('span').textContent=stage?(locked?'尚未開放':'出擊'):title?
      ({'PASS WORD':'進度密碼',CONTINUE:'繼續遊戲',OPTION:'遊戲設定'}[button.getAttribute('aria-label')]||'開始遊戲'):'確認模式';
    const detail=$('details');
    const line=document.createElement('b');
    detail.replaceChildren(line);
    if(stage){
      line.textContent=locked?'要塞尚未開放':z.boss+(z.power?'　·　'+z.power:'');
      detail.append(locked?'擊敗八位頭目後，即可從這裡進入追加關卡。':
        (z.weak>=0?'弱點能力　'+RingZones[z.weak].power:'要塞進度　'+(z.index-7)+' / '+(RingZones.length-8)));
      if(!locked)detail.append(document.createElement('br'),'★ '+(record?.stars||0)+' / 3　'+
        (record?.best?'最佳 '+record.best.toFixed(1)+' 秒':record?.clear?'已通關':'尚無通關紀錄'));
    }else if(title){
      line.innerHTML='<svg><use href="#bolt"/></svg>'+RingEpisode.skill;
      detail.append(RingEpisode.hint);
    }else{
      line.textContent=button.getAttribute('aria-label');
      detail.append(button===this.buttons[0]?'遠距離連射，按住 X 蓄力後放開可貫穿敵群。':'近距離連斬。面向敵人按住 X，可消除迎面飛來的光彈。');
    }
    this.draw();
  }
  draw(){
    const c=this.ctx,{width:w,height:h}=this.canvas,id=RingId;
    const frame={title:0,stages:1,players:2}[this.mode];
    c.imageSmoothingEnabled=false;
    c.drawImage(this.art.menu,0,h*frame,w,h,0,0,w,h);
    if(this.mode==='players'){
      c.fillStyle='#043b20';c.fillRect(0,0,w,40);c.fillRect(0,200,w,40);
      c.fillStyle='#ffdf57';c.textAlign='center';c.font='italic 1000 18px system-ui';
      c.fillText('PLAYER SELECT',w/2,26);
      c.font='bold 13px system-ui';c.fillStyle='#fff';
      c.fillText(this.active===this.buttons[0]?'X   /   蓄力射擊':'ZERO   /   近身連斬',w/2,224);
    }
    if(this.mode==='title'){
      if(id==='4'||id==='5')ringText(c,'©CAPCOM 199'+(id==='4'?1:2),id==='4'?32:80,192,false);
      if(id==='X4'){
        c.fillStyle='#000';c.fillRect(0,207,320,33);
        ringText(c,'©CAPCOM 1997',112,219,false);
      }
      if(!RingX&&id!=='2'){c.fillStyle='#000';c.fillRect(37,131,10,25);}
      if(id==='X4'){
        const [x,y,a,b]=[[111,120,91,15],[118,136,75,15],[126,152,59,15]][this.buttons.indexOf(this.active)];
        if(y!==120){
          c.fillStyle='#000a';c.fillRect(110,120,92,15);
          c.filter='brightness(3.5)';c.drawImage(this.art.menu,x,y,a,b,x,y,a,b);c.filter='none';
        }
      }
    }else if(this.mode==='stages'){
      const i=this.zone.index;
      if(!RingX){
        const labels={2:['METAL','FLASH','CLASH'],3:['GEMINI','MAGNET','SHADOW'],
          4:['TOAD','DRILL','DUST'],5:['WAVE','STAR','GYRO'],6:['YAMATO','KNIGHT','CENTAUR']};
        labels[id].forEach((name,j)=>{
          const x=this.slots[5+j][0]-(name.length>6?8:0);
          ringText(c,name,x,192,id!=='2');
        });
      }
      if(id==='X'){
        c.fillStyle='#341915';c.fillRect(84,68,87,86);
        c.textAlign='center';c.fillStyle='#eeb95b';c.font='bold 8px monospace';
        c.fillText(i<8?'STAGE 0'+(i+1):'FORTRESS',128,79);
        if(i<8){
          const [x,y]=this.slots[i];
          c.drawImage(this.art.menu,x+2,h+y+2,39,39,106,86,44,44);
        }else ringSprite(c,this.art.guardians,8,128,109,50);
        c.fillStyle='white';c.font='bold 10px sans-serif';c.fillText(this.zone.name,128,146,83);
      }
      if(id==='X4'){
        c.fillStyle='#030f24';c.fillRect(190,139,77,11);
        c.font='bold 8px sans-serif';c.fillStyle='#fff';c.textAlign='center';c.fillText(this.zone.name,228,147,72);
      }
      if((id==='X2'||id==='X3')&&i<8){
        const points=id==='X2'?[[151,112],[93,129],[216,101],[77,119],[35,99],[187,122],[209,132],[138,87]]:
          [[78,113],[37,131],[231,113],[184,88],[185,134],[38,135],[51,87],[232,83]];
        const [x,y]=points[i];
        c.strokeStyle='#ffeb54';c.lineWidth=2;c.strokeRect(x-6,y-6,12,12);
      }
    }
  }
  confirm(){
    if(this.active.getAttribute('aria-disabled')==='true')return;
    this.actions.sound();this.active.action();
  }
  back(){
    if(this.mode!=='title')this.show(this.mode==='stages'&&RingId==='X4'?'players':'title');
  }
  move(code){
    const horizontal=code==='ArrowRight'||code==='ArrowLeft',sign=['ArrowRight','ArrowDown'].includes(code)?1:-1;
    const a=this.active,axis=horizontal?'x':'y',other=horizontal?'y':'x';
    const distance=b=>{
      const along=sign*(b[axis]-a[axis]);
      const cross=Math.abs(b[other]-a[other]);
      return (along>6?along:along+400)+cross*2;
    };
    const next=this.buttons.filter(b=>b!==a).sort((b,c)=>distance(b)-distance(c))[0];
    if(next){this.highlight(next);next.focus({preventScroll:true});this.actions.sound();}
  }
}
