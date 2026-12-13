'use strict';
(async()=>{
  const $=id=>document.getElementById(id);
  const cab=$('cab'),screen=$('screen'),settings=$('preferences'),menu=$('menu');
  const sound=new RingSound();
  const g=new RingGame(event=>sound.cue(event));
  const storageKey='miabubu.rockman.'+RingId+'.v1';
  let data={};
  try{data=JSON.parse(localStorage.getItem(storageKey))||{};}catch{}
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(data));}catch{}};
  const wins=()=>RingZones.filter(z=>data[z.id]?.clear).map(z=>z.index);
  const needsIntro=()=>RingX&&!data.intro?.clear&&!wins().length;
  const open=z=>ringOpen(z,wins());
  const first=()=>RingOrder.find(z=>!data[z.id]?.clear&&open(z)) || RingOrder[0];
  const query=new URLSearchParams(location.search);
  const direct=!needsIntro()&&RingZones.find(z=>open(z)&&z.id===query.get('stage'));
  let lobby;
  g.zero=RingId==='X4'&&!!data.zero;
  let view,automatic=false,advanceTimer,pending=false,series=[],resumeAfterSettings=false,loadingToken=0;
  let opening=true,midpoint=false;
  const script=RingX?RingXStory:RingStory;
  const story=bindArcadeStory(screen,320,120,()=>automatic,
    (c,page,t)=>script.paint(c,view.art,g.zone,RingX?page:page.scene,t));
  function tell(pages,after){
    loop.stop();controls.clear();controls.setEnabled(false);
    g.mode='story';$('pause').hidden=true;$('overlay').hidden=true;
    $('power').disabled=true;
    story.play(pages,()=>{
      $('power').disabled=false;
      after();
    });
  }
  const controls=bindArcadeInput({game:g,screen,tapFrames:13,shortMoveFrames:7,keys:{
    ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',
    KeyC:'run',KeyZ:'jump',Space:'jump',KeyK:'jump',KeyX:'fire',KeyJ:'fire',ShiftLeft:'next',ShiftRight:'next',KeyE:'next',KeyQ:'prev'
  },commands:{next:()=>switchPower(1),prev:()=>switchPower(-1)}});
  const powerLabel=()=>g.zero&&!g.power?'光弧連斬':RingPowers[g.power];
  function switchPower(delta){
    g.select(delta);
    $('power').querySelector('span').textContent=powerLabel();
    controls.focus();
  }
  function password(){
    $('current').textContent=ringPassword(wins());
    $('error').textContent='';$('pass').value='';
    $('restore').showModal();$('pass').focus();
  }
  $('restore').querySelector('.close').onclick=()=>$('restore').close();
  $('codes').onsubmit=e=>{
    e.preventDefault();
    const stages=readPassword($('pass').value);
    if(!stages){$('error').textContent='這組密碼無效，請確認篇章與字碼。';return;}
    for(const index of stages){
      const id=RingZones[index].id;
      data[id]={...data[id],clear:true};
    }
    save();$('restore').close();lobby.show(needsIntro()?'title':'stages');
  };
  function queue(zone){
    if($('scope').value!=='series')return [];
    const offset=RingOrder.indexOf(zone);
    const replay=wins().length===RingOrder.length;
    if(zone.intro)return RingOrder.filter(z=>!data[z.id]?.clear||replay);
    // Continue in the recommended order, wrapping to unfinished guardians before the gate.
    const pending=RingOrder.slice(offset+1);
    if(offset<8)pending.splice(7-offset,0,...RingOrder.slice(0,offset));
    return pending.filter(z=>!data[z.id]?.clear||replay);
  }
  function updateAuto(on){
    automatic=on;
    $('pilot').setAttribute('aria-pressed',String(on));
    controls.clear();
  }
  function start(z,auto,continuing=false){
    if(!view||!open(z)||!g.start(z.index,wins()))return;
    cancelAdvance();
    if(!continuing)series=auto?queue(z):[];
    $('pilot').disabled=false;
    sound.unlock();sound.beat=0;
    updateAuto(auto);
    $('zoneName').textContent=z.intro?'序關　'+z.name:z.name;
    $('leave').title=needsIntro()?'回到標題':'返回選關';
    $('leave').setAttribute('aria-label',$('leave').title);
    $('attack').textContent=g.zero?'斬擊':'射擊';
    $('attackHint').textContent=g.zero?'連斬':'連射';
    $('power').querySelector('span').textContent=powerLabel();
    cab.classList.add('playing');
    menu.hidden=true;$('arena').hidden=false;document.querySelector('.running').hidden=false;
    cab.scrollTop=0;window.scrollTo(0,0);
    midpoint=false;
    tell(script.start(z,opening,g.zero),run);
    opening=false;
  }
  function run(){
    g.mode='play';$('pilot').disabled=false;
    $('overlay').hidden=true;$('pause').hidden=false;
    controls.clear();controls.setEnabled(true);controls.focus();
    view.draw(g);loop.wake();
  }
  function toMenu(){
    story.stop();$('power').disabled=false;
    cancelAdvance();loop.stop();controls.clear();controls.setEnabled(false);
    const target=g.mode==='clear'||g.zone.intro?first():g.zone;
    g.mode='menu';updateAuto(false);
    $('arena').hidden=true;$('pause').hidden=true;$('overlay').hidden=true;
    document.querySelector('.running').hidden=true;
    cab.classList.remove('playing');menu.hidden=false;
    lobby.show(needsIntro()?'title':'stages',target);
  }
  function overlay(){
    controls.clear();controls.setEnabled(false);loop.stop();
    const z=g.zone;
    $('pilot').disabled=g.mode!=='paused';
    if(g.mode==='clear'){
      const prev=data[z.id];
      data[z.id]={clear:true,stars:Math.max(prev?.stars||0,g.stars.size),best:Math.min(prev?.best||Infinity,g.time)};
      save();
      const openedGate=!z.intro&&z.index<8&&!prev?.clear&&open(RingZones[8]);
      tell(script.clear(z,openedGate,g.zero),()=>{g.mode='clear';showResult();});
      return;
    }
    showResult();
  }
  function showResult(){
    const z=g.zone;
    let heading,detail,action;
    if(g.mode==='paused'){
      heading='暫停遊戲';detail=z.name+'  ·  '+z.boss+'\n'+(z.weak>=0?'弱點能力  ·  '+RingZones[z.weak].power:RingX?RingEpisode.hint:'閃過守衛連續攻勢，救回星環！');action='繼續遊戲';
    }else if(g.mode==='clear'){
      heading=z.intro?'序關完成！':z.final?RingEpisode.title+'　全破！':'擊敗'+z.boss+'！';
      detail=(z.intro?'八大頭目選關開放':z.final?RingEpisode.ending:z.index>=8?'開放  ·  '+RingZones[z.index+1].name:'獲得能力  ·  '+z.power)+'\n★ '+g.stars.size+' / 3　·　'+g.time.toFixed(1)+' 秒';
      action=z.final?'回到標題':z.intro&&!series.length?'進入選關':'下一關';
    }else{
      heading=g.lives?'再試一次':'挑戰失敗';
      detail=z.name+'  ·  剩餘生命 '+g.lives;
      action=g.lives?'繼續挑戰':'重新開始';
    }
    $('heading').textContent=heading;$('detail').textContent=detail;$('resume').textContent=action;
    $('back').textContent=needsIntro()?'回到標題':'返回選關';
    $('overlay').hidden=false;$('pause').hidden=g.mode!=='paused';
    $('resume').focus({preventScroll:true});
    if(automatic && (g.mode==='lost'||(g.mode==='clear'&&series.length))){
      pending=true;scheduleAdvance();
    }
    if((g.mode==='clear'&&!series.length)||g.mode==='over')updateAuto(false);
  }
  function cancelAdvance(){
    clearTimeout(advanceTimer);pending=false;
  }
  function scheduleAdvance(){
    clearTimeout(advanceTimer);
    if(pending&&document.hasFocus()&&!document.hidden&&!settings.open)
      advanceTimer=setTimeout(advance,1400);
  }
  function advance(){
    cancelAdvance();
    if(g.mode==='paused')run();
    else if(g.mode==='lost'){g.spawn();run();}
    else if(g.mode==='clear'){
      if(g.zone.intro&&!series.length){toMenu();return;}
      if(g.zone.final){opening=true;toMenu();lobby.show('title');return;}
      const next=series.shift()||first();
      start(next,automatic,true);
    }else if(g.mode==='over')start(g.zone,automatic);
  }
  function pause(){
    if(g.mode==='play'){g.mode='paused';overlay();}
    else if(g.mode==='paused')run();
  }
  const loop=createArcadeLoop({
    running:()=>g.mode==='play',
    step:dt=>g.step(dt,automatic?ringPilot(g):controls.read()),
    draw(){
      view.draw(g);
      if(g.mode!=='play')overlay();
      else if(g.zone.intro&&g.savePoint===1&&!midpoint){
        midpoint=true;
        tell(RingXStory.mid(g.zero),run);
      }else sound.tick(g);
    }
  });
  function blur(){
    clearTimeout(advanceTimer);
    if(g.mode==='play')pause();
    controls.clear();
  }
  window.addEventListener('blur',blur);
  window.addEventListener('focus',scheduleAdvance);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();else scheduleAdvance();});
  $('pause').onclick=pause;
  $('leave').onclick=toMenu;$('back').onclick=toMenu;
  $('resume').onclick=advance;
  $('demo').onclick=()=>{
    if(lobby.mode==='players')lobby.actions.role(lobby.active===lobby.buttons[1]);
    start(needsIntro()?RingIntro:lobby.zone,true);
  };
  $('power').onclick=()=>switchPower(1);
  $('pilot').onclick=()=>{
    cancelAdvance();series=[];
    updateAuto(!automatic);
    if(automatic)series=queue(g.zone);
    controls.focus();
  };
  $('scope').onchange=()=>{
    if(automatic&&g.mode==='paused')series=queue(g.zone);
  };
  window.addEventListener('keydown',e=>{
    if(settings.open||$('restore').open||!lobby||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target.closest?.('select,input'))return;
    if(g.mode==='menu'){
      if(e.code==='Enter'||e.code==='Space'){
        if(!e.__arcadeRaw&&e.target.closest?.('button:not(.choice),a'))return;
        e.preventDefault();if(!e.repeat)lobby.confirm();
      }else if(e.code.startsWith('Arrow')){
        e.preventDefault();lobby.move(e.code);
      }else if(e.code==='Escape'&&!e.repeat)lobby.back();
    }else if(e.code==='Escape'&&!$('overlay').hidden)toMenu();
  });
  function audioStatus(){
    $('audio').setAttribute('aria-pressed',String(sound.enabled));
    $('audio').querySelector('use').setAttribute('href',sound.enabled?'#volume':'#mute');
  }
  sound.enabled=data.audio!==false;audioStatus();
  $('audio').onclick=()=>{
    data.audio=sound.enabled=!sound.enabled;save();audioStatus();sound.unlock();sound.cue('select');controls.focus();
  };
  $('music').checked=sound.music=data.music!==false;
  $('music').onchange=()=>{data.music=sound.music=$('music').checked;save();};
  function setInvincible(on){
    g.invincible=on;
    $('invincible').checked=on;
    $('guard').setAttribute('aria-pressed',String(on));
    if(g.mode==='paused')view.draw(g);
  }
  setInvincible(false);
  $('invincible').onchange=()=>setInvincible($('invincible').checked);
  $('guard').onclick=()=>{
    setInvincible(!g.invincible);
    controls.focus();
  };
  $('settings').onclick=()=>{
    clearTimeout(advanceTimer);
    resumeAfterSettings=g.mode==='play';
    if(resumeAfterSettings)pause();
    settings.showModal();
  };
  settings.addEventListener('close',()=>{
    if(resumeAfterSettings&&g.mode==='paused'&&document.hasFocus())run();
    resumeAfterSettings=false;scheduleAdvance();
  });
  function fullStatus(){
    const active=!!document.fullscreenElement||cab.classList.contains('expanded');
    $('full').querySelector('use').setAttribute('href',active?'#shrink':'#expand');
    $('full').title=active?'離開全螢幕':'全螢幕';$('full').setAttribute('aria-label',$('full').title);
  }
  document.addEventListener('fullscreenchange',fullStatus);
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(cab.classList.contains('expanded'))cab.classList.remove('expanded');
      else await cab.requestFullscreen();
    }catch{cab.classList.toggle('expanded');}
    fullStatus();controls.focus();
  };
  async function chooseHero(entry){
    const token=++loadingToken;
    const img=await ringArt('../'+entry.rockman);
    if(token!==loadingToken)return;
    ArcadeCharacters.select(entry.id,'rockman2');
    $('playerName').textContent=entry.name;
    for(const button of $('avatar').children)button.setAttribute('aria-pressed',String(button.title===entry.name));
    view.art.hero=img;
    if(g.mode==='menu')lobby?.draw();
    else view.draw(g);
  }
  const [worlds,guardians,classic,cinema]=await Promise.all([
    ringArt(RingEpisode.world+'.png'),ringArt('guardians'+(RingId==='2'?'':RingId)+'.png'),
    RingId==='2'?ringArt('classic.png'):null,
    RingX||RingEpisode.world.startsWith('fc')?ringArt('story'+RingId+'.png'):null
  ]);
  view=new RingView(screen,{worlds,guardians,classic,story:cinema});
  for(const character of ArcadeCharacters.list){
    const b=document.createElement('button');
    b.type='button';b.title=character.name;
    const portrait=new Image(),src='../'+character.portrait;
    portrait.src=window.ringBundle?.[src]||src;portrait.alt=character.name;b.append(portrait);
    b.onclick=()=>chooseHero(character);
    $('avatar').append(b);
  }
  await chooseHero(ArcadeCharacters.selected('rockman2'));
  lobby=new RingMenu(view.art,data,{
    next:first,wins,password,start:z=>start(z,false),
    begin:()=>needsIntro()?start(RingIntro,false):lobby.show('stages'),
    needsIntro,
    role:zero=>{g.zero=data.zero=zero;save();},
    sound:()=>{sound.unlock();sound.cue('select');}
  });
  $('loading').hidden=true;
  lobby.show(direct?'stages':'title',direct);
})().catch(error=>{
  document.getElementById('loading').textContent='載入失敗，請重新整理。'+error.message;
  console.error(error);
});
