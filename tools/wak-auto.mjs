// Scheduled data updates for the Waktaverse calendar. Run from the repo root.
//   node tools/wak-auto.mjs collect live|vods|live,vods out.json   network only, writes nothing in the repo
//   node tools/wak-auto.mjs collect posts out.json                    every page of the notice boards, for a first fill or a repair
//   node tools/wak-auto.mjs collect recheck out.json                  every stored replay, for withdrawn ones
//   node tools/wak-auto.mjs apply out.json                            merges the collected facts into the current files
// Collection and merging are separate so a push conflict can be retried on the newest files.
// Broadcasts, replays and the list of board posts come straight from public SOOP responses.
// Schedules read from those posts (notices.entries) are updated elsewhere: never write them here.
import {readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {boardDelta} from './wak-posts.mjs';
import {pathToFileURL} from 'node:url';
import {inspect,chapterTitles,eligible,registerGames} from './wak-timelines.mjs';
import {normalise} from './wak-player.mjs';
import {merge as mergeTimelines} from './merge-timelines.mjs';
// wak-audit imports from this file too. Both use the other only inside functions.
import {recheck,applyRecheck} from './wak-audit.mjs';

export const members=[
 {name:'우왁굳',id:'ecvhao',boards:[22640,127439797]},
 {name:'아이네',id:'inehine',boards:[98938897]},
 {name:'징버거',id:'jingburger1',boards:[98566073]},
 {name:'릴파',id:'lilpa0309',boards:[99125719]},
 {name:'주르르',id:'cotton1217',boards:[100063073]},
 {name:'고세구',id:'gosegu2',boards:[100083229]},
 {name:'비챤',id:'viichan6',boards:[98730849]}
];
const api='https://chapi.sooplive.co.kr/api/',channel='https://api-channel.sooplive.com/v1.1/channel/';
const files={live:'live.json',html:'isegyeidol/index.html',archive:'isegyeidol/waktaverse-history.json',posts:'isegyeidol/waktaverse-posts.json'};
const day=86400000;

import {kst,kstMs} from './wak-kst.mjs';
export {kst,kstMs};
const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*day).toISOString().slice(0,10);
const read=file=>readFileSync(file,'utf8');
const escape=value=>JSON.stringify(value).replaceAll('<','\\u003c');
// Another editor may spread a block over several lines. Read it either way.
export const block=(html,id)=>JSON.parse(html.match(new RegExp('<script [^>]*id="'+id+'"[^>]*>(.*?)</script>','s'))[1]);
export function setBlock(html,id,value){
 const pattern=new RegExp('(<script [^>]*id="'+id+'"[^>]*>).*?(</script>)','gs');
 if([...html.matchAll(pattern)].length!==1)throw Error('Expected one block: '+id);
 return html.replace(pattern,(_,a,b)=>a+escape(value)+b)
}

async function getJson(url){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  if(attempt)await wait(3000*attempt);
  try{
   const res=await fetch(url,{headers:{Accept:'application/json','Accept-Language':'ko-KR,ko;q=0.9'},signal:AbortSignal.timeout(20000)});
   // A refusal is an answer. Do not retry around it.
   if([401,403,429].includes(res.status))throw Object.assign(Error('HTTP '+res.status),{final:true});
   if(!res.ok)throw Error('HTTP '+res.status);
   const text=await res.text();
   return text.trim()?JSON.parse(text):null
  }catch(error){last=error;if(error.final)break}
 }
 throw Error(new URL(url).pathname+' '+last.message)
}

