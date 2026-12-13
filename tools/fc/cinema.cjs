'use strict';
// The same native 256 × 224 frame coordinates as the scenery recipes.
// Each crop is [seconds, x, y, width, height, destinationX, destinationY].
const {readFrames,savePNG}=require('./frames.cjs');
const path=require('node:path');
const [id,source]=process.argv.slice(2);
if(!/^[1-5]$/.test(id)||!source)throw Error('Expected episode 1–5 and local movie');
const stills={
  2:[[37,0,100,256,120],[2555,0,76,256,120]],
  3:[[3064,8,60,248,120],[3124,8,0,248,224]],
  4:[[37,8,24,248,120],[3294,8,0,248,114]],
  5:[[7,24,64,220,120],[2976,8,98,248,120]]
};
const crops=id==='1'?[
  ...[142,323,567,730.5,901,13,1068.733].map((t,i)=>[t,0,72,256,64,0,i*64]),
  // Wily Machine No. 1, intact and exposed. Leave black around both silhouettes.
  [1738,118,56,104,112,0,448],[1753,105,56,95,112,113,448],
  [1773,60,78,96,106,0,560], // wreck and surrender
  [1076,64,64,64,64,96,560],[1078,64,64,64,64,160,560],
  [1738,64,184,64,40,96,624],
  [1799,0,0,256,120,0,672], // mountain path
  [1886,0,0,112,120,0,792],[1886,144,0,112,120,112,792],[1886,224,0,32,120,224,792]
]:stills[id].map((r,i)=>[...r,Math.floor((256-r[3])/2),i*224]);
const atlas=Buffer.alloc(256*(id==='1'?912:448)*3);
const pixels=readFrames(source,crops.map(r=>r[0]),6);
for(const [time,x,y,w,h,dx,dy] of crops){
  const frame=pixels.get(Math.round(time*15));
  for(let r=0;r<h;r++){
    const from=((y+r)*256+x)*3;
    frame.copy(atlas,((dy+r)*256+dx)*3,from,from+w*3);
  }
}
const out=path.resolve(__dirname,id==='1'?'../../rockman/assets/new/fc1.png':'../../rockman2/story'+id+'.png');
savePNG(out,atlas,256,atlas.length/(256*3));
console.log(out);
