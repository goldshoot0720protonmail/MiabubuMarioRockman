'use strict';

// The same logical grid places both the artwork and the accessible buttons.
function ringSlots(){
  if(RingId==='X')return [[82,18],[130,18],[35,66],[179,66],[35,114],[179,114],[82,162],[130,162]]
    .map(([x,y])=>[x,y,43,43]).concat([[83,67,90,89]]);
  if(RingId==='X2'||RingId==='X3'){
    const y=RingId==='X2'?19:14;
    return [0,1,3,4,0,1,3,4,2].map((x,i)=>[x*48+11,i>=4&&i<8?224-y-42:y,42,42]);
  }
  if(RingId==='X4')return Array.from({length:8},(_,i)=>[14+i%4*73,i<4?16:161,70,62])
    .concat([[190,89,77,61]]);
  const stride=RingId==='2'?65:79;
  return [0,1,2,3,5,6,7,8,4].map(pos=>[104+(pos%3-1)*stride,16+64*Math.floor(pos/3),48,48]);
}

class RingMenu{
  constructor(art,data,actions){
    this.art=art;
    this.data=data;
    this.actions=actions;
    this.el=document.getElementById('stages');
    this.canvas=document.getElementById('art');
    this.ctx=this.canvas.getContext('2d');
    this.width=RingId==='X4'?320:256;
    this.height=RingId==='X4'?240:224;
    // Keep pixel art on the logical grid and rasterize Chinese labels at 3×.
    this.canvas.width=this.width*3;
    this.canvas.height=this.height*3;
    this.ctx.setTransform(3,0,0,3,0,0);
    this.slots=ringSlots();
    this.setCampaign();
  }
  setCampaign(){
    const $=id=>document.getElementById(id);
    $('cab').dataset.series=RingX?'x':'classic';
    document.querySelector('nav a[href="index.html?game='+RingId+'"]')?.setAttribute('aria-current','page');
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
    $('intro').onclick=()=>this.actions.start(RingIntro);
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
    $('intro').hidden=!RingX||view!=='stages';
    $('progress').textContent=wins.length+' / '+RingZones.length;
    $('meter').innerHTML=RingZones.map(z=>wins.includes(z.index)?'<i class="done"></i>':'<i></i>').join('');
    $('gate').replaceChildren();
    for(const z of RingZones.slice(8)){
      if(!ringOpen(z,wins))break;
      $('gate').add(new Option(z.name+(wins.includes(z.index)?' ✓':''),z.index));
    }
    if(view==='title'){
      const start=()=>RingId==='X4'?this.show('players'):this.actions.begin();
      if(RingId==='X4'){
        this.add([112,119,96,19],'GAME START',start);
        this.add([112,139,96,19],'CONTINUE',this.actions.begin);
        this.add([112,159,96,19],'OPTION',()=>$('settings').click());
      }else if(RingX){
        this.add([83,118,90,19],'GAME START',start);
        this.add([83,138,90,19],'PASS WORD',this.actions.password);
      }else if(RingId==='2')this.add([32,130,98,21],'PRESS START',start);
      else{
        this.add([36,123,90,19],'GAME START',start);
        this.add([36,144,90,19],'PASS WORD',this.actions.password);
      }
    }else if(view==='players'){
      for(const [i,name] of ['X','ZERO'].entries()){
        this.add([6+i*156,42,150,156],name,()=>{
          this.actions.role(i===1);this.actions.begin();
        });
      }
    }else{
      const gate=target?.index>=8?target:RingZones.slice(8).find(z=>!wins.includes(z.index))||RingZones.at(-1);
      for(const [i,rect] of this.slots.entries()){
        const z=i===8?gate:RingZones[i],locked=!ringOpen(z,wins);
        const b=this.add(rect,z.name+' '+z.boss+(locked?' 尚未開放':''),()=>this.actions.start(this.zone));
        b.zone=z;b.gate=i===8;b.dataset.id=z.id;
        if(locked)b.setAttribute('aria-disabled','true');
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
    const [x,y,w,h]=rect,W=this.width,H=this.height;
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
      line.innerHTML='<svg><use href="#bolt"/></svg>'+(this.actions.needsIntro()?'序關　'+RingIntro.name:RingEpisode.skill);
      detail.append(RingEpisode.hint);
    }else{
      line.textContent=button.getAttribute('aria-label');
      detail.append(button===this.buttons[0]?'遠距離連射，按住 X 蓄力後放開可貫穿敵群。':'近距離連斬。面向敵人按住 X，可消除迎面飛來的光彈。');
    }
    this.draw();
  }
  draw(){
    this.ctx.imageSmoothingEnabled=false;
    RingMenuArt[this.mode](this);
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
