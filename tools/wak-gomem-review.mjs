// Offline review for #54. Never dispatches workflows, reads tokens or changes the calendar.
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {due,roster as current} from './wak-gomem.mjs';
// The archived rules=3 trial predates the private board exclusion.
const roster=current.map(m=>m.id==='2ducksoo'?{...m,boards:[117416023]}:m);
import {kst,kstMs} from './wak-auto.mjs';
const hour=3600000,first=kstMs('2026-12-26 15:08'),end=first+48*hour;
const valid=t=>typeof t==='string'&&Number.isFinite(kstMs(t))&&kst(kstMs(t))===t;
const ids=new Map(roster.map(m=>[m.id,m]));
const positive=n=>Number.isSafeInteger(n)&&n>0;
const legacy=new Map([
 [51907643907,'d08c4e25f7291c92b0dbb5503c700a3d3f36bbb5'],
 [51907785262,'50c30fda43a8ce873c40dd89a33a07b43bb6c587'],
 [51907967611,'b043ab08a1e16b1004990f45d5f70428bf7240eb'],
 [51908294986,'5def45efbe51dcc386489ba5d83cdaee8424c012']
]);
const workerHead='2fe150cc69bcb1ee4b0860a520ec17f9c789e6c7';
const url=(channel,post)=>'https://www.sooplive.com/station/'+channel+'/post/'+post;
export function reviewNotices(candidates,checks=[]){
 const byPost=new Map(),reviews=new Map();
 for(const {channel,post,at} of candidates){
  if(!ids.get(channel)?.boards.length||!/^[1-9]\d*$/.test(post)||!valid(at))throw Error('Invalid notice candidate');
  const key=String(post),old=byPost.get(key);
  if(!old)byPost.set(key,{channel,post:key,at,source:url(channel,key)});
  else if(old.channel!==channel||old.at!==at)old.conflict=true
 }
 for(const check of checks){
  const row=byPost.get(String(check.post));
  if(!row||row.source!==check.source||!valid(check.observed)||check.author!==row.channel||check.ambiguous)continue;
  const prior=reviews.get(row.post);
  if(prior&&prior!==check.observed)row.conflict=true;
  reviews.set(row.post,check.observed);
 }
 const rows=[...byPost.values()].map(row=>{
  const observed=reviews.get(row.post);
  return {...row,observed,status:row.conflict?'review':!observed?'unchecked':observed===row.at?'match':'error'}
 });
 const errors=rows.filter(r=>r.status==='error').length,verified=errors+rows.filter(r=>r.status==='match').length;
 return {unique:rows.length,verified,errors,remaining:Math.max(0,20-verified),
  thresholdMet:verified>=20&&errors<=1&&!rows.some(r=>r.conflict),rows}
}
function proof(row){
 const {run,attempt,artifact,sha,event,report:r,state:s,conclusion}=row;
 if(!positive(run)||!positive(attempt)||!positive(artifact))return 'missing-evidence';
 if(legacy.has(run)?legacy.get(run)!==sha:event!=='workflow_dispatch'||sha!==workerHead)return 'unverified-source';
 if(conclusion!=='success')return 'unsuccessful';
 if(!r||!s)return 'missing-evidence';
 if(r.rules!==3||!valid(r.now)||!valid(r.finished)||r.finished<r.now||
    !Array.isArray(r.failures)||!Array.isArray(r.candidates)||r.candidates.length!==r.accepted||
    !Array.isArray(r.noBoard)||r.noBoard.join()!==roster.filter(m=>!m.boards.length).map(m=>m.id).join())return 'invalid-report';
 if(Object.keys(s).length!==ids.size||roster.some(({id})=>!Array.isArray(s[id]?.rows)))return 'incomplete-state';
 const rows=Object.values(s).flatMap(m=>m.rows);
 if(rows.filter(x=>x.type==='vod').length!==r.videos||rows.filter(x=>x.active).length!==r.active||
    rows.filter(x=>x.type==='plan').length!==r.plans)return 'inconsistent-state';
 for(const job of ['live','posts','vod']){
  if(!Number.isInteger(r[job])||r[job]<0||r[job]>roster.filter(m=>s[m.id][job]===r.now).length)return 'inconsistent-checks';
 }
 return null
}
export function reviewTrial(runs,asOf=kst(),checks=[]){
 if(!valid(asOf))throw Error('Expected KST YYYY-MM-DD HH:mm');
 const until=kstMs(asOf),slots=Array.from({length:48},(_,i)=>({expected:kst(first+i*hour),attempts:[]}));
 const seen=new Set(),files=new Set(),candidates=[],excluded=[],pending=new Map(),recovered=[],overnight=new Set(),returned=new Set();
 const liveDays=new Set(),vodDays=new Set();
 const channels=Object.fromEntries(roster.map(m=>[m.id,{checked:0,skipped:0,missed:0}]));
 const time=x=>x.report?.now||x.at;
 let previous,baseline,latest;
 for(const x of runs.slice().sort((a,b)=>String(time(a)).localeCompare(String(time(b))))){
  const at=time(x),id=x.run+'/'+x.attempt;
  if(!valid(at))throw Error('Invalid time for '+id);
  const ms=kstMs(at),slot=slots[Math.floor(ms/hour)-Math.floor(first/hour)];
  if(!slot||ms<first||ms>=end||ms>until){excluded.push(id);continue}
  if(seen.has(id)||x.artifact&&files.has(x.artifact))throw Error('Repeated evidence '+id);
  seen.add(id);if(x.artifact)files.add(x.artifact);
  const issue=proof(x),item={id,artifact:x.artifact,at,issue,skipped:0,missing:[],failures:[]};
  slot.attempts.push(item);
  if(issue)continue;
  const {report:r,state}=x;
  item.checked={live:r.live,posts:r.posts,vod:r.vod};
  candidates.push(...r.candidates);
  item.failures=r.failures;
  for(const [channel,kind] of r.failures)pending.set(channel+'/'+kind,at);
  for(const {id:channel,boards} of roster){
   const now=state[channel],prev=previous?.[channel],stats=channels[channel];
   const jobs=prev?due(prev,at):null;
   if(jobs&&prev.rules!==r.rules)jobs.posts=true;
   if(now.live===at)stats.checked++;
   else if(jobs&&!jobs.live){stats.skipped++;item.skipped++}
   for(const kind of ['live','posts','vod']){
    if(kind==='posts'&&!boards.length)continue;
    const key=channel+'/'+kind;
    if(now[kind]===at&&pending.has(key)&&pending.get(key)<at){
     recovered.push({key,failed:pending.get(key),recovered:at});pending.delete(key)
    }
    if(jobs?.[kind]&&now[kind]!==at){
     if(kind==='live')stats.missed++;
     item.missing.push(key)
    }
   }
   for(const row of now.rows){
    if(row.type==='vod')vodDays.add(channel+'/'+row.at.slice(0,10));
    if(row.type!=='live')continue;
    if(!row.active&&valid(now.vod)&&now.vod>row.seen)liveDays.add(channel+'/'+row.at.slice(0,10));
    if(row.seen?.slice(0,10)>row.at.slice(0,10))overnight.add(channel+'/'+row.id);
    const last=prev&&[prev.last,prev.observed].filter(Boolean).sort().at(-1);
    if(last&&row.seen===at&&kstMs(row.at)-kstMs(last+' 00:00')>30*24*hour&&!prev.rows.some(p=>p.id===row.id))returned.add(channel+'/'+row.id)
   }
  }
  if(item.missing.length||r.failures.length)item.issue='partial';
  else if(!r.live&&!r.posts&&!r.vod)item.issue='cache-only';
  if(!baseline)baseline=r.now;
  latest=r;previous=state
 }
 for(const slot of slots){
  const ok=slot.attempts.findIndex(a=>!a.issue);
  slot.status=ok>0?'recovered':ok===0?'success':slot.attempts.length?'check':
   kstMs(slot.expected)>until?'future':until<Math.min(end,Math.floor(kstMs(slot.expected)/hour)*hour+hour)?'pending':'missing'
 }
 const count=status=>slots.filter(s=>s.status===status).length;
 return {asOf,completeWindow:until>=end,baseline,latest:latest?.now,
  counts:Object.fromEntries(['success','recovered','check','missing','pending','future'].map(s=>[s,count(s)])),
  repeatedSlots:slots.filter(s=>s.attempts.length>1).map(s=>s.expected),excluded,slots,channels,
  recovered,unresolved:Object.fromEntries(pending),overnight:[...overnight],returned:[...returned],
  checkReplayDays:[...liveDays].filter(key=>!vodDays.has(key)),
  videosInState:latest?.videos,notices:reviewNotices(candidates,checks)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];
 if(!dir)throw Error('Usage: node tools/wak-gomem-review.mjs <evidence-directory>');
 const read=(...parts)=>JSON.parse(readFileSync(join(dir,...parts),'utf8'));
 const {runs,asOf,checks}=read('manifest.json');
 const result=reviewTrial(runs.map(x=>{
  if(!positive(x.artifact))return x;
  const folder=String(x.artifact);
  if(!['report.json','state.json'].every(file=>existsSync(join(dir,folder,file))))return {...x,report:null,state:null};
  return {...x,report:read(folder,'report.json'),state:read(folder,'state.json')}
 }),asOf,checks);
 console.log(JSON.stringify(result,null,2))
}