// ---------- Broadcasts ----------
// The current SOOP site reads this address. It answers 200 with an empty body while a channel is off air.
export function readBroad(b,id,now){
 if(b===null)return null;
 if(b?.userId!==id||!/^\d+$/.test(String(b.broadNo))||!b.broadTitle?.trim())throw Error('Unexpected broadcast: '+id);
 const start=Date.parse(b.broadStart),age=kstMs(now)-start;
 return {id:String(b.broadNo),
  title:(b.isPassword?'[비번방] ':Number(b.subscriptionOnly)>0?'[구독 전용] ':'')+b.broadTitle.trim(),
  ...(age>-5*60000&&age<2*day?{date:kst(start).slice(0,10),start:kst(start).slice(11,16)}:{date:now.slice(0,10)})}
}
async function collectLive(){
 const checked=kst(),stations=[],failed=[];
 for(const {id,name} of members){
  try{stations.push(readBroad(await getJson(channel+id+'/home/section/broad'),id,checked))}
  catch(error){stations.push('failed');failed.push(name+' '+error.message)}
 }
 return {checked,stations,failed}
}
// Names after "w." or "with", and names that are items of a bracketed list, take part in the broadcast,
// also when they have no broadcast of their own. A mention elsewhere in a title does not count.
const shortNames={왁굳:0,버거:2,르르:4,세구:5};
export function titlePeople(title,member){
 const people=new Set([member]);
 const add=(test)=>members.forEach((m,i)=>{if(test(m.name))people.add(i)});
 // Short names count only as a whole item, because 버거 is also food.
 const short=list=>{for(const x of list.split(/[,\s]+/))if(Object.hasOwn(shortNames,x))people.add(shortNames[x])};
 for(const [,list] of title.matchAll(/\(\s*(?:w\.|w\/|with\b)([^)]*)\)/gi)){add(name=>list.includes(name));short(list)}
 for(const [,list] of title.matchAll(/(?:^|\s)w\.([^()\/|]*)/gi))add(name=>list.includes(name));
 for(const [,list] of title.matchAll(/\(([^()]*,[^()]*)\)/g)){
  const items=list.split(',').map(x=>x.trim());
  add(name=>items.includes(name))
 }
 return people.size>1?[...people].sort():null
}
// Shared with the standalone page and the collector. tests/wak-auto.mjs checks parity.
function verifiedLive(l){
 // A legacy sole-plan match put the Dec 26 afternoon Cinety stream under the evening awards.
 if(l.member===5&&l.id==='299576053'&&l.post==='10691525304'&&
    !eventTitle(l.title,'SOOP 스트리머 대상')){
  const {post,event,...original}=l;
  return original
 }
 return l
}
function sameBroadcastTitle(a,b){
 const key=s=>typeof s==='string'?s.trim().replace(/\s+/g,' ').toLowerCase():'';
 const title=key(a);
 return title===key(b)&&title.replace(/[^\p{L}\p{N}]/gu,'').length>=4&&
  !/^(오늘|저녁|오전|오후|주말|개인|정규|새벽|잠깐|짧은|아침|점심)\s*방송$/.test(title)
}
// An event needs its full identifying words. A category or an incidental
// mention (watch party, preview, absence) is not evidence of attendance.
function eventTitle(live,title){
 const tokens=text=>typeof text==='string'?text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]:[];
 const words=new Set(tokens(title)),seen=new Set(tokens(live));
 if(words.size<2||[...words].filter(w=>w.length>=2&&!/^(?:\d+|행사|오늘|방송|공지|참여|참가)$/.test(w)).length<2)return false;
 if(/불참|취소|다시\s*보기|같이\s*보기|시네티|예고|관련\s*공지|후기|리뷰|중계|못\s*가|안\s*가|리액션|예행|연습|미리\s*보기/.test(live))return false;
 const awards=/^soop 스트리머 대상$/i.test(title);
 if(awards&&/뒤풀이|후열|뒷풀이|애프터|보기만|후보|투표|시청(?!자)|불확실|(?:안|못)\s*(?:간|감)|(?:안|못)\s*참|참[가여석]\s*(?:안|못)|가나요|갈까|[?？]/.test(live))return false;
 if([...words].every(w=>seen.has(w)))return true;
 if(!awards)return false;
 // The Korean brand spelling is also used on stage. The short name needs explicit attendance.
 const name=live.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
 return /(?:^|[^\p{L}\p{N}])숲 스트리머 대상(?![\p{L}\p{N}])/u.test(name)||
  /(?:^|[^\p{L}\p{N}])(?:soop|숲) 시상식(?:에)? (?:가요|갑니다|참(?:가|여|석)(?:합니다|합니당|해요)?)(?![\p{L}\p{N}])/u.test(name)
}
function broadcastMatch(l,plans,live){
 // The caller scopes notices to this channel and start date. A shared FM post
 // still used elsewhere must not keep this channel tied to a superseded notice.
 const known=l.post&&plans.some(p=>p.post===l.post);
 const candidates=plans.filter(p=>!p.cancelled&&p.kind!=='휴방'&&
  (!l.event||(p.event||'main')===l.event)&&(!known||p.post===l.post));
 if(known||l.event)return candidates.length===1?candidates[0]:null;
 const others=live.filter(x=>x.member===l.member&&x.date===l.date&&x.id!==l.id);
 const identifies=(x,p)=>sameBroadcastTitle(x.title,p.title)||p.kind==='행사'&&eventTitle(x.title,p.title);
 const matches=candidates.filter(p=>identifies(l,p));
 if(matches.length)return matches.length===1&&!others.some(x=>
  x.post===matches[0].post||identifies(x,matches[0]))?matches[0]:null;
 // A solo stream can begin before its advertised segment. Allow up to 90
 // minutes of lead time only for a single non-event plan and broadcast.
 if(candidates.length!==1||others.length)return null;
 const plan=candidates[0];
 if(plan.kind==='행사')return null;
 if(plan.time){
  const scheduled=Date.parse(l.date+'T'+plan.time+':00+09:00');
  const observed=Date.parse(l.seen.replace(' ','T')+':00+09:00');
  if(!Number.isFinite(scheduled-observed)||scheduled-observed>90*60000)return null
 }
 return plan
}
export function applyLive(state,{checked,stations},entries){
 if(checked<=state.liveChecked||stations.every(x=>x==='failed'))return state;
 const live=structuredClone(state.live);
 stations.forEach((now,member)=>{
  // An unreachable channel is neither on nor off air.
  if(now==='failed')return;
  for(const item of live)if(item.member===member&&item.active&&item.id!==now?.id)item.active=false;
  if(!now)return;
  let item=live.find(x=>x.member===member&&x.id===now.id);
  if(!item)live.push(item={date:now.date,member,id:now.id});
  if(item.title&&item.title!==now.title){
   // A stream can go on alone after a collaboration. People named in the old title leave with it,
   // unless a notice lists them. The finished part stays on record in "earlier".
   const before=titlePeople(item.title,member),after=titlePeople(now.title,member);
   if(before&&JSON.stringify(before)!==JSON.stringify(after))
    item.earlier=[...item.earlier||[],{title:item.title,participants:before,seen:item.seen}];
   // Collected again below from the notice and the new title.
   if(before||after)delete item.participants
  }
  if(now.start&&item.date===now.date)item.start=now.start;
  Object.assign(item,{title:now.title,seen:checked,active:true});
 });
 for(const [index,raw] of live.entries()){
  if(stations[raw.member]==='failed')continue;
  const item=live[index]=verifiedLive(raw);
  // Older streams are immutable except for a replacement of their existing notice.
  const historical=item.date<shift(checked.slice(0,10),-1);
  if(historical&&!item.post)continue;
  const plans=entries.filter(n=>n.date===item.date&&n.member===item.member);
  const plan=broadcastMatch(item,plans,live);
  if(historical&&(!plan||plan.post===item.post))continue;
  if(plan){
   item.post=plan.post;
   if(plan.event)item.event=plan.event
  }
  if(historical)continue;
  // Only a linked plan can supply guests. Keep people established by the broadcast itself.
  const people=new Set([...item.participants||[],...plan?.participants||[],...titlePeople(item.title,item.member)||[]]);
  if(people.size>(item.participants?.length||0))item.participants=[...people].sort()
 }
 return {liveChecked:checked,live}
}
// Keep the rest of live.json byte for byte: another calendar owns it.
export function writeLive(text,state){
 const at=text.indexOf('"waktaverse":');
 if(at<0||text.indexOf('"waktaverse":',at+1)>=0)throw Error('live.json layout');
 const before=JSON.parse(text);
 const next=text.slice(0,at)+'"waktaverse":{"liveChecked":'+JSON.stringify(state.liveChecked)+',"live":[\n'+state.live.map(x=>JSON.stringify(x)).join(',\n')+'\n]}}\n';
 const after=JSON.parse(next);
 for(const key of Object.keys(before))if(key!=='waktaverse'&&JSON.stringify(before[key])!==JSON.stringify(after[key]))throw Error('live.json other data changed');
 return next
}
const settled=state=>JSON.stringify(state.live.map(({seen,...x})=>x));

