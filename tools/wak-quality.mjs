// Offline operator review. Inputs are local collector snapshots, never an inbox export.
// node tools/wak-quality.mjs [--html|--json] [snapshots.json ...] > /tmp/wak-review.html
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
import {block,kst,kstMs,members} from './wak-auto.mjs';
import {eligible} from './wak-timelines.mjs';
import {matches,normalise} from './wak-player.mjs';
import {sceneSets} from './wak-clock.mjs';
import quality from '../isegyeidol/wak-quality.js';

const read=path=>readFileSync(path,'utf8');
const json=path=>JSON.parse(read(path));
const statusLabel={ok:'성공',skip:'정상 건너뛰기',missing:'누락',failed:'원본 접근 실패',ended:'공개 종료',recovered:'실패 후 복구'};
const sources={live:'생방송',vod:'다시보기',review:'공개 상태',native:'숲 챕터',comment:'댓글 타임라인',notice:'공지'};
const chapterLabel={saved:'저장됨',found:'원본 확인',empty:'자료 없음',failed:'조회 실패',unknown:'미조회',changed:'재검토'};
const stamp=value=>typeof value==='string'&&/^20\d\d-\d\d-\d\d \d\d:\d\d$/.test(value)&&Number.isFinite(kstMs(value))&&kst(kstMs(value))===value;
const numericId=id=>typeof id==='string'&&/^\d{1,20}$/.test(id);
const member=i=>Number.isInteger(i)&&i>=0&&i<members.length;
const asVideo=([person,id,posted,,length])=>({person,id,originalId:id,posted,length});
const match=(row,record)=>row&&row[0]===record.person&&row[2]===record.posted&&row[4]===record.length;
const time=t=>Number.isSafeInteger(t)&&t>0&&t<4102444800000?kst(t):t;
const latest=list=>list.filter(stamp).sort().at(-1)||null;

// Use the same schedule matcher and part clocks that run in the calendar. Only trusted source
// from the working tree is evaluated. No operator files, network or storage are in the context.
function calendar(html,notices){
 const body=html.slice(html.indexOf('const el=id=>document.getElementById(id);'),html.indexOf('const label=d=>'));
 const tags=Object.fromEntries([...html.matchAll(/<script [^>]*id="(\w+)"[^>]*>(.*?)<\/script>/gs)].map(([,id,textContent])=>[id,{textContent}]));
 tags.data.dataset={month:html.match(/id="data" data-month="([^"]+)"/)[1]};
 const document={querySelectorAll:()=>[],getElementById:id=>tags[id]||{style:{setProperty(){}}}};
 const ymd=html.match(/const ymd=d=>[^\n]+/)[0];
 const secondAt=html.match(/function secondAt\(parts,air\)\{[\s\S]*?\n\}/)[0];
 const source=body+html.match(/function slotKey[(]n[)][{][^}]+[}]/)[0]+'\n'+ymd+'\n'+secondAt+'\n({secondAt,records:buildRecords(input,today)})';
 const {records,secondAt:at}=runInNewContext(source,{document,input:notices},{timeout:5000});
 const linked=new Set(records.filter(r=>!r.cancelled).flatMap(r=>r.links.filter(link=>/^v\d+$/.test(link)).map(l=>l.slice(1))));
 return {linked,at}
}
export function load(){
 const dir='isegyeidol/',html=read(dir+'index.html'),archive=json(dir+'waktaverse-history.json');
 const rows=eligible(html,archive),byId=new Map(rows.map(r=>[r[1],r]));
 if(byId.size!==rows.length)throw Error('Duplicate public replay');
 const all=[...block(html,'vodData'),...archive],review=block(html,'reviewData');
 const saved=block(html,'notices'),live=json('live.json').waktaverse;
 const notices=live.liveChecked>saved.liveChecked?{...saved,live:live.live,liveChecked:live.liveChecked}:saved;
 const native=Object.assign({},...readdirSync(dir+'chapters').filter(f=>/^20\d\d\.json$/.test(f)).map(f=>json(dir+'chapters/'+f)));
 const comments=JSON.parse(html.match(/const replayChapters=(\{[\s\S]*?\n\});/)[1]);
 const {linked,at}=calendar(html,notices);
 const scenes=new Map(),clocks=block(html,'clockData');
 for(const [day,,views,marks] of sceneSets(html)){
  for(const [clock] of marks){
   const air=Date.parse(day+'T00:00:00+09:00')/1000+quality.seconds(clock);
   for(const [person,id] of views){
    const row=byId.get(id),parts=clocks[id];
    if(!row||row[0]!==person||!parts||parts[0]!==row[4])continue;
    const second=at(parts.slice(1),air);
    if(!quality.point(second,row[4]))continue;
    const key=id+':'+second,seen=quality.reading(id,second,asVideo(row));
    scenes.set(key,{day,clock,id,second,person,state:quality.hold(id,second)?'hold':seen?'seen':'unknown'})
   }
  }
 }
 return {rows,byId,all,review,native,comments,notices,meta:block(html,'syncData'),linked,scenes}
}

