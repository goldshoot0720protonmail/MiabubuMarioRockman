'use strict';

// 每列依序為待機、兩步跑姿、跳躍、忍術。最後一個矩形供隊伍列與選角共用。
class NinjaSprites {
  constructor(a,b){
    const frames=[
      [a,[60,23,206,284],[374,26,218,281],[704,28,209,277],[1028,12,219,250],[1331,39,258,264],[111,17,158,158]],
      [a,[93,343,167,293],[396,345,190,290],[723,345,189,288],[1060,329,187,257],[1356,354,234,280],[88,337,178,178]],
      [b,[110,26,132,279],[390,34,183,271],[703,33,195,272],[1035,8,177,248],[1332,39,231,262],[101,20,152,152]],
      [b,[55,336,209,301],[369,347,230,289],[686,344,224,292],[1003,324,224,280],[1317,348,262,288],[72,334,196,196]],
      [b,[60,675,184,285],[351,685,226,274],[672,684,226,275],[1005,661,211,247],[1304,689,262,271],[103,667,150,150]],
      [a,[107,664,139,294],[383,669,187,289],[694,673,214,285],[1052,652,180,256],[1336,681,248,275],[98,655,157,157]]
    ];
    this.portraits=[];
    this.heroes=frames.map(([image,...row],i)=>{
      const face=row.pop();
      const portrait=document.createElement('canvas');
      portrait.width=portrait.height=144;
      const ctx=portrait.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,...face,0,0,144,144);
      this.portraits.push(portrait);
      // 每格以站姿身高換算。尾巴、背包與長髮不影響角色的落腳中心。
      const scale=114/row[0][3];
      return row.map(([x,y,w,h],j)=>{
        const sprite=document.createElement('canvas');
        sprite.width=sprite.height=132;
        const c=sprite.getContext('2d');
        c.imageSmoothingQuality='high';
        const anchor=[0,3,4].includes(i) && j!==4 ? .60:.5;
        const dx=66-w*scale*anchor+(j===4?6:0);
        c.drawImage(image,x-2,y-2,w+4,h+4,Math.round(dx),Math.round(131-(h+4)*scale),
          Math.round((w+4)*scale),Math.round((h+4)*scale));
        return sprite;
      });
    });
  }
  static async load(){
    const art=new ArcadeArtwork();
    const [a,b,city,skyline,rivals]=await Promise.all([
      art.image('team-a.png'),art.image('team-b.png'),art.image('city.png'),
      art.image('skyline.png'),art.image('rivals.png')
    ]);
    const sprites=new NinjaSprites(a,b);
    sprites.backgrounds=[city,skyline];
    const rects=[
      [44,22,298,330],[368,20,334,330],[756,8,278,344],[1101,10,337,347],
      [34,362,274,348],[364,366,323,340],[705,363,360,343],[1071,365,371,334],
      [8,714,320,364],[340,716,348,362],[688,715,378,364],[1065,704,382,375]
    ];
    sprites.foes=rects.map(([x,y,w,h])=>{
      const canvas=document.createElement('canvas');
      canvas.width=Math.round(w*220/h);
      canvas.height=220;
      const c=canvas.getContext('2d');
      c.imageSmoothingQuality='high';
      c.drawImage(rivals,x,y,w,h,0,0,canvas.width,220);
      return canvas;
    });
    return sprites;
  }
}
