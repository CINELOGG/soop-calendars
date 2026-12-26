// Independent SOOP trial. Store only public programme fields, never raw responses.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {kst,kstMs} from './wak-auto.mjs';
export const roster=JSON.parse(readFileSync('isegyeidol/gomem.json'));
const dayMs=86400000,number=x=>/^[1-9]\d*$/.test(String(x)),day=t=>t.slice(0,10);
const dateMs=d=>Date.parse(d+'T00:00:00+09:00');
const valid=d=>Number.isFinite(dateMs(d))&&day(kst(dateMs(d)))===d;
const distance=(a,b)=>(dateMs(a)-dateMs(b))/dayMs;
const publicPost=(p,id)=>p?.user_id===id&&Number(p.auth_no)===101&&number(p.title_no);
const clean=s=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,200):'';
const api='https://chapi.sooplive.co.kr/api/';
const boardUrl=(id,b)=>api+id+'/board/'+b+'?page=1&per_page=20&start_date=&end_date=&field=title,contents,user_nick,user_id,hashtags&keyword=&type=all&order_by=reg_date&board_number='+b;

// A 200 empty broadcast response is SOOP's normal offline response. A malformed
// response is a failure and cannot end a live record.
export function broadcast(p,id,now){
 if(p===null)return null;
 if(p?.userId!==id||!number(p.broadNo)||!clean(p.broadTitle))throw Error('broadcast');
 if(p.isPassword||Number(p.subscriptionOnly)!==0||Number(p.broadGrade)!==0||
    Number(p.broadType)!==21||p.parentBroadNo>0||/재방송|^\[재방\]/.test(p.broadTitle))return null;
 const ms=Date.parse(p.broadStart);
 if(!Number.isFinite(ms)||ms>kstMs(now)+60000)throw Error('start');
 return {type:'live',id:String(p.broadNo),at:kst(ms),title:clean(p.broadTitle),active:true,seen:now};
}
export function replay(p,id){
 if(!publicPost(p,id)||p.ucc?.file_type!=='REVIEW'||Number(p.ucc.grade)!==0||
   p.ucc.paid_ppv>0||!clean(p.title_name))return null;
 // No guess from the upload time, which could be hours or days later.
 const key=/[?&]rowKey=(20\d\d)(\d\d)(\d\d)_/.exec(p.ucc.thumb||'');
 const date=key?.slice(1).join('-');
 if(!date||!valid(date)||date>day(p.reg_date))return null;
 return {type:'vod',id:String(p.title_no),at:date,title:clean(p.title_name)};
}
// One self-authored post, one unambiguous date and time. Never publish body text.
export function plan(p,id,board){
 if(!publicPost(p,id)||Number(p.bbs_no)!==board||!/^20\d\d-\d\d-\d\d \d\d:\d\d/.test(p.reg_date))return null;
 const title=clean(p.title_name),posted=day(p.reg_date);
 if(!valid(posted)||!title)return null;
 const body=typeof p.content==='string'?p.content:p.content?.content||p.content?.contents||'';
 const text=(title+' '+(typeof body==='string'?body.replace(/<[^>]+>|&nbsp;/gi,' '):'')).replace(/\s+/g,' ').trim();
 if(text.length>500)return null;
 if(/휴방|휴뱅|취소|연기|미정|아마|예상|가능성|전후|쯤|모레|내일|변경 전|[?？]|다시보기|녹화|업로드|종료|마감|안\s*(?:켜|킬|할)|없습니다|없어요|늦게|늦어|[할킬켤될일]\s*(?:거|것)\s*같/.test(text))return null;
 // Reject a time range before recognizing the single endpoint with a clock unit.
 if(/\d(?:\s*시(?:간)?|\s*분)?\s*[~～〜∼–—−-]\s*(?:오전|오후|밤|저녁)?\s*\d{1,2}(?:\s*시|:\d\d)/.test(text))return null;
 // Ignore versions, episode ranges and playback rates without discarding a separate date.
 const dateText=text.replace(/(?:버전|\bver(?:sion)?\.?|\bv)\s*\d+(?:\.\d+)+|\d+\s*-\s*\d+\s*부(?!터)|\d+\.\d+\s*배(?:속|(?![가-힣]))/gi,' ');
 const dates=[...dateText.matchAll(/(?<!\d)(?:(20\d\d)\s*[.\/년-]\s*)?(\d{1,2})\s*[.\/월-]\s*(\d{1,2})(?:일)?(?!\d)/g)];
 const days=new Set();
 for(const [,year,month,d] of dates){
  const md='-'+month.padStart(2,'0')+'-'+d.padStart(2,'0');
  let date=(year||posted.slice(0,4))+md;
  // The existing 60-day horizon limits this to the turn of the year.
  if(!year&&date<posted)date=(Number(posted.slice(0,4))+1)+md;
  days.add(date);
 }
 if(/오늘|금일/.test(text))days.add(posted);
 if(days.size!==1)return null;
 const [date]=days;
 if(!valid(date)||distance(date,posted)<0||distance(date,posted)>60)return null;
 const times=[...text.matchAll(/(오전|오후|아침|저녁|밤|새벽|낮)?\s*(?<!\d)(\d{1,2})(?::(\d\d)(?!\d)|시(?!간)(?:\s*(?:(\d{1,2})분|(반)))?)/g)];
 if(times.length!==1)return null;
 // A movie appointment and an unrelated mention of streaming do not make a schedule.
 const match=times[0],before=text.slice(0,match.index).trimEnd(),after=text.slice(match.index+match[0].length).trimStart();
 const leads=/(?:^|[\s:：·!]|오늘|금일)(?:생방송?|방송|뱅온|방온|뱅송)(?:\s*(?:시작|시간))?(?:은|는|을|이)?[\s:：!-]*$/.test(before);
 const follows=/^(?:에|부터|정각)?\s*(?:생방송|생방(?!송)|방송|뱅온|방온|뱅송|방\s*(?:켜|킬|켤)|뱅\s*(?:켜|킬|켤))(?!국|분|용|사|중계)/.test(after);
 if(!follows&&(!leads||!/^(?:에|부터)?\s*(?:입니다|이에요|예요|시작|켜|켤|킬|합니다|할게|하겠|[.!~]|$)/.test(after)))return null;
 const [,period,h,m,mins,half]=match;
 let hour=Number(h),minute=Number(m||mins||(half?30:0));
 if(minute>59||hour>23||(!period&&hour>=1&&hour<=12))return null;
 if(period){
  if(!hour||hour>12||period==='밤'&&hour===12)return null;
  hour=hour%12+(/오후|저녁|밤|낮/.test(period)?12:0);
 }
 const at=date+' '+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
 if(at<p.reg_date.slice(0,16))return null;
 return {type:'plan',id:String(p.title_no),board,at,posted:p.reg_date.slice(0,19),title};
}
export function due(s,now){
 // A missing public replay does not prove inactivity. During the initial
 // observation window retain the previously verified recent broadcast day.
 const activity=[s.last,s.observed].filter(Boolean).sort().at(-1);
 const age=activity?distance(day(now),activity):Infinity;
 const fast=age<7||s.rows.some(r=>r.active||r.type==='plan'&&Math.abs(kstMs(r.at)-kstMs(now))<3*3600000);
 const h=Number(now.slice(11,13));
 const slot=(key,hours)=>!s[key]||hours.some(hr=>{const stamp=day(now)+' '+hr+':00';return hr<=h&&s[key]<stamp});
 return {live:!s.live||Math.floor(kstMs(now)/3600000)-Math.floor(kstMs(s.live)/3600000)>=(fast?1:age<=30?3:6),
  posts:slot('posts',fast?[10,13,16,19]:age<=30?[10,19]:[10]),vod:slot('vod',[10])};
}
export function update(s,type,input,now){
 if(s[type]&&s[type]>now)return;
 let rows=s.rows;
 if(type==='live'){
  for(const r of rows)if(r.type==='live'&&r.active&&r.id!==input?.id)r.active=false;
  if(input){
   const old=rows.find(r=>r.type==='live'&&r.id===input.id);
   if(old)Object.assign(old,input,{at:old.at});else rows.push(input);
  }
 }else if(type==='vod'){
  const keys=new Set(input.map(r=>r.id));
  rows=rows.filter(r=>r.type!=='vod'||!keys.has(r.id)).concat(input);
 }else{
  // Only replace after every board for this owner has loaded.
  rows=rows.filter(r=>r.type!=='plan').concat(input);
 }
 const actual=rows.filter(r=>r.type!=='plan');
 s.last=actual.map(r=>day(r.at)).sort().at(-1)||'';
 s.rows=rows.filter(r=>r.type!=='plan'||kstMs(r.at)+10800000>=kstMs(now)&&
   !actual.some(a=>a.type==='live'&&Math.abs(kstMs(a.at)-kstMs(r.at))<=90*60000));
 s[type]=now;
}
async function read(url,empty=false){
 const res=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 const s=await res.text();
 if(!s.trim()&&empty)return null;
 const data=JSON.parse(s);
 if(!data)throw Error('invalid data');
 return data;
}
export async function collect(state,now=kst(),get=read){
 const stats={live:0,posts:0,vod:0,failures:[],noBoard:[],rules:4};
 const reviewed=new Set(),accepted=new Map();
 let limited=false;
 for(const {id,boards} of roster){
  const s=state[id]??={rows:[]};
  // Public broadcast confirmed on 12/13. No restricted replay is imported.
  if(id==='realdopamine')s.observed='2026-12-13';
  const jobs=due(s,now);
  // Re-read each board once after a parser change. Keep all previous state on failure.
  if(s.rules!==stats.rules)jobs.posts=true;
  if(!boards.length)stats.noBoard.push(id);
  for(const type of ['live','posts','vod']){
   if(!jobs[type]||type==='posts'&&!boards.length)continue;
   try{
    if(limited)throw Error('backoff');
    let input;
    if(type==='live')input=broadcast(await get('https://api-channel.sooplive.com/v1.1/channel/'+id+'/home/section/broad',true),id,now);
    if(type==='vod'){
     const {data}=await get(api+id+'/vods/review?page=1&per_page=20&orderby=reg_date');
     if(!Array.isArray(data))throw Error('vod list');
     input=data.map(v=>replay(v,id)).filter(Boolean);
    }
    if(type==='posts'){
     const plans=new Map(),withdrawn=new Set();
     for(const b of boards){
      const {data,notice_data=[]}=await get(boardUrl(id,b));
      if(!Array.isArray(data)||!Array.isArray(notice_data)||!data.length)throw Error('post list');
      for(const p of [...data,...notice_data]){
       if(publicPost(p,id)&&Number(p.bbs_no)===b&&/휴방|휴뱅|취소/.test(p.title_name)&&/오늘|금일/.test(p.title_name))withdrawn.add(p.reg_date.slice(0,19));
       const row=plan(p,id,b);
       if(publicPost(p,id)&&Number(p.bbs_no)===b&&p.reg_date?.slice(0,10)>=day(kst(kstMs(now)-30*dayMs))){
        reviewed.add(String(p.title_no));
        if(row)accepted.set(row.id,{channel:id,post:row.id,at:row.at});
       }
       if(row&&(!plans.has(row.at)||plans.get(row.at).posted<row.posted))plans.set(row.at,row);
      }
     }
     input=[...plans.values()].filter(row=>![...withdrawn].some(w=>day(w)===day(row.at)&&w>row.posted));
    }
    update(s,type,input,now);
    if(type==='posts')s.rules=stats.rules;
    stats[type]++;
   }catch(e){
    if(/^HTTP (429|403|401)$/.test(e.message))limited=true;
    stats.failures.push([id,type,/^HTTP \d+$/.test(e.message)?e.message:e.name]);
   }
  }
 }
 return {...stats,reviewed:reviewed.size,candidates:[...accepted.values()]};
}
// Public projection kept separate from the collector and its failure log.
export function calendar(state,label){
 return {label,people:roster.map(({id,name,group})=>{
  const s=state[id],rows=s.rows.filter(r=>r.type!=='live'||r.active||!s.rows.some(v=>v.type==='vod'&&v.at===day(r.at)&&v.title===r.title));
  return {id,name,group,last:[s.last,s.observed].filter(Boolean).sort().at(-1)||'',
   rows:rows.map(({id,type,at,title,seen,active})=>({id,type,at,title,seen,active}))};
 })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file='trial/state.json',state=existsSync(file)?JSON.parse(readFileSync(file)): {};
 const now=kst(),stats=await collect(state,now),rows=Object.values(state).flatMap(s=>s.rows);
 const days=roster.map(({id})=>{
  const last=[state[id].last,state[id].observed].filter(Boolean).sort().at(-1);
  return last?distance(day(now),last):Infinity;
 });
 const tiers=[days.filter(d=>d<7).length,days.filter(d=>d>=7&&d<=30).length,days.filter(d=>d>30).length];
 const {candidates,...counts}=stats;
 const result={now,finished:kst(),tiers,...counts,accepted:candidates.length,active:rows.filter(r=>r.active).length,plans:rows.filter(r=>r.type==='plan').length,videos:rows.filter(r=>r.type==='vod').length};
 console.log('result',JSON.stringify(result));
 writeFileSync(file,JSON.stringify(state).replaceAll('<','\\u003c'));
 writeFileSync('trial/report.json',JSON.stringify({...result,candidates}));
 const checked=Object.values(state).map(s=>s.live).filter(Boolean).sort().at(-1);
 writeFileSync('trial/gomem-calendar.json',JSON.stringify(calendar(state,'마지막 수집 '+(checked||'확인 전'))).replaceAll('<','\\u003c'));
 if(!stats.live&&!stats.posts&&!stats.vod&&stats.failures.length)process.exitCode=1;
}
