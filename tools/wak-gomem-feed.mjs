// Opt-in public feed. Reuse only the public parsers, never the board collector or trial cache.
import {readFileSync,existsSync,writeFileSync,unlinkSync,renameSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {roster,broadcast,replay} from './wak-gomem.mjs';
import {kst,kstMs} from './wak-kst.mjs';

export const feedPath='isegyeidol/gomem-calendar.json';
export const enabled=(env,jobs)=>env.WRITE==='true' && env.GITHUB_REF==='refs/heads/main' &&
 ['schedule','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME) && jobs.includes('live');
export function readFeed(file=feedPath){
 return existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{people:[]};
}
const recent=(stamp,now,minutes)=>stamp && kstMs(now)-kstMs(stamp)<minutes*60000;
const index=feed=>new Map(feed.people.map(p=>[p.id,p]));
async function request(url,live,deadline){
 const res=await fetch(url,{headers:{Accept:'application/json'},redirect:'error',
  signal:AbortSignal.any([deadline,AbortSignal.timeout(5500)])});
 if(!res.ok){
  const error=Error('HTTP '+res.status);
  error.retryAfter=res.headers.has('retry-after');
  throw error;
 }
 const s=await res.text();
 if(live&&!s.trim())return null;
 const data=JSON.parse(s);
 if(!data)throw Error('invalid response');
 return data;
}
// Bound the optional work even if a remote endpoint stalls. Prioritize live over VOD.
export async function sample(feed,now=kst(),get=request,deadline=AbortSignal.timeout(45000),wait=delay){
 const saved=index(feed),updates=[],failed=[];
 let stopped=false;
 for(const kind of ['live','vod']){
  const live=kind==='live',key=kind+'Checked';
  const due=roster.filter(({id})=>{
   const stamp=saved.get(id)?.[key];
   if(live)return !recent(stamp,now,24);
   return !stamp || ['10','17'].some(h=>now>=now.slice(0,11)+h+':00' && stamp<now.slice(0,11)+h+':00');
  }).sort((a,b)=>(saved.get(a.id)?.[key]||'').localeCompare(saved.get(b.id)?.[key]||''));
  // Mix stale channels with recent successes. Never change the roster or retry a denied URL.
  const queue=[];
  for(let lo=0,hi=due.length-1;lo<=hi;lo++,hi--){
   queue.push(due[lo]);
   if(lo!==hi)queue.push(due[hi]);
  }
  let denials=0;
  async function next(){
   while(queue.length&&!deadline.aborted&&!stopped){
    // A run of channel denials is not a server-wide rate limit. Slow both workers
    // until a different response arrives, including on the first (unsorted) run.
    if(denials>=3){
     try{await wait(1000,undefined,{signal:deadline})}
     catch(error){if(deadline.aborted)return;throw error}
     if(deadline.aborted||stopped||!queue.length)return;
    }
    const {id}=queue.shift();
    try{
     const url=live?'https://api-channel.sooplive.com/v1.1/channel/'+id+'/home/section/broad':
      'https://chapi.sooplive.co.kr/api/'+id+'/vods/review?page=1&per_page=20&orderby=reg_date';
     const response=await get(url,live,deadline);
     denials=0;
     let rows;
     if(live) rows=[broadcast(response,id,now)].filter(Boolean);
     else {
      if(!Array.isArray(response.data)||response.data.some(p=>!p||p.user_id!==id||!p.title_no))throw Error('vod list');
      const matches=response.data.map(p=>replay(p,id)).filter(Boolean);
      rows=[...new Map(matches.map(row=>[row.id,row])).values()];
     }
     updates.push({id,kind,now,rows});
    }catch(e){
     failed.push([id,kind]);
     if(e.message==='HTTP 429'||e.retryAfter)stopped=true;
     denials=/^HTTP (401|403)$/.test(e.message)?denials+1:0;
    }
   }
  }
  await Promise.all([next(),next()]);
  for(const m of queue)failed.push([m.id,kind]);
 }
 return {updates,failed};
}
// Apply to the latest checkout after any push conflict. Each channel and kind has its own watermark.
export function merge(feed,{updates}){
 const old=index(feed);
 const people=roster.map(({id,name,group})=>{
  const prior=old.get(id);
  const p={id,name,group,liveChecked:prior?.liveChecked||'',vodChecked:prior?.vodChecked||'',
   rows:(prior?.rows||[]).filter(r=>r.type==='vod'||r.type==='live'&&r.active===true)};
  for(const u of updates){
   if(u.id!==id||!['live','vod'].includes(u.kind))continue;
   const key=u.kind+'Checked';
   if(p[key]>=u.now)continue;
   p[key]=u.now;
   p.rows=p.rows.filter(r=>r.type!==u.kind).concat(u.rows.filter(r=>r.type===u.kind));
  }
  p.rows.sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id));
  return p;
 });
 const stamps=people.map(m=>m.liveChecked).filter(Boolean).sort();
 const latest=stamps.at(-1);
 const count=latest?stamps.filter(t=>recent(t,latest,24)).length:0;
 return {label:latest?'생방 확인 '+latest+' · '+count+'/36':'생방 확인 대기',people};
}
export function publish(batch,file=feedPath){
 if(!batch?.updates?.length)return false;
 const before=readFeed(file),after=merge(before,batch);
 if(JSON.stringify(before)===JSON.stringify(after))return false;
 const tmp=file+'.tmp-'+process.pid;
 try{
  writeFileSync(tmp,JSON.stringify(after).replaceAll('<','\\u003c')+'\n');
  renameSync(tmp,file);
 }finally{if(existsSync(tmp))unlinkSync(tmp)}
 return true;
}
