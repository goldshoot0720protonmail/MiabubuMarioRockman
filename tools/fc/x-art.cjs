'use strict';
// Usage: node tools/fc/x-art.cjs X4 "/path/to/X4.mp4"
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {savePNG}=require('./frames.cjs');
const [id,source]=process.argv.slice(2);
assert(/^X[234]?$/.test(id)&&source,'Provide X, X2, X3 or X4 and a video');
const {rows,movie}=require('./x-scenes.cjs')[id];
const ps=id==='X4',w=ps?320:256,h=ps?240:224;
const frames=new Map();
function read(time){
  if(frames.has(time))return frames.get(time);
  const raw=fs.statSync(source).isDirectory()?fs.readFileSync(path.join(source,time+'.rgb')):
    execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(time),'-threads','4','-i',source,'-frames:v','1',
      '-vf',(ps?'crop=1440:1080:240:0,':'')+'scale='+w+':'+h+':flags=neighbor,format=rgb24','-f','rawvideo','pipe:1']);
  assert.equal(raw.length,w*h*3,'Missing frame '+time);
  // Suppress compression noise while retaining the console shading.
  for(let i=0;i<raw.length;i++)raw[i]=(raw[i]&248)|(raw[i]>>5);
  frames.set(time,raw);
  return raw;
}
const out=path.resolve(__dirname,'../../rockman2');
function sheet(name,height){
  const pixels=Buffer.alloc(512*height*3);
  function draw(crop,dx,dy,dw=256,dh=144){
    const [time,x,y,cw,ch]=Array.isArray(crop)?crop:ps?[crop,49,65,222,125]:[crop,26,82,204,115];
    const img=read(time);
    assert(x>=0&&y>=0&&x+cw<=w&&y+ch<=h&&dy+dh<=height&&dx+dw<=512,time);
    for(let j=0;j<dh;j++)for(let i=0;i<dw;i++){
      const sx=x+Math.floor((i+.5)*cw/dw),sy=y+Math.floor((j+.5)*ch/dh);
      pixels.writeUIntBE(img.readUIntBE((sy*w+sx)*3,3),((dy+j)*512+dx+i)*3,3);
    }
  }
  return {draw,save:()=>savePNG(path.join(out,name+id+'.png'),pixels,512,height)};
}
const world=sheet('world',rows.length*192),story=sheet('story',(rows.length+movie.length/2)*144);
for(const [i,[field,arena,rim,action]] of rows.entries()){
  world.draw(field,0,i*192);
  world.draw(arena,256,i*192);
  for(let x=0;x<512;x+=128)world.draw(rim,x,i*192+144,128,48);
  story.draw(action,0,i*144);
  story.draw(field,256,i*144);
}
// Letterbox portraits extracted above the dialogue box, preserving their aspect ratio.
movie.forEach((crop,i)=>{
  const height=Array.isArray(crop)?Math.min(144,Math.round(crop[4]*256/crop[3])):144;
  story.draw(crop,i%2*256,(rows.length+Math.floor(i/2))*144+Math.floor((144-height)/2),256,height);
});
world.save();story.save();
console.log(id,frames.size,'frames',rows.length,'levels');
