'use strict';
(() => {
  const el=id=>document.getElementById(id),screen=el('screen'),pad=el('pad');
  const levels=window.ROCK_LEVELS;
  const artwork=new ArcadeArtwork('rockman');
  const portraitPath=id=>(artwork.style==='new'?'assets/new/':'assets/')+id+'.png';
  const shortcut=new URLSearchParams(location.search).get('stage');
  const requested=levels.some(l=>l.id===shortcut)?shortcut:null;
  const store='miabubu.rockman.v1';
  let saved={},soundOn=true,context,view,last='',raf=0,previous=0,acc=0,nextNote=0,beat=0;
  try{saved=JSON.parse(localStorage.getItem(store)||'{}');soundOn=localStorage.getItem('miabubu.rockman.audio')!=='off';}catch{}
  function tone(start,end,seconds,volume=.025,wave='square'){
    if(!soundOn||!context||context.state!=='running')return;
    const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(start,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+seconds);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+seconds+.01);
  }
  function unlock(){if(!soundOn)return;const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)try{context??=new Audio();if(context.state==='suspended')context.resume().catch(()=>{});}catch{}}
  function music(dt){
    nextNote-=dt;if(nextNote>0||!soundOn)return;nextNote=game.boss?.145:.185;
    const pattern=game.boss?[48,55,51,58,50,57,53,60]:[57,0,64,62,67,64,60,0,55,62,59,0,60,67,64,62];
    const note=pattern[beat++%pattern.length];if(note){const f=440*2**((note-69)/12);tone(f,f,.11,.014,'triangle');}
  }
  function notify(event){
    const cues={jump:[210,430,.12],fire:[740,223,.065],hit:[224,72,.14],item:[645,930,.14],start:[330,770,.19],
      room:[115,238,.045],death:[530,52,.61],victory:[330,980,.45],bossHit:[180,82,.07],equip:[270,380,.06],boom:[115,26,.15],lift:[100,210,.1],quake:[96,33,.21]};
    if(cues[event])tone(...cues[event]);
    if(event==='save'){try{localStorage.setItem(store,JSON.stringify(game.progress));}catch{}}
    if(event==='magnet')el('cue').textContent='取得磁力光束！';
    if(event==='rematch')el('cue').textContent='頭目已擊破，通道已開啟。';
    if(event==='room')el('cue').textContent=game.room?.teleporter?'站上發光的傳送門，前往下一區。':'';
    if(event==='equip'||event==='magnet'||event==='start'||event==='weapons')populateWeapons();
    if(event==='weapons')hud();
  }
  const game=new RockGame(levels,notify,saved), held=new Map(), pending=new Set(), taps=new Map();
  const autoplay=new RockAutoPlayer(game);
  let auto=false,autoTimer=0,autoResume=false,parkedPilot=null;
  // The save unlocks weapons and manual stages. This cursor tracks this run's victories.
  const scope=el('auto-scope');
  let clearedThisRun=null, selectedStage=null, missions=ROCK_MISSIONS;
  bindTestMode(game,screen);
  const padButtons=[...pad.querySelectorAll('[data-key]')];
  const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',
    Space:'jump',KeyZ:'jump',KeyK:'jump',KeyX:'fire',KeyJ:'fire',KeyE:'next',KeyQ:'prev',ShiftLeft:'next',ShiftRight:'next'};
  function releaseAll(){held.clear();pending.clear();taps.clear();for(const b of padButtons)b.classList.remove('held');}
  function press(id,key){if(held.has(id))return;if(key==='next'||key==='prev'){game.cycleWeapon(key==='next'?1:-1);return;}
    if(key==='left')taps.delete('right');if(key==='right')taps.delete('left');held.set(id,key);pending.add(key);}
  function input(){
    const keys=new Set(held.values());for(const key of pending)keys.add(key);
    for(const [key,left] of taps){keys.add(key);if(left>1)taps.set(key,left-1);else taps.delete(key);}
    const state={left:keys.has('left'),right:keys.has('right'),up:keys.has('up'),down:keys.has('down'),
      fire:keys.has('fire'),jump:keys.has('jump'),jumpPressed:pending.has('jump')};pending.clear();return state;
  }
  function openMenu(){if(auto)setAuto(false);planRoute(null);parkedPilot=null;releaseAll();game.mode='menu';sync();}
  function start(id,chosen=false){if(!view)return;
    if(!auto||chosen){planRoute(id);parkedPilot=null;if(auto)clearedThisRun=0;}
    unlock();releaseAll();clearTimeout(autoTimer);if(!game.start(id))return;autoplay.reset(auto);nextNote=.15;beat=0;sync();wake();}
  function togglePause(){
    if(game.mode==='paused'){game.mode='play';releaseAll();sync();wake();}
    else if(game.mode==='play'){game.mode='paused';releaseAll();sync();}
  }
  // --- auto play ----------------------------------------------------------
  function planRoute(stage){
    selectedStage=stage;
    clearedThisRun=null;
    if(scope.value==='single')missions=[stage||ROCK_MASTERS[0]];
    else if(!stage)missions=ROCK_MISSIONS;
    else if(ROCK_MASTERS.includes(stage)){
      const first=ROCK_MASTERS.indexOf(stage);
      missions=ROCK_MASTERS.slice(first).concat(ROCK_MASTERS.slice(0,first));
    }else missions=ROCK_MISSIONS.slice(ROCK_MISSIONS.indexOf(stage));
  }
  function needsMagnet(id){return (id==='wily1'||id==='wily4') && !game.weapons().includes('magnet');}
  function autoStage(){
    const next=missions[clearedThisRun??0];
    return missions===ROCK_MISSIONS && next==='wily1' && !game.progress.magnet?'elec':next;
  }
  function autoAdvance(){
    if(!auto||!view||document.hidden)return;
    if(game.mode==='paused'){if(autoResume){autoResume=false;togglePause();}return;}
    const next=autoStage();
    if(!next || game.mode==='ending'){setAuto(false);return;}
    if(['title','clear','over'].includes(game.mode))start(next);
  }
  function queueAuto(delay){
    if(!auto)return;
    clearTimeout(autoTimer);autoTimer=setTimeout(autoAdvance,delay);
  }
  function setAuto(on){
    auto=!!on;el('autoplay').checked=auto;releaseAll();clearTimeout(autoTimer);
    autoResume=false;
    if(!auto){
      parkedPilot={tiles:game.tiles,elapsed:game.elapsed};
      if(game.mode==='clear')el('resume').textContent=clearActionLabel();
      renderRoute();if(game.mode==='play')screen.focus({preventScroll:true});return;
    }
    if(game.mode==='menu'){renderRoute();return;}
    if(game.mode==='ending')planRoute(null);
    if(clearedThisRun===null || !autoStage()){
      if(game.mode==='clear'){
        planRoute(game.level.id);
        clearedThisRun=scope.value==='series' ? 1 : 0;
      }else clearedThisRun=0;
    }
    if(parkedPilot && parkedPilot.tiles===game.tiles && parkedPilot.elapsed===game.elapsed)autoplay.selectRoute();
    else autoplay.reset(game.elapsed===0 && game.roomIndex===game.level?.spawn.room);
    parkedPilot=null;
    if(!view)return;
    if(['title','menu','clear','over','ending'].includes(game.mode))start(autoStage());
    else if(game.mode==='paused')togglePause();
    renderRoute();wake();
  }
  scope.addEventListener('change',()=>{
    const inStage=game.level && !['title','menu'].includes(game.mode);
    planRoute(inStage?game.level.id:null);
    if(auto){
      clearedThisRun=['clear','ending'].includes(game.mode)?1:0;
      if(!autoStage())setAuto(false);
    }
    renderRoute();
    if(game.mode==='clear')el('resume').textContent=clearActionLabel();
    if(game.mode==='play')screen.focus({preventScroll:true});
  });
  el('autoplay').checked=false;
  el('autoplay').addEventListener('change',e=>setAuto(e.target.checked));
  el('invincible').addEventListener('change',()=>{if(auto)autoplay.selectRoute();renderRoute();});
  function populateWeapons(){
    const sel=el('weapons');sel.replaceChildren();
    for(const id of game.weapons()){const opt=new Option(ROCK_WEAPONS[id][0]+'　'+ROCK_WEAPONS[id][1],id);sel.add(opt);}
    sel.value=game.weapon;
  }
  function clearActionLabel(){
    const next=autoStage();
    if(auto&&next)return '挑戰'+ROCK_META[next][0];
    return scope.value==='series'&&game.level.id.startsWith('wily')?'前往下一區':'返回選關';
  }
  function menu(){
    const stages=el('stages');stages.replaceChildren();el('count').textContent=game.progress.cleared.length+' / 6';
    for(const id of ROCK_MISSIONS){
      const b=document.createElement('button');b.type='button';b.dataset.stage=id;
      b.disabled=!game.unlocked(id)||!levels.some(l=>l.id===id);
      if(ROCK_MASTERS.includes(id)){
        const im=new Image();im.src=portraitPath(id);im.alt='';b.append(im);
      }
      const copy=document.createElement('span');copy.textContent=ROCK_META[id][0];const small=document.createElement('small');
      small.textContent=game.progress.cleared.includes(id)?'已擊破':b.disabled?'尚未開放':ROCK_META[id][1];copy.append(small);b.append(copy);
      b.addEventListener('click',()=>start(id,true));stages.append(b);
    }
  }
  const routeStops=ROCK_MASTERS.map((id,index)=>{
    const stop=document.createElement('li'),number=document.createElement('span');
    number.className='stop-number';number.textContent=index+1;
    const portrait=new Image();portrait.src=portraitPath(id);portrait.alt='';
    const name=document.createElement('span');name.className='stop-name';name.textContent=ROCK_META[id][0];
    const gear=document.createElement('small');
    const label=document.createElement('span');label.append(name,gear);
    stop.append(number,portrait,label);el('route-stops').append(stop);
    return stop;
  });
  function renderRoute(){
    const count=clearedThisRun??0, next=autoStage();
    const single=scope.value==='single', fortress=selectedStage?.startsWith('wily');
    const list=el('route-stops');
    list.hidden=single || !!fortress;
    el('route-title').textContent=single?'單關自動遊玩':fortress?'威利城自動續關':'自動遊玩路線';
    let status;
    if(single || fortress){
      const cleared=game.mode==='ending'||game.mode==='clear'&&(single||!next);
      const route=missions.map(id=>ROCK_META[id][0]).join(' → ');
      const detail=cleared?(single?'本關完成':'全城堡完成'):single?'通關後停止':(game.mode==='clear'?'下一關 ':'目前 ')+ROCK_META[next][0];
      status=route+' · '+detail;
      if(!cleared&&needsMagnet(next))status+=' · 本區自動路線需先在電力人關卡取得磁力光束';
    }else{
      const order=missions.filter(id=>ROCK_MASTERS.includes(id));
      const available=new Set(game.weapons());
      for(const [position,id] of order.entries()){
        const index=ROCK_MASTERS.indexOf(id),stop=routeStops[index];
        if(list.children[position]!==stop)list.insertBefore(stop,list.children[position]||null);
        const current=!['title','menu','clear','ending'].includes(game.mode)&&position===count&&id===game.level?.id;
        const done=position<count;
        stop.dataset.state=done?'done':current?'current':'pending';
        if(current)stop.setAttribute('aria-current','step');else stop.removeAttribute('aria-current');
        const weakness=ROCK_WEAKNESS[id], gear=available.has(weakness)?weakness:'buster';
        stop.querySelector('small').textContent=ROCK_WEAPONS[gear][1];
        stop.title='弱點武器：'+ROCK_WEAPONS[weakness][1];
        stop.setAttribute('aria-label',`第 ${position+1} 站，${ROCK_META[id][0]}，${stop.title}，${done?'已擊破':current?'挑戰中':'待挑戰'}`);
        available.add(id);
      }
      status=selectedStage?'依序挑戰六大頭目':'擊破六大頭目後進入威利城';
      if(clearedThisRun!==null){
        const detail=!next?(selectedStage?'六大頭目完成':'全關卡完成'):next==='elec'&&count===6?'回收磁力光束':(game.mode==='clear'?'下一關 ':'挑戰')+ROCK_META[next][0];
        status=`已擊破 ${Math.min(count,6)}/6 · ${detail}`;
      }
    }
    if(el('route-status').textContent!==status)el('route-status').textContent=status;
  }
  let hudKey='';
  function energyMeter(id,value){
    el(id).textContent=value===Infinity?'∞':value+' / 28';
    el(id+'-fill').style.width=(value===Infinity?100:value/28*100)+'%';
  }
  function hud(){
    if(!game.level)return;
    const health=game.invincible?Infinity:game.player.hp,room=game.roomIndex+1;
    const weapon=game.weapon,ammo=game.weaponEnergy(weapon);
    const key=[room,health,weapon,ammo,game.lives].join('/');if(key===hudKey)return;hudKey=key;
    energyMeter('health',health);
    energyMeter('energy',ammo);
    el('lives').textContent=String(game.lives).padStart(2,'0');el('room').textContent=room+' / '+game.level.rooms.length;
  }
  function sync(){
    const mode=game.mode,signature=mode+'/'+(game.level?.id||'');
    if(signature===last)return;last=signature;hudKey='';
    if((mode==='clear'||mode==='ending') && clearedThisRun!==null && game.level.id===missions[clearedThisRun])clearedThisRun++;
    renderRoute();
    const playing=!['title','menu'].includes(mode),modal=['paused','over','clear','ending'].includes(mode);
    el('title').hidden=mode!=='title';el('menu').hidden=mode!=='menu';el('arena').hidden=!playing;
    el('avatar-row').hidden=playing;pad.hidden=!playing;el('pause').hidden=!['play','paused'].includes(mode);
    el('pause').textContent=mode==='paused'?'繼續':'暫停';
    el('overlay').hidden=!modal;el('rail-title').textContent=playing?ROCK_META[game.level.id][0]+'　／　'+ROCK_META[game.level.id][4]:'洛克人';
    if(mode==='menu')menu();
    if(playing){
      el('mission-en').textContent=ROCK_META[game.level.id][1];el('mission').textContent=ROCK_META[game.level.id][0];hud();
      for(const b of padButtons)b.disabled=mode!=='play';el('weapons').disabled=mode!=='play';
    }
    if(modal){
      releaseAll();const clear=mode==='clear',end=mode==='ending';
      el('message').textContent=mode==='paused'?'遊戲暫停':mode==='over'?'任務失敗':end?'威利博士投降了！':'任務完成';
      el('detail').textContent=clear?(ROCK_MASTERS.includes(game.level.id)?'擊破'+ROCK_BOSSES[game.level.id]+'，取得'+ROCK_WEAPONS[game.level.id][1]+'。':'威利城下一區已開放。'):
        end?'喵布布與夥伴讓城市恢復了和平。':mode==='over'?'可以重新挑戰本關。':'準備好就繼續出發。';
      el('resume').textContent=mode==='paused'?'繼續遊戲':mode==='over'?'重新挑戰':clear?clearActionLabel():'返回選關';
      el('return').hidden=clear&&!game.level.id.startsWith('wily')||end;
      el('resume').focus({preventScroll:true});
      if(auto){
        if(mode==='ending'||(mode==='clear' && !autoStage())||(mode==='over' && needsMagnet(game.level.id)))setAuto(false);
        else if(mode==='clear'||mode==='over')queueAuto(1500);
      }
    }else if(mode==='play')screen.focus({preventScroll:true});
    if(auto&&mode==='title')queueAuto(800);
  }
  function frame(now){raf=0;if(document.hidden)return;const dt=previous?Math.min(.08,(now-previous)/1000):0;previous=now;acc+=dt;
    while(acc>=1/120){game.step(1/120,auto?autoplay.step(1/120):input());if(game.mode==='play')music(1/120);acc-=1/120;}
    if(auto && game.mode==='play' && game.level.id==='elec' && missions===ROCK_MISSIONS && missions[clearedThisRun]==='wily1' && game.progress.magnet){
      start('wily1');return;
    }
    sync();hud();if(game.room&&view)view.draw(game);
    if(['play','death'].includes(game.mode))raf=requestAnimationFrame(frame);
  }
  function wake(){if(!raf&&!document.hidden){previous=0;acc=0;raf=requestAnimationFrame(frame);}}
  function pauseOnBlur(){releaseAll();if(game.mode==='play'){autoResume=auto;togglePause();}if(raf)cancelAnimationFrame(raf);raf=0;}
  window.addEventListener('blur',pauseOnBlur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseOnBlur();else{wake();if(auto&&(autoResume||['over','clear'].includes(game.mode)))queueAuto(400);}});
  window.addEventListener('focus',()=>{if(game.mode==='death')wake();if(auto&&autoResume&&game.mode==='paused')queueAuto(400);});
  el('play').addEventListener('click',()=>requested&&game.unlocked(requested)?start(requested):openMenu());
  el('pause').addEventListener('click',togglePause);el('return').addEventListener('click',openMenu);
  el('resume').addEventListener('click',()=>{if(game.mode==='paused')togglePause();else if(game.mode==='over')start(game.level.id);
    else if(game.mode==='clear'&&auto)autoAdvance();
    else if(game.mode==='clear'&&scope.value==='series'&&game.level.id.startsWith('wily'))start('wily'+(Number(game.level.id.slice(4))+1));else openMenu();});
  el('weapons').addEventListener('change',e=>{game.changeWeapon(e.target.value);if(game.mode==='play')screen.focus({preventScroll:true});hud();});
  function audioLabel(){el('audio').textContent=soundOn?'音效開啟':'音效關閉';el('audio').setAttribute('aria-pressed',String(soundOn));}
  el('audio').addEventListener('click',()=>{soundOn=!soundOn;audioLabel();try{localStorage.setItem('miabubu.rockman.audio',soundOn?'on':'off');}catch{}
    unlock();if(game.mode==='play')screen.focus({preventScroll:true});});
  const cab=el('cab'),instructions=el('instructions');
  if(!document.fullscreenEnabled)el('full').hidden=true;
  el('full').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else{cab.append(instructions);await cab.requestFullscreen();}}catch{if(!document.fullscreenElement)cab.after(instructions);}});
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement && instructions.parentElement===cab)cab.after(instructions);
    el('full').textContent=document.fullscreenElement?'離開全螢幕':'全螢幕';
  });
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;
    if(e.key==='Escape'&&['play','paused'].includes(game.mode)){e.preventDefault();if(!e.repeat)togglePause();return;}
    if(game.mode!=='play'||e.target.closest?.('button,a')&&['Enter',' '].includes(e.key))return;
    const code=e.code||e.key, key=map[code]||map[e.key]||map[e.key===' '?'Space':'Key'+e.key.toUpperCase()];if(!key)return;
    e.preventDefault();if(!e.repeat)press('k:'+code,key);
  },true);
  window.addEventListener('keyup',e=>held.delete('k:'+(e.code||e.key)),true);
  screen.addEventListener('pointerdown',()=>screen.focus({preventScroll:true}));
  padButtons.forEach(b=>{
    const key=b.dataset.key==='switch'?'next':b.dataset.key;
    b.addEventListener('pointerdown',e=>{if(game.mode!=='play'||e.button!==0)return;e.preventDefault();screen.focus({preventScroll:true});
      b.setPointerCapture(e.pointerId);press(e.pointerId,key);b.classList.add('held');if(['left','right','up','down'].includes(key))taps.set(key,14);});
    function release(e){held.delete(e.pointerId);b.classList.remove('held');if(e.type==='pointercancel')taps.delete(key);}
    for(const name of ['pointerup','lostpointercapture','pointercancel'])b.addEventListener(name,release);
    b.addEventListener('click',e=>{if(e.detail||game.mode!=='play')return;if(key==='next')game.cycleWeapon();else{pending.add(key);taps.set(key,14);}});
    b.addEventListener('contextmenu',e=>e.preventDefault());
  });
  const catalogue=ArcadeCharacters;
  for(const entry of catalogue.list)el('avatar').add(new Option(entry.name,entry.id));
  async function stageArt(style){
    const rooms=levels.filter(stage=>stage.background).map(stage=>[stage.background,style==='new'?'assets/new/'+stage.id+'-rooms.png':stage.background]);
    for(const name of ['cut-block','guts-block','cut-gate','ice-platform']){
      const path='level-data/'+name+'.png';rooms.push([path,path]);
    }
    return new Map(await Promise.all(rooms.map(async([key,path])=>[key,await artwork.image(path)])));
  }
  let loadToken=0;
  async function equipAvatar(entry){
    const token=++loadToken;el('play').disabled=true;el('avatar').value=entry.id;el('portrait').src='../'+entry.portrait;
    try{
      const style=artwork.style,folder=style==='new'?'assets/new/':'assets/';
      const [hero,sprites,art]=await Promise.all([artwork.image('../'+entry.rockman),artwork.image(folder+'robots.png'),stageArt(style)]);
      if(token!==loadToken)return;
      view=new RockView(screen,sprites,hero,art,style);artwork.save();
      routeStops.forEach((stop,i)=>{stop.querySelector('img').src=portraitPath(ROCK_MASTERS[i]);});
      if(game.mode==='menu')menu();
      if(game.room)view.draw(game);
      el('play').disabled=false;
      el('play').textContent=requested&&game.unlocked(requested)?'挑戰'+ROCK_META[requested][0]:'選擇關卡';
      if(auto&&game.mode==='title')autoAdvance();
    }catch{if(token===loadToken)el('play').textContent='角色圖片尚未載入';}
  }
  artwork.control.addEventListener('change',async()=>{await equipAvatar(catalogue.selected('rockman'));if(game.mode==='play')screen.focus({preventScroll:true});});
  el('avatar').addEventListener('change',e=>equipAvatar(catalogue.select(e.target.value,'rockman')));
  audioLabel();sync();equipAvatar(catalogue.selected('rockman'));
})();
