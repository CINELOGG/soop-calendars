# soop-calendars
왁타버스 캘린더 · 숲 다시보기 캘린더

## 공개 파일 관리

- `index.html`은 왁타버스 일정과 최근 영상, `waktaverse-history.json`은 이전 영상입니다. 공지 변경 시 `notices` 데이터만 교체합니다.
- `soop.html`의 `past`는 과거 방송의 날짜별 요약입니다. 상세 데이터는 `soop-history.txt`에 gzip과 base64로 저장합니다. 최근 방송은 `replays`에 추가합니다.
- 숲 생방송은 `live.json`만 갱신합니다. 페이지를 열거나 다시 활성화할 때, 화면을 보고 있는 동안 5분마다 GitHub Pages의 작은 JSON을 확인합니다. 네트워크 장애 시 시각을 확인해 최신 기록만 표시합니다.
- 각 HTML을 단일 파일 버전으로 덮어쓰면 분리된 자료가 중복됩니다. 공개 데이터 외의 정보는 저장하지 않습니다.

## Cloudflare Pages 설정

`main` 브랜치에서 `node build.mjs`로 검증하고 `dist`만 배포합니다. 매시간 바뀌는 `live.json`은 빌드 감시 대상에서 제외합니다. 기존 GitHub Pages를 유지해야 생방송과 이전 링크가 작동합니다.
