function bindTestMode(game,screen){
  const toggle=document.getElementById('invincible');
  const apply=()=>{
    if(game.setInvincible)game.setInvincible(toggle.checked);
    else game.invincible=toggle.checked;
  };
  toggle.checked=false;
  apply();
  toggle.addEventListener('change',()=>{
    apply();
    if(game.mode==='play')screen.focus({preventScroll:true});
  });
}
