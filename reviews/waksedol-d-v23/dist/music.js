'use strict';
// The game runs unchanged in its own frame. The YouTube player sits next to it,
// so nothing ever covers the player and the game never runs underneath it.
(() => {
  const $ = id => document.getElementById(id);
  const game = $('game'), songs = youtubeSongs.map(s => ({ ...s, id: videoId(s.url) }));
  let on = false, current = 0, player = null, ready = false, pausedByUs = false, loading = null;

  function videoId(url) {
    try {
      const u = new URL(url), host = u.hostname.replace(/^(www|m|music)\./, '');
      const id = host === 'youtu.be' ? u.pathname.slice(1)
        : host === 'youtube.com' ? u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
        : '';
      return /^[\w-]{11}$/.test(id) ? id : '';
    } catch { return ''; }
  }
  const watchUrl = id => 'https://www.youtube.com/watch?v=' + id;
  const note = text => { $('note').textContent = text; };

  function label() {
    const s = songs[current];
    $('song').textContent = s.title;
    $('songs').value = current;
    $('open').hidden = !s.id;
    if (s.id) $('open').href = watchUrl(s.id);
  }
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
  async function play(i) {
    current = i; label();
    const { id } = songs[i];
    if (!on) return;
    pausedByUs = false;
    if (!id) {
      if (ready) player.stopVideo();
      note('이 곡의 주소가 아직 없어요.');
      return;
    }
    note('');
    if (ready) { player.loadVideoById(id); return; }
    if (player) return; // onReady starts whichever song is current by then.
    try { await loadApi(); } catch {
      if (on) note('유튜브에 연결하지 못했어요. 아래 링크로 들어 주세요.');
      return;
    }
    if (!on || player) return;
    const first = songs[current].id;
    if (!first) return;
    const created = player = new YT.Player('player', {
      width: '100%', height: '100%', videoId: first,
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady() {
          if (player !== created) return;
          ready = true;
          const { id } = songs[current];
          if (id === first) player.playVideo();
          else if (id) player.loadVideoById(id);
        },
        onStateChange(e) {
          if (player !== created) return;
          if (e.data === YT.PlayerState.PLAYING) note('');
          if (e.data === YT.PlayerState.ENDED) play((current + 1) % songs.length);
        },
        onAutoplayBlocked() { if (player === created) note('플레이어의 재생 버튼을 한 번 눌러 주세요.'); },
        onError() { if (player === created) note('여기서는 재생할 수 없는 곡이에요. 아래 링크로 들어 주세요.'); },
      },
    });
  }
  function toggle() {
    on = !on;
    document.body.classList.toggle('music', on);
    $('toggle').textContent = on ? '음악 끄기' : '음악 켜기';
    $('toggle').setAttribute('aria-pressed', String(on));
    if (on) play(current);
    else {
      player?.destroy(); player = null; ready = false; pausedByUs = false;
      $('screen').innerHTML = '<div id="player"></div>';
      note('');
    }
    game.contentWindow.focus();
  }

  songs.forEach((s, i) => $('songs').add(new Option(s.title, i)));
  $('songs').onchange = () => { play(Number($('songs').value)); game.contentWindow.focus(); };
  $('toggle').onclick = toggle;
  label();

  // Never keep playing while the page, and so the player, is out of sight.
  document.addEventListener('visibilitychange', () => {
    if (!ready) return;
    if (document.hidden) {
      const s = player.getPlayerState();
      pausedByUs = s === YT.PlayerState.PLAYING || s === YT.PlayerState.BUFFERING;
      if (pausedByUs) player.pauseVideo();
    } else if (pausedByUs) { pausedByUs = false; player.playVideo(); }
  });

  // Keyboard driving works as soon as the page opens.
  game.addEventListener('load', () => game.contentWindow.focus());
  game.src = 'index.html' + location.search;
})();
