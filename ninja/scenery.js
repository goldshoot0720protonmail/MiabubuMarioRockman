'use strict';

// 前景火焰與樓面以 320 × 280 的像素格繪製，街景以較慢的速度捲動。
class NinjaStreet {
  constructor(images){
    this.images=images;
    this.mall=document.createElement('canvas');
    this.mall.width=376;this.mall.height=98;
    this.buildMall(this.mall.getContext('2d'));
    this.fire=document.createElement('canvas');
    this.fire.width=320;this.fire.height=41;
    this.flame=this.fire.getContext('2d');
    this.fireFrame=-1;
    this.colors=[
      ['#287e90','#1d566b','#c2fbeb','#9b7008','#c7921d'],
      ['#673f62','#47284c','#f2a580','#6b3943','#dd8152'],
      ['#3e5080','#202454','#80e9ff','#262e51','#fbc34c'],
      ['#574683','#33245a','#d894df','#613355','#fca3bb'],
      ['#584152','#301f36','#e39857','#552e39','#fea539'],
      ['#286790','#0a3f74','#76f8ff','#212560','#5fcefa']
    ];
  }
  buildMall(c){
    const ink='#14111b',gold='#a97900',mint='#39c6d2',cream='#fff9e5';
    function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
    box(0,0,376,98,ink);
    for(let start=-15;start<376;start+=128){
      box(start,10,128,75,cream);
      for(let i=0;i<128;i+=2)for(let y=12;y<84;y+=4)
        box(start+i,y+(i%4?2:0),2,2,'#d3caca');
      box(start,80,128,12,ink);box(start,82,128,8,gold);
      for(let j=0;j<128;j+=4)box(start+j,11,2,2,gold);
      // 月爪商店的招牌與立柱
      const x=start+30;
      box(x,29,38,27,ink);box(x+2,31,34,22,cream);box(x+4,32,30,20,gold);
      box(x+5,33,28,18,'#231836');box(x+10,57,18,2,ink);
      for(let i=0;i<4;i++)box(x+10+i*5,i===0||i===3?39:36,4,4,'#ffdd67');
      box(x+14,44,11,4,'#ffdd67');box(x+16,41,7,4,'#ffdd67');
      box(x+8,49,22,1,mint);
      for(const s of [start,start+76]){
        box(s,8,10,86,ink);box(s+2,9,6,84,'#a69b99');box(s+2,9,2,84,cream);
        box(s+4,33,3,8,ink);box(s+4,33,1,6,'#ffdc60');
      }
      // 一對對金色玻璃門，破裂的窗格露出夜空
      const d=start+86;
      box(d,8,42,85,ink);
      for(let i=0;i<2;i++){
        const k=d+3+i*19;
        box(k,12,17,77,cream);box(k+2,13,14,74,gold);
        box(k+7,12,2,76,ink);box(k,47,17,6,ink);
        box(k+1,48,15,1,'#ffc943');box(k+12,54,2,9,cream);
        for(let n=0;n<16;n++){
          const h=(i?5:16)+(15-n)*1.4+(n%4===0?4:0);
          box(k+n,12,1,Math.floor(h),ink);
          if(n%3!==0)box(k+n,12+Math.floor(h),1,2,cream);
        }
        box(k+4,18,1,5,'#ffce40');box(k+10,30,1,10,cream);
      }
    }
    for(const x of [1,143,353]){
      box(x,4,20,91,ink);box(x+2,7,16,87,'#116883');box(x+2,8,3,85,cream);
      box(x+7,8,3,85,ink);box(x+12,8,4,85,mint);box(x+17,8,1,85,cream);
      for(const y of [8,83]){box(x,y,20,4,ink);box(x+2,y,15,2,mint);}
    }
    box(0,0,376,9,'#c4baba');box(0,0,376,2,cream);box(0,9,376,1,ink);
    box(0,94,376,4,gold);
  }
  draw(c,g){
    const [base,shadow,rim,curb,accent]=this.colors[g.index];
    const cam=Math.round(g.cam),w=Ninja.W,h=Ninja.H;
    c.fillStyle=base;c.fillRect(0,50,w,h-50);
    c.imageSmoothingEnabled=true;
    c.drawImage(this.images[Math.floor(g.index/3)],0,[3,329,655][g.index%3],
      1610,316,-Math.round(cam*.34),50,510,99);
    c.imageSmoothingEnabled=false;
    if(g.index===0 && cam<this.mall.width)c.drawImage(this.mall,-cam,50);
    c.fillStyle=curb;c.fillRect(0,147,w,18);
    c.fillStyle=accent;c.fillRect(0,148,w,2);
    if(g.index){
      for(let x=-(cam%24);x<w;x+=24){
        c.fillRect(x,152,15,3);
        c.fillStyle=shadow;c.fillRect(x+16,151,2,12);
        c.fillStyle=accent;
      }
    }
    c.lineWidth=1.7;
    for(let x=-(cam%96)-96;x<w+96;x+=96){
      const x2=x+(x-160)*.88;
      c.strokeStyle=shadow;c.beginPath();c.moveTo(x,147);c.lineTo(x2,h);c.stroke();
      c.lineWidth=.75;c.strokeStyle=rim;c.beginPath();c.moveTo(x+1,147);c.lineTo(x2+1,h);c.stroke();
      c.lineWidth=1.7;
    }
    for(const y of [168,220,266]){
      c.fillStyle=shadow;c.fillRect(0,y,w,3);c.fillStyle=rim;c.fillRect(0,y+1,w,1);
    }
    if(!g.index)return;
    c.fillStyle=shadow;c.fillRect(0,247,w,33);
    c.fillStyle=rim;c.fillRect(0,248,w,1);
    for(let x=-(cam*2%40);x<w;x+=40){
      c.fillStyle=curb;c.fillRect(x,252,38,23);
      c.fillStyle=accent;c.fillRect(x,253,38,3);c.fillRect(x+3,268,3,3);
      c.fillStyle=shadow;c.fillRect(x+11,260,17,9);
    }
    if(g.index===2){
      c.fillStyle=rim;
      for(let i=0;i<10;i++)c.fillRect(320-((g.t*200+i*47)%364),58+8*i,34,1);
    }
  }
  foreground(c,g){
    if(g.index===0){
      const tick=Math.floor(g.t*15);
      if(this.fireFrame!==tick){
        this.fireFrame=tick;
        const f=this.flame;
        f.clearRect(0,0,320,41);
        let seed=tick+479;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        for(let x=0;x<320;x++){
          const flicker=4*Math.sin(x*.22+tick*.6)+3*Math.sin(x*.49-tick*.42);
          const edge=15+Math.floor(flicker-7*rand());
          f.fillStyle='#db4312';f.fillRect(x,edge,1,41);
          if(rand()<.4)f.fillRect(x,edge-2-Math.floor(6*rand()),1,2);
          f.fillStyle='#ff8320';f.fillRect(x,16+Math.floor(flicker*.6+rand()*6),1,41);
          f.fillStyle='#ffdc59';f.fillRect(x,21+Math.floor(flicker+rand()*7),1,41);
          f.fillStyle='#fff9d9';f.fillRect(x,26+Math.floor(flicker*.7+rand()*7),1,41);
          for(let j=0;j<5;j++){
            f.fillStyle=rand()>.5?'#fffbc6':'#ed5313';
            f.fillRect(x,Math.floor(15+rand()*20),2,1);
          }
        }
      }
      c.drawImage(this.fire,0,239);
    }
    c.fillStyle=['#ff9233','#ffcf96','#9af5ff','#f7b4ff','#ff9b52','#adffff'][g.index];
    for(let i=0;i<17;i++){
      const y=(i*117+g.t*29)%182;
      const x=(i*53+g.t*15+Math.sin(g.t+i)*11)%320;
      c.fillRect(Math.round(x),Math.round(g.index===3?54+y:245-y),i%3?1:2,2);
    }
  }
}
