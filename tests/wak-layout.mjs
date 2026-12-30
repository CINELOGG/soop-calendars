// Run after node build.mjs. The calendar comes first and rarely used tools stay one tap away.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
// Exercise the same single broadcast before and at the 65-minute cutoff, regardless of the build day.
// Keep notice and replay checks within the same simulated night as the live snapshot.
const html=readFileSync('dist/index.html','utf8')
 .replace(/(<script [^>]*id="syncData"[^>]*>)(.*?)(<\/script>)/s,(_,open,json,close)=>
  open+JSON.stringify({...JSON.parse(json),vodChecked:'2026-12-26 17:25',vodUpdated:'2026-12-26 17:25'})+close)
 .replace(/(<script [^>]*id="notices"[^>]*>)(.*?)(<\/script>)/s,(_,open,json,close)=>{
 const data=JSON.parse(json);
 data.checked='2026-12-26 19:30';
 data.liveChecked='2026-12-27 01:55';
 data.live=[{date:'2026-12-26',member:0,id:'299579577',title:'TOP 10 감사드립니다',seen:data.liveChecked,active:true}];
 return open+JSON.stringify(data).replaceAll('<','\\u003c')+close
});
try{
 await Promise.all([320,390,768,860,1440].map(async width=>{
  const small=width<821,errors=[];
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:small,serviceWorkers:'block',timezoneId:'Asia/Seoul'}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='layout.test')return r.abort();
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):
    u.pathname==='/waktaverse-archive.json'?r.fulfill({path:'dist/waktaverse-archive.json'}):r.abort()
  });
  const firstScreen=async(time,late)=>{
   await p.clock.setFixedTime(new Date('2026-12-27T'+time+':00+09:00'));
   await p.goto('https://layout.test/');await p.waitForSelector('#agendaBody .sectionhead');
   await p.waitForFunction(()=>!livePending&&!liveRefreshing);
   assert.equal(await p.getAttribute('#airStamp','data-late'),String(late));
   assert.equal(await p.locator('#airList .airLink').count(),late?0:1);
   if(late)assert.match(await p.innerText('#netNote'),/갱신이 늦어/);
   else assert.doesNotMatch(await p.innerText('#netNote'),/갱신이 늦어/);
   const bottom=await p.locator('#agendaBody .sectionhead').evaluate(e=>e.getBoundingClientRect().bottom);
   assert.ok(bottom<p.viewportSize().height/2,'date heading at '+bottom+'px, width '+width+', '+time)
  };
  await firstScreen('02:00',false);
  await firstScreen('03:00',true);
  const fits=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+width);
  const none=()=>p.waitForFunction(()=>!document.querySelector('dialog[open]'));
  const menu=async()=>{await p.click(small?'[data-go=moreOpen]':'#moreOpen');await p.waitForSelector('#moreMenu[open]')};
  // A first visit opens on today. Only a view picked with the buttons is remembered for the next visit.
  const view=(page=p)=>page.locator('#views [aria-pressed=true]').innerText(),pickView=i=>p.click('#views button:nth-child('+(i+1)+')');
  const day=async(page=p)=>await page.locator('#agendaBody .range').count()?'목록':page.innerText('#agendaBody .sectionhead h3');
  const visit=async(hash='')=>{
   const tab=await ctx.newPage();await tab.goto('https://layout.test/'+hash);await tab.waitForSelector('#agendaBody .sectionhead');
   const seen=[await view(tab),await tab.innerText('#title'),await day(tab)];await tab.close();return seen
  };
  assert.equal(await view(),'일간');assert.equal(await p.locator('dialog[open]').count(),0);await fits();
  const today=await p.innerText('#title');assert.match(today,/^\d+월 \d+일/);
  // Every view starts on one day. The whole week or month opens only from its own button, and that is not remembered.
  for(const [i,name] of [[1,'주간'],[2,'월간']]){
   await pickView(i);assert.equal(await day(),today,name);
   await p.click('#legend button');assert.equal(await day(),'목록',name);await fits();
   assert.deepEqual((await visit()).filter((x,k)=>k!==1),[name,today]);
   await pickView(i);assert.equal(await day(),today,name)
  }
  assert.deepEqual(await visit('#day=2026-12-17'),['일간','12월 17일 (목)','12월 17일 (목)']);assert.equal((await visit())[0],'월간');
  // The first two weeks are on the first screen, with one picker row and nothing on top.
  await fits();assert.equal(await p.locator('dialog[open]').count(),0);
  assert.ok(await p.evaluate(()=>document.querySelectorAll('#grid .day')[13].getBoundingClientRect().bottom<innerHeight-60));
  assert.equal(new Set(await p.locator('.idolStrip button').evaluateAll(all=>all.map(b=>b.offsetTop))).size,1);
  assert.equal(await p.locator('.idolStrip button').count(),7);
  // Every day, future ones included, shows all seven members; a hollow circle means no broadcast or not announced.
  assert.ok(await p.locator('#grid .day').evaluateAll(all=>all.length>27&&all.every(d=>{
   const balls=[...d.querySelectorAll('.dots i')];return balls.length===7&&balls.every(i=>i.checkVisibility({visibilityProperty:true})&&i.getBoundingClientRect().width>3)
  })));
  assert.ok(await p.locator('#grid .hollow').count()>0);
  // The key always explains the blinking circle, also while nobody is live.
  assert.deepEqual(await p.locator('#legend .keys>span').allInnerTexts(),['● 방송','방송 중','○ 휴방·미정']);
  assert.equal(await p.locator('#legend .liveKey').evaluate(e=>getComputedStyle(e).animationName),'livePulse');
  // The menu is not a history step; what it opens is.
  const steps=await p.evaluate(()=>history.length);
  await menu();await fits();
  assert.ok(await p.locator('#moreMenu').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}));
  assert.equal(await p.isVisible('#moreMenu #myWatch'),true);assert.equal(await p.isVisible('#moreMenu #toHome'),!small);
  await p.keyboard.press('Escape');await none();assert.equal(await p.evaluate(()=>history.length),steps);
  await menu();await p.mouse.click(5,5);await none();
  for(const [button,dialog] of [['#alertsOpen','#watch'],['#subscribeCalendar','#feedDialog'],['#displayOpen','#displayBox'],['#updatesOpen','#updates'],['#guideOpen','#guideBox']]){
   await menu();await p.click(button);await p.waitForSelector(dialog+'[open]');
   assert.equal(await p.locator('dialog[open]').count(),1,button);await fits();
   await p.goBack();await none()
  }
  await p.goForward();await p.waitForSelector('#guideBox[open]');
  assert.match(await p.innerText('#syncTimes'),/공지[\s\S]*다시보기/);
  await p.click('#guideClose');await none();
  // The schedule has no filter of its own, and its tab says what it holds.
  assert.equal(await p.locator('#calNav :is(select,input,.filterToggle)').count(),0);
  assert.equal((await p.innerText(small?'[data-go=toCal]':'#toCal')).trim(),'방송 일정');
  // Picking a member shows it next to the calendar controls; clearing removes the row.
  assert.equal(await p.isVisible('#memberFilters'),false);
  await p.click('.idolStrip [data-idol="2"]');await p.click('#wakProfile');
  assert.equal(await p.locator('#pickedNames button:visible').count(),2);await fits();
  // A chosen member is framed in their own color, with no underline.
  assert.deepEqual(await p.locator('.idolStrip [aria-pressed=true]').evaluateAll(all=>all.map(b=>{
   const probe=document.body.appendChild(document.createElement('i'));probe.style.color=b.style.getPropertyValue('--accent');
   const own=getComputedStyle(probe).color;probe.remove();
   return own!==''&&getComputedStyle(b).boxShadow.startsWith(own)&&getComputedStyle(b,'::after').content==='none'
  })),[true,true]);
  await p.click('#memberControl');assert.equal(await p.isVisible('#memberFilters'),false);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'wakProfile');
  // The menu returns everything to the first screen.
  await menu();await p.click('#resetView');await none();assert.equal(await view(),'월간');
  assert.equal(await p.isVisible('#memberFilters'),false);
  // Members without a notice share one line.
  await p.evaluate(()=>{window.kept=records;records=[];redraw(false,false)});
  assert.equal(await p.locator('#agendaBody .noNotice').count(),1);assert.equal(await p.locator('.noNotice a .hollow').count(),7);
  await p.evaluate(()=>{records=window.kept;redraw(false,false)});
  // Search is one tap away from the calendar.
  if(small)await p.click('#searchOpen');else await p.click('#toList');
  await p.waitForSelector('#results .videoCard');assert.ok(await p.isVisible('#keyword'));
  if(small)assert.equal(await p.evaluate(()=>document.activeElement.id),'keyword');
  // Focus is shown once, on the box, in light and dark.
  await p.focus('#keyword');
  const theme=name=>p.evaluate(v=>{const root=document.documentElement;root.dataset.theme=v;root.dispatchEvent(new Event('wakdisplay'))},name);
  for(const night of [false,true]){
   await theme(night?'dark':'light');
   await p.waitForFunction(on=>document.documentElement.classList.contains('night')===on,night);
   const look=await p.evaluate(()=>['#keyword','.findbox'].map(s=>{const css=getComputedStyle(document.querySelector(s));return [css.outlineStyle,css.boxShadow!=='none']}));
   assert.deepEqual(look,[['none',false],['none',true]],'search focus '+night)
  }
  await theme('light');
  // Joint streams are a choice inside the replay view, not a tab of their own.
  const enabled=html.includes('id="gomemQuick"');
  assert.equal(await p.locator('.topSwitch .tabs button').count(),enabled?3:2);
  assert.equal(await p.locator('#dock button').count(),enabled?5:4);
  if(enabled){
   const quick=p.locator(small?'[data-go=gomemQuick]':'#gomemQuick');
   assert.equal((await quick.innerText()).trim(),'고멤 방송');
   assert.ok(await quick.evaluate(b=>b.previousElementSibling.textContent.trim()==='다시보기'&&b.scrollWidth<=b.clientWidth+1));
  }
  const pressed=()=>p.locator('#toList,#toAll,#toJoint').evaluateAll(all=>all.filter(b=>b.ariaPressed==='true').map(b=>b.id));
  assert.deepEqual(await pressed(),['toList','toAll']);
  await p.click('#toJoint');await p.waitForSelector('#jointRows article');await fits();
  assert.deepEqual(await pressed(),['toList','toJoint']);assert.equal(await p.isVisible('#indexTools'),false);
  if(small)assert.equal(await p.getAttribute('[data-go=toList]','aria-current'),'page');
  await p.goBack();await p.waitForSelector('#results .videoCard');assert.deepEqual(await pressed(),['toList','toAll']);
  await p.goForward();await p.waitForSelector('#jointRows article');await p.click('#toAll');await p.waitForSelector('#results .videoCard');
  // Two actions per replay; the rest opens below the card.
  const card=p.locator('#results .videoCard',{has:p.locator('[data-watch]')}).first();
  assert.equal(await card.locator('.videoMore').isVisible(),false);
  await card.locator('[data-fold=videoMore]').click();
  assert.ok(await card.locator('[data-watch]').isVisible()&&await card.locator('[data-report]').isVisible());await fits();
  await card.locator('[data-fold=videoMore]').click();assert.equal(await card.locator('.videoMore').isVisible(),false);
  // A date in the results opens the replays of that day. Its schedule is one tap away, and Back returns to the replays.
  const busy=await p.evaluate(()=>{const v=videos.find(v=>v.key<ymd(today)&&records.some(r=>r.key===v.key&&!r.live));el('keyword').value=v.title;searchArchive();return v.key});
  await p.locator('#results .jumpDay',{hasText:busy}).first().click();
  const cards=()=>p.locator('#agendaBody .videoCard').count(),shows=()=>p.locator('#agendaBody .entry').count(),tab=()=>p.evaluate(()=>document.querySelector('#agenda .parts [aria-pressed=true]').firstChild.data);
  assert.equal(await tab(),'다시보기');assert.ok(await cards(),busy);assert.equal(await shows(),0);await fits();
  await p.locator('#agenda .parts button',{hasText:'방송'}).click();assert.equal(await tab(),'방송');assert.ok(await shows(),busy);assert.equal(await cards(),0);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');
  await p.goBack();await p.waitForSelector('#agendaBody .videoCard');assert.equal(await tab(),'다시보기');
  await p.goBack();await p.waitForSelector('#results .videoCard');
  // Broadcasts, days off and cancellations start their bar, circle and text at the same places, in every text size.
  await p.evaluate(()=>{
   const day=records.find(r=>r.kind==='휴방'&&r.key<ymd(today)&&records.filter(x=>x.key===r.key&&x.kind!=='휴방').length>1).key;
   window.kept=records;records=records.map(r=>({...r}));records.find(r=>r.key===day&&r.kind!=='휴방').cancelled=true;
   window.before=snapshot();switchView(false);date=toDay(day);mode=0;part=0;render()
  });
  for(const size of ['','larger']){
   const columns=await p.evaluate(size=>{
    if(size)document.documentElement.dataset.size=size;
    const left=e=>Math.round(e.getBoundingClientRect().left*10)/10;
    const all=[...document.querySelectorAll('#agendaBody .entry')].map(e=>[left(e.querySelector('.splitBar')),left(e.querySelector('.name i')),left(e.querySelector('strong'))].join());
    const kinds=['.rest','.cancelled',':not(.rest,.cancelled)'].map(x=>document.querySelectorAll('#agendaBody .entry'+x).length>0);
    delete document.documentElement.dataset.size;return {places:[...new Set(all)],kinds}
   },size);
   assert.deepEqual(columns.kinds,[true,true,true]);assert.equal(columns.places.length,1,columns.places.join(' / '));
   const [bar,circle,text]=columns.places[0].split(',').map(Number);assert.ok(bar<circle&&circle===text)
  }
  await p.evaluate(()=>{records=window.kept;restoreView(window.before)});
  // History entries saved while the schedule still had filters keep their replay filters.
  assert.deepEqual(await p.evaluate(()=>{const now=snapshot();restoreView({...now,options:[2,1,1,0,1,0,0]});const got=controls.map(id=>el(id).selectedIndex);restoreView(now);return got}),[0,1,0,0]);
  // Back to the day view, also when the stored value is not one of ours.
  await p.click(small?'[data-go=toCal]':'#toCal');await pickView(0);assert.deepEqual(await visit(),['일간',today,today]);
  await p.evaluate(()=>localStorage.setItem('wak.view.v1','7'));assert.equal((await visit())[0],'일간');
  assert.deepEqual(errors,[]);console.log('PASS layout',width);await ctx.close()
 }))
}finally{await browser.close()}
