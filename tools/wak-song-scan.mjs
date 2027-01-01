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
  if(!flag)continue;
  // Emit only matched dictionary tokens, never the text of a comment.
  const kind=key.match(/노래방송|노래뱅|[징주챤세아릴]래뱅|흥얼뱅|노래방|노래한곡|노래(?:를)?부르기|노래불러주기|노래연습|노래타임|노래한소절|노래시간|노래를?부르|노래를?불러|노래부름|애니송|무반주|노래열창|노래시작|한소절부르기|열창|(?:[이을를])불러주기|앙코르곡|듀엣곡|앵콜곡|첫곡|마지막곡|노래교실|노래|불러주는|부르는|불러주기|라이브|아카펠라|듀엣|듀오|가창|보컬|싱크룸|어쿠스틱|마이크/)?.[0]||'';
  const danger=key.match(/출석|테스트|방음|설정|셋팅|세팅|노래방송출|누구|ASMR|방송에서|화면|취소|심사|후열예고|가고싶|노래방송하|반주기|점수|기계|모드|배경|에코|무슨|얘기|썰|레전드|소리|음향|노래방에|부르고싶|안부르|안해|안하|곧|한번도|춤|노래방이|가면|가서|갔|가고|걱정|온김에|왜|시켜|금지|비하인드|방송중|실수|형식|사고|곡이|음원|원곡|유튜브|다른사람|도네|신청하기|아이봤|징이봤|주이봤|고이봤|릴이봤|챤이봤|소개|부르기전|노래방전|노래방버전|안할|훈수|선생님|코치|노래틀|틀어|노래방가|노래방다|노래방할|노래뱅할|가수|노래방송을|부르려|부르면|웃음|못하|못부르|반응|선곡|추천|모음|하이라이트|월드컵|게임|대회|축제|가왕|가요제|파트분배|이상형|버스킹|영도|광고|뮤직비디오|제목|커버영상|보는|시청|노래방송시|룰렛|오디션|예선|본선|노래방송해|리뷰|가사|금액|듣기|노래방송언제|합격|탈락|도방|떼창유도|탐방|내기/i)?.[0]||'';
  const live=key.match(/(?:우왁굳|아이네|징버거|릴파|주르르|고세구|비챤|왁굳|아잉네|챠니|세구|르르|버거|이네)(?:님|의|가|이|의노래|노래|노래방|노래뱅)?(?:부르기|부르는|불러|열창|한소절|듀엣|무반주|라이브)|[징릴주챤세아]래뱅|흥얼뱅|한소절|한곡|노래한곡|노래뱅|노래방송|아카펠라|듀엣|노래타임|열창|무반주|생라이브|노래연습|노래부르기|노래불러주기|첫곡|앵콜곡|막곡|마지막곡|연속으로|노래시작|라이브로|즉흥곡|마지막노래|노래한소절|노래를부르기|노래해주|부르기시작|노래교실/)?.[0]||'';
  const self=/우왁굳|아이네|징버거|릴파|주르르|고세구|비챤|챠니|아잉네|왁굳|세구|르르|부가땅/.test(key);
  if([4,5].includes(flag)&&!kind&&!danger&&!live)continue;
  marks.push([t,flag,kind,danger,live,self?1:0,Math.min(60,key.length),at(plain)==null?1:0])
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
   for(const t of texts)for(const result of songMarks(t,duration))out.push(result);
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
 const ids=new Set(("115861771 115894243 116057981 116183997 116267007 116457011 116473113 116578255 116960667 117350245 117423747 118207703 118228193 118507989 118770385 118846861 118977465 119130429 119344757 119427623 119528563 119536595 120013445 120162397 120249903 120273457 120526125 120607399 120617899 121023683 121375673 121754463 122128973 122145483 122774363 122957865 123224027 123281115 123799967 123800517 124683781 124773561 124785857 124893363 124966491 125158353 125447835 125451053 125454265 125523361 125538285 125544857 125686837 125800793 125896387 125973677 125990615 126149275 126437535 126530883 126799897 126807635 126838159 126873263 127059579 127186369 127334535 127349617 127457229 127552119 127707577 128099923 128372919 128374093 128634821 128694791 128699673 128701889 128997633 129101127 129102469 129274259 129277797 129488137 129756573 129762787 129776243 129842799 129949179 130051603 130139477 130516309 130566731 130593339 130675445 130781517 130959847 131052255 131057043 131304331 131312411 131522125 132068705 132146947 132214337 132341311 132349869 132352583 132536813 132815797 132819729 133114425 133184765 133492927 133499533 133593161 133774797 133845739 133973615 134155911 134216697 134249341 134349443 134364949 134437085 134551037 134634213 134740249 134812609 134889461 134890341 134906227 134908679 134936313 135003827 135047061 135141215 135238715 135406517 135514889 135614647 135733683 135737085 135823383 135824311 135832701 135991091 136020061 136027105 136097159 136111937 136133267 136192739 136274703 136315607 136387921 136409727 136415363 136583555 136958367 136975509 137166535 137354139 137365819 137558277 137835995 137947559 138047917 138234271 138268431 138338393 138364667 138464585 138554951 138651713 138949807 138950081 139251053 139343497 139539933 139550655 139599201 139645505 139845057 140297799 140393463 140397147 140422425 140422885 140519605 140793019 140897383 140998753 141200301 141750385 141798881 141862647 141884997 142071419 142257521 142422359 142554501 142645193 142756469 142846427 142957599 143035719 143037003 143224301 143233347 143238437 143246265 143395577 143700587 143717847 143811175 144204983 144301391 144301413 144490615 144497405 144879045 144977699 145270695 145528019 145622855 145651359 145739215 145912339 145912385 146024305 146231147 146236175 146318419 146419757 146533539 146681271 146701295 147012081 147024999 147222061 147707263 147905503 147907437 147907761 147909247 147911249 148117967 148292837 148301147 148303335 148305317 148380471 148409311 148414637 148615005 148804291 149077439 149090175 149273929 149331107 149347411 149369607 149370339 149372127 149570399 149571143 149669805 149963789 149993751 150293407 150296127 150491841 150584485 150698343 150705065 150807809 151132417 151195963 151308265 151532845 151911005 151937897 152028329 152032317 152033729 152140741 152236291 152552957 152638247 152642153 152748329 153282351 153348563 153473625 153881183 154392401 154560771 154772119 154877517 154958405 154963623 154963639 154963821 155083751 155273111 155342249 155474283 155656923 155755203 156247891 156455933 156816797 156820715 156931793 157325951 157601425 157894287 158082393 158255919 158720623 158837729 158869377 158963573 159068369 159255663 159339905 159428509 159731043 159912537 159945281 160706715 160722031 160770027 160899135 160905875 161210299 161490071 161573315 161584381 161887577 162269205 162700063 162845979 163029171 163150877 163802831 163808629 164199211 164388957 164459903 164466633 164541005 164764385 165119699 165613863 165614075 165897189 166061099 166093747 166669435 167199163 167290133 167462595 167658909 167816887 167943721 168036939 168262237 168330139 168339813 168546441 168637855 168925029 169128937 169323871 169507457 169773383 169795183 169889305 169987023 170063037 170073663 170090007 170689383 171063859 171083851 171461165 171578571 171895449 171952455 172070029 172182519 172732289 172850003 172942099 173138297 173423339 173701669 174184675 174266747 174368885 174493933 174609743 174789513 174805679 175040503 175063755 175925947 176278549 176280297 176302487 176608373 176939111 177081553 177085663 177094415 177199109 177280411 177309995 177411329 177415763 177504987 177602863 177619389 177620737 177795151 177887171 177910901 177981071 178014725 178204043 178204461 178281229 178396775 178476515 178479793 178483319 178663665 178748009 179036423 179421417 179449397 179622065 179723469 180171797 180274293 180290381 180460013 180466663 180622631 180694107 180786343 180809675 181097331 181201639 181385181 181560569 181569717 181636929 181812133 181820571 181990241 182064069 182394697 182400429 182411399 182438963 182824999 182932377 183405629 183425783 183624917 184021615 184711813 184881995 185183541 185367787 185376509 185787757 185985973 186073503 186077173 186079481 186465717 186586589 186679869 186798379 187192081 187203821 187302587 187400793 187501177 187690467 188630953 188653807 188848113 189053017 189140707 189303731 189427875 189846979 190125431 190296803 190361953 190701757 190774937 190888739 190897723 190950687 191087353 191290935 191365423 191549773 191586617 191745357 191797409 192486777 192588911 192803979 192993201 192993391 193447815 193468225 193484779 193633339 193867617 193965985 194232409 194330709 194847317 194867269 195811341 195825469 195902013 196018709 196127833 196193157 196195403 196295499 196381607 196498491 196596569 197035147 197169967 197239245 197364913 197366427 197660229 197663023 197770291 197858703 197962359 198144591 198321725 198498881 198514935 198606073 198608107 198699171 198701585 198705619 198708215 198947763 198976865 199056185 199150821 199222245 199615123 199615469 199698025 199700507 199756915 199794153 199895891 199896309 199975157 200001231 200029505 200117563 200382225 200464031 200478527 200574611 200575175 200663225 200669339 200758435 200921975 201217269 201590975 201770551 201775269 201941307 202401519 202464957 202581331 203145205 203491327 204015227 204159465 204328907 204335247 204600767 204774043 204799763 204884827 204964229 205053443 205055973 205780287 205976649 205977717 206069081 206422947 207071589 207489735 207768579 208102977 208462185 208462447 208615515 208822405 208847185 209452551 209739179 210295835 210457095 210747583 210821185 210833613 210926747 210926997 211177285 211264813 211281489 211384187 211478763 211492243 211936413 212259511 212454797 212564369 213079839 213096863 213188027 213275083 213360609 213620309 213782923 213783323 213935375 213969661 214060803 214240769 214705567 214857517 214954793 215068727 215150949 215249199 215354063 215607133 215687437 216190903 216203699 216314027 216425309 216435857").split(' '));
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
