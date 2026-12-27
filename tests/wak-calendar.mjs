// Run with Chrome and Playwright after node build.mjs. No external calls.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome'});
try{
 for(const width of [320,390,1440]){
  const p=await browser.newPage({viewport:{width,height:840},hasTouch:true,timezoneId:'America/New_York'});
  p.setDefaultTimeout(5500);const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-21T10:00:00+09:00'));
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='test.soop-calendars.pages.dev')return r.abort();
   if(/^\/wak-(library\.(js|css)|quality\.js)$/.test(u.pathname))return r.fulfill({path:'dist'+u.pathname});
   if(u.pathname!=='/')return r.fulfill({path:'dist/waktaverse-archive.json'});
   // Test adding a future event at the fixed clock, before the real broadcast ended.
   const body=readFileSync('dist/index.html','utf8').replace(/(<script [^>]*id="notices"[^>]*>)(.*?)(<\/script>)/s,(_,a,s,b)=>{
    const n=JSON.parse(s);n.live=n.live.filter(l=>l.date<'2026-12-21');return a+JSON.stringify(n)+b
   });
   return r.fulfill({body,contentType:'text/html'})
  });
  const root='https://test.soop-calendars.pages.dev/';
  await p.goto(root);
  const more=async id=>{await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');await p.click(id)};
  await p.click('#prev');
  const before=await p.evaluate(()=>({day:history.state.day,count:history.length}));
  await more('#subscribeCalendar');await p.selectOption('#feedScope','joint');await p.selectOption('#feedAlarm','30');
  assert.equal(await p.locator('#feedUrl').inputValue(),root+'feeds/joint-30.ics');
  assert.ok(await p.locator('#feedDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(process.env.WAK_SHOTS)await p.screenshot({path:'feed'+width+'.png'});
  assert.ok(await p.locator('#feedUrl').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1));
  assert.equal(await p.evaluate(()=>history.length),before.count+1);
  const closed=async()=>{
   await p.waitForSelector('#feedDialog',{state:'hidden'});
   assert.equal(await p.evaluate(()=>history.state.day),before.day)
  };
  const forward=async()=>{
   await p.goForward();await p.waitForSelector('#feedDialog[open]');
   assert.equal(await p.inputValue('#feedUrl'),root+'feeds/joint-30.ics');
   assert.equal(await p.getAttribute('#feedOpen','href'),'webcal://test.soop-calendars.pages.dev/feeds/joint-30.ics')
  };
  await p.goBack();await closed();await forward();
  await p.keyboard.press('Escape');await closed();await forward();
  await p.reload();await p.waitForSelector('#feedDialog[open]');
  assert.equal(await p.inputValue('#feedUrl'),root+'feeds/joint-30.ics');
  await p.click('#feedDialog button[data-quiet]');await closed();
  await p.goto(root+'?test=1#day=2026-12-21&event=slot%2F2026-12-21%2F5%2Fmain');
  await p.click('#detail summary');await p.selectOption('#eventAlarm','10');
  const url=new URL(await p.locator('#detail .calBtns a').getAttribute('href'));
  assert.equal(url.hostname,'calendar.google.com');assert.equal(url.searchParams.get('dates').split('/')[0],'20261221T103000Z');
  assert.ok(await p.locator('#detail').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  const dl=p.waitForEvent('download');await p.click('#detail .calBtns button');
  const file=readFileSync(await (await dl).path(),'utf8').replaceAll('\r\n ','');
  assert.match(file,/DTSTART:20261221T103000Z/);assert.match(file,/TRIGGER:-PT10M/);
  assert.ok(readFileSync('dist/feeds/joint-10.ics','utf8').replaceAll('\r\n ','').includes(file.match(/UID:.*/)[0]));
  if(process.env.WAK_SHOTS)await p.screenshot({path:'event'+width+'.png'});
  assert.deepEqual(errors,[]);await p.close();console.log('PASS calendar',width)
 }
}finally{await browser.close()}