// A verified result is a compact public projection only. Original report text, receipt,
// account data, URLs, reviewer notes and the originally reported point stay local.
export function transition(previous,next,{original,target,observed}={},byId){
 const state=previous?.state||'received';
 if(state==='received'&&next==='review'){
  if(!numericId(original?.id)||!Number.isSafeInteger(original.second)||original.second<0)throw Error('제보한 영상과 시점이 필요합니다.');
  return {state:next,original:{id:original.id,second:original.second}}
 }
 if(state==='review'&&next==='fixing'){
  if(!quality.resultURL(target)||byId?.get(target.id)?.[4]!==target.length)throw Error('정정할 공개 영상과 시점을 확인하세요.');
  return {state:next,original:previous.original,target:{id:target.id,second:target.second,length:target.length}}
 }
 if(state!=='fixing'||next!=='verified')throw Error('검토·수정·재검사 순서를 확인하세요.');
 target=previous.target;
 const row=byId?.get(target?.id);
 if(!row||row[4]!==target.length||!quality.resultURL(target)||observed?.public!==true||
    observed.id!==target.id||observed.length!==target.length||observed.sameScene!==true||
    !quality.point(observed.second,target.length)||Math.abs(observed.second-target.second)>15)
  throw Error('수정한 공개 구간의 재검사가 필요합니다.');
 const {id,second,length}=target;
 return {state:next,result:{id,second,length}}
}

// The public state file must continue to work with the original lookup. Only the
// random status handle may appear here. Never put the receipt or its hash in this map.
export function projectStatus(ledger,handle,step,byId){
 const validHandle=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
 const states=['review','fixing','verified','duplicate','closed','unconfirmed'];
 if(!validHandle(handle)||!['review','fixing','verified'].includes(step?.state))throw Error('상태 키 또는 처리 단계 오류');
 if((ledger[handle]||'received')!==({review:'received',fixing:'review',verified:'fixing'})[step.state])throw Error('상태가 바뀌어 다시 확인해야 합니다.');
 const result={};
 for(const [id,state] of Object.entries(ledger)){
  if(id==='_results')continue;
  if(!validHandle(id)||!states.includes(state))throw Error('기존 상태 파일 형식을 확인하세요.');
  result[id]=state
 }
 result[handle]=step.state;
 const details={};
 // Missing replay data is not evidence that every previously verified clip was withdrawn.
 if((step.state==='verified'||Object.keys(ledger._results||{}).length)&&typeof byId?.get!=='function')
  throw Error('공개 영상 목록을 확인하세요.');
 for(const [id,value] of Object.entries({...ledger._results,[handle]:step.result})){
  if(id===handle&&step.state!=='verified')continue;
  if(!validHandle(id)||result[id]!=='verified'||!quality.resultURL(value)||byId.get(value.id)?.[4]!==value.length){
   // Drop only the stale optional link. The report's status and other results remain valid.
   if(id!==handle)continue;
   throw Error('공개 상태와 시점을 다시 확인하세요.');
  }
  details[id]={id:value.id,second:value.second,length:value.length}
 }
 if(Object.keys(details).length)result._results=details;
 return result
}

