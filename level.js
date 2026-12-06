// Tile coordinates on the NES 16-pixel grid. Row 13 is the top of the ground.
// Map reference: https://www.mariowiki.com/File:SMB_NES_World_1-1_Map.png
const TILE = 16;
const GROUND = 13 * TILE;
const POLE = 198.5 * TILE;
const DOOR = 204.5 * TILE;

function buildArea(underground = false) {
  const area = {
    underground, width: (underground ? 16 : 208) * TILE, tiles: new Map(),
    pipes: [], enemies: [], coins: [], items: [], effects: [], shots: []
  };
  function put(x, y, art, content = '', hidden = false) {
    area.tiles.set(y * 1024 + x, { x: x*TILE, y: y*TILE, w: TILE, h: TILE,
      art, content, hidden, bump: 0, coins: content === 'multi' ? 10 : 0 });
  }
  function row(x, y, count, art) {
    for (let i = 0; i < count; i++) put(x+i, y, art);
  }
  if (underground) {
    for (const y of [13,14]) row(0,y,16,'bedrock');
    for (let y=2; y<13; y++) put(0,y,'bluebrick');
    row(4,2,7,'bluebrick');
    for (let y=10; y<13; y++) row(4,y,7,'bluebrick');
    for (const [y,start,n] of [[9,4,7],[7,4,7],[5,5,5]]) {
      for (let i=0; i<n; i++) area.coins.push({x:(start+i)*TILE+3,y:y*TILE+1,w:10,h:14});
    }
    area.pipes.push({x:13*TILE,y:11*TILE,w:2*TILE,h:2*TILE,side:true},
                    {x:15*TILE,y:2*TILE,w:2*TILE,h:11*TILE});
    return area;
  }
  for (const [start,end] of [[0,69],[71,86],[89,153],[155,208]]) {
    for (const y of [13,14]) row(start,y,end-start,'earth');
  }
  for (const [x,y,n] of [[20,9,5],[77,9,3],[80,5,8],[91,5,3],[100,9,2],
    [118,9,1],[121,5,3],[128,5,4],[129,9,2],[168,9,4]]) row(x,y,n,'brick');
  for (const [x,y] of [[16,9],[22,5],[23,9],[94,5],[106,9],[109,9],[112,9],[129,5],[130,5],[170,9]]) {
    put(x,y,'question','coin');
  }
  for (const [x,y] of [[21,9],[78,9],[109,5]]) put(x,y,'question','power');
  put(64,8,'question','oneUp',true);
  put(94,9,'brick','multi'); put(101,9,'brick','star');
  for (const [x,height] of [[28,2],[38,3],[46,4],[57,4],[163,2],[179,2]]) {
    area.pipes.push({x:x*TILE,y:GROUND-height*TILE,w:2*TILE,h:height*TILE,entry:x===57});
  }
  for (const [start,heights] of [[134,[1,2,3,4]],[140,[4,3,2,1]],[148,[1,2,3,4,4]],
    [155,[4,3,2,1]],[181,[1,2,3,4,5,6,7,8,8]],[198,[1]]]) {
    heights.forEach((h,i) => { for(let j=1;j<=h;j++) put(start+i,13-j,'step'); });
  }
  for (const tile of [22,40,51,52.5,80,82,97,98.5,114,115.5,124,125.5,128,129.5,174,175.5,107]) {
    const koopa=tile===107, h=koopa?22:15;
    area.enemies.push({type:koopa?'koopa':'goomba',x:tile*TILE+1,y:([80,82].includes(tile)?80:GROUND)-h,
      w:14,h,vx:-29,vy:0,active:false,dead:0,chain:0,safe:0,shellTime:0});
  }
  return area;
}
