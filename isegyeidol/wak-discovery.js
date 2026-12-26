// Stages 52–57. The calendar's original player, archive and clock validators are authoritative.
;(() => {
'use strict';
const kit = window.WakKit;
const style = document.createElement('style');
style.textContent = `
.wk-scout{min-width:0;overflow-wrap:anywhere;text-align:start;font-size:14px;line-height:1.55}
.wk-scout summary{cursor:pointer;color:var(--ink);font-weight:700;padding:7px 0;min-height:40px}
.wk-scout summary:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.wk-scout .sc-form{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:8px 0}
.wk-scout .sc-form>*{min-width:0;max-width:100%;min-height:42px}
.wk-scout select{flex:0 1 auto}
.wk-scout input[type=search]{font:inherit;font-size:16px;flex:1 1 210px;border:1px solid var(--div);border-radius:10px;padding:7px 11px;background:transparent;color:inherit}
.wk-scout .sc-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:10px 18px;padding:0;margin:10px 0;list-style:none}
.wk-scout .sc-list li{border-top:1px solid var(--div);padding-top:10px;min-width:0}
.wk-scout .sc-title{display:block;margin:3px 0;font-size:16px;line-height:1.5}
.wk-scout small{font-size:13px;color:var(--mut);display:block}
.wk-scout .sc-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.wk-scout .sc-links a,.wk-scout .sc-links button{border:1px solid var(--div);border-radius:10px;padding:8px 10px;min-height:40px;display:inline-flex;align-items:center;gap:6px;color:var(--ink);background:var(--lite);font-weight:600}
.wk-scout .sc-links a:hover{text-decoration:underline}
.wk-scout time{font-variant-numeric:tabular-nums;white-space:nowrap}
.sc-pref{display:flex;gap:7px;align-items:center;font:inherit;font-size:14px;cursor:pointer;min-height:42px}
.sc-pref input{width:18px;height:18px;flex:none;accent-color:var(--ink)}
.wk-scout .sc-sequence{margin:8px 0;padding:0;list-style:none}
.wk-scout .sc-sequence li{padding:10px 0;border-top:1px solid var(--div)}
.wk-scout .sc-links i{margin:0}
.sc-msg{font-size:13px;padding:4px 0 6px}
.sc-fold{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.sc-fold button{font-size:13px}
#content .wk-scout .sc-links a{display:inline-flex;width:auto}
#content .wk-scout{clear:both}
.wk-scout [hidden]{display:none!important}
#scGuide:empty{display:none}
#scGuide:has(>.sc-fold){background:transparent;border:0;padding:0 2px;margin-bottom:4px}
#scGuide>.sc-fold{justify-content:flex-start}
#scGuide>.sc-fold .wk-row{margin:0}
@media(max-width:440px){.wk-scout .sc-form input[type=search]{flex-basis:100%}.wk-scout .sc-form select{flex:1}.wk-scout .sc-links a,.wk-scout .sc-links button{min-height:44px}}
`;
document.head.append(style);
function panel(id,before,tag='section'){
 const item=document.createElement(tag);
 item.id=id;item.className='wk-panel wk-scout';
 before.before(item);
 return item;
}
const browser=panel('scBrowser',el('resultTop'),'details');
const guide=panel('scGuide',browser);
const pref='<label class="sc-pref"><input type="checkbox" data-sc-hide>결과가 담긴 장면명 가리기</label>';
browser.innerHTML=`<summary>영상 속 코너 찾기 · 남는 시간으로 고르기</summary>
 <div class="sc-form">
  <input type="search" id="scWord" aria-label="코너·장면 검색" maxlength="110" placeholder="예) 하이잘, 피자 가게, 고잘알" autocomplete="off">
  <select id="scKind" aria-label="구간 종류"><option value="">모든 구간</option><option>합방 장면</option><option>방송자 챕터</option><option>댓글 타임라인</option><option>명장면</option></select>
  <select id="scLimit" aria-label="볼 수 있는 시간"><option value="0">길이 전체</option><option value="600">10분 이내</option><option value="1800">30분 이내</option></select>
 </div>
 <div class="sc-fold">${pref}<button type="button" data-quiet id="scReset">코너 검색 초기화</button></div>
 <small>전체 코너에서는 위의 멤버·날짜를 적용해요. 영상의 ⋯에서 코너를 순서대로 볼 수 있어요. 길이로 고르면 시작과 끝을 모두 아는 구간만 보여요. 댓글 시점은 실제와 다를 수 있어요.</small>
 <div class="sc-msg" id="scStatus" role="status"></div>
 <button type="button" data-quiet id="scRetry" hidden>누락된 자료 다시 확인</button>
 <ol class="sc-list" id="scList"></ol>
 <button type="button" data-quiet id="scMore" hidden>코너 더 보기</button>`;
el('displayStatus').insertAdjacentHTML('beforebegin',pref);
el('bestRows').insertAdjacentHTML('beforebegin',pref);
// Reviewed labels only. Date, KST timeline and exact original wording must all still match.
// A title containing e.g. "우승 상품" or "우승 도전" alone never opts a scene into masking.
const marked=new Set([
 "2024-02-12|24:21:21|이세돌 우승",
 "2024-02-25|21:27:41|1라운드 트위치 팀 승리",
 "2024-02-25|22:08:16|2라운드 왁타버스 승리",
 "2024-02-25|22:44:41|3라운드 아프리카 팀 승리",
 "2024-02-25|23:20:41|4라운드 왁타버스 승리",
 "2024-02-25|23:57:47|5라운드 아프리카 팀 승리",
 "2024-02-25|24:31:32|6라운드 승리 장면",
 "2024-02-27|24:37:16|주르르 패배",
 "2024-03-03|24:37:46|1경기 주르르 승리",
 "2024-03-03|24:57:21|2경기 고세구 승리",
 "2024-03-03|25:22:01|주르르 최종 승리",
 "2024-03-03|26:20:33|우왁굳·주르르 승리",
 "2024-03-05|23:59:12|비챤 팀 한타 승리",
 "2024-03-05|24:09:46|비챤 팀 승리",
 "2024-03-07|25:47:26|주르르 팀 승리",
 "2024-03-08|23:36:55|비챤 팀 승리 후 대화",
 "2024-03-09|21:21:57|8강 1경기 비챤 팀 승리",
 "2024-04-13|22:51:08|최종 결과와 우승 팀",
 "2024-04-14|21:43:29|천양의 판처에 아이네 탈락",
 "2024-04-14|21:51:29|1경기 블루점프 승리",
 "2024-04-14|23:02:44|비챤 3킬 뒤 탈락",
 "2024-04-30|23:12:18|1장 클리어",
 "2024-05-08|23:48:34|올스타 팀 승리",
 "2024-05-11|24:32:53|핀볼 주르르 우승",
 "2024-05-11|24:36:43|핀볼 비챤 우승",
 "2024-05-14|24:45:53|고세구 1등",
 "2024-05-18|21:51:47|우왁굳 탈락과 중계 시작",
 "2024-05-18|21:58:56|1경기 클립라이트 우승",
 "2024-05-18|22:36:30|2경기 레드·베베리 우승",
 "2024-05-18|24:24:29|뒤풀이 경기 우왁굳 탈락과 중계",
 "2024-05-26|25:49:39|4번째 경주 릴파 1등",
 "2024-05-30|23:40:29|준결승 2라운드 무레이블1팀 승리",
 "2024-05-30|23:58:14|3·4위전 2라운드 임직단1팀 승리",
 "2024-05-30|24:03:58|실코타운 우승",
 "2024-06-02|23:39:42|레드 팀 승리",
 "2024-06-05|22:22:10|7번 문제 징버거 탈락",
 "2024-06-09|24:06:00|점령전 레드 우승",
 "2024-06-21|26:29:12|1번째 판 우승",
 "2024-06-21|26:59:13|2번째 판 우승",
 "2024-06-22|21:52:23|1경기 고수 팀 승리",
 "2024-06-22|22:24:54|2경기 고수 팀 승리",
 "2024-06-22|23:00:38|고수 팀 최종 승리",
 "2024-07-10|22:05:12|두칠 우승",
 "2024-08-25|23:45:13|왁세돌 팀 우승",
 "2024-09-03|24:56:14|5번째 판 우승",
 "2024-09-04|24:14:11|주르르 팀 우승",
 "2024-09-07|15:52:58|1세트 한화생명 승리",
 "2024-09-07|16:58:00|2세트 T1 승리",
 "2024-09-07|17:45:32|3세트 한화생명 승리",
 "2024-09-07|18:43:52|4세트 한화생명 승리",
 "2024-09-30|22:22:52|1번째 판 주르르 우승",
 "2024-09-30|22:47:48|2번째 판 우왁굳 우승",
 "2024-10-14|24:37:20|아이네 탈락",
 "2024-10-14|24:40:52|릴파 탈락",
 "2024-10-14|24:41:50|고세구 탈락",
 "2024-10-14|24:59:31|우왁굳 탈락",
 "2024-10-14|25:04:41|주르르 탈락",
 "2024-10-15|23:59:47|릴파 탈락",
 "2024-10-15|25:15:47|비챤 탈락",
 "2024-10-15|25:17:12|우승자 비챤 인터뷰",
 "2024-10-23|23:25:56|우왁굳 연합 공격에 탈락",
 "2024-10-23|23:34:21|우왁굳 다시 탈락",
 "2024-10-23|24:00:31|뢴트게늄 탈락",
 "2024-10-23|24:25:50|배신당해 탈락한 주르르",
 "2024-10-25|20:37:57|1라운드 크래프톤 승리",
 "2024-10-25|21:13:50|2라운드 왁타버스 승리",
 "2024-10-25|21:46:59|3라운드 크래프톤 승리",
 "2024-10-25|22:23:06|크래프톤 최종 우승",
 "2024-10-26|22:01:33|우승 경케한 소울",
 "2024-10-30|21:35:05|우왁굳 첫 탈락",
 "2024-10-30|23:57:14|비챤 탈락",
 "2024-10-30|24:00:01|생존자 우승",
 "2024-11-02|24:02:54|1세트 BLG 승리",
 "2024-11-02|24:54:54|2세트 T1 승리",
 "2024-11-02|25:42:25|3세트 BLG 승리",
 "2024-11-02|26:33:21|4세트 T1 승리",
 "2024-11-02|27:25:10|T1 우승",
 "2024-11-04|20:58:27|우승 주르르",
 "2024-11-11|23:17:39|고세구 1등 소감",
 "2024-11-21|20:28:32|1번째 게임 1라운드 릴파 승리",
 "2024-11-21|20:49:53|1번째 게임 2라운드 주르르 승리",
 "2024-11-21|21:01:53|1번째 게임 3라운드 아이네 승리",
 "2024-11-21|21:22:06|2번째 게임 1라운드 고세구 승리",
 "2024-11-21|21:37:40|2번째 게임 2라운드 고세구 승리",
 "2024-11-21|21:48:13|2번째 게임 3라운드 릴파 승리",
 "2024-11-21|21:49:45|모두가 우승 엔딩",
 "2024-11-21|22:23:44|주르르 최종 승리",
 "2024-11-21|23:57:19|1번째 판 히키킹 팀 승리",
 "2024-11-21|24:40:21|2번째 판 왁파고 팀 승리",
 "2024-11-21|25:20:21|3번째 판 한타 승리",
 "2024-11-21|25:47:34|히키킹 팀 최종 승리",
 "2024-11-22|20:54:43|고세구 탈락 직관",
 "2024-11-22|20:59:31|주르르 승리",
 "2024-11-22|21:20:46|징버거 우승",
 "2024-11-22|21:45:39|비챤 승리",
 "2024-11-23|22:23:19|고세구 탈락",
 "2024-11-23|23:18:05|우왁굳 탈락",
 "2024-12-05|21:33:43|1라운드 뽀린걸 우승",
 "2024-12-05|22:02:17|아이네 탈락",
 "2024-12-05|22:10:59|2라운드 크리즈·비챤 우승",
 "2024-12-05|22:47:43|3라운드 레드·풍신 우승",
 "2024-12-05|23:20:12|우왁굳 탈락 후 중계",
 "2024-12-05|23:25:13|4라운드 비챤·마이곰이·뽀린걸 우승",
 "2024-12-05|24:07:14|5라운드 빙밍·도파민 박사 우승",
 "2024-12-10|22:52:08|52 대 50 레드팀 승리",
 "2024-12-10|24:02:43|용 한타 승리",
 "2024-12-14|21:09:56|고세구 팀 바론과 한타 승리",
 "2024-12-14|21:20:35|고세구 팀 우승 축하",
 "2024-12-17|23:40:58|클립 맞히기 비챤 우승",
 "2024-12-20|21:40:42|딜량 1등 우왁굳에 감탄하는 비챤",
 "2024-12-21|22:57:09|게임 승리",
 "2024-12-21|23:43:59|듀오 판 패배",
 "2024-12-21|24:11:36|1번째 판 패배",
 "2024-12-21|24:35:41|2번째 판 승리",
 "2024-12-21|25:05:34|3번째 판 패배",
 "2024-12-21|25:33:51|마지막 판 승리",
 "2024-12-31|21:55:19|1번째 판 직원 승리",
 "2024-12-31|22:01:43|2번째 판 직원 승리",
 "2024-12-31|22:10:27|3번째 판 직원 패배",
 "2024-12-31|22:20:37|4번째 판 직원 패배",
 "2024-12-31|22:29:24|5번째 판 직원 승리",
 "2024-12-31|22:36:54|6번째 판 직원 승리",
 "2024-12-31|22:48:37|7번째 판 직원 패배",
 "2024-12-31|22:55:40|8번째 판 직원 승리",
 "2024-12-31|23:03:28|9번째 판 직원 승리",
 "2024-12-31|23:07:05|아이네와 우왁굳의 동시 탈락",
 "2024-12-31|23:15:23|10번째 판 반란자 승리",
 "2024-12-31|23:27:24|11번째 판 직원 패배",
 "2024-12-31|23:34:12|12번째 판 직원 패배",
 "2024-12-31|23:46:35|13번째 판 반란자 승리",
 "2024-12-31|23:51:50|14번째 판 직원 승리",
 "2024-12-31|24:01:06|15번째 판 직원 승리",
 "2024-12-31|24:12:45|16번째 판 직원 패배",
 "2025-01-10|22:56:06|승리",
 "2025-01-11|20:19:01|1번째 판 승리",
 "2025-02-04|24:55:12|칼바람 승리",
 "2025-02-04|25:14:59|협곡 승리",
 "2025-02-14|22:58:07|1등 릴파",
 "2025-02-21|20:31:01|알까기 이세계아이돌 승리",
 "2025-02-21|20:40:32|이세계아이돌 팀 오목 승리",
 "2025-02-25|24:34:46|눈덩이 굴리기 1등 죠뗌므 팀",
 "2025-02-26|20:28:55|1번째 판 패배",
 "2025-02-26|20:53:44|2번째 판 승리",
 "2025-02-27|20:48:42|1라운드 우승 아이네",
 "2025-02-27|23:05:42|최종 우승 아이네",
 "2025-02-27|23:44:28|후열 롤 1번째 판 승리",
 "2025-02-28|25:33:12|최종 우승 택이네",
 "2025-03-07|17:10:28|사천성 징버거 우승",
 "2025-03-07|17:36:14|캐치마인드 정답 의자왕",
 "2025-03-08|20:53:58|스플릿 픽션 클리어",
 "2025-03-13|24:04:32|최종 우승 고세구",
 "2025-03-30|18:32:36|던전 클리어",
 "2025-04-06|19:45:25|3판 징버거 승리",
 "2025-04-06|21:10:32|비챤의 막판 우승",
 "2025-04-06|23:16:36|우왁굳 클리어",
 "2025-04-18|22:06:32|승리",
 "2025-04-20|25:14:52|게임 클리어",
 "2025-04-30|23:04:36|1번째 판 패배",
 "2025-04-30|23:14:18|2번째 판 패배",
 "2025-04-30|23:28:28|3번째 판 승리",
 "2025-04-30|23:42:23|4번째 판 패배",
 "2025-04-30|23:55:30|5번째 판 승리",
 "2025-06-20|23:19:54|1단계 클리어",
 "2025-06-20|23:58:39|2단계 클리어",
 "2025-06-20|24:04:54|3단계 클리어",
 "2025-06-20|24:18:42|4단계 클리어",
 "2025-06-20|24:29:41|5단계 클리어",
 "2025-06-20|25:09:09|6단계 클리어",
 "2025-06-20|25:29:43|7단계 클리어",
 "2025-06-21|24:17:08|티파니 탈락",
 "2025-06-27|24:04:58|클리어",
 "2025-07-03|19:52:07|1번째 판 승리",
 "2025-07-10|21:44:47|1번째 판 승리",
 "2025-07-10|24:00:10|5번째 판 승리",
 "2025-07-10|24:50:28|6번째 판 승리",
 "2025-07-10|26:14:06|9번째 판 승리",
 "2025-07-11|21:23:16|1번째 판 패배",
 "2025-07-11|22:04:06|2번째 판 승리",
 "2025-07-11|23:01:35|3번째 판 패배",
 "2025-07-12|21:57:54|1번째 판 거위 승리",
 "2025-07-12|22:10:26|2번째 판 오리 승리",
 "2025-07-12|22:22:24|3번째 판 거위 승리",
 "2025-07-12|22:32:21|4번째 판 오리 승리",
 "2025-07-12|22:38:34|5번째 판 거위 승리",
 "2025-07-12|22:58:45|6번째 판 거위 승리",
 "2025-07-12|23:11:44|7번째 판 거위 승리",
 "2025-07-12|23:27:04|8번째 판 거위 승리",
 "2025-07-12|23:40:54|9번째 판 펠리컨 승리",
 "2025-07-12|24:00:36|10번째 판 거위 승리",
 "2025-08-08|19:23:48|아이네 1등",
 "2025-08-12|25:40:45|1번째 판 패배",
 "2025-08-23|19:25:46|2라운드 비챤 팀 승리",
 "2025-08-23|19:39:38|3라운드 비챤 팀 승리",
 "2025-08-23|20:02:01|5라운드 비챤 팀 승리",
 "2025-08-31|22:29:49|3라운드 징버거 1등",
 "2025-09-06|25:03:51|4스테이지 클리어",
 "2025-09-11|23:00:44|마지막 판 펠리컨 승리",
 "2025-09-21|25:22:23|비챤 팀 종합 우승",
 "2025-09-29|22:57:18|어려운 구간 클리어",
 "2025-09-29|24:41:58|클리어",
 "2025-10-13|22:25:15|노래 맞히기 징버거 1등",
 "2025-10-13|23:03:43|애니 맞히기 징버거 1등",
 "2025-10-13|23:07:10|중간 점검 주르르 1등",
 "2025-10-13|25:58:12|주르르 우승",
 "2025-11-02|21:52:36|고세구 승리",
 "2025-11-02|22:53:42|고세구 다시 승리",
 "2025-11-02|23:24:08|고세구 팀 승리",
 "2025-11-09|22:20:15|지구즈 승리",
 "2025-11-10|23:20:29|1번째 판 탈락",
 "2025-11-10|23:27:29|2번째 판 탈락",
 "2025-11-10|23:46:48|고세구 탈락",
 "2025-11-11|23:11:08|공동 1등 징버거와 비챤",
 "2025-11-12|21:08:25|우왁굳 탈락하고 중계",
 "2025-11-12|23:40:33|아이네 탈락",
 "2025-11-19|20:52:20|주르르 팀 탈락",
 "2025-11-19|21:26:11|비챤 팀 탈락",
 "2025-11-19|21:48:35|아이네 팀 우승",
 "2025-11-23|22:44:59|우승 세리머니",
 "2025-12-11|20:45:32|징버거 우승",
 "2025-12-11|22:05:33|1번째 판 패배",
 "2025-12-11|22:28:57|2번째 판 승리",
 "2025-12-11|22:50:24|3번째 판 패배",
 "2025-12-11|23:07:27|4번째 판 패배",
 "2025-12-11|23:28:40|5번째 판 승리",
 "2025-12-12|23:13:54|1번째 판 패배",
 "2025-12-25|22:06:24|주르르 우승",
 "2025-12-27|23:18:04|1번째 판 승리",
 "2025-12-27|24:01:45|2번째 판 승리",
 "2026-01-09|21:32:08|1판 패배",
 "2026-01-09|22:20:24|2판 승리",
 "2026-01-09|22:58:37|3판 패배",
 "2026-01-09|23:37:49|4판 패배",
 "2026-01-09|24:17:17|5판 승리",
 "2026-01-09|25:16:33|6판 승리",
 "2026-01-10|20:48:47|승리",
 "2026-02-08|20:42:04|싸없즈 승리",
 "2026-02-08|21:11:49|보카동 탈락",
 "2026-02-08|21:49:15|버컴퍼니 탈락",
 "2026-02-08|22:25:09|아이네 탈락",
 "2026-02-08|23:08:25|고세구 탈락",
 "2026-02-25|21:00:04|세구 팀 승리",
 "2026-02-28|23:46:52|예선 1차전 고세구 팀 승리",
 "2026-02-28|24:54:21|예선 2차전 레드윙즈 승리",
 "2026-03-03|22:01:19|2판 비챤 승리",
 "2026-03-08|24:51:58|주르르 우승",
 "2026-03-11|23:40:18|진버당 우승",
 "2026-03-13|20:39:38|1라운드 주르르 팀 탈락",
 "2026-03-13|20:43:28|1라운드 고세구 팀 탈락",
 "2026-03-13|21:17:26|2라운드 고세구 팀 탈락",
 "2026-03-13|21:20:14|2라운드 주르르 팀 탈락",
 "2026-03-13|22:11:44|3라운드 고세구 팀 탈락",
 "2026-03-13|22:15:01|3라운드 주르르 팀 탈락",
 "2026-03-13|22:54:56|4라운드 주르르 팀 탈락",
 "2026-03-13|23:01:40|4라운드 고세구 팀 탈락",
 "2026-03-15|30:07:36|2 대 2 전투 승리",
 "2026-03-15|30:12:55|2 대 2 전투 패배",
 "2026-04-11|23:12:55|1판 노예 승리",
 "2026-04-11|24:19:05|2판 탐험가 승리",
 "2026-04-11|25:30:20|3판 노예 승리",
 "2026-04-11|26:29:40|4판 노예 승리",
 "2026-04-13|24:51:00|곶곶이 우승",
 "2026-04-18|22:42:07|1세트 미라지 팀 승리",
 "2026-04-18|23:07:43|2세트 감블러 팀 승리",
 "2026-04-18|23:23:00|3세트 미라지 팀 승리",
 "2026-05-09|25:50:27|게임 클리어",
 "2026-05-10|21:04:12|우승 소원권 이야기",
 "2026-05-10|22:43:30|우승자 샤르망 이야기",
 "2026-05-18|21:30:51|1번째 판 민교 팀 승리",
 "2026-05-18|21:46:12|2번째 판 만식 팀 승리",
 "2026-05-18|22:02:49|3번째 판 만식 팀 승리",
 "2026-05-18|22:14:51|4번째 판 만식 팀 승리",
 "2026-05-18|22:38:04|5번째 판 만식 팀 승리",
 "2026-05-20|22:05:23|마빡수아 승리",
 "2026-05-29|21:16:27|1대1 비챤 승리",
 "2026-06-03|24:34:53|후열 2경기 종료, 비챤 1등",
 "2026-06-20|21:55:22|최종 우승",
 "2026-06-27|26:30:10|하드코어 클리어",
 "2026-07-03|27:02:16|3판 승리",
 "2026-07-05|20:49:30|세 팀 공동 우승",
 "2026-07-06|22:53:02|클리어",
 "2026-07-18|22:51:23|클리어",
 "2026-08-01|23:14:53|주르르의 패배",
 "2026-08-07|23:00:10|미로 클리어",
 "2026-08-07|25:22:29|이세돌 팀 승리",
 "2026-08-12|25:28:47|징버거 우승",
 "2026-08-12|25:37:14|주버거 우승",
 "2026-08-16|23:44:02|그린팀 우승",
 "2026-08-18|19:36:37|1판 회의와 비챤 탈락",
 "2026-08-18|20:46:22|3판 회의와 비챤 탈락",
 "2026-08-18|22:10:27|6판 시민 승리",
 "2026-08-26|22:03:11|1판 시민 승리",
 "2026-08-26|23:09:16|4판 교단 승리",
 "2026-08-26|23:37:25|5판 시민 승리",
 "2026-08-26|23:49:18|6판 교단 승리",
 "2026-08-28|21:28:06|1등 비챤을 쏜 주르르",
 "2026-08-28|24:58:02|레드팀 승리",
 "2026-08-29|22:08:53|빙밍·제갈통 탈락",
 "2026-09-27|25:01:42|마지막 판 첫 승리",
 "2026-10-03|22:58:21|할리갈리 1판 주르르 승리",
 "2026-10-03|23:07:02|할리갈리 2판 비챤 승리",
 "2026-10-03|23:11:17|할리갈리 3판 주르르 승리",
 "2026-10-03|23:15:34|할리갈리 4판 비챤 승리",
 "2026-10-03|23:22:00|할리갈리 5판 비챤 승리",
 "2026-10-04|19:58:53|릴파 빼고 모두 흑막",
 "2026-10-04|21:02:56|햄버거",
 "2026-10-04|21:04:38|고라니",
 "2026-10-04|21:09:53|사이다",
 "2026-10-04|21:11:57|비둘기",
 "2026-10-04|21:14:22|비빔밥",
 "2026-10-04|21:16:28|포클레인",
 "2026-10-04|21:18:42|똥강아지",
 "2026-10-04|21:22:14|알파고",
 "2026-10-04|21:44:58|최종 우승",
 "2026-10-04|22:59:44|2판 패배",
 "2026-10-22|25:52:05|2경기 끝, 타요스타포스 승리",
 "2026-11-01|25:42:55|클리어",
 "2026-11-05|25:49:45|클리어",
 "2026-11-07|19:15:45|단즈 우승",
 "2026-11-12|20:07:24|연습 판 주르르 탈락",
 "2026-11-12|21:52:05|고세구 우승",
 "2026-11-12|22:10:45|연습 게임 릴파 1등",
 "2026-11-12|22:36:41|비챤 우승",
 "2026-11-12|22:50:13|릴파 우승",
 "2026-11-15|25:17:28|5네임드 격파",
 "2026-11-23|22:05:05|배드민턴 1판 주버거 팀 승리",
 "2026-12-04|25:58:51|클리어",
 "2026-12-05|27:08:16|머독 우승 소감",
 "2026-12-10|28:28:22|오닉시아 클리어",
 "2026-12-12|20:39:58|1네임드 격파",
 "2026-12-12|22:47:17|2네임드 격파",
 "2026-12-12|24:06:21|3네임드 격파",
 "2026-12-12|25:59:15|4네임드 격파",
 "2026-12-13|24:08:40|자유 랭크 승리",
 "2026-12-15|22:50:13|1판 승리",
 "2026-12-15|23:06:33|2판 패배",
 "2026-12-15|25:30:28|5네임드 격파",
 "2026-12-15|26:53:40|6네임드 격파",
 "2026-12-17|21:34:00|41번째 문제 · Q.28 RE:WIND",
 "2026-12-17|24:10:30|오닉시아 클리어",
 "2026-12-17|29:15:28|9네임드 격파",
 "135338133|15675|공주 배그에서 우승한 주르르",
 "177699309|3672|징버거의 배그 우승",
 "191715709|26342|버튜버 40인, 네파리안 격파",
 "194867151|22258|픽크타2 5보스 2관문 클리어",
 "195643141|23853|픽크타2 8보스 2관문 클리어",
 "201865121|22576|8번출구 20분 만에 클리어",
 "208296765|4168|*소세지 게임 SOOP 1등 했습니다",
 "119988359|12457|9시) 배틀크러쉬 1등 이세돌팀 고x릴x비",
 "135737085|0|한화 우승 추카드립니다 ^ㅁ^",
 "135737085|72|한화 우승 추카드립니다 ^ㅁ^ 르르땅도 파비 추카합니다",
 "148003327|15610|우승 이왜진? 시청자 1분 아이폰 뿌립니다",
 "165792301|10599|릴파팀 승리 ~ 후열~~",
 "177208781|12698|협곡 승리 맛보기,.,, (w. 짬타님의 요네 ㄷ?!)",
 "197364913|7994|[7시] 비챤 개같이 패배했습니다.... 저만은 살려주십시오",
 "207998071|14547|준우승 후열"
]);
const keyOf=(id,at,title)=>[id,at,title].join('|');
const covered=new Set();
let hiding=false;
const hidden=key=>hiding&&marked.has(key)&&!covered.has(key);
const mask=(id,at,title)=>hidden(keyOf(id,at,title))?'결과 가림':title;
window.WakDiscovery={label:mask,jointLabel:mask};
const revealedNodes=new WeakMap();
// Remove both visible and accessible names. No hidden original text in HTML,
// tooltips, data attributes or the URL. First activation reveals, second follows.
function shield(node,key,part,placeholder){
 const old=revealedNodes.get(node);
 if(old){
  if(hidden(old.key))return;
  old.part.textContent=old.text;
  if(old.aria===null)node.removeAttribute('aria-label');else node.setAttribute('aria-label',old.aria);
  revealedNodes.delete(node);
 }
 if(!key||!hidden(key))return;
 revealedNodes.set(node,{key,part,text:part.textContent,aria:node.getAttribute('aria-label')});
 part.textContent=placeholder;
 node.setAttribute('aria-label',placeholder);
}
function protect(){
 if(!hiding&&!protect.on)return;
 const rec=records[el('detail').dataset.record],area=el('content');
 if(rec){
  const row=viewSetOf(rec);
  const markedTimes=new Map();
  if(row?.[3])for(const [at,title] of row[3]){
   const key=keyOf(row[0],at,title);
   if(marked.has(key))markedTimes.set(sceneDay(rec)+watchSeconds(at),key);
  }
  for(const b of area.querySelectorAll('.viewScenes button[data-air]')){
   const air=Number(b.dataset.air),key=markedTimes.get(air);
   shield(b,key,b,(key&&shortLabel(key).startsWith('41')?'41번째 문제 · Q.28':airText(air))+' 결과 보기');
   if(b.getAttribute('aria-pressed')==='true'&&key){
    const line=area.querySelector('.viewNow'),status=(hidden(key)?shortLabel(key):key.split('|').at(-1))+' · 방송 시각 '+airText(air);
    if(line&&line.textContent!==status)line.textContent=status;
   }
  }
 }
 for(const a of document.querySelectorAll('.bestPlay, .vodChapters a, .nativeTimes a')){
  const part=a.querySelector(a.matches('.bestPlay')?'strong':'b,span'),id=a.getAttribute('href')?.match(/\/player\/(\d+)\?change_second=(\d+)$/);
  if(!part||!id)continue;
  const title=revealedNodes.get(a)?.text??part.textContent;
  shield(a,keyOf(id[1],id[2],title),part,clockText(+id[2])+' 결과 보기');
 }
 protect.on=hiding;
}
document.addEventListener('click',e=>{
 const node=e.target.closest('a,button'),old=revealedNodes.get(node);
 if(!old||!hidden(old.key))return;
 e.preventDefault();e.stopImmediatePropagation();covered.add(old.key);protect();paint(true);
 node.focus({preventScroll:true});
},true);
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-sc-hide]'))return;
 if(!kit.save('discovery',{hide:e.target.checked}))e.target.checked=hiding;
 refresh();
});
const guard=new MutationObserver(protect);
for(const id of ['content','bestRows','results','agendaBody','pastRows'])guard.observe(el(id),{childList:true,subtree:true});
// Reviewed companion sequences. The complete event and each named mark are
// checked against the current archive before showing a channel. 24:xx is D+1.
const sequences=[
 ['2026-12-12',['버츄얼 클라스 · 먼작귀 성우 초대석','주르르·고세구 후열 롤'],[
  [0,'19:49:36','징버거와 고세구 인사','준비'],[0,'20:01:25','성우님 등장','본편'],
  [1,'23:57:01','후열 시작','후열 롤'],[1,'24:02:11','1판 시작','후열 롤']]],
 ['2026-06-03',['이터널 리턴 대회'],[
  [0,'18:34:53','연습 게임','준비'],[0,'19:26:38','1경기','본편'],
  [0,'23:40:03','후열 1경기','후열'],[0,'24:12:08','후열 2경기','후열']]],
 ['2025-02-27',['이세돌 마리오카트 대회'],[
  [0,'20:23:58','고세구만 빼고 한 연습','준비'],[0,'20:32:10','리본 로드','본편'],
  [0,'23:25:52','후열 롤 1번째 판 시작','후열'],[0,'24:05:56','후열 롤 마무리','후열']]],
 ['2024-12-10',['왁세돌 캐치 드로잉','왁세돌 후열 롤 내전'],[
  [0,'21:20:28','연습 게임','준비'],[0,'21:37:04','캐치 드로잉 다시 시작','본편'],
  [1,'23:03:40','후열 롤 준비','후열'],[1,'24:10:04','게임 종료','후열 롤']]]
];
// A neighboring marker alone is never an end. These named pairs have
// different wording in the source and have an explicit finish or result.
const limits=new Map([
 ['2026-12-12|주르르·고세구 후열 롤|1판 시작','1판 결과'],
 ['2026-12-17|주버거의 제설 게임|차고 치우기','차고 끝'],
 ['2026-12-17|주버거의 제설 게임|다리 치우기','다리 끝'],
 ['2026-12-17|와우동 오닉시아의 둥지 레이드|오닉시아','오닉시아 클리어'],
 ['2026-10-04|이세돌 vs 이세돌 · 흑막의 그림자|육면오목 시작','육면오목 결과'],
 ['2026-10-04|이세돌 vs 이세돌 · 흑막의 그림자|흑막 퀴즈쇼','퀴즈 결과'],
 ['2026-07-18|신스멀게동 허리케인 탈출|후열 배그 미라마 시작','미라마 종료'],
 ['2026-07-18|신스멀게동 허리케인 탈출|후열 배그 론도 시작','론도 종료'],
 ['2026-06-03|이터널 리턴 대회|후열 2경기','후열 2경기 종료, 비챤 1등'],
 ['2025-02-27|이세돌 마리오카트 대회|우르프 시작','우르프 결과'],
 ['2024-11-18|아이네·징버거·고세구 게임 합방 (뢴트게늄 합류)|아이스크림 가게 시작','첫 번째 게임 종료']
]);
function duration(row,time,title){
 const [date,name,,marks]=row,tag=limits.get(keyOf(date,name,title));
 const stem=title.endsWith(' 시작')?title.slice(0,-3):/^(?:\d+경기|이벤트전)$/.test(title)?title:'';
 if(!stem&&!tag||marks.filter(m=>m[1]===title).length!==1)return 0;
 const ends=marks.filter(([,label])=>tag?label===tag:label===stem+' 종료'||label===stem+' 끝');
 if(ends.length!==1)return 0;
 return Math.max(0,watchSeconds(ends[0][0])-watchSeconds(time));
}
const held=(v,at)=>!!window.WakQuality?.hold?.(v.id,at);
const usable=(v,at)=>publicVideo(v)&&Number.isSafeInteger(at)&&at>=0&&at<watchSeconds(v.length)&&!held(v,at);
function streams(r,row){
 // Keep a verified single remaining perspective if a companion was withdrawn.
 const channels=[];
 for(const [person,id] of row[2]){
  if(r.cancelled||!r.links.includes('v'+id)||!lineup(r).includes(names[person]))continue;
  const v=jointVideos(r.key).find(v=>v.id===id&&v.person===person);
  if(!publicVideo(v))continue;
  const parts=clockOf(v);
  if(parts)channels.push({v,parts});
 }
 return channels;
}
function viewsAt(channels,air,length=0){
 const links=[];
 for(const {v,parts} of channels){
  const at=secondAt(parts,air);
  if(!usable(v,at)||afterAdult(parts,air)||Math.abs(airAt(parts,at)-air)>2)continue;
  let bounded=false;
  if(length){
   const end=secondAt(parts,air+length);
   bounded=usable(v,end)&&!afterAdult(parts,air+length)&&Math.abs(end-at-length)<=2;
  }
  links.push({v,at,bounded});
 }
 return links;
}
function linksHtml(links){
 return '<div class="sc-links">'+links.map(({v,at})=>{
  const t=clockText(at),name=v.owner+jointPart(v);
  const checked=window.WakQuality?.proof?.(v.id,at,v)==='재생 확인'?' · 재생 확인':'';
  return '<a href="'+sceneLink(v,at)+'" rel="noopener noreferrer" target="_blank" aria-label="'+safe(name)+' '+t+'부터 새 창'+checked+'">'+mark(v.owner)+safe(name)+' <time>'+t+'</time>'+checked+'</a>';
 }).join('')+'</div>';
}
function fill(box,html){
 if(box.scHtml!==html){box.scHtml=html;box.innerHTML=html}
}
function sequence(){
 const detail=el('detail');
 if(!detail.open)return;
 const active=records[detail.dataset.record],set=active&&viewSetOf(active);
 const chain=set&&sequences.find(([date,names])=>date===set[0]&&names.includes(set[1]));
 let box=el('scChain');
 if(!chain||active.cancelled){box?.remove();return}
 const [day,titles,stops]=chain;
 const events=titles.map(title=>records.find(r=>r.key===day&&r.kind==='합방'&&!r.cancelled&&viewSetOf(r)?.[1]===title));
 const lines=[];
 for(const [n,time,name,type] of stops){
  const r=events[n],row=r&&viewSetOf(r);
  if(!row?.[3]?.some?.(m=>m[0]===time&&m[1]===name))continue;
  const links=viewsAt(streams(r,row),sceneDay(r)+watchSeconds(time));
  if(!links.length)continue;
  const clock=watchSeconds(time),label=(clock>=86400?'다음 날 ':'')+clockText(clock%86400);
  lines.push('<li><small>'+type+' · '+label+'</small><b>'+safe(name)+'</b>'+linksHtml(links)+'</li>');
 }
 if(lines.length<2){box?.remove();return}
 if(!box){
  box=document.createElement('details');box.id='scChain';box.className='wk-scout wk-panel';
  el('content').append(box);
 }
 fill(box,'<summary>준비부터 후열까지 · 방송 순서</summary><small>'+safe(titles.join(' → '))+' · 한국 시각</small><ol class="sc-sequence">'+lines.join('')+'</ol>');
}
// Guide selections are editorial choices, independent of the watch log.
const picks={
 school:{day:'2026-12-18',why:'입학식에서 학교와 등장인물을 한 번에 만날 수 있어요.'},
 wakchi2:{day:'2026-07-23',why:'첫 모임을 마친 멤버들이 새 아바타를 공개하는 날이에요.'}
};
function showGuide(){
 const current=currentSeries(),choice=current&&picks[current[0]];
 if(!current)return fill(guide,'<div class="sc-fold"><b>처음 보는 시리즈</b><div class="wk-row"><button type="button" data-sc-guide="school">마법학교 입문</button><button type="button" data-sc-guide="wakchi2">왁치동2 입문</button></div></div>');
 if(!choice||!archiveReady)return fill(guide,'');
 const episodes=episodesFor(current),rows=current[5].map(([day,label])=>{
  const views=episodes.find(e=>e.day===day&&e.label===label)?.views.filter(publicVideo)||[];
  return {day,label,views,done:views.some(v=>watch.items[v.id]?.state==='done')};
 });
 const complete=rows.filter(r=>r.done).length;
 const next=rows.findIndex(x=>!x.done&&x.views.length);
 const line=(row,i)=>{
  const labels=[i===0?'첫 회':'',row.day===choice.day?'편집자 추천':'',i===next?'다음으로 볼 회차':'',row.done?'시청 완료':''].filter(Boolean);
  const alt=rows.slice(i+1).find(x=>x.views.length)||rows.slice(0,i).reverse().find(x=>x.views.length);
  const link=(r,caption)=>r.views.map(v=>'<a target="_blank" rel="noopener noreferrer" href="https://vod.sooplive.com/player/'+v.id+'">'+safe(caption||v.owner+' 다시보기')+' ↗</a>').join('');
  return '<li><small>'+row.day+' · '+(i+1)+'회 '+labels.join(' · ')+'</small><b>'+safe(row.label)+'</b>'+
   (row.day===choice.day?'<p>'+choice.why+'</p>':'')+
   (row.views.length?'<div class="sc-links">'+link(row)+'</div>':'<p>이 회차는 지금 볼 수 없어요.</p>'+(alt?'<div class="sc-links">'+link(alt,'대신 보기 · '+alt.label)+'</div>':''))+'</li>';
 };
 const open=guide.querySelector('details')?.open;
 fill(guide,'<details><summary>'+safe(current[1])+' 입문 안내 · 시청 완료 '+complete+'/'+rows.length+'회</summary>'+
  '<p>'+safe(current[2])+'</p><p class="wk-muted">직접 시청 완료로 표시한 기록을 기준으로 다음 회차를 골라요.</p><ol class="sc-list">'+rows.map(line).join('')+'</ol></details>');
 if(open)guide.firstElementChild.open=true;
}
guide.addEventListener('click',e=>{
 const key=e.target.closest('[data-sc-guide]')?.dataset.scGuide;
 if(!key||!Object.hasOwn(picks,key))return;
 chooseSeries(key);showGuide();
 if(guide.firstElementChild?.tagName==='DETAILS'){
  guide.firstElementChild.open=true;
  guide.querySelector('summary').focus();
 }
});
// Fetch the same sources used by search. No duplicate chapter request and no
// repeated retries on a bad year. Older joint scenes stay lazy until opening.
const noData='일부 자료를 열지 못해 확인된 구간만 표시합니다. ';
let loading=false,incomplete=false,items=[],cache=null,count=12,showId='',last='',pending;
const query=el('scWord'),kind=el('scKind'),limit=el('scLimit');
const pageSize=12,stamp=()=>[playerYears.size,playerIds.size,[...sceneYears.entries()].join()].join('/');
const current=()=>cache?.list===videos&&cache.records===records&&cache.review===review&&cache.source===stamp();
async function prepare(){
 if(loading||!browser.open)return;
 if(current())return paint();
 loading=true;
 fill(el('scList'),'');presented=[];el('scMore').hidden=true;el('scRetry').hidden=true;
 el('scStatus').textContent='챕터와 합방 시점을 불러오고 있어요…';
 try{
  if(!archiveReady){loadArchive();await archivePending}
  const years=new Set(viewSets.filter(s=>s[3]===0).map(s=>s[0].slice(0,4)));
  for(const year of years)if(sceneYears.get(year)!=='wait')loadScenes(year);
  const scenes=new Promise(resolve=>{
   const start=Date.now();
   const check=()=>[...years].some(y=>sceneYears.get(y)==='wait')&&Date.now()-start<18000?setTimeout(check,90):resolve();
   check();
  });
  const sample=new Map(videos.filter(hasPlayer).map(v=>[v.posted.slice(0,4),v]));
  const answers=await Promise.allSettled([scenes,...[...sample.values()].map(readPlayer)]);
  incomplete=!archiveReady||answers.some(x=>x.status==='rejected')||[...years].some(year=>sceneYears.get(year)!=='done');
  indexSegments();
 }catch{cache={list:videos,records,review,source:stamp()};items=[];incomplete=true}
 finally{loading=false;paint(true)}
}
function indexSegments(){
 const data=[],seen=new Set(),already=new Set();
 for(const r of records){
  if(r.kind!=='합방'||r.cancelled)continue;
  const row=viewSetOf(r);
  if(!row?.[3]?.length||seen.has(row))continue;
  const channels=streams(r,row);
  if(!channels.length)continue;
  seen.add(row);
  const midnight=sceneDay(r),roster=new Set(row[2].map(([p])=>p));
  const aliases=r.key==='2026-12-23'&&row[1]==='고세구 퀴즈 참여'?' 고잘알':'';
  for(const [time,label] of row[3]){
   const second=watchSeconds(time),length=duration(row,time,label);
   const links=viewsAt(channels,midnight+second,length);
   if(!links.length)continue;
   for(const {v,at} of links)already.add(keyOf(v.id,at,compact(label)));
   data.push({day:r.key,number:second,key:keyOf(r.key,time,label),name:label,tag:'합방 장면',topic:row[1],aliases,links,roster,length:links.some(x=>x.bounded)?length:0,record:r.id});
  }
 }
 for(const v of videos){
  if(!publicVideo(v))continue;
  const entry=playerNode.dataset.ids?playerYears.get(v.posted.slice(0,4))?.[v.id]:playerEmbedded[v.id];
  const sets=[['방송자 챕터',entry?.[3]==='BJ'&&validPlayer(v,entry)?entry[4]:[]],['댓글 타임라인',chaptersFor(v)],['명장면',scenesOf(v)]];
  for(const [tag,points] of sets)for(const [at,name] of points){
   const id=keyOf(v.id,at,compact(name));
   if(!name||already.has(id)||!usable(v,at))continue;
   already.add(id);
   data.push({day:v.key,number:at,key:keyOf(v.id,at,name),name,topic:v.owner,tag,length:0,links:[{v,at}]});
  }
 }
 data.sort((a,b)=>b.day.localeCompare(a.day)||a.topic.localeCompare(b.topic,'ko')||a.number-b.number);
 items=data;
 cache={list:videos,records,review,source:stamp()};
}
// Scope to one original video: chapter names, not its last title, supply the
// sequence. A joint scene can be opened via any of its remaining public views.
const shortLabel=key=>key==='2026-12-17|21:34:00|41번째 문제 · Q.28 RE:WIND'?'41번째 문제 · Q.28 · 결과 가림':'결과 가림';
const displayName=x=>hidden(x.key)?shortLabel(x.key):x.name;
const asTime=n=>Math.floor(n/60)+'분'+(n%60?' '+n%60+'초':'');
const slot=x=>x.record==null?'':(x.number>=86400?'다음 날 ':'')+clockText(x.number%86400)+' · ';
function card({x,links,fallback},i){
 const visible=hidden(x.key)?'<button type="button" class="wk-btn" data-quiet data-sc-unhide="'+i+'">'+shortLabel(x.key)+' · 결과 보기</button>':'<strong class="sc-title">'+safe(x.name)+'</strong>';
 const length=x.length&&links.some(l=>l.bounded)?asTime(x.length):'길이 미확인';
 return '<li><small>'+x.day+' · '+safe(x.topic)+' · '+x.tag+'</small>'+visible+
  '<small>'+slot(x)+length+(fallback?' · 선택한 채널에 이 장면이 없어 다른 시점을 보여요.':'')+'</small>'+linksHtml(links)+'</li>';
}
let presented=[];
function paint(force=false){
 if(!browser.open||!indexMode||loading)return;
 const word=query.value.trim(),chosen=kind.value,seconds=+limit.value;
 const after=el('since').value,before=el('until').value;
 const token=JSON.stringify([word,chosen,seconds,after,before,[...selected],showId,hiding,count,covered.size]);
 if(last===token&&!force)return;
 last=token;
 const words=word.split(/\s+/).map(compact).filter(Boolean);
 const rows=[];
 for(const x of items){
  if(chosen&&x.tag!==chosen||seconds&&(!x.length||x.length>seconds))continue;
  if(!showId&&(after&&x.day<after||before&&x.day>before))continue;
  if(showId&&!x.links.some(l=>l.v.id===showId))continue;
  let links=x.links.filter(({v,at,bounded})=>(!seconds||bounded)&&usable(v,at));
  if(!links.length||showId&&!links.some(l=>l.v.id===showId))continue;
  if(words.length){
   const base=searchText([displayName(x),x.topic,x.aliases,x.day,...links.map(l=>l.v.owner)].join(' '));
   if(!words.every(w=>matches(base,w)))continue;
  }
  let fallback=false;
  if(!showId&&selected.size){
   const active=links.filter(l=>selected.has(l.v.owner));
   if(active.length)links=active;
   else if(x.roster&&[...x.roster].some(i=>selected.has(names[i])))fallback=true;
   else continue;
  }
  rows.push({x,links,fallback});
 }
 const start=line=>line.links.find(l=>l.v.id===showId).at;
 if(showId)rows.sort((a,b)=>start(a)-start(b));
 presented=rows.slice(0,count);
 fill(el('scList'),presented.map(card).join(''));
 const scoped=showId&&videos.find(v=>v.id===showId&&publicVideo(v));
 el('scStatus').textContent=(incomplete?noData:'')+(showId?(scoped?scoped.owner+' · '+scoped.key+' · 이 영상 재생 순서':'볼 수 없는 영상')+' · ':'')+
  (rows.length?rows.length+'개 구간'+(seconds?' · 종료 시각이 확인된 구간만 표시':''):'조건에 맞는 구간이 없어요.');
 el('scMore').hidden=rows.length<=count;el('scRetry').hidden=!incomplete;
}
function reset(id=''){
 showId=id;count=pageSize;query.value='';kind.value='';limit.value='0';paint(true);
}
el('scRetry').onclick=()=>{cache=null;prepare()};
el('scReset').onclick=()=>{reset();query.focus()};
el('scMore').onclick=()=>{
 const before=count;count+=pageSize;paint();
 el('scList').children[before]?.querySelector('a,button')?.focus({preventScroll:true});
};
el('scList').onclick=e=>{
 const button=e.target.closest('[data-sc-unhide]');if(!button)return;
 const pos=Number(button.dataset.scUnhide),row=presented[pos];
 if(!row)return;
 covered.add(row.x.key);protect();paint(true);
 el('scList').children[pos]?.querySelector('a,button')?.focus({preventScroll:true});
};
query.oninput=()=>{clearTimeout(pending);count=pageSize;pending=setTimeout(()=>paint(),110)};
kind.onchange=limit.onchange=()=>{count=pageSize;paint()};
browser.addEventListener('toggle',()=>{if(browser.open)prepare()});
function attach(){
 for(const tools of el('results').querySelectorAll('.videoCard .videoMore')){
  if(tools.querySelector('[data-sc-video]'))continue;
  const key=tools.querySelector('[data-watch]')?.dataset.watch;
  if(!key||!/^\d+$/.test(key))continue;
  tools.insertAdjacentHTML('beforeend','<button type="button" data-quiet data-sc-video="'+key+'">이 영상 코너 순서</button>');
 }
}
el('results').addEventListener('click',e=>{
 const id=e.target.closest('[data-sc-video]')?.dataset.scVideo;
 if(!id)return;
 browser.open=true;reset(id);prepare();browser.scrollIntoView({block:'start'});query.focus({preventScroll:true});
});
let priorWord='';
function refresh(){
 const setting=kit.read('discovery').hide===true;
 if(hiding!==setting){covered.clear();hiding=setting;protect()}
 for(const input of document.querySelectorAll('[data-sc-hide]'))if(input.checked!==setting)input.checked=setting;
 sequence();
 if(!indexMode)return;
 attach();showGuide();
 const currentWord=el('keyword').value;
 if(priorWord!==currentWord){showId='';priorWord=currentWord;query.value=currentWord;count=pageSize}
 if(browser.open&&!loading){
  if(!current())prepare();else paint();
 }
}
kit.register('discovery',{
 validate:value=>Object.keys(value).every(key=>key==='hide'&&typeof value[key]==='boolean'),
 merge:(a,b)=>({hide:!!(a.hide||b.hide)}),refresh
});
refresh();
document.documentElement.classList.remove("wk-protect");
})();
