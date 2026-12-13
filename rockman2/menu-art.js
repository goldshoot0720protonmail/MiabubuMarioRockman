'use strict';

// The console grid is independent of the website size. All three menu screens
// are drawn from the current campaign, selected player and actual opponent atlas.
const RingMenuArt=(()=>{
  const alphabet={
    A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
    E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101311110f',H:'1111111f111111',
    I:'1f04040404041f',J:'0702020202120c',K:'11121418141211',L:'1010101010101f',
    M:'111b1515111111',N:'11191515131111',O:'0e11111111110e',P:'1e11111e101010',
    Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',
    U:'1111111111110e',V:'111111110a0a04',W:'1111111515150a',X:'11110a040a1111',
    Y:'11110a04040404',Z:'1f01020408101f',
    0:'0e11131519110e',1:'040c040404040e',2:'0e11010204081f',3:'1e01010e01011e',
    4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',
    8:'0e11110e11110e',9:'0e11110f01010e','/':'01010204081010','-':'0000001f000000'
  };
  const letters=Object.fromEntries(Object.entries(alphabet).map(([k,v])=>[k,v.match(/../g).map(h=>parseInt(h,16))]));
  function box(c,x,y,w,h,color){
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function type(c,s,x,y,color='#fff',spacing=2,bold=0){
    const step=5+spacing+bold;
    const left=Math.round(x-(step*s.length-spacing)/2);
    for(const [i,ch] of Array.from(s).entries()){
      letters[ch]?.forEach((bits,j)=>{
        for(let k=0;k<5;k++)if(bits&(16>>k))box(c,left+i*step+k,y+j,1+bold,1,color);
      });
    }
  }
  function text(c,s,x,y,size,color='#fff',max=200){
    c.textBaseline='middle';c.textAlign='center';
    c.font='900 '+size+'px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
    c.fillStyle=color;c.fillText(s,x,y,max);
  }
  function gleam(c,x,y,r,color){
    box(c,x-r,y,r*2+1,1,color);box(c,x,y-r,1,r*2+1,color);box(c,x,y,1,1,'white');
  }
  function stars(c,w,h){
    for(let j=1;j<96;j++){
      const x=(j*157+RingSeed*11)%w,y=(j*j*31+j*3+RingSeed*17)%h;
      if(j%17===0)gleam(c,x,y,1,'#6891e9');
      else box(c,x,y,1,1,['#20325d','#324779','#708ec2','#111a3c'][j%4]);
    }
  }
  // Custom glyphs. The offset per scanline gives the wordmark its forward lean.
  const logoLetters={
    M:['110000011','111000111','111101111','111111111','110111011','110010011','110000011','110000011','110000011'],
    I:Array(9).fill('111'),
    A:['0011100','0111110','1110111','1100011','1100011','1111111','1111111','1100011','1100011'],
    B:['1111110','1111111','1100011','1100011','1111110','1100011','1100011','1111111','1111110'],
    U:['1100011','1100011','1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
    2:['01111110','11111111','11000011','00000111','00001110','00011100','00111000','01110000','11100000','11111111','11111111'],
    3:['11111110','11111111','00000011','00000011','00000111','00111110','00000111','00000011','00000011','11111111','11111110'],
    4:['00001110','00011110','00111110','01101110','11001110','11001110','11111111','11111111','00001110','00001110','00001110'],
    5:['11111111','11111111','11000000','11000000','11111110','11111111','00000011','00000011','11000011','11111111','01111110'],
    6:['00111110','01111110','11100000','11000000','11111110','11111111','11000011','11000011','11000011','11111111','01111110'],
    X:['111000111','111000111','011101110','001111100','000111000','001111100','011101110','111000111','111000111']
  };
  function stamp(c,word,x,y,sx,sy,palette){
    const rows=logoLetters[word[0]].length*sy;
    for(const [dx,dy,edge] of [[-2,5,2],[0,0,2],[0,0,1],[0,0,0]]){
      let base=x;
      for(const ch of word){
        const glyph=logoLetters[ch];
        for(let j=0;j<rows;j++){
          let start=-1;
          const row=glyph[Math.floor(j/sy)];
          const ink=dy?'#050818':edge===2?'#070b24':edge===1?palette[0]:palette[1+Math.floor(j* (palette.length-1)/rows)];
          for(let k=0;k<=row.length;k++){
            if(row[k]==='1'){if(start<0)start=k;continue;}
            if(start<0)continue;
            const shift=Math.floor((rows-j)*.31);
            box(c,base+start*sx+shift+dx-edge,y+j+dy-edge,(k-start)*sx+edge*2,1+2*edge,ink);
            start=-1;
          }
        }
        base+=(glyph[0].length+1)*sx;
      }
    }
  }
  const sea=['#a8fcff','#fff','#53caff','#138efa','#2870ec','#2555c7','#0c398c','#42efff','#a1ffff','#fff'];
  const chrome=['#e7fdff','#fff','#a3c7ed','#4779b6','#2b4770','#0f1e49','#fbffff','#81d5ff','#3b8ec5','#fbffff'];
  const fire=['#fff3a3','#ffffbf','#ffdf5b','#ffb83d','#ff932b','#ff7825','#e7552d','#ff8051','#ff6552','#ff4656','#f92c4c','#b8174a'];
  const gold=['#fff3b6','#fff','#fff1b4','#ffc448','#eb8220','#a24420','#ffec98','#ffbe35','#f8851f','#fff0bb'];
  function logo(c,width){
    c.save();
    if(width===320){c.translate(12,0);c.scale(1.15,1.1);}
    for(let j=0;j<35;j++){
      const col=RingX?'#ad1534':j<7?'#fe4655':'#e31a50';
      box(c,12+j,47+j,205-j*2.1,1,col);
    }
    for(let i=0;i<3;i++)box(c,5+6*i,50+i*6,32,2,'#ff3156');
    const duo=RingId.length>1;
    stamp(c,'MIABUBU',duo?12:22,36,3,4,RingX?chrome:sea);
    if(RingX){
      stamp(c,'X',duo?164:181,18,5,7,gold);
      if(duo)stamp(c,RingId[1],207,34,4,4,RingId==='X3'?['#afffe1','#fcffcc','#64ffbe','#29d47b','#0c8450','#61ffe1','#27c181']:fire);
    }else stamp(c,RingId,185,15,5,6,fire);
    gleam(c,duo?38:48,36,4,'#fff');
    gleam(c,RingX?210:207,18,2,'#fff2ba');
    for(let k=0;k<2;k++){
      const x=61+100*k;
      box(c,x,90,20,1,'#5088cd');box(c,x+2,92,16,1,'#1c386e');
      gleam(c,k?155:85,90,2,'#ffce58');
    }
    text(c,RingEpisode.title.split('').join(' '),120,91,13,'#fffbe5',63);
    c.restore();
  }
  function hero(c,art,frame,x,y,size,flip){
    c.save();c.translate(x,y);c.scale(flip?-1:1,1);c.imageSmoothingEnabled=true;
    c.drawImage(art.hero,frame*144,0,144,160,-Math.floor(size*.45),-size,Math.round(size*.9),size);
    c.restore();
  }
  function skyline(c,w,h){
    for(let layer=0;layer<2;layer++){
      for(let i=0,x=-3;x<w;i++){
        const width=8+(i*113+layer*13)%16;
        const y=h-9-((i*31+RingSeed*23+layer*9)%32)-(!layer?8:0);
        const color=layer?'#08122c':'#0e2145';
        box(c,x,y,width,h-y,color);box(c,x+3,y-3,width-7,4,color);
        if(!(i%4)){box(c,x+4,y-14,1,11,'#1e3865');box(c,x+4,y-14,1,1,'#ff486e');}
        for(let a=x+2;a<x+width-2;a+=4)for(let b=y+3;b<h-2;b+=6){
          if((a*b+i)%7<3)box(c,a,b,2,3,['#2250a5','#407dec','#01a8bc','#c25e4b'][(a+b+i)%4]);
        }
        x+=width+2;
      }
    }
  }
  function roof(c,art){
    skyline(c,256,224);
    // Elevated observatory, paired cooling fins and a glass lift.
    box(c,207,110,54,114,'#151b34');box(c,209,112,47,112,'#7585a3');
    box(c,210,112,46,2,'#d1dffc');box(c,205,122,51,5,'#384263');
    for(let x=213;x<254;x+=9)box(c,x,117,6,2,'#1e3354');
    for(const x of [235,244]){box(c,x,88,2,25,'#405783');box(c,x,88,2,2,'#fe4864');}
    box(c,232,98,17,5,'#1a2e50');box(c,233,98,15,1,'#bbc6d3');
    box(c,167,149,89,80,'#0b1632');box(c,169,151,87,77,'#6a7fa6');
    for(const x of [172,201,230]){
      box(c,x,153,23,71,'#071229');box(c,x,153,2,71,'#c1e7ff');
      box(c,x+6,156,15,66,'#264a75');
      for(let j=0;j<3;j++){
        const y=160+j*22;
        box(c,x+7,y,12,17,'#091632');box(c,x+8,y+1,10,15,'#1869e9');
        for(let k=0;k<10;k++)box(c,x+8+k,y+12-k,1,4,'#6afaff');
        box(c,x+8,y+1,10,2,'#baf9ff');
      }
    }
    box(c,155,138,101,15,'#0b1022');box(c,158,139,98,11,'#7989ac');
    box(c,158,139,98,2,'#fffbe2');box(c,158,143,98,5,'#102035');
    for(let k=0;k<9;k++)box(c,161+12*k,144,7,2,k%3?'#65e6ff':'#fffec1');
    for(let j=0;j<2;j++){
      const x=149+j*8,y=163-j*9;
      box(c,x,y,8,70,'#060c1f');box(c,x+1,y+1,6,70,'#8ba0be');box(c,x+2,y+1,2,70,'#d8fbff');
      for(let k=y;k<224;k+=22)box(c,x,k,8,3,'#334471');
    }
    hero(c,art,0,196,139,39,true);
  }
  function planet(c,x,y,r,tint){
    for(let j=-r;j<r;j++){
      const w=Math.floor(Math.sqrt(r*r-j*j));
      box(c,x-w,y+j,2*w,1,tint);
      if(w>2)box(c,x-w+1,y+j,2*w-3,1,'#254281');
      const offset=Math.floor(w*.27+j*.2);
      for(let k=0;k<3;k++){
        const n=Math.floor(w*(.2+.16*k)+Math.sin(j*.7+k)*2);
        if(n>2)box(c,x-w+n,y+j,Math.max(1,offset/5),1,tint);
      }
      const shadow=Math.max(0,Math.min(2*w,Math.floor(w*.74-j*.32)));
      box(c,x-w+shadow,y+j,2*w-shadow,1,'#061028');
    }
  }
  function classicScene(c,art){
    if(RingId==='2'){roof(c,art);return;}
    if(RingId==='3'){
      planet(c,209,145,36,'#ffc077');
      skyline(c,256,224);
      hero(c,art,3,191,181,78,true);
    }else if(RingId==='4'){
      for(let i=0;i<44;i++)box(c,0,180+i,256,1,i<3?'#76ebff':i<8?'#087ab9':i<20?'#174396':'#0c204e');
      for(let i=0;i<75;i++)box(c,i*123%256,180+i*13%43,3+i%9,1,i%2?'#66b1ed':'#046399');
      for(let i=0;i<13;i++){
        const x=159+i*19%84,y=118+i*31%54;
        box(c,x,y,3,3,'#207de7');box(c,x,y,1,1,'#fff');
      }
      hero(c,art,4,200,186,77,true);
    }else if(RingId==='5'){
      for(let i=0;i<6;i++){
        const x=146+i*17,y=185-i*13+(i%2)*35;
        for(let j=0;j<34;j++)box(c,x+j,y-j,2,2,j<8?'#ffdf78':'#df3566');
        gleam(c,x,y,3,'#fff');
      }
      hero(c,art,3,185,178,70,true);
    }else{
      planet(c,217,166,62,'#56f6ff');skyline(c,256,224);
      hero(c,art,2,195,182,67,true);
    }
  }
  function horizon(c,w,h){
    const colors=['#2696ff','#37ffc9','#49cbf6','#9159ff'];
    const tint=colors[RingSeed-5],lift=RingId==='X4'?32:42;
    for(let x=0;x<w;x++){
      const edge=Math.round(h-lift+Math.pow(x-w*.27,2)*.0015);
      box(c,x,edge-3,1,5,'#214282');box(c,x,edge-1,1,3,tint);box(c,x,edge,1,1,'#e8ffff');
      for(let y=1;y<h-edge;y++){
        const n=Math.floor(7*Math.sin(.06*x+y*.23)+4*Math.sin(.14*x-y*.43)+Math.cos(.41*x+y)*3);
        box(c,x,edge+y,1,1,n>6?'#5080b5':n>2?'#2b478c':n>-3?'#162960':'#0c1a45');
      }
    }
    gleam(c,58,h-lift,6,'#c9fcff');
  }
  function title(m){
    const {ctx:c,width:w,height:h}=m;
    box(c,0,0,w,h,'#010207');stars(c,w,h);
    if(RingX){
      horizon(c,w,h);
      if(RingId==='X4')hero(c,m.art,4,267,214,78,true);
      else hero(c,m.art,3,211,183,56,true);
    }else classicScene(c,m.art);
    logo(c,w);
    for(const button of m.buttons){
      type(c,button.getAttribute('aria-label'),button.x,Math.round(button.y)-4,m.active===button?'#fff':'#94a7cd',2,1);
    }
    const footerX=RingX?w/2:81;
    box(c,footerX-47,h-18,94,13,'#01081bd9');
    type(c,'MIABUBU ARCADE',footerX,h-15,'#b2dbff',1);
  }
  function frame(c,x,y,w,h,tint,active){
    box(c,x,y,w,h,'#050b22');box(c,x+2,y+1,w-4,h-2,'#7c99c6');
    box(c,x+1,y+2,w-2,h-5,'#d7efff');box(c,x+2,y+3,w-4,h-5,'#3e5e93');
    box(c,x+3,y+3,w-6,h-6,'#060d2b');box(c,x+4,y+4,w-8,h-8,active?'#185aa6':'#0d2448');
    for(let j=6;j<h-5;j+=4)box(c,x+4,y+j,w-8,1,'#fff1');
    for(const i of [x+1,x+w-6])for(const j of [y+1,y+h-6]){
      box(c,i,j,5,5,'#041131');box(c,i+1,j+1,3,3,tint);box(c,i+1,j+1,1,1,'white');
    }
    box(c,x+8,y+1,w-16,2,tint);box(c,x+9,y+h-3,w-18,1,tint);
  }
  function face(m,i,x,y,size){
    const classic=RingId==='2'&&i<8;
    const sprite=classic?i+Number(i>=4):i;
    const c=m.ctx;
    c.save();c.imageSmoothingEnabled=true;c.beginPath();c.rect(x-size/2,y-size/2,size,size);c.clip();
    ringSprite(c,classic?m.art.classic:m.art.guardians,sprite,x,y+size*.09,size*1.14);
    c.restore();
  }
  function map(m){
    const c=m.ctx,w=m.width;
    const X4=RingId==='X4',top=X4?82:68,h=X4?76:85;
    const shades=RingId==='X2'?['#0662ba','#0999d0','#fbc667','#65ae33','#246a42','#865036']:
      RingId==='X3'?['#04346c','#087b9b','#e9cc8a','#5d963c','#23644f','#693d2d']:
        ['#021738','#02375b','#4ccfdd','#0a947b','#07545f','#073454'];
    box(c,0,top-2,w,h+4,'#7394b3');
    // Cache the terrain, then draw only the moving selection on top.
    if(!m.terrain){
      m.terrain=document.createElement('canvas');
      m.terrain.width=w;m.terrain.height=h;
      const surface=m.terrain.getContext('2d');
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=(i-w/2)/w*2,y=(j-h/2)/h*2;
      const z=1-1.3*x*x-1.4*y*y+.16*Math.sin(11*x+y*7)+.16*Math.cos(13*y+RingSeed*x)+.05*Math.sin(j*2.7+i*9);
      const k=z<-.12?0:z<0?1:z<.11?2:z<.35?3:z<.66?4:5;
      box(surface,i,j,1,1,shades[k]);
      }
    }
    c.drawImage(m.terrain,0,top);
    for(let j=0;j<68;j++)box(c,(j*77)%w,top+2+(j*37)%(h-5),3+j%8,1,'#ffffff32');
    const center=X4?114:w/2;
    for(let i=0;i<8;i++){
      const x=Math.round(center+Math.cos(i*.785+.34)*(X4?68:90));
      const y=Math.round(top+h/2+Math.sin(i*.785+.34)*(X4?26:28));
      box(c,x-5,y-3,11,8,'#050d25');box(c,x-4,y-4,9,7,'#7792bb');
      box(c,x-2,y-7,3,8,'#d1e7fa');box(c,x+1,y-6,2,9,'#334276');
      box(c,x-3,y-2,4,3,RingZones[i].color);
      if(i===m.zone.index){
        for(const a of [-1,1])for(const b of [-1,1]){
          box(c,x+8*a-(a>0?4:0),y+9*b,5,2,'#ffef4b');
          box(c,x+8*a,y+9*b-(b>0?4:0),2,6,'#ffef4b');
        }
      }
    }
  }
  function stages(m){
    const c=m.ctx,w=m.width,h=m.height,classic=!RingX;
    const base=['#0868d8','#1546b4','#0876b3','#3031b3','#1163ae','#273447','#142457','#194046','#092346'][RingSeed];
    box(c,0,0,w,h,base);
    if(classic){
      for(let i=0;i<w+h;i+=12){
        for(let y=0;y<h;y++)box(c,i-y,y,4,1,'#17378833');
      }
      for(let j=0;j<3;j++)for(let i=0;i<8;i++){
        box(c,0,29+64*j+i*3,w,1,i%2?'#92dcef':'#2998df');
      }
      box(c,0,0,w,13,'#061948');box(c,0,13,w,1,'#59e1ff');
      box(c,0,h-12,w,12,'#061948');
    }else{
      for(let x=2;x<w;x+=12)for(let y=2;y<h;y+=12){
        box(c,x,y,11,11,'#0002');box(c,x,y,2,1,'#7696b3');
      }
      if(RingId!=='X')map(m);
      else{
        for(let x=0;x<w;x+=16){
          box(c,x,91,15,50,'#0c1d39');box(c,x,92,14,1,'#a1bed8');
          for(let y=99;y<=134;y+=7)box(c,x,y,15,2,'#455986');
        }
      }
    }
    type(c,'STAGE SELECT',w/2,3,'#fff',2,1);
    const wins=m.actions.wins();
    m.slots.forEach(([x,y,a,b],i)=>{
      const button=m.buttons[i],z=button.zone;
      const active=button===m.active,tint=active?'#ffdf47':z.color;
      const main=i===8&&RingId==='X',gate=i===8;
      frame(c,x,y,a,b,tint,active);
      if(main){
        const z=m.zone;
        type(c,z.index<8?'STAGE 0'+(z.index+1):'FORTRESS',x+a/2,y+9,'#ffe67d',1);
        face(m,Math.min(z.index,8),x+a/2,y+43,48);
        text(c,z.name,x+a/2,y+75,10,'#f8fcff',a-14);
      }else{
        const size=Math.min(a,b)-10;
        face(m,i,x+a/2,y+b/2,size);
        if(gate&&RingId==='X4'){
          box(c,x+3,y+b-15,a-6,12,'#07142e');type(c,'FORTRESS',x+a/2,y+b-13,'#ffdc70',1);
        }
      }
      if(classic){
        const name=gate?'要塞':z.boss;
        box(c,x-4,y+b+1,a+8,13,'#062369');
        text(c,name,x+a/2,y+b+8,10,active?'#ffef7e':'#ffffff',a+4);
      }else if(!main&&RingId!=='X4'){
        const n=gate?'F':String(i+1);
        box(c,x+3,y+3,9,10,'#071630');
        type(c,n,x+7,y+4,active?'#ffd43d':'white',1);
      }
    });
    box(c,0,h-12,w,12,'#06122c');
    type(c,'MIABUBU '+RingId,49,h-10,'#81ebff',1);
    type(c,'CLEAR '+String(wins.length).padStart(2,'0')+'/'+RingZones.length,w-46,h-10,'#c7ffdc',1);
    if(RingX)text(c,m.zone.name,w/2,h-6,9,'#fff6ad',82);
  }
  function players(m){
    const c=m.ctx;
    box(c,0,0,320,240,'#070e28');stars(c,320,240);
    type(c,'PLAYER SELECT',160,17,'#fff',4,1);
    m.buttons.forEach((b,i)=>{
      const x=i*156+6,tint=i?'#ff6571':'#33e9ff';
      frame(c,x,42,150,156,tint,m.active===b);
      for(let j=0;j<14;j++){
        const y=54+j*9;
        box(c,x+7+j*3,y,135-j*5,2,i?'#a83c62':'#237dc3');
      }
      if(i){
        for(let j=0;j<6;j++){
          c.beginPath();c.arc(x+75,113,57+j,-.6,2.13);
          c.strokeStyle=j===3?'#fff':j<3?'#6affce':'#0cc8a4';c.lineWidth=1;c.stroke();
        }
      }
      hero(c,m.art,i?3:4,x+75,171,123,!!i);
      box(c,x+6,171,138,20,'#05152b');
      type(c,i?'ZERO':'X',x+75,177,tint,3,1);
    });
    text(c,m.buttons.indexOf(m.active)?'ZERO　近身連斬':'X　蓄力射擊',160,220,13,'#ffea7b');
  }
  return {title,stages,players,type,text};
})();
