'use strict';
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const width=256, height=224, bytes=width*height*3;
function ffmpeg(args,input,maxBuffer){
  const run=spawnSync('ffmpeg',['-nostdin','-v','error',...args],{input,maxBuffer});
  if(run.error)throw run.error;
  if(run.status)throw new Error(run.stderr.toString());
  return run.stdout;
}
function decode(source,frames){
  if(source.endsWith('.rgb')){
    const fd=fs.openSync(source,'r'),data=Buffer.alloc(frames.length*bytes);
    frames.forEach((f,i)=>assert.equal(fs.readSync(fd,data,i*bytes,bytes,f*bytes),bytes));
    fs.closeSync(fd);
    return data;
  }
  const select=frames.map(n=>'eq(n,'+n*4+')').join('+');
  const data=ffmpeg(['-i',source,'-an','-vf',"select='"+select+"',scale=256:224:flags=neighbor,format=rgb24",
    '-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],null,bytes*(frames.length+1));
  assert.equal(data.length,frames.length*bytes,'Missing source frames');
  return data;
}
// Suppress video compression noise without interpolating neighboring pixels.
// Each screen has its own small palette. Keep the peaks in its RGB histogram.
function quantize(frame,minCount){
  const hist=new Map(),palette=[];
  for(let i=0;i<bytes;i+=3){
    const key=frame.readUIntBE(i,3)&0xf8f8f8;
    hist.set(key,(hist.get(key)||0)+1);
  }
  function distance(a,b){
    return ((a>>16)-(b>>16))**2+((a>>8&255)-(b>>8&255))**2+((a&255)-(b&255))**2;
  }
  for(const [key,count] of [...hist].sort((a,b)=>b[1]-a[1])){
    if(count<minCount)break;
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

function readFrames(source,times,minCount=35){
  const frames=[...new Set(times.map(t=>Math.round(t*15)))].sort((a,b)=>a-b);
  const data=decode(source,frames);
  return new Map(frames.map((f,i)=>[f,quantize(data.subarray(i*bytes,(i+1)*bytes),minCount)]));
}
function savePNG(out,atlas,w,h){
  assert.equal(atlas.length,w*h*3);
  ffmpeg(['-f','rawvideo','-pix_fmt','rgb24','-s',w+'x'+h,'-i','pipe:0','-frames:v','1','-compression_level','9','-y',out],atlas);
}
module.exports={readFrames,savePNG};
