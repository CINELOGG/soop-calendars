// Stage 35. Private, review-only queue. Nothing here edits the calendar or publishes a scene.
// node tools/wak-candidates.mjs scan ../review.json 2026-12-17 [--online]
// node tools/wak-candidates.mjs review ../review.json point:215607159:3767 mismatch
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve,relative,isAbsolute} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {block,members,readReplay,chapterPeople} from './wak-auto.mjs';
import {eligible,registerGames,validLabel,inspect} from './wak-timelines.mjs';
import {normalise,matches} from './wak-player.mjs';
import {viewSets} from './wak-clock.mjs';

const read=file=>readFileSync(file,'utf8');
const parse=file=>JSON.parse(read(file));
const seconds=s=>s.split(':').reduce((a,n)=>60*a+Number(n),0);
const fingerprint=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const unique=list=>[...new Set(list)].sort();
const near=(a,b)=>Math.abs(a-b)<=15;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validDate=s=>/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;

// No raw chapter titles, AI narratives, comment text, handles or user IDs enter the queue.
// A public chapter outside the known vocabulary is represented by a change fingerprint.
function evidence(row,chapter,sections,cast){
 const [person,id,posted,,length,,,,started]=row,points=[];
 const push=(time,source,label,ref)=>{
  if(Number.isSafeInteger(time)&&time>0&&time<seconds(length))
   points.push({time,source,label:validLabel(label,person)?label:null,ref})
 };
 for(const [t,name,ref] of sections)
  if(validLabel(name,person)&&typeof ref==='string'&&/^\d+$/.test(ref))push(t,'timeline',name,ref);
 if(chapter&&matches(row,chapter)){
  for(const [t,name] of chapter[4])if(name)push(t,chapter[3],name,fingerprint(name));
  // AI times can corroborate an existing marker, never propose or name one by themselves.
  const cues=points.slice();
  for(const t of chapter[5])if(cues.some(p=>near(p.time,t)))push(t,'AI','',null)
 }
 const guests=cast.map(group=>unique(group.filter(i=>Number.isInteger(i)&&members[i]&&i!==person)));
 return {id,person,posted,day:started||posted,length,guests,points,
  chapters:!!chapter&&matches(row,chapter),timeline:sections.length>0}
}

function client(){
 let stopped=false;
 return async(url,id,params)=>{
  if(stopped)throw Error('paused');
  await wait(850);
  const response=await fetch(url,{method:params?'POST':'GET',body:params&&new URLSearchParams(params),
   headers:{Referer:'https://vod.sooplive.com/player/'+id,Origin:'https://vod.sooplive.com'},signal:AbortSignal.timeout(25000)});
  if([401,403,429].includes(response.status))stopped=true;
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json()
 }
}
// Recheck identity, access, duration and start date before using fresh metadata.
// A failed request cannot serve as evidence that a published scene has disappeared.
export async function fetchEvidence(row,request){
 const [person,id]=row;
 const post=await request('https://chapi.sooplive.co.kr/api/'+members[person].id+'/title/'+id,id);
 const now=readReplay(post,person);
 if(!now||now[5]!==0||![1,2,4,8].every(i=>now[i]===row[i]))throw Error('metadata');
 const reply=await request('https://stbbs.sooplive.com/api/chapter/Controllers/ChapterListController.php?nTitleNo='+id+'&szFileType=REVIEW',id);
 const player=normalise(row,reply),guests=new Set();
 const sections=await inspect(row,request,guests);
 return evidence(row,player,sections,[chapterPeople([now[3]],person),[...guests],chapterPeople(reply.data.map(c=>c?.title).filter(t=>typeof t==='string'),person)])
}

export async function collect(since,online=false){
 if(!validDate(since))throw Error('Use YYYY-MM-DD');
 const html=read('isegyeidol/index.html'),archive=parse('isegyeidol/waktaverse-history.json');
 const rows=eligible(html,archive),selected=rows.filter(row=>row[2]>=since);
 registerGames(rows);
 const comments=JSON.parse(html.match(/const replayChapters=(\{[\s\S]*?\});/)[1]);
 const cast=block(html,'guestData'),best=block(html,'bestData'),groups=viewSets(html);
 const sources=new Map(),videos=[],failed=[],request=client();
 for(const row of selected){
  const [person,id,posted,,length,,,,started]=row;
  if(online){
   try{videos.push(await fetchEvidence(row,request))}
   catch(error){failed.push({id,reason:error.message==='metadata'?'metadata':'unavailable'})}
  }else{
   const year=posted.slice(0,4),file='isegyeidol/chapters/'+year+'.json';
   if(!sources.has(year))sources.set(year,existsSync(file)?parse(file):{});
   const entry=comments[id],guests=cast[id],player=sources.get(year)[id];
   const sections=entry&&entry[0]===person&&entry[1]===posted&&entry[2]===length?entry[3]:[];
   const people=guests&&guests[0]===person&&guests[1]===(started||posted)?guests.slice(2,5):[];
   videos.push(evidence(row,player,sections,people))
  }
 }
 const ids=new Set(selected.map(r=>r[1])),published={};
 for(const [id,[length,...points]] of Object.entries(best))if(ids.has(id))
  for(const [time,name,kind] of points)published['best:'+id+':'+time]={id,time,length,kind,name};
 for(const [day,name,views,points] of groups)if(views.some(([,id])=>ids.has(id)))
  for(const [time,title] of points||[])published['scene:'+day+':'+fingerprint(name)+':'+time]={day,name,time,title,ids:views.map(v=>v[1])};
 return {since,online,videos,failed,published}
}

