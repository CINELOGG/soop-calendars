'use strict';
// The game (index.html) runs unchanged in its own frame. Its song picker and
// YouTube links open the official player beside it, so nothing covers the player.
(() => {
  const $ = id => document.getElementById(id);
  const game = $('game');
  let doc = null, current = '', player = null, ready = false, resume = false, loading = null;

  const inGame = id => doc.getElementById(id);
  const songs = () => [...inGame('songPick').options].map(o => ({ id: o.value, title: o.text }));
  const isOpen = () => !$('dock').hidden;
  const note = text => { $('note').textContent = text; };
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
    current = id; resume = false;
    $('dock').hidden = false;
    $('song').textContent = songs().find(s => s.id === id)?.title || '';
    $('open').href = 'https://www.youtube.com/watch?v=' + id;
    note(''); syncPicker();
    if (ownFilePlaying()) inGame('localSwitch').click();
    if (ready) return player.loadVideoById(id);
    if (player) return; // onReady starts whichever song is current by then.
    try { await loadApi(); } catch {
      if (isOpen()) note('유튜브에 연결하지 못했어요. 아래 링크로 들어 주세요.');
      return;
    }
    if (!isOpen() || player) return;
    const first = current;
    $('screen').innerHTML = '<div id="player"></div>';
    const created = player = new YT.Player('player', {
      width: '100%', height: '100%', videoId: first,
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady() {
          if (player !== created) return;
          ready = true;
          if (current === first) player.playVideo(); else player.loadVideoById(current);
        },
        onStateChange(e) {
          if (player !== created) return;
          if (e.data === YT.PlayerState.PLAYING) {
            note('');
            if (ownFilePlaying()) inGame('localSwitch').click();
          }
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
    player?.destroy(); player = null; ready = false; resume = false;
    $('screen').innerHTML = ''; note('');
    $('dock').hidden = true;
  }
  const backToGame = () => game.contentWindow.focus();
  $('next').onclick = () => { next(); backToGame(); };
  $('close').onclick = () => { close(); backToGame(); };

  // Never keep playing while the page, and so the player, is out of sight.
  document.addEventListener('visibilitychange', () => {
    if (!ready) return;
    if (document.hidden) {
      resume = [YT.PlayerState.PLAYING, YT.PlayerState.BUFFERING].includes(player.getPlayerState());
      if (resume) player.pauseVideo();
    } else if (resume) { resume = false; player.playVideo(); }
  });

  function connect() {
    doc = game.contentDocument;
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
      if (text) text.textContent = '곡을 누르면 게임 옆의 YouTube 플레이어에서 재생돼요. 음악 음량은 플레이어에서 조절하세요.';
    }).observe(inGame('sheet'), { childList: true });
    // One music source at a time: the player's own file wins when it is started.
    new MutationObserver(() => {
      if (ready && ownFilePlaying()) { resume = false; player.pauseVideo(); }
    }).observe(inGame('localState'), { childList: true, characterData: true, subtree: true });
    describe();
    backToGame();
  }
  game.addEventListener('load', connect);
  game.src = 'index.html' + location.search;
})();
