'use strict';

const RockStory=(()=>{
  const lines={
    cut:['快退後！我的剪刀停不下來，連樹上的鳥巢都快剪到了！','剪刀終於聽話了。那窩小鳥，還好嗎？','放心，三隻都在。牠們剛學會拍翅膀呢。'],
    elec:['別碰開關！我一鬆手，整座城就會斷電。','電流穩下來了！我還以為再也看不見那些燈了。','你看，山腳下的路燈，一盞接一盞亮起來了。'],
    ice:['研究所的門都凍住了。誰叫我把海面也封起來的？','我聽到破冰船的汽笛了。大家還在等我領航嗎？','船長留了個靠窗的位子。快去吧！'],
    fire:['爐門鎖死了！再不降溫，火就要燒到街上了！','火勢小了。這雙手明明是用來守護大家的……','你守住了爐門。外面的房子，一間也沒燒到。'],
    bomb:['拆除名單被換掉了！下一棟竟然是工地旁的學校。','倒數停了。我得去把剩下的炸彈全收回來。','我跟你一起找。放學前，讓孩子們安心走回家。'],
    guts:['吊臂卡住了！我得撐住這塊岩石，你快把工人帶走！','人都撤出來了嗎？我快撐不住啦！','最後一個人也平安了。好了，可以放手了！'],
    wily1:['城門裂開了。那團黃色的東西，怎麼還在動？','碎塊又聚在一起了，這次卻沒睜開眼睛。','黃色惡魔停機了。快穿過大門，我在裡面等你。'],
    wily2:['鏡子裡的我，怎麼比我先舉起了手？','我停下來，它也跟著停了。博士，它會做夢嗎？','或許會。把它帶回來吧，我想聽聽它自己的聲音。'],
    wily3:['水位一直在升。那些泡泡裡藏著什麼？','最後一個泡泡破了。水退了，底下有一扇門！','門後就是控制室。這一次，威利無處可逃了。'],
    wily4:['六個夥伴都醒了。威利博士，輪到你把控制器交出來了！']
  };
  const page=(scene,who,text,label,action)=>({scene,who,text,label,action});
  function start(id,opening){
    const hero=ArcadeCharacters.selected('rockman').name, zone=ROCK_META[id][4];
    const pages=[];
    if(opening&&ROCK_MASTERS.includes(id))
      pages.push(page('alarm','萊特博士','威利改寫了六位夥伴的指令。請把他們帶回來，一個都不能少。','緊急通訊'));
    if(id==='wily1'){
      pages.push(page('banner','威利博士','你竟然解開了六道控制指令！有膽量就到我的城堡來。','威利城現身'));
      pages.push(page('saucer',hero,'那是威利的飛碟！博士，我跟著它走，你幫我記下航線。','追蹤飛碟'));
    }
    const master=ROCK_MASTERS.includes(id);
    pages.push(page(master?'banner':id==='wily4'?'machine':'fort',master?ROCK_META[id][0]:hero,lines[id][0],zone,'出發'));
    return pages;
  }
  function clear(id){
    const hero=ArcadeCharacters.selected('rockman').name;
    if(id==='wily4')return [
      page('surrender','威利博士','我投降！快把機器停下來，我這就解除所有控制！','威利城 IV'),
      page('surrender',hero,'控制器已經關了。博士，站得起來嗎？我扶你出去。','最後的決戰'),
      page('mountains','萊特博士','六位夥伴都回來了。電車重新開動，海上的船也靠岸了。','世界重回和平'),
      page('home','蘿露','歡迎回家！大家說好了，等你回來才開飯。','旅程的終點'),
      page('home',hero,'我回來了！這次，我們一個都沒少。','全關通過','查看戰果')
    ];
    const master=ROCK_MASTERS.includes(id);
    return [
      page('clear',master?ROCK_META[id][0]:hero,lines[id][1],ROCK_META[id][4]+'　通關'),
      page('clear',master?hero:'萊特博士',lines[id][2],master?'取得 '+ROCK_WEAPONS[id][1]:'下一區已開放','查看戰果')
    ];
  }
  function paint(c,view,id,scene,t){
    const sheet=view.art.get('assets/new/fc1.png');
    const blit=(x,y,w,h,dx,dy)=>c.drawImage(sheet,x,y,w,h,dx,dy,w,h);
    const hero=(x,y,frame=0)=>c.drawImage(view.hero,144*frame,0,144,160,x-14,y-31,28,31);
    const bob=Math.round(2*Math.sin(t*4));
    const master=ROCK_MASTERS.indexOf(id);
    c.fillStyle='black';c.fillRect(0,0,256,120);
    if(scene==='mountains'||scene==='home'){
      if(scene==='mountains'){
        const offset=Math.floor(t*22)%256;
        blit(0,672,256,120,-offset,0);
        blit(0,672,256,120,256-offset,0);
        hero(112,106,1+Math.floor(t*7)%2);
      }else{
        blit(0,792,256,120,0,0);
        const x=Math.max(126,225-Math.floor(t*58));
        c.translate(x,0);c.scale(-1,1);
        hero(0,105,x>126?1+Math.floor(t*7)%2:0);
      }
    }else if(scene==='machine'||scene==='surrender'){
      for(let x=0;x<256;x+=64)blit(96,624,64,16,x,106);
      if(scene==='machine')blit(0,448,104,112,129,-5+bob);
      else blit(0,560,96,106,79,0);
      hero(39,106);
    }else if(scene==='banner'||scene==='saucer'){
      c.fillStyle='#076bf2';c.fillRect(0,0,256,120);
      blit(0,(master<0?6:master)*64,256,64,0,28);
      if(scene==='saucer'){
        c.fillStyle='#12395a';c.fillRect(0,28,256,64);
        blit(t<1.4?96:160,560,64,64,64+Math.round(Math.min(1,Math.max(0,t-1.4))*84),20+bob);
      }
    }else if(scene==='alarm'){
      c.fillStyle='#0c2964';c.fillRect(0,0,256,120);
      for(let i=0;i<6;i++){
        const x=10+i*40;
        c.fillStyle='#66e0ff';c.fillRect(x,20,36,38);
        blit(78,64*i+14,32,34,x+2,22);
      }
      hero(128,104);
    }else{
      const room=view.art.get('assets/new/'+id+'-rooms.png');
      const last=window.ROCK_LEVELS.find(l=>l.id===id).rooms.length-1;
      const cols=room.width/256;
      c.drawImage(room,(last%cols)*256,Math.floor(last/cols)*240+88,256,120,0,0,256,120);
      hero(68,98,scene==='clear'?3:0);
      if(master>=0)c.drawImage(view.robots,...ROBOT_ART[id+'0'],162,64,31,32);
      else if(id==='wily2'){c.translate(188,0);c.scale(-1,1);hero(0,98);}
      else{
        const name=id==='wily1'?'devil':'bubbles';
        c.drawImage(view.robots,...ROBOT_ART[name+'0'],154,43+bob,54,54);
      }
    }
  }
  return {start,clear,paint};
})();
