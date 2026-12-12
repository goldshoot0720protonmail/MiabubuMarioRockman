const fs=require('fs');
const path=require('node:path');
const track=fs.readFileSync(fs.existsSync('track.xml') ? 'track.xml' : path.join(__dirname,'audio-track.xml'),'utf8');

// ---------- scene ----------
const W=600,H=360;
function shell(x,y){return `<path d="M ${x-62} ${y+54} C ${x-90} ${y+40} ${x-96} ${y-30} ${x-72} ${y-62} C ${x-50} ${y-92} ${x+50} ${y-92} ${x+72} ${y-62} C ${x+96} ${y-30} ${x+90} ${y+40} ${x+62} ${y+54} Z" fill="url(#blue)" stroke="#0f5f9e" stroke-width="3"/>`;}
function face(x,y,blink){ // blink: 0 open, 1 closed
  return `<g transform="translate(${x},${y})">
    <ellipse cx="0" cy="4" rx="52" ry="46" fill="#fff"/>
    <ellipse cx="0" cy="-18" rx="52" ry="24" fill="#fff"/>
    ${blink? `<path d="M -38 -6 q 10 8 20 0" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"/>
             <path d="M 18 -6 q 10 8 20 0" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"/>`
           : `<ellipse cx="-28" cy="-6" rx="11" ry="14" fill="#fff" stroke="#111" stroke-width="3"/>
              <ellipse cx="28" cy="-6" rx="11" ry="14" fill="#fff" stroke="#111" stroke-width="3"/>
              <circle cx="-25" cy="-3" r="4.5" fill="#111"/><circle cx="31" cy="-3" r="4.5" fill="#111"/>`}
    <circle cx="0" cy="20" r="10" fill="#e8342f" stroke="#a01814" stroke-width="2"/>
    <circle cx="-3" cy="17" r="3.2" fill="#fff" opacity=".85"/>
    <path d="M -34 12 q -6 22 10 30" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M 34 12 q 6 22 -10 30" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="0" y1="30" x2="0" y2="66" stroke="#111" stroke-width="2.6"/>
    <line x1="-18" y1="38" x2="-18" y2="62" stroke="#111" stroke-width="2.2"/>
    <line x1="18" y1="38" x2="18" y2="62" stroke="#111" stroke-width="2.2"/>
    <line x1="-30" y1="50" x2="30" y2="50" stroke="#111" stroke-width="2.2"/>
    <ellipse cx="-43" cy="16" rx="11" ry="9" fill="none" stroke="#111" stroke-width="2"/>
    <ellipse cx="43" cy="16" rx="11" ry="9" fill="none" stroke="#111" stroke-width="2"/>
    <ellipse cx="0" cy="70" rx="30" ry="24" fill="#fff" stroke="#111" stroke-width="2.2"/>
    <g id="mouth">
      <path id="mouth-open" d="M -15 58 q 15 22 30 0 q -15 8 -30 0" fill="#7b1b1b"/>
    </g>
  </g>`;
}
function cup(x,y){return `<g transform="translate(${x},${y})">
  <path d="M -22 -16 h 44 l -5 34 a 12 12 0 0 1 -34 0 Z" fill="#fff9f0" stroke="#c9a37a" stroke-width="2.4"/>
  <ellipse cx="0" cy="-16" rx="22" ry="6" fill="#e8d3b6" stroke="#c9a37a" stroke-width="2"/>
  <path d="M 22 -8 q 16 4 0 20" fill="none" stroke="#c9a37a" stroke-width="2.6"/>
  <g class="steam" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".75">
    <path class="s1" d="M -10 -22 c -6 -10 6 -14 0 -24"/>
    <path class="s2" d="M 8 -22 c -6 -10 6 -14 0 -24"/>
  </g>
