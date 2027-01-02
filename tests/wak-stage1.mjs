// Run node build.mjs first. Execute the shipped calendar logic with a small DOM test double.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync(f,'utf8');
const original=read('dist/index.html'), archive=read('dist/waktaverse-history.json');
const updateBlock=(page,id,data)=>page.replace(new RegExp('(<script [^>]*id="'+id+'"[^>]*>).*?(</script>)'),(_,start,end)=>start+JSON.stringify(data)+end);
const fixtureNotices={checked:'2026-12-20 03:03',liveChecked:'2026-12-20 03:03',target:'2026-12-19',live:[],
 entries:[{member:1,date:'2026-12-20',time:'19:30',source:'soop',post:'42',kind:'방송',title:'demo'},
          {member:2,date:'2026-12-20',time:'',source:'fm',post:'43',kind:'방송',title:'unverified',note:'방송 예상'}]};
const html=updateBlock(updateBlock(updateBlock(original,'notices',fixtureNotices),'syncData',
 {reviewUpdated:null,vodChecked:null,vodUpdated:null}),'reviewData',{vod:{},sources:{},archiveLocked:0});
const elements=new Map();
function get(id) {
 if(!elements.has(id)){
  assert.ok(html.includes('id="'+id+'"'),id);
  elements.set(id,{dataset:{},style:{setProperty(){}},value:'',innerHTML:'',textContent:'',selectedIndex:0,
   setAttribute(){},addEventListener(){},scrollIntoView(){},classList:{toggle(){}},
   showModal(){this.open=true},close(){this.open=false},querySelector(){return false}
  });
 }
 return elements.get(id);
}
for(const [,tag,id,body] of html.matchAll(/<script ([^>]*id="([^"]+)"[^>]*)>([\s\S]*?)<\/script>/g)){
 get(id).textContent=body;
 for(const [,k,v] of tag.matchAll(/data-([a-z-]+)="([^"]+)"/g))
  get(id).dataset[k.replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=v;
}
let now=Date.parse('2026-12-20T03:05:00+09:00');
class Clock extends Date{ static now(){return now} }
const ctx=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],addEventListener(){}},
 window:{addEventListener(){}},innerWidth:390,location:{protocol:'https:'},Date:Clock,
 URL,URLSearchParams,AbortController,AbortSignal,setTimeout,clearTimeout,setInterval(){},fetch:async()=>({ok:true,text:async()=>archive}),html});
const run=js=>vm.runInContext(js,ctx);
run(html.split('<script>').at(-1).split('</script>')[0]);
run('reconcile(html)');
// The full pre-deployment dataset and the small refresh response follow the same validation rules.
const validator=src=>src.match(/function validGuests\([\s\S]*?\n}/)[0].replace(/^[ \t]+/gm,'');
assert.equal(validator(original),validator(read('build.mjs')));
assert.ok(run("validGuests([6,'1','2026-12-25'],[6,'2026-12-25',[3],[],[3]])"));
for(const bad of [[6],[1,1],[-1],[7],['3'],null])
 assert.equal(run("validGuests([6,'1','2026-12-25'],[6,'2026-12-25',"+JSON.stringify(bad)+",[]])"),false);
