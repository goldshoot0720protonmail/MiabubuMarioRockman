'use strict';
// Optional patches replace the HUD, sprites or text with clean samples.
// A single frame number can be shared by all rectangles of a scene.
module.exports=function scene(time,sky,rim,base,...patches){
  const layer=([x,y,w=32,h=16,t=time],...target)=>[t,x,y,w,h,...target];
  return [layer(sky),...patches.map(([crop,...target])=>layer(crop,...target)),
    layer(rim,0,144,256,16),layer(base||rim,0,160,256,32)];
};
