// No network or production files. Exercise the same path as the scheduled update.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {enabled,sample,merge,publish,readFeed} from '../tools/wak-gomem-feed.mjs';
const env={WRITE:'true',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'workflow_dispatch'};
for(const change of [{WRITE:'false'},{GITHUB_REF:'refs/heads/wak-stage22-gomem'},{GITHUB_EVENT_NAME:'pull_request'}])
 assert.equal(enabled({...env,...change},['live']),false);
assert.ok(enabled(env,['live'])&&enabled({...env,GITHUB_EVENT_NAME:'schedule'},['live']));
assert.equal(enabled(env,['vods']),false);
const now='2026-12-30 23:25',calls=[];
const mock=async(url,live)=>{
 calls.push(url);
 if(!live){
  const id=url.split('/api/')[1].split('/')[0];
  const v={user_id:id,title_no:13,title_name:'<공개>',auth_no:101,reg_date:'2026-12-30 17:00:00',
   ucc:{file_type:'REVIEW',grade:0,thumb:'?rowKey=20261229_00'}};
  return {data:[v,v,{...v,auth_no:107,title_no:14},{...v,title_no:15,ucc:{...v.ucc,paid_ppv:1}}]};
 }
 const id=url.split('/channel/')[1].split('/')[0];
 return {userId:id,broadNo:11,broadTitle:'생방',broadStart:'2026-12-29T14:30:00Z',
  broadType:21,broadGrade:0,subscriptionOnly:0,isPassword:id==='jey422'};
};
const empty={people:[]},first=await sample(empty,now,mock),feed=merge(empty,first);
assert.equal(first.failed.length,0);assert.equal(calls.length,72);assert.equal(feed.people.length,36);
assert.ok(calls.every(u=>u.includes('/home/section/broad')||u.includes('/vods/review?')));
assert.equal(feed.people[0].rows.length,1);
for(const id of ['2ducksoo','kreaze']){
 const p=feed.people.find(m=>m.id===id);
 assert.equal(p.rows.length,2);assert.equal(p.rows[0].at,'2026-12-29 23:30');
 assert.equal(p.rows[1].at,'2026-12-29');
}
assert.doesNotMatch(JSON.stringify(feed),/board|plan|auth_no|thumb|paid_ppv/);
assert.equal((await sample(feed,'2026-12-30 23:37',mock)).updates.length,0);
const late=await sample(feed,'2026-12-31 00:07',async url=>{
 if(url.includes('/kreaze/')) throw Error('timeout');
 return null;
});
assert.equal(late.failed.length,1);assert.equal(late.updates.length,35);
const next=merge(feed,late);
assert.equal(next.people.find(m=>m.id==='kreaze').liveChecked,now);
assert.equal(next.people.flatMap(p=>p.rows).filter(r=>r.active).length,1);
assert.deepEqual(merge(next,first),next);
// Repeat the oldest-first schedule for 24 hours. Denied IDs must never starve other channels.
for(const blocked of [['kreaze'],['kreaze','2ducksoo']]){
 let snapshot=empty;
 for(let i=0;i<48;i++){
  const time='2026-12-31 '+String(i>>1).padStart(2,'0')+':'+(i%2?'55':'25');
  const batch=await sample(snapshot,time,async(url,live)=>{
   if(url.includes('/kreaze/'))throw Error('HTTP 403');
   if(blocked.length===2&&url.includes('/2ducksoo/'))throw Error('HTTP 401');
   return live?null:{data:[]};
  });
  assert.ok(batch.failed.every(([id])=>blocked.includes(id)));
  snapshot=merge(snapshot,batch);
  const vod=i<20?'00:25':i<34?'10:25':'17:25';
  for(const p of snapshot.people){
   const skip=blocked.includes(p.id);
   assert.equal(p.liveChecked,skip?'':time);
   assert.equal(p.vodChecked,skip?'':'2026-12-31 '+vod);
  }
 }
 console.log('PASS 48 rounds, denied',blocked.join(','),'remaining live and VOD',36-blocked.length);
}
for(const [code,max] of [[429,2],[403,4]]){
 let count=0;
 const burst=await sample(empty,now,async()=>{count++;throw Error('HTTP '+code)});
 assert.ok(count>=max-1&&count<=max); // up to one other request already in flight
 assert.equal(burst.failed.length,72);
 assert.deepEqual(burst.updates,[]);
}
let n=0;
const intermittent=await sample(empty,now,async(_,live)=>{
 if(++n%3)throw Error('HTTP 401');
 return live?null:{data:[]};
});
assert.equal(n,72);
assert.equal(intermittent.updates.length,24);
const capped=await sample(next,'2026-12-31 10:25',async()=>{throw Error('HTTP 429')});
assert.equal(capped.failed.length,72);assert.deepEqual(merge(next,capped),next);
const publicOnly=await sample(next,'2026-12-31 10:25',async (_,live)=>live?null:{data:[]});
assert.equal(merge(next,publicOnly).people.flatMap(p=>p.rows).length,0);
const dir=mkdtempSync(join(tmpdir(),'gomem-')),file=join(dir,'snapshot.json');
try{
 assert.ok(publish(first,file));assert.deepEqual(readFeed(file),feed);
 assert.ok(!publish(first,file));assert.ok(!publish(capped,file));
 assert.doesNotMatch(readFileSync(file,'utf8'),/</);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('PASS main-only, 36 live + 36 replay, no boards, owner/privacy, failures, midnight, atomic retry, withdrawals');
// Run the actual CLI against a temporary checkout with fetch replaced, including the main-only gate.
const {execFileSync}=await import('node:child_process');
const {cpSync,writeFileSync}=await import('node:fs');
const cwd=mkdtempSync(join(tmpdir(),'wak-cli-'));
try{
 for(const file of ['tools','isegyeidol','live.json'])cpSync(file,join(cwd,file),{recursive:true});
 writeFileSync(join(cwd,'offline.mjs'),`globalThis.fetch=async url=>new Response(url.includes('/home/section/broad')?'':JSON.stringify({data:[]}));`);
 const run=(args,extra={})=>execFileSync(process.execPath,['--import','./offline.mjs','tools/wak-auto.mjs',...args],
  {cwd,timeout:20000,encoding:'utf8',env:{...env,...extra}});
 const collect=()=>JSON.parse(readFileSync(join(cwd,'batch.json')));
 run(['collect','live','batch.json'],{WRITE:'false'});
 assert.ok(!collect().gomem);
 run(['collect','live','batch.json']);
 assert.equal(collect().gomem.updates.length,72);
 assert.equal(collect().live.stations.length,7);
 assert.match(run(['apply','batch.json']),/CF-Pages-Skip.*고멤/);
 assert.equal(readFeed(join(cwd,'isegyeidol/gomem-calendar.json')).people.filter(p=>p.liveChecked).length,36);
 assert.equal(run(['apply','batch.json']).trim(),'');
 console.log('PASS isolated CLI collect/apply, write gate, independent 7 + 36, idempotence');
}finally{rmSync(cwd,{recursive:true,force:true})}
