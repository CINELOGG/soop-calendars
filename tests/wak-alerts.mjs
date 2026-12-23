// Run after node build.mjs. All network routes are local fixtures.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8');
const at=t=>new Date('2026-12-21T'+t+':00+09:00');
try{
 for(const width of [390,320,1440,1920]){
  const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/New_York',serviceWorkers:'block',colorScheme:width===320?'dark':'light'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.stack));p.setDefaultTimeout(25000);
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='alerts.test')return r.abort();
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):
    u.pathname==='/waktaverse-history.json'?r.fulfill({path:'dist/waktaverse-history.json'}):r.abort()
  });
  await p.clock.setFixedTime(at('17:15'));
  await p.goto('https://alerts.test/');
  const more=async id=>{await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');await p.click(id)};
  const wait=()=>p.evaluate(async()=>{wakAlerts.check();await navigator.locks.request('wak.alerts.v1',()=>{})});
  const hidden=async()=>assert.ok(await p.isHidden('#alertToast'));
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
    [...document.querySelectorAll('#watch[open],#alertToast:not([hidden])')].every(e=>e.scrollWidth<=e.clientWidth+1)));
  const shot=async name=>{if(process.env.WAK_SHOTS)await p.screenshot({path:name+width+'.png'})};
  await wait();await hidden();assert.equal(await p.evaluate(()=>localStorage.getItem('wak.alerts.v1')),null);
  await p.evaluate(()=>{
   notices.checked='2026-12-21 17:09';notices.liveChecked='2026-12-21 17:04';
   window.fixture={member:3,date:'2026-12-21',time:'18:00',source:'soop',post:'999999',kind:'방송',title:'공식 일정',event:'alert-test'};
   window.replaceSlot=props=>{
    Object.assign(window.fixture,props);
    records=buildRecords({...notices,entries:[window.fixture],live:[]},today,scheduleText,review);
   };
   window.replaceSlot({});
  });
  await more('#alertsOpen');await p.waitForSelector('#alertSave');await fits();await shot('settings');
  const save=p.locator('#alertSave'),quiet=p.locator('[data-alert=quiet]');
  const selection=async disabled=>{
   assert.equal(await save.isDisabled(),disabled);
   assert.equal(await p.isVisible('#alertFeedback'),disabled);
   if(disabled)assert.match(await p.innerText('#alertFeedback'),/선택/);
  };
  const pick=id=>p.click('[data-pick="'+id+'"]');
  await selection(true);
  assert.match(await p.innerText('#alertHint'),/약 30분마다 확인해 알림이 늦을 수/);
  assert.match(await quiet.innerText(),/23:00~07:00.*꺼짐/);
  assert.ok(await p.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   return rect('#watch>.row').bottom<=rect('#alertHint').top &&
    rect('[data-alert=quiet]').bottom<=rect('.alertActions').top &&
    rect('#alertSave').bottom<=rect('#watch').bottom+1
  }),'Delay, quiet hours and actions visible together on entry');
  await quiet.click();assert.match(await quiet.innerText(),/켜짐/);await selection(true);
  await quiet.click();assert.match(await quiet.innerText(),/꺼짐/);
  await pick('school');await selection(false);await pick('school');await selection(true);
  await pick('릴파');await selection(false);
  for(const id of ['live','soon','change'])await pick(id);
  await selection(true);assert.match(await p.innerText('#alertFeedback'),/알림 종류/);
  for(const id of ['live','soon','change','릴파'])await pick(id);
  await selection(true);
  assert.equal(await p.evaluate(()=>localStorage.getItem('wak.alerts.v1')),null);
  for(const id of ['릴파','early','vod','school'])await p.click('[data-pick="'+id+'"]');
  await p.click('#alertSave');await p.waitForSelector('[data-alert=stop]');await fits();await shot('saved');
  await pick('릴파');await pick('school');await selection(true);
  assert.ok(await p.isEnabled('[data-alert=stop]'));
  await pick('릴파');await selection(false);
  await p.goBack();await p.waitForSelector('#watch',{state:'hidden'});await p.goForward();await p.waitForSelector('#alertSave');
  await p.click('#watchClose');await p.waitForSelector('#watch',{state:'hidden'});
  await wait();await hidden();
  const clock=async t=>{await p.clock.setFixedTime(at(t));await wait()};
  const check=async pattern=>{
   assert.match(await p.innerText('#alertSummary'),pattern);await fits();await p.click('#alertsHide');await wait();await hidden()
  };
  await clock('17:30');await shot('lead');await check(/30분 전/);
  await clock('17:50');await check(/10분 전/);
  await p.evaluate(()=>{notices.checked='2026-12-21 17:50';window.replaceSlot({time:'19:00'})});
  await wait();await check(/18:00 → 19:00/);
  await p.evaluate(()=>{notices.checked='2026-12-21 17:51';window.replaceSlot({cancelled:true})});
  await clock('17:51');await check(/일정 취소/);
  await p.evaluate(()=>{
   const live={active:true,id:'99887766',date:'2026-12-21',seen:'2026-12-21 17:51',title:'TEST <script>',member:3};
   records=buildRecords({...notices,entries:[window.fixture],live:[live,{...live,member:4,id:'99887767'}]},today,scheduleText,review)
  });
  await wait();await check(/릴파 생방송/);
  await p.evaluate(()=>{
   const v={person:3,owner:names[3],key:'2026-12-21',posted:'2026-12-21',originalId:'99887711',id:'99887711',title:'test <b> 제목',locked:0};
   videos.push(v,{...v,id:'99887713',originalId:'99887713',locked:1});
   videosByDay.set(v.key,[v]);programmes[0][5].push([v.key,'모의 회차',[[3,v.id]]])
  });
  await wait();await check(/마법학교 새 회차/);
  await p.evaluate(()=>videos.push({...videos.at(-2),id:'99887712',originalId:'99887712'}));
  await wait();await check(/릴파 새 다시보기/);
  await more('#alertsOpen');await fits();await shot('inbox');
  assert.equal(await p.locator('#alertInbox .alertItem').count(),4);
  assert.equal(await p.locator('#alertInbox b,#alertInbox script').count(),0);
  assert.ok(!/TEST|제목|모의 회차/.test(await p.evaluate(()=>localStorage.getItem('wak.alerts.seen.v1'))));
  await p.evaluate(()=>{review.vod['99887711']={status:'private'};review.vod['99887712']={status:'deleted'}});
  await wait();assert.equal(await p.locator('#alertInbox a[href*="vod.sooplive"]').count(),0);
  await p.click('#watchClose');await p.waitForSelector('#watch',{state:'hidden'});
  await p.evaluate(()=>{notices.checked='2026-12-21 18:01';window.replaceSlot({cancelled:false,time:'18:40',note:'시간 미정'})});
  await clock('18:01');await check(/취소 철회/);await clock('18:10');await hidden();
  // The last full check is at 19:30, but hourly live checks continue.
  await p.evaluate(()=>{
   notices.liveChecked='2026-12-21 18:58';
   window.replaceSlot({time:'19:30',note:''})
  });
  await clock('19:00');await check(/30분 전/);
  await clock('19:20');await check(/10분 전/);
  await p.evaluate(()=>{notices.checked='2026-12-21 19:34';window.replaceSlot({time:'20:40'})});
  await clock('19:35');await check(/19:30 → 20:40/);
  await clock('20:10');await hidden(); // stale live check
  assert.deepEqual(await p.evaluate(()=>{
   const late=(checked,...times)=>{notices.checked=checked;return times.map(t=>noticeWindow(stampMs(t)).late)};
   const next=t=>localClock(noticeWindow(stampMs('2026-12-22 '+t)).next);
   return [
    late('2026-12-21 16:14','2026-12-21 19:59','2026-12-21 20:00'),
    late('2026-12-21 19:34','2026-12-21 23:59','2026-12-22 00:00','2026-12-22 12:39','2026-12-22 12:40'),
    late('2026-12-22 12:00','2026-12-22 12:40','2026-12-22 16:39','2026-12-22 16:40'),
    late('2026-12-22 11:59','2026-12-22 12:40'),
    ['00:00','12:10','16:10','19:30'].map(next)
   ]
  }),[[false,true],[false,false,false,true],[false,false,true],[true],['12:10','16:10','19:30','12:10']]);
  await p.evaluate(()=>{records=buildRecords({...notices,entries:[],live:[{date:'2026-12-21',active:true,member:3,id:'9999999',seen:'2026-12-21 23:00',title:'심야'}]},today,scheduleText,review)});
  await clock('23:00');await hidden();
  await p.reload();await wait();await hidden();
  await more('#alertsOpen');await p.click('[data-alert=stop]');await p.waitForSelector('#alertSave');
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('wak.alerts')).length),0);
  assert.deepEqual(errors,[]);console.log('PASS consent, KST, reminders, updates, withdrawals, duplicates, layout, unsubscribe',width);await ctx.close()
 }
}finally{await browser.close()}
