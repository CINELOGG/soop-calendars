# soop-calendars
왁타버스 캘린더 · 숲 다시보기 캘린더

## 숲 캘린더 (저장소 최상위)

- `soop.html`의 `past`는 과거 방송의 날짜별 요약입니다. 상세 데이터는 `soop-history.txt`에 gzip과 base64로 저장합니다. 최근 방송은 `replays`에 추가합니다.
- 숲 생방송은 `live.json`의 `popular`와 `cinety`만 갱신합니다. 같은 파일의 `waktaverse`는 왁타버스 캘린더가 쓰므로 그대로 둡니다. 페이지를 열거나 다시 활성화할 때, 화면을 보고 있는 동안 5분마다 GitHub Pages의 작은 JSON을 확인합니다. 네트워크 장애 시 시각을 확인해 최신 기록만 표시합니다.
- 각 HTML을 단일 파일 버전으로 덮어쓰면 분리된 자료가 중복됩니다. 공개 데이터 외의 정보는 저장하지 않습니다.

## 왁타버스 캘린더 (isegyeidol)

- `isegyeidol/index.html`에서 일정과 최근 영상을 관리하고 `isegyeidol/waktaverse-history.json`에 이전 영상을 보관합니다. 공지 갱신 시에는 `notices` 데이터만 교체합니다.
- **매시간 생방송 확인은 최상위 `live.json`의 `waktaverse`만 갱신합니다.** 같은 파일의 `popular`와 `cinety`는 그대로 둡니다. 형식은 `{"liveChecked":"YYYY-MM-DD HH:MM","live":[...]}`이며 `live`에는 기존 `notices.live`와 같은 항목을 전체 목록으로 넣습니다. 페이지는 열 때, 다시 활성화할 때, 보고 있는 동안 5분마다 이 파일을 읽고 `liveChecked`가 더 최신인 쪽을 사용합니다.
- 생방송과 다시보기는 GitHub Actions(`.github/workflows/wak-auto.yml`, `tools/wak-auto.mjs`)가 갱신합니다. 저장소 변수 `WAK_AUTO`가 `on`일 때만 저장하고, 아니면 결과만 실행 요약에 남깁니다. 공지(`notices.entries`, `notices.checked`)는 이 작업이 건드리지 않습니다.
- 생방송 확인만으로 `isegyeidol/index.html`을 커밋하지 않습니다. 이 파일이 바뀔 때마다 Cloudflare Pages 배포(무료 월 500회)를 한 번 씁니다.
- 최상위 `index.html`은 이전 GitHub Pages 링크의 검색 조건과 날짜를 새 경로로 전달합니다. 캘린더 데이터는 넣지 않습니다.
- 두 캘린더는 각자 지정된 경로에만 저장하고 Git 커밋 이력으로 이전 버전을 보관합니다.

## Cloudflare Pages 설정

빌드 시 왁타버스 파일을 배포 폴더 최상위에 복사해 기존 [왁타버스](https://soop-calendars.pages.dev/)와 [숲](https://soop-calendars.pages.dev/soop) 주소를 유지합니다.

`main` 브랜치에서 `node build.mjs`로 검증하고 `dist`만 배포합니다. 매시간 바뀌는 최상위 `live.json`은 빌드 감시 대상에서 제외합니다. 기존 GitHub Pages를 유지해야 생방송과 이전 링크가 작동합니다.

숲 게시판 글 목록은 `isegyeidol/waktaverse-posts.json`에 있습니다. `tools/wak-auto.mjs`가 생방송 확인 때 함께 갱신하고, 화면은 일정에 연결되지 않은 글을 올라온 날짜에 원문으로 연결합니다.
