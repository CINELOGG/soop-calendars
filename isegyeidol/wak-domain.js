// Calendar only. Neither the SOOP page nor calendar subscriptions change hosts.
(() => {
  if (location.origin !== 'https://soop-calendars.pages.dev' ||
      !['/', '/index.html'].includes(location.pathname) || window.top !== window) return;
  const source = new URL(location.href);
  if (source.searchParams.get('stay') === '1') return;
  const destination = 'https://wakcalendar.kr/' + source.search + source.hash;

  // The old origin owns these records. Do not read their contents, transfer
  // them to another origin, or interpret unavailable storage as an empty library.
  const keys = ['wak.watch.v1', 'wak.calendar.v1.saved', 'wak.series.pins.v1',
                'wak.alerts.v1', 'wak.display.v1', 'wak.view.v1'];
  function keepHere() {
    try { return keys.some(key => localStorage.getItem(key) !== null); }
    catch { return true; }
  }

  function offerBackup() {
    const box = document.createElement('aside');
    box.setAttribute('aria-label', '캘린더 주소 변경 안내');
    box.style.cssText = 'margin:12px auto;padding:14px 16px;border:1px solid var(--div);border-radius:16px;background:var(--lite);color:inherit;line-height:1.55;font-size:14px;overflow-wrap:anywhere';
    box.innerHTML = '<strong>새 주소는 wakcalendar.kr입니다</strong>' +
      '<p style="margin:4px 0 10px">이 브라우저에 저장한 기록은 기존 주소에 남습니다. 여기서 백업을 저장한 뒤 새 주소에서 더보기 → 내 보관함 → 백업·복원 → 백업 파일 선택을 눌러 주세요. 화면 설정과 알림은 새로 설정해 주세요.</p>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<button type="button">백업·복원 열기</button>' +
      '<a rel="noreferrer" style="color:var(--ink);font-weight:700;text-decoration:underline;padding:10px 6px">새 주소 열기</a>' +
      '<button type="button" style="margin-left:auto">닫기</button></div>';
    box.querySelector('a').href = destination;
    const [backup, close] = box.querySelectorAll('button');
    backup.onclick = () => { openWatch(); watchChoose('files'); };
    close.onclick = () => box.remove();
    document.querySelector('main')?.prepend(box);
  }

  if (keepHere()) return offerBackup();
  // Retain the working old page if DNS, HTTPS or the new deployment is unavailable.
  const controller = new AbortController();
  const {signal} = controller;
  const stop = () => controller.abort();
  for (const event of ['pointerdown', 'keydown', 'wheel', 'pagehide', 'hashchange', 'popstate'])
    addEventListener(event, stop, {once:true, passive:true, signal});
  const timer = setTimeout(stop, 3500);
  fetch('https://wakcalendar.kr/page.txt', {
    cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal
  }).then(r => r.ok ? r.text() : '').then(version => {
    if (signal.aborted || !/^[a-f0-9]{16}$/.test(version) || source.href !== location.href) return;
    if (keepHere()) return offerBackup();
    location.replace(destination);
  }).catch(() => {}).finally(() => { clearTimeout(timer); stop(); });
})();
