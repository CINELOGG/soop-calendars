// Run after node build.mjs. Best scenes are one of the lists inside 다시보기 and open the replay at that second.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {bestData,bestKinds} from '../tools/wak-best.mjs';
import {eligible} from '../tools/wak-timelines.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const page=readFileSync('dist/index.html','utf8'),block=id=>JSON.parse(page.match(new RegExp('<script [^>]*id="'+id+'"[^>]*>(.*?)</script>','s'))[1]);
const seconds=s=>s.split(':').reduce((n,x)=>n*60+Number(x),0);
// Saved scenes: whole, in order and inside their replay.
const saved=block('bestData'),kinds=bestKinds(page);
assert.ok(Object.keys(saved).length);
for(const [id,[length,...scenes]] of Object.entries(saved)){
 assert.ok(/^\d+$/.test(id)&&scenes.length,id);
 scenes.forEach(([at,name,kind],i)=>assert.ok(Number.isInteger(at)&&at<seconds(length)&&(!i||scenes[i-1][0]<at)&&name.trim()&&kinds[kind],id+' '+name));
}
const row=[0,'1','2026-12-01','제목','1:00:00',0];
assert.deepEqual(bestData('# 설명\n1|0:20:00|게임|둘째\n1|0:10:00|노래|첫째\n',[row],['게임','노래']),{1:['1:00:00',[600,'첫째',1],[1200,'둘째',0]]});
for(const bad of ['2|0:10:00|게임|없는 영상','1|1:00:00|게임|끝난 뒤','1|0:10:00|없음|종류','1|0:10:00|게임|'])assert.throws(()=>bestData(bad,[row],['게임','노래']),undefined,bad);

