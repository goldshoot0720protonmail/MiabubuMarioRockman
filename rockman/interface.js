'use strict';
(() => {
  const el=id=>document.getElementById(id),screen=el('screen'),pad=el('pad');
  const levels=window.ROCK_LEVELS;
  const artwork=new ArcadeArtwork();
  const portraitPath=id=>'assets/new/'+id+'.png';
  const shortcut=new URLSearchParams(location.search).get('stage');
  const requested=levels.some(l=>l.id===shortcut)?shortcut:null;
  const store='miabubu.rockman.v1';
  let saved={},soundOn=true,context,view,lastMode,lastLevel,nextNote=0,beat=0;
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
  const game=new RockGame(levels,notify,saved);
  const autoplay=new RockAutoPlayer(game);
  let auto=false,parkedPilot=null;
  let opening=true;
  const story=bindArcadeStory(screen,256,120,()=>auto,
    (c,page,t)=>RockStory.paint(c,view,game.level.id,page.scene,t));
  function tell(pages,after){
    loop.stop();controls.clear();game.mode='story';sync();
    story.play(pages,()=>{
      game.mode=after;sync();
      if(after==='play')loop.wake();
    });
  }
  // The save unlocks weapons and manual stages. This cursor tracks this run's victories.
  const scope=el('auto-scope');
  let clearedThisRun=null, selectedStage=null, missions=ROCK_MISSIONS;
  bindTestMode(game,screen);
  const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',
    Space:'jump',KeyZ:'jump',KeyK:'jump',KeyX:'fire',KeyJ:'fire',KeyE:'next',KeyQ:'prev',ShiftLeft:'next',ShiftRight:'next'};
  const controls=bindArcadeInput({
    game,screen,keys:map,tapFrames:14,
    commands:{next:()=>game.cycleWeapon(1),prev:()=>game.cycleWeapon(-1)}
  });
  function openMenu(){if(auto)setAuto(false);planRoute(null);parkedPilot=null;controls.clear();loop.stop();game.mode='menu';sync();}
  function start(id,chosen=false){if(!view)return;
    if(!auto||chosen){planRoute(id);parkedPilot=null;if(auto)clearedThisRun=0;}
    unlock();controls.clear();activity.cancel();if(!game.start(id))return;autoplay.reset(auto);nextNote=.15;beat=0;
    tell(RockStory.start(id,opening),'play');opening=false;
  }
  function togglePause(){
    activity.cancel();
    if(game.mode==='paused'){game.mode='play';controls.clear();sync();loop.wake();}
    else if(game.mode==='play'){game.mode='paused';controls.clear();loop.stop();sync();}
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
    if(game.mode==='paused'){togglePause();return;}
    const next=autoStage();
    if(!next || game.mode==='ending'){setAuto(false);return;}
    if(['title','clear','over'].includes(game.mode))start(next);
  }
  function setAuto(on){
    auto=!!on;el('autoplay').checked=auto;controls.clear();activity.cancel();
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
    renderRoute();loop.wake();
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
  // 頭目和城堡的欄數不同，按畫面上的實際位置選關。
  window.addEventListener('keydown',event=>{
    if(game.mode!=='menu'||el('preferences').open||event.metaKey||event.ctrlKey||event.altKey)return;
    const stages=el('stages'),current=document.activeElement;
    if(!stages.contains(current)&&!event.__arcadeRaw)return;
    const code=event.code||event.key;
    if(code==='Escape' && !document.fullscreenElement){
      event.preventDefault();
      if(!event.repeat)el('to-title').click();
      return;
    }
    const direction=map[code];
    if(!['left','right','up','down'].includes(direction))return;
    event.preventDefault();
    const items=[...stages.querySelectorAll('button:enabled')];
    const index=items.indexOf(current);
    let next;
    if(index<0)next=items[0];
    else if(direction==='left'||direction==='right'){
      const neighbor=items[index+(direction==='left'?-1:1)];
      if(neighbor?.offsetTop===current.offsetTop)next=neighbor;
    }else{
      const sign=direction==='up'?-1:1;
      const center=b=>b.offsetLeft+b.offsetWidth/2;
      const x=center(current),distance=b=>Math.abs(center(b)-x);
      next=items.filter(b=>sign*(b.offsetTop-current.offsetTop)>0)
        .sort((a,b)=>sign*(a.offsetTop-b.offsetTop)||distance(a)-distance(b))[0];
    }
    next?.focus();
  });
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
  const fraction=(n,total)=>n===Infinity?'∞':n+' / '+total;
  const showHealth=ArcadeUI.bindReadout('health',fraction);
  const showEnergy=ArcadeUI.bindReadout('energy',fraction);
  const showRoom=ArcadeUI.bindReadout('room',fraction);
  const showLives=ArcadeUI.bindReadout('lives',n=>String(n).padStart(2,'0'));
  function hud(){
    if(!game.level)return;
    showHealth(game.invincible?Infinity:game.player.hp,28);
    showEnergy(game.weaponEnergy(game.weapon),28);
    showRoom(game.roomIndex+1,game.level.rooms.length);
    showLives(game.lives);
  }
  function sync(){
    const mode=game.mode;
    if(mode===lastMode && game.level===lastLevel)return;
    lastMode=mode;lastLevel=game.level;
    if((mode==='clear'||mode==='ending') && clearedThisRun!==null && game.level.id===missions[clearedThisRun])clearedThisRun++;
    renderRoute();
    const playing=!['title','menu'].includes(mode),modal=['paused','over','clear','ending'].includes(mode);
    el('title').hidden=mode!=='title';el('menu').hidden=mode!=='menu';el('arena').hidden=!playing;
    ArcadeUI.setPlaying(playing);
    pad.hidden=!playing;el('pause').hidden=!['play','paused'].includes(mode);
    const pause=el('pause');
    pause.title=mode==='paused'?'繼續遊戲':'暫停遊戲';
    pause.setAttribute('aria-label',pause.title);
    pause.querySelector('use').setAttribute('href',mode==='paused'?'#i-play':'#i-pause');
    el('overlay').hidden=!modal;
    el('rail-title').textContent=playing?ROCK_META[game.level.id][0]:'洛克人';
    el('rail-zone').textContent=playing?'／　'+ROCK_META[game.level.id][4]:'';
    if(mode==='menu'){
      menu();
      const choices=el('stages').querySelectorAll('button:enabled');
      const last=[...choices].find(button=>button.dataset.stage===game.level?.id);
      (last||choices[0])?.focus({preventScroll:true});
    }
    if(playing){
      el('mission-en').textContent=ROCK_META[game.level.id][1];el('mission').textContent=ROCK_META[game.level.id][0];hud();
      controls.setEnabled(mode==='play');el('weapons').disabled=mode!=='play';
    }
    if(modal){
      controls.clear();const clear=mode==='clear',end=mode==='ending';
      el('message').textContent=mode==='paused'?'遊戲暫停':mode==='over'?'任務失敗':end?'威利博士投降了！':'任務完成';
      el('detail').textContent=clear?(ROCK_MASTERS.includes(game.level.id)?'擊破'+ROCK_BOSSES[game.level.id]+'，取得'+ROCK_WEAPONS[game.level.id][1]+'。':'威利城下一區已開放。'):
        end?'喵布布與夥伴讓城市恢復了和平。':mode==='over'?'可以重新挑戰本關。':'準備好就繼續出發。';
      el('resume').textContent=mode==='paused'?'繼續遊戲':mode==='over'?'重新挑戰':clear?clearActionLabel():'返回選關';
      el('return').hidden=clear&&!game.level.id.startsWith('wily')||end;
      el('resume').focus({preventScroll:true});
      if(auto){
        if(mode==='ending'||(mode==='clear' && !autoStage())||(mode==='over' && needsMagnet(game.level.id)))setAuto(false);
        else if(mode==='clear'||mode==='over')activity.queue(1500);
      }
    }else if(mode==='play')screen.focus({preventScroll:true});
    if(auto&&mode==='title')activity.queue(800);
  }
  const loop=createArcadeLoop({
    running:()=>game.mode==='play'||game.mode==='death',
    step(dt){
      game.step(dt,auto?autoplay.step(dt):controls.read());
      if(game.mode==='play')music(dt);
    },
    draw(){
      if(game.mode==='clear'||game.mode==='ending'){
        tell(RockStory.clear(game.level.id),game.mode);return;
      }
      if(auto && game.mode==='play' && game.level.id==='elec' && missions===ROCK_MISSIONS && missions[clearedThisRun]==='wily1' && game.progress.magnet){
        start('wily1');return;
      }
      sync();hud();
      if(game.room&&view)view.draw(game);
    }
  });
  const activity=bindArcadeActivity({
    loop,advance:autoAdvance,
    suspend(){
      if(game.mode!=='play'){controls.clear();return;}
      togglePause();
      if(auto)activity.queue();
    }
  });
  el('play').addEventListener('click',()=>requested&&game.unlocked(requested)?start(requested):openMenu());
  el('to-title').addEventListener('click',()=>{
    if(auto)setAuto(false);
    opening=true;game.mode='title';sync();el('play').focus({preventScroll:true});
  });
  el('pause').addEventListener('click',togglePause);el('return').addEventListener('click',openMenu);
  el('resume').addEventListener('click',()=>{if(game.mode==='paused')togglePause();else if(game.mode==='over')start(game.level.id);
    else if(game.mode==='clear'&&auto)autoAdvance();
    else if(game.mode==='clear'&&scope.value==='series'&&game.level.id.startsWith('wily'))start('wily'+(Number(game.level.id.slice(4))+1));else openMenu();});
  el('weapons').addEventListener('change',e=>{game.changeWeapon(e.target.value);if(game.mode==='play')screen.focus({preventScroll:true});hud();});
  function audioLabel(){
    const audio=el('audio');
    audio.querySelector('span').textContent=soundOn?'音效開啟':'音效關閉';
    audio.querySelector('use').setAttribute('href',soundOn?'#i-sound':'#i-mute');
    audio.setAttribute('aria-pressed',String(soundOn));
  }
  el('audio').addEventListener('click',()=>{soundOn=!soundOn;audioLabel();try{localStorage.setItem('miabubu.rockman.audio',soundOn?'on':'off');}catch{}
    unlock();if(game.mode==='play')screen.focus({preventScroll:true});});
  const catalogue=ArcadeCharacters;
  async function stageArt(){
    const paths=levels.map(stage=>stage.background);
    paths.push('assets/new/fc1.png');
    for(const name of ['cut-block','guts-block','cut-gate','ice-platform'])paths.push('level-data/'+name+'.png');
    return new Map(await Promise.all(paths.map(async path=>[path,await artwork.image(path)])));
  }
  let loadToken=0;
  async function equipAvatar(entry){
    const token=++loadToken;el('play').disabled=true;
    try{
      const [hero,sprites,art]=await Promise.all([artwork.image('../'+entry.rockman),artwork.image('assets/new/robots.png'),stageArt()]);
      if(token!==loadToken)return;
      view=new RockView(screen,sprites,hero,art);
      el('play').disabled=false;
      el('play').querySelector('span').textContent=requested&&game.unlocked(requested)?'挑戰'+ROCK_META[requested][0]:'選擇關卡';
      if(auto&&game.mode==='title')activity.queue(0);
    }catch{if(token===loadToken)el('play').querySelector('span').textContent='角色圖片尚未載入';}
  }
  el('avatar').addEventListener('change',e=>equipAvatar(catalogue.select(e.target.value,'rockman')));
  audioLabel();sync();equipAvatar(catalogue.selected('rockman'));
})();
