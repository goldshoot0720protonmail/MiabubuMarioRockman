'use strict';
// Package all nine campaigns in a single offline file. Uses only Node built-ins.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'../rockman2');
const out=path.join(dir,'../build/喵布布洛克人系列.html');
const read=name=>fs.readFileSync(path.resolve(dir,name),'utf8');
const png=name=>'data:image/png;base64,'+fs.readFileSync(path.resolve(dir,name)).toString('base64');
const images={};
for(const asset of fs.readdirSync(dir)){
  if(/^(?:(?:world|story)X[2-4]?|story[2-5]|fc[2-5]|earth|classic|guardians(?:[3-6]|X[2-4]?)?)\.png$/.test(asset))images[asset]=png(asset);
}
const cast=vm.runInNewContext(read('../characters.js')+'\nArcadeCharacters.list');
for(const hero of cast)for(const asset of [hero.portrait,hero.rockman])images['../'+asset]=png('../'+asset);
const scripts=['window.ringBundle='+JSON.stringify(images)+';'];
const css=read('ring.css').replace(/url\((coverX?\.png)\)/g,(_,name)=>'url('+png(name)+')');
const html=read('index.html')
  .replace(/<link rel="(?:apple-touch-icon|manifest)"[^>]*>/g,'')
  .replaceAll('../assets/miabubu-icon.png',images['../assets/miabubu-icon.png'])
  .replace('href="../index.html"','href="?game=2"')
  .replace(/<nav .*?<\/nav>/s,'')
  .replace('<link rel="stylesheet" href="ring.css">',()=>'<style>\n'+css+'\n</style>')
  .replace(/<script defer src="([^"]+)"[^>]*><\/script>/g,(_,name)=>{
    if(!name.endsWith('pwa.js'))scripts.push(read(name));
    return '';
  })
  .replace('<link rel="stylesheet" href="../arcade-story.css">',()=>'<style>\n'+read('../arcade-story.css')+'\n</style>')
  .replace('</body>',()=>scripts.map(s=>'<script>\n'+s+'\n</script>').join('\n')+'\n</body>');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,html);
console.log(out);
