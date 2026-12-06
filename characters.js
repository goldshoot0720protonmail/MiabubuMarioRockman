// Each game keeps its own selection. All paths are relative to the arcade root.
const ArcadeCharacters = (() => {
  const list=[{id:'miabubu',name:'喵布布',mario:'assets/miabubu-frames.png',rockman:'rockman/assets/hero.png',portrait:'assets/miabubu-icon.png'}];
  for(const [id,name] of [['penguin','企鵝女孩'],['glasses','眼鏡青年'],['whale','藍鯨女僕'],['snowcat','背包白貓'],['runner','灰衣少年']]){
    const prefix='assets/characters/'+id;
    list.push({id,name,mario:prefix+'-mario.png',rockman:prefix+'-rockman.png',portrait:prefix+'-portrait.png'});
  }
  const memory={};
  function selected(game='mario'){
    let id=memory[game];
    try{id??=localStorage.getItem('miabubu.character.'+game);}catch{}
    return list.find(c=>c.id===id)||list[0];
  }
  function select(id,game='mario'){
    const c=list.find(c=>c.id===id)||list[0];memory[game]=c.id;
    try{localStorage.setItem('miabubu.character.'+game,c.id);}catch{}
    return c;
  }
  return {list,selected,select};
})();
