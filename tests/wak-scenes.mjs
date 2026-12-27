// Run after node build.mjs. A scene of a collaboration opens every member's replay at the same moment.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {readClock,sceneSets,viewSets} from '../tools/wak-clock.mjs';
import {block} from '../tools/wak-auto.mjs';
const source=readFileSync('isegyeidol/index.html','utf8'),clocks=block(source,'clockData'),sets=sceneSets(source);

// What SOOP answers becomes one line for each replay. An answer that does not fit is refused.
const row=[0,'9','2026-12-16','제목','0:03:20',0],file=(file_start,duration)=>({file_start,duration});
const answer=(files,total=200000)=>({result:1,data:{title_no:9,writer_id:'ecvhao',total_file_duration:total,files}});
const two=[file('2026-12-15 19:00:00',120040),file('2026-12-15 21:30:00',79960)];
assert.deepEqual(readClock(row,answer(two)),['0:03:20',[1797328800,120],[1797337800,80]]);
assert.equal(readClock(row,answer([])),null);
// A part for adults is not listed but counts in the time of those who may watch it. The numbers of the others tell where it was.
const part=(n,start,seconds)=>({...file('2026-12-15 '+start,seconds*1000),file_order:n}),read=(...files)=>readClock(row,answer(files))?.slice(1);
assert.deepEqual(read(part(1,'19:00:00',120),part(3,'21:30:00',50)),[[1797328800,120],[1797328920,30,1],[1797337800,50]]);
assert.deepEqual(read(part(2,'19:00:00',120),part(3,'21:30:00',50)),[[1797328770,30,1],[1797328800,120],[1797337800,50]]);
assert.deepEqual(read(part(1,'19:00:00',120),part(2,'21:30:00',50)),[[1797328800,120],[1797337800,50]]);
// With several places the gap of the same length is it. A long one that fits none leaves only what comes before the first.
assert.deepEqual(read(part(2,'19:00:00',50),part(4,'19:02:30',50)),[[1797328800,50],[1797328850,100,1],[1797328950,50]]);
assert.deepEqual(read(part(1,'19:00:00',50),part(3,'21:30:00',20),part(5,'22:30:00',20)),[[1797328800,50]]);
// A gap that is too short for the part is not its place.
assert.deepEqual(read(part(1,'19:00:00',50),part(3,'19:00:55',50),part(5,'21:30:00',20)),[[1797328800,50],[1797328855,50],[1797328905,80,1],[1797337800,20]]);
assert.deepEqual(read(part(1,'19:00:00',50),part(3,'19:00:55',50)),[[1797328800,50]]);
for(const bad of [answer(two,260000),answer(two.slice(0,1)),answer([part(1,'19:00:00',120),{...part(3,'21:30:00',50),file_order:undefined}]),answer([...two].reverse()),{result:1,data:{...answer(two).data,writer_id:'inehine'}},{result:-1}])assert.throws(()=>readClock(row,bad));

