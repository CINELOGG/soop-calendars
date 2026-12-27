// Offline checks for tools/wak-auto.mjs against the current repository data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chapterStatus,replayOrigin,readBroad,applyLive,writeLive,titlePeople,chapterPeople,castTitle,readReplay,applyVods,repeatCheck,applyGuests,setBlock,readPost,applyPosts,writePosts,block,kst,kstMs} from '../tools/wak-auto.mjs';
const text=readFileSync('live.json','utf8'),html=readFileSync('isegyeidol/index.html','utf8');
// A block saved over several lines is read the same and is written back once, on one line.
const spread=html.replace(/(<script [^>]*id="notices"[^>]*>)(.*?)(<\/script>)/s,(_,a,b,c)=>a+JSON.stringify(JSON.parse(b),null,1).replaceAll('<','\\u003c')+c);
assert(spread.split('\n').length>html.split('\n').length+20);
assert.deepEqual(block(spread,'notices'),block(html,'notices'));
assert.equal(setBlock(spread,'notices',block(html,'notices')),setBlock(html,'notices',block(html,'notices')));
const later=kst(kstMs(JSON.parse(text).waktaverse.liveChecked)+30*60000),today=later.slice(0,10);
// Stations: subscriber-only and password broadcasts are kept and labelled.
const start=Date.parse(today+'T00:00:05+09:00');
const on={userId:'ecvhao',broadNo:7,broadTitle:' 제목 ',subscriptionOnly:0,isPassword:false,broadStart:new Date(start).toISOString()};
assert.equal(readBroad(null,'ecvhao',later),null);
assert.deepEqual(readBroad(on,'ecvhao',later),{id:'7',title:'제목',date:today,start:kst(start).slice(11,16)});
assert.equal(readBroad({...on,subscriptionOnly:2},'ecvhao',later).title,'[구독 전용] 제목');
assert.equal(readBroad({...on,isPassword:true},'ecvhao',later).title,'[비번방] 제목');
assert.equal(readBroad({...on,broadStart:'2020-01-01T00:00:00Z'},'ecvhao',later).date,today);
for(const bad of [{},undefined,{...on,userId:'x'},{...on,broadTitle:''}])assert.throws(()=>readBroad(bad,'ecvhao',later));
assert.deepEqual(titlePeople('고잘알 (w. 징버거, 비챤, 빈스)',5),[2,5,6]);
assert.equal(titlePeople('고세구 이야기',0),null);
assert.deepEqual(titlePeople('롤 후열 (w. 세구,릴파)',6),[3,5,6]);assert.equal(titlePeople('먹방 (w. 버거킹)',6),null);
assert.equal(castTitle(['퀴즈','퀴즈 (w. 비챤)','퀴즈 (w. 비챤, 릴파) '],5),'퀴즈 (w. 비챤, 릴파)');
// Merge: a new broadcast, a kept start date, an ended one, and no going back in time.
const state={liveChecked:today+' 00:01',live:[{date:'2026-01-01',member:0,id:'7',title:'old',seen:'2026-01-01 23:00',active:true},{date:today,member:2,id:'8',title:'end',seen:today+' 00:01',active:true}]};
const stations=[{id:'7',title:'new',date:today},null,null,{id:'9',title:'메리 크리스마스!',date:today},null,null,null];
const plan={date:today,member:3,post:'55',title:'겨울 합동 공연',kind:'합방',participants:[3,4]};
const next=applyLive(state,{checked:later,stations},[plan]);
assert.equal(next.live[0].date,'2026-01-01');assert.equal(next.live[0].title,'new');assert.equal(next.live[0].seen,later);
assert.equal(next.live[1].active,false);assert.equal(next.live[1].seen,today+' 00:01');
assert.deepEqual(next.live[2],{date:today,member:3,id:'9',title:'메리 크리스마스!',seen:later,active:true,post:'55',participants:[3,4]});
assert.equal(applyLive(next,{checked:today+' 00:00',stations},[]),next);
const all=Array(7).fill('failed'),some=applyLive(state,{checked:later,stations:['failed',...stations.slice(1)]},[]);
assert.equal(applyLive(state,{checked:later,stations:all},[]),state);
assert.deepEqual(some.live[0],state.live[0]);assert.equal(some.live[1].active,false);
// Verify the same rule runs offline and on the deployed page.
const matcher=source=>source.match(/function verifiedLive\([\s\S]*?function broadcastMatch\([\s\S]*?\n}/)[0];
assert.equal(matcher(html),matcher(readFileSync('tools/wak-auto.mjs','utf8')));
const award={date:today,member:5,kind:'행사',title:'SOOP 스트리머 대상',post:'10691525304',participants:[3,5]};
const noon={date:today,member:5,id:'299576053',title:'시네티.... 잠자던 세구를 깨웠겠다...',active:true,seen:today+' 00:01'};
const link=(entry,plans,channel=entry)=>applyLive({liveChecked:state.liveChecked,live:[entry]},
 {checked:later,stations:[null,null,null,null,null,channel,null]},plans).live[0];
for(const entry of [noon,{...noon,post:award.post}]){
 const result=link(entry,[award]);
 assert.equal(result.post,undefined);assert.equal(result.participants,undefined);
 assert.equal(result.title,noon.title);assert.equal(result.seen,later)
}
assert.equal(link({...noon,post:award.post},[award],'failed').post,award.post);
const dinner={...noon,id:'123',title:award.title};
assert.equal(link(dinner,[award]).post,award.post);
for(const p of [{...award,cancelled:true},{...award,kind:'휴방'},{...award,member:4}])
 assert.equal(link(dinner,[p]).post,undefined);
const plans=[{...award,event:'main'},{...award,event:'after'}];
assert.equal(link(dinner,plans).event,undefined);
assert.equal(link({...dinner,post:award.post,event:'after'},plans,{...dinner,title:'새 제목'}).event,'after');
assert.equal(link({...dinner,post:award.post},plans).event,undefined);
assert.equal(link({...noon,id:'55',post:'88'},[award]).post,'88');
// A summary and a live title seldom use the same words. Scope replacements to
// this member even when the old FM post is still used by another member.
const ordinary={...award,kind:'콘텐츠',post:'200',source:'cafe',title:'징니티 옷장털기',participants:[5]};
const other={...ordinary,member:3,source:'fm',post:'100'};
const first={...noon,id:'333',title:'해피 크리스마스 ~~ ......'};
assert.equal(link(first,[ordinary]).post,'200');
assert.equal(link({...first,post:'100'},[ordinary,other]).post,'200');
assert.equal(link({...first,post:'100',event:'late'},[{...ordinary,event:'early'}]).post,'100');
assert.equal(link(first,[ordinary,{...ordinary,event:'late'}]).post,undefined);
assert.equal(link(first,[{...ordinary,cancelled:true}]).post,undefined);
assert.equal(link(first,[{...ordinary,kind:'휴방'}]).post,undefined);
const evening={...ordinary,time:'20:00'};
const earlier={...first,seen:today+' 13:25',active:false};
assert.equal(link(earlier,[evening],null).post,undefined);
assert.equal(link({...earlier,seen:today+' 20:05'},[evening],null).post,'200');
// Early check, different titles, no prior post or event. The boundary is inclusive in KST.
const earlyCheck=(time,planTime='21:00',kind='콘텐츠')=>{
 const stations=Array(7).fill(null);
 stations[first.member]={date:today,title:first.title,id:first.id};
 const result=applyLive({liveChecked:'',live:[]},{checked:today+' '+time,stations},[{...ordinary,time:planTime,kind}]);
 return result.live[0].post
};
assert.equal(earlyCheck('20:04'),'200');
assert.equal(earlyCheck('20:04','20:30'),'200');
assert.equal(earlyCheck('19:30'),'200');
assert.equal(earlyCheck('19:29'),undefined);
assert.equal(earlyCheck('20:04','21:00','행사'),undefined);
assert.equal(earlyCheck('13:25','20:00'),undefined);
const pastLive={...earlier,date:'2025-01-01',seen:'2025-01-01 23:00',post:'100'};
assert.deepEqual(link(pastLive,[{...ordinary,date:pastLive.date}],null),{...pastLive,post:'200'});
assert.deepEqual(link(pastLive,[],null),pastLive);
// A collaboration that ends mid-stream: names in the old title go, notice and title-less records stay.
const joint={date:today,member:5,id:'20',title:'퀴즈 (w. 징버거, 비챤)',seen:today+' 00:01',active:true,participants:[2,5,6]};
const retitle=(item,title,entries=[])=>applyLive({liveChecked:today+' 00:01',live:[item]},{checked:later,stations:[null,null,null,null,null,{id:'20',title,date:today},null]},entries).live[0];
const alone=retitle(joint,'혼자 게임 (w. 쿠빈)');
assert.equal(alone.participants,undefined);assert.deepEqual(alone.earlier,[{title:joint.title,participants:[2,5,6],seen:joint.seen}]);
assert.deepEqual(retitle(joint,joint.title).participants,[2,5,6]);assert.equal(retitle(joint,joint.title).earlier,undefined);
assert.deepEqual(retitle(joint,'2부 (w. 릴파)').participants,[3,5]);
assert.deepEqual(retitle(alone,'다시 (w. 릴파)').participants,[3,5]);
const noted={date:today,member:5,post:'9',kind:'합방',participants:[2,5,6]};
assert.deepEqual(retitle({...joint,post:'9'},'쉬는 시간',[noted]).participants,[2,5,6]);
assert.deepEqual(retitle({...joint,title:'크리스마스 합방'},'크리스마스 합방!').participants,[2,5,6]);
// A notice that leaves someone out does not hide a guest named in the title, with or without a broadcast of their own.
const partly={...noted,participants:[2,5]},open={...joint,post:'9',participants:[2,5]};
assert.deepEqual(retitle(open,joint.title,[partly]).participants,[2,5,6]);
const over=retitle({...open,participants:[2,5,6]},'쉬는 시간',[partly]);
assert.deepEqual(over.participants,[2,5]);assert.deepEqual(over.earlier[0].participants,[2,5,6]);
assert.deepEqual(retitle({...joint,post:'9'},'쉬는 시간',[noted,{...noted,post:'8',participants:[0,5]}]).participants,[2,5,6]);
for(const [title,people] of [['세돌더빙게임 w. 주르르, 고세구',[2,4,5]],['첫 도전 w.우왁굳,하치,여르미',[0,2]],['더빙게임 (릴파,비챤,뢴트)',[2,3,6]],
 ['그림 (모몽가 코스프레를 한 고세구 당첨) !sr',null],['고세구 리스닝파티',null],['(w. 쿠빈) / 고세구 방송 보기',null],['내전 w.하치 / 고세구 보기',null]])
 assert.deepEqual(titlePeople(title,2),people,title);
const current=JSON.parse(text).waktaverse;
assert.equal(writeLive(text,current).trim(),text.trim());
assert.deepEqual(JSON.parse(writeLive(text,next)).popular,JSON.parse(text).popular);
// Replays.
const vod={user_id:'ecvhao',title_no:99999999999,reg_date:'2026-12-23 16:17:08',auth_no:107,title_name:'x',ucc:{file_type:'REVIEW',total_file_duration:13214800,category_tags:['버추얼']}};
const row=readReplay(vod,0);
assert.deepEqual(row,[0,'99999999999','2026-12-23','x','3:40:14',1,'버추얼',null,'2026-12-23']);
assert.equal(readReplay({...vod,user_id:'y'},0),null);assert.equal(readReplay({...vod,auth_no:102},0),null);
// A part after midnight keeps the day its broadcast began. An impossible day in the address is ignored.
const part=key=>readReplay({...vod,reg_date:'2026-12-08 02:36:57',ucc:{...vod.ucc,total_file_duration:3600000,thumb:'//videoimg.sooplive.com/php/SnapshotLoad.php?rowKey='+key+'_2BB7E424_299424491_2_r&column=2'}},0)[8];
assert.equal(part('20261207'),'2026-12-07');assert.equal(part('20261208'),'2026-12-08');
for(const bad of ['20261209','20261101','x'])assert.equal(part(bad),'2026-12-08');
const archive=JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8')),known=block(html,'vodData')[0];
const grown=applyVods(html,archive,{checked:later,rows:[known,archive[0],row]});
assert.deepEqual(grown.added,[row]);assert.equal(block(grown.html,'vodData').length,block(html,'vodData').length+1);
assert.equal(block(grown.html,'syncData').vodUpdated,later);
assert.equal(block(applyVods(html,archive,{checked:later,rows:[row],failed:['x']}).html,'syncData').vodChecked,block(html,'syncData').vodChecked);
// Only the first check after 10:02 and 17:12 is stored when nothing is new.
const at=(stamp,extra={})=>setBlock(html,'syncData',{...block(html,'syncData'),vodChecked:stamp,...extra});
const repeat=(was,now)=>repeatCheck(at(was),applyVods(at(was),archive,{checked:now,rows:[known]}).html);
assert.equal(repeat('2026-12-24 10:25','2026-12-24 10:56'),true);assert.equal(repeat('2026-12-24 10:25','2026-12-24 17:12'),false);
assert.equal(repeat('2026-12-24 17:25','2026-12-25 09:00'),true);assert.equal(repeat('2026-12-24 17:25','2026-12-25 10:02'),false);
assert.equal(repeat('2026-12-20 17:25','2026-12-25 09:00'),false);
assert.equal(repeatCheck(at('2026-12-24 10:25'),applyVods(at('2026-12-24 10:25'),archive,{checked:'2026-12-24 10:56',rows:[row]}).html),false,'a new replay is always stored');
// Title names always count, comment names only add, and a failed reading keeps what was found.
const free=[...row];free[5]=0; // The fixture above is for subscribers only.
const pair=setBlock(applyVods(html,archive,{checked:later,rows:[free]}).html,'guestData',{});
const read=(guests,extra={})=>({id:row[1],person:row[0],posted:row[2],length:row[4],sections:[],guests,...extra});
const guestsOf=page=>block(page,'guestData')[row[1]];
const found=applyGuests(pair,archive,[read([5])]);
assert.deepEqual(guestsOf(found)?.[3],[5]);assert.equal(guestsOf(found)[0],row[0]);
assert.equal(applyGuests(found,archive,[]),found);assert.equal(guestsOf(applyGuests(found,archive,[read([])]))?.[3].length||0,0);
assert.equal(guestsOf(applyGuests(pair,archive,[read([5],{length:'1:11'})]))?.[3].length||0,0,'another version of the replay');
const cast=applyGuests(found,archive,[read([5],{cast:[2],castTitle:'퀴즈 (w. 징버거)'})]);
assert.deepEqual(guestsOf(cast).slice(3),[[5],[2],'퀴즈 (w. 징버거)']);assert.deepEqual(guestsOf(applyGuests(cast,archive,[read([5])])).slice(3),[[5],[2],'퀴즈 (w. 징버거)'],'chapters that could not be read stay');
assert.deepEqual(chapterPeople(['8시) 퀴즈 (w. 징버거, 비챤, 빈스) / 혼자','혼자 (w. 쿠빈)','내일 (w. 릴파)','영화 (w.주르르,아이네?)'],5),[2,4,6]);
// Board posts: public posts by the member only, whatever they are about.
const raw={title_no:500,user_id:'jingburger1',auth_no:101,reg_date:'2026-12-23 18:26:38',title_name:' 잡담 '};
assert.deepEqual(readPost(raw,2),[2,'500','2026-12-23 18:26','잡담']);
assert.equal(readPost({...raw,title_name:''},2)[3],'제목 없는 글');
for(const bad of [undefined,{...raw,auth_no:107},{...raw,user_id:'fan'},{...raw,title_no:'x'},{...raw,reg_date:''}])assert.equal(readPost(bad,2),null);
const stored=[[2,'500','2026-12-23 18:26','잡담'],[3,'450','2026-12-22 10:00','다른 멤버'],[2,'400','2026-12-22 09:00','지운 글'],[2,'100','2026-01-01 09:00','옛 글']];
const seen=applyPosts(stored,{boards:[{member:2,rows:[[2,'501','2026-12-23 19:00','새 글'],[2,'500','2026-12-23 18:26','고친 제목']],from:'2026-12-20 00:00'}]});
assert.equal(seen.added,1);assert.deepEqual(seen.posts.map(p=>p[1]),['501','500','450','100']);assert.equal(seen.posts[1][3],'고친 제목');
// A board that could not be read removes nothing.
assert.equal(applyPosts(stored,{boards:[{member:2,rows:[],from:null}]}).changed,false);
const saved=readFileSync('isegyeidol/waktaverse-posts.json','utf8');
assert.equal(writePosts(applyPosts(JSON.parse(saved).posts,{boards:[]}).posts),saved);
console.log('PASS auto update');
// Same stream, different segments. Identify a live award broadcast and keep
// the original noon title separate when it is the only evidence.
const awardsLive={...noon,title:'5시) 2026 SOOP 숲 스트리머 대상 시상식 참가~!'};
assert.equal(link(noon,[award],awardsLive).post,award.post);
assert.equal(link({...awardsLive,post:award.post},[award],null).post,award.post);
// A saved notice survives a title change. An old stream number alone cannot restore a missing link.
for(const [member,id,post] of [[4,'299579807','10691525304'],[6,'299580409','22317016']]){
 const date='2026-12-26',after={date,member,id,title:'시상식 뒤풀이',active:false,seen:date+' 23:55'};
 const match=entry=>applyLive({liveChecked:after.seen,live:[entry]},
  {checked:'2026-12-27 00:25',stations:Array(7).fill(null)},[{...award,date,member,post}]).live[0];
 assert.equal(match({...after,post}).post,post);
 assert.equal(match(after).post,undefined)
}
for(const title of ['SOOP 스트리머 대상자 발표','SOOP 스트리머 대상 같이보기','SOOP 스트리머 대상 불참',
 'SOOP 스트리머 대상 관련 공지','스트리머 대상 시상식','시네티 SOOP 스트리머 대상 예고'])
 assert.equal(link({...noon,title},[award]).post,undefined,title);
assert.equal(link(awardsLive,[{...award,title:'대상'}]).post,undefined);
assert.equal(link(awardsLive,[{...award,kind:'휴방'}]).post,undefined);
assert.equal(link(awardsLive,[{...award,cancelled:true}]).post,undefined);
assert.equal(link(awardsLive,plans).post,undefined);
const awardPair=applyLive({liveChecked:'',live:[awardsLive,{...awardsLive,id:'876'}]},
 {checked:later,stations:Array(7).fill(null)},[award]);
assert.ok(awardPair.live.every(l=>!l.post));
console.log('PASS event title changes, incomplete mentions and ambiguous matches');
// SOOP awards may use the Korean brand or a short title with an attendance verb.
for(const title of ['숲 스트리머 대상 발표날~! (슈퍼캐치 받고싶다)','2026 SOOP 시상식 가요~~ >.<',
 '숲 스트리머 대상 시청자 여러분 감사합니다', '2026년 숲 시상식 참석합니다!','2026 SOOP 시상식 참여합니당 감사합니다!'])
 assert.equal(link({...noon,title},[award]).post,award.post,title);
for(const title of ['숲 스트리머 대상자','SOOP 시상식','SOOP 시상식 가요?','숲 시상식 같이 보기',
 'SOOP 시상식 참가 안 합니다','숲 스트리머 대상 뒤풀이','시네티 숲 시상식 참석합니다','타사 시상식 참가',
 '숲 스트리머 대상 못 간다 ㅠ','SOOP 스트리머 대상 안간다','숲 스트리머 대상 투표해주세요',
 '숲 스트리머 대상 시청','SOOP 스트리머 대상 시청 중','숲 스트리머 대상 후기','SOOP 시상식 가요제','숲 스트리머 대상 예고','SOOP 시상식 참석 연습'])
 assert.equal(link({...noon,title},[award]).post,undefined,title);
assert.equal(link({...noon,title:'숲 시상식 참석합니다'},[{...award,title:'SOOP 게임 대상'}]).post,undefined);
assert.equal(link({...noon,title:'숲 시상식 참석합니다'},plans).post,undefined);
const replaySlots=src=>src.match(/const vodTimes=(\[.*?\]);/)[1];
assert.equal(replaySlots(html),replaySlots(readFileSync('tools/wak-auto.mjs','utf8')));
console.log('PASS awards aliases, attendance and replay schedule parity');

const source={...vod,ucc:{...vod.ucc,thumb:'https://example.test/?rowKey=20261223_2BB7E424_299424491_2_r&column=2'}};
const origin=replayOrigin(source,row);
assert.deepEqual(origin,['299424491',2,0,'2026-12-23']);
assert.equal(replayOrigin(vod,row),null);
assert.equal(replayOrigin({...source,broad_no:2222222},row),null);
assert.equal(replayOrigin(source,[...row.slice(0,8),'2026-12-22']),null);
const info=applyVods(html,archive,{checked:later,rows:[row],broadcasts:{[row[1]]:origin}});
assert.deepEqual(block(info.html,'syncData').broadcasts[row[1]],origin);
console.log('PASS broadcast identity and split metadata');

const sampleChapter={result:1,data_type:'BJ',data_cnt:1,data:[{time_sec:61,time_stamp:'01:01',title:'시작'}],data_ai:[]};
const publicRow=readReplay({...vod,auth_no:101},0);
assert.deepEqual(chapterStatus(publicRow,sampleChapter),{status:'found',count:1});
assert.equal(chapterStatus(publicRow,{...sampleChapter,title_no:'111'}).status,'failed');
assert.equal(chapterStatus(publicRow,{...sampleChapter,data:[],data_cnt:0}).status,'empty');
assert.equal(chapterStatus(publicRow,{...sampleChapter,data:[]}).status,'failed');
assert.equal(chapterStatus(row,sampleChapter).status,'failed');
console.log('PASS public native chapter status without text or account metadata');