const recent=eligible(readFileSync('isegyeidol/index.html','utf8'),JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8'))).filter(r=>r[2]>='2026-10-01');
const own=n=>recent.filter(r=>r[0]===n),[wak]=own(0),[lilpa]=own(3),[gosegu,second]=own(5);
// More than one page, a changed length, and a name that must not become markup.
const many=own(0).slice(1,31).map((r,i)=>[r[1],[r[4],[60+i,'많은 장면 '+i,1]]]);
const data={[wak[1]]:[wak[4],[61,'<b>별난</b> 단추',0],[125,'둘째 장면',1]],[lilpa[1]]:[lilpa[4],[90,'라이브 무대',2]],[gosegu[1]]:[gosegu[4],[100,'세구 장면',0]],[second[1]]:['0:01',[0,'길이가 바뀐 영상',0]],...Object.fromEntries(many)};
const html=page.replace(/(<script [^>]*id="bestData">).*?(<\/script>)/s,(_,a,b)=>a+JSON.stringify(data).replaceAll('<','\\u003c')+b),total=many.length+4;
// The archive brings the scenes of its own replays. This test uses the ones above instead.
const archive=JSON.parse(readFileSync('dist/waktaverse-archive.json','utf8'));
for(const more of archive.columns[9])if(more)delete more.b;
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 await Promise.all([320,390,768,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='best.test')return r.abort();
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):u.pathname==='/waktaverse-archive.json'?r.fulfill({body:JSON.stringify(archive)}):r.abort()
  });
  await p.goto('https://best.test/');await p.waitForSelector('#agendaBody .sectionhead');
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
  const names=()=>p.locator('.bestPlay strong').allTextContents();
  await p.click(width<821?'[data-go=toList]':'#toList');await p.click('#toBest');
  await p.waitForFunction(()=>archiveReady&&document.querySelector('.bestPlay'));await fits();
  assert.deepEqual(await p.locator('#toList,#toAll,#toJoint,#toBest').evaluateAll(a=>a.filter(b=>b.ariaPressed==='true').map(b=>b.id)),['toList','toBest']);
  assert.equal(await p.isVisible('#indexTools'),false);assert.equal(await p.isVisible('#layout'),false);
  assert.equal((await names()).length,24);
  await p.click('#bestMore');assert.equal((await names()).length,total);assert.equal(await p.locator('#bestMore').count(),0);
  assert.ok(!(await names()).includes('길이가 바뀐 영상'));
  // Search, kind and member narrow the list together, and the link opens that second.
  await p.fill('#keyword','별난 단추');assert.deepEqual(await names(),['<b>별난</b> 단추']);
  assert.equal(await p.getAttribute('.bestPlay','href'),'https://vod.sooplive.com/player/'+wak[1]+'?change_second=61');
  assert.match(await p.innerText('.bestPlay time'),/0:01:01/);
  await p.fill('#keyword','없는말');assert.equal(await p.locator('.bestPlay').count(),0);assert.match(await p.innerText('#bestRows'),/조건에 맞는/);await p.fill('#keyword','');
  await p.selectOption('#bestKind','노래');assert.deepEqual(await names(),['라이브 무대']);
  await p.waitForFunction(()=>el('spoken').textContent==='명장면 1개');
  await p.selectOption('#bestKind','');await p.evaluate(()=>selectMember(6));assert.deepEqual(await names(),['세구 장면']);await p.evaluate(()=>selectMember(0));
  // Oldest first is the reverse. The mixed order stays the same after leaving and coming back.
  const newest=await p.evaluate(()=>{bestShown=999;renderBest();return [...document.querySelectorAll('.bestPlay')].map(a=>a.href)});
  await p.selectOption('#bestOrder','오래된순');
  assert.equal(await p.locator('.bestPlay').first().getAttribute('href'),newest.at(-1));
  assert.equal(await p.isVisible('#bestMix'),false);
  await p.selectOption('#bestOrder','섞어 보기');const once=await names();await fits();
  await p.click('#bestMix');const mixed=await names();assert.notDeepEqual(mixed,once);assert.equal(mixed.length,once.length);
  await p.locator('.bestFrom button',{hasText:'그날 방송'}).first().click();await p.waitForSelector('#agendaBody .videoCard');
  assert.equal(await p.evaluate(()=>bestMode||!el('best').hidden),false);
  await p.goBack();await p.waitForSelector('.bestPlay');assert.deepEqual(await names(),mixed);
  // The replay's own card and the search know the scenes too.
  await p.click('#toAll');await p.fill('#keyword','라이브 무대');await p.waitForSelector('.foundPoints');
  assert.equal(await p.locator('.foundPoints a').first().getAttribute('href'),'https://vod.sooplive.com/player/'+lilpa[1]+'?change_second=90');
  await p.locator('#results [data-fold=videoParts]').first().click();assert.match(await p.innerText('#results .videoParts'),/명장면\s+라이브 무대\s+0:01:30/);await fits();
  // A day of another year is shown with its year.
  await p.fill('#keyword','');await p.evaluate(()=>{switchView(false);chooseView(0);pick(new Date('2025-04-06T00:00'))});await fits();
  assert.equal(await p.innerText('#title'),'2025년 4월 6일 (일)');assert.equal(await p.innerText('#agendaBody h3'),'2025년 4월 6일 (일)');
  await p.evaluate(()=>chooseView(1));assert.equal(await p.innerText('#title'),'2025년 4월 6일 – 4월 12일');await fits();
  await p.evaluate(()=>{pick(new Date(today));chooseView(0)});assert.match(await p.innerText('#title'),/^\d+월/);
  // The chosen text size reaches the scenes, 추억 and 내 홈 as well as the replay list.
  await p.evaluate(()=>{document.documentElement.dataset.size='larger'});const sizes=[];
  for(const [view,title] of [[[true],'#results .clipTitle'],[[false,false,true],'#bestRows .bestPlay strong'],[[false,false,false,false,true],'#pastRows .clipTitle'],[[false,false,false,true],'#homeRows .homePlay strong']]){
   await p.evaluate(v=>switchView(...v),view);await p.waitForSelector(title);await fits();sizes.push(await p.locator(title).first().evaluate(n=>getComputedStyle(n).fontSize))}
  assert.deepEqual(sizes,Array(4).fill(sizes[0]));
  assert.deepEqual(errors,[]);await ctx.close()
 }));
 // Pictures of the real list, in light and dark.
 if(process.env.WAK_SHOTS)for(const [width,night] of [[390,0],[1280,0],[390,1],[1280,1]]){
  const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block',timezoneId:'Asia/Seoul',colorScheme:night?'dark':'light'});
  await p.route('**/*',r=>{const u=new URL(r.request().url());return u.host!=='best.test'?r.abort():u.pathname==='/'?r.fulfill({body:page,contentType:'text/html'}):u.pathname==='/waktaverse-archive.json'?r.fulfill({path:'dist/waktaverse-archive.json'}):r.abort()});
  await p.goto('https://best.test/');await p.evaluate(()=>switchView(false,false,true));await p.waitForFunction(()=>archiveReady&&document.querySelector('.bestPlay'));
  await p.evaluate(()=>document.getElementById('archiveNav').scrollIntoView());await p.screenshot({path:process.env.WAK_SHOTS+'/best'+width+(night?'dark':'')+'.png'});await p.close()
 }
 console.log('best ok')
}finally{await browser.close()}
