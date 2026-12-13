'use strict';
// Usage: node tools/fc/extract.cjs 2 /path/to/video.mp4
// The recipes address 256 × 224 source pixels at 15 samples per second.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const [episode,source]=process.argv.slice(2);
assert(/^[234]$/.test(episode)&&source,'Expected episode and local video file');
const scenes=require('./scenes'+episode+'.cjs');
const width=256, height=224, bytes=width*height*3;
const frames=[...new Set(scenes.flat(2).map(([time])=>Math.round(time*15)))].sort((a,b)=>a-b);
function ffmpeg(args,input){
  const run=spawnSync('ffmpeg',['-nostdin','-v','error',...args],{input,maxBuffer:bytes*(frames.length+1)});
  if(run.error)throw run.error;
  if(run.status)throw new Error(run.stderr.toString());
  return run.stdout;
}
function decode(){
  if(source.endsWith('.rgb')){
    const fd=fs.openSync(source,'r'),data=Buffer.alloc(frames.length*bytes);
    frames.forEach((f,i)=>assert.equal(fs.readSync(fd,data,i*bytes,bytes,f*bytes),bytes));
    fs.closeSync(fd);
    return data;
  }
  const select=frames.map(n=>'eq(n,'+n*4+')').join('+');
  const data=ffmpeg(['-i',source,'-an','-vf',"select='"+select+"',scale=256:224:flags=neighbor,format=rgb24",
    '-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);
  assert.equal(data.length,frames.length*bytes,'Missing source frames');
  return data;
}
// Suppress video compression noise without interpolating neighboring pixels.
// Each screen has its own small palette. Keep the peaks in its RGB histogram.
function quantize(frame){
  const hist=new Map(),palette=[];
  for(let i=0;i<bytes;i+=3){
    const key=frame.readUIntBE(i,3)&0xf8f8f8;
    hist.set(key,(hist.get(key)||0)+1);
  }
  function distance(a,b){
    return ((a>>16)-(b>>16))**2+((a>>8&255)-(b>>8&255))**2+((a&255)-(b&255))**2;
  }
  for(const [key,count] of [...hist].sort((a,b)=>b[1]-a[1])){
    if(count<35)break;
    if(palette.every(c=>distance(key,c)>48**2))palette.push(key);
  }
  assert(palette.length>1,'Blank frame');
  for(const key of hist.keys()){
    const match=palette.reduce((a,b)=>distance(a,key)<=distance(b,key)?a:b);
    hist.set(key,match===0?0:match+0x030303);
  }
  for(let i=0;i<bytes;i+=3)frame.writeUIntBE(hist.get(frame.readUIntBE(i,3)&0xf8f8f8),i,3);
  return frame;
}
const data=decode();
const pixels=new Map(frames.map((f,i)=>[f,quantize(data.subarray(i*bytes,(i+1)*bytes))]));
const atlas=Buffer.alloc(512*192*scenes.length*3);
// A layer is [seconds, source X,Y,W,H, target X,Y,W,H, flipX]. Smaller patches tile.
// Each 256 × 192 cell holds the sky, a 16px rim and a 32px foundation.
for(const [stage,pair] of scenes.entries()){
  assert.equal(pair.length,2);
  for(const [side,layers] of pair.entries()){
    const filled=new Uint8Array(256*192);
    for(const [time,x,y,w,h,dx=0,dy=0,dw=256,dh=144,flipX=false] of layers){
      assert(x>=0&&y>=0&&x+w<=256&&y+h<=224&&w>0&&h>0&&dx+dw<=256&&dy+dh<=192,time);
      const img=pixels.get(Math.round(time*15));
      for(let row=0;row<dh;row++)for(let col=0;col<dw;col++){
        const from=(y+row%h)*256+x+(flipX?w-1-col%w:col%w);
        const to=(stage*192+dy+row)*512+side*256+dx+col;
        filled[(dy+row)*256+dx+col]=1;
        atlas.writeUIntBE(img.readUIntBE(from*3,3),to*3,3);
      }
    }
    assert(filled.every(Boolean),'Incomplete cell '+stage);
  }
}
const out=path.resolve(__dirname,'../../rockman2/fc'+episode+'.png');
ffmpeg(['-f','rawvideo','-pix_fmt','rgb24','-s','512x'+scenes.length*192,'-i','pipe:0','-frames:v','1','-compression_level','9','-y',out],atlas);
console.log(scenes.length+' stages, '+frames.length+' source frames → '+out);
