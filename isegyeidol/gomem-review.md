# 고멤 36명 공개 전 점검

[30~32단계](https://github.com/CINELOGG/soop-calendars/issues/54) · 2026년 12월 27일 01시 28분 중간 집계 · 한국 시각

**시험을 유지합니다.** 첫 48시간은 12월 26일 15:08부터 28일 15:08 직전까지입니다. 현재까지 예정 시각이 지난 11개 시간대 중 8개에 보관 파일이 있습니다. 3개 시간대는 확인할 파일이 없고, 나머지 37개 시간대는 아직 오지 않았습니다. 운영판 공개와 예약 변경은 하지 않았습니다.

## 30단계 · 실제 수집 기록

[시험 브랜치](https://github.com/CINELOGG/soop-calendars/tree/wak-stage22-gomem)의 재실행 네 개에서 보관 파일 11개를 확인했습니다. 아래는 파일 생성 시각입니다. 같은 시각대의 여러 실행을 한 회차로 셌습니다.

| 실행 번호 | 12월 26일 | 12월 27일 |
| --- | --- | --- |
| [51907643907](https://github.com/CINELOGG/soop-calendars/actions/runs/51907643907) | 15:13, 16:09, 20:04 | |
| [51907785262](https://github.com/CINELOGG/soop-calendars/actions/runs/51907785262) | 15:14, 17:08, 21:06 | 01:10 |
| [51907967611](https://github.com/CINELOGG/soop-calendars/actions/runs/51907967611) | 15:16 | |
| [51908294986](https://github.com/CINELOGG/soop-calendars/actions/runs/51908294986) | 15:19, 19:08, 23:12 | |

- 15시에는 초기 검증 실행이 4개입니다. 15:16 로그는 추가 조회가 0건입니다. 18시·22시·자정 회차는 보관 파일을 찾지 못했습니다. [#53](https://github.com/CINELOGG/soop-calendars/pull/53)의 새 실행 방식은 시험 커밋 `2fe150c`의 `workflow_dispatch` 실행으로 따로 확인해야 합니다.
- 작업 로그에서 20:04에는 36명, 23:12에는 28명, [01:09](https://github.com/CINELOGG/soop-calendars/actions/runs/51907785262/attempts/4)에는 24명의 생방송을 확인했습니다. 세 회차 모두 오류는 0건입니다. 최근 활동에 따른 1·3·6시간 그룹은 24·4·8명입니다. 당시 다시보기 574편은 누적치입니다. 세 회차의 새 다시보기 조회는 모두 0건입니다.
- 7명 운영 수집은 [12월 26일 17:25](https://github.com/CINELOGG/soop-calendars/actions/runs/51921497899)에 최근 다시보기 46편과 댓글 타임라인 28편을, [27일 01:25](https://github.com/CINELOGG/soop-calendars/actions/runs/51975001694)에 자정을 넘긴 우왁굳 방송과 숲 게시판을 오류 없이 확인했습니다. 시험 전 기간의 영향은 마지막에 다시 대조합니다.
- 이 집계는 실행 로그와 파일 목록까지 확인했습니다. 다운로드가 막혀 압축 파일 내부의 채널별 상태는 검증하지 못했습니다. 각 채널의 정상 건너뛰기, 실패 후 복구, 방송 복귀, 자정을 넘긴 고멤 방송과 다시보기 누락은 아직 판정할 수 없습니다.

## 31단계 · 미리보기와 복구

- 첫 방문에는 고멤을 불러오지 않습니다. 그룹 선택과 즐겨찾기를 저장하고 모두 끄면 다음 방문에 불러오지 않습니다. 최근 확인 뒤 75분이 되면 열린 화면도 다음 자료 요청을 기다리지 않고 LIVE 표시와 재생 링크를 해제합니다. 예정 후보는 표시하지 않습니다.
- 미리보기와 일반 빌드에서 320·390·820·821·1440px 선택·즐겨찾기·새로고침·끄기 검사를 실행했습니다. 390·1440px에서 지연 자료, 서버 오류, 잘못된 JSON, 7명 달력 및 알림·구독 화면을 추가로 검사했습니다. 실제 알림과 구독은 신청하지 않았습니다.
- 복구 시험은 미리보기 직후 같은 폴더에서 `GOMEM_PREVIEW`를 해제하고 시험 브랜치 밖의 일반 빌드를 만드는 방식입니다. `dist/gomem-calendar.json`이 사라지고, 기존 즐겨찾기와 방문 기록이 있어도 고멤 창과 자료 요청이 비활성화됩니다. 기존 7명의 설정은 보존합니다. 고정 표본과 모의 응답은 수집 실적에서 제외합니다.

## 32단계 · 방송 예정

[기존 원문 대조 기록](https://github.com/CINELOGG/soop-calendars/pull/49#issuecomment-8086468213)에 따르면 최근 글 284건에서 [왁파고](https://www.sooplive.com/station/wakphago/post/216366259)와 젠투의 [정정 글](https://www.sooplive.com/station/wpsxngotek96/post/214093603)·[일정 글](https://www.sooplive.com/station/wpsxngotek96/post/213977177) 3건이 일치했습니다. 모두 당시 이미 지난 일정입니다. 새 원문 검증으로 중복 집계하지 않았습니다. **20건 기준까지 최소 17건이 더 필요합니다.** 크리즈의 공지 게시판은 확인되지 않았습니다. 자동 등록은 보류합니다.

## 다시 검사하기

저장소 최상위에서 `node tests/wak-gomem-review.mjs`와 `node tests/wak-gomem.mjs`를 실행합니다. 미리보기와 일반 빌드를 각각 `node build.mjs`로 만든 뒤 매번 `node tests/wak-gomem-ui.mjs`와 `node tests/wak-gomem-release.mjs`를 실행합니다.

실행별 보관 파일이 만료되기 전에 저장소 밖의 작업 폴더에서 각 보관 파일 번호를 폴더 이름으로 삼아 `report.json`과 `state.json`을 풉니다. 같은 작업 폴더의 `manifest.json`에 GitHub에서 확인한 다음 항목을 적고 `node tools/wak-gomem-review.mjs 작업폴더`로 집계합니다.

| 항목 | 값 |
| --- | --- |
| `asOf` | 점검 시각을 한국 시간 `YYYY-MM-DD HH:mm` 형식으로 기록합니다. |
| `runs` | 실행별 `run`, `attempt`, `artifact`는 숫자, `sha`는 전체 커밋, `event`와 `conclusion`은 GitHub 값, `at`은 한국 시각입니다. 보관 파일 없는 실패도 `artifact`를 비워 포함합니다. |
| `checks` | 본인이 쓴 공개 글의 `post` 번호, `author` 채널 ID, `source` 숲 원문 주소, `observed` 원문 방송 시각을 적습니다. 모호한 글은 `ambiguous`를 참으로 둡니다. |

도구는 보고서의 시작 시각을 우선해 한국 시각의 같은 시 단위로 묶고 재실행과 정상 건너뛰기를 구별합니다. 파일이 없거나 조회 없이 캐시만 저장한 실행은 단독 성공으로 인정하지 않습니다. `checkReplayDays`는 다음 확인 후에도 해당 채널·날짜의 영상이 없어 원본을 확인할 후보입니다. 같은 날의 분할 영상과 등록 지연은 별도 대조합니다. 공지 판정은 글 번호로 중복을 제거하고 작성자·주소·시각을 확인한 20건에서 오류 1건 이하인지 따집니다. 이 검사로 자동 배포되지는 않습니다.
