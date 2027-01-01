// Run from repo root. Only canonical labels, times and source comment numbers
// go into the local review queue. No author, comment body or viewer information.
import {readFileSync,appendFileSync,existsSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
const stations=['ecvhao','inehine','jingburger1','lilpa0309','cotton1217','gosegu2','viichan6'];
export const corners=['숲취해소','아이봤','징이봤','릴이봤','주이봤','고이봤','챤이봤'];
const titles=[...corners,'오버워치','리그 오브 레전드','마인크래프트','배틀그라운드','월드 오브 워크래프트','VRChat','왁물원','노래 방송','저스트 채팅','와우동','로좋소','하이퍼드','마법학교','버추얼 클라스','신스멀게동','메이플스토리','발로란트','이터널 리턴','로스트아크','종합게임','스타크래프트','GTA 6','공포게임','카트라이더','팰월드','더빙 게임','아스트로봇','폴가이즈','좀보이드','마리오 파티','먹방','그림 방송','미니게임','왁타버스','팬아트','카페 탐방','팬게임','롤토체스','배그 삼국지','왁징어게임','쇠구컵','퍼켓몬','돌발서버','여우도시','이세돌놀이터','작곡캠프','고멤유치원','청백가요대전','척추가왕','레이튼 교수 1장','PUKEY GODDESS SHOT TRICK','젠레스 존 제로 알아보기','AGF 굿즈 구경하기','AGF 숲 굿즈 살펴보기','와우 포에버 공대','와포: 오닉시아 40인 레이드'];
export function registerGames(rows){
 for(const row of rows){
  const game=row[6]?.trim();
  if(game&&game.length<=50&&!labels.has(key(game))&&/^[가-힣a-zA-Z0-9 :/·.!-]+$/.test(game))labels.set(key(game),game)
 }
}
export function validLabel(name,person){
 return typeof name==='string'&&labels.get(key(name))===name&&(!corners.includes(name)||corners[person]===name)
}
const key=s=>s.toLowerCase().replace(/\s/g,'');
const labels=new Map(titles.map(s=>[key(s),s]));
for(const [k,v] of Object.entries({옵치:'오버워치',옵치2:'오버워치',오버워치2:'오버워치',오버워치내전:'오버워치',롤:'리그 오브 레전드',lol:'리그 오브 레전드',마크:'마인크래프트',배그:'배틀그라운드',와우:'월드 오브 워크래프트',와포:'월드 오브 워크래프트',와우포에버:'월드 오브 워크래프트',브챗:'VRChat',vr챗:'VRChat',노래뱅:'노래 방송',노래방:'노래 방송',노가리:'저스트 채팅',저챗:'저스트 채팅',왁물원탐방:'왁물원',왁물원보기:'왁물원',롤체:'롤토체스'}))labels.set(k,v);
const stamp=/^[\s[【(‣•▶▷▸✦-]*(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)(?![\d:])[\])】\s]*/u;
function at(line){const m=line.match(stamp);return m?Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3]):null}
const clean=s=>s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&nbsp;',' ');
// Named singing sections only. A listener, an announcement and a song quiz are not performances.
export function songSection(raw){
 const s=raw.replace(/[\s~!！…♥♡·:▶╰┈🎤🎶🎵🎙️💜💛💙💗🤍💚.:_-]/gu,'');
 if(!s||/듣|감상|추천|같이보|월드컵|맞[히추]|노래퀴즈|리액션|신청받|공개|이야기|예정|공지|까지|뱅종|노래방송출|다음|내일|관련|이후|마무리|종료|끝|후기|클립|컨텐츠소개|노래방금지/.test(s))return '';
 if(/^(?:[1-9]부|후열|전열|후여르르|짧은|짧게|즉석|게릴라|잠깐|잠시|갑자기|소소한|미니|간단한|간단하게|조금|살짝|가볍게|오타쿠|새벽|감성|잔잔한|본격|본격적인|랜덤|제이팝|JPOP|케이팝|KPOP|애니|싱크룸|VR|버츄얼|코인|코노|앵콜|앙코르)*(?:노래(?:뱅|방송?|타임|시간|연습|한곡|한소절|부르기|를부르기|불러주기)|[징주릴챤세아]래뱅|흥얼뱅|노래부르는시간|듀엣노래|노래교실)(?:[1-9]부|시작(?:합니다)?|ON|입장|타임|하기|입니다|가동|재개|파트[1-9]|[1-9]탄|노래시작|열기|첫곡|[1-9])?$/i.test(s))return '노래 방송';
 return ''
}

