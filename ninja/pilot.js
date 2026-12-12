'use strict';

// 兩位自動玩家只送出正常操作。先靠近同一條走位帶，敵人蓄力時躍起。
function ninjaPilot(g){
  return g.players.map(p=>{
    if(!p.hp)return {};
    if(g.advance)return {right:true};
    const enemies=g.enemies.filter(e=>e.hp>0);
    if(!enemies.length)return {};
    enemies.sort((a,b)=>Ninja.distance(p,a)-Ninja.distance(p,b));
    const e=enemies[0],dx=e.x-p.x,dy=e.y-p.y,range=Math.abs(dx);
    const turn=Math.sign(dx)!==p.dir && range>1;
    const move=turn || range>29;
    const jumpPressed=p.z===0 && enemies.some(f=>f.phase==='warn' &&
      (f.move==='leap'?f.timer<.045:f.timer<.22) && (g.danger(f,p)||f.move==='dash'));
    const fire=range<43 && Math.abs(dy)<16 && e.spawn===0;
    const runPressed=fire && p.energy===100 && (p.cat!==4 || g.players.some(q=>q.hp<26));
    return {left:move&&dx<0,right:move&&dx>0,up:dy<-6,down:dy>6,fire,jumpPressed,runPressed};
  });
}