const checkSlot=(at,last,next,late)=>{
 const clock=Date.parse('2026-12-20T'+at+':00+09:00');
 const result=run("checkWindow("+clock+",vodTimes,"+JSON.stringify(last)+")");
 assert.equal(new Date(result.next+9*3600000).toISOString().slice(0,16).replace('T',' '),next,at);
 assert.equal(result.late,late,at+' '+last);
};
const yesterday='2026-12-19 17:25',am='2026-12-20 10:02',pm='2026-12-20 17:12',tomorrow='2026-12-21 10:02';
checkSlot('00:00',yesterday,am,false);
checkSlot('10:01',yesterday,am,false);
checkSlot('10:02',yesterday,pm,false);
checkSlot('10:04','2026-12-19 10:25',pm,true);
checkSlot('10:31',yesterday,pm,false);
checkSlot('10:32','2026-12-20 10:01',pm,true);
checkSlot('10:32',am,pm,false);
checkSlot('17:11',am,pm,false);
checkSlot('17:12',am,tomorrow,false);
checkSlot('17:41',am,tomorrow,false);
checkSlot('17:42','2026-12-20 17:11',tomorrow,true);
checkSlot('17:42',pm,tomorrow,false);
checkSlot('17:42',null,tomorrow,true);
checkSlot('17:42','2026-12-21 17:12',tomorrow,true);
checkSlot('23:59','2026-12-20 17:55',tomorrow,false);
console.log('PASS KST replay schedule, deadlines, midnight and guest validation');
// The first screen is today; the month is one button away.
assert.equal(get('title').textContent,'12월 20일 (일)');
run('chooseView(2)');assert.equal(get('title').textContent,'2026년 12월');
assert.ok(run("records.some(r=>r.title==='demo')&&!records.some(r=>r.title==='unverified')"));
assert.ok(run(`(()=>{
 const day=ymd(today),rest={date:day,member:5,source:'fm',post:'10673669824',time:'',kind:'휴방',title:'휴방',note:'월요일에 봐요!'};
 const url='https://www.fmkorea.com/'+rest.post;
 const rows=(entries,live=[],sources={})=>buildRecords({entries,live},today,'1 - 방송 0 fixture|v123||3',{vod:{},sources}).filter(r=>r.members.includes(names[5]));
 const [r]=rows([rest]),cafe={...rest,source:'cafe',post:'15'},soop={...rest,source:'soop',post:'16'};
 const seen={date:day,member:5,id:'53',title:'live',seen:day+' 20:00',active:true};
 const plan={...rest,kind:'방송',time:'19:00',title:'저녁 방송',note:'오후 7시 뱅온'};
 return rows([plan])[0].source==='fm'&&rows([plan,{...soop,event:'other'}]).length===2&&
  rows([rest,cafe,soop],[],{'https://www.sooplive.com/station/gosegu2/post/16':'private'})[0].source==='cafe'&&
  r&&!r.official&&r.status!==states[1]&&r.links[0]===url&&entry(r).includes('펨코 공지 · 휴방')&&
  rows([rest,cafe]).length===1&&rows([rest,cafe])[0].source==='cafe'&&rows([soop,cafe,rest])[0].source==='soop'&&
  rows([rest],[seen]).length===1&&rows([rest],[seen])[0].live===seen&&
  !rows([rest],[],{[url]:'deleted'}).length&&!rows([{...rest,note:'휴방 예상'}]).length;
})()`));
// The linked notice owner leads both names and the color bar, regardless of schedule type.
for(const [source,kind,member,participants,expected] of [
 ['soop','행사',5,[3,4,5,6],[5,3,4,6]],
 ['cafe','합방',3,[0,3,4,5,6],[3,0,4,5,6]],
 ['cafe','콘텐츠',6,[3,6,5],[6,3,5]],
 ['fm','행사',5,[3,4,5,6],[3,4,5,6]]
]){
 const notice={source,kind,member,participants,date:'2026-12-29',time:'20:00',post:'42',title:'fixture'};
 const result=JSON.parse(run(`JSON.stringify((()=>{
  const rows=[];
  addNoticeSlots(rows,{entries:[${JSON.stringify(notice)}]},today,{vod:{},sources:{}});
  const [r]=rows;
  return {card:entry(r),lineup:lineup(r),names,withGuest:displayLineup({...r,live:{member:${participants[0]}}})}
 })())`));
 const labels=expected.map(i=>result.names[i]);
 assert.deepEqual([...result.card.matchAll(/<b>([^<]+)<\/b>/g)].map(m=>m[1]),labels,source+' '+kind);
 assert.deepEqual([...result.card.matchAll(/data-owner="(\d+)"/g)].map(m=>Number(m[1])),expected);
 assert.deepEqual(result.withGuest,labels);
 assert.deepEqual(result.lineup,[...participants].sort().map(i=>result.names[i]));
}
console.log('PASS linked notice owner first in names and bars, canonical order unchanged');
// The long break is on every day from its notice until today. Other records of that day replace it, and the next own notice ends it.
assert.deepEqual(JSON.parse(run(`JSON.stringify((()=>{
 const day=k=>ymd(add(today,k)),base={member:1,source:'soop',post:'88',time:'',kind:'방송',title:'복귀',note:''},guest={...base,date:day(-3),member:0,kind:'합방',participants:[0,1]};
 const days=(entries=[],more={},sources={},live=[])=>buildRecords({entries,live,ineBreak:{from:day(-5),through:'',post:'2673',...more}},today,'1 - 방송 0 fixture|v123||3',{vod:{},sources})
  .filter(r=>r.source==='berriz').map(r=>{if(r.kind!=='휴방'||r.title!=='장기 휴방'||r.members.join()!==names[1])throw Error('break');return Math.round((toDay(r.key)-today)/864e5)}).join();
 return [days(),days([-2,0].map(k=>({...base,date:day(k),source:'berriz',post:'2673',kind:'휴방',title:'장기 휴방'}))),days([guest]),days([{...base,date:day(-4),source:'fm'}]),
  days([],{},{},[{date:day(-1),member:1,id:'9',title:'live',seen:day(-1)+' 20:00',active:false}]),days([{...base,date:day(-2)}]),days([{...base,date:day(-2),source:'cafe',cancelled:true}]),days([{...base,date:day(3)}]),
  days([],{through:day(-4)}),days([],{from:day(1)}),days([],{},{[address('b')]:'deleted'})]
})())`)),['-5,-4,-3,-2,-1,0','-5,-4,-3,-2,-1,0','-5,-4,-2,-1,0','-5,-3,-2,-1,0','-5,-4,-3,-2,0','-5,-4,-3','-5,-4,-3,-1,0','-5,-4,-3,-2,-1,0','-5,-4','','']);
// A noon stream and an evening event must remain independently actionable.
assert.ok(run(`(()=>{
 const date=ymd(today),member=5,post='10691525304',title='시네티.... 잠자던 세구를 깨웠겠다...';
 const plan={date,member,post,title:'SOOP 스트리머 대상',time:'',kind:'행사',source:'fm',note:'',participants:[3,5]};
 const noon={date,member,id:'299576053',seen:date+' 13:25',title,active:false};
 const part=(id,day=date)=>[member,id,ymd(add(today,1)),title,'1:00:00',0,'',0,day];
 const rows=[part('91'),part('92'),part('93',null),part('94',ymd(add(today,1))),[4,...part('95').slice(1)]];
 const render=(live,entries=[plan])=>buildRecords({entries,live},today,'1 - 방송 0 fixture|v123||3',{vod:{},sources:{}},rows).filter(r=>r.members[0]===names[member]);
 for(const l of [noon,{...noon,post}]){
  const pair=render([l]),show=pair.find(r=>r.live),event=pair.find(r=>r.post);
  if(pair.length!==2||show.kind!=='방송'||show.post||show.participants||event.live||event.vod||
    show.links.join()!=='https://play.sooplive.com/gosegu2/299576053,v91,v92')return false
 }
 const plan2={...plan,kind:'콘텐츠',post:'200',source:'cafe',title:'크리스마스 특집',participants:[member]};
 const first={...noon,id:'555',title:'해피 크리스마스 ~~ ......'};
 const old={...first,post:'100'};
 const changed=render([old],[plan2,{...plan,member:3,post:'100'}]);
 if(changed.length!==1||changed[0].live?.post!=='200'||old.post!=='100'||
    !changed[0].links.some(l=>l.endsWith('/articles/200'))||changed[0].links.some(l=>l.includes('fmkorea')))return false;
 if(render([first],[plan2]).length!==1||render([first],[{...plan2,time:'20:00'}]).length!==2||
    render([first,{...first,id:'556'}],[plan2]).length!==3||
    render([first],[plan2,{...plan2,event:'late'}]).length!==3)return false;
 // An early LIVE and the later advertised segment should already share a card.
 const at=time=>render([{...first,active:true,seen:date+' '+time}],[{...plan2,time:'21:00'}]);
 const early=at('20:04');
 if(early.length!==1||early[0].live?.id!==first.id||early[0].post!==plan2.post||
    at('19:30').length!==1||at('19:29').length!==2)return false;
 const awards={...noon,title:'5시) 2026 SOOP 숲 스트리머 대상 시상식 참가~!',active:true};
 const merged=render([awards]);
 if(merged.length!==1||merged[0].live?.post!==post||merged[0].kind!=='행사'||
    render([{...awards,title:'SOOP 스트리머 대상 같이보기'}]).length!==2||
    render([{...awards,title:'스트리머 대상 시상식'}]).length!==2||
    render([awards,{...awards,id:'543'}]).length!==3)return false;
 const dinner={...noon,id:'123',title:plan.title,active:true};
 const pair=render([noon,dinner]);
 return pair.length===2&&pair.find(r=>r.post).live.id==='123'&&
  render([noon,{...noon,id:'999'}]).every(r=>!r.vod)&&
  render([noon,{...noon,id:'999',active:true}]).every(r=>!r.vod)&&
  render([noon],[{...plan,vods:['91']}]).find(r=>r.live).links.join().endsWith('/299576053,v92')&&
  render([{...dinner,post}],[{...plan,event:'main'},{...plan,event:'late'}]).length===3&&
  render([{...dinner,post,event:'late'}],[{...plan,event:'main'},{...plan,event:'late'}]).find(r=>r.live).event==='late'
})()`));
console.log('PASS independent notices, live IDs, explicit events and split replays');
// A collaboration that ended mid-stream is hidden while the member goes on alone, and counts again once the broadcast is over.
const mixed=JSON.parse(run(`JSON.stringify((()=>{
 const day=ymd(today),seen=day+' 20:00',quiz='퀴즈 <b> (w. 징버거, 비챤)';
 const solo={date:day,member:5,source:'fm',post:'10673669824',time:'',kind:'콘텐츠',title:'퀴즈',note:''},guest={date:day,member:2,source:'soop',post:'77',time:'',kind:'합방',title:'퀴즈 참여',note:'',participants:[2,5]};
 const live=(member,active,extra)=>({date:day,member,id:'5'+member,post:member===5?solo.post:guest.post,title:'혼자 게임',seen,active,earlier:[{title:quiz,participants:[2,5,6],seen}],...extra});
 const build=(entries,lives)=>{records=buildRecords({entries,live:lives},today,'1 - 방송 0 fixture|v123||3',{vod:{},sources:{}});return records.filter(r=>r.live)};
 const brief=r=>[r.kind,lineup(r).join()],kept=records,replays=videos.splice(0),out={};
 out.during=build([solo],[live(5,true)]).map(brief);
 out.after=build([solo],[live(5,false)]).map(brief);show(records.find(r=>r.live).id);out.detail=el('content').innerHTML;renderJoint();out.alone=el('jointRows').innerHTML;
 out.both=build([solo,guest],[live(5,false),live(2,false,{participants:[2,5]})]).map(brief);renderJoint();out.pair=el('jointRows').innerHTML;
 build([],[live(5,false),live(2,false)]);renderJoint();out.unannounced=el('jointRows').innerHTML;
 out.odd=build([],[live(5,false,{earlier:[null,{title:'x'},{title:'',participants:[1]}]})]).map(brief);
 // Replays of one collaboration share a card. An announced one takes the replays it did not link.
 const day2='2024-01-02',replay=(person,id)=>({person,owner:names[person],id,originalId:id,key:day2,title:'게임 '+person,posted:day2,length:'1:00:00',locked:false,links:[]});
 records=[];videos.push(replay(2,'9001'),replay(5,'9002'),replay(3,'9003'));
 Object.assign(guestData,{9001:[2,day2,[5],[],[]],9002:[5,day2,[],[2],[6]],9003:[3,day2,[],[],[]]});
 out.replays=replayJoints().map(e=>[e.people.join(),e.views.length]);renderJoint();out.found=el('jointRows').innerHTML;
 for(const id of [9001,9002,9003])delete guestData[id];
 videos.splice(0,3,...replays);
 records=kept;el('detail').close();return out
})())`));
const three='징버거,고세구,비챤',cards=s=>s.split('<article>').length-1;
assert.deepEqual(mixed.replays,[[three,2]]);assert.equal(cards(mixed.found),1);assert.ok(!mixed.found.includes('상세 보기'));
assert.deepEqual(mixed.during,[['콘텐츠','고세구']]);assert.deepEqual(mixed.after,[['합방',three]]);assert.deepEqual(mixed.odd,[['방송','고세구']]);
assert.ok(mixed.detail.includes('앞선 합방 · 퀴즈 &lt;b&gt;')&&!mixed.detail.includes('<b>'));
assert.equal(cards(mixed.alone),1);assert.ok(mixed.alone.includes('방송 종료')&&mixed.alone.includes('퀴즈 &lt;b&gt;'));
assert.deepEqual(mixed.both,[['합방',three],['합방',three]]);
assert.equal(cards(mixed.pair),1,'one card for one collaboration');assert.ok(mixed.pair.includes('퀴즈 참여'));assert.equal(cards(mixed.unannounced),1);
assert.ok(run('records.every((r,i)=>r.id===i&&!r.links.some(l=>/^\\d+$/.test(l)))'));
assert.ok(!html.includes('조회순')&&!html.includes('조회수'));
assert.ok([...JSON.parse(get('vodData').textContent),...JSON.parse(archive)].every(r=>r[7]===null));
// Only a start time counts as a plan for countdowns and feeds. Titles and durations are not estimates.
const unsure=(title,note,time='21:00')=>{ctx.sampleStart={title,note,time};return run('uncertainStart(sampleStart)')};
for(const title of ['사이버펑크 2077','사이좋은 합방','약 3시간 노래방','전후반 축구 게임','종료 시간 미정','9시 사이버펑크 2077','9시 경기','9시 전후반 분석'])
 assert.equal(unsure(title,''),false,title);
