'use strict';
// Optional build tool. Pass pairs of 1920x1080 user-provided frames in game
// order (title, select), followed by the X4 player-select frame.
// The runtime only needs the packed game tiles. No desktop pixels or metadata.
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs');
const ids=['2','3','4','5','6','X','X2','X3','X4'];
const files=process.argv.slice(2);
if(files.length!==19)throw Error('Expected 9 pairs and one player-select frame');
function read(file){
  const src=PNG.sync.read(fs.readFileSync(file));
  if(src.width!==1920||src.height!==1080)throw Error('Expected a 1920 × 1080 capture');
  return src;
}
for(const [index,id] of ids.entries()){
  const ps=id==='X4',wide=id.startsWith('X');
  const width=ps?320:256,height=ps?240:224;
  const sheet=new PNG({width,height:height*(ps?3:2)});
  for(let panel=0;panel<(ps?3:2);panel++){
    const src=read(files[index*2+panel]);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      let u=x,v=y;
      const offset=(width*(y+height*panel)+x)*4;
      sheet.data[offset+3]=255;
      // Restrict sampling to the visible game rectangle. Omit the player
      // controls, seek bar, picture-in-picture icon and chapter caption.
      if(ps){
        // A small video watermark overlaps the bottom-left corner.
        if(panel===2&&(y<39||y>=201))continue;
        if(panel===0&&y>=207&&y<=215)continue;
        if(y>=212&&x<61)u=319-x;
        if(y>=209&&y<=211)v=y===209?208:212;
      }else{
        if(y>=195&&y<=197)v=y<197?194:198;
        if(!panel&&wide&&y>=195)continue;
        if(panel&&wide&&y>=203&&y<=218&&x<44)u=255-x;
        if(x>=228&&x<249&&y>=137&&y<=157&&id!=='X'&&id!=='X2'&&id!=='X3'){
          if(!panel&&id!=='2')continue;
          if(panel&&id!=='2')u=x<232?x-80:x-160;
        }
      }
      if(!wide&&panel&&y>=192&&y<=199&&x>=9){u=14;v=85;}
      if(!wide&&!panel&&['4','5'].includes(id)&&x<166&&y>=191&&y<202)continue;
      const px=ps?472+u*3+1:542+Math.floor((u+.5)*822/256);
      const py=ps?226+v*3+1:226+Math.floor((v+.5)*720/224);
      src.data.copy(sheet.data,offset,(src.width*py+px)*4,(src.width*py+px)*4+3);
    }
  }
  fs.writeFileSync(path.join(__dirname,'../rockman2/menu'+id+'.png'),PNG.sync.write(sheet));
}
