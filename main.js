(() => {
  const el=id=>document.getElementById(id);
  const screen=el('screen'),stage=el('stage'),sound=new ArcadeAudio();
  const game=new Adventure(event=>sound.cue(event));
  bindTestMode(game,screen);
  const autoplay=new MarioAutoPlayer(game),scope=el('auto-scope');
  function continues(){return scope.value==='series' && game.courseId!=='8-4';}
  let auto=false,untouchedStart=null;
  const touch=el('touch');
  const keyboard={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',
    ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyZ:'jump',ShiftLeft:'run',ShiftRight:'run',KeyX:'run'};
  const controls=bindArcadeInput({game,screen,keys:keyboard,tapFrames:17,shortMoveFrames:15});
  const touchDevice=matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints>0;
  let high=0,renderer,loaded=false,lastMode='';
  try{high=Number(localStorage.getItem('miabubu.high'))||0;sound.enabled=localStorage.getItem('miabubu.sound')!=='off';}catch{}
  const queryCourse=new URLSearchParams(location.search).get('stage');
  const picker=el('course'),avatars=el('avatar');
  for(const id of COURSE_IDS)picker.add(new Option(id+' '+courseName(id),id));
  picker.value=COURSE_IDS.includes(queryCourse)?queryCourse:'1-1';
  let shownWorld;
  function worldLabel(id){
    if(shownWorld===id)return;
    shownWorld=id;el('course-id').textContent=id;
    el('area-name').textContent=courseName(id);
    el('map-link').hidden=id!=='1-1';
  }
  picker.addEventListener('change',()=>worldLabel(picker.value));
  const pad=(n,d)=>String(Math.max(0,Math.ceil(n))).padStart(d,'0');
  function updateSound(){
    el('sound').setAttribute('aria-pressed',String(sound.enabled));
    el('sound').querySelector('span').textContent=sound.enabled?'音效開啟':'音效關閉';
    el('sound').querySelector('use').setAttribute('href',sound.enabled?'#i-sound':'#i-mute');
  }
  function readInput(dt){
    if(auto)return autoplay.step(dt);
    const input=controls.read();
    input.up=input.jump;
    input.fire=input.runPressed;
    if(input.left||input.right||input.down||input.jump||input.run)untouchedStart=null;
    return input;
  }
  const showScore=ArcadeUI.bindReadout('score',n=>pad(n,6));
  const showCoins=ArcadeUI.bindReadout('coins',n=>pad(n,2));
  const showLives=ArcadeUI.bindReadout('lives',n=>pad(n,2));
  const showTime=ArcadeUI.bindReadout('time',n=>pad(n,3));
  const showPosition=ArcadeUI.bindReadout('area-position',n=>'本區位置 '+n+'%');
  const locator=el('area-position').parentElement;
  let showLocator=false;
  function hud(){
    if(game.mode!=='title' && game.courseId)worldLabel(game.courseId);
    showScore(game.score);
    showCoins(game.coins);
    showLives(game.lives);
    showTime(Math.ceil(game.time));
    if(showLocator){
      const goal=game.area.goal;
      const end=goal?.pole??goal?.x??game.area.width-game.player.w;
      showPosition(clamp(Math.round(100*game.player.x/end),0,100),100);
    }
    if(game.score>high){high=game.score;el('best').textContent=pad(high,6);}
  }
  function saveBest(){try{localStorage.setItem('miabubu.high',String(Math.max(high,Number(localStorage.getItem('miabubu.high'))||0)));}catch{}}
  let frameWidth;
  function layout(redraw=true){
    if(!stage.clientHeight)return;
    showLocator=!!locator.offsetHeight;
    frameWidth=clamp(Math.round(stage.clientWidth/stage.clientHeight*240),220,800);
    // 錄製路線的敵人登場時機依賴原本的視野，直向螢幕只調整繪圖範圍。
    game.view=auto&&autoplay.recording?533:frameWidth;
    game.camera=clamp(game.camera,0,Math.max(0,game.area.width-game.view));
    if(redraw && renderer && game.mode!=='title')renderer.draw(game,frameWidth);
  }
  function sync(redraw=true){
    const mode=game.mode;if(mode===lastMode)return;lastMode=mode;
    const title=mode==='title', modal=['paused','won','over'].includes(mode);
    ArcadeUI.setPlaying(!title);
    screen.hidden=title;
    if(title)worldLabel(picker.value);
    el('cover').hidden=!title;el('hud').hidden=title;el('overlay').hidden=!modal;
    showPad();el('pause').hidden=title||mode==='won'||mode==='over';
    controls.setEnabled(mode==='play');
    el('manual-pause').disabled=el('pause').hidden;
    screen.tabIndex=mode==='play'?0:-1;
    el('pause').setAttribute('aria-label',mode==='paused'?'繼續遊戲':'暫停遊戲');
    el('pause').title=el('pause').getAttribute('aria-label');
    el('pause').querySelector('use').setAttribute('href',mode==='paused'?'#i-play':'#i-pause');
    if(modal){
      controls.clear();saveBest();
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
      else if(mode==='won'||mode==='over')activity.queue(1600);
      else if(mode==='title'&&loaded)activity.queue(700);
    }
    if(title && loaded)el('start').focus({preventScroll:true});
    el('announce').textContent={play:'世界 '+game.courseId+'，開始冒險',pipe:'水管通道',death:'失去一條生命',flag:'抵達旗桿',
      axe:'取得斧頭',rescue:'抵達城堡深處',won:'世界 '+game.courseId+' 過關',over:'遊戲結束',paused:'已暫停'}[mode]||'';
    layout(redraw);
  }
  const stoppedModes=new Set(['title','paused','won','over']);
  const loop=createArcadeLoop({
    running:()=>!stoppedModes.has(game.mode),
    step(dt){
      game.update(dt,readInput(dt));
      if(game.mode==='play')sound.music(dt,game.area.underground,game.player.star>0);
    },
    draw(){
      sync(false);hud();
      if(renderer)renderer.draw(game,frameWidth);
    }
  });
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
    sound.unlock();controls.clear();activity.cancel();game.restart(picker.value);prepareCourse();sound.beat=0;sound.next=.15;sync();hud();loop.wake();
  }
  function nextCourse(){
    activity.cancel();controls.clear();
    game.nextCourse();prepareCourse();picker.value=game.courseId;
    sync();hud();loop.wake();
  }
  function pause(){
    activity.cancel();controls.clear();game.pause();sync();
    if(game.mode==='paused')loop.stop();else loop.wake();
  }
  function goTitle(){if(auto)setAuto(false);controls.clear();saveBest();game.mode='title';loop.stop();sync();}
  function autoAdvance(){
    if(!auto||document.hidden)return;
    if(game.mode==='won'){
      if(continues())nextCourse();
      else setAuto(false);
    }else if(game.mode==='over'){
      picker.value=game.courseId;start();
    }else if(game.mode==='paused'){
      pause();
    }else if(game.mode==='title'){
      start();
    }
  }
  function setAuto(on){
    activity.cancel();auto=!!on;controls.clear();el('autoplay').checked=auto;machine.classList.toggle('autoplay',auto);
    if(auto){
      joinCourse();
      if(loaded&&game.mode==='title')start();
      else if(game.mode==='won'&&scope.value==='single'){picker.value=game.courseId;start();}
      else if(game.mode==='paused')pause();
      else if(game.mode==='won'||game.mode==='over')activity.queue(1000);
      loop.wake();
    }else {autoplay.reset();layout();controls.focus();}
  }
  scope.addEventListener('change',()=>{
    if(game.mode==='won'){lastMode='';sync();}
    else controls.focus();
  });
  el('autoplay').checked=false;
  el('autoplay').addEventListener('change',e=>setAuto(e.target.checked));
  const activity=bindArcadeActivity({
    loop,stage,advance:autoAdvance,
    suspend(){
      controls.clear();
      if(stoppedModes.has(game.mode))return;
      game.pause();sync();
      if(auto)activity.queue();
    }
  });
  el('start').addEventListener('click',start);
  el('action').addEventListener('click',()=>{
    if(game.mode==='paused'){pause();return;}
    if(game.mode==='won'&&continues())return nextCourse();
    if(game.mode==='over')picker.value=game.courseId;
    if(game.mode==='won')picker.value=scope.value==='single'?game.courseId:'1-1';
    start();
  });
  el('back').addEventListener('click',goTitle);el('pause').addEventListener('click',pause);
  el('manual-pause').addEventListener('click',pause);
  el('sound').addEventListener('click',()=>{
    sound.enabled=!sound.enabled;updateSound();if(sound.enabled){sound.unlock();sound.cue('coin');}
    try{localStorage.setItem('miabubu.sound',sound.enabled?'on':'off');}catch{}
    controls.focus();
  });
  const machine=el('machine');
  function showPad(){
    touch.hidden=game.mode==='title'||!touchDevice;
  }
  document.addEventListener('fullscreenchange',layout);
  window.addEventListener('pagehide',saveBest);
  if(window.ResizeObserver)new ResizeObserver(layout).observe(stage);
  else window.addEventListener('resize',layout);
  const artwork=new ArcadeArtwork();
  el('best').textContent=pad(high,6);updateSound();sync();
  let selectionVersion=0;
  async function equip(character){
    const version=++selectionVersion;
    loaded=false;el('start').disabled=true;
    try{
      const [atlas,cat]=await Promise.all([artwork.image('assets/world-atlas-new.png'),artwork.image(character.mario)]);
      if(version!==selectionVersion)return;
      el('area-marker').src=character.portrait;
      renderer=new GameView(screen,atlas,cat);loaded=true;el('start').disabled=false;
      el('start').querySelector('span').textContent='開始遊戲';layout();
      if(auto&&game.mode==='title')activity.queue(0);
    }catch{if(version===selectionVersion){el('start').querySelector('span').textContent='圖片載入失敗';el('announce').textContent='無法載入角色或地圖圖片。';}}
  }
  avatars.addEventListener('change',event=>equip(ArcadeCharacters.select(event.target.value,'mario')));
  equip(ArcadeCharacters.selected('mario'));
})();