for(const note of ['오후 7시경','오후 11시에서 자정 사이','9시 반쯤','21:00 전후','약 오후 9시','시작 시각 미정','시간 변경 가능'])
 assert.equal(unsure('방송',note),true,note);
for(const note of ['종료 시간 미정','약 3시간 진행','사이버펑크 2077','전후반 축구 게임'])
 assert.equal(unsure('방송',note),false,note);
assert.equal(unsure('방송','',''),true);
const expected=run('recentRows.length+archiveCount');
assert.ok(run("validDate(archiveBefore)&&archiveCount>0"));
// Exercise the actual published schedule before, during and after archive loading.
ctx.publicCalendar=original;
const calendarLinks=()=>[...get('content').innerHTML.matchAll(/href="https:\/\/vod\.sooplive\.com\/player\/(\d+)"/g)].map(m=>m[1]).sort();
// A replay withdrawn later is blank in the build, and the page needs the published corrections to leave its link out.
const verifyReplays=()=>{
 run("var noFixes=review;review=readBlock(publicCalendar,'reviewData')");
 for(const r of run("records.filter(r=>r.kind==='합방')")){
  const want=r.links.filter(l=>/^v\d+$/.test(l)).map(l=>l.slice(1)).filter(id=>publicIds.has(id)).sort();
  run('show('+r.id+')');
  assert.deepEqual(calendarLinks(),Array.from(want),r.key+' '+r.title);
  run("el('detail').close()");
 }
 run("review=noFixes");
};
const fixes=JSON.parse(original.match(/<script [^>]*id="reviewData"[^>]*>([\s\S]*?)<\/script>/)[1]).vod;
const publicIds=new Set([...JSON.parse(get('vodData').textContent),...JSON.parse(archive)]
 .filter(([,id,,title,,locked])=>title&&!locked&&fixes[id]?.locked!==1&&String(fixes[id]?.id||id)===String(id)).map(v=>String(v[1])));
run("const fixtureRecords=records;records=buildRecords(readBlock(publicCalendar,'notices'),today)");
verifyReplays();
// Both long replays cover the anniversary before their final title's content.
const anniversaryViews=()=>run(`(()=>{
 const r=records.find(r=>r.key==='2026-12-17'&&r.links.includes('sjingburger1/215555323'));
 const ids=vs=>vs.map(v=>v.id).join();
 return [ids(jointEntry(r).views),ids(perspectives(r))].join('|')
})()`);
const anniversaryIds='215586065,215576469,215587851,215609745,215607133';
assert.equal(anniversaryViews(),anniversaryIds+'|'+anniversaryIds);
assert.ok(run("jointEntry(records.find(r=>r.links.includes('secvhao/215495975'))).views.some(v=>v.id==='215607133')"));
for(const id of ['215609745','215607133']){
 run("review.vod["+id+"]={status:'private'}");
 const remaining=anniversaryIds.replace(','+id,'');
 assert.equal(anniversaryViews(),remaining+'|'+remaining);
 run("delete review.vod["+id+"]");
}
const fetchOK=ctx.fetch;
ctx.fetch=async()=>{throw Error('offline')};
ctx.location.hash='#day=2026-11-21&event=sjingburger1/213222261';
run("openShared()");
assert.ok(get('detail').open);
const before=calendarLinks();
assert.equal(before.length,5);
await run("archivePending");
assert.ok(run("!archiveReady&&!archivePending"));
// Opening the collection starts a new request. Retry belongs only to a settled failure.
run("openWatch()");
assert.match(get('watchBody').innerHTML,/전체 영상 목록을 확인/);
assert.doesNotMatch(get('watchBody').innerHTML,/data-act="retry"/);
await run("archivePending");
assert.match(get('watchBody').innerHTML,/data-act="retry"/);
assert.deepEqual(calendarLinks(),before);
const held=before[0];
for(const patch of [{status:'deleted'},{status:'private'},{locked:1},{id:'99999999'}]){
 run("review.vod["+held+"]="+JSON.stringify(patch)+";show(Number(el('detail').dataset.record))");
 assert.deepEqual(calendarLinks(),before.slice(1));
 run("delete review.vod["+held+"]");
}
run("show(Number(el('detail').dataset.record))");
ctx.fetch=fetchOK;
run("watchChoose('recent')");
assert.match(get('watchBody').innerHTML,/전체 영상 목록을 확인/);
await run("archivePending");
assert.match(get('watchBody').innerHTML,/최근 기록 지우기/);
assert.doesNotMatch(get('watchBody').innerHTML,/data-act="retry"/);
run("watchBox.close();watchTab='later'");
assert.ok(run("archiveReady&&el('detail').open"));
assert.deepEqual(calendarLinks(),before);
run("el('detail').close()");
verifyReplays();
// Use the actual split archive and only references owned by each event.
run("switchView(false,true);jointMonth='2026-11';selected.add(names[2]);selected.add(names[3]);render()");
const jointHTML=()=>get('jointRows').innerHTML;
assert.match(jointHTML(),/2026.11.13/);
assert.match(jointHTML(),/2026.11.21/);
run("jointAll=true;render()");
assert.doesNotMatch(jointHTML(),/2026.11.13/);
assert.match(jointHTML(),/sjingburger1|station\/jingburger1\/post\/213222261/);
// Five each on November 12, 21 and 24.
assert.equal((jointHTML().match(/class="jointView"/g)||[]).length,15);
assert.ok(run(`(()=>{
 const r=records.find(r=>r.key==='2026-11-21'&&r.kind==='합방');
 const change={...r,links:r.links.filter(l=>!l.startsWith('v'))};
 return !jointEntry({...r,cancelled:true})&&!jointEntry({...r,kind:'방송'})&&
  jointEntry(change).views.length===0&&jointEntry({...r,participants:[names[2]]}).views.length===1
})()`));
run("el('keyword').value='없는검색어테스트';renderJoint()");
assert.match(jointHTML(),/조건 초기화/);
const savedBeforeReset=run("JSON.stringify([...saved])");
run("resetJoint()");
assert.ok(run("jointMode&&!el('joint').hidden&&!jointMonth&&!jointAll&&!selected.size&&!el('keyword').value"));
assert.equal(run("JSON.stringify([...saved])"),savedBeforeReset);
assert.match(jointHTML(),/2026.11.13/);
assert.match(jointHTML(),/2026.12.13/);
assert.equal(run(`['31','19','30','20'].map(d=>({r:{key:'2026-12-'+d}}))
 .sort((a,b)=>jointOrder(a,b,'2026-12-20')).map(e=>e.r.key.slice(-2)).join()`),'20,30,31,19');
assert.match(run(`jointCard({r:{key:'2099-01-01',id:0,kind:'합방',members:[names[6]]},people:[names[6]],title:'test',views:[]})`),/class="soon">예정<[\s\S]*비챤 외 다른 출연자/);
assert.doesNotMatch(run(`jointCard({r:{key:'2020-01-01',id:0,kind:'합방',members:names.slice(5,7)},people:names.slice(5,7),title:'test',views:[]})`),/soon|외 다른/);
const repeated=run(`jointCard({r:{key:'2026-12-13',id:0},people:[names[2]],title:'test',
 views:['999911111','999911112'].map(id=>({id,owner:names[2],person:2}))})`);
