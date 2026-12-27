// Node + Chromium, built public files only. All extra rows are ephemeral test fixtures.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
const root='https://plans.test/',errors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Seoul',serviceWorkers:'block'});
 context.setDefaultTimeout(11000);
 await context.route('**/*',r=>{
  const url=new URL(r.request().url()),f='dist'+(url.pathname==='/'?'/index.html':url.pathname);
  return url.origin+'/'===root&&existsSync(f)?r.fulfill({path:f}):r.abort()
 });
 const p=await context.newPage();
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('캘린더 기능'))errors.push(m.text())});
 await p.goto(root+'#day=2026-12-26');
 await p.evaluate(()=>{jump('2026-12-26',-1,0);loadArchive()});
 await p.waitForFunction(()=>archiveReady&&window.WakPlans&&el('wk-compare'));
 const action=(key,value)=>'[data-wkp="'+key+'"]'+(value!==undefined?'[data-key="'+value+'"]':'');
 const check=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)));
 const plans=()=>p.evaluate(()=>WakKit.read('plans'));
  // A fast rerender in the same task must retain the expanded state.
  await p.evaluate(()=>{el('wk-compare').querySelector('summary').click();jump('2026-12-26',-1,0)});
  await p.waitForSelector('#wk-compare[open] time');await check();
 const times=await p.locator('#wk-compare time').allTextContents();
 assert.ok(times.length>=2);assert.deepEqual(times,[...times].sort());
 // Later guests in the awards stream must not be copied into both scheduled channels.
 const awards=await p.locator('#wk-compare .wk-line').allTextContents();
 assert.ok(awards.some(x=>x.includes('주르르')&&!x.includes('비챤')));
 assert.ok(awards.some(x=>x.includes('비챤')&&!x.includes('주르르')));
 await p.evaluate(()=>jump('2026-12-23',-1,0));
 await p.waitForSelector('#wk-compare .wk-line:has-text("고세구 퀴즈")');
 const quiz=p.locator('#wk-compare .wk-line').filter({hasText:'고세구 퀴즈'});
 assert.equal(await quiz.count(),1);
 await quiz.locator('summary').click();
 assert.ok((await quiz.innerText()).includes('징버거 · 방송 종료'));
 assert.ok((await quiz.innerText()).includes('고세구 · 방송 종료'));
 assert.equal(await quiz.locator('[data-wkp="show"]').count(),2);
 await quiz.locator('details [data-wkp="show"]').click();
 await p.waitForSelector('#wk-save button:has-text("고세구 대기 저장")');
 await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'});
 await p.evaluate(()=>jump('2026-12-26',-1,0));
 await p.waitForSelector('#wk-compare .wk-line:has-text("SOOP 스트리머 대상")');
 console.log('PASS distinct awards channels, one quiz, both channel details accessible');
 const live='299576053',k='2026-12-26/5/'+live;
 // Start the waiting scenario before the real VOD arrived. Otherwise the simulated
 // upload duplicates the real first part, and the ambiguous-part guard correctly rejects it.
 await p.evaluate(()=>{
  const key='2026-12-26',id='216425309';
  const v=videos.find(v=>v.id===id);
  if(!v)return;
  const linked=records.filter(r=>r.links.includes('v'+id));
  if(linked.length!==1||linked[0].live?.id!=='299576053')throw Error('Wrong awards event');
  linked[0].links=linked[0].links.filter(k=>k!=='v'+id);
  videos.splice(videos.indexOf(v),1);
  videosByDay.set(key,videosByDay.get(key).filter(v=>v.id!==id));
  if(syncMeta.broadcasts)delete syncMeta.broadcasts[id]
 });
 const event=await p.evaluate(live=>records.find(r=>streamsOf(r).some(l=>l.id===live))?.id,live);
 assert.ok(Number.isInteger(event));
 await p.click(action('show',event));await p.click(action('toggle',live));await p.waitForSelector(action('toggle',live)+'[aria-pressed=true]');
 await check();await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'});
 await p.evaluate(()=>openHome());await p.waitForSelector('#wk-wait');
 assert.equal((await plans()).wait.length,1);
 // Two broadcasts on one day. One proof has the same ID, another has a different ID, the third has none.
 await p.evaluate(()=>{
  const key='2026-12-26',add=(id,title,broad,part,locked=0)=>{
   const video={id,originalId:id,title,key,person:5,owner:roster[5],posted:'2026-12-27',length:'1:10:00',game:'',started:key,locked,text:'',initial:''};
   videos.push(video);if(!videosByDay.has(key))videosByDay.set(key,[]);videosByDay.get(key).push(video);
   if(broad)(syncMeta.broadcasts??={})[id]=[broad,part,5,key]
  };
  window.addTrialVideo=add;
  add('900000001','시상식','299576054',1);add('900000002','같은 날의 다른 방송',null,0);
  WakKit.refresh()
 });
 await p.waitForSelector('#wk-wait [data-keep]');assert.equal(await p.locator('#wk-wait a[href*="900000001"]').count(),0);
 await p.click('#wk-wait summary');await p.click(action('attach',k+':900000002'));
 await p.waitForSelector('#wk-wait .wk-item>p a[href*="900000002"]');
 await p.click(action('attach',k+':900000002'));await p.waitForSelector('#wk-wait .wk-item>p a[href*="900000002"]',{state:'detached'});
 await p.evaluate(()=>{addTrialVideo('216425309','제목 변경 후 1부','299576053',1);WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a[href$="/216425309"]');await check();
 await p.click(action('seen',k));
 assert.equal(await p.evaluate(()=>watch.items['216425309']?.state),undefined);
 await p.evaluate(()=>{videos.find(v=>v.id==='216425309').title='1부 제목 재수정';WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a:has-text("1부 제목 재수정")');
 assert.equal(await p.locator('#wk-wait .new').count(),0);
 // A public duplicate temporarily invalidates the match, not the stored video's visibility.
 assert.ok((await plans()).wait[0].linked.includes('216425309'));
 await p.evaluate(()=>{addTrialVideo('900000003','회차 중복','299576053',1);WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a',{state:'detached'});
 const waitStatus=p.locator('#wk-wait .wk-item>.wk-badge');
 assert.equal(await waitStatus.textContent(),'연결 확인 중');
 assert.doesNotMatch(await p.locator('#wk-wait').textContent(),/공개 상태가 바뀐 영상/);
 for(const id of ['216425309','900000003'])assert.equal(await p.locator('#wk-wait details a[href$="/'+id+'"]').count(),1);
 await p.evaluate(()=>{syncMeta.broadcasts['900000003'][1]=2;videos.find(v=>v.id==='900000003').title='2부';WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a[href$="/900000003"]');
 assert.equal(await p.locator('#wk-wait .wk-item>p a').count(),2);
 assert.equal(await p.locator('#wk-wait .wk-item>p .new').count(),1);
 await p.evaluate(()=>{videos.find(v=>v.id==='900000003').locked=1;WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a[href$="/900000003"]',{state:'detached'});
 assert.ok((await plans()).wait[0].linked.includes('900000003'));
 assert.equal(await waitStatus.textContent(),'시청 가능');
 assert.match(await p.locator('#wk-wait').textContent(),/공개 상태가 바뀐 영상/);
 await p.evaluate(()=>{videos.find(v=>v.id==='216425309').locked=1;WakKit.refresh()});
 await p.waitForSelector('#wk-wait .wk-item>p a',{state:'detached'});
 assert.equal(await waitStatus.textContent(),'접근 제한');
 await p.reload();await p.evaluate(()=>openHome());await p.waitForFunction(()=>archiveReady&&el('wk-wait'));
 assert.equal((await plans()).wait.length,1);await p.click(action('drop',k));await p.waitForSelector('#wk-wait',{state:'detached'});
 console.log('PASS 37–39 sorted day, stable identity, ambiguous, manual, title, parts, status and retained wait');
 await p.evaluate(()=>{selected.add(roster[2]);selected.add(roster[5]);switchView(true)});
 await p.click('#wk-search summary');await p.click(action('every'));
 await p.fill('#wk-name','두 명이 함께 나온 방송');await p.selectOption('#wk-period','7');
 await p.click(action('save'));await p.waitForSelector(action('apply',0));await check();
 await p.evaluate(()=>{selected.clear();requireEvery=false;el('keyword').value='다른 단어';render()});
 await p.click(action('apply',0));
 assert.ok(await p.evaluate(()=>requireEvery&&selected.size===2&&el('keyword').value===''&&el('since').value===ymd(add(today,-6))&&el('until').value===ymd(today)&&hits.every(v=>matchesCast(v,viewIndex()))));
  const originalQuery=(await plans()).search[0];
  await p.click('#wk-search summary');await p.click(action('rename',0));
  const field=p.getByLabel('새 검색 이름',{exact:true});
  await field.fill('취소할 이름');await field.press('Escape');
  assert.deepEqual((await plans()).search[0],originalQuery);
  await p.click(action('rename',0));await field.fill('두 채널 · 최근 7일');await check();await field.press('Enter');
  await p.locator(action('apply',0)).filter({hasText:'두 채널 · 최근 7일'}).waitFor();
  await p.click('#wk-search summary');
  const storedQuery=(await plans()).search[0];
  assert.deepEqual(storedQuery,{...originalQuery,name:'두 채널 · 최근 7일'});
  await p.evaluate(()=>clearSearch());
  assert.deepEqual(await p.evaluate(()=>[requireEvery,el('wk-period').value,el('since').value,el('until').value,selected.size]),[false,'0','','',0]);
  assert.deepEqual((await plans()).search[0],storedQuery);
  await p.click('#wk-search summary');await p.click(action('apply',0));
  assert.deepEqual(await p.evaluate(()=>[requireEvery,el('wk-period').value,selected.size]),[true,'7',2]);
 await p.evaluate(()=>{el('since').value='2026-12-22';el('until').value='2026-12-24';searchArchive()});
 assert.ok(await p.evaluate(()=>hits.some(v=>v.id==='216110589')));
 await p.click('#wk-search summary');await p.selectOption('#wk-period','0');await p.click(action('save'));await p.waitForSelector(action('apply',1));
 await p.click(action('apply',0));assert.equal(await p.inputValue('#since'),'2026-12-22');
 await p.evaluate(()=>{const e=episodesFor(programmes[0]);pins.add(programmes[0][0]);for(const i of [0,2])for(const v of e[i].views)watch.items[v.id]={state:'done'};watch.recent=[e[1].views[0].id];openHome()});
 await p.waitForSelector('#wk-gaps-home');await p.click('#wk-gaps-home summary');
 assert.ok(await p.evaluate(()=>{const e=episodesFor(programmes[0]);return WakPlans.gaps(programmes[0]).some(r=>r.day===e[1].day)&&el('wk-gaps-home').textContent.includes(e[1].label)}));await check();
 console.log('PASS 40–41 saved rolling and fixed dates, verified guests and unfinished episode');
 const list=['216110589','216122931'];
 for(const k of list){
  await p.evaluate(id=>openWatch(id),k);
  await p.click('#watch '+action('enqueue',k));await p.waitForSelector('#watch '+action('enqueue',k)+':disabled')
 }
 await p.click('#watchTabs button');await p.click('[data-tab=queue]');await p.waitForSelector('#wk-queue [data-position]');
 await p.tap(action('up',list[1]));assert.deepEqual((await plans()).queue,[...list].reverse());
 await p.locator(action('down',list[1])).press('Alt+ArrowDown');assert.deepEqual((await plans()).queue,list);
 await p.click(action('remove',list[1]));await p.click(action('undo'));
 await p.reload();await p.evaluate(()=>openWatch());await p.click('[data-tab=queue]');
 await p.waitForSelector('#wk-queue [data-position]');assert.deepEqual((await plans()).queue,list);
 await p.evaluate(()=>{videos.find(v=>v.id==='216110589').locked=1;WakKit.refresh()});
 await p.waitForSelector('#wk-queue [data-position="216110589"]:has-text("건너뛰기")');
 assert.equal(await p.locator('#wk-queue>p>a').first().getAttribute('href'),'https://vod.sooplive.com/player/216122931');
 assert.deepEqual((await plans()).queue,list);await check();assert.deepEqual(errors,[]);
 console.log('PASS 42 touch, key order, duplicate prevention, undo, reload and private video skip')
}finally{await browser.close()}
