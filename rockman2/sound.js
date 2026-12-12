'use strict';
class RingSound {
  constructor(){
    this.enabled=true;this.music=true;this.beat=0;this.next=0;
  }
  unlock(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC||!this.enabled)return;
    this.ctx??=new AC();
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  tone(hz,to,duration,volume=.035,type='square',delay=0){
    const c=this.ctx;
    if(!this.enabled||!c||c.state!=='running')return;
    const t=c.currentTime+delay,osc=c.createOscillator(),amp=c.createGain();
    osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    amp.gain.setValueAtTime(.00001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.005);
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.connect(amp);amp.connect(c.destination);osc.start(t);osc.stop(t+duration+.01);
  }
  cue(event){
    if(!this.enabled||!this.ctx)return;
    const notes={fire:[780,171,.12,.018],jump:[265,817,.2],hurt:[176,55,.32,.065,'sawtooth'],
      burst:[198,34,.23,.05,'triangle'],cast:[744,190,.25,.02,'sawtooth'],select:[525,748,.09],
      alarm:[215,580,.48],lost:[375,54,.75]};
    const chords={start:[392,494,587],star:[880,1320],clear:[330,415,494,659,784,988,1318]};
    if(notes[event])this.tone(...notes[event]);
    else chords[event]?.forEach((n,i)=>this.tone(n,n,.28,.032,'square',i*.081));
  }
  tick(g){
    if(!this.enabled||!this.music||!this.ctx||this.ctx.currentTime<this.next)return;
    const n=this.beat++%32;
    const melody=g.boss?[0,7,12,10,7,3,5,10,12,15,14,10,7,8,7,3]:
      [0,7,12,14,15,14,12,7,10,0,7,12,5,7,3,2,0,3,7,10,12,14,10,7,8,12,15,19,17,15,14,7];
    const base=164.81*2**([0,-2,3,5,1,-4,7,2,-5][g.zone.scene]/12);
    const hz=base*2**(melody[(n+RingSeed*2)%melody.length]/12);
    if(n%2===0||n%8>4)this.tone(hz*2,hz*2,.21,.014,'square');
    if(n%2===0)this.tone(base*.5*2**([0,-2,-4,-5][n>>3]/12),base/2,.28,.046,'triangle');
    if(n%4===0)this.tone(130,38,.13,.075,'sine');
    this.next=this.ctx.currentTime+(g.boss?.101:.136);
  }
}
