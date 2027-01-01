import {strict as assert} from 'node:assert';
import {findSections,inspect,eligible} from '../tools/wak-timelines.mjs';
const text='===💚챤이봤💚===\n00:48:27 첫 영상\n00:55:16 오늘 옵치 내전 정보\n===🎮오버워치🎮===\n(w. 게스트)\n00:58:10 접속\n===💚챤이봤💚===\n06:13:02 마지막 영상';
const expected=[[2907,'챤이봤'],[3490,'오버워치'],[22382,'챤이봤']];
assert.deepEqual(findSections(text,6,23112),expected);
assert.deepEqual(findSections(text,6,3490),expected.slice(0,1));
assert.deepEqual(findSections(text,5,23112),expected.slice(1,2));
assert.deepEqual(findSections('00:21 내일 오버워치\n00:22 └ 숲취해소\n01:01 릴이봤 좋았다\n2:70:00 오버워치',3,8000),[]);
assert.deepEqual(findSections('---릴이봤---<br>00:07:03 영상<br>---레이튼 교수 1장---<br>00:49:57 영상',3,5500),[[423,'릴이봤'],[2997,'레이튼 교수 1장']]);
assert.deepEqual(findSections('00:07:03 ▼ 고이봤 | 영상\n00:08:00 다음',5,5500),[[423,'고이봤']]);
for(const label of ['후열 노래뱅','주래뱅','🎤 노래 연습','노래 부르기','J-POP 노래방','노래 한 곡','흥얼뱅','싱크룸 듀엣 노래']){
 assert.deepEqual(findSections('00:01 시작\n00:20 '+label,3,80),[[20,'노래 방송']],label)
}
for(const label of ['노래방송출','노래 맞히기','노래를 부르기 받습니다','노래 듣기','노래방 후기','내일 노래뱅','노래방에서 나옴','노래 추천','노래방 끝','흥얼뱅 공지','라디오 감상']){
 assert.deepEqual(findSections('00:01 시작\n00:20 '+label,3,80),[],label)
}
assert.deepEqual(findSections('🎤 00:03 시작\n=== 🎶 후열 노래방 ===\n🎤 00:22 첫 번째 곡',3,80),[[22,'노래 방송']]);
assert.deepEqual(findSections('00:05 노래방',3,80),[]);
const row=[6,'100','2026-12-19','방송','6:25:12',0,'버추얼'];
const page='<script id="vodData">'+JSON.stringify([row])+'</script><script id="reviewData">{"vod":{"101":{"status":"private"}},"sources":{}}</script>';
assert.deepEqual(eligible(page,[[6,'101',row[2],'방송','1:00',0],[3,'102',row[2],'방송','1:00',1]]),[row]);
const parent={title_no:'100',p_comment_no:'77',user_id:'u',comment:'타임라인',c_comment_cnt:2,station_no:1,bbs_no:2};
const fixture=async(url,id,p)=>{
 assert.equal(id,'100');
 if(p.szAction){
  assert.equal(p.szAction,'get_reply');
  return {CHANNEL:{TOTAL_CNT:30,DATA:{list_data:[{...parent,comment:text},{...parent,user_id:'other',comment:'00:00 오버워치\n00:01 설명'}]}}}
 }
 if(p.nPageNo===2)assert.equal(p.nLastParentCommentNo,'76');
 return {result:1,data:{writer_id:'viichan6',title:'방송',has_more:p.nPageNo===1,list:p.nPageNo===1?[{...parent,p_comment_no:'76',comment:'안녕하세요'}]:[parent]}}
};
assert.deepEqual(await inspect(row,fixture),expected.map(x=>[...x,'77']));
await assert.rejects(()=>inspect([5,...row.slice(1)],fixture),/check-source/);
console.log('PASS public timelines, section boundaries, ownership, pagination, same-author replies and withdrawal');

import {merge} from '../tools/merge-timelines.mjs';
const base=page+'\nconst replayChapters={};';
const rec={person:6,id:'100',posted:row[2],length:row[4],checked:1,sections:expected.map(x=>[...x,'77'])};
const merged=merge(base,[],[rec]);
assert.deepEqual(merged.result['100'][3],rec.sections);
assert.equal(merge(merged.html,[],[rec,rec]).html,merged.html);
for(const stale of [{person:1},{posted:'2020-01-01'},{id:'99'},{length:'11:11'}])
 assert.equal(merge(base,[],[{...rec,...stale}]).summary.checked,0);
for(const patch of [{id:'101'},{status:'deleted'},{status:'private'},{length:'00:30:00'},{locked:1}]){
 const changed=merged.html.replace('"101":{"status":"private"}','"100":'+JSON.stringify(patch));
 assert.equal(merge(changed,[],[rec]).summary.videos,0);
}
const bad=[[1,'릴이봤','1'],[3,'</script>','3'],[-1,'챤이봤','4'],[23112,'챤이봤','1'],[7,'오버워치','x'],[0,'챤이봤','5'],[0,'챤이봤','6'],[30,'챤이봤','2'],[30,'오버워치','2']];
assert.deepEqual(merge(base,[],[{...rec,sections:bad}]).result['100'][3],[[0,'챤이봤','5']]);
assert.equal(merge(merged.html,[],[{...rec,sections:[]}]).html,merged.html);
console.log('PASS checkpoint merge, repeated times, metadata changes, collisions and eligibility');

import {findGuests,chapterTitles} from '../tools/wak-timelines.mjs';
const told=line=>findGuests('00:00:00 시작\n'+line,5);
assert.deepEqual(told('01:00:00 퀴즈쇼 (w. 징버거님, 비챤님, 쿠빈님)'),[2,6]);
assert.deepEqual(told('01:00:00 게임 w.왁굳🐵 세구'),[0],'the owner is not a guest');
for(const line of ['01:00:00 사진 (w. 아이네(등신대))','01:00:00 내일 합방 (w. 릴파)','01:00:00 오뱅송 (w. 우왁굳)','- 24(월) 합방 (w. 릴파)','01:00:00 15일은 상담 (w. 릴파)','01:00:00 뱅종 / 낼 게임 (w. 릴파)','01:00:00 디코 ON (w. 릴파)','01:00:00 🎤 잔소리 (w. 릴파)','01:00:00 애니 같이보기 (w. 릴파)','01:00:00 릴파 노래 듣기','01:00:00 www.릴파','01:00:00 w. 릴파팬'])assert.deepEqual(told(line),[],line);
assert.deepEqual(findGuests('합방 (w. 릴파)',5),[],'not a timeline');
const guests=new Set();
await inspect(row,async(url,id,p)=>p.szAction?{CHANNEL:{TOTAL_CNT:0,DATA:{list_data:[]}}}:{result:1,data:{writer_id:'viichan6',title:'방송',has_more:false,list:[{...parent,c_comment_cnt:0,comment:'00:00 시작\n00:05 게임 (w. 릴파)'}]}},guests);
assert.deepEqual([...guests],[3]);
const chapters={result:1,data_type:'TITLE_HISTORY',data:[{title:'퀴즈 (w. 릴파)'},{title:null}],data_ai:[{title:'비챤과 합방'}]};
assert.deepEqual(await chapterTitles('100',async()=>chapters),['퀴즈 (w. 릴파)'],'AI chapters are not read');
await assert.rejects(()=>chapterTitles('100',async()=>({...chapters,result:0})),/check-chapters/);
console.log('PASS members named in timeline comments');