// Every scene is in time order, has its own name and is in at least two members' replays.
const at=(parts,air)=>{let n=0;for(const [start,long,adult] of parts){if(!adult&&air<start-5)return null;if(!adult&&air<start+long)return Math.floor(n+Math.max(0,air-start));n+=long}return null};
assert.ok(sets.length>=427&&sets.every((s,i)=>!i||sets[i-1][0]<=s[0]));
for(const [day,title,views,scenes] of sets){
 const times=scenes.map(([t])=>Date.parse(day+'T00:00:00+09:00')/1000+t.split(':').reduce((n,x)=>n*60+Number(x),0));
 assert.ok(times.every((t,i)=>!i||times[i-1]<t)&&new Set(scenes.map(s=>s[1])).size===scenes.length,title);
 for(const t of times)assert.ok(new Set(views.filter(([,id])=>clocks[id]&&at(clocks[id].slice(1),t)!==null).map(v=>v[0])).size>=2,title+' '+t)
}

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8');
// Older scenes leave the page for one file a year, and none gets lost on the way.
const inside=sceneSets(html),apart=['2024','2025','2026'].map(year=>JSON.parse(readFileSync('dist/scenes/'+year+'.json','utf8')));
assert.deepEqual([...inside.map(s=>[s[0],s[1],s[3]]),...apart.flatMap(x=>x.sets)].map(s=>JSON.stringify(s)).sort(),sets.map(s=>JSON.stringify([s[0],s[1],s[3]])).sort());
assert.ok(inside.length&&inside.length<sets.length/4&&viewSets(html).length===viewSets(source).length);
assert.deepEqual(Object.assign({},...apart.map(x=>x.clocks),block(html,'clockData')),clocks);
// The page refuses times ahead of the clock, so the clock stands ten minutes after the newest check in the data.
const checked=[JSON.parse(readFileSync('live.json','utf8')).waktaverse.liveChecked,block(source,'notices').checked,...Object.values(block(source,'syncData'))].filter(t=>/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t)).sort().at(-1);
const stamp=minutes=>new Date(Date.parse(checked.replace(' ','T')+':00+09:00')+(minutes+540)*60000).toISOString().slice(0,16).replace('T',' ');
try{
 await Promise.all([[320,'light'],[390,'light'],[390,'dark'],[1440,'light']].map(async([width,theme])=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:width===320?'America/New_York':'Asia/Seoul',colorScheme:theme}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  let lost=0;
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='scenes.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/waktaverse-archive.json')return r.fulfill({path:'dist/waktaverse-archive.json'});
   if(/^\/scenes\/20\d\d\.json$/.test(u.pathname))return lost-->0?r.abort():r.fulfill({path:'dist'+u.pathname});
   return r.abort()
  });
  await p.clock.setFixedTime(new Date(stamp(10).replace(' ','T')+':00+09:00'));
  await p.goto('https://scenes.test/');
  const open=async(day,title)=>{await p.evaluate(([day,title])=>show(records.find(r=>r.key===day&&r.title.includes(title)&&perspectives(r).length).id),[day,title]);await p.waitForFunction(()=>!document.querySelector('.viewLoad'))};
  const links=()=>p.locator('.viewLinks>*').evaluateAll(a=>a.map(x=>x.tagName==='A'?x.getAttribute('href').replace('https://vod.sooplive.com/player/','').replace('?change_second=',' '):x.textContent));
  const scene=name=>p.locator('.viewScenes button',{hasText:new RegExp('^'+name+'$')}).click();
  const now=()=>p.innerText('.viewNow');
  const find=async text=>{await p.fill('.viewFind input',text);await p.click('.viewFind form button')};
  const fits=async()=>assert.ok(await p.evaluate(()=>{const d=el('detail');return d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth}),'overflow '+width);
  const shot=async name=>{if(process.env.WAK_SHOTS)await p.screenshot({path:process.env.WAK_SHOTS+'/'+name+width+theme+'.png'})};
  // An older event opened before its replays have arrived gains its scenes when they do.
  const cold=()=>p.locator('.viewScenes button').count();
  await p.evaluate(()=>show(records.find(r=>r.key==='2026-10-04'&&r.kind==='합방').id));
  assert.equal(await cold(),0);await p.evaluate(()=>loadArchive());await p.waitForSelector('.viewScenes button');
  await scene('최종 우승');assert.deepEqual(await links(),['208908011 7093','208911133 8063','208903989 6912','208911113 6710','208922891 8097']);
  // The links come into view below a long list.
  assert.ok(await p.evaluate(()=>document.querySelector('.viewLinks').getBoundingClientRect().bottom<=el('detail').getBoundingClientRect().bottom));await shot('october');await fits();await p.evaluate(()=>closeDetail());
  // Each one still belongs to an event of that day, under the same title.
  assert.deepEqual(await p.evaluate(()=>viewSets.filter(([day,title])=>!records.some(r=>r.key===day&&jointTitle(r)===title&&perspectives(r).length)).map(s=>s[1])),[]);
  // A replay with two collaborations of one evening is found by either title and opens both.
  assert.deepEqual(await p.evaluate(()=>viewIndex().get('215436747').map(r=>r.title)),['Worst Class Ever · 왁세돌 합방','와우동 하이잘 정상 레이드 · 5네임드 도전']);
  assert.equal(await p.evaluate(()=>{const v=videos.find(v=>v.id==='215436747'),box=document.createElement('div');box.innerHTML=clip(v,viewIndex().get(v.id));return box.querySelectorAll('.viewJump').length+'/'+box.querySelectorAll('.viewContext').length}),'2/2');
  // Scenes that did not arrive can be asked for again. The links work meanwhile.
  lost=2;await p.evaluate(()=>show(records.find(r=>r.key==='2024-12-31'&&r.title.includes('락다운 프로토콜')).id));
  await p.waitForSelector('.viewLoad button');assert.equal((await links()).length,7);assert.equal(await cold(),0);await shot('lost');await fits();
  await p.click('.viewLoad button');await p.waitForSelector('.viewScenes button');await scene('9번째 판');
  assert.deepEqual((await links()).slice(0,3),['146827579 8669','146815763 7968','146815989 10038']);await shot('2024');await fits();
  // The longest list scrolls in its own box, so the last scene and the links are on one screen.
  await open('2024-12-17','3주년');await p.locator('.viewScenes button').last().click();
  assert.ok(await p.evaluate(()=>{const {top,bottom}=el('detail').getBoundingClientRect();return ['.viewScenes [aria-pressed=true]','.viewLinks'].every(q=>{const b=document.querySelector(q).getBoundingClientRect();return b.top>=top&&b.bottom<=bottom})}),'long '+width);await shot('long');await fits();
  // A replay that starts after midnight still belongs to the evening before.
  await open('2026-12-10','오닉시아 40인');await scene('20트');assert.deepEqual(await links(),['214983899 31436','비챤 1부없음','214984675 9970']);
  await open('2025-11-17','폭스클럽');await scene('징버거 클럽 입장');assert.deepEqual(await links(),['178204461 24375','178207475 1903','178204043 15204']);
  // A part for adults before the scene moves it by the length of that part, and the page says whose replay has one.
  const adult=()=>p.evaluate(()=>[...document.querySelectorAll('.viewAdult')].filter(n=>n.offsetHeight).map(n=>n.textContent).join());
  await open('2026-08-29','고지전 3');assert.equal(await adult(),'');
  // The optional extension is blocked by this test. Never expose the bad jump during startup.
  await p.locator('.viewScenes button[data-air="'+(Date.parse('2026-08-29T20:53:31+09:00')/1000)+'"]').click();
  assert.ok((await links()).some(l=>l.includes('시점 확인 중')));
  assert.ok((await links()).includes('205701589 1701'));
  await scene('우승 팀 결정');assert.equal((await links())[1],'205691077 26351');assert.match(await adult(),/^징버거 영상은 19세 이상 구간이 있어서/);await shot('adult');await fits();
  await scene('우승 팀 결정');assert.equal(await adult(),'');
  await open('2026-09-03','이브닛');await p.locator('.viewScenes button').last().click();assert.equal(await adult(),'');
  // A time typed inside a part for adults still opens that replay there.
  await p.click('.viewFind summary');await p.selectOption('.viewFind select',{label:'주르르'});await find('2:40:00');
  assert.match((await links())[1],/ 9600$/);assert.match(await adult(),/^주르르 영상은 19세 이상 구간이 있어서/);await fits();
  await open('2026-12-15','왁세돌 합방');
  const start=['215436747','215442279','215436955','215422583','215411679','215437265'];
  assert.deepEqual(await links(),start);assert.equal(await now(),'영상 처음부터 열려요.');await shot('start');await fits();
  // The second round began at 20:44:59. 징버거's replay is already in its second part, which began 2.6 seconds late.
  await scene('2판');
  assert.deepEqual(await links(),['215436747 6130','215442279 6165','215436955 5620','215422583 2878','215411679 1957','215437265 4525']);
  assert.equal(await now(),'2판 · 방송 시각 20:44:59');assert.equal(await p.locator('.viewScenes [aria-pressed=true]').count(),1);await shot('scene');await fits();
  await scene('2판');assert.deepEqual(await links(),start);assert.equal(await p.locator('.viewScenes [aria-pressed=true]').count(),0);
  // A time someone was watching, typed in several ways or pasted as a link.
  const same=['215436747 6204','215442279 6239','215436955 5694','215422583 2952','215411679 2031','215437265 4599'];
  await p.click('.viewFind summary');
  for(const text of ['1:43:24','1시간 43분 24초','103분 24초','https://vod.sooplive.com/player/215436747?change_second=6204','다시보기 https://vod.sooplive.co.kr/player/215436747 1:43:24']){
   await find('');await p.selectOption('.viewFind select','215436747');await find(text);assert.deepEqual(await links(),same,text)}
  assert.equal(await now(),'우왁굳 1:43:24 · 방송 시각 20:46:13');await shot('find');await fits();
  await find('https://vod.sooplive.com/player/215411679?change_second=2031');assert.equal(await p.inputValue('.viewFind select'),'215411679');assert.match(await now(),/^고세구 0:33:51 · 방송 시각 20:46:13$/);
  // Members who were not on air yet say so instead of opening a wrong place.
  await p.selectOption('.viewFind select','215436747');await find('10:00');assert.deepEqual((await links()).slice(3,5),['주르르없음','고세구없음']);await shot('missing');await fits();
  const kept=await links();
  for(const [text,said] of [['https://vod.sooplive.com/player/215437265','재생 시간이 없어요'],['https://vod.sooplive.com/player/123?change_second=5','연결된 다시보기 링크가 아니에요'],['안녕','1:43:24처럼'],['','1:43:24처럼'],['99:00:00','영상 길이보다']]){
   await find(text);assert.ok((await now()).includes(said),text+' '+await now());assert.deepEqual(await links(),kept)}
  // Data that arrives while the event is open keeps it open, with the chosen scene and a half-typed time.
  const isOpen=()=>p.evaluate(()=>el('detail').open);
  await scene('3판');await p.fill('.viewFind input','1:2');const third=await links();
  await p.evaluate(at=>reconcileLive({liveChecked:at,live:[...notices.live,{date:at.slice(0,10),member:4,id:'1',title:'새 방송',seen:at,active:true}]}),stamp(9));
  assert.ok(await isOpen()&&await p.evaluate(()=>records.some(r=>r.title==='새 방송')));
  assert.deepEqual(await links(),third);assert.equal(await p.inputValue('.viewFind input'),'1:2');assert.match(await now(),/^3판 /);
  // An edited schedule is drawn again with the same scene. An event that is gone closes.
  const edit=async(from,to,time)=>p.evaluate(([from,to,time])=>{
   const block=(html,id,text)=>html.replace(new RegExp('(<script [^>]*id="'+id+'"[^>]*>)[^]*?(</script>)'),(_,a,b)=>a+text+b);
   let html=block(document.documentElement.outerHTML,'notices',JSON.stringify(notices).replaceAll('<','\\u003c'));
   html=block(html,'syncData',JSON.stringify({...syncMeta,reviewUpdated:time}));
   reconcile(block(html,'data',scheduleText.split('\n').map(l=>l.replace(from,to)).filter(Boolean).join('\n')))
  },[from,to,time]);
  await edit('v215437265||3','v215437265|덧붙인 안내|3',stamp(9));
  assert.ok(await isOpen()&&(await p.innerText('#content')).includes('덧붙인 안내'));assert.deepEqual(await links(),third);assert.match(await now(),/^3판 /);
  await edit(await p.evaluate(()=>scheduleText.split('\n').find(l=>l.includes('왁세돌 합방'))),'',stamp(10));
  assert.ok(!await isOpen()&&await p.evaluate(()=>!records.some(r=>r.title.includes('왁세돌 합방'))));
  // The anniversary, and a collaboration that has no scenes and keeps its plain links.
  await open('2026-12-17','5주년');await scene('‘꿈의 형태’ 공개');
  assert.deepEqual(await links(),['215586065 8884','215576469 11699','215587851 10036','215609745 8109','215607133 9665']);await shot('anniversary');await fits();
  await p.evaluate(()=>{closeDetail();viewSets.find(s=>s[1]==='로좋소 워크샵').length=3});await open('2026-12-14','워크샵');
  assert.equal(await p.locator('.viewScenes').count(),0);assert.deepEqual(await links(),['215354063','215337739']);
  // A replay whose length changed after the reading loses its times.
  assert.equal(await p.evaluate(()=>clockOf({id:'215436747',length:'9:10:00'})),null);
  assert.deepEqual(errors,[]);await ctx.close()
 }))
}finally{await browser.close()}
console.log('Scenes checked')
