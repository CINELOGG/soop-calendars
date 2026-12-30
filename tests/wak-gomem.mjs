import assert from 'node:assert/strict';
import {roster,collect,plan,replay,broadcast,update,due} from '../tools/wak-gomem.mjs';
assert.equal(roster.length,36);
assert.equal(new Set(roster.map(p=>p.id)).size,36);
for(const [g,n] of [['classic',20],['academy',16]])assert.equal(roster.filter(p=>p.group===g).length,n);
const now='2026-12-26 14:41',id='jey422',board=100211759;
const p={user_id:id,bbs_no:board,title_no:123,auth_no:101,reg_date:'2026-12-26 10:01:06'};
const notice=(title_name,extra={})=>plan({...p,title_name,...extra},id,board);
assert.equal(notice('오늘 저녁 8시 반 방송').at,'2026-12-26 20:30');
assert.equal(notice('12월 27일 13:10 방송').at,'2026-12-27 13:10');
assert.equal(notice('오늘 방송',{content:{content:'<p>오후 6시</p>'}}).at,'2026-12-26 18:00');
for(const title of ['오늘 8시 방송','오늘 오후 6시 방송?','오늘 20:00 방송 취소','12/29 13:00, 12/28 14:00 방송','오늘 방송 미정','19:30 방송','오늘 19:30 방송, 20:00 합방','오늘 14:20 다시보기 방송','오늘 오후 9시 방송 휴방','오늘 15:60 방송'])assert.equal(notice(title),null,title);
for(const patch of [{user_id:'fan'},{auth_no:107},{bbs_no:3}])assert.equal(notice('오늘 오후 7시 방송',patch),null);
const vod={...p,title_name:'성탄절',ucc:{grade:0,file_type:'REVIEW',thumb:'?rowKey=20261225_123'}};
assert.equal(replay(vod,id).at,'2026-12-25');
for(const patch of [{thumb:''},{grade:19},{file_type:'CLIP'}])assert.equal(replay({...vod,ucc:{...vod.ucc,...patch}},id),null);
const b={userId:id,broadNo:12,broadStart:'2026-12-25T14:00:00Z',broadTitle:'<크리스마스>',broadType:21,broadGrade:0,isPassword:false,subscriptionOnly:0};
for(const patch of [{isPassword:true},{broadGrade:19},{subscriptionOnly:1},{broadType:11}])assert.equal(broadcast({...b,...patch},id,now),null);
assert.throws(()=>broadcast({...b,userId:'fan'},id,now));
let s={rows:[]};
update(s,'live',broadcast(b,id,now),now);
update(s,'live',broadcast({...b,broadTitle:'끝',broadStart:'2026-12-26T01:00:00Z'},id,now),now);
assert.equal(s.rows[0].at,'2026-12-25 23:00');
assert.equal(s.rows[0].title,'끝');assert.equal(s.rows.length,1);
update(s,'live',null,'2026-12-26 10:00');assert.ok(s.rows[0].active);
update(s,'live',null,'2026-12-26 15:00');assert.equal(s.rows[0].active,false);assert.equal(s.rows[0].seen,now);
for(const [last,count,posts] of [['2026-12-25',24,4],['2026-12-04',8,2],['2026-11-12',4,1]]){
 const m={rows:[],last,live:'2026-12-25 23:10',posts:'2026-12-25 19:10',vod:'2026-12-25 10:10'},n={live:0,posts:0,vod:0};
 for(let i=0;i<24;i++){
  const stamp='2026-12-26 '+String(i).padStart(2,'0')+':10';
  for(const [key,ok] of Object.entries(due(m,stamp)))if(ok){m[key]=stamp;n[key]++}
 }
 assert.deepEqual(n,{live:count,posts,vod:1});
}
const state={[id]:{rows:[broadcast(b,id,now)],live:'2026-12-26 12:00'}};
const result=await collect(state,now,async url=>{
 if(url.includes('/'+id+'/'))throw Error('outage');
 if(url.includes('/board/'))return {data:[p]};
 if(url.includes('/review'))return {data:[]};
 return null;
});
assert.equal(result.live,35);assert.equal(result.failures.length,3);
assert.equal(state[id].live,'2026-12-26 12:00');assert.ok(state[id].rows[0].active);
assert.deepEqual(result.noBoard,['2ducksoo','kreaze']);
console.log('PASS 36 stations, public-only imports, calendar dates, cadence, overnight and partial failures');
const {calendar}=await import('../tools/wak-gomem.mjs');
const card=calendar(state,'시험');
assert.equal(card.people.length,36);
assert.ok(!JSON.stringify(card).includes('board'));
assert.deepEqual(Object.keys(card.people[0]),['id','name','group','last','rows']);
assert.equal(card.people.find(m=>m.id==='realdopamine').last,'2026-12-13');
console.log('PASS calendar projection');
const duplicate={rows:[]};
update(duplicate,'vod',[replay(vod,id)],now);
update(duplicate,'vod',[replay(vod,id)],now);
assert.equal(duplicate.rows.length,1);
const cancelled={rows:[]};
update(cancelled,'posts',[notice('오늘 15:00 방송')],now);
update(cancelled,'posts',[],'2026-12-26 16:10');
assert.deepEqual(cancelled.rows,[]);
const late={rows:[]};
update(late,'posts',[notice('오늘 15:00 방송')],now);
update(late,'live',broadcast({...b,broadStart:'2026-12-26T05:00:00Z'},id,now),now);
assert.deepEqual(late.rows.map(r=>r.type),['live']);
console.log('PASS reruns, withdrawn plan and early stream');
// Reported false positives and year boundaries. Omitted years may roll over, explicit ones must not.
const earlyPost={reg_date:'2026-12-17 07:00:00'};
for(const text of ['오늘 아침10시에 영화 보고 와서 방송 킬거같은데','오늘 아침10시에 영화 보고 와서 방송합니다',
 '오늘 방송은 아침10시에 영화 보고 나서 시작합니다','오늘 뱅온은 17~18시','오늘 방송 17-18시','오늘 뱅온 17시~18시',
 '오늘 오후 4시 방송을 좀늦게킬거같아요','오늘 오후 4시 영화 예매하고 방송','오늘 오후 3시 방송국 공지','오늘 방송 12-1시'])
 assert.equal(notice(text,earlyPost),null,text);
