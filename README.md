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
- 한국 시간 기준 공지 확인 예정은 12:10·16:10·19:30입니다. 공지 담당 작업은 하나 이상 확인했으면 새 일정이 없어도 실제 확인을 마친 시각을 `notices.checked`에 일정과 함께 저장합니다. 전부 실패하면 기존 시각과 자료를 유지합니다. 실패한 멤버의 공지는 보존하고 이미 저장된 더 늦은 시각을 되돌리지 않습니다.
- 다시보기 확인 예정은 10:02·17:12입니다. 7명 모두 확인을 마치면 `vodChecked`가 갱신됩니다. 같은 회차에 변경 없이 반복 확인하면 기존 성공 시각을 유지합니다. 영상 변경 시각은 `vodUpdated`입니다. 화면은 예정 시각에서 30분 후에도 해당 회차가 확인되지 않으면 지연으로 표시합니다. 공지는 10분 이른 확인도 인정합니다.
- 생방송 확인만으로 `isegyeidol/index.html`을 커밋하지 않습니다. 이 파일이 바뀔 때마다 Cloudflare Pages 배포(무료 월 500회)를 한 번 씁니다.
- 달력에는 멤버 7명의 원을 날마다 모두 표시합니다. 채운 원은 방송, 빈 원은 휴방이나 미정입니다. 빈 원은 지난 날짜와 앞으로의 날짜 모두 숨기지 않습니다.
- 처음 접속하면 일간 화면이 열립니다. 방문자가 고른 일간·주간·월간은 브라우저의 `localStorage`(`wak.view.v1`)에만 저장합니다. 화면 배치는 `tests/wak-layout.mjs`로 검사합니다.
- 방문자에게 보이는 변화는 `#recent` 목록에 적고, 빨간 점을 다시 켜려면 `data-wak-updates` 스크립트의 `news` 날짜를 올립니다.
- 명장면은 `bestData`에 `{다시보기: [영상 길이, [초, 이름, 종류 번호], ...]}`로 저장합니다. 시청자 두 명 이상이 댓글에 비슷한 시각을 남긴 장면만 고르고, 댓글 원문과 작성자는 저장하지 않습니다. 목록 파일에 `다시보기|H:MM:SS|종류|이름`을 한 줄씩 적고 `node tools/wak-best.mjs 목록파일`로 저장한 뒤 `tests/wak-best.mjs`로 검사합니다. 영상 길이가 바뀌거나 비공개가 되면 그 장면은 화면에서 빠집니다.
- 배포할 때 `build.mjs`가 지난 다시보기의 타임라인·명장면·합방 멤버를 `waktaverse-archive.json`으로 나눠 첫 화면을 줄입니다. 멤버 사진은 나누지 않습니다. 배포 중에 접속하면 사진이 깨질 수 있습니다. 원본 `isegyeidol/index.html`에는 모두 그대로 둡니다. 첫 화면 용량은 `tests/wak-speed.mjs`로 검사합니다.
- 최상위 `index.html`은 이전 GitHub Pages 링크의 검색 조건과 날짜를 새 경로로 전달합니다. 캘린더 데이터는 넣지 않습니다.
- 두 캘린더는 각자 지정된 경로에만 저장하고 Git 커밋 이력으로 이전 버전을 보관합니다.

## Cloudflare Pages 설정