// ---------- Replays ----------
const clock=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600);return (h?h+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0')};
// A long broadcast is split into parts, and "posted minus length" puts a part after midnight on the next day.
// The thumbnail address carries the day the broadcast itself began, so use it unless it is missing or impossible.
export function startDay(v){
 const latest=kst(kstMs(v.reg_date)-Number(v.ucc.total_file_duration)).slice(0,10);
 const key=String(v.ucc.thumb||'').match(/[?&]rowKey=(20\d\d)(\d\d)(\d\d)_/),day=key?key.slice(1).join('-'):latest;
 return day<=latest&&day>=shift(latest,-3)?day:latest
}
// The same for every title of one broadcast. A plan for another day or an unsure "이름?" does not count.
export function chapterPeople(titles,member){
 const people=new Set();
 for(const title of titles)if(!/내일|모레|예정|다음\s?주/.test(title))
  for(const i of titlePeople(title.replace(/[^\s,(.]+\s*\?/g,''),member)||[])if(i!==member)people.add(i);
 return [...people].sort()
}
// The title that names most of them. The replay itself may keep a later title about something else.
export function castTitle(titles,member){
 let best='',most=0;
 for(const title of titles){const n=chapterPeople([title],member).length;if(n>most){most=n;best=title.trim()}}
 return best
}
export function readReplay(v,member){
 const ms=Number(v.ucc?.total_file_duration);
 if(typeof v?.reg_date!=='string'||!/^\d{4}-\d\d-\d\d/.test(v.reg_date)||typeof v.title_name!=='string'||!Number.isFinite(ms)||
    v.user_id!==members[member].id||v.ucc?.file_type!=='REVIEW'||!/^\d+$/.test(String(v.title_no))||!v.title_name?.trim()||!(ms>0)||
    ![101,107].includes(Number(v.auth_no)))return null;
 const tag=v.ucc.category_tags;
 return [member,String(v.title_no),v.reg_date.slice(0,10),v.title_name.trim(),clock(ms),Number(v.auth_no)===107?1:0,
  (Array.isArray(tag)?tag[0]:tag)||'',null,startDay(v)]
}
// Broadcast and part numbers are optional. Do not infer either from the day or the VOD title.
export function replayOrigin(v,row){
 const m=String(v.ucc?.thumb||'').match(/[?&]rowKey=(20\d{2})(\d\d)(\d\d)_[0-9A-F]+_([1-9]\d{4,18})_(\d{1,3})_r(?:&|$)/i);
 if(!m||m.slice(1,4).join('-')!==row[8]||v.broad_no&&String(v.broad_no)!==m[4])return null;
 return [m[4],Number(m[5]),row[0],row[8]]
}
async function collectVods(){
 const broadcasts={};
 const since=shift(kst().slice(0,10),-10),rows=[],skipped=[],failed=[];
 for(const [member,{id}] of members.entries()){
  let data;
  try{
   ({data}=await getJson(api+id+'/vods/review?page=1&per_page=20&orderby=reg_date'));
   if(!Array.isArray(data))throw Error('Unexpected replay list')
  }catch(error){failed.push(members[member].name+' '+error.message);continue}
  for(const v of data){
   if(v.reg_date.slice(0,10)<since)continue;
   const row=readReplay(v,member);
   if(row){
    const origin=replayOrigin(v,row);if(origin)broadcasts[row[1]]=origin;
    rows.push([v.reg_date,row])
   }else skipped.push(member+'/'+v.title_no+' auth '+v.auth_no)
  }
 }
 rows.sort((a,b)=>a[0]<b[0]?-1:1);
 return {checked:kst(),rows:rows.map(x=>x[1]),skipped,failed,broadcasts}
}
export function applyVods(html,archive,{checked,rows,failed=[],broadcasts={}}){
 const recent=block(html,'vodData'),review=block(html,'reviewData'),meta=block(html,'syncData');
 const known=new Set([...recent,...archive].map(r=>String(r[1])));
 for(const [id,change] of Object.entries(review.vod)){known.add(id);if(change.id)known.add(String(change.id))}
 const added=rows.filter(r=>!known.has(r[1]));
 if(!failed.length&&(!meta.vodChecked||checked>meta.vodChecked))meta.vodChecked=checked;
 const origins={...meta.broadcasts};
 for(const [person,id,,,,,,,day] of rows){
  const o=broadcasts[id];
  if(o&&o[2]===person&&o[3]===day&&/^\d+$/.test(id)&&!origins[id])origins[id]=o
 }
 // Keep references for public and restricted replays without ever writing thumbnail URLs.
 if(Object.keys(origins).length)meta.broadcasts=origins;
 if(added.length&&(!meta.vodUpdated||checked>meta.vodUpdated))meta.vodUpdated=checked;
 html=setBlock(html,'syncData',meta);
 if(added.length)html=setBlock(html,'vodData',[...recent,...added]);
 return {html,added}
}
// The page and the outside timer both expect one replay check after 10:02 and one after 17:12 KST, even a check that
// finds nothing. Any other check with nothing new, such as a late GitHub schedule, is not worth a deployment.
const vodTimes=['10:02','17:12'];
export function repeatCheck(before,after){
 const was=block(before,'syncData').vodChecked,now=block(after,'syncData').vodChecked;
 if(!was||setBlock(after,'syncData',{...block(after,'syncData'),vodChecked:was})!==setBlock(before,'syncData',block(before,'syncData')))return false;
 return ![shift(now.slice(0,10),-1),now.slice(0,10)].some(d=>vodTimes.some(t=>was<d+' '+t&&d+' '+t<=now))
}
// A second reading of replays already stored, to notice a changed field or a mistake here.
export function compareVods(html,rows){
 const stored=new Map(block(html,'vodData').map(r=>[r[1],r])),names=['','','등록일','제목','길이','구독','분야','','시작일'];
 return rows.filter(r=>stored.has(r[1])).flatMap(r=>[2,3,4,5,6,8].filter(i=>(stored.get(r[1])[i]??r[i])!==r[i]).map(i=>r[1]+' '+names[i]+' '+stored.get(r[1])[i]+' → '+r[i]))
}
// Comment timelines usually appear some hours after a replay, so recent ones are read again.
// Reuse the existing per-video response. The temporary snapshot contains only counts, never raw text.
export function chapterStatus(row,response){
 try{
  if(response.title_no!=null&&String(response.title_no)!==row[1])throw Error();
  const result=normalise(row,response);
  if(!result&&[...response.data,...response.data_ai].some(p=>p?.time_sec!==0))throw Error();
  return {status:result?'found':'empty',count:result?result[4].length+result[5].length:0}
 }catch{return {status:'failed',count:0}}
}
async function collectChapters(html,archive){
 const since=shift(kst().slice(0,10),-7),records=[],failed=[],checks=[];
 const rows=eligible(html,archive);
 registerGames(rows);
 for(const row of rows.filter(r=>r[2]>=since)){
  const [person,id,posted,,length]=row,meta={id,person,posted,length};
  let record;
  try{
   const guests=new Set(),sections=await inspect(row,undefined,guests);
   record={...meta,checked:Date.now(),sections,guests:[...guests].sort()};
   records.push(record)
  }catch(error){failed.push(id+' '+error.message.slice(0,40))}
  let status={status:'failed',count:0};
  try{
   const titles=await chapterTitles(id,undefined,res=>{status=chapterStatus(row,res)});
   if(record){record.cast=chapterPeople(titles,person);record.castTitle=castTitle(titles,person)}
  }catch{ /* The independent native check must not drop usable comment timestamps. */ }
  checks.push({...meta,...status,checked:Date.now()})
 }
 return {records,failed,checks,checked:kst()}
}

// Who else took part in each public replay: {id:[owner, day, names in the title, names in the comments, names in earlier titles and chapters, that title]}.
// Titles and chapters are the member's own words. Comments only add people. A new reading replaces the last one.
export function applyGuests(html,archive,records){
 const old=block(html,'guestData'),read=new Map(records.map(r=>[r.id,r])),next={};
 for(const [person,id,posted,title,length,,,,started] of eligible(html,archive)){
  const now=read.get(id),fresh=now&&now.person===person&&now.posted===posted&&now.length===length;
  const titled=(titlePeople(title,person)||[]).filter(i=>i!==person);
  const last=old[id]?.[0]===person?old[id]:[];
  const [told,cast]=[['guests',3],['cast',4]].map(([key,at])=>(fresh&&Array.isArray(now[key])?now[key]:last[at]||[]).filter(i=>i!==person&&members[i]));
  if(titled.length||told.length||cast.length){
   next[id]=[person,started||posted,titled,told,cast];
   const said=fresh&&Array.isArray(now.cast)?now.castTitle:last[5];
   // Kept only when the replay's own title does not already name them.
   if(said&&cast.some(i=>!titled.includes(i)))next[id].push(said)
  }
 }
 return JSON.stringify(next)===JSON.stringify(old)?html:setBlock(html,'guestData',next)
}

// ---------- Board posts ----------
// Every public post on the members' own boards, whether or not it announces a broadcast.
// Only the number, time and title are kept. The calendar links to the original.
export function readPost(p,member){
 // Fan clubs and subscribers may have their own posts. Only list what everyone can read.
 if(p?.user_id!==members[member].id||Number(p.auth_no)!==101||!/^\d+$/.test(String(p.title_no))||!/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(p.reg_date))return null;
 return [member,String(p.title_no),p.reg_date.slice(0,16),String(p.title_name??'').trim().slice(0,200)||'제목 없는 글']
}
async function collectPosts(all){
 const boards=[],failed=[];
 for(const [member,{id,boards:own,name}] of members.entries()){
  // "from" is the oldest time the answers cover completely. Without it nothing is removed.
  const rows=[];let from='';
  for(const board of own)try{
   for(let page=1,last=1;page<=last;page++){
    const {data,notice_data:pinned=[],meta}=await getJson(api+id+'/board/'+board+'?page='+page+'&per_page='+(all?40:20)+'&start_date=&end_date=&field=title,contents,user_nick,user_id,hashtags&keyword=&type=all&order_by=reg_date&board_number='+board);
    // Every board has posts, so an empty list means a bad answer rather than deleted posts.
    if(!Array.isArray(data)||!data.length)throw Error('Unexpected post list');
    // Pinned posts are left out of the normal list.
    rows.push(...[...data,...pinned].map(p=>readPost(p,member)).filter(Boolean));
    const pages=Number(meta?.last_page)||1;
    if(all)last=pages;
    if(page===last&&page<pages){const oldest=data.map(p=>p.reg_date.slice(0,16)).sort()[0];if(oldest>from)from=oldest}
   }
  }catch(error){failed.push(name+' '+error.message);from=null;break}
  boards.push({member,rows,from})
 }
 return {boards,failed}
}
export function applyPosts(posts,{boards}){
 const next=new Map(posts.map(p=>[p[1],p]));let added=0;
 for(const {member,rows,from} of boards){
  const now=new Set(rows.map(p=>p[1]));
  if(from!==null)for(const p of posts)if(p[0]===member&&p[2]>from&&!now.has(p[1]))next.delete(p[1]);
  for(const p of rows){if(!next.has(p[1]))added++;next.set(p[1],p)}
 }
 const sorted=[...next.values()].sort((a,b)=>a[2]===b[2]?Number(b[1])-Number(a[1]):a[2]<b[2]?1:-1);
 return {posts:sorted,added,changed:JSON.stringify(sorted)!==JSON.stringify(posts)}
}
export const writePosts=posts=>'{"posts":[\n'+posts.map(p=>JSON.stringify(p)).join(',\n')+'\n]}\n';

// ---------- Entry points ----------
function report(lines){
 const text=lines.join('\n')+'\n';
 console.log(text);
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,text+'\n')
}
async function collect(jobs,out){
 const result={};
 if(jobs.includes('live'))result.live=await collectLive();
 if(jobs.includes('live')||jobs.includes('posts'))result.posts=await collectPosts(jobs.includes('posts'));
 if(jobs.includes('vods')){
  result.vods=await collectVods();
  const archive=JSON.parse(read(files.archive));
  result.chapters=await collectChapters(applyVods(read(files.html),archive,result.vods).html,archive)
 }
 if(jobs.includes('recheck'))result.recheck=await recheck(read(files.html),JSON.parse(read(files.archive)));
 // Keep the original seven independent from optional channels, including during outages.
 if(jobs.includes('live')&&process.env.WRITE==='true'){
  try{
   const feed=await import('./wak-gomem-feed.mjs');
   if(feed.enabled(process.env,jobs)){
    result.gomem=await feed.sample(feed.readFeed());
    console.log('gomem',result.gomem.updates.length,'checks, failures',result.gomem.failed);
   }
  }catch{console.warn('::warning::Gomem unavailable. Keeping the last public snapshot.')}
 }
 writeFileSync(out,JSON.stringify(result));
 const lines=['### 수집 '+kst()+' KST'];
 if(result.live)lines.push('- 생방송: '+(result.live.stations.map((s,i)=>s?.id&&members[i].name+' '+s.id+' '+s.title).filter(Boolean).join(' / ')||'없음')+', 확인 실패 '+(result.live.failed.join(', ')||'없음'));
 if(result.posts)lines.push('- 숲 게시판 글 '+result.posts.boards.reduce((n,b)=>n+b.rows.length,0)+'개 확인, 확인 실패 '+(result.posts.failed.join(', ')||'없음'));
 if(result.vods)lines.push('- 저장된 다시보기와 다른 값: '+(compareVods(read(files.html),result.vods.rows).join(' / ')||'없음')+', 확인 실패 '+(result.vods.failed.join(', ')||'없음'),'- 다시보기 최근 10일 '+result.vods.rows.length+'편, 건너뜀 '+(result.vods.skipped.join(', ')||'없음'),
  '- 댓글 타임라인 '+result.chapters.records.length+'편 확인, 실패 '+(result.chapters.failed.join(', ')||'없음'));
 if(result.chapters){
  const checks=result.chapters.checks,byStatus=key=>checks.filter(v=>v.status===key).length;
  lines.push('- 숲 챕터 원본 확인 '+checks.length+'편 · 구간 있음 '+byStatus('found')+'편 · 추가 구간 없음 '+byStatus('empty')+'편 · 확인 실패 '+byStatus('failed')+'편');
  if(process.env.GITHUB_EVENT_NAME==='pull_request'){
   for(const v of checks)console.log('chapter-check',v.id,v.status,v.count)
   // Check only recent public replays. Keep thumbnail URLs and titles out of the log.
   const since=shift(kst().slice(0,10),-2);
   for(const [person,id,,,,locked,,,day] of result.vods.rows){
    if(locked||day<since||!/^\d+$/.test(id))continue;
    const origin=result.vods.broadcasts[id];
    console.log('replay-check',id,person,day,origin?.[0]||'unknown',origin?.[1]??'-')
   }
  }
 }
 if(result.recheck){
  const {count,gone,back,failed,changes=[]}=result.recheck;
  lines.push('- 지난 다시보기 재점검 '+count+'편, 길이·구독 상태 변경 '+changes.length+'편, 새로 비공개·삭제 '+(gone.map(x=>x.id+' '+x.status).join(', ')||'없음')+', 다시 공개 '+(back.join(', ')||'없음')+', 확인 실패 '+(failed.join(', ')||'없음'))
 }
 report(lines);
 // A complete failure should show up as a failed run, not as a quiet one.
 if(result.live?.failed.length===members.length||result.vods?.failed.length===members.length||result.recheck?.unread===members.length)throw Error('No channel could be checked');
 // So many at once is more likely a changed answer from SOOP than members hiding replays. Leave it for a person.
 if(result.recheck?.changes?.length>30)throw Error('Too many replay changes: '+result.recheck.changes.length);
 if(result.recheck?.gone.length>30)throw Error('Too many withdrawn replays: '+result.recheck.gone.length)
}
async function apply(file){
 const got=JSON.parse(read(file)),done=[];let skip='';
 const text=read(files.html),archive=JSON.parse(read(files.archive));
 let html=text;
 if(got.vods){
  const r=applyVods(html,archive,got.vods);html=r.html;
  done.push('다시보기 '+got.vods.checked.slice(11)+(got.vods.failed.length?' 일부 확인':' 확인')+(r.added.length?' · '+r.added.length+'편 추가 ('+r.added.map(x=>x[1]).join(', ')+')':''));
  if(got.chapters?.records.some(x=>x.sections.length)){
   const old=html;html=mergeTimelines(html,archive,got.chapters.records).html;
   if(old!==html)done.push('댓글 타임라인 반영')
  }
  const before=html;html=applyGuests(html,archive,got.chapters?.records||[]);
  if(before!==html)done.push('합방 참여자 반영');
  if(repeatCheck(text,html)){html=text;done.length=0}
 }
 if(got.recheck){
  const r=applyRecheck(html,got.recheck);html=r.html;
  if(r.changed.length)done.push('길이·구독 상태 변경 '+r.changed.length+'편');
  if(r.gone.length)done.push('비공개·삭제 다시보기 '+r.gone.length+'편 제외 ('+r.gone.map(x=>x.id).join(', ')+')');
  if(r.back.length)done.push('다시 공개된 다시보기 '+r.back.length+'편 ('+r.back.join(', ')+')')
 }
 if(html!==text)writeFileSync(files.html,html);
 if(got.live){
  const raw=read(files.live),page=block(html,'notices');
  let old=JSON.parse(raw).waktaverse;
  if(page.liveChecked>old.liveChecked)old={liveChecked:page.liveChecked,live:page.live};
  const next=applyLive(old,got.live,page.entries);
  // The page calls a check late after 65 minutes. Skip the commit while nothing changed and the last one is recent.
  if(next!==old&&(settled(next)!==settled(old)||kstMs(next.liveChecked)-kstMs(old.liveChecked)>=25*60000)){
   writeFileSync(files.live,writeLive(raw,next));
   const n=next.live.filter(x=>x.active).length;
   done.push('생방송 '+got.live.checked.slice(11)+' 확인 · 방송 중 '+n+'명')
  }
 }
 if(got.posts){
  const r=applyPosts(existsSync(files.posts)?JSON.parse(read(files.posts)).posts:[],got.posts);
  if(r.changed){
   writeFileSync(files.posts,writePosts(r.posts));
   writeFileSync('isegyeidol/wak-post-head.json',boardDelta(r.posts));
   done.push('숲 게시판 글 '+(r.added?r.added+'개 추가':'정정'));
   // The page reads this file from GitHub Pages, so it needs no Cloudflare deployment of its own.
   if(html===text)skip='[CF-Pages-Skip] '
  }
 }
 if(got.gomem){
  try{
   const feed=await import('./wak-gomem-feed.mjs');
   if(feed.enabled(process.env,['live'])&&got.live&&feed.publish(got.gomem)){
    done.push('고멤 공개 방송 갱신');
    if(html===text)skip='[CF-Pages-Skip] '
   }
  }catch{console.warn('::warning::Gomem snapshot unchanged.')}
 }
 console.log(done.length?skip+'자동 갱신 '+kst().slice(0,10)+' KST · '+done.join(' · '):'')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,mode,a,b]=process.argv;
 if(mode==='collect'&&a&&b)await collect(a.split(','),b);
 else if(mode==='apply'&&a)await apply(a);
 else throw Error('collect <jobs> <out.json> | apply <out.json>')
}
