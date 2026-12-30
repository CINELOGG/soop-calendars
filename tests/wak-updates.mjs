// Run after node build.mjs. All pages use disposable storage and local fixtures.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://updates.test/';
const recentCount=23,newsVersion='2026-12-27.3';
const html=readFileSync('dist/index.html','utf8');
try{
 for(const [width,height,theme,size] of [[390,844,'light','normal'],[1440,900,'light','normal'],[320,568,'black','larger'],[860,600,'gray','large'],[412,760,'dark','normal']]){
  const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block',hasTouch:width<820});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==new URL(root).origin)return route.abort();
   if(u.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/waktaverse-archive.json')return route.fulfill({path:'dist/waktaverse-archive.json'});
   return route.abort()
  });
  await p.addInitScript(v=>localStorage.setItem('wak.display.v1',JSON.stringify(v)),{theme,size});
  const visible=()=>p.waitForSelector('#updates[open]');
  const closed=()=>p.waitForFunction(()=>!document.querySelector('#updates[open]')&&!history.state?.updatesOpen);
  const shot=async name=>{if(process.env.WAK_SHOTS)await p.screenshot({path:name+width+'.png'})};
  if(width===390)await p.addInitScript(()=>localStorage.setItem('wak.updates.1-12','1'));
  const menu=()=>p.click(width<821?'[data-go=moreOpen]':'#moreOpen'),open=async()=>{await menu();await p.click('#updatesOpen');await visible()};
  // A first visit has nothing to catch up on. Earlier visitors get a dot on the menu, never a notice over the calendar.
  const fresh=()=>p.locator(width<821?'[data-go=moreOpen]':'#moreOpen').evaluate(n=>n.hasAttribute('data-fresh'));
  await p.goto(root);await p.waitForSelector('#agendaBody .sectionhead');assert.equal(await p.locator('dialog[open]').count(),0);assert.equal(await fresh(),width===390);
  await menu();await p.click('#guideOpen');await p.waitForSelector('#guideBox[open]');
  const guide=await p.innerText('#guideBox');
  assert.match(guide,/10:02[\s\S]*17:12[\s\S]*30분/);
  assert.match(await p.innerText('#syncTimes'),/다시보기[\s\S]*완료[\s\S]*다시보기 예정[\s\S]*(10:02|17:12)/);
  assert.ok(await p.locator('#guideBox').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await p.click('#guideClose');await p.waitForSelector('#guideBox',{state:'hidden'});
  await p.evaluate(()=>localStorage.setItem('wak.updates.news.v1','2026-12-27.2'));await p.reload();await p.waitForSelector('#agendaBody .sectionhead');assert.equal(await fresh(),true);
  await open();await shot('popup');
  const changes=await p.innerText('#recent');
  assert.match(changes,/37~60단계[\s\S]*방송 시간을 비교[\s\S]*가져온 메모만/);
  assert.match(changes,/다시보기 확인 시각을 구분/);
  assert.match(changes,/합방 공지와 참여 채널/);
  assert.match(changes,/참여자 이름으로 다시보기를 검색/);
  assert.match(changes,/고멤 방송을 골라[\s\S]*클래식 20명과 아카데미 16명[\s\S]*즐겨찾기만 표시/);
  assert.equal(await p.locator('#gomemOpen').evaluate(n=>n.hidden),!html.includes('wak-gomem-ui.js'));
  assert.equal(await p.innerText('#updatesHeading'),'최근 달라진 점');assert.equal(await p.locator('#recent>section li:visible').count(),recentCount);
  assert.deepEqual(await p.locator('#roadmap ol').evaluateAll(ns=>ns.map(n=>n.start)),[37,49,25,21,13,17]);
  assert.ok(await p.locator('#roadmap').isHidden()&&await p.locator('#released').isHidden());
  const fits=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#updates[open],#updatesList')].every(n=>n.scrollWidth<=n.clientWidth+1)&&document.querySelector('#updatesDone').getBoundingClientRect().bottom<=innerHeight));
  for(const [panel,count] of [['recent',recentCount],['roadmap',48]]){
   if(panel==='roadmap'){
    assert.equal(await p.locator('#roadmap ol[start="25"] li').count(),12);
    assert.match(await p.innerText('#roadmap'),/멤버별 시작 시각 계산[\s\S]*고멤 선택 기능 준비[\s\S]*합방 장면 공유[\s\S]*공개 전 종합 점검/);
    assert.equal(await p.innerText('#updatesHeading'),'개발 로드맵');
    assert.match(await p.innerText('#updatesPlan'),/60단계까지 반영/);
    assert.match(await p.innerText('#roadmap'),/방송 시간 비교[\s\S]*백업 합치기[\s\S]*제보 수정 확인[\s\S]*공유와 기록 보호/);
    for(const start of [37,49])assert.equal(await p.locator('#roadmap ol[start="'+start+'"] li').count(),12);
    assert.match(await p.innerText('#roadmap'),/고멤 방송 36명[\s\S]*기본 달력은 기존 7명[\s\S]*고멤 공지와 방송 예정은 표시하지 않아요[\s\S]*휴대폰과 PC[\s\S]*첫 48시간의 수집 기록/);
    await shot('plan');
   }
   await fits();
   assert.equal(await p.locator('#updatesList li:visible').count(),count);
   assert.equal(await p.locator('#updatesList').evaluate(n=>n.scrollTop),0);
   await p.locator('#updatesList').evaluate(el=>el.scrollTop=el.scrollHeight);
   assert.ok(await p.locator('#'+panel+' li:visible').last().evaluate(n=>n.getBoundingClientRect().bottom<=document.querySelector('#updatesList').getBoundingClientRect().bottom+1));
   if(width===390)await shot(panel);
   await p.click('#updatesSwitch');
  }
  // Older notes stay one tap away and fold up again on the next visit.
  assert.ok(await p.locator('#recent').isVisible());
  await p.click('#older summary');assert.equal(await p.locator('#released li:visible').count(),12);await fits();
  await p.locator('#updatesList').evaluate(el=>el.scrollTop=el.scrollHeight);if(width===390)await shot('older');
  if(width===320)await p.goBack();else if(width===860)await p.keyboard.press('Escape');else await p.click('#updatesDone');
  await closed();assert.equal(await fresh(),false);await p.reload();await closed();assert.equal(await fresh(),false);await fits();await shot('page');
  assert.equal(await p.evaluate(()=>localStorage.getItem('wak.updates.news.v1')),newsVersion);
  await open();
  assert.ok(await p.locator('#recent').isVisible()&&await p.locator('#released').isHidden());
  assert.equal(await p.locator('#updatesList').evaluate(e=>e.scrollTop),0);
  await p.goBack();await closed();await p.goForward();await visible();
  await p.click('#updatesClose');await closed();
  await p.evaluate(()=>{localStorage.removeItem('wak.updates.news.v1');localStorage.setItem('wak.updates.roadmap.13-20','1')});
  await p.goto(root+'?shared=1#day=2026-12-18');await closed();assert.equal(await fresh(),true);
  assert.equal(await p.evaluate(()=>history.state.day),'2026-12-18');
  assert.deepEqual(errors,[]);console.log('PASS updates',width,theme,size);await p.close()
 }
}finally{await browser.close()}