// For a one-time review: keep only timing, numerical reference and evidence level.
function songMarks(body,duration){
 const lines=clean(body).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const marks=[];
 const parse=l=>l.replace(/^([^\d\p{L}]{0,18})(?=\d+:\d\d)/u,'');
 if(lines.filter(l=>at(parse(l))!=null).length<2)return marks;
 for(let i=0;i<lines.length;i++){
  const line=lines[i],plain=parse(line);
  let t=at(plain),label=plain.replace(stamp,'');
  if(t==null){
   const match=line.match(/^(.{1,32}?)\s+(\d{1,2}:\d{2}(?::\d\d)?)$/);
   if(match){label=match[1];t=at(match[2])}
   else {let next=i+1;if(/^\([wW]\./.test(lines[next]||''))next++;t=at(parse(lines[next]||''))}
  }
  if(t==null||t<0||t>=duration)continue;
  const s=label.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'').split(/\s+\|\s+/)[0],key=s.replace(/\s/g,'');
  if(!key||/듣|감상|추천|같이보|월드컵|맞[히추]|퀴즈|리액션|신청받|공개|이야기|예정|공지|뱅종|다음|내일|관련|이후|마무리|종료|끝|후기|클립|탐방|소개|금지|다시보기|반응|노래방송출|노래방송사고|노래방배경|업로드|풀버전|멜론|노래방맵|노래방기계|챌린지|춤추|춤$|뮤비|만들|녹음본|연기|노래방점수|곡맞|노래제목|노래방이야기|장소|선곡중|BGM|브금/i.test(key))continue;
  const flag=songSection(s)?1:/^(?:노래|노래부름|노래부르기|노래를부르는|노래불러주는|노래하는|노래연습|한곡만|[1-9]부노래|노래한소절|노래한곡|즉석라이브|노래열창|노래시작|라이브노래|첫곡|앵콜곡|앙코르곡|듀엣곡|노래불러주기|무반주노래|무반주라이브|애니송노래방|후열노래)$/.test(key)?2:/^(?:(?:후열|짧게|잠깐|미니|오타쿠|즉석|새벽|싱크룸|[1-9]부|오늘의|VR|브챗|코인|본격|JPOP|애니|감성|갑자기|잔잔한|막간|방종전|간단|소소한|한밤의|심야|보컬|후반|소통|기습|오랜만에|마지막|랜덤|듀엣|짧은|번개|노가리|단체|즉흥|노래방에서|감성|커버|추억의|합방|제이팝|오타쿠|콘서트|[▶:~()/\d.+-]){0,8})(?:노래방|노래뱅|노래한곡|노래부르|노래불러|노래를부르|노래연습|노래타임|[징주릴챤세아]래뱅|흥얼뱅)/i.test(key)?3:/^[^\p{L}\d]*[🎤🎙]/u.test(label)||/^[^\p{L}\d]*[🎤🎙]/u.test(line)?4:/^[^\p{L}\d]*[🎶🎵♪♫]/u.test(label)||/^[^\p{L}\d]*[🎶🎵♪♫]/u.test(line)?5:/(?:노래를?부르기|한소절부르기|열창|무반주로부르기|[이을를]불러주기|노래를?불러주는|노래부르는|노래뱅시작|노래방시작|노래방송시작|[가-힣]래뱅$|노래타임$|노래연습시작|노래한곡$)/.test(key)?6:0;
  if(flag)marks.push([t,flag])
 }
 return marks
}