function suggest(v,linked,best){
 const {id,person,posted,day,length,points,guests}=v;
 const meta={id,person,posted,day,length},out={},url='https://vod.sooplive.com/player/'+id;
 const people=unique(guests.flat());
 if(people.length){
  out['joint:'+id]={...meta,kind:'joint',url,people,guests,flags:linked.has(id)?['linked-replay']:[]}
 }
 const groups=[];
 for(const p of points.toSorted((a,b)=>a.time-b.time||a.source.localeCompare(b.source)||String(a.ref).localeCompare(String(b.ref)))){
  if(!groups.length||!near(groups.at(-1)[0].time,p.time))groups.push([]);
  if(!groups.at(-1).some(x=>equal(x,p)))groups.at(-1).push(p)
 }
 for(const items of groups){
  const main=items.find(p=>p.source==='timeline')||items.find(p=>p.source!=='AI');
  if(!main)continue;
  const time=main.time,flags=[];
  const names=unique(items.map(p=>p.label).filter(Boolean));
  const duplicates=(best.get(id)||[]).filter(p=>near(time,p.time));
  if(duplicates.length)flags.push('existing-best');
  if(names.length>1)flags.push('name-conflict');
  if(items.filter(p=>p.source==='timeline').length>1)flags.push('close-markers');
  if(!items.some(p=>p.source==='timeline')||!items.some(p=>p.source==='BJ'))flags.push('needs-playback');
  out['point:'+id+':'+time]={...meta,kind:'point',url:url+'?change_second='+time,time,names,items,duplicates,flags}
 }
 return out
}

const outcomes=['verified','duplicate','mismatch','hold','dismissed'];
export function review(queue,key,decision){
 const item=queue.items[key];
 if(!item||!outcomes.includes(decision))throw Error('Choose an existing key and '+outcomes.join('|'));
 if(decision==='verified'&&item.missing)throw Error('Cannot verify missing evidence');
 item.decision=decision;
 return queue
}

export function reconcile(input,previous){
 const {since,online,videos,failed,published}=input;
 if(previous&&(previous.version!==1||previous.since!==since||previous.online!==online))throw Error('Keep the same start date and source mode or use a new queue');
 const old=previous?.items||{},raw={},items={},changes={added:[],changed:[],held:[]};
 const failedIds=new Set(failed.map(x=>x.id)),linked=new Set(),best=new Map();
 for(const p of Object.values(published)){
  if(p.ids)for(const id of p.ids)linked.add(id);
  else best.set(p.id,[...best.get(p.id)||[],p])
 }
 for(const v of videos)Object.assign(raw,suggest(v,linked,best));
 // Compare with the previous published inventory, independently of whether a candidate existed.
 for(const [key,prior] of Object.entries(previous?.published||{})){
  if(!equal(prior,published[key]))raw[key]={kind:'published',before:prior,after:published[key]||null,
   flags:[published[key]?'published-changed':'published-missing']}
 }
 for(const [key,{data}] of Object.entries(old))if(data.kind==='published'&&!raw[key]){
  const now=published[key]||null;
  raw[key]=equal(data.after,now)?data:{...data,after:now,flags:[now?'published-changed':'published-missing']}
 }
 for(const key of unique([...Object.keys(raw),...Object.keys(old)])){
  const prior=old[key],data=raw[key]||prior.data;
  const missing=!raw[key]?(failedIds.has(data.id)?'check-failed':'source-missing'):
   data.flags.includes('published-missing')?'published-missing':null;
  const same=prior&&equal(prior.data,data)&&prior.missing===missing;
  const decision=same?prior.decision:missing||data.flags.some(f=>f!=='needs-playback')?'hold':'pending';
  items[key]={data,missing,decision};
  if(!prior)changes.added.push(key);
  else if(!same)changes.changed.push(key);
  if(decision==='hold')changes.held.push(key)
 }
 const coverage={public:videos.length+failed.length,failed,chapters:videos.filter(v=>v.chapters).length,
  timelines:videos.filter(v=>v.timeline).length,neither:videos.filter(v=>!v.timeline&&!v.chapters).map(v=>v.id)};
 return {queue:{version:1,since,online,coverage,published,items},changes}
}

function mainPath(path){
 if(!path||!path.endsWith('.json'))throw Error('Use a private JSON file outside the repository');
 const rel=relative(process.cwd(),resolve(path));
 if(!(isAbsolute(rel)||/^\.\.[\\/]/.test(rel)))throw Error('Keep the queue outside the repository');
 return path
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,mode,path,a,b,...extra]=process.argv,file=mainPath(path);
 const previous=existsSync(file)?parse(file):null;
 let queue,changes;
 if(mode==='scan'&&!extra.length&&(!b||b==='--online')){
  if(previous&&(previous.version!==1||previous.since!==a||previous.online!==!!b))throw Error('Start a separate queue for this scope');
  ({queue,changes}=reconcile(await collect(a,!!b),previous))
 }else if(mode==='review'&&!extra.length&&previous?.version===1)queue=review(previous,a,b);
 else throw Error('scan <file> YYYY-MM-DD [--online] | review <file> <key> <decision>');
 const tmp=file+'.'+process.pid+'.tmp';
 writeFileSync(tmp,JSON.stringify(queue,null,2)+'\n',{flag:'wx',mode:0o600});
 renameSync(tmp,file);
 const counts=Object.fromEntries(['pending',...outcomes].map(s=>[s,Object.values(queue.items).filter(item=>item.decision===s).length]));
 console.log(JSON.stringify({since:queue.since,online:queue.online,coverage:queue.coverage,counts,
  added:changes?.added.length,changed:changes?.changed.length,changes},null,2));
 if(mode==='scan'&&queue.coverage.failed.length)process.exitCode=2
}
