'use strict';
// The game (game.html) runs unchanged in its own frame. Its song picker and
// YouTube links open the official player beside it, so nothing covers the player.
(() => {
  const $ = id => document.getElementById(id);
  const game = $('game');
  let doc = null, current = '', player = null, ready = false, resume = false, loading = null;

  // Invalidate outstanding starts on close, source change or a new selection.
  let ticket = 0, pending = null;
  const inGame = id => doc.getElementById(id);
  const songs = () => [...inGame('songPick').options].map(o => ({ id: o.value, title: o.text }));
  const isOpen = () => !$('dock').hidden;
  const note = text => { $('note').textContent = text; if (text) $('state').textContent = ''; };
  const LABELS = { 1: '유튜브 재생 중', 2: '일시정지', 3: '불러오는 중' };
  const state = code => { if (LABELS[code]) $('state').textContent = LABELS[code]; };
  // The bar only mirrors the player's own position.
  function progress() {
    const total = ready ? player.getDuration() : 0;
    $('fill').style.width = total ? Math.min(100, player.getCurrentTime() / total * 100) + '%' : '0';
  }
  setInterval(() => { if (isOpen() && !document.hidden) { progress(); followPlayer(); } }, 500);

  // YouTube volume: one value, shown in the dock and in the game's sound settings.
  const VOLUME_KEY = 'wak-youtube-volume';
  let volume = 100, muted = false, saved = false, touched = 0;
  try {
    const old = localStorage.getItem(VOLUME_KEY);
    if (old !== null && old >= 0 && old <= 100) { volume = Number(old); saved = true; }
  } catch {}
  function showVolume() {
    const shown = muted ? 0 : volume;
    const sheet = doc && [inGame('youtubeVolume'), inGame('youtubePercent')];
    for (const [slider, output] of [[$('level'), $('percent')], sheet || []]) {
      if (!slider || !output) continue;
      slider.value = shown; output.textContent = shown + '%';
    }
    $('level').style.setProperty?.('--level', shown + '%');
    $('mute').dataset.off = String(!shown);
    $('mute').setAttribute('aria-label', shown ? '유튜브 음소거' : '유튜브 소리 켜기');
  }
  function sendVolume() {
    if (!ready) return;
    touched = Date.now();
    player.setVolume(volume);
    // YouTube raises a very low volume to 5 when it unmutes, so 0 has to stay muted.
    if (muted || !volume) player.mute(); else player.unMute();
  }
  function setVolume(value) {
    volume = Math.round(Math.min(100, Math.max(0, value))); muted = false; saved = true;
    try { localStorage.setItem(VOLUME_KEY, volume); } catch {}
    showVolume(); sendVolume();
  }
  function toggleMute() {
    if (!muted && volume) { muted = true; showVolume(); sendVolume(); }
    else if (volume) { muted = false; showVolume(); sendVolume(); }
    else setVolume(50);
  }
  // The player has its own volume button; keep showing what is really set.
  function followPlayer() {
    if (!ready || Date.now() - touched < 1500) return;
    const now = player.getVolume(), off = player.isMuted();
    if (off ? muted || !volume : now === volume && !muted) return;
    volume = now; muted = off; showVolume();
  }
  const videoId = link => new URL(link.href).searchParams.get('v');
  const ownFilePlaying = () => !inGame('localSwitch').hidden && inGame('localState').textContent.endsWith('재생 중');

  function loadApi() {
    return loading ??= new Promise((done, fail) => {
      if (window.YT?.Player) return done();
      window.onYouTubeIframeAPIReady = done;
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => { loading = null; tag.remove(); fail(); };
      document.head.append(tag);
    });
  }
  // Keep the game's picker, and the choice it saves, on the song being played.
  function syncPicker() {
    const pick = inGame('songPick');
    if (pick.value !== current) {
      pick.value = current;
      pick.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  async function play(id) {
    const request = ++ticket;
    current = id; resume = false; pending = null;
    $('dock').hidden = false;
    const list = songs(), at = list.findIndex(s => s.id === id), two = n => String(n).padStart(2, '0');
    $('song').textContent = list[at]?.title || '';
    $('count').textContent = at < 0 ? '' : two(at + 1) + ' / ' + two(list.length);
    $('fill').style.width = '0'; state(3);
    $('open').href = 'https://www.youtube.com/watch?v=' + id;
    note(''); syncPicker();
    if (ownFilePlaying()) inGame('localSwitch').click();
    if (document.hidden) {
      pending = () => play(id);
      return;
    }
    if (ready) return player.loadVideoById(id);
    if (player) return; // onReady starts whichever song is current by then.
    try { await loadApi(); } catch {
      if (request === ticket && isOpen()) note('유튜브에 연결하지 못했어요. 아래 링크로 들어 주세요.');
      return;
    }
    if (request !== ticket || !isOpen() || player) return;
    if (ownFilePlaying()) return takeLocal();
    if (document.hidden) {
      pending = () => play(id);
      return;
    }
    const first = current;
    $('screen').innerHTML = '<div id="player"></div>';
    const created = player = new YT.Player('player', {
      width: '100%', height: '100%', videoId: first,
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady() {
          if (player !== created) return;
          if (ownFilePlaying()) return takeLocal();
          ready = true;
          if (saved || muted) sendVolume();
          if (document.hidden) {
            pending = () => play(current);
            return;
          }
          if (current === first) player.playVideo(); else player.loadVideoById(current);
        },
        onStateChange(e) {
          if (player !== created) return;
          if (ownFilePlaying()) return takeLocal();
          state(e.data);
          const active = [YT.PlayerState.PLAYING, YT.PlayerState.BUFFERING].includes(e.data);
          if (document.hidden) {
            if (active) player.pauseVideo();
            return;
          }
          if (active) note('');
          if (e.data === YT.PlayerState.ENDED) next();
        },
        onAutoplayBlocked() { if (player === created) note('영상의 재생 버튼을 눌러 주세요.'); },
        onError() { if (player === created) note('여기서는 재생할 수 없는 곡이에요. 아래 링크로 들어 주세요.'); },
      },
    });
  }
  function next() {
    const list = songs(), i = list.findIndex(s => s.id === current);
    play(list[(i + 1) % list.length].id);
  }
  function close() {
    const old = player, wasReady = ready;
    ticket++; pending = null;
    player = null; ready = false; resume = false;
    if (wasReady) old.pauseVideo();
    old?.destroy();
    $('screen').innerHTML = ''; note('');
    $('dock').hidden = true;
  }
  function takeLocal() {
    if (isOpen()) close();
  }
  // Keep pointer clicks on the dock from blurring the driving frame.
  // Keyboard focus, window blur and tab visibility still work normally.
  const keepFocus = e => { if (e.button === 0 && e.isPrimary !== false && e.target?.id !== 'open') e.preventDefault(); };
  for (const button of [$('next'), $('close'), $('dock')]) {
    button.addEventListener('pointerdown', keepFocus, { passive: false });
    button.addEventListener('mousedown', keepFocus);
  }
  // Dragging is handled here because a focused slider would pause the race.
  const level = $('level');
  let dragging = null;
  const drag = e => {
    const box = level.getBoundingClientRect(), thumb = 16;
    setVolume((e.clientX - box.left - thumb / 2) / (box.width - thumb) * 100);
  };
  level.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.isPrimary === false) return;
    dragging = e.pointerId; level.setPointerCapture(dragging); drag(e);
  });
  level.addEventListener('pointermove', e => { if (e.pointerId === dragging) drag(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    level.addEventListener(type, e => { if (e.pointerId === dragging) dragging = null; });
  level.addEventListener('input', () => setVolume(Number(level.value)));
  const backToGame = () => game.contentWindow.focus();
  $('next').onclick = () => { next(); backToGame(); };
  $('mute').onclick = () => { toggleMute(); backToGame(); };
  $('close').onclick = () => { close(); backToGame(); };

  // Never keep playing while the page, and so the player, is out of sight.
  document.addEventListener('visibilitychange', () => {
    if (!isOpen()) return;
    if (ownFilePlaying()) return takeLocal();
    if (!document.hidden && pending) {
      const run = pending;
      pending = null;
      return run();
    }
    if (!ready) return;
    if (document.hidden) {
      resume = [YT.PlayerState.PLAYING, YT.PlayerState.BUFFERING].includes(player.getPlayerState());
      if (resume) player.pauseVideo();
    } else if (resume) { resume = false; player.playVideo(); }
  });

  function connect() {
    if (doc) close();
    doc = game.contentDocument;
    doc.addEventListener('wak-local-start', takeLocal);
    // The game's own handlers still run; only the new tab is replaced.
    doc.addEventListener('click', e => {
      const link = e.target.closest?.('#songPlay, .songs a');
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      play(videoId(link));
      link.blur();
    });
    doc.addEventListener('change', e => {
      if (e.target.id !== 'songPick') return;
      describe();
      if (isOpen() && e.target.value !== current) play(e.target.value);
    });
    // These two texts describe the new tab that no longer opens.
    const describe = () => {
      const pick = inGame('songPick'), link = inGame('songPlay');
      link.title = pick.selectedOptions[0].text + ' · YouTube 플레이어로 재생';
      link.setAttribute('aria-label', link.title);
    };
    new MutationObserver(() => {
      const text = doc.querySelector('.soundtrack p');
      if (!text || inGame('youtubeVolume')) return;
      text.textContent = '곡을 누르면 화면에 열리는 YouTube 플레이어에서 재생돼요.';
      text.insertAdjacentHTML('afterend', '<label style="display:grid;grid-template-columns:auto 1fr 3em;gap:10px;align-items:center;margin-bottom:12px;font-size:15px">유튜브 음량<input id="youtubeVolume" type="range" min="0" max="100" style="padding:0;margin:0;height:32px;min-width:0;accent-color:#ffda30"><output id="youtubePercent" style="text-align:right"></output></label>');
      inGame('youtubeVolume').oninput = e => setVolume(Number(e.target.value));
      showVolume();
    }).observe(inGame('sheet'), { childList: true });
    // One music source at a time: the player's own file wins when it is started.
    new MutationObserver(() => {
      if (ownFilePlaying()) takeLocal();
    }).observe(inGame('localState'), { childList: true, characterData: true, subtree: true });
    describe(); showVolume();
    backToGame();
  }
  game.addEventListener('load', connect);
  game.src = 'game.html' + location.search;
})();