assert.match(repeated,/징버거 ↗.*징버거 2 ↗/);
assert.doesNotMatch(repeated,/징버거 2부/);
run("jointMonth='2026-12';renderJoint()");
assert.match(jointHTML(),/215249199[^>]*>징버거 1부.*215270537[^>]*>징버거 2부/);
run("review.vod['215249199']={status:'private'};renderJoint()");
assert.doesNotMatch(jointHTML(),/215249199|[?&](?:t|start)=/);
assert.match(jointHTML(),/215270537[^>]*>징버거 2부/);
// Rebuild the index as a refresh would. The original id now resolves to a new player.
run(`
 delete review.vod['215249199'];
 const splitEvent=records.find(r=>r.title==='하이퍼드 푸키몬 서버 오픈');
 const oldIndex={videos,videosByDay},oldReview=review;
 review={...review,vod:{...review.vod,'215249199':{id:'999919998'},
  '215261423':{status:'private'},'215255379':{locked:1},'215255541':{locked:1}}};
 ({videos,videosByDay}=indexVideos(recentRows,historyRows,records,review));
 renderJoint();show(splitEvent.id);
`);
assert.ok(run("videos.some(v=>v.id==='999919998')"));
assert.doesNotMatch(jointHTML(),/999919998|215249199|215261423|215255379/);
assert.deepEqual(calendarLinks(),['215270537']);
assert.match(get('content').innerHTML,/징버거 2부 다시보기/);
run(`
 el('detail').close();
 const oldPeople=splitEvent.participants;
 splitEvent.participants=[names[3]];show(splitEvent.id);
 splitEvent.participants=oldPeople;
`);
assert.deepEqual(calendarLinks(),[]);
run("el('detail').close();review=oldReview;({videos,videosByDay}=oldIndex);resetAll()");
assert.equal(jointHTML(),'');
console.log('PASS official collaboration sources, any/all, private parts and order');
// Series choice lives only in the replay index. Restore former hall entries by ID.
assert.doesNotMatch(html,/id="(?:hall|toHall|programmeShelf|episodePanel)"/);
run("chooseSeries('fox')");
assert.ok(run("indexMode && hits.filter(v=>seriesNames(v).includes('여우도시')).length===7 && hits.every(v=>seriesNames(v).includes('여우도시')||chaptersFor(v).some(([,n])=>n==='여우도시'))"));
assert.match(get('resultTop').innerHTML,new RegExp('여우도시 '+run('hits.length')+'편'));
run("pinShow();chooseSeries('wakchi2')");
assert.match(get('seriesPins').innerHTML,/★ 여우도시/);
assert.ok(run("hits.length===7 && hits.every(v=>seriesNames(v).includes('왁치동2'))"));
run("chooseSeries('fox');pinShow();clearSearch();switchView(false)");
// Missing references still fail. A deliberately withdrawn episode must disappear.
assert.ok(run(`programmes.every(row=>row[5].every(([day,label,ref])=>{
 const ids=typeof ref==='string'?viewSets.find(s=>s[0]===day&&s[1]===ref)?.[2]:ref;
 const fixes=readBlock(publicCalendar,'reviewData');
 return episodesFor(row).some(e=>e.day===day)||ids?.length&&ids.every(([,id])=>{
  const v=videoReview(id,fixes);return v.reason||v.id!==id||v.change.locked===1
 });
}))`));
assert.ok(run(`programmes.every(row=>{
 const entries=episodesFor(row),days=entries.map(e=>e.day);
 return new Set(days).size===days.length&&days.join()===days.slice().sort().join()
  &&entries.every(e=>e.views.every(v=>v.key===e.day&&v.id===v.originalId&&!v.locked))
})`));
assert.ok(run(`(()=>{
 const ids=i=>episodesFor(programmes[i]).flatMap(e=>e.views.map(v=>v.id));
 const hyper=()=>ids(1),day=videosByDay.get('2026-12-18');
 const target=day.find(v=>v.id==='215687437');
 if(!target||!hyper().includes('215255379')||ids(2).includes('215436747'))return false;
 const fake={...target,id:'991234567',originalId:'991234567',title:'하이퍼드 마법학교 와우동'};
 day.push(fake);
 try{
  if(hyper().includes(fake.id))return false;
  const owner=target.person;
  target.person=6;const mismatched=hyper().includes(target.id);target.person=owner;
  if(mismatched)return false;
  for(const patch of [{status:'private'},{status:'deleted'},{locked:1},{id:fake.id}]){
   review.vod[target.id]=patch;
   if(hyper().includes(target.id))return false
  }
  review.vod['215249199']={status:'private'};
  const split=episodesFor(programmes[1])[0].views;
  return !hyper().includes('215249199')&&split[0].id==='215270537'&&jointPart(split[0])===' 2부'
 }finally{day.pop();delete review.vod[target.id];delete review.vod['215249199']}
})()`));
console.log('PASS series catalogue, variants, false positives, order, private and replaced episodes');