// One event per channel / source / replay / minute. Conflicting attempts in the same
// minute fail closed. Only the next successful check of that same scope can count as recovery.
export function timeline(events){
 const unique=new Map();
 for(const {person,source,id,at,state} of events){
  if(!member(person)||typeof source!=='string'||!Object.hasOwn(sources,source)||!stamp(at)||typeof state!=='string'||!Object.hasOwn(statusLabel,state)||state==='recovered'||id!=null&&!numericId(id))continue;
  const key=[person,source,id,at].join('/');
  if(unique.has(key)&&unique.get(key).state!==state){
   unique.get(key).state='failed';continue
  }
  unique.set(key,{person,source,id:id||null,at,state})
 }
 const log=[...unique.values()].sort((a,b)=>a.at.localeCompare(b.at)),failed=new Map();
 for(const entry of log){
  const key=[entry.person,entry.source,entry.id].join('/');
  if(entry.state==='failed')failed.set(key,entry.at);
  if(entry.state==='ended')failed.delete(key);
  if(entry.state==='ok'&&failed.has(key)){
   entry.recoveredFrom=failed.get(key);failed.delete(key)
  }
 }
 return log
}
// Fixed review cohort from 3cd2a52. Later uploads on the same days still enter full coverage.
const cohort=new Set([
 '216350147','216338885','216332281','216314027','216231375','216218169','216210049',
 '216203699','216190903','216122931','216120903','216110589','216104783','216029893',
 '216002129','215942279','215925385','215866425','215852379'
]);
function history(input,base){
 const {byId,all}=base,owners=new Map(all.map(r=>[r[1],r[0]])),events=[],attempts=new Map(),counts=new Map();
 function add(person,source,at,state,id){
  if(id!=null&&owners.has(id)&&owners.get(id)!==person)return;
  events.push({person,source,at,state,id})
 }
 function check(row,source,at,status,count=0){
  if(!row||!stamp(at))return;
  const key=row[1]+':'+source,old=attempts.get(key);
  // Two runs may arrive out of order, or be supplied twice. Do not turn errors into zero chapters.
  if(source==='native'){
   if(!counts.has(key))counts.set(key,new Map());
   const series=counts.get(key),value=status==='found'||status==='empty'?count:null;
   series.set(at,series.has(at)&&series.get(at)!==value?null:value)
  }
  if(old?.at===at&&(old.status!==status||old.count!==count)){status='failed';count=0}
  if(!old||old.at<=at)attempts.set(key,{at,status,count});
  if(status!=='changed')add(row[0],source,at,status==='failed'?'failed':'ok',row[1])
 }
 for(const file of input){
  const {live,vods,chapters,review}=file;
  for(const e of file.events||[])add(e.person,e.source,e.at,e.state,e.id);
  if(Array.isArray(live?.stations)&&live.stations.length===7)live.stations.forEach((v,i)=>
   add(i,'live',live.checked,v===null||numericId(v?.id)?'ok':'failed'));
  if(Array.isArray(vods?.rows)&&Array.isArray(vods.failed)){
   members.forEach(({name},i)=>add(i,'vod',vods.checked,vods.failed.some(s=>s.startsWith(name+' '))?'failed':'ok'));
   for(const raw of vods.skipped||[]){
    const m=String(raw).match(/^([0-6])\/(\d+) auth /);
    if(m)add(+m[1],'vod',vods.checked,'skip',m[2])
   }
  }
  if(Array.isArray(review?.gone)){
   for(const v of review.gone)if(['deleted','private'].includes(v.status))add(owners.get(v.id),'review',review.checked,'ended',v.id);
   for(const id of review.back||[])add(owners.get(id),'review',review.checked,'ok',id);
   for(const s of review.failed||[]){
    const [tag]=s.split(' '),i=members.findIndex(m=>m.name===tag);
    if(i!==-1)add(i,'review',review.checked,'failed');
    else if(owners.has(tag))add(owners.get(tag),'review',review.checked,'failed',tag)
   }
  }
  for(const item of file.native||[]){
   const row=byId.get(item.id),at=time(item.checked);
   if(!row)continue;
   if(item.failed===true){check(row,'native',at,'failed');continue}
   if(!match(row,item)){check(row,'native',at,'changed');continue}
   try{
    if(item.response?.title_no!=null&&String(item.response.title_no)!==row[1])throw Error('wrong video');
    const entry=normalise(row,item.response),count=entry?entry[4].length+entry[5].length:0;
    if(!entry&&[...item.response.data,...item.response.data_ai].some(p=>p?.time_sec!==0))throw Error('invalid chapter');
    check(row,'native',at,count?'found':'empty',count)
   }catch{check(row,'native',at,'failed')}
  }
  for(const item of chapters?.checks||[]){
   const row=byId.get(item.id),at=time(item.checked);
   if(!row||!stamp(at))continue;
   const complete=['found','empty','failed'].includes(item.status)&&Number.isSafeInteger(item.count)&&
    (item.status==='found'?item.count>0:item.count===0);
   check(row,'native',at,!match(row,item)?'changed':complete?item.status:'failed',complete?item.count:0)
  }
  const processed=new Set();
  for(const item of chapters?.records||[]){
   const row=byId.get(item.id),at=time(item.checked);
   if(!row||!stamp(at))continue;
   processed.add(item.id);
   if(!match(row,item)){check(row,'comment',at,'changed');continue}
   if(!Array.isArray(item.sections)||item.sections.some(p=>!Array.isArray(p)||!quality.point(p[0],row[4])||!numericId(p[2])))check(row,'comment',at,'failed');
   else check(row,'comment',at,item.sections.length?'found':'empty',item.sections.length)
  }
  for(const value of chapters?.failed||[]){
   const [id]=value.split(' '),row=byId.get(id);
   // The collector also fetches chapter titles after successfully reading comments.
   check(row,processed.has(id)?'native':'comment',time(chapters.checked||file.checked||vods?.checked),'failed')
  }
 }
 for(const [key,series] of counts){
  const points=[...series].filter(([,n])=>n!==null).sort(([a],[b])=>a.localeCompare(b));
  if(points.length<2)continue;
  const [[from,before],[to,after]]=points.slice(-2);
  if(before!==after)attempts.get(key).difference={from,before,to,after}
 }
 return {events:timeline(events),attempts}
}
function coverage(row,base,attempts){
 const [person,id,posted,,length]=row,entry=base.comments[id],native=base.native[id];
 const stored=matches(row,native)?native[4].length+native[5].length:0;
 const count=entry&&entry[0]===person&&entry[1]===posted&&entry[2]===length?entry[3].filter(([s])=>quality.point(s,length)).length:0;
 const source=(key,n,old)=>({stored:n,...(attempts.get(id+':'+key)||{at:null,status:n?'saved':old?'changed':'unknown'})});
 return {id,person,posted,length,linked:base.linked.has(id),native:source('native',stored,native),comment:source('comment',count,entry)}
}

