// An original, two-voice arcade score. Sound begins only after a player gesture.
class ArcadeAudio {
  constructor(){this.enabled=true;this.beat=0;this.next=0;this.ctx=null;}
  unlock(){
    if(!this.enabled)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      this.ctx??=new Audio();
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{}
  }
  tone(hz,length,wave='square',volume=.035,delay=0,end=hz){
    const c=this.ctx;if(!this.enabled||!c||c.state!=='running')return;
    const t=c.currentTime+delay,osc=c.createOscillator(),gain=c.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+length);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain);gain.connect(c.destination);osc.start(t);osc.stop(t+length+.01);
  }
  cue(name){
    if(name==='swim'){this.tone(145,.075,'sine',.013,0,215);return;}
    const tones={jump:[[230,.14,640]],coin:[[990,.07],[1480,.20]],stomp:[[160,.10,45]],
      bump:[[125,.07,60]],break:[[165,.15,30]],reveal:[[330,.08],[494,.10],[660,.14]],
      power:[[440,.08],[554,.08],[660,.08],[880,.18]],oneUp:[[523,.09],[659,.09],[784,.09],[1047,.22]],
      pipe:[[245,.09,95],[210,.09,70]],hurt:[[440,.18,95]],death:[[440,.15],[330,.18],[175,.4,80]],
      kick:[[240,.10,65]],fire:[[550,.07,120]],flag:[[392,.1],[523,.1],[659,.1],[784,.14],[1047,.25]],
      bridge:[[105,.06,38]],boom:[[125,.16,27]],won:[[659,.09],[784,.10],[1047,.3]]};
    let delay=0;
    for(const [f,l,end] of tones[name]||[]){this.tone(f,l,'square',.045,delay,end??f);delay+=l*.85;}
  }
  music(dt,underground,star){
    if(!this.enabled||!this.ctx||this.ctx.state!=='running')return;
    this.next-=dt;if(this.next>0)return;
    this.next=star?.11:underground?.19:.155;
    const lead=star?[76,79,83,79,74,78,81,78]:underground?
      [48,0,55,58,0,55,51,0,46,0,53,56,0,53,50,0]:
      [76,0,72,74,79,0,76,72,74,77,0,74,71,0,67,0,72,0,76,79,81,0,79,76,74,0,71,67,72,0,0,0];
    const i=this.beat++%lead.length, hz=n=>440*2**((n-69)/12);
    if(lead[i])this.tone(hz(lead[i]),.14,underground?'triangle':'square',.014);
    if(i%4===0)this.tone(hz([48,53,55,48][Math.floor(i/4)%4]),.24,'triangle',.055);
  }
}