run("show(records.find(r=>r.key==='2026-12-03'&&r.title==='피라미드 짓기 게임').id)");
assert.equal(calendarLinks().length,4);
assert.match(get('content').innerHTML,/player\/214346901"[^>]*aria-label="비챤 시점/);
run("el('detail').close();records=fixtureRecords;date=today;mode=2;render()");
run('switchView(true)');
// A stripped review fixture must still never expose rows redacted by the build.
const blank=run('[...recentRows,...historyRows].filter(row=>!row[3]).map(row=>String(row[1]))');
for(const id of blank){
 assert.ok(['private','deleted'].includes(fixes[id]?.status),id);
 assert.ok(!run('videos.some(v=>v.originalId==="'+id+'")'));
}
assert.equal(run('videos.length'),expected-blank.length);
assert.equal(run('hits.length'),expected-blank.length);
assert.doesNotMatch(get('results').innerHTML,/조회 /);
// Korean sort, stable history and every curated reference in the replay index.
assert.equal(run("series.length"),41);
assert.ok(run("series[0][0]==='전체 시리즈'&&series.slice(2).every(([name],i)=>series[i+1][0].localeCompare(name,'ko')<0)"));
assert.ok(run("series[restoredSeriesIndex({},1)][0]==='마법학교'&&series[restoredSeriesIndex({seriesName:'왁치동2'},1)][0]==='왁치동2'"));
assert.ok(run(`collections.every(([,name,,,,rows])=>{
 const expected=rows.flatMap(([day,,refs])=>refs.map(([p,id])=>id));
 if(new Set(expected).size!==expected.length)return false;
 for(const v of videos)if(chaptersFor(v).some(([,n])=>n===name)&&!expected.includes(v.id))expected.push(v.id);
 clearSearch();el('series').selectedIndex=series.findIndex(row=>row[0]===name);searchArchive();
 return hits.length===expected.length&&hits.every(v=>expected.includes(v.id)&&!v.locked&&v.id===v.originalId)
})`));
assert.ok(run(`(()=>{
 const tags=id=>seriesNames(videos.find(v=>v.originalId===id));
 return tags('211936413').includes('징이봤')&&tags('211936413').includes('로이세끼')
  &&tags('176939111').join()==='왁치동'&&tags('200662993').join()==='왁치동2'
  &&!tags('189716661').includes('릴동파')
})()`));
run('clearSearch();searchArchive()');
console.log('PASS Korean series order, legacy history, verified replay sets and multiple tags');
// A corner can be part of a longer broadcast. Do not infer it from a shared date.
for(const [name,owner,count,example] of [
 ['챤이봤',6,6,'142461689'],['고이봤',5,11,'127733607'],
 ['릴이봤',3,17,'213969661'],['숲취해소',0,16,'215436747']
]){
 const label=JSON.stringify(name);
 assert.ok(run(`(()=>{
  clearSearch();
  const n=sharedSeriesIndex('#videos?series='+encodeURIComponent(${label}));
  if(!n||series[n][0]!==${label})return false;
  el('series').selectedIndex=n;searchArchive();
  const total=videos.filter(v=>seriesNames(v).includes(${label})||chaptersFor(v).some(([,n])=>n===${label})).length;
  if(videos.filter(v=>seriesNames(v).includes(${label})).length!==${count}||hits.length!==total||!hits.some(v=>v.id==='${example}')||
     !hits.every(v=>v.person===${owner}&&!v.locked&&v.originalId===v.id))return false;
  el('keyword').value=${label};searchArchive();
  if(hits.length!==total)return false;
  const id='${example}',v=hits.find(r=>r.id===id),old=review.vod[id];
  try{
   for(const change of [{status:'private'},{status:'deleted'},{locked:1},{id:'99999999'}]){
    review.vod[id]=change;
    if(seriesNames(v).length)return false
   }
  }finally{if(old===undefined)delete review.vod[id];else review.vod[id]=old}
  return true
 })()`),name)
}
assert.ok(run(`(()=>{
 const tags=id=>seriesNames(videos.find(v=>v.originalId===id));
 return !tags('142365771').includes('챤이봤')&&!tags('142201221').includes('고이봤')
  &&['왁치동','숲취해소'].every(name=>tags('173874727').includes(name))
  &&['하멤동','숲취해소'].every(name=>tags('213618091').includes(name))
})()`));
run('clearSearch();searchArchive()');
console.log('PASS four replay collections, member ownership, shared filters and withdrawals');
// A public VOD can carry multiple chapters, including a return to the same show.
assert.ok(run(`(()=>{
 clearSearch();
 const v=videos.find(v=>v.id==='215678845');
 const links=chapterLinks(v);
 if(!['2907','3490','22382'].every(s=>links.includes('change_second='+s+'"'))||
    !links.includes('00:48:27')||!links.includes('06:13:02'))return false;
 el('keyword').value='챤이봤 옵치';searchArchive();
 if(hits.filter(x=>x.id===v.id).length!==1)return false;
 el('series').selectedIndex=series.findIndex(x=>x[0]==='챤이봤');
 el('category').selectedIndex=categories.findIndex(x=>x[0]==='댓글 타임라인');
 searchArchive();
 if(!hits.some(x=>x.id===v.id))return false;
 if([{locked:1},{person:0},{posted:'2000-01-01'},{length:'0:30'},{id:'000001'}].some(p=>chapterLinks({...v,...p})))return false;
 const old=review.vod[v.id];
 try{
  for(const p of [{status:'deleted'},{status:'private'},{locked:1},{length:'0:09:10'},{id:'12345678'}]){
   review.vod[v.id]=p;
   searchArchive();
   if(chapterLinks(v)||hits.some(x=>x.id===v.id))return false
  }
 }finally{if(old===undefined)delete review.vod[v.id];else review.vod[v.id]=old}
 const actual=readBlock(publicCalendar,'reviewData');
 const published=indexVideos(recentRows,historyRows,records,actual).videos;
 return Object.keys(replayChapters).every(id=>{
  const v=published.find(v=>v.originalId===id);
  if(!v)return !!videoReview(id,actual).reason;
  const a=chaptersFor(v);
  if(v.locked||v.id!==id||actual.vod[id]?.length&&replayChapters[id][2]!==v.length)return !a.length;
  return a.length===replayChapters[id][3].length&&a.every(([t,n,ref],i)=>n&&/^\\d+$/.test(ref)&&(!i||t>a[i-1][0]))
 })
})()`));
run('clearSearch();searchArchive()');
console.log('PASS replay chapter links, repeated segments, mixed filters and withdrawal');
// The club filter and search share verified IDs even when a VOD title uses a short name.
{
 const names=['버멤동','하멤동','왁치동2','잔디동','브품동','하맵동'];
 // Only the confirmed analysis session belongs here. A passing mention
 // or an unnamed club announcement is insufficient to assign an episode.
 assert.ok(run(`(()=>{
  const row=programmes.find(r=>r[0]==='jandi');
  const all=()=>episodesFor(row).flatMap(e=>e.views.map(v=>v.id));
  const id='206622755',v=videos.find(x=>x.id===id),i=all().indexOf(id);
  if(!v||v.key!=='2026-09-08'||v.person!==0||!seriesNames(v).includes('잔디동')||
    all()[i-1]!=='206531121'||all()[i+1]!=='206803485')return false;
  if(['199423571','200284405','207601823'].some(key=>clubByVideo.has(key)))return false;
  const prior=review.vod[id];
  try{
   for(const change of [{status:'private'},{status:'deleted'},{locked:1},{id:'99999999'}]){
    review.vod[id]=change;
    if(seriesNames(v).length||all().includes(id))return false
   }
   return true
  }finally{if(prior===undefined)delete review.vod[id];else review.vod[id]=prior}
 })()`));
 const samples=['210000621','213618091','214895687','204070471','215520237','199509929'];
 for(const [i,name] of names.entries()){
  const index=run('series.findIndex(row=>row[0]==='+JSON.stringify(name)+')');
  assert.ok(index>0);
  run("clearSearch();el('series').selectedIndex="+index+";searchArchive()");
  assert.equal(run("hits.length"),[1,1,7,13,6,3][i]);
  assert.ok(run("hits.some(v=>v.id==='"+samples[i]+"')&&hits.every(v=>v.person===0&&!v.locked&&v.key>='2026-06-01')"));
  run("el('keyword').value="+JSON.stringify(name)+";searchArchive()");
  assert.equal(run("hits.length"),[1,1,7,13,6,3][i]);
 }
 assert.ok(run("!hits.some(v=>v.id==='213618091')"));
 assert.ok(run(`(()=>{
  const v=videos.find(v=>v.id==='199509929');
  return !seriesNames({...v,person:1}).length&&!seriesNames({...v,key:'2026-06-22'}).length&&!seriesNames({...v,locked:1}).length
    &&!seriesNames({...v,id:'123456789'}).length&&!seriesNames({...v,originalId:'123456789'}).length
 })()`));
 run("clearSearch();el('keyword').value='왁치동 2';searchArchive()");
 assert.ok(run("hits.some(v=>v.id==='214895687')"));
 run('clearSearch();searchArchive()');
}
console.log('PASS six club filters, episode aliases, channel and date guards');
// Confirm that verified viewpoints are tied to the schedule and remain public.
run("el('category').selectedIndex=1;searchArchive()");
assert.ok(run('hits.length>0&&hits.every(v=>!v.locked&&viewIndex().has(v.originalId))'));
assert.match(get('results').innerHTML,/시점 선택/);
const previousHits=run("hits");
run("redraw(false,false)");
assert.equal(run("hits"),previousHits,'live-only redraw must keep result nodes');
run("const eventRow=records.find(r=>r.title==='하이퍼드 푸키몬 서버 오픈'&&r.key==='2026-12-13');show(eventRow.id)");
assert.match(get('content').innerHTML,/징버거 1부/);
assert.match(get('content').innerHTML,/징버거 2부/);
assert.equal((get('content').innerHTML.match(/player\/215249199/g)||[]).length,1);
assert.ok(run("!perspectives({...eventRow,cancelled:true}).length&&!perspectives({...eventRow,title:'다른 일정'}).length"));
assert.ok(run("!perspectives({...eventRow,links:['v215249199','v215270537']}).length"));
assert.ok(run("!perspectives({...eventRow,members:[names[2]],participants:[names[2]]}).length"));
run("el('detail').close();const viewSample=videos.find(v=>v.originalId==='215249199')");
for(const patch of [{status:'private'},{status:'deleted'},{locked:1},{id:'99999999'}]){
 run('review.vod[viewSample.originalId]='+JSON.stringify(patch)+';searchArchive();show(eventRow.id)');
 assert.ok(run("!hits.includes(viewSample)"));
 assert.doesNotMatch(get('content').innerHTML,/player\/(215249199|99999999)"/);
 run("delete review.vod[viewSample.originalId];el('detail').close()");
}
run("clearSearch();el('series').selectedIndex=series.findIndex(r=>r[0]==='마법학교');searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>/마법\\s*학교/.test(v.title)||chaptersFor(v).some(([,n])=>n==='마법학교'))"));
run("el('series').selectedIndex=series.findIndex(r=>r[0]==='하이퍼드');el('category').selectedIndex=2;searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>(v.game==='마인크래프트'||chaptersFor(v).some(([,n])=>n==='마인크래프트'))&&(v.title.includes('하이퍼드')||viewIndex().get(v.originalId)?.some(r=>r.title.includes('하이퍼드'))||chaptersFor(v).some(([,n])=>n==='하이퍼드')))"));
run("const aliasVideo=videos.find(v=>v.originalId==='215255379')");
assert.ok(run("hits.includes(aliasVideo)&&!aliasVideo.title.includes('하이퍼드')"));
assert.match(get('results').innerHTML,/합방 · 하이퍼드 푸키몬 서버 오픈/);
run("clearSearch();el('keyword').value='고세구 하이퍼드';searchArchive()");
assert.ok(run("hits.includes(aliasVideo)"));
run("review.vod[aliasVideo.originalId]={status:'private'};searchArchive()");
assert.ok(run("!hits.includes(aliasVideo)"));
run("delete review.vod[aliasVideo.originalId];clearSearch();location.hash='#day=2026-12-13';openShared()");
assert.ok(run("!indexMode&&!el('layout').hidden&&ymd(date)==='2026-12-13'"));
run("switchView(true)");
run("clearSearch()");
assert.ok(run("!el('category').selectedIndex&&!el('series').selectedIndex"));
run("selectMember(2);el('keyword').value='아이네';searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>v.owner==='아이네')"));
assert.doesNotMatch(get('resultTop').innerHTML,/\d+편/);
run('clearSearch();resetAll()');
// Nothing is stored here, so a reset returns to the day view.
assert.equal(run('mode'),0);
assert.ok(run('validDate("2028-02-29")&&!validDate("2027-02-29")'));
assert.equal(run("buildRecords({entries:[],live:[]},today,'2027-01-01 1200 방송 3 확인|slilpa0309/123||1')[0].key"),'2027-01-01');
assert.throws(()=>run("buildRecords({entries:[],live:[]},today,'2027-02-29 1200 방송 3 확인|slilpa0309/123||1')"));
run("mode=2;date=toDay('2026-12-31');move(1)");
assert.equal(run('ymd(date)'),'2027-01-31');
run('move(1)');assert.equal(run('ymd(date)'),'2027-02-28');
run(`const sample={date:'2026-12-19',member:0,id:'183',active:true,title:'test',seen:'2026-12-20 03:03'};
 const fixture={entries:[],live:[sample]};
 const demo=buildRecords(fixture,today);
 const row=demo.find(r=>r.live);
 records=demo;currentLive=activeChannels();show(row.id)`);