// Manual observations only. Cross-check every record against the public ID, channel, duration,
// posting date and the exact generated scene. Do not treat a playback sample as a common marker.
export function compareScene(group,base){
 const {day,clock,points}=group;
 if(!Array.isArray(points))return [];
 const keys=new Set(),valid=points.map(p=>{
  const row=base.byId.get(p.id),key=p.id+':'+p.second,scene=base.scenes.get(key);
  if(!match(row,p)||!scene||scene.day!==day||scene.clock!==clock||keys.has(key))return null;
  keys.add(key);
  return p
 });
 if(valid.some(p=>!p))return [];
 const states=quality.compare(valid);
 return valid.map(({id,second,person},i)=>({id,second,person,day,clock,...states[i]}))
}
export function report(input=[],base=load()){
 const {attempts,events}=history(input,base);
 const sorted=base.rows.map(row=>coverage(row,base,attempts)).sort((a,b)=>
  Number(!!(a.native.stored||a.comment.stored))-Number(!!(b.native.stored||b.comment.stored))||b.posted.localeCompare(a.posted));
 const sample=sorted.filter(v=>cohort.has(v.id)&&v.posted>='2026-12-21'&&v.posted<='2026-12-26');
 const comparisons=new Map();
 for(const batch of [{groups:quality.approvedGroups},...input])for(const group of batch.groups||[]){
  for(const v of compareScene(group,base)){
   const key=v.id+':'+v.second,old=comparisons.get(key);
   if(!old||old.state==='unknown'||v.state==='hold')comparisons.set(key,v)
  }
 }
 const scenes=[...base.scenes.values()].map(s=>{
  const manual=comparisons.get(s.id+':'+s.second);
  return {...s,sync:manual?.state||'unknown',offset:manual?.offset??null,state:manual?.state==='hold'?'hold':s.state==='unknown'&&manual?.state==='matched'?'seen':s.state}
 });
 const readings=quality.readings.map(r=>{
  const [id,second,observed,person]=r,row=base.byId.get(id);
  if(!row||!quality.same(r,asVideo(row)))return {person,state:'changed'};
  return {id,second,person,observed,state:!quality.point(second,row[4])?'outside':quality.hold(id,second)?'hold':'seen'}
 });
 const channels=members.map(({name},person)=>{
  const log=events.filter(e=>e.person===person),rows=sorted.filter(v=>v.person===person);
  const checks=Object.keys(sources).map(source=>{
   const list=log.filter(e=>e.source===source);
   const stored=source==='vod'?base.meta.vodChecked:source==='notice'?base.notices.checked:null;
   return {source,at:latest([stored,...list.filter(e=>e.state==='ok'&&!e.id).map(e=>e.at)]),
           item:latest(list.filter(e=>e.state==='ok'&&e.id).map(e=>e.at))}
  });
  const ended=base.all.filter(([p,id])=>p===person&&[base.review.vod[id]?.status,base.review.sources['https://vod.sooplive.com/player/'+id]].some(state=>['private','deleted'].includes(state))).length;
  return {person,name,checks,ended,
   seen:latest((base.notices.live||[]).filter(l=>l.member===person).map(l=>l.seen)),
   public:rows.length,unlinked:rows.filter(v=>!v.linked).length,
   pending:scenes.filter(s=>s.person===person&&s.state==='unknown').length,
   counts:Object.fromEntries(Object.keys(statusLabel).map(key=>[key,log.filter(e=>key==='recovered'?e.recoveredFrom:e.state===key).length]))}
 });
 // Never output an operator-supplied identifier unless it is an eligible replay in this snapshot.
 const log=events.map(e=>({...e,id:base.byId.has(e.id)&&e.state!=='ended'?e.id:null}));
 return {channels,sample,coverage:sorted,scenes,readings,log,liveChecked:base.notices.liveChecked}
}

