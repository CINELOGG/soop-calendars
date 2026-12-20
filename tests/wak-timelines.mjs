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
