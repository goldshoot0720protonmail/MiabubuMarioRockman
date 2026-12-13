'use strict';
// Usage: node tools/fc/extract.cjs 2 /path/to/video.mp4
// The recipes address 256 × 224 source pixels at 15 samples per second.
const {readFrames,savePNG}=require('./frames.cjs');
const path=require('node:path');
const assert=require('node:assert/strict');
const [episode,source]=process.argv.slice(2);
assert(/^[2-5]$/.test(episode)&&source,'Expected episode and local video file');
const scenes=require('./scenes'+episode+'.cjs');
const pixels=readFrames(source,scenes.flat(2).map(([time])=>time));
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
savePNG(out,atlas,512,192*scenes.length);
console.log(scenes.length+' stages, '+pixels.size+' source frames → '+out);