const link=(id,second=null)=>'<a rel="noreferrer" href="https://vod.sooplive.com/player/'+id+(second===null?'':'?change_second='+second)+'">'+id+(second===null?'':' · '+second+'초')+'</a>';
const section=(label,lines)=>'<details><summary>'+label+' '+lines.length+'건</summary><ul>'+lines.map(x=>'<li>'+x+'</li>').join('')+'</ul></details>';
function source(s){
 const d=s.difference;
 return chapterLabel[s.status]+(s.status==='found'?' '+s.count+'개':'')+(s.stored?' · 저장 '+s.stored:'')+(s.at?' · '+s.at:'')+
  (d?' · 구간 수 변경 확인 필요 ('+d.from+' '+d.before+'개 → '+d.to+' '+d.after+'개)':'')
}
const video=v=>v.posted+' '+members[v.person].name+' '+link(v.id)+' · 숲 '+source(v.native)+' / 댓글 '+source(v.comment);
const scene=v=>v.day+' '+v.clock+' · '+members[v.person].name+' '+(v.state==='hold'?v.id+' · '+v.second+'초':link(v.id,v.second))+
 (v.sync==='matched'?' · 동일 장면 '+v.offset+'초':v.sync==='hold'?' · 불일치':' · 공통 동작 미확인');
