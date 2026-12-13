'use strict';

// The game loop is stopped during a scene. Neither combat nor the level timer runs.
function bindArcadeStory(screen,width,height,automatic,paint){
  const panel=document.createElement('section');
  panel.id='story';
  panel.hidden=true;
  panel.setAttribute('aria-label','劇情對話');
  panel.innerHTML=`
    <canvas width="${width}" height="${height}" aria-hidden="true"></canvas>
    <div class="story-copy" aria-live="polite" aria-atomic="true">
      <div class="story-speaker"><strong></strong><span></span></div>
      <p></p>
    </div>
    <div class="story-actions">
      <button type="button" id="story-skip">略過劇情</button>
      <span class="story-count"></span>
      <button type="button" id="story-next"></button>
    </div>`;
  screen.after(panel);
  const get=selector=>panel.querySelector(selector);
  const c=get('canvas').getContext('2d',{alpha:false});
  c.imageSmoothingEnabled=false;
  const next=get('#story-next'),skip=get('#story-skip');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let pages,index,elapsed,last,frame,done;
  function render(){
    c.save();
    paint(c,pages[index],reduced.matches?2:elapsed);
    c.restore();
  }
  function show(){
    const page=pages[index];
    panel.dataset.scene=page.scene;
    get('strong').textContent=page.who;
    get('.story-speaker span').textContent=page.label;
    get('p').textContent=page.text;
    get('.story-count').textContent=(index+1)+' / '+pages.length;
    next.textContent=(index+1<pages.length?'下一句':page.action||'繼續')+' ▶';
    elapsed=last=0;
    render();
    next.focus({preventScroll:true});
  }
  function stop(){
    cancelAnimationFrame(frame);
    panel.hidden=true;
    done=null;
  }
  function finish(){
    const resume=done;
    stop();
    resume?.();
  }
  function advance(){
    if(panel.hidden)return;
    if(++index<pages.length)show();
    else finish();
  }
  function tick(now){
    if(!document.hasFocus()||document.hidden||document.querySelector('dialog[open]')){
      last=0;
    }else{
      const previous=elapsed;
      if(last)elapsed+=Math.min(.1,(now-last)/1000);
      last=now;
      if(automatic()&&elapsed>=Math.max(2.6,pages[index].text.length*.115)){
        advance();
        if(panel.hidden)return;
      }else if(!reduced.matches&&Math.floor(elapsed*24)!==Math.floor(previous*24))render();
    }
    frame=requestAnimationFrame(tick);
  }
  function play(lines,resume){
    stop();
    pages=lines;
    index=0;
    done=resume;
    panel.hidden=false;
    show();
    frame=requestAnimationFrame(tick);
  }
  next.onclick=advance;
  skip.onclick=finish;
  get('canvas').onclick=advance;
  get('.story-copy').onclick=advance;
  window.addEventListener('keydown',e=>{
    if(panel.hidden||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
    if(e.code!=='Escape'&&!['Enter','Space','KeyZ','NumpadEnter'].includes(e.code))return;
    if(!e.__arcadeRaw&&e.target!==next&&e.target.closest?.('button,a,select,input')&&e.code!=='Escape')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)(e.code==='Escape'?finish:advance)();
  },true);
  return {play,stop};
}