assert.match(get('content').innerHTML,/play\.sooplive/);
// The first button has an id, the six others have a zero-based channel number.
const profiles=Array.from({length:7},(_,i)=>({
 dataset:i?{idol:String(i)}:{},classList:{toggle(k,on){this[k]=on}},setAttribute(k,v){this[k]=v}
}));
const lookup=ctx.document.querySelectorAll;
ctx.document.querySelectorAll=q=>q==='.idolStrip button'?profiles:lookup(q);
const badges=()=>profiles.filter(p=>p.classList.isLive).map(p=>p['aria-label']);
run("showAir()");
assert.deepEqual(badges(),['우왁굳 방송 중']);
assert.equal(get('airLabel').textContent,'지금 방송 중');
assert.match(get('airList').innerHTML,/우왁굳<small class="liveBadge">LIVE<\/small>/);
assert.match(run('entry(row,true)'),/class="entry isLive".*우왁굳<\/b><small class="liveBadge">LIVE<\/small>.*12\.19 시작/);
assert.match(get('airList').innerHTML,/play\.sooplive\.com\/ecvhao\/183/);
assert.match(get('airList').innerHTML,/새 창/);
assert.ok(run("visibleOn(row,'2026-12-20')&&row.key==='2026-12-19'"));
// A co-host expires first. A guest has no channel of their own, even when selected.
run(`row.participants=[names[0],names[2],names[3]];
 row.streams=[sample,{...sample,member:2,id:'184',seen:'2026-12-20 02:05'}];
 selected.add(names[3]);tick()`);
assert.deepEqual(badges(),['우왁굳 방송 중','징버거 방송 중']);
assert.equal(get('airList').innerHTML,'');
assert.equal(run('entry(row)').match(/class="liveBadge"/g).length,2);
assert.doesNotMatch(run('entry(row)'),/릴파<\/b><small/);
run("selected.clear();showAir()");
assert.equal(get('airList').innerHTML.match(/class="airLink"/g).length,2);
now=Date.parse('2026-12-20T03:10:00+09:00');
run('tick()');
assert.deepEqual(badges(),['우왁굳 방송 중']);
assert.equal(run('currentLive.length'),1);
assert.doesNotMatch(run('entry(row)'),/징버거<\/b><small/);
assert.ok(run("broadcastDay(ymd(today)).states[2]!=='방송 중'"));
run("delete row.streams;delete row.participants");
now=Date.parse('2026-12-20T04:08:00+09:00');
run('tick();show(row.id)');
assert.deepEqual(badges(),[]);
assert.doesNotMatch(run('entry(row)'),/isLive|liveBadge/);
ctx.document.querySelectorAll=lookup;
assert.equal(get('airList').innerHTML,'');
assert.doesNotMatch(get('content').innerHTML,/play\.sooplive/);
run("sample.active=false;show(row.id);records=buildRecords(notices,today);redraw(false,false)");
assert.doesNotMatch(get('content').innerHTML,/play\.sooplive/);
run(`function change(id,value){
 const block=el(id).textContent;
 return html.replace(block,()=>JSON.stringify(value))
}
const key=recentRows[0][1];
const modified=change('syncData',{...syncMeta,reviewUpdated:'2026-12-20 04:00'}).replace(el('reviewData').textContent,()=>JSON.stringify({...review,vod:{...review.vod,[key]:{status:'private'}}}));
reconcile(modified)`);
assert.ok(run('videos.every(v=>v.originalId!==key)&&records.every(r=>!r.links.includes("v"+key))'));
assert.match(get('sourceNote').textContent,/정정 반영/);
run("reconcile(html)");
assert.ok(run('videos.every(v=>v.originalId!==key)'));
run("const save=records;const oldVideos=videos");
assert.throws(()=>run("reconcile(change('notices',{...notices,entries:[{}]}))"));
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 12:00'}))"));
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 04:01',entries:[]}))"));
assert.ok(run('save===records&&oldVideos===videos'));
assert.ok(run(`(()=>{
 const original=[...recentRows[0]];original[8]='2026-11-23';
 const patch={vod:{[original[1]]:{id:'99999999999',posted:'2026-12-20'}},sources:{}};
 const revised=indexVideos([original],[],records,patch);
 return revised.videos[0].id==='99999999999'&&revised.videos[0].key===(original[8]||original[2]);
})()`));
assert.ok(run(`(()=>{
 const r=historyRows.at(-1);
 const patch={vod:{[r[1]]:{status:'deleted'}},sources:{}};
 return indexVideos([], [r],records,patch).videos.length===0;
})()`));
assert.throws(()=>run("indexVideos([recentRows[0]],[recentRows[0]],records,review)"));
assert.ok(run('save===records&&oldVideos===videos'));

now=Date.parse('2026-12-31T23:59:59+09:00');
run('tick();pick(+today)');
now+=1000;run('tick()');
assert.equal(run('ymd(today)'),'2027-01-01');
assert.equal(run('ymd(date)'),'2027-01-01');
assert.ok(run('records.filter(r=>r.key.startsWith("2026-12")).length>0'));
console.log('PASS',expected,'rows, rollovers, live expiry, source filters, archive, withdrawal, stale and invalid updates');
// Stage 6: two visits, followed by refreshes in the same tab. No real notices are altered.
const memory=new Map();
ctx.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
now=Date.parse('2026-12-20T17:00:00+09:00');
run(`
 const demoSlot={member:3,date:'2026-12-20',time:'19:00',source:'soop',post:'111',kind:'방송',title:'A'};
 const lateSlot={...demoSlot,event:'late',time:'23:00',title:'B'};
 const restSlot={...demoSlot,member:4,kind:'휴방',time:'',post:'112'};
 const revisedSlot={...demoSlot,time:'20:30'};
 const trial=(entries,checked='2026-12-20 16:00')=>{
  notices={...notices,entries,checked,live:[]};records=buildRecords(notices,today);
  trackNotices();renderChanges();
 };
 today=koreaToday();selected.clear();visit=null;
 trial([demoSlot,lateSlot,restSlot],'2026-12-20 15:00');
`);
assert.ok(get('noticeChanges').hidden);
assert.ok(!memory.get('wak.official-slots.v1').includes('title'));
run(`visit=readVisit();trial([{...lateSlot,cancelled:true},revisedSlot,{...restSlot,kind:'방송',time:'21:00'},
 {...demoSlot,member:2,post:'113',title:'<새 공지>'}]);`);
