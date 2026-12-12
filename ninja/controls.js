'use strict';

// 鍵盤、手把、觸控各自持有按鍵，放開其中一個來源不會中斷另一個。
function bindNinjaInput(game,screen,menuKey,pause){
  const map={
    ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
    KeyX:'fire',Space:'jumpPressed',KeyZ:'jumpPressed',KeyC:'runPressed',KeyQ:'prev',KeyE:'next',
    KeyA:'2left',KeyD:'2right',KeyW:'2up',KeyS:'2down',
    KeyF:'2fire',KeyG:'2jumpPressed',KeyH:'2runPressed',KeyR:'2next',KeyT:'2prev'
  };
  const buttons=[...document.querySelectorAll('#pad button')];
  const held=new Map(),presses=new Set();
  const source=e=>(e.__arcadeRaw?'pad':'key')+e.code;
  function paint(){
    const active=new Set(held.values());
    for(const b of buttons)b.classList.toggle('pressed',active.has(b.dataset.key));
  }
  function hold(id,name){
    if(!held.has(id)){
      held.set(id,name);presses.add(name);paint();
    }
  }
  function release(id){if(held.delete(id))paint();}
  const focus=()=>{if(game.mode==='play')screen.focus({preventScroll:true});};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing||document.getElementById('preferences').open)return;
    if(e.target.closest?.('select,input,textarea')&&!e.__arcadeRaw)return;
    if(game.mode==='title'||game.mode==='menu'){
      if(!e.repeat&&menuKey(e))e.preventDefault();
      return;
    }
    if(e.code==='Escape'||e.code==='KeyP'){
      if(!e.repeat)pause();
      e.preventDefault();return;
    }
    if(game.mode!=='play'||!map[e.code])return;
    e.preventDefault();
    if(!e.repeat)hold(source(e),map[e.code]);
  });
  window.addEventListener('keyup',e=>release(source(e)));
  for(const b of buttons){
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0||game.mode!=='play')return;
      e.preventDefault();focus();
      b.setPointerCapture(e.pointerId);
      hold(e.pointerId,b.dataset.key);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      b.addEventListener(type,e=>release(e.pointerId));
    b.addEventListener('contextmenu',e=>e.preventDefault());
  }
  return {
    focus,
    clear(){held.clear();presses.clear();paint();},
    read(){
      const inputs=[{},{}];
      function put(key){
        const second=key.startsWith('2');
        inputs[second?1:0][second?key.slice(1):key]=true;
      }
      for(const name of held.values())if(!['prev','next','jumpPressed','runPressed'].some(k=>name.endsWith(k)))put(name);
      for(const name of presses)put(name);
      presses.clear();return inputs;
    }
  };
}