const yearEnd={reg_date:'2026-12-27 10:00:00'};
for(const title of ['오후 8시 방송합니다 1-2부','오후 8시 방송 1.5배속으로 달립니다','오후 8시 방송합니다 버전 1.2',
 '오후 8시 방송 ver.1.2','오후 8시 방송 V1.2.3','오후 8시 방송 1 - 2 부','오후 8시 방송 1.5 배속'])
 assert.equal(notice(title,yearEnd),null,title);
assert.equal(notice('오후 8시 방송합니다',{...yearEnd,content:'<p>버전 1.2</p>'}),null);
assert.equal(notice('오늘 오후 8시 방송합니다 1-2부',yearEnd)?.at,'2026-12-27 20:00');
assert.equal(notice('1월 2일 오후 8시 방송 1.5배속',yearEnd)?.at,'2027-01-02 20:00');
assert.equal(notice('1.2 배그 오후 8시 방송',yearEnd)?.at,'2027-01-02 20:00');
assert.equal(notice('1.2 오후 8시 방송 버전 1.3',yearEnd)?.at,'2027-01-02 20:00');
const december={reg_date:'2026-12-30 18:00:00'};
for(const title of ['1월 2일 오후 8시 방송합니다','1/2 뱅온은 20:00','2027년 1월 2일 방송은 오후 8시입니다','2027-01-02 20:00 뱅온'])
 assert.equal(notice(title,december)?.at,'2027-01-02 20:00',title);
for(const title of ['2026년 1월 2일 오후 8시 방송합니다','2026-01-02 20:00 방송','12월 27일 20:00 방송','3월 1일 19:30 방송','1월 32일 19:30 방송'])
 assert.equal(notice(title,december),null,title);
console.log('PASS unrelated clocks, ranges, uncertain schedules and year rollover');
// Replay the rule upgrade over a warm trial cache. Network failures must not
// erase a previous plan or advance that channel's notice timestamp.
const prior=Object.fromEntries(roster.map(m=>[m.id,{live:now,posts:now,vod:now,rows:[],rules:3}]));
const carry=prior[id],savedPlan=notice('오늘 15:00 뱅온');
carry.rows.push(savedPlan,replay(vod,id));
let down=true;
const simulated=async url=>{
 assert.ok(url.includes('/board/'),url);
 if(down&&url.includes('/'+id+'/board/119730873'))throw Error('offline');
 if(url.includes('/'+id+'/board/'+board))return {data:[
  {...p,title_name:'오늘 뱅온은 17~18시'},
  {...p,title_no:222,title_name:'오늘 19:00 방송합니다'},
  {...p,user_id:'other',title_no:333,title_name:'오늘 20:00 방송합니다'}
 ]};
 return {data:[{...p,user_id:'other'}]};
};
const revisit='2026-12-26 14:55';
const partial=await collect(prior,revisit,simulated);
assert.equal(partial.posts,33);assert.equal(partial.failures.length,1);
assert.equal(carry.posts,now);assert.equal(carry.rows[0],savedPlan);
down=false;
const verified=await collect(prior,revisit,simulated);
assert.equal(verified.posts,1);assert.equal(verified.failures.length,0);
assert.equal(carry.posts,revisit);assert.equal(carry.rules,4);
assert.deepEqual(carry.rows.map(r=>r.id),['123','222']);
assert.deepEqual(verified.candidates,[{channel:id,post:'222',at:'2026-12-26 19:00'}]);
const again=await collect(prior,revisit,simulated);
assert.equal(again.posts,0);assert.equal(again.failures.length,0);
console.log('PASS cache migration, retries and public plan references');
// A false clock may appear in a different field, or in formatted body text.
assert.equal(notice('오늘 방송 공지',{...earlyPost,content:{content:'<p>아침10시에 영화 보고 와서 방송합니다.</p>'}}),null);
assert.equal(notice('오늘 오후 4시',{...earlyPost,content:{content:'방송을 좀늦게킬거같아요'}}),null);
assert.equal(notice('오늘 뱅온은',{...earlyPost,content:{content:'17&nbsp;~&nbsp;18시'}}),null);
assert.equal(notice('1월 2일 방송',{...december,content:{content:'<b>오후 8시</b>'}})?.at,'2027-01-02 20:00');
assert.equal(notice('1월 2일 밤 8시',{...december,content:{content:'뱅온합니다.'}})?.at,'2027-01-02 20:00');
console.log('PASS clock context across title and formatted post body');
