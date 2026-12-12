// Shared title screen and controls. Build these before the game and shell bind their inputs.
const ArcadeUI = (() => {
  const root = document.querySelector('.arcade');
  const game = root.dataset.game;
  const rock = game === 'rockman';
  const ninja = game === 'ninja';
  const base = rock || ninja ? '../' : '';
  const icon = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
  // Inline symbols also work when the desktop WebView loads a local file.
  root.insertAdjacentHTML('afterbegin', `
    <svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="symbols" aria-hidden="true">
      <symbol id="i-play" viewBox="0 0 24 24"><path d="M5 4q0-2.7 2.4-1.3l13 7.6q2.5 1.7 0 3.4l-13 7.6Q5 22.7 5 20z" fill="currentColor" stroke="none"/></symbol>
      <symbol id="i-pause" viewBox="0 0 24 24"><path d="M7 5v14m10-14v14" stroke-width="4"/></symbol>
      <symbol id="i-expand" viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></symbol>
      <symbol id="i-shrink" viewBox="0 0 24 24"><path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/></symbol>
      <symbol id="i-pad" viewBox="0 0 24 24"><path d="M7 6h10q3 0 4 4l1 6q0 3-2 3-1 0-4-3H8q-3 3-4 3-2 0-2-3l1-6q1-4 4-4zM7 9v5m-2.5-2.5h5M15 10h.01M18 13h.01"/></symbol>
      <symbol id="i-sound" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/></symbol>
      <symbol id="i-mute" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/></symbol>
      <symbol id="i-gear" viewBox="0 0 24 24"><path d="M10 2h4l.7 2.5 2 .99 2.4-.9 2.1 3.6-1.9 1.9v3.8l1.9 1.9-2.1 3.6-2.4-.9-2 .99L14 22h-4l-.7-2.5-2-.99-2.4.9-2.1-3.6 1.9-1.9v-3.8l-1.9-1.9 2.1-3.6 2.4.9 2-.99z"/><circle cx="12" cy="12" r="3.3"/></symbol>
      <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12m0-12L6 18"/></symbol>
      <symbol id="i-trophy" viewBox="0 0 24 24"><g fill="var(--gold)" stroke-width="1.9"><path d="M8 6H2q0 7 7 7m7-7h6q0 7-7 7M12 14v5m-4 2h8"/><path d="M6 3h12v5q0 8-6 8T6 8z"/></g><path d="M9 6v3" stroke="white" stroke-width="1.6"/></symbol>
      <symbol id="i-cat" viewBox="0 0 24 24"><path fill="#f98655" d="M3 14V4l6 4a15 15 0 0 1 6 0l6-4v10a9 7 0 0 1-18 0z"/><path d="m7 13 2 1m8-1-2 1m-4 2h2"/></symbol>
      <symbol id="i-flag" viewBox="0 0 24 24"><path d="M5 21V3m-3 18h8"/><path d="M5 5q4-3 8-1t8 0v10q-4 2-8 0t-8 1z" fill="var(--red)"/></symbol>
      <symbol id="i-bolt" viewBox="0 0 24 24"><path d="M14 2 3 14h7l-1 8L21 9h-8z" fill="var(--cyan)"/></symbol>
      <symbol id="i-left" viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></symbol>
      <symbol id="i-right" viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"/></symbol>
      <symbol id="i-down" viewBox="0 0 24 24"><path d="m5 9 7 7 7-7"/></symbol>
      <symbol id="i-map" viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/></symbol>
      <symbol id="i-repeat" viewBox="0 0 24 24"><path d="M3 11V9q0-3 3-3h14l-3.5-3.5M20 6l-3.5 3.5M21 13v2q0 3-3 3H4l3.5 3.5M4 18l3.5-3.5"/></symbol>
      <symbol id="i-fast" viewBox="0 0 24 24"><path d="M2 5v14l10-7zm10 0v14l10-7z" fill="var(--gold)"/></symbol>
      <symbol id="i-heart" viewBox="0 0 24 24"><path d="M2 6h3V3h5v3h4V3h5v3h3v8h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2z" fill="var(--red)" stroke-width="1.8"/><path d="M5 10V8h2" stroke="white" stroke-width="1.5"/></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" stroke-width="4"/></symbol>
      <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6Z" fill="var(--cyan)"/><path d="m8 12 3 3 5-6"/></symbol>
    </svg>
  `);

  const mast = root.querySelector('.mast');
  mast.innerHTML = `
    <div class="mast-inner">
      <div class="brand"><img src="${base}assets/miabubu-icon.png" width="48" height="42" alt=""><span>Miabubu <b>Arcade</b></span></div>
      <nav aria-label="切換遊戲">
        <a href="${base}index.html" ${game === 'mario' ? 'aria-current="page"' : ''}>${icon('flag')}大冒險</a>
        <span class="series">
          <a href="${base}rockman/index.html" ${rock ? 'aria-current="page"' : ''}>${icon('bolt')}洛克人</a>
          <a href="${base}rockman2/index.html?game=2" aria-label="洛克人 ２">２</a>
          <a href="${base}rockman2/index.html?game=3" aria-label="洛克人 ３">３</a>
          <a href="${base}rockman2/index.html?game=4" aria-label="洛克人 ４">４</a>
          <a href="${base}rockman2/index.html?game=5" aria-label="洛克人 ５">５</a>
          <a href="${base}rockman2/index.html?game=6" aria-label="洛克人 ６">６</a>
        </span>
        <span class="series">
          <a href="${base}rockman2/index.html?game=X" aria-label="洛克人 Ｘ">洛克人 Ｘ</a>
          <a href="${base}rockman2/index.html?game=X2" aria-label="洛克人 Ｘ２">Ｘ２</a>
          <a href="${base}rockman2/index.html?game=X3" aria-label="洛克人 Ｘ３">Ｘ３</a>
          <a href="${base}rockman2/index.html?game=X4" aria-label="洛克人 Ｘ４">Ｘ４</a>
        </span>
        <a href="${base}ninja/index.html" ${ninja ? 'aria-current="page"' : ''}>${icon('cat')}忍者喵 2</a>
      </nav>
      <div class="mast-actions">
        ${rock ? '' : `<span class="best" title="最高分">${icon('trophy')}<span>最高分</span> <b id="best">000000</b></span>`}
        <button id="${rock ? 'audio' : 'sound'}" class="tool" type="button" aria-pressed="true" title="音效">${icon('sound')}<span class="sr-only">音效開啟</span></button>
        <button id="settings" class="tool" type="button" aria-label="遊戲設定" title="遊戲設定" aria-haspopup="dialog">${icon('gear')}</button>
      </div>
    </div>`;

  const roster = root.querySelector('.roster');
  roster.innerHTML = `
    <div class="option-title">${icon('heart')}出戰角色<output id="player-name"></output></div>
    <div class="portraits" role="radiogroup" aria-label="出戰角色" id="avatar"></div>`;
  const portraits = roster.querySelector('.portraits');
  const name = roster.querySelector('output');
  const current = ArcadeCharacters.selected(game);
  for (const character of ArcadeCharacters.list) {
    const label = document.createElement('label');
    label.title = character.name;
    label.innerHTML = `
      <input type="radio" name="character" value="${character.id}" aria-label="${character.name}" autocomplete="off">
      ${ninja ? '<canvas aria-hidden="true"></canvas>' :
        `<img width="52" height="52" src="${base}${character.portrait}" alt="" draggable="false">`}
      ${icon('check')}`;
    const radio = label.querySelector('input');
    radio.checked = current === character;
    radio.addEventListener('change', () => { name.textContent = character.name; });
    portraits.append(label);
  }
  name.textContent = current.name;

  root.querySelector('.auto-controls').innerHTML = `
    <label class="option-title" for="autoplay" title="開啟後自動遊玩，關閉即可接手">
      ${icon('fast')}自動遊玩<input type="checkbox" class="switch" id="autoplay" autocomplete="off">
    </label>
    <label class="option-title" for="quick-invincible" title="開啟後受到攻擊不扣血">
      ${icon('shield')}測試無敵<input type="checkbox" class="switch" id="quick-invincible" autocomplete="off">
    </label>
    <div class="select-box">${icon('repeat')}
      <select id="auto-scope" aria-label="自動遊玩範圍" autocomplete="off">
        <option value="series">連續關卡</option><option value="single">單一關卡</option>
      </select>${icon('down')}
    </div>`;

  root.insertAdjacentHTML('beforeend', `
    <dialog id="preferences" aria-labelledby="settings-title">
      <form method="dialog">
        <div class="settings-head">
          <h2 id="settings-title">${icon('gear')}遊戲設定</h2>
          <button class="tool" type="submit" aria-label="關閉設定" autofocus>${icon('close')}</button>
        </div>
        <label for="gamepad">手把<input class="switch" id="gamepad" type="checkbox" autocomplete="off" checked></label>
        <p>十字鍵或左搖桿移動，A 跳躍，X ${rock ? '射擊' : ninja ? '連擊，Y 忍術，LB／RB 換角' : '衝刺'}，Start 暫停。</p>
        <label for="invincible">測試無敵<input class="switch" id="invincible" type="checkbox" autocomplete="off"></label>
        <div id="offline-status" hidden>離線遊玩<span role="status"></span></div>
        <button type="submit" class="primary">完成</button>
      </form>
    </dialog>`);
  const dialog = document.getElementById('preferences');
  const pause = document.getElementById('pause');
  const overlay = document.getElementById('overlay');
  let resume = false;
  document.getElementById('settings').addEventListener('click', () => {
    resume = !pause.hidden && overlay.hidden;
    if (resume) pause.click();
    dialog.showModal();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (resume && !pause.hidden && !overlay.hidden && document.hasFocus()) pause.click();
    resume = false;
  });

  // Reuse the same controls in the game toolbar when space is limited.
  const full = document.getElementById('full');
  const options = root.querySelector('.options');
  const actions = mast.querySelector('.mast-actions');
  const audio = mast.querySelector('[aria-pressed]');
  const settings = document.getElementById('settings');
  const short = matchMedia('(max-height: 550px) and (orientation: landscape)');
  function positionTools() {
    const compact = root.classList.contains('is-playing') &&
      (short.matches || !!document.fullscreenElement || root.classList.contains('expanded'));
    root.classList.toggle('compact', compact);
    if (compact && audio.parentElement !== options) pause.before(audio, settings);
    if (!compact && audio.parentElement !== actions) actions.append(audio, settings);
  }
  short.addEventListener('change', positionTools);
  const updateFullscreen = () => {
    const expanded = !!document.fullscreenElement || root.classList.contains('expanded');
    full.title = expanded ? '離開全螢幕' : '全螢幕';
    full.setAttribute('aria-label', full.title);
    full.querySelector('use').setAttribute('href', expanded ? '#i-shrink' : '#i-expand');
    positionTools();
  };
  full.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.classList.contains('expanded')) root.classList.remove('expanded');
      else await root.requestFullscreen();
    } catch {
      root.classList.toggle('expanded');
    }
    updateFullscreen();
    if (root.classList.contains('is-playing') && overlay.hidden) {
      document.getElementById('screen').focus({preventScroll:true});
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreen);
  function setPlaying(playing) {
    root.classList.toggle('is-playing', playing);
    options.classList.toggle('rail', playing);
    positionTools();
  }
  // 遊戲每幀回報數字，只有數字或上限變動時才更新對應的文字和量表。
  function bindReadout(id, format) {
    const label = document.getElementById(id);
    const fill = document.getElementById(id + '-fill');
    let previous, previousTotal;
    return (value, total) => {
      if (value === previous && total === previousTotal) return;
      previous = value;
      previousTotal = total;
      label.textContent = format(value, total);
      if (fill) fill.style.width = (value === Infinity ? 100 : value / total * 100) + '%';
    };
  }
  return {setPlaying, bindReadout};
})();