</g>`;}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" xml:lang="zh">
  <title>哆啦A梦 · 茶里有榜首味</title>
  <desc>一个用纯 SVG（含 AudioSVG 合成语音）还原的短动画：哆啦A梦端着小茶杯，念出“咦～茶里有榜首味！”，字幕逐字弹入。</desc>
  <defs>
    <linearGradient id="blue" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4cc3f5"/><stop offset="1" stop-color="#1a7fc1"/>
    </linearGradient>
    <linearGradient id="room" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8eee2"/><stop offset="1" stop-color="#dfe6d6"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c9a979"/><stop offset="1" stop-color="#a98552"/>
    </linearGradient>
    <style><![CDATA[
      .sub{font-family:"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-weight:800;font-size:34px;paint-order:stroke;stroke:#1d3a63;stroke-width:7px;stroke-linejoin:round;fill:#fff}
      .sub.on{animation:pop .32s cubic-bezier(.2,1.6,.4,1) both}
      @keyframes pop{from{opacity:0;transform:translateY(14px) scale(.6)}to{opacity:1;transform:none}}
      @keyframes blink{0%,92%,100%{opacity:0}95%{opacity:1}}
      #blink{animation:blink 4.6s infinite}
      @keyframes steam{0%{opacity:0;transform:translateY(0)}30%{opacity:.8}100%{opacity:0;transform:translateY(-18px)}}
      .steam path{animation:steam 2.6s ease-in-out infinite}
      .steam .s2{animation-delay:1.1s}
      @keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
      #dora{animation:bob 2.8s ease-in-out infinite;transform-origin:320px 300px}
      #mouth{animation:talk 1.72s steps(1,end)}
      @keyframes talk{0%{opacity:0}8%{opacity:1}22%{opacity:0}30%{opacity:1}44%{opacity:0}58%{opacity:1}74%{opacity:0}88%{opacity:1}100%{opacity:0}}
      .eyes-closed{display:none}
    ]]></style>
  </defs>

  <!-- room -->
  <rect width="${W}" height="${H}" fill="#e8eee2"/>
  <rect y="300" width="${W}" height="160" fill="#c9a979"/>
  <rect x="60" y="60" width="150" height="130" rx="6" fill="#bfe3f2" stroke="#8fb8c9" stroke-width="4"/>
  <rect x="560" y="60" width="150" height="130" rx="6" fill="#bfe3f2" stroke="#8fb8c9" stroke-width="4"/>
  <path d="M 60 125 h 150 M 135 60 v 130 M 560 125 h 150 M 635 60 v 130" stroke="#8fb8c9" stroke-width="3"/>
  <rect x="20" y="280" width="70" height="140" fill="#b98b5e"/>
  <rect x="24" y="250" width="62" height="30" fill="#d9b48c"/>

  <!-- doraemon -->
  <g id="stage" transform="translate(-8,22) scale(1.16)">
    <ellipse cx="320" cy="368" rx="86" ry="16" fill="#000" opacity=".12"/>
    <g id="dora">
    ${shell(320,300)}
    <ellipse cx="320" cy="318" rx="46" ry="42" fill="#fff" stroke="#111" stroke-width="2.6"/>
    <ellipse cx="262" cy="300" rx="20" ry="26" fill="#fff" stroke="#111" stroke-width="2.4" transform="rotate(-14 262 300)"/>
    <ellipse cx="378" cy="300" rx="20" ry="26" fill="#fff" stroke="#111" stroke-width="2.4" transform="rotate(14 378 300)"/>
    <path d="M 292 292 q 28 34 56 0" fill="none" stroke="#111" stroke-width="2.6"/>
    ${face(320,236,false)}
    <g class="eyes-closed">${''}</g>
    ${cup(320,352)}
  </g></g>

  <rect x="0" y="312" width="600" height="48" fill="#111" opacity="0.18"/>
  <!-- subtitle -->
  <g id="subs"></g>

  <!-- narration (AudioSVG synthesized speech) -->
  <g id="audio-sound" data-language="zh">${track}</g>

  <script><![CDATA[
  (()=>{"use strict";
    const SVG_NS="http://www.w3.org/2000/svg", AUDIO_NS="urn:audio-mdct";
    const HOPS=new Set([128,192,256,384,512,576,768,1024,1152,1536]);
    function integer(v,min,max){const n=Number(v);if(v===null||!/^-?(?:0|[1-9]\\d*)$/.test(v)||!Number.isSafeInteger(n)||n<min||n>max)throw new Error("bad int "+v);return n;}
    function readAudioParameters(root){
      const track=root.getElementsByTagNameNS(AUDIO_NS,"audio")[0];
      if(!track)throw new Error("no audio track");
      const rate=integer(track.getAttribute("rate"),16000,24000);
      const length=integer(track.getAttribute("samples"),1,1440000);
      const profile=track.getAttribute("profile")||"";
      const hop=Number(/^mdct-r(?:16000|24000)-h(\\d+)-q9-legacybg$/.exec(profile)?.[1]);
      const noiseGain=Number(track.getAttribute("noiseGain"));
      const peakLimit=Number(track.getAttribute("peak"));
      if(!HOPS.has(hop))throw new Error("bad hop");
      const frameCount=Math.ceil(length/hop)+1;
      const bins=new Int32Array(frameCount*hop), gains=new Int32Array(frameCount);
      const main=track.children[0], background=track.children[1];
      function frame(v){const [w,f=""]=v.slice(0,-1).split(".");const div=10n**BigInt(f.length);
        const num=(BigInt(w)*div+BigInt(f||"0"))*BigInt(rate);const step=div*BigInt(hop);return Number(num/step);}
      for(const seg of main.children){
        const base=integer(seg.getAttribute("gainDb"),-200,60);
        for(const row of seg.children){
          const t=frame(row.getAttribute("at"));
          gains[t]=Math.max(-200,Math.min(60,base+integer(row.getAttribute("gainOffsetDb"),-260,260)));
          for(const chunk of (row.getAttribute("bins")||"").split(" ")){
            if(!chunk)continue;
            const [i,e]=chunk.split(":");e.split(",").forEach((v,o)=>{bins[t*hop+ +i+o]=+v;});
          }
        }
      }
      const edges=[0,150,300,500,800,1200,1800,2500,3500,4700,6200,rate/2]
        .map(hz=>Math.max(0,Math.min(hop,Math.ceil(hz*2*hop/rate-0.5))));
      const noise=[...background.children].map((band,index)=>{const knots=(band.getAttribute("knots")||"").split(" ").map(p=>{
          const [at,g]=p.split(":");return [frame(at),integer(g??null,-120,10)];});
        let k=0;return Float64Array.from({length:frameCount},(_,t)=>{
          while(k<knots.length-2&&t>knots[k+1][0])k++;
          const [s,lo]=knots[k],[e,hi]=knots[k+1];return lo+(hi-lo)*(t-s)/(e-s);});});
      return {rate,length,hop,frameCount,bins,gains,edges,noise,noiseGain,peakLimit};
    }
    function renderAudio({rate,length,hop,frameCount,bins,gains,edges,noise,noiseGain,peakLimit}){
      const width=2*hop;
      const window=Float64Array.from({length:width},(_,j)=>Math.sin(Math.PI*(j+0.5)/width));
      const bases=Array.from({length:hop},(_,k)=>{
        const om=Math.PI*(k+0.5)/hop, step=2*Math.cos(om);
        let cur=Math.cos(om*(0.5+hop/2)), next=Math.cos(om*(1.5+hop/2));
        return Float64Array.from(window,tap=>{const v=cur*tap;const later=step*next-cur;cur=next;next=later;return v;});});
      const mix=new Float32Array(length+3*hop);
      const amps=new Float64Array(hop);
      let seed=73421;
      for(let t=0;t<frameCount;t++){
        const offset=t*hop, scale=Math.pow(10,gains[t]/20);
        for(let k=0;k<hop;k++){const q=bins[offset+k];
          amps[k]=Math.sign(q)*scale*Math.pow(Math.abs(q)/9,2);}
        for(let b=0;b<noise.length;b++){
          const g=noise[b][t];const a=g<=-100?0:noiseGain*Math.pow(10,g/20)*Math.sqrt(3);
          for(let k=edges[b];k<edges[b+1];k++){if(bins[offset+k])continue;
            seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;amps[k]=a*((seed>>>0)/2147483648-1);}}
        for(let k=0;k<hop;k++){const a=amps[k];if(!a)continue;const basis=bases[k];
          for(let j=0;j<width;j++)mix[offset+j]=Math.fround(mix[offset+j]+a*basis[j]);}
      }
      const samples=mix.slice(hop,hop+length);
      let peak=0;for(const s of samples)peak=Math.max(peak,Math.abs(s));
      if(peakLimit&&peak>peakLimit){for(let i=0;i<length;i++)samples[i]=Math.fround(samples[i]*(peakLimit/peak));}
      return {samples,rate,duration:length/rate};
    }

    // caption timing: split by characters, spread over the clip
    const LINES=[{t0:0.0,text:"咦～茶裡有榜首味！"}];
    const chars="咦～茶裡有榜首味！".split("");
    const total=1.72, captionStart=0.06, per=(total-captionStart)/chars.length;
    const subG=document.getElementById("subs");
    const marks=[];
    chars.forEach((ch,i)=>{
      const t=document.createElementNS(SVG_NS,"text");
      t.setAttribute("class","sub");
      t.setAttribute("x",String(60+i*42));
      t.setAttribute("y","330");
      t.textContent=ch;
      subG.appendChild(t);
      marks.push({el:t,at:captionStart+i*per});
    });
    const reveal=(time)=>{
      for(const m of marks){ if(time>=m.at&&!m.el.classList.contains("on")) m.el.classList.add("on"); }
    };

    let ctx,buffer,source,raf=0,begun=0;
    function start(){
      if(!ctx){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)return;
        ctx=new AC();
        const p=readAudioParameters(document.documentElement);
        const audio=renderAudio(p);
        buffer=ctx.createBuffer(1,audio.samples.length,audio.rate);
        buffer.copyToChannel(audio.samples,0);
      }
      if(ctx.state!=="running"){ ctx.resume().then(()=>{ if(ctx.state!=="running")return; play(); }); return; }
      play();
    }
    function play(){
      if(source){source.stop();source=null;}
      const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);
      source=node;begun=ctx.currentTime;
      node.start();
      for(const m of marks)m.el.classList.remove("on");
      const tick=()=>{reveal(ctx.currentTime-begun);if(ctx.currentTime-begun<2.1)raf=requestAnimationFrame(tick);};
      cancelAnimationFrame(raf);tick();
    }
    document.addEventListener("click",start);
    window.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter")start();});
  })();
  ]]></script>
</svg>
`;
fs.writeFileSync(path.join(__dirname,'doraemon-chalicha.svg'),svg);
console.log('bytes',Buffer.byteLength(svg),'track bytes',track.length);