assert.match(get('noticeRows').innerHTML,/19:00 → 20:30/);
assert.match(get('noticeRows').innerHTML,/휴방 철회 · 21:00/);
assert.match(get('noticeRows').innerHTML,/일정 취소/);
assert.match(get('noticeRows').innerHTML,/신규.*&lt;새 공지&gt;/);
assert.ok(run(`records.filter(r=>r.slot).every(r=>r.cancelled||uniqueEvent(r.key,eventKey(r))===r)`));
run("show(records.find(r=>r.post==='111'&&!r.cancelled).id);el('detail').close()");
assert.match(get('content').innerHTML,/16:00.*lilpa0309\/post\/111/);
run("selected.add(names[2]);renderChanges();selected.clear()");
assert.doesNotMatch(get('noticeRows').innerHTML,/19:00/);
run("trial([{...revisedSlot,post:'222'}])");
assert.ok(get('noticeChanges').hidden);
run("trial([{...revisedSlot,post:'222',replaces:'soop/111'}])");
assert.match(get('noticeRows').innerHTML,/19:00 → 20:30/);
run("trial([{...revisedSlot,note:'오후 8시 반께'}])");
assert.match(get('noticeRows').innerHTML,/시간 미확정/);
assert.doesNotMatch(get('noticeRows').innerHTML,/20:30/);
for(const note of ['콘텐츠 미정','게스트 미정','자세한 내용은 추후 공지','오후 9시부터 11시까지 방송','21시~23시 진행']){
 ctx.note=note;assert.equal(run("uncertainStart({...demoSlot,note})"),false,note)
}
assert.ok(run("uncertainStart({...demoSlot,note:'9시께'})"));
for(const note of ['9시께부터 방송','9시경부터 방송','8시~9시 방송 시작 예정']){
 ctx.note=note;assert.ok(run("uncertainStart({...demoSlot,note})"),note)
}
run(`trial([demoSlot,lateSlot]);
 const shareKeys=records.filter(r=>r.post==='111').map(eventKey);
 trial([lateSlot,demoSlot]);`);
assert.ok(run("shareKeys.length===2&&shareKeys[0]!==shareKeys[1]&&uniqueEvent(demoSlot.date,shareKeys[0]).title==='A'"));
run("review.sources[address('slilpa0309/111')]='private';trial([revisedSlot]);delete review.sources[address('slilpa0309/111')]");
assert.ok(get('noticeChanges').hidden);
assert.equal(get('noticeRows').innerHTML,'');
run("trial([demoSlot]);const savedFrame=records, savedClock=notices.checked;");
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 16:59',entries:[demoSlot,demoSlot]}))"),/notice slot/);
assert.ok(run('records===savedFrame&&notices.checked===savedClock'));
// A fresh cafe post stays in the notice tab before and after the next check.
run("notices.cafe=[[5,'5599','2026-12-20 16:09','방송과 관계없는 글']];indexNotes()");
const checkCafePost=()=>{
 const row=run('undecided([names[5]])');
 assert.match(row,/>미정<.*고세구/);
 assert.doesNotMatch(row,/NEW 공지|새 공지 보기|<button/);
 assert.match(run('noteList(today,notesOn(today))'),/articles\/5599.*방송과 관계없는 글/);
};
checkCafePost();
run("reconcile(change('notices',{...notices,checked:'2026-12-20 16:18'}))");
assert.equal(run('notices.checked'),'2026-12-20 16:18');
checkCafePost();
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 16:35',entries:[]}))"));
run("reconcile(change('notices',{...notices,checked:'2026-12-20 16:12',entries:[lateSlot]}))");
assert.equal(run('notices.checked'),'2026-12-20 16:18');
assert.equal(run('notices.entries[0].post'),run('demoSlot.post'));
assert.equal(run('notices.entries[0].event'),undefined);
console.log('PASS notice tab isolation, failed and out-of-order checks');
// The same slot from SOOP and the cafe is a normal pair: buildRecords keeps the SOOP notice.
run("reconcile(change('notices',{...notices,checked:'2026-12-20 16:59',entries:[demoSlot,{...demoSlot,source:'cafe',post:'5555'}]}))");
assert.equal(run('notices.checked'),'2026-12-20 16:59');
assert.equal(run("records.filter(r=>r.slot===slotKey(demoSlot)).map(r=>r.source+'/'+r.post).join()"),'soop/111');
run("notices={...notices,checked:savedClock,entries:[demoSlot]};records=savedFrame");
run(`
 const continued={...sample,active:true,seen:'2026-12-20 00:02',date:'2026-12-20'};
 auditNotices({entries:[],live:[continued],liveChecked:'2026-12-20 00:03'},{liveChecked:'2026-12-19 23:59',live:[{...sample,seen:'2026-12-19 23:59'}]});
`);
assert.equal(run('continued.date'),'2026-12-19');
assert.throws(()=>run('auditNotices({entries:[],live:[continued,continued]},{live:[]})'),/live slot/);
run(`const missing=recentRows[1],beforeReplay=videos;
 const without=recentRows.filter(r=>r!==missing);
 const replayUpdate=(rows,fixes)=>change('syncData',{...syncMeta,reviewUpdated:'2026-12-20 16:57',vodUpdated:'2026-12-20 16:57'})
  .replace(el('vodData').textContent,()=>JSON.stringify(rows))
  .replace(el('reviewData').textContent,()=>JSON.stringify(fixes));`);
assert.throws(()=>run("reconcile(replayUpdate(without,review))"),/missing replay/);
assert.ok(run('records===savedFrame&&beforeReplay===videos'));
run(`const upload=[...missing];upload[1]='99999999999';upload[2]='2026-12-20';
 const revisedPatch={...review,vod:{...review.vod,[missing[1]]:{id:upload[1],posted:upload[2]}}};
 reconcile(replayUpdate([...without,upload],revisedPatch));`);
assert.ok(run("videos.some(v=>v.id===upload[1]&&v.originalId===missing[1]&&v.key===beforeReplay.find(w=>w.originalId===missing[1]).key)"));
console.log('PASS official slot changes, privacy, duplicate protection, overnight and replacement checks');
// Cross-check every explicit notice reference in the shipped split snapshot.
const publishedNotices=run("readBlock(publicCalendar,'notices')");
ctx.realNotices=publishedNotices;
run("auditNotices(realNotices,{live:[]})");
const knownIds=new Set([...JSON.parse(get('vodData').textContent),...JSON.parse(archive)].map(r=>String(r[1])));
const realFixes=run("readBlock(publicCalendar,'reviewData')");
for(const n of publishedNotices.entries){
 for(const id of n.vods||[]){
  const patch=realFixes.vod[id]||{};
  assert.ok(knownIds.has(String(id))||knownIds.has(patch.id)||['private','deleted'].includes(patch.status)||
   ['private','deleted'].includes(realFixes.sources['https://vod.sooplive.com/player/'+(patch.id||id)]),'missing notice replay');
 }
}
assert.ok(run(`(()=>{
 const old={source:'soop',post:'111',rest:false,cancelled:true,time:'19:00'};
 const now={...old,cancelled:false,time:'21:00'};
 return describeChange(old,now,{members:[names[3]],event:'main'},review)==='취소 철회 · 21:00'
  &&describeChange({...old,cancelled:false,time:''},now,{members:[names[3]],event:'main'},review)==='시간 확정 · 21:00';
})()`));
console.log('PASS published notice and replay integrity, correction reversals');

assert.ok(run("sharedSeriesIndex('#videos?series='+encodeURIComponent('왁치동2'))===series.findIndex(row=>row[0]==='왁치동2')"));
assert.equal(run("sharedSeriesIndex('#videos?series=missing')"),0);
assert.equal(run("sharedSeriesIndex('#day=2026-12-21')"),-1);

