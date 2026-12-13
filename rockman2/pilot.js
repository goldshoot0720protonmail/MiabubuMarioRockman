'use strict';

// Uses the same movement, double jump and shooting inputs as a human player.
function ringPilot(game){
  const {p,map,boss,bolts}=game;
  // Release a full charge for one tick. A stored charge can't fire in melee mode.
  const melee=game.zero&&!game.power;
  const keys={fire:melee||p.charge<1};
  if(boss){
    const dx=boss.x-p.x;
    keys.left=dx<0;keys.right=dx>=0;
    if(melee){
      // Close the gap for the short slash, timing the jump for elevated targets.
      if(Math.abs(dx)<33)keys.left=keys.right=false;
      keys.jumpPressed=!!p.floor&&boss.y<221&&Math.abs(dx)<180;
      return keys;
    }
    // Face the guardian for the next volley, then brake, backing off between shots.
    if(p.face===Math.sign(dx) && Math.abs(dx)>110)keys.left=keys.right=false;
    if(Math.abs(dx)<110 && p.cool>.09){keys.right=dx<0;keys.left=dx>0;}
    const threat=bolts.some(s=>Math.abs(s.x-p.x)<72&&s.y>205&&(p.x-s.x)*s.vx>=0);
    keys.jumpPressed=!!p.floor&&(threat||Math.abs(dx)<108||boss.y<175);
    if(p.jumps===1&&p.vy>0&&p.vy<100&&Math.abs(dx)<87)keys.jumpPressed=true;
    return keys;
  }
  const f=p.floor;
  if(p.ladder)return {up:true};
  if(f?.ladder&&p.x>=f.ladder.x-15)return {up:true};
  // Stay inside the base platform (at least 192 px wide) while aiming for
  // the star. The ledge is 27 px below it, so save the second jump if clear.
  const star=map.drops.find(d=>d.kind==='star'&&!game.stars.has(d.x)&&Math.abs(d.x-p.x)<90);
  if(star){
    const dx=star.x-p.x;
    keys.left=dx < -8;
    keys.right=dx > 8;
    keys.jumpPressed=f ? !f.thin : p.jumps===1 && p.vy>=-100 && p.y>star.y+27;
    return keys;
  }
  keys.right=true;
  const g=game.zone.scene===5?1010:1180;
  if(!f){
    // Predict the first reachable platform on the descending arc. A second jump
    // extends the arc only when the current one would miss or skip a landing.
    const landing=map.path.find(a=>a.x+a.w>p.x+20);
    if(!landing)return keys;
    const height=landing.kind==='m'?landing.base-29:landing.y;
    // A high ledge can already be overhead at the first jump's apex.
    if(RingId==='2'&&p.jumps===1&&p.vy>=0&&p.y>height){
      keys.jumpPressed=true;
      if(p.x>=landing.x+18)keys.right=false;
      return keys;
    }
    const t=(p.vy+Math.sqrt(Math.max(0,p.vy*p.vy+2*g*(height-p.y))))/g;
    const end=p.x+216*t;
    if(p.jumps===1 && p.vy>=0 && (end<landing.x+14 || p.y>height-12 && p.x<landing.x))keys.jumpPressed=true;
    if(p.vy>=0 && end>landing.x+landing.w-40 && p.x>landing.x+38)keys.right=false;
    return keys;
  }
  const edge=f.x+f.w-p.x;
  if(f.landing)return keys;
  if(f.kind==='|'&&edge>215&&edge<232)keys.jumpPressed=true;
  if(f.thin){
    keys.jumpPressed=edge<20;
    return keys;
  }
  const next=map.path[map.path.indexOf(f)+1];
  if(f.kind==='!'&&edge>170&&edge<210)keys.jumpPressed=true;
  if(next && edge<=24 && (next.x>f.x+f.w||next.y<f.y))keys.jumpPressed=true;
  return keys;
}
