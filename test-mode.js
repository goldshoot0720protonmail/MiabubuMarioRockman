function bindTestMode(game,screen){
  const toggle=document.getElementById('invincible');
  const quick=document.getElementById('quick-invincible');
  const apply=()=>{
    quick.checked=toggle.checked;
    if(game.setInvincible)game.setInvincible(toggle.checked);
    else game.invincible=toggle.checked;
  };
  toggle.checked=false;
  apply();
  // Keep the settings change event as the single entry point for route and score logic.
  quick.addEventListener('change',()=>{
    toggle.checked=quick.checked;
    toggle.dispatchEvent(new Event('change',{bubbles:true}));
  });
  toggle.addEventListener('change',()=>{
    apply();
    if(game.mode==='play')screen.focus({preventScroll:true});
  });
}