// A guest's confirmed booking is a plan, not evidence that their own channel went live.
const guestSignals = run(`(()=>{
 const old={records,currentLive,today,videosByDay,broadcastDays:new Map(broadcastDays)};
 try{
  // Keep actual replays and live snapshots out of this synthetic collaboration.
  today=toDay('2026-12-20');
  videosByDay=new Map();
  const one=(key,extra={})=>{records=[{key,kind:'합방',official:true,members:[names[5]],participants:names.slice(4,7),status:states[1],...extra}];
   currentLive=activeChannels();
   broadcastDays.clear();return broadcastDay(key).description};
  const labels=[one('2026-12-21'),one('2026-12-21',{cancelled:true}),one('2026-12-21',{kind:'휴방'}),
   one('2026-12-21',{status:states[5]}),one('2026-12-21',{official:false}),
   one('2026-12-20',{live:{member:5,active:false,seen:'2026-12-20 16:50'}}),
   one('2026-12-20'),broadcastDay('2026-12-20').html,
   one('2026-12-20',{cancelled:true}),one('2026-12-20',{kind:'휴방'}),
   one('2026-12-20',{status:states[5]}),one('2026-12-20',{official:false})]
  const signal={member:5,active:true,seen:'2026-12-20 17:00'};
  const marker=(live,key='2026-12-20')=>{
   one(key,{live});
   return broadcastDay('2026-12-20').html;
  };
  const signals={labels,active:marker(signal),ended:marker({...signal,active:false}),
   expired:marker({...signal,seen:'2026-12-20 15:55'}),overnight:marker(signal,'2026-12-19')};
  // Only the guest with an independent replay is confirmed alongside the host.
  videosByDay.set('2026-12-20',[{person:6,started:'2026-12-20'}]);
  return {...signals,withReplay:one('2026-12-20',{live:{...signal,active:false}})};
 }finally{
  ({records,currentLive,today,videosByDay}=old);
  broadcastDays.clear();
  for(const [day,dots] of old.broadcastDays)broadcastDays.set(day,dots);
 }
})()`);
const guestDots=guestSignals.labels;
assert.match(guestDots[0],/주르르 방송 예정, 고세구 방송 예정, 비챤 방송 예정/);
for(const labels of guestDots.slice(1,5))assert.doesNotMatch(labels,/(?:주르르|비챤) 방송 예정/);
assert.match(guestDots[5],/고세구 방송 확인/);
assert.doesNotMatch(guestDots[5],/(?:주르르|비챤) 방송 확인/);
assert.match(guestSignals.withReplay,/주르르 방송 예정, 고세구 방송 확인, 비챤 방송 확인/);
assert.match(guestDots[6],/주르르 방송 예정, 고세구 방송 예정, 비챤 방송 예정/);
for(const [i,name] of [[4,'주르르'],[5,'고세구'],[6,'비챤']]){
 assert.ok(guestDots[7].includes('class="solid" data-member="'+i+'" title="'+name+' 방송 예정"'));
}
for(const labels of guestDots.slice(8))assert.doesNotMatch(labels,/(?:주르르|비챤) 방송 예정/);
for(const html of [guestSignals.active,guestSignals.overnight]){
 assert.match(html,/class="solid onAir" data-member="5" title="고세구 방송 중"/);
 assert.equal(html.match(/onAir/g).length,1);
}
for(const html of [guestSignals.ended,guestSignals.expired]){
 assert.match(html,/class="solid" data-member="5" title="고세구 방송 확인"/);
 assert.doesNotMatch(html,/onAir/);
}
console.log('PASS guest plans before and on the day, cancellations and live channel ownership');

// Watch records are private. A withdrawn, replaced or locked original must not
// survive a round trip even if it was public when a backup was made.
const watchChecks=run(`(()=>{
 const old={watch,saved,pins,review,archiveReady};
 try{
  archiveReady=true;
  const id=videos.find(publicVideo).id;
  const entry={state:'later',note:'private memo',point:'00:10'};
  watch=watchData({items:{[id]:entry},people:['릴파','unknown'],recent:[id,id]});
  saved=new Set([id]);pins=new Set();
  const backup=exportWatch(),report=[];
  report.push(backup.saved[0]===id&&backup.people.join()==='릴파'&&backup.recent.length===1&&backup.items[id].point==='00:10');
  for(const change of [{status:'private'},{status:'deleted'},{locked:1},{id:'1234'},'source']){
   review={...old.review,vod:{...old.review.vod,[id]:change==='source'?{}:change},
    sources:change==='source'?{['https://vod.sooplive.com/player/'+id]:'private'}:old.review.sources};
   const out=exportWatch();
   report.push(!out.saved.length&&!out.recent.length&&!Object.keys(out.items).length);
   saved=new Set();watch=watchData();
   const restored=mergeWatch(backup);
   report.push(!restored.stars.size&&!restored.next.recent.length&&!restored.next.items[id]&&restored.excluded===1);
   watch=watchData(backup);saved=new Set(backup.saved)
  }
  review=old.review;
  watch=watchData({tracking:false,items:{[id]:{state:'done',note:'local'}}});
  saved=new Set(['99999999999999']);
  const merge=mergeWatch(backup);
  report.push(merge.stars.has(id)&&merge.stars.has('99999999999999')&&merge.next.items[id].state==='done'&&
   merge.next.items[id].note==='local'&&merge.next.items[id].point==='00:10'&&!merge.next.tracking);
  report.push(validPoint('59:59',{length:'1:00:00'})&&!validPoint('1:00:00',{length:'1:00:00'})&&!validPoint('1:00:01',{length:'1:00:00'})&&
   !validPoint('1:60',{length:'00:12:00'})&&!validPoint('00:01',{length:'unknown'}));
  rememberVideo(id);report.push(!watch.recent.length);
  archiveReady=false;
  for(const check of [()=>exportWatch(),()=>mergeWatch(backup)]){
   try{check();report.push(false)}catch{report.push(true)}
  }
  return report
 }finally{({watch,saved,pins,review,archiveReady}=old)}
})()`);
assert.ok(watchChecks.every(Boolean),JSON.stringify(watchChecks));
assert.throws(()=>run('mergeWatch({format:"wak-watch",version:999})'));
console.log('PASS watch backup and restore, withdrawal, source status, local precedence, opt-out and time bounds');

// A changed title retains its saved notice. No broadcast number on its own is evidence.
for(const [member,id,title] of [[4,'299579807','에겐즈의 뒤풀이 증바람 ^^'],[6,'299580409','후열 롤 (w. 주르르, 빅토리)']]){
 ctx.awardInput={member,id,title,date:'2026-12-26',seen:'2026-12-26 22:43',active:false};
 const match=run(`(l=>{
  const p={member:l.member,date:l.date,kind:'행사',post:'77',title:'SOOP 스트리머 대상'};
  const saved={...l,post:p.post};
  return [broadcastMatch(saved,[p],[saved])?.post,broadcastMatch(l,[p],[l])?.post,
   broadcastMatch({...l,id:'1'},[p],[])?.post,broadcastMatch(saved,[{...p,cancelled:true}],[])?.post,
   broadcastMatch(saved,[p,{...p,event:'other'}],[])?.post,broadcastMatch(saved,[{...p,post:'78'}],[])?.post]
 })(awardInput)`);
 assert.deepEqual(Array.from(match),['77',undefined,undefined,undefined,undefined,undefined]);
}

// Reproduce the five personal channels using both the awards and post-show titles.
const awardsRows=run(`(()=>{
 const date='2026-12-26';
 const titles=['2026 SOOP 시상식 가요~~ >.<','2026년 숲 시상식 참석합니다!','에겐즈의 뒤풀이 증바람 ^^',
  '5시) 2026 SOOP 숲 스트리머 대상 시상식 참가~!','후열 롤 (w. 주르르, 빅토리)'];
 const entries=titles.map((_,i)=>({date,member:i+2,kind:'행사',title:'SOOP 스트리머 대상',time:'',post:String(i+1)}));
 const live=['299580009','299580225','299579807','299576053','299580409'].map((id,i)=>
  ({date,id,member:i+2,title:titles[i],seen:date+' 22:43',active:false,
    ...(i===2||i===4?{post:entries[i].post}:{})}));
 const original=JSON.stringify(live);
 const cards=buildRecords({entries,live},today,'1 - 방송 0 fixture|v123||3',{vod:{},sources:{}},[],{}).filter(r=>r.key===date);
 return cards.length===5&&live.every((l,i)=>cards.some(r=>r.live?.id===l.id&&r.post===entries[i].post&&
  r.title===l.title&&r.links.some(url=>url.endsWith('/'+l.id))))&&JSON.stringify(live)===original
})()`);
assert.ok(awardsRows);
console.log('PASS five awards channels, changed segments and original links');
