'use strict';

// 五聲音階的主旋律、低音與短音效都在本機即時合成。
class NinjaMusic {
  constructor(){
    this.on=true;
    this.notes=[
      [0,3,7,10,9,7,null,3,2,7,12,10,7,null,2,3,0,3,7,10,14,12,10,7,5,3,2,3,0,null,-2,-5],
      [9,7,4,2,0,null,2,4,7,null,12,9,7,4,7,null,9,14,12,9,7,4,2,4,0,4,2,null,-3,0,4,7],
      [0,7,12,14,16,null,14,12,9,12,7,9,4,7,2,4,7,9,12,null,16,19,16,12,14,9,7,4,2,4,0,null]
    ];
  }
  unlock(){
    try {
      if(!this.ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        this.ctx=new Audio();
        this.master=this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
      this.master.gain.value=this.on?1:0;
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{this.on=false;}
  }
  note(hz,end,duration,volume,wave='square',delay=0){
    const c=this.ctx;
    if(!this.on || !c || c.state!=='running')return;
    const t=c.currentTime+delay,osc=c.createOscillator(),gain=c.createGain();
    osc.type=wave;
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);osc.stop(t+duration+.01);
  }
  cue(event){
    if(event==='start'){this.beat=0;this.timer=.38;}
    const effects={
      jump:[280,690,.13],claw:[220,56,.09],jab:[165,56,.07],wind:[470,80,.19],
      hurt:[250,45,.3],hit:[126,31,.135],swap:[482,922,.12],alarm:[312,131,.48]
    };
    if(effects[event])this.note(...effects[event],.036,'sawtooth');
    const chords={power:[370,555,740,1109,1480],start:[392,523,659],bell:[988,1318,1976],fish:[622,831],clear:[523,659,784,1046,1318,1568],over:[392,311,261,196]};
    chords[event]?.forEach((hz,i)=>this.note(hz,hz,.24,.045,'square',i*.095));
  }
  tick(dt,g){
    if((this.timer-=dt)>0)return;
    this.timer+=g.boss ? .121:.16;
    const n=this.beat++,area=g.index%3;
    const root=[294,220,262,330,247,311][g.index]*(g.boss ? .84:1);
    const step=this.notes[area][n%32];
    if(step!==null){
      const hz=root*2**(step/12);
      this.note(hz,hz,.16,.019);
      if(n%4===0)this.note(hz*1.5,hz*1.5,.15,.008,'triangle',.06);
    }
    if(!(n%2)){
      const bass=root/2*2**([0,-3,-5,-7][(n>>2)%4]/12);
      this.note(bass,bass,.22,.067,'triangle');
    }
    if(!(n%4))this.note(112,33,.14,.068,'triangle');
    if(n%4===2)this.note(1800,437,.035,.011,'sawtooth');
  }
}