빌드 시 왁타버스 파일을 배포 폴더 최상위에 복사해 기존 [왁타버스](https://soop-calendars.pages.dev/)와 [숲](https://soop-calendars.pages.dev/soop) 주소를 유지합니다.

`main` 브랜치에서 `node build.mjs`로 검증하고 `dist`만 배포합니다. 매시간 바뀌는 최상위 `live.json`은 빌드 감시 대상에서 제외합니다. 기존 GitHub Pages를 유지해야 생방송과 이전 링크가 작동합니다.

숲 게시판 글 목록은 `isegyeidol/waktaverse-posts.json`에 있습니다. `tools/wak-auto.mjs`가 생방송 확인 때 함께 갱신하고, 화면은 일정에 연결되지 않은 글을 올라온 날짜에 원문으로 연결합니다.

## 22단계 미리보기 전용

[고멤 시험판](https://wak-stage22-gomem.soop-calendars.pages.dev/#day=2026-12-25)의 더보기 → 고멤 방송에서 클래식·아카데미와 즐겨찾기를 고를 수 있습니다. 고멤은 운영판에 공개되지 않았으며 12월 25~26일 표본만 미리보기에 사용합니다. [시험 범위와 검증 방법](isegyeidol/gomem-trial.md)

## 26~36단계 검토본

[계획 #54](https://github.com/CINELOGG/soop-calendars/issues/54) · 2026년 12월 27일 · 1~24단계 공개, 25단계 화면 점검 중. 아래 내용은 검토본의 ‘업데이트 소식’과 ‘다음 단계’에 표시합니다. 운영판 배포와 예약 변경은 별도입니다.

- **26~29**. 버멤 오디션 마지막 날과 크리스마스 이브 배구 합방에서 다시보기를 열 수 있습니다. 고세구 퀴즈는 참여자와 진행자의 공지에서 같은 장면을 선택할 수 있습니다. 영상 끝과 같은 초는 제외하고, 비공개·재업로드·길이 변경 뒤 기존 시점을 다시 확인합니다. [다시보기와 시점 검토 기록](isegyeidol/replay-review.md)에 실재생 표본과 미확인 사항을 남겼습니다.
- **30~32**. 기본 화면에는 기존 7명만 나옵니다. 고멤 36명은 별도 시험 중이며 12월 28일 15시 8분에 첫 48시간이 끝납니다. [고멤 중간 집계와 복구 방법](isegyeidol/gomem-review.md)에 공개 판단 기준과 공지 표본을 분리해 기록합니다.
- **33~34**. 합방 상세에서 선택한 장면을 공유합니다. 영상·시점 오류를 기존 제보함에서 구분하고 보내기 전에 내용을 확인합니다. 공유 주소에 개인 메모를 넣지 않습니다.
- **35~36**. [후보 검토 방법](isegyeidol/candidate-review.md)에 따라 공개 챕터와 타임라인을 대조합니다. 후보를 자동으로 공개하지 않습니다. [화면·성능 검사와 복구 절차](isegyeidol/replay-review.md#화면과-성능)를 참고하세요.

## 업데이트 기록

왁타버스 캘린더에서 달라진 점을 최근 날짜부터 적습니다. 12월 23일까지의 내용은 [병합한 PR](https://github.com/CINELOGG/soop-calendars/pulls?q=is%3Apr+is%3Amerged)과 커밋 기록에 있습니다.

### 2026-12-27

- 더보기 → 업데이트 소식 → 로드맵 보기에 공개한 21~24단계와 25단계 화면 점검 계획을 추가했습니다. 기존 1~20단계 기록도 유지합니다.
- 고멤 36명은 별도 시험 중입니다. 12월 28일 첫 48시간의 수집 결과를 검토해 생방송·다시보기·즐겨찾기 우선 공개 여부를 판단합니다. 방송 예정 자동 등록은 별도로 검증합니다. 공개일은 미정입니다.

### 2026-12-26

- 갱신 시간 안내에서 다시보기 확인 완료 시각과 다음 예정 시각을 구분합니다. 예정 시각에서 30분이 지나도 확인이 끝나지 않으면 지연을 표시합니다. ([PR #52](https://github.com/CINELOGG/soop-calendars/pull/52))

- 화면을 열어 둔 동안 5분마다 새 다시보기와 합방 참여 정보를 함께 반영합니다. 합방 목록과 검색 결과가 함께 바뀌며, 공개 다시보기는 참여자 이름으로도 찾을 수 있습니다.

- 합방 공지와 참여 채널의 방송에서 같은 참여자가 확인되면 방송과 다시보기를 한 일정에 모읍니다. 방송 제목이 바뀌어도 종료된 방송의 앞선 합방과 참여자를 함께 표시합니다.

- 같은 날 개인 방송과 행사 공지를 구분합니다. 방송과 일정이 각각 하나면 제목이 달라도 연결하되, 행사는 제외합니다. 예고 시각보다 일찍 확인된 방송은 최대 90분까지 같은 일정으로 봅니다. 공지가 교체되면 해당 멤버와 방송일 안에서 새 글을 찾습니다. 종료 방송에는 채널·시작일·제목이 일치하고 다른 방송과 혼동되지 않는 최근 공개 다시보기를 연결합니다. ([PR #48](https://github.com/CINELOGG/soop-calendars/pull/48))

### 2026-12-25

- 명장면에서 '섞어 보기'를 고르면 '다시 섞기'로 순서를 새로 섞습니다. 올해가 아닌 날짜에는 연도를 붙이고, 어두운 화면의 명장면에서도 릴파와 우왁굳의 색이 보입니다. ([59810f3](https://github.com/CINELOGG/soop-calendars/commit/59810f3))
- 12월 25일에 공개한 화면을 다시 검토해 고쳤습니다. '내 홈'에서 영상을 열거나 ☆를 누르면 추천과 즐겨찾기가 바로 바뀝니다. 고른 글자 크기가 명장면, 추억, '내 홈'에도 적용되고, 명장면과 '내 홈'의 날짜 글자가 조금 커졌습니다. 합방의 '보던 시간으로 찾기'에 19세 이상 구간 안의 시간을 적어도 그 시점과 안내가 나옵니다. ([f3e9af5](https://github.com/CINELOGG/soop-calendars/commit/f3e9af5))
- 20단계: 첫 화면이 더 빨리 열리고 검색 결과가 입력을 바로 따라옵니다. 처음 받는 용량을 줄였고, 화면이 바뀌지 않았으면 5분마다 다시 받지 않습니다. 키보드로 날짜나 버튼을 눌러도 위치를 잃지 않고, 화면 읽기 프로그램이 검색 결과 수를 읽습니다. ([39b0ee8](https://github.com/CINELOGG/soop-calendars/commit/39b0ee8))
- 19단계: 다시보기에 '추억'이 생겼습니다. 작년과 재작년의 오늘 방송 중 볼 수 있는 다시보기를 해마다 나눠 보여 주고, 다른 날짜도 고를 수 있습니다. '그날 방송'을 누르면 방송 일정의 그 날짜로 이동합니다. ([f036b59](https://github.com/CINELOGG/soop-calendars/commit/f036b59))
- 18단계: '내 홈'에 '추천 다시보기'가 생겼습니다. 보던 시리즈의 다음 회차와 이어진 방송을 먼저, 그다음 즐겨찾기·시청 기록과 비슷한 방송이나 관심 멤버의 방송을 이유와 함께 5편씩 보여 줍니다. 계산은 브라우저 안에서만 하고 기록을 보내지 않습니다. PC에서는 '즐겨찾기'가 맨 아래로 옮겨졌습니다. ([033412c](https://github.com/CINELOGG/soop-calendars/commit/033412c))
- 17단계: '나만의 홈'에서 관심 멤버의 일정과 새 다시보기, 이어 볼 영상, 즐겨찾기를 한 화면에 모아 봅니다. 휴대폰 아래 메뉴의 '보관함' 자리가 '내 홈'으로 바뀌었고, 보관함은 '내 홈'과 '더보기'에서 엽니다. 시점을 저장한 영상은 보관함에서도 그 시점부터 열립니다. ([0336107](https://github.com/CINELOGG/soop-calendars/commit/0336107))
- 다시보기에 '명장면' 목록이 생겼습니다. 2024년 2월부터 2026년 12월까지 다시보기 303편의 장면 343개를 종류와 순서대로 골라 보고, 시각을 누르면 영상의 그 구간이 바로 열립니다. 시청자 두 명 이상이 댓글에 같은 시각을 남긴 장면입니다. ([df59afa](https://github.com/CINELOGG/soop-calendars/commit/df59afa))
- 장면을 고를 수 있는 합방에 2024년 합방 131건과 빠져 있던 2025년 합방 23건, 2026년 합방 5건을 더해 모두 427건이 됐습니다. 이미 있던 합방에는 장면 1,271개를 더하고, 장면 12개의 시각을 고쳤습니다. ([bd2b0c6](https://github.com/CINELOGG/soop-calendars/commit/bd2b0c6))
- 지난 합방의 장면은 합방을 열 때 불러와서, 합방이 늘었는데도 첫 화면 자료는 더 가벼워졌습니다. 장면이 많은 합방은 장면 목록만 따로 움직이고 멤버 링크가 바로 아래에 보입니다. ([bd2b0c6](https://github.com/CINELOGG/soop-calendars/commit/bd2b0c6))
- 장면을 고를 수 있는 합방에 2025년 합방 115건과 빠져 있던 2026년 합방 13건을 더해 모두 268건이 됐습니다. 이미 있던 2026년 합방에는 장면 50개를 더하고, 늦게 잡힌 장면 16개의 시각과 틀린 이름 1개를 고쳤습니다. ([a6a3c43](https://github.com/CINELOGG/soop-calendars/commit/a6a3c43))
- 19세 이상 구간이 있는 다시보기에서도 합방 시점을 계산합니다. '처음부터'로 표시하던 8월 29일 고지전의 징버거 다시보기도 고른 장면부터 열립니다. 시간은 성인 인증을 한 시청자의 재생 시간에 맞춰져 있습니다. ([44cb625](https://github.com/CINELOGG/soop-calendars/commit/44cb625))
- 19세 이상 구간이 있는 합방 7건에서는 장면을 고르면 성인 인증을 하지 않았을 때 시간이 다를 수 있는 멤버를 알려 줍니다. ([22d9758](https://github.com/CINELOGG/soop-calendars/commit/22d9758))
- 자정을 넘겨 시작한 다시보기도 전날 합방에 바로 나옵니다. 전에는 지난 다시보기를 모두 받은 뒤에야 보였습니다. ([9131732](https://github.com/CINELOGG/soop-calendars/commit/9131732))

### 2026-12-24

**화면**

- 글을 줄이고 달력이 먼저 보이게 배치를 바꿨습니다. 알림, 달력 구독, 화면 설정, 업데이트 소식, 갱신 시간 안내, 오류 제보는 '더보기'에 모았습니다. ([828488b](https://github.com/CINELOGG/soop-calendars/commit/828488b))
- 합방 목록을 다시보기 안으로 옮겨 '전체'와 '합방' 중에 고릅니다. ([ceb9c5f](https://github.com/CINELOGG/soop-calendars/commit/ceb9c5f))
- 위쪽에서 멤버를 고르면 그 멤버의 색으로 테두리를 표시합니다. ([0b3caaf](https://github.com/CINELOGG/soop-calendars/commit/0b3caaf))
- 처음 접속하면 일간 화면이 열리고, 다음부터는 마지막에 고른 보기로 열립니다. ([5f88fae](https://github.com/CINELOGG/soop-calendars/commit/5f88fae))
- 배치를 바꾸면서 숨겨졌던 휴방·미정의 빈 원을 되살렸습니다. ([d3bb899](https://github.com/CINELOGG/soop-calendars/commit/d3bb899))
- '캘린더' 탭과 휴대폰 아래 메뉴의 이름을 '방송 일정'으로 바꿨습니다. ([4449116](https://github.com/CINELOGG/soop-calendars/commit/4449116))
- 합방 목록에서 오늘과 예정된 합방을 맨 위에 두고, 멤버가 한 명만 적힌 합방에는 '외 다른 출연자'를 함께 적습니다. ([9320e99](https://github.com/CINELOGG/soop-calendars/commit/9320e99))
- '업데이트 소식'은 최근 달라진 점부터 보여 줍니다. 빨간 점은 다시 온 방문자에게 새 소식이 있을 때만 켜집니다. ([9320e99](https://github.com/CINELOGG/soop-calendars/commit/9320e99))
- 생방송 확인 시각을 'N분 전 확인'으로 표시합니다. ([9320e99](https://github.com/CINELOGG/soop-calendars/commit/9320e99))
- 주간을 눌러도 선택한 날짜의 내용부터 보이고, 한 주 전체는 '전체 목록'을 눌렀을 때 펼쳐집니다. ([2d0fc80](https://github.com/CINELOGG/soop-calendars/commit/2d0fc80))
- 달력 아래에 깜빡이는 '방송 중' 표시의 설명을 되살렸습니다. 방송 중인 멤버가 없어도 항상 보입니다. ([59ea3dd](https://github.com/CINELOGG/soop-calendars/commit/59ea3dd))
- 방송 칸의 휴방도 이름을 첫 줄에, 내용을 둘째 줄에 적고 모든 줄의 시작 위치를 맞췄습니다. ([639dcbe](https://github.com/CINELOGG/soop-calendars/commit/639dcbe))
- 검색창에서 방송, 공지, 다시보기를 한 번에 찾습니다. 시리즈 이름, 댓글 타임라인, 숲 챕터도 검색하고 영상에서 찾은 구간은 바로 엽니다. ([7bef0c9](https://github.com/CINELOGG/soop-calendars/commit/7bef0c9))
- 15단계: 12월 15일과 17일 합방에서 장면을 고르면 멤버별 다시보기가 같은 순간부터 열립니다. 보던 시간이나 숲 공유 링크로도 찾습니다. ([1019a56](https://github.com/CINELOGG/soop-calendars/commit/1019a56))
- 장면을 고를 수 있는 합방을 10월부터 12월까지의 32건으로 넓혔습니다. 다시보기로만 확인되던 지난 합방 14건도 일정에 넣었습니다. ([c7cf98a](https://github.com/CINELOGG/soop-calendars/commit/c7cf98a))
- 장면을 고를 수 있는 합방에 1월부터 9월까지의 50건을 더해 올해 82건이 됐습니다. 다시보기로만 확인되던 합방 42건도 일정에 넣었습니다. 공개 다시보기가 한 명뿐이거나 구독 전용인 합방은 빠져 있습니다. ([901a95c](https://github.com/CINELOGG/soop-calendars/commit/901a95c))
- 일정 링크를 연 뒤 새 생방송 상태나 공지를 받아도 열린 창이 닫히지 않습니다. ([ddfee5d](https://github.com/CINELOGG/soop-calendars/commit/ddfee5d))
- 2026년 합방 전체를 다시 확인해 빠져 있던 58건을 더했고, 장면을 고를 수 있는 합방이 140건이 됐습니다. 합방 4건에 빠진 멤버나 다시보기를 더하고, 늦게 잡힌 장면 60여 개를 앞당겼습니다. 다시보기 일부가 숨겨져 위치를 알 수 없는 장면은 '처음부터'로 표시합니다. ([2d9bf60](https://github.com/CINELOGG/soop-calendars/commit/2d9bf60))

**공지와 다시보기**

- 다시보기의 지난 제목과 댓글 타임라인에서 합방 참여자를 찾아 합방 목록을 채우고, 합방 일정에 빠져 있던 다시보기를 연결했습니다. ([#42](https://github.com/CINELOGG/soop-calendars/pull/42))
- 공지 확인 시각을 매일 12:10, 16:10, 19:30으로 바꿨습니다. 저녁에 올라오는 공지를 당일에 더 담기 위해서입니다. ([39e0cab](https://github.com/CINELOGG/soop-calendars/commit/39e0cab))
- 날짜를 고르면 방송, 공지, 다시보기로 나눠 보여 줍니다. 공지에는 그날 올라온 숲 글과 왁물원의 '이세돌의 공지사항' 글이 나옵니다. 왁물원 글은 12월 23일부터이고, 그 전은 일정으로 등록된 글만 나옵니다. 새 글은 '공지' 탭에만 표시합니다. 방송 일정이 없는 멤버는 새 글이 있어도 '방송' 탭에서 '미정'으로 유지합니다. ([b2b9aff](https://github.com/CINELOGG/soop-calendars/commit/b2b9aff), [3443fce](https://github.com/CINELOGG/soop-calendars/commit/3443fce), [e5c47bc](https://github.com/CINELOGG/soop-calendars/commit/e5c47bc), [2424f7e](https://github.com/CINELOGG/soop-calendars/commit/2424f7e), [fd5e42a](https://github.com/CINELOGG/soop-calendars/commit/fd5e42a))
- 아이네 장기 휴방을 베리즈 공지일인 10월 27일부터 날마다 방송에 표시합니다. 다음 공지가 확인되면 끝납니다. ([c8b11e3](https://github.com/CINELOGG/soop-calendars/commit/c8b11e3))
- 방송 일정이 아닌 숲 공지도 올라온 날짜에 원문으로 연결합니다. ([ab10ad6](https://github.com/CINELOGG/soop-calendars/commit/ab10ad6))
- 13단계: 다시보기를 실제 방송 시작일로 정리하고, 삭제되거나 비공개가 된 3편을 제외하고, 지난 공지 49건을 연결했습니다. ([af701f7](https://github.com/CINELOGG/soop-calendars/commit/af701f7))
- 새로 저장하는 다시보기도 자정을 넘긴 2부를 방송 시작일로 저장합니다. ([#38](https://github.com/CINELOGG/soop-calendars/pull/38))
- 공지 자료가 여러 줄로 저장돼도 사이트 배포와 생방송 자동 확인이 멈추지 않습니다. ([d41006e](https://github.com/CINELOGG/soop-calendars/commit/d41006e))

**없앤 것**

- 방송 일정의 필터: 연월 바로 이동, 일정만·다시보기만 보기, 일정 종류, 확인 상태. 멤버 고르기와 다시보기의 필터는 그대로입니다. ([4449116](https://github.com/CINELOGG/soop-calendars/commit/4449116))
- '오늘의 왁타버스' 칸, 달력 아래의 한 달 합계, 로드맵 창 자동 표시. 로드맵은 '더보기'의 '업데이트 소식'에서 볼 수 있습니다. ([828488b](https://github.com/CINELOGG/soop-calendars/commit/828488b))
- 갱신 시간 안내의 12:30 재점검 설명과 '다음 생방송 확인' 시각, 합방 목록 위의 안내 문장. 삭제·비공개 재점검은 12월 27일부터 다시 시작한다고 '업데이트 소식'에 적었습니다. ([9320e99](https://github.com/CINELOGG/soop-calendars/commit/9320e99))
