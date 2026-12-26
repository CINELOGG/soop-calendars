// No network, no writes. The online collector receives only local fixture responses.
import assert from 'node:assert/strict';
import {collect,fetchEvidence,reconcile,review} from '../tools/wak-candidates.mjs';
import {merge} from '../tools/merge-timelines.mjs';

const row=[6,'100','2026-12-21','방송','1:00:00',0,'버추얼',null,'2026-12-20'];
const post={user_id:'viichan6',title_no:100,title_name:'방송 (w. 릴파)',auth_no:101,
 reg_date:'2026-12-21 00:30:00',ucc:{file_type:'REVIEW',total_file_duration:3600000}};
const chapter=(t,title)=>({time_sec:t,time_stamp:'0:'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'),title});
const data=[chapter(0,'시작'),chapter(58,'오버워치'),chapter(120,'영상 (w. 릴파) 미등록 문구'),chapter(3600,'끝')];
const player={result:1,data_type:'BJ',data,data_cnt:data.length,data_ai:[chapter(121,'비공개 서술'),chapter(540,'별도 AI 시각')]};
const comments={result:1,data:{writer_id:'viichan6',title:'방송',has_more:false,list:[
 {title_no:100,p_comment_no:'812',user_id:'private-handle',comment:'00:59 챤이봤\n01:00 챤이봤\n02:00 댓글 원문 (w. 릴파)'}]}};
const fixture=async url=>url.includes('/title/')?post:url.includes('ChapterList')?player:comments;
const video=await fetchEvidence(row,fixture);
assert.equal(video.day,'2026-12-20');
assert.deepEqual(video.guests,[[3],[3],[3]]);
for(const patch of [{auth_no:107},{title_no:'200'},{user_id:'wrong'},{ucc:{...post.ucc,total_file_duration:3601000}}])
 await assert.rejects(()=>fetchEvidence(row,async()=>({...post,...patch})),/metadata/);
await assert.rejects(()=>fetchEvidence(row,async url=>url.includes('comment')?{result:0}:fixture(url)),/check-source/);
const since='2026-12-20',input={since,online:true,videos:[video,video],failed:[],published:{
 'best:100:130':{id:'100',time:130,name:'기존',kind:0},'scene:day':{ids:['100','99'],title:'기존 합방'}}};
const first=reconcile(input),key='point:100:59',other='point:100:120';
assert.equal(first.changes.added.length,3);
assert.deepEqual(first.queue.items[key].data.flags,['name-conflict','close-markers']);
assert.deepEqual(first.queue.items[other].data.flags,['existing-best','needs-playback']);
assert.equal(first.queue.items[other].data.url,'https://vod.sooplive.com/player/100?change_second=120');
assert.equal(first.queue.items['joint:100'].decision,'hold');
assert.doesNotMatch(JSON.stringify(first.queue),/private-handle|댓글 원문|미등록 문구|비공개 서술|별도 AI 시각/);
assert.deepEqual(first.queue.items[other].data.items.map(p=>p.source),['BJ','AI']);
assert.equal(Object.hasOwn(first.queue.items,'point:100:540'),false);
review(first.queue,key,'mismatch');
assert.throws(()=>review(first.queue,key,'free text'));
const second=reconcile(input,first.queue);
assert.deepEqual(second.queue,first.queue);
assert.deepEqual(second.changes.added,[]);
assert.deepEqual(second.changes.changed,[]);
assert.throws(()=>reconcile({...input,online:false},first.queue));
const changed=structuredClone(input);
changed.videos[0].points.find(p=>p.time===59).ref='900';
delete changed.published['scene:day'];
changed.published['best:100:130'].name='수정';
const next=reconcile(changed,first.queue);
assert.deepEqual(next.changes.changed.sort(),['joint:100',key,other].sort());
assert.equal(next.queue.items[key].decision,'hold');
assert.equal(next.queue.items['scene:day'].missing,'published-missing');
assert.deepEqual(next.queue.items['best:100:130'].data.flags,['published-changed']);
assert.deepEqual(reconcile(changed,next.queue).queue,next.queue);
const outage=reconcile({...input,videos:[],failed:[{id:'100',reason:'unavailable'}]},first.queue);
assert.equal(outage.queue.items[key].missing,'check-failed');
assert.equal(outage.queue.items[key].decision,'hold');
assert.throws(()=>review(outage.queue,key,'verified'));
assert.equal(reconcile(input,outage.queue).queue.items[key].missing,null);
const loss=reconcile({...input,videos:[]},first.queue);
assert.equal(loss.queue.items[key].missing,'source-missing');
assert.deepEqual(reconcile({...input,videos:[]},loss.queue).queue,loss.queue);

// Collapse only adjacent seconds from exactly the same heading and source.
const base='<script id="vodData">'+JSON.stringify([row])+'</script><script id="reviewData">{"vod":{},"sources":{}}</script>\nconst replayChapters={};';
const sections=[[60,'챤이봤','10'],[61,'챤이봤','10'],[62,'챤이봤','10'],[63,'챤이봤','11'],[64,'오버워치','11']];
const records=[{person:6,id:'100',posted:row[2],length:row[4],checked:1,sections}];
const merged=merge(base,[],records);
assert.deepEqual(merged.result['100'][3],sections.filter(([t])=>t!==61));
assert.equal(merge(merged.html,[],records).html,merged.html);

// The current repository is also checked. Counts may grow with new broadcasts.
const source=await collect('2026-12-17'),snapshot=reconcile(source);
assert.ok(snapshot.queue.coverage.public>0);
assert.deepEqual(reconcile(source,snapshot.queue).queue,snapshot.queue);
assert.ok(source.videos.every(v=>v.points.every(p=>p.time>0&&p.time<v.length.split(':').reduce((n,x)=>n*60+Number(x),0))));
console.log('PASS candidate collection, privacy, conflicts, withdrawals, review, idempotence and timeline deduplication');
