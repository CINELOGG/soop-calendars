// The old origin keeps all of its local records. No record is sent to the new site.
(() => {
  const destination = 'https://wakcalendar.kr/' + location.search + location.hash;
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

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', offerBackup, {once:true});
  else offerBackup();
})();