export function render(r){
 const missing=r.sample.filter(v=>!v.native.stored&&!v.comment.stored);
 const head='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>왁타버스 운영 점검표</title>'+
  '<style>body{font:1rem/1.6 system-ui;max-width:62rem;margin:auto;padding:1rem;overflow-wrap:anywhere}a{color:#00664e}details{border-block-start:1px solid #ddd;padding:.45rem}summary{cursor:pointer}li{margin-block:.4rem}nav a{margin-right:1em}</style><h1>왁타버스 운영 점검표</h1>'+
  '<p>한국 시간 · 생방송 수집 '+r.liveChecked+' · 방송 관측은 수집 작업 전체의 성공을 뜻하지 않습니다. 로그가 없으면 실제 실패 횟수를 알 수 없습니다.</p>'+
  '<nav>'+r.channels.map(c=>'<a href="#p'+c.person+'">'+c.name+'</a>').join('')+'</nav>'+
  '<h2>12월 21~26일 기준 표본</h2>'+section('숲·댓글 모두 미저장',missing.map(video))+section('전체 표본',r.sample.map(video))+
  section('숲 구간 수 변경',r.coverage.filter(v=>v.native.difference).map(video))+
  '<h2>재생 근거</h2>'+section('영상 변경 후 재검토',r.readings.filter(v=>v.state==='changed').map(v=>members[v.person].name+' · 영상 교체·길이 또는 공개 상태 변경'))+
  section('기존 재생 관측',r.readings.filter(v=>v.state!=='changed').map(v=>members[v.person].name+' · '+(v.state==='outside'?'종료 경계 제외':v.state==='hold'?'시점 보류 · '+v.id+' '+v.second+'초 → '+v.observed+'초':link(v.id,v.second)+' → '+v.observed+'초')))+
  section('합방 연결 보류',r.scenes.filter(v=>v.state==='hold').map(scene))+
  section('동일 동작 시작점 확인',r.scenes.filter(v=>v.sync==='matched').map(scene));
 const body=r.channels.map(c=>{
  const rows=r.coverage.filter(v=>v.person===c.person),log=r.log.filter(e=>e.person===c.person);
  const checks=c.checks.map(v=>sources[v.source]+' 전체 확인 '+(v.at||'기록 없음')+(v.item?' · 개별 성공 '+v.item:'')).join('<br>');
  return '<h2 id="p'+c.person+'">'+c.name+'</h2><p>마지막 방송 관측 '+(c.seen||'기록 없음')+'<br>'+checks+'</p>'+
   section('공개 영상',rows.map(video))+
   section('일정 직접 연결 보류',rows.filter(v=>!v.linked).map(video))+
   section('재생 미확인 합방 시점',r.scenes.filter(v=>v.person===c.person&&v.state==='unknown').map(scene))+
   section('챕터 재검토',rows.filter(v=>v.native.difference||[v.native,v.comment].some(s=>s.status==='changed')).map(video))+
   '<p>저장된 공개 종료 '+c.ended+'편 · reviewData의 비공개 및 삭제 표시 기준. 원본 주소는 숨깁니다.</p>'+
   (log.length?Object.entries(statusLabel).map(([state,label])=>section(label,log.filter(e=>state==='recovered'?e.recoveredFrom:e.state===state).map(e=>
     sources[e.source]+' · '+(e.recoveredFrom?e.recoveredFrom+' → ':'')+e.at+(e.id?' · '+link(e.id):'')))).join(''):'<p>수집 로그 없음</p>')
 }).join('');
 return head+body+'</html>'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 try{
  const data=report(args.filter(s=>!['--json','--html'].includes(s)).map(json));
  if(args.includes('--json'))console.log(JSON.stringify(data));
  else if(args.includes('--html'))console.log(render(data));
  else{
   console.table(data.channels.map(v=>({채널:v.name,공개:v.public,미연결:v.unlinked,재생미확인:v.pending,공개종료:v.ended,관측:v.seen})));
   console.log('표본',data.sample.length,'숲·댓글 모두 미저장',data.sample.filter(v=>!v.native.stored&&!v.comment.stored).length,
    '숲 구간 수 변경',data.coverage.filter(v=>v.native.difference).length,'합방 시점',data.scenes.length,'보류',data.scenes.filter(v=>v.state==='hold').length,'입력 로그',data.log.length)
  }
 }catch{console.error('검사 자료를 읽지 못했습니다. 저장소 루트와 입력 JSON을 확인하세요.');process.exitCode=1}
}
