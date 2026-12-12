'use strict';

(() => {
  const el=id=>document.getElementById(id);
  const screen=el('screen'),auto=el('autoplay'),select=el('course'),scope=el('auto-scope');
  const audio=new NinjaMusic(),g=new Ninja.Game(event=>audio.cue(event));
  const coarse=matchMedia('(any-pointer: coarse)');
  const storage='miabubu.ninja2.';
  function read(key,defaultValue){
    try{return localStorage.getItem(storage+key)??defaultValue;}catch{return defaultValue;}
  }
  function save(key,value){
    try{localStorage.setItem(storage+key,value);}catch{}
  }
  let view,high=Number(read('high',0))||0,records=[];
  try{
    const scores=JSON.parse(read('scores','[]'));
    if(Array.isArray(scores))records=scores;
  }catch{}
  let transition=null,practice=false,duo=false,choosing=0;
  const first=ArcadeCharacters.list.indexOf(ArcadeCharacters.selected('ninja'));
  const team=[first,Number(read('second',4))];
  if(!Ninja.cats[team[1]]||team[1]===first)team[1]=first===4?0:4;
  const format=i=>String(i+1).padStart(2,'0')+'　'+Ninja.stages[i].name;
  const score=n=>String(n).padStart(6,'0');
  el('best').textContent=score(high);
  for(const [i,stage] of Ninja.stages.entries())select.add(new Option(format(i),i));
  function showRecord(){
    const best=records[select.selectedIndex];
    el('record').textContent=best?'★ '+score(best):'';
  }
  select.addEventListener('change',showRecord);
  showRecord();

  function mode(two){
    duo=two;
    el('play').setAttribute('aria-pressed',String(!duo));
    el('duo').setAttribute('aria-pressed',String(duo));
    el('cab').classList.toggle('duo',duo);
  }
  function displayTeam(){
    const hero=Ninja.cats[team[0]];
    el('player-name').textContent=hero.name+' · '+hero.skill+'（'+hero.hint+'）';
    el('avatar').querySelectorAll('input')[team[0]].checked=true;
    [...el('fighters').children].forEach((tile,i)=>{
      const number=team[0]===i?1:duo&&team[1]===i?2:0;
      tile.dataset.player=number;
      tile.setAttribute('aria-pressed',String(!!number));
      tile.querySelector('b').textContent=number?number+'P':'';
    });
    el('p2').hidden=!duo;
    for(const [i,id] of ['p1','p2'].entries()){
      const cat=Ninja.cats[team[i]];
      el(id).textContent=(i+1)+'P　'+cat.name+' · '+cat.skill;
      el(id).setAttribute('aria-pressed',String(choosing===i));
    }
  }
  function choose(player,id){
    // 點到另一位玩家的角色時互換，兩邊永遠有不同角色。
    if(team[1-player]===id)team[1-player]=team[player];
    team[player]=id;
    choosing=player;
    ArcadeCharacters.select(ArcadeCharacters.list[team[0]].id,'ninja');
    save('second',team[1]);displayTeam();audio.cue('swap');
  }
  el('avatar').addEventListener('change',event=>{
    choose(0,ArcadeCharacters.list.findIndex(c=>c.id===event.target.value));
  });
  function menu(two){
    if(!view)return;
    audio.unlock();mode(two);choosing=0;
    g.mode='menu';el('title').hidden=true;el('menu').hidden=false;
    displayTeam();audio.cue('bell');
    el('fight').focus({preventScroll:true});
  }
  function enter(){
    if(g.mode==='menu')begin(select.selectedIndex,team.slice(0,duo?2:1),0);
  }
  function menuKey(e){
    const code=e.code;
    if(e.target.closest?.('button,a') && !e.__arcadeRaw && (code==='Enter'||code==='Space'))return false;
    const arrow={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3};
    const wasd={KeyA:-1,KeyD:1,KeyW:-3,KeyS:3};
    if(g.mode==='title'){
      if(code==='Enter'||code==='Space')menu(duo);
      else if(arrow[code]||wasd[code]){
        mode(!duo);el(duo?'duo':'play').focus({preventScroll:true});
      }else return false;
    }else{
      if(code==='Escape')reset();
      else if(code==='Enter'||code==='Space')enter();
      else if(arrow[code]||wasd[code]){
        const i=duo&&wasd[code]?1:0;
        const n=team[i],d=arrow[code]||wasd[code];
        choose(i,Math.abs(d)===3?(n+3)%6:n-n%3+(n%3+d+3)%3);
        el('fight').focus({preventScroll:true});
      }else return false;
    }
    return true;
  }
  const controls=bindNinjaInput(g,screen,menuKey,pause);
  bindTestMode(g,screen);
  el('invincible').addEventListener('change',()=>{if(g.invincible&&['play','pause'].includes(g.mode))practice=true;});
  function soundState(){
    const button=el('sound');
    button.setAttribute('aria-pressed',String(audio.on));
    button.querySelector('use').setAttribute('href',audio.on?'#i-sound':'#i-mute');
    button.querySelector('span').textContent=button.title=audio.on?'音效開啟':'音效關閉';
  }
  audio.on=read('sound','on')==='on';soundState();
  el('sound').addEventListener('click',()=>{
    audio.on=!audio.on;audio.unlock();soundState();
    save('sound',audio.on?'on':'off');if(audio.on)audio.cue('swap');
    controls.focus();
  });
  function modal(title,text,action){
    controls.clear();
    el('messageTitle').textContent=title;el('messageText').textContent=text;
    el('action').textContent=action;
    el('overlay').hidden=false;
    el('action').focus({preventScroll:true});
  }
  function pad(){el('pad').hidden=!coarse.matches || el('arena').hidden;}
  coarse.addEventListener('change',pad);
  function play(){
    audio.unlock();soundState();
    g.mode='play';el('overlay').hidden=true;
    el('pause').hidden=false;
    el('pause').title='暫停遊戲';
    el('pause').setAttribute('aria-label',el('pause').title);
    el('pause').querySelector('use').setAttribute('href','#i-pause');
    pad();controls.clear();controls.focus();loop.wake();
  }
  function begin(index,cats,bank){
    clearTimeout(transition);
    audio.unlock();
    if(bank===0)practice=g.invincible;
    g.start(index,cats,bank);
    el('mission').textContent=el('announce').textContent=format(index);
    el('menu').hidden=el('title').hidden=true;el('arena').hidden=false;
    ArcadeUI.setPlaying(true);
    play();
  }
  function squad(){
    return g.players.map(p=>(p.id+1)+'P '+Ninja.cats[p.cat].name+' · '+Ninja.cats[p.cat].skill).join('　');
  }
  function pause(){
    if(g.mode==='pause'){play();return;}
    if(g.mode!=='play')return;
    g.mode='pause';loop.stop();
    el('pause').title='繼續遊戲';
    el('pause').setAttribute('aria-label',el('pause').title);
    el('pause').querySelector('use').setAttribute('href','#i-play');
    modal('暫停遊戲',squad()+'\n第 '+g.wave+' 波　擊退 '+g.kos+' 名　分數 '+score(g.score),'繼續遊戲');
  }
  function suspend(){
    if(g.mode==='play')pause();
    clearTimeout(transition);
  }
  function reset(){
    clearTimeout(transition);loop.stop();controls.clear();
    g.mode='title';
    el('title').hidden=false;el('menu').hidden=el('arena').hidden=el('overlay').hidden=el('pause').hidden=true;
    auto.checked=false;showRecord();pad();ArcadeUI.setPlaying(false);
    el(duo?'duo':'play').focus({preventScroll:true});
  }
  function advance(){
    clearTimeout(transition);
    const fighters=g.players.map(p=>p.cat);
    if(g.mode==='pause')play();
    else if(g.mode==='over')begin(g.index,fighters,g.bank);
    else if(g.mode==='clear')begin(g.index+1,fighters,g.score);
    else if(g.mode==='ending')begin(0,fighters,0);
  }
  function result(){
    el('pause').hidden=true;
    const won=g.mode!=='over',last=g.mode==='ending';
    if(!practice){
      high=Math.max(high,g.score);save('high',high);el('best').textContent=score(high);
      if(won){
        records[g.index]=Math.max(g.score-g.bank,records[g.index]||0);
        save('scores',JSON.stringify(records));
      }
    }
    const title=last?'天城破曉！':won?g.stage.name+' 過關！':'小隊倒下了';
    const text=(last?'星蝕獅王退散，港都的燈火重新亮起。\n':'')+
      '擊退 '+g.kos+' 名　最高 '+g.bestCombo+' 連擊　分數 '+score(g.score)+(practice?'\n練習模式不列入紀錄':'');
    modal(title,text,last?'從第一關再玩':won?'前往'+Ninja.stages[g.index+1].name:'重試本關');
    if(auto.checked && scope.value==='series' && g.mode==='clear'){
      transition=setTimeout(()=>{if(g.mode==='clear'&&auto.checked&&!document.hidden)advance();},1450);
    }else auto.checked=false;
  }
  const loop=createArcadeLoop({
    running:()=>g.mode==='play',
    step(dt){
      g.step(dt,auto.checked?ninjaPilot(g):controls.read());
      if(g.mode==='play')audio.tick(dt,g);
    },
    draw(){
      view.draw(g);
      const active=squad();
      if(el('active').textContent!==active)el('active').textContent=active;
      if(['clear','over','ending'].includes(g.mode))result();
    }
  });
  el('play').addEventListener('click',()=>menu(false));
  el('duo').addEventListener('click',()=>menu(true));
  for(const id of ['play','duo'])el(id).addEventListener('focus',()=>mode(id==='duo'));
  for(const id of ['p1','p2'])el(id).addEventListener('click',()=>{choosing=id==='p2'?1:0;displayTeam();});
  el('fight').addEventListener('click',enter);
  el('cancel').addEventListener('click',reset);
  el('action').addEventListener('click',advance);
  el('back').addEventListener('click',reset);
  el('pause').addEventListener('click',pause);
  function launchAuto(){
    if(!auto.checked||!view)return;
    if(g.mode==='title')menu(duo);
    if(g.mode==='menu')enter();
  }
  auto.addEventListener('change',()=>{
    if(!auto.checked)clearTimeout(transition);
    launchAuto();controls.clear();controls.focus();
  });
  scope.addEventListener('change',()=>{
    if(scope.value==='single')clearTimeout(transition);
    controls.focus();
  });
  window.addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  NinjaSprites.load().then(art=>{
    document.querySelectorAll('#avatar canvas').forEach((canvas,i)=>{
      canvas.width=canvas.height=144;
      canvas.getContext('2d').drawImage(art.portraits[i],0,0);
      const tile=document.createElement('button');
      tile.type='button';tile.title=Ninja.cats[i].name+' · '+Ninja.cats[i].hint;
      tile.innerHTML='<canvas width="264" height="264"></canvas><b></b><span>'+Ninja.cats[i].name+'</span>';
      tile.querySelector('canvas').getContext('2d').drawImage(art.heroes[i][4],-28,2,306,306);
      tile.addEventListener('click',()=>{
        choose(choosing,i);
        if(duo){choosing=1-choosing;displayTeam();}
      });
      el('fighters').append(tile);
    });
    view=new NinjaView(screen,art);
    displayTeam();
    el('play').disabled=el('duo').disabled=false;
    el('loading').hidden=true;
    launchAuto();
  }).catch(error=>{
    console.error(error);
    el('loading').textContent='遊戲載入失敗，請重新載入';
  });
})();
