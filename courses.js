// Coordinates in the source maps increase upwards in half-sized NES pixels.
const COURSE_IDS=['1-1',...Object.keys(COURSE_LAYOUTS)];
const COURSE_NAMES=[
 '初始原野','地下通道','樹冠之間','第一座城堡','藤蔓原野','珊瑚海底','飛魚長橋','熔岩城堡',
 '夜色原野','夜間行軍','月下樹梢','旋火城堡','雲端追兵','地下分岔','蘑菇高地','迴廊迷宮',
 '砲台平原','跳台山谷','高空砲火','雙重火棒','夜空刺龜','水管原野','霜白樹梢','火焰迴廊',
 '鋼砲陣地','深海航道','飛魚大橋','多層迷宮','漫長原野','飛彈與階梯','鐵鎚防線','庫巴的最後城堡'
];
const courseName=id=>COURSE_NAMES[COURSE_IDS.indexOf(id)]||id;
function courseTime(id){
  if(['3-1','4-4'].includes(id))return 400;
  if(id==='5-1')return 300;
  return COURSE_LAYOUTS[id]?.time||400;
}
function decorateArea(area,setting){
  return Object.assign(area,{setting,water:setting.includes('Underwater'),fort:setting.includes('Castle'),
    night:setting.includes('Night'),solids:[],decor:[],liquids:[],platforms:[],hazards:[],vines:[],gates:[],sections:[],sectionMarks:new Set()});
}
function createCourse(id){
  if(id==='1-1'){
    const main=decorateArea(buildArea(),'Overworld'),bonus=decorateArea(buildArea(true),'Underworld');
    main.goal={type:'flag',pole:POLE,door:DOOR,base:GROUND};
    main.pipes.find(p=>p.entry).target=2;main.pipes[4].entrance=1;bonus.pipes[0].target=1;
    return {areas:[main,bonus],locations:[{},{entry:'PipeVertical'},{area:1}],checkpoint:82*TILE};
  }
  const def=COURSE_LAYOUTS[id];
  const areas=def.areas.map(a=>compileArea(a,id));
  const course={areas,locations:def.locations,checkpoint:null};
  if(id.endsWith('-4') || id.startsWith('8-'))return course;
  const index=def.locations[0].entry==='Walking'?1:0,main=areas[index];
  // Store a respawn on a permanent surface with clearance for the player's body.
  const target=id==='1-2'?1344:main.width*.48;
  const surfaces=main.solids.filter(s=>s.w>=24 && s.y>=48 && s.y<=GROUND);
  const obstacles=[...main.solids,...main.pipes,...main.tiles.values()].filter(s=>!s.hidden);
  const candidates=surfaces.map(s=>({x:Math.max(s.x+3,Math.min(target,s.x+s.w-16)),y:s.y}))
    .filter(p=>!obstacles.some(s=>p.x+12>s.x && p.x<s.x+s.w && p.y-24<s.y+s.h && p.y>s.y))
    .sort((a,b)=>Math.abs(a.x-target)-Math.abs(b.x-target));
  if(candidates.length && Math.abs(candidates[0].x-target)<main.width*.2){
    course.checkpoint=candidates[0].x;course.checkpointGround=candidates[0].y;course.checkpointArea=index;
  }
  return course;
}
function compileArea(spec,id){
  const a=decorateArea({underground:spec.setting.includes('Underworld'),width:0,
    tiles:new Map(),pipes:[],enemies:[],coins:[],items:[],effects:[],shots:[]},spec.setting);
  a.exit=spec.exit;
  const ground=a.fort?'castleStone':a.underground?'bedrock':a.water?'bedrock':'earth';
  const stone=a.fort?'castleStone':a.water?'bedrock':spec.setting.startsWith('Sky')?'cloud1':'step';
  function extent(x){a.width=Math.max(a.width,x);}
  function rect(x,y,w,h,art,extra={}){
    if(w<=0||h<=0)return;
    a.solids.push({x,y,w,h,art,...extra});extent(x+w);
  }
  function decor(x,y,w,h,art){a.decor.push({x,y,w,h,art});extent(x+w);}
  function platform(x,y,w,kind,extra={}){
    const p={x,y,w,h:8,baseX:x,baseY:y,kind,travel:0,age:0,...extra};a.platforms.push(p);extent(x+w);return p;
  }
  function place(o,offset=0,section=-1,stretch=1){
    const type=o.macro||o.thing, x=2*((o.x||0)+offset),y=GROUND-2*(o.y||0);
    const w=2*(o.width||8)*stretch,h=o.height==='Infinity'?Math.max(16,256-y):2*(o.height||8);
    switch(type){
      case 'Pattern':
        if(o.pattern==='BackCloud'){
          a.cloudBackdrop=true;
          const clouds=[[2,28,64],[1,76,32],[2,148,72],[1,228,0],[1,284,32],[1,308,40],[1,372,0]];
          for(let repeat=0;repeat<(o.repeat||1);repeat++){
            clouds.forEach(([size,dx,dy],i)=>{
              if(!o.skips?.includes(i))a.decor.push({x:x+2*(384*repeat+dx),y:y-2*(dy+12),w:size===2?48:32,h:24,art:'cloud'+size});
            });
          }
        }
        break;
      case 'Fill':
        for(let i=0;i<(o.xnum||1);i++)for(let j=0;j<(o.ynum||o.yum||1);j++)
          place({...o,macro:null,x:(o.x||0)+i*(o.xwidth||8),y:(o.y||0)+j*(o.yheight||o.Yheight||8)},offset,section);
        break;
      case 'Floor':rect(x,y,w,Math.max(16,248-y),ground);break;
      case 'Stone':rect(x,y,w,h,stone);break;
      case 'Ceiling':
        for(let i=0;i<w/16;i++)place({thing:'Brick',x:x/2+i*8,y:88});break;
      case 'Block':case 'Brick':{
        const bx=Math.round(x/16),by=Math.round(y/16);
        const contents=o.contents, vine=Array.isArray(contents);
        const content=vine?'vine':({Coin:type==='Brick'?'multi':'coin',Mushroom:'power',Mushroom1Up:'oneUp',Star:'star'})[contents]||(type==='Block'?'coin':'');
        a.tiles.set(by*1024+bx,{x:bx*16,y:by*16,w:16,h:16,art:type==='Block'?'question':a.underground?'bluebrick':'brick',
          content,hidden:!!o.hidden,bump:0,coins:content==='multi'?10:0,target:vine?(contents[1].transport??contents[1].entrance):undefined});extent(x+16);break;
      }
      case 'Pipe':case 'PipeVertical':case 'PipeHorizontal':{
        const side=type==='PipeHorizontal',len=type==='Pipe' && o.height!=='Infinity'?2*(o.height||16):0;
        const py=y-len,pw=side?2*(o.width||16):32,ph=side?(o.small?16:32):o.height==='Infinity'?Math.max(16,248-py):len||h;
        const pipe={x,y:py,w:pw,h:ph,side,target:o.transport,entrance:o.entrance};a.pipes.push(pipe);extent(x+pw);
        if(o.piranha||o.Piranha)a.enemies.push(makeCourseEnemy('Piranha',x+8,py,o));
        break;
      }
      case 'Coin':a.coins.push({x,y,w:10,h:14});extent(x+10);break;
      case 'Tree':case 'Shroom':{
        const tree=type==='Tree',trunkW=tree?Math.max(12,w-32):12;
        const tx=x+(w-trunkW)/2;
        rect(x,y,w,14,tree?'treeTop':'shroomTop');
        if(o.solidTrunk)rect(tx,y+14,trunkW,248-y-14,tree?'trunk':'shroomStem');
        else decor(tx,y+14,trunkW,248-y-14,tree?'trunk':'shroomStem');
        break;
      }
      case 'Bridge':
        rect(x,y,w,8,'bridge');if(o.begin)rect(x,y+8,16,248-y-8,stone);if(o.end)rect(x+w-16,y+8,16,248-y-8,stone);break;
      case 'Water':a.liquids.push({x,y:y+2,w,h:Math.max(8,248-y),lava:a.fort&&!a.water});extent(x+w);break;
      case 'Coral':rect(x,y,w,h,'coral');break;
      case 'Springboard':rect(x,y,16,GROUND-y,'spring',{spring:true});break;
      case 'Cannon':rect(x,y,w,h,'cannon');if(!o.nofire)a.hazards.push({type:'cannon',x,y});break;
      case 'CastleBlock':if(!o.hidden)rect(x,y,16,16,'firebarMount');
        if(o.fireballs)a.hazards.push({type:'firebar',x:x+8,y:y+8,count:o.fireballs,speed:o.speed??1,direction:o.direction??-1});break;
      case 'Goomba':case 'Koopa':case 'Beetle':case 'Blooper':case 'CheepCheep':case 'Lakitu':case 'HammerBro':case 'Podoboo':
        a.enemies.push(makeCourseEnemy(type,x,y,o));extent(x+16);break;
      case 'CheepsStart':case 'BulletBillsStart':
        a.hazards.push({type:type==='CheepsStart'?'fishZone':'bulletZone',x,end:Infinity});break;
      case 'CheepsStop':case 'BulletBillsStop':{
        const z=a.hazards.findLast(v=>v.type===(type==='CheepsStop'?'fishZone':'bulletZone'));if(z)z.end=x;break;}
      case 'LakituStop':a.hazards.push({type:'lakituStop',x});break;
      case 'Platform':
        platform(x,y,w,o.sliding?'slide':o.floating?'float':o.falling?'fall':o.transport?'ferry':'fixed',
          {low:o.sliding?2*((o.begin||0)+offset):GROUND-2*(o.end||0),high:o.sliding?2*((o.end||0)+offset):GROUND-2*(o.begin||0),speed:32*(o.speed||1)});break;
      case 'PlatformGenerator':
        for(const shift of [0,112])platform(x,shift,w,'lift',{sign:o.direction||1});break;
      case 'Scale':{
        const leftW=(o.widthLeft||24)*2,rightW=(o.widthRight||24)*2,r=x+(o.between||40)*2;
        const l=platform(x-leftW/2,y+2*(o.dropLeft||24),leftW,'scale',{ropeY:y});
        const right=platform(r-rightW/2,y+2*(o.dropRight||24),rightW,'scale',{ropeY:y});
        l.other=right;right.other=l;break;}
      case 'WarpWorld':
        o.warps.forEach((world,i)=>place({macro:'Pipe',x:x/2+8+i*32,height:24,transport:{map:world+'-1'}}));break;
      case 'StartInsideCastle':
        for(const [d,wide,rise] of [[0,48,96],[48,16,80],[64,16,64],[80,Math.max(w-80,0),48]])rect(x+d,y-rise,wide,248-y+rise,'castleStone');break;
      case 'EndOutsideCastle':{
        const castle=x+2*(o.castleDistance||(o.large?24:32));a.goal={type:'flag',pole:x+8,door:castle+40,base:y,large:o.large,castleX:castle,walls:o.walls||8};
        rect(x,y-16,16,16,'step');extent(a.goal.door+64);break;}
      case 'EndInsideCastle':{
        rect(x,y-176,512,16,'castleStone');rect(x,y-48,208,8,'bridge',{bossBridge:true});
        rect(x+208,y,304,248-y,'castleStone');rect(x+208,y-64,48,64,'castleStone');
        rect(x+224,y-160,32,48,'castleStone');a.liquids.push({x,y:y+4,w:208,h:44,lava:true});
        a.goal={type:'axe',x:x+208,y:y-82,w:16,h:22,door:x+390,base:y,npc:o.npc==='Peach'?'peach':'toad'};
        a.enemies.push(makeCourseEnemy('Bowser',x+138,y-84,{...o,spawnType:o.spawnType||'Goomba',world:Number(id[0])}));break;}
      case 'CastleSmall':case 'CastleLarge':{
        const cw=type==='CastleSmall'?80:128;decor(x,y-cw,cw,cw,'castle');break;}
      case 'CastleWall':decor(x,y,w,GROUND-y,'castlebrick');break;
      case 'PlantLarge':case 'PlantSmall':decor(x,y,24,GROUND-y,'bush1');break;
      case 'Fence':decor(x,y,w,12,'bridge');break;
      case 'Cloud1':case 'Cloud2':decor(x,y,type==='Cloud1'?32:48,20,'cloud1');break;
      case 'SectionPass':case 'SectionFail':
        a.gates.push({x,y,w,h:2*(o.height||24),section,pass:type==='SectionPass'});break;
      case 'SectionDecider':a.gates.push({x,section,decide:true,fail:o.fail||0});break;
    }
  }
  for(const o of spec.creation)place(o);
  if(spec.sections){
    let offset=spec.creation.find(o=>o.macro==='Section')?.x||0;
    spec.sections.forEach((s,i)=>{
      a.sections[i]=offset*2;
      for(const mode of ['before','stretch','after']){
        const part=s[mode];if(!part)continue;
        const factor=mode==='stretch'?16:1;
        for(const o of part.creation)place(o,offset,i,factor);
        const next=part.creation.find(o=>o.macro==='Section');
        offset+=(next?(next.x||0):part.width)*factor;
      }
      if(id==='8-4')a.gates.push({x:offset*2-8,loop:true,section:i});
    });
  }
  a.width=Math.max(a.width,256);
  return a;
}