export function findSections(body,person,duration){
 const lines=clean(body).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const out=[];
 if(lines.filter(l=>at(l)!=null).length<2)return out;
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  let second=at(line),heading=line.replace(stamp,'');
  if(second===null){
   if(!/^(?:[=━─-]{2,}|【|▶|◆|■|🎮|🔹|💚)/u.test(line))continue;
   let j=i+1;
   if(/^\([wW]\./.test(lines[j]||''))j++;
   second=at(lines[j]||'');
   if(second===null)continue;
  }
  if(second>=duration||/^(?:└|ㄴ|↳)/u.test(heading))continue;
  let title=heading.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'').split(/\s+\|\s+/)[0].replace(/\s+(?:시작|접속|시작합니다)$/,'');
  let name=labels.get(key(title));
  if(!name||corners.includes(name)&&corners[person]!==name)continue;
  if(!out.some(([t,n])=>t===second&&name===n))out.push([second,name]);
 }
 return out
}
// Members named after "w." in a timeline comment, such as "퀴즈쇼 (w. 징버거님, 비챤님)". The comment is a viewer's,
// so only plain names count: not a cutout "아이네(등신대)", a call, a song, a watched broadcast, nor a plan such as "24(월) 합방 (w. 릴파)".
const callNames=[['우왁굳','왁굳'],['아이네'],['징버거','버거'],['릴파'],['주르르','쭈르르','르르'],['고세구','세구'],['비챤']];
export function findGuests(body,person){
 const out=new Set(),lines=clean(body).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(lines.filter(l=>at(l)!=null).length<2)return [];
 for(const line of lines){
  if(/내일|낼\s|뱅종|모레|예정|다음\s?주|공지|[오낼]뱅|같이\s?보기|🎤|디코|디스코드|통화|전화|\d일(?!차)|\d\s*\([월화수목금토일]\)/.test(line))continue;
  for(const [,list] of line.matchAll(/(?<![a-z])w\s?[.\/]\s?((?:[^()[\]/|]|\([^()]*\))*)/gi))
   for(const item of list.split(/[,،、&·•]|\s+/)){
    const name=item.replace(/[^\p{L}\d()]/gu,'').replace(/님$/,'');
    callNames.forEach((all,i)=>{if(i!==person&&all.includes(name))out.add(i)})
   }
 }
 return [...out].sort()
}
export function eligible(html,archive){
 const data=id=>JSON.parse(html.match(new RegExp('id="'+id+'">(.*?)</script>','s'))[1]);
 const review=data('reviewData');
 return [...data('vodData'),...archive].map(row=>{
  const [person,id,posted,title,length,locked]=row, patch=review.vod[id]||{};
  return [person,id,posted,patch.title||title,patch.length||length,patch.locked??locked,...row.slice(6)]
 }).filter(([person,id,,title,length,locked])=>{
  const patch=review.vod[id]||{};
  return stations[person]&&/^\d+$/.test(id)&&title?.trim()&&locked===0&&/^(?:\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(length)&&(!patch.id||String(patch.id)===id)&&
   ![patch.status,review.sources['https://vod.sooplive.com/player/'+id]].some(v=>['private','deleted'].includes(v));
 }).sort((a,b)=>Number(b[1])-Number(a[1]))
}
let stop=false,next=0;
async function read(url,id,params){
 if(stop)throw Error('paused');
 const due=Math.max(next,Date.now());next=due+850;
 await wait(due-Date.now());
 if(stop)throw Error('paused');
 const res=await fetch(url,{method:params?'POST':'GET',headers:{Referer:'https://vod.sooplive.com/player/'+id,Origin:'https://vod.sooplive.com'},body:params&&new URLSearchParams(params),signal:AbortSignal.timeout(25000)});
 if([401,403,429].includes(res.status))stop=true;
 if(!res.ok)throw Error('HTTP '+res.status);
 return res.json()
}
// Titles the member used during the broadcast (TITLE_HISTORY) or chapters the member made (BJ).
// SOOP's AI chapters come in data_ai. They are headlines about what was said, so they are not read.
export async function chapterTitles(id,request=read,onResponse){
 const response=await request('https://stbbs.sooplive.com/api/chapter/Controllers/ChapterListController.php?nTitleNo='+id+'&szFileType=REVIEW',id);
 const {result,data,data_type}=response;
 if(result!==1||!['BJ','TITLE_HISTORY'].includes(data_type)||!Array.isArray(data)||response.title_no!=null&&String(response.title_no)!==String(id))throw Error('check-chapters');
 onResponse?.(response);
 return data.map(c=>c?.title).filter(t=>typeof t==='string')
}
// guests, if given, collects the members named in the comments.
export async function inspect(row,request=read,guests=new Set()){
 const [person,id,,title,length]=row;
 const duration=length.split(':').reduce((a,s)=>60*a+Number(s),0);
 const seen=new Set(),out=[];
 for(let page=1,cursor={};page<=100;page++){
  const {result,data}=await request('https://api.m.sooplive.com/station/comment/a/list',id,{nTitleNo:id,nPageNo:page,nOrderType:1,nRowsPerPage:100,...cursor});
  if(result!=1||!Array.isArray(data?.list)||data.writer_id!==stations[person]||!data.title?.trim())throw Error('check-source');
  const before=seen.size;
  for(const c of data.list){
   if(c.title_no!=id||!/^\d+$/.test(c.p_comment_no)||seen.has(c.p_comment_no))continue;
   seen.add(c.p_comment_no);
   if(!c.comment||!/(?:\d:\d\d|타임라인|탐라|타임스탬프)/.test(c.comment))continue;
   const texts=[c.comment];
   if(+c.c_comment_cnt>0&&(c.comment.match(/\d:\d\d/g)?.length>=3||/타임라인|탐라|타임스탬프/.test(c.comment))){
    const {CHANNEL}=await request('https://stbbs.sooplive.com/api/bbs_memo_action.php',id,{nStationNo:c.station_no,nBbsNo:c.bbs_no,nTitleNo:id,bj_id:data.writer_id,nParentCommentNo:c.p_comment_no,nBoardType:105,szAction:'get_reply'});
    const replies=CHANNEL?.DATA?.list_data;
    if(!Array.isArray(replies)||Number(c.c_comment_cnt)>replies.length)throw Error('check-replies');
    for(const r of replies)if(r.p_comment_no==c.p_comment_no&&r.user_id&&r.user_id===c.user_id&&r.comment)texts.push(r.comment)
   }
   for(const t of texts)for(const [s,k] of songMarks(t,duration))out.push([s,k,String(c.p_comment_no)]);
  }
  if([0,'0',false,'N'].includes(data.has_more))return out.sort((a,b)=>a[0]-b[0]);
  if(before===seen.size)break;
  const last=data.list.at(-1);
  cursor={nStationNo:last.station_no,nBbsNo:last.bbs_no,nLastParentCommentNo:last.p_comment_no}
 }
 throw Error('check-pagination')
}
async function main(){
 const html=readFileSync('isegyeidol/index.html','utf8');
 const rows=eligible(html,JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8')));
 registerGames(rows);
 const file=process.argv[2];if(!file?.endsWith('.jsonl'))throw Error('Provide a private .jsonl checkpoint path outside the repo');
 const done=new Map();
 if(existsSync(file))for(const line of readFileSync(file,'utf8').split('\n').filter(Boolean)){
  const {id,checked,length,posted,person}=JSON.parse(line);done.set(id,{checked,length,posted,person})
 }
 const ids=new Set(process.argv.slice(3));
 for(const id of ids)if(!/^\d+$/.test(id))throw Error('Expected numeric replay IDs');
 const queue=rows.filter(([person,id,posted,,length])=>{
  if(ids.size&&!ids.has(id))return false;
  const d=done.get(id);
  return !d||d.person!==person||d.posted!==posted||d.length!==length||Date.now()-d.checked>86400000*7
 }).sort((a,b)=>Number(/노래|싱크룸|하이네|콘서트|흥얼뱅|래뱅|마이크|노가리|소통/.test(b[3]))-Number(/노래|싱크룸|하이네|콘서트|흥얼뱅|래뱅|마이크|노가리|소통/.test(a[3])));
 console.log('eligible',rows.length,'pending',queue.length);
 let cursor=0,fail=0,success=0;
 async function worker(){
  while(!stop&&cursor<queue.length){
   const row=queue[cursor++], [person,id,posted,,length]=row;
   try{
    const guests=new Set(),sections=await inspect(row,read,guests);
    appendFileSync(file,JSON.stringify({id,person,posted,length,checked:Date.now(),sections,guests:[...guests].sort()})+'\n');
    if(sections.length)console.log('SONG',id,JSON.stringify(sections));
    if(++success%100===0)console.log('checked',success);
   }catch(e){
    console.warn(id,e.message.slice(0,55));fail++;
    if(fail>=12&&!success)stop=true
   }
  }
 }
 await Promise.all(Array.from({length:4},worker));
 console.log({success,fail,remaining:queue.length-cursor});if(fail||stop)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
