const fs=require('fs');
const {L,F,segs,rate,hop,baseDb}=JSON.parse(fs.readFileSync('parts.json','utf8'));
const HOP=hop;const frameCount=Math.ceil(L/hop)+1;
function t7(f){return (f*hop/rate).toFixed(9).replace(/0+$/,'').replace(/\.$/,'')+'s';}
let out='';
for(const sg of segs){
  out+=`<g at="${t7(sg.start)}" gainDb="-26">`;
  for(const r of sg.rows){
    const parts=[];const edges=[0,hop/16,hop/4,hop/2,hop];
    for(let bi=0;bi<4;bi++){
      let k=edges[bi];
      while(k<edges[bi+1]){
        if(!r.q[k]){k++;continue;}
        let end=Math.min(edges[bi+1]-1,k);
        while(end+1<edges[bi+1]&&r.q[end+1]&&end+1-k<15)end++;
        parts.push(k+":"+r.q.slice(k,end+1).join(","));
        k=end+1;
      }
    }
    if(parts.length&&r.g>-60)out+=`<cosine at="${t7(r.t)}" gainOffsetDb="${Math.max(-260,r.g)}" bins="${parts.join(' ')}"/>`;
  }
  out+='</g>';
}
// noise bands covering whole track: gentle level
const edges=[0,150,300,500,800,1200,1800,2500,3500,4700,6200,rate/2]
  .map(hz=>Math.max(0,Math.min(hop,Math.ceil(hz*2*hop/rate-0.5))));
const pts=[];
for(let t=0;t<=frameCount-1;t+=16)pts.push(`${t7(t)}:-88`);
pts.push(`${t7(frameCount-1)}:-88`);
let bg='';
for(let i=0;i<edges.length-1;i++) bg+=`<band lo="${edges[i]}" hi="${edges[i+1]}" knots="${pts.join(' ')}"/>`;
const xml=`<audio xmlns="urn:audio-mdct" profile="mdct-r16000-h${hop}-q9-legacybg" rate="${rate}" samples="${L}" duration="${(L/rate).toFixed(6)}s" noiseGain="1" peak="0.99"><g id="mdct-main">${out}</g><g id="stochastic-background">${bg}</g></audio>`;
fs.writeFileSync('track.xml',xml);
// wrap for decoder test
fs.writeFileSync('testsvg.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160"><g id="audio-sound" data-language="zh">'+xml+'</g></svg>');
console.log('svg bytes',xml.length);
