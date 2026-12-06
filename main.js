(() => {
  const el=id=>document.getElementById(id);
  const screen=el('screen'),stage=el('stage'),sound=new ArcadeAudio();
  const game=new Adventure(event=>sound.cue(event));
  bindTestMode(game,screen);
  const autoplay=new MarioAutoPlayer(game),scope=el('auto-scope');
  function continues(){return scope.value==='series' && game.courseId!=='8-4';}
  let auto=false,autoTimer=0,autoResume=false,untouchedStart=null;
  const held=new Map(),edges=new Set(), touch=el('touch');
  const keyboard={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',
    ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyZ:'jump',ShiftLeft:'run',ShiftRight:'run',KeyX:'run'};
  const keyNames={a:'KeyA',d:'KeyD',s:'KeyS',w:'KeyW',z:'KeyZ',x:'KeyX',' ':'Space',shift:'ShiftLeft'};
  const buttons=[...document.querySelectorAll('button[data-key]')];
  const taps=new Map();
  const touchDevice=matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints>0;
  let high=0,renderer,loaded=false,lastMode='',previous=0,accumulator=0,raf=0;
  let skipped=false,displayKey='';
  try{high=Number(localStorage.getItem('miabubu.high'))||0;sound.enabled=localStorage.getItem('miabubu.sound')!=='off';}catch{}
  const queryCourse=new URLSearchParams(location.search).get('stage');
  const picker=el('course'),avatars=el('avatar');
  for(const id of COURSE_IDS)picker.add(new Option(id+' '+courseName(id),id));
  picker.value=COURSE_IDS.includes(queryCourse)?queryCourse:'1-1';
  for(const character of ArcadeCharacters.list)avatars.add(new Option(character.name,character.id));
  let shownWorld;
  function worldLabel(id){
    if(shownWorld===id)return;
    shownWorld=id;el('world-label').textContent='World '+id;
    el('map-link').hidden=id!=='1-1';
  }
  picker.addEventListener('change',()=>worldLabel(picker.value));
  const pad=(n,d)=>String(Math.max(0,Math.ceil(n))).padStart(d,'0');
  function updateSound(){
    el('sound').setAttribute('aria-pressed',String(sound.enabled));
    el('sound').querySelector('span').textContent=sound.enabled?'音效開啟':'音效關閉';
    el('sound').querySelector('use').setAttribute('href',sound.enabled?'#i-sound':'#i-mute');
  }
  function clearInput(){
    held.clear();edges.clear();taps.clear();buttons.forEach(b=>b.classList.remove('pressed'));
  }
  function focusGame(){if(game.mode==='play')screen.focus({preventScroll:true});}
  function inputCode(event){
    if(Object.hasOwn(keyboard,event.code) || event.code==='Enter' || event.code==='Escape')return event.code;
    return keyNames[event.key.toLowerCase()] ?? event.key;
  }
  function press(id,key){
    if(key==='left')taps.delete('right');
    if(key==='right')taps.delete('left');
    if(![...held.values()].includes(key))edges.add(key);
    held.set(id,key);
  }
  function readInput(){
    if(auto)return autoplay.step(1/120);
    const values=new Set(held.values());
    // A quick direction tap may begin and end between two animation frames.
    if(!values.has('left') && !values.has('right')){
      for(const key of ['left','right'])if(edges.has(key) && !taps.has(key))taps.set(key,.12);
    }
    for(const [key,remaining] of taps){
      values.add(key);
      if(remaining<=1/120)taps.delete(key);
      else taps.set(key,remaining-1/120);
    }
    const input={left:values.has('left'),right:values.has('right'),down:values.has('down'),
      up:values.has('jump'),jump:values.has('jump'),run:values.has('run'),jumpPressed:edges.has('jump'),fire:edges.has('run')};
    if(values.size||edges.size)untouchedStart=null;
    edges.clear();return input;
  }
  function hud(){
    if(game.mode!=='title' && game.courseId)worldLabel(game.courseId);
    const key=[game.score,game.coins,game.lives,Math.ceil(game.time)].join('/');
    if(key===displayKey)return;displayKey=key;
    el('score').textContent=pad(game.score,6);el('coins').textContent=pad(game.coins,2);
    el('lives').textContent=pad(game.lives,2);el('time').textContent=pad(game.time,3);
    if(game.score>high){high=game.score;el('best').textContent=pad(high,6);}
  }
  function saveBest(){try{localStorage.setItem('miabubu.high',String(Math.max(high,Number(localStorage.getItem('miabubu.high'))||0)));}catch{}}
  function layout(){
    const box=stage.getBoundingClientRect();
    if(!box.height)return;
    game.view=auto&&autoplay.recording?533:clamp(Math.round(box.width/box.height*240),220,800);
    game.camera=clamp(game.camera,0,Math.max(0,game.area.width-game.view));
    if(renderer && game.mode!=='title')renderer.draw(game);
  }
  function sync(){
    const mode=game.mode;if(mode===lastMode)return;lastMode=mode;
    const title=mode==='title', modal=['paused','won','over'].includes(mode);
    el('game-options').hidden=!title;
    if(title)worldLabel(picker.value);
    el('cover').hidden=!title;el('hud').hidden=title;el('overlay').hidden=!modal;
    showPad();el('pause').hidden=title||mode==='won'||mode==='over';
    for(const button of buttons)button.disabled=mode!=='play';
    el('manual-pause').disabled=el('pause').hidden;
    screen.tabIndex=mode==='play'?0:-1;
    el('pause').setAttribute('aria-label',mode==='paused'?'繼續遊戲':'暫停遊戲');
    el('pause').title=el('pause').getAttribute('aria-label');
    el('pause').querySelector('use').setAttribute('href',mode==='paused'?'#i-play':'#i-pause');
    if(modal){
      clearInput();saveBest();
      el('messageTitle').textContent={paused:'遊戲暫停',won:game.courseId==='8-4'?'八個世界全部過關！':'世界 '+game.courseId+' 過關！',over:'遊戲結束'}[mode];
      el('messageText').textContent=mode==='paused'?'準備好就繼續冒險。':'本次得分 '+pad(game.score,6);
      if(mode==='won' && game.area.goal?.type==='axe'){
        const message=game.area.goal.npc==='peach'?'碧姬公主：「謝謝你救了我！」':'奇諾比奧：「謝謝你！公主在另一座城堡。」';
        el('messageText').textContent=message+'　本次得分 '+pad(game.score,6);
      }
      el('action').textContent=mode==='paused'?'繼續遊戲':mode==='won'&&continues()?'下一關 '+COURSE_IDS[COURSE_IDS.indexOf(game.courseId)+1]:'再玩一次';
      el('action').focus({preventScroll:true});
    }
    if(mode==='play'){
      if(!document.hidden)screen.focus({preventScroll:true});
    }
    if(auto){
      if(mode==='won'&&!continues())setAuto(false);
      else if(mode==='won'||mode==='over')queueAuto(1600);
      else if(mode==='title'&&loaded)queueAuto(700);
    }
    if(title && loaded)el('start').focus({preventScroll:true});
    el('announce').textContent={play:'世界 '+game.courseId+'，開始冒險',pipe:'水管通道',death:'失去一條生命',flag:'抵達旗桿',
      axe:'取得斧頭',rescue:'抵達城堡深處',won:'世界 '+game.courseId+' 過關',over:'遊戲結束',paused:'已暫停'}[mode]||'';
    layout();
  }
  function frame(now){
    raf=0;if(document.hidden||skipped)return;
    const delta=previous?Math.min(.08,(now-previous)/1000):0;previous=now;
    accumulator+=delta;
    while(accumulator>=1/120){
      game.update(1/120,readInput());
      if(game.mode==='play')sound.music(1/120,game.area.underground,game.player.star>0);
      accumulator-=1/120;
    }
    sync();hud();
    if(renderer && game.mode!=='title')renderer.draw(game);
    if(!['title','paused','won','over'].includes(game.mode))raf=requestAnimationFrame(frame);
  }
  function wake(){
    if(!raf && !document.hidden && !skipped){previous=0;accumulator=0;raf=requestAnimationFrame(frame);}
  }
  function prepareCourse(){
    untouchedStart=auto?null:{course:game.course,score:game.score,coins:game.coins,lives:game.lives,x:game.player.x,openingWalk:game.autoWalk};
    autoplay.reset(auto);
  }
  function joinCourse(){
    // A freshly selected course may already have run idle frames while its
    // controls were being set. Align the opening with the recorded inputs.
    const start=untouchedStart;
    const atStart=start && start.course===game.course && start.score===game.score &&
      start.coins===game.coins && start.lives===game.lives && !game.checkpoint &&
      ['play','paused','pipe'].includes(game.mode);
    const walkingIn=atStart && start.openingWalk && game.autoWalk;
    const stillAtSpawn=atStart && Math.abs(game.player.x-start.x)<1;
    untouchedStart=null;
    if(stillAtSpawn && !walkingIn){
      const time=game.time;
      game.epoch=0;game.newLife(game.player.form);game.time=time;
    }
    autoplay.reset(!!(stillAtSpawn||walkingIn));
    if(walkingIn)autoplay.skipOpening(Math.round(game.epoch*120));
    if(stillAtSpawn||walkingIn){sync();layout();}
  }
  function start(){
    if(!loaded)return;
    sound.unlock();clearInput();clearTimeout(autoTimer);game.restart(picker.value);prepareCourse();sound.beat=0;sound.next=.15;sync();hud();wake();
  }
  function pause(){clearInput();game.pause();sync();wake();}
  function goTitle(){if(auto)setAuto(false);clearInput();saveBest();game.mode='title';sync();wake();}
  function autoAdvance(){
    if(!auto||document.hidden)return;
    if(game.mode==='won'){
      if(continues()){clearInput();game.nextCourse();prepareCourse();picker.value=game.courseId;sync();hud();wake();}
      else setAuto(false);
    }else if(game.mode==='over'){
      picker.value=game.courseId;start();
    }else if(game.mode==='paused'&&autoResume&&!document.hidden){
      autoResume=false;pause();
    }else if(game.mode==='title'){
      start();
    }
  }
  function queueAuto(delay){
    if(!auto)return;
    clearTimeout(autoTimer);autoTimer=setTimeout(autoAdvance,delay);
  }
  function setAuto(on){
    auto=!!on;autoResume=false;clearInput();el('autoplay').checked=auto;machine.classList.toggle('autoplay',auto);
    if(auto){
      joinCourse();
      if(loaded&&game.mode==='title')start();
      else if(game.mode==='won'&&scope.value==='single'){picker.value=game.courseId;start();}
      else if(game.mode==='paused')pause();
      else if(game.mode==='won'||game.mode==='over')queueAuto(1000);
      wake();
    }else {clearTimeout(autoTimer);autoplay.reset();layout();focusGame();}
  }
  scope.addEventListener('change',()=>{
    if(game.mode==='won'){lastMode='';sync();}
    else focusGame();
  });
  el('autoplay').checked=false;
  el('autoplay').addEventListener('change',e=>setAuto(e.target.checked));
  function suspend(){
    clearInput();if(raf)cancelAnimationFrame(raf);raf=0;previous=0;accumulator=0;
    if(!['paused','title','won','over'].includes(game.mode)){autoResume=auto;game.pause();sync();}
  }
  el('start').addEventListener('click',start);
  el('action').addEventListener('click',()=>{
    if(game.mode==='paused'){pause();return;}
    if(game.mode==='won'&&continues()){
      clearInput();game.nextCourse();prepareCourse();picker.value=game.courseId;sync();hud();wake();return;
    }
    if(game.mode==='over')picker.value=game.courseId;
    if(game.mode==='won')picker.value=scope.value==='single'?game.courseId:'1-1';
    start();
  });
  el('back').addEventListener('click',goTitle);el('pause').addEventListener('click',pause);
  el('manual-pause').addEventListener('click',pause);
  screen.addEventListener('pointerdown',focusGame);
  el('sound').addEventListener('click',()=>{
    sound.enabled=!sound.enabled;updateSound();if(sound.enabled){sound.unlock();sound.cue('coin');}
    try{localStorage.setItem('miabubu.sound',sound.enabled?'on':'off');}catch{}
    focusGame();
  });
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)return;
    const code=inputCode(e);
    if(code==='Escape' && game.mode!=='title'){e.preventDefault();if(!e.repeat)pause();return;}
    if(code==='Enter' && game.mode==='title' && !(document.activeElement?.closest('a,button') && document.activeElement!==el('start'))){
      e.preventDefault();if(!e.repeat)start();return;
    }
    if(game.mode!=='play' || !Object.hasOwn(keyboard,code))return;
    if(code==='Space' && document.activeElement instanceof HTMLButtonElement)return;
    e.preventDefault();if(!held.has(code))press(code,keyboard[code]);
  },true);
  window.addEventListener('keyup',e=>held.delete(inputCode(e)),true);
  buttons.forEach(button=>{
    const key=button.dataset.key;
    function tap(){
      if(key==='left')taps.delete('right');
      if(key==='right')taps.delete('left');
      taps.set(key,.14);
    }
    const release=e=>{
      if(!held.delete(e.pointerId))return;
      if(e.type!=='pointerup' && ![...held.values()].includes(key)){
        taps.delete(key);edges.delete(key);
      }
      button.classList.remove('pressed');
    };
    button.addEventListener('pointerdown',e=>{
      if(game.mode!=='play' || e.button!==0)return;
      e.preventDefault();focusGame();button.setPointerCapture(e.pointerId);
      press(e.pointerId,key);button.classList.add('pressed');
      if(key==='left'||key==='right'||key==='down')tap();
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
    button.addEventListener('click',e=>{
      if(e.detail!==0 || game.mode!=='play')return;
      edges.add(key);tap();
    });
    button.addEventListener('contextmenu',e=>e.preventDefault());
  });
  const machine=el('machine'),manual=document.querySelector('.manual');
  function showPad(){
    const fullscreen=document.fullscreenElement===machine||machine.classList.contains('expanded');
    touch.hidden=game.mode==='title'||(!touchDevice&&!fullscreen);
  }
  function fullLabel(){
    const fullscreen=document.fullscreenElement===machine||machine.classList.contains('expanded');
    if(fullscreen && manual.parentElement!==machine)machine.append(manual);
    else if(!fullscreen && manual.parentElement===machine)machine.after(manual);
    const label=fullscreen?'離開全螢幕':'全螢幕';
    el('full').title=label;el('full').setAttribute('aria-label',label);showPad();layout();
  }
  el('full').addEventListener('click',async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(machine.classList.contains('expanded'))machine.classList.remove('expanded');
      else if(machine.requestFullscreen)await machine.requestFullscreen();
      else machine.classList.add('expanded');
    }catch{machine.classList.toggle('expanded');}
    fullLabel();if(game.mode==='play')screen.focus({preventScroll:true});
  });
  document.addEventListener('fullscreenchange',fullLabel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else{wake();if(auto&&(autoResume||['won','over'].includes(game.mode)))queueAuto(500);}});
  window.addEventListener('focus',()=>{if(auto&&autoResume&&game.mode==='paused')queueAuto(400);});
  window.addEventListener('blur',suspend);window.addEventListener('pagehide',saveBest);
  stage.addEventListener('contentvisibilityautostatechange',e=>{skipped=e.skipped;if(skipped)suspend();else wake();});
  if(window.ResizeObserver)new ResizeObserver(layout).observe(stage);
  else window.addEventListener('resize',layout);
  const artwork=new ArcadeArtwork('mario');
  el('best').textContent=pad(high,6);updateSound();sync();
  let selectionVersion=0;
  async function equip(character){
    const version=++selectionVersion;
    loaded=false;el('start').disabled=true;avatars.value=character.id;el('avatar-icon').src=character.portrait;
    try{
      const path=artwork.style==='new'?'assets/world-atlas-new.png':'assets/world-atlas.png';
      const [atlas,cat]=await Promise.all([artwork.image(path),artwork.image(character.mario)]);
      if(version!==selectionVersion)return;
      renderer=new GameView(screen,atlas,cat);artwork.save();loaded=true;el('start').disabled=false;
      el('start').querySelector('span').textContent='開始遊戲';layout();
      if(auto&&game.mode==='title')start();
    }catch{if(version===selectionVersion){el('start').querySelector('span').textContent='圖片載入失敗';el('announce').textContent='無法載入角色或地圖圖片。';}}
  }
  artwork.control.addEventListener('change',async()=>{await equip(ArcadeCharacters.selected('mario'));focusGame();});
  avatars.addEventListener('change',()=>equip(ArcadeCharacters.select(avatars.value,'mario')));
  equip(ArcadeCharacters.selected('mario'));
})();
