// Run after node build.mjs. 추억의 왁타버스 lists public replays of the same date in earlier years.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {eligible} from '../tools/wak-timelines.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS;
const videos=eligible(readFileSync('isegyeidol/index.html','utf8'),JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8')));
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 await Promise.all([320,390,768,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),errors=[];let archives=0,broken=width===390;
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='past.test')return r.abort();
   if(u.pathname==='/waktaverse-archive.json'){archives++;return broken?r.fulfill({status:500}):r.fulfill({path:'dist/waktaverse-archive.json'})}
   return u.pathname==='/'?r.fulfill({path:'dist/index.html'}):r.abort()
  });
  const p=await ctx.newPage(),small=width<821;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.clock.setFixedTime(new Date('2026-12-25T10:30:00+09:00'));
  await p.goto('https://past.test/');await p.waitForSelector('#agendaBody .sectionhead');
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
  const inside=()=>p.evaluate(()=>[...document.querySelectorAll('.pastDay>*')].map(e=>e.getBoundingClientRect()).every((b,i,a)=>b.right<=el('past').getBoundingClientRect().right-8&&(!i||b.left>=a[i-1].right)));
  const heads=()=>p.locator('#pastRows h3').allTextContents(),picked=()=>p.evaluate(()=>[el('pastMonth').value,el('pastDate').value].join('-'));
  const shown=()=>p.locator('#pastRows .playRow').evaluateAll(a=>a.map(x=>x.href.split('/').at(-1)));
  // It is a list inside 다시보기 and starts from today.
  await p.click(small?'[data-go=toList]':'#toList');
  if(broken){
   // A failed download says so and can be tried again from here.
   await p.click('#toPast');await p.waitForSelector('#archiveStatus button');broken=false;await p.click('#archiveStatus button')
  }else{await p.fill('#keyword','노래');await p.click('#toPast')}
  assert.equal(await p.inputValue('#keyword'),'');assert.equal(await p.isVisible('#archive'),false);assert.equal(await p.isVisible('#layout'),false);
  await p.waitForSelector('#pastRows .videoCard');await fits();assert.ok(await inside());
  assert.deepEqual(await p.locator('#toList,#toAll,#toJoint,#toBest,#toPast').evaluateAll(a=>a.filter(b=>b.ariaPressed==='true').map(b=>b.id)),['toList','toPast']);
  assert.deepEqual(await heads(),['작년 오늘2025년 12월 25일 (목)','재작년 오늘2024년 12월 25일 (수)']);
  assert.equal(await p.isDisabled('#pastToday'),true);
  // Every listed replay began on that date of an earlier year. None of this year's is listed.
  const ids=await shown(),days=await p.evaluate(ids=>ids.map(id=>videos.find(v=>v.id===id).key),ids);
  assert.ok(ids.length>3&&days.every(d=>['2025-12-25','2024-12-25'].includes(d)),days.join());
  assert.ok(videos.filter(v=>['2025-12-25','2024-12-25'].includes(v[8]||v[2])).every(v=>ids.includes(v[1])));
  if(shots)await p.screenshot({path:shots+'/past-'+width+'.png',fullPage:true});
  if(shots&&width===390){await p.evaluate(()=>{document.documentElement.dataset.theme='dark';document.documentElement.dispatchEvent(new Event('wakdisplay'))});await p.screenshot({path:shots+'/past-dark.png',fullPage:true})}
  // Stars and chapters work as they do in every replay list.
  await p.locator('#pastRows [data-save]').first().click();assert.equal(await p.locator('#pastRows [data-save]').first().getAttribute('aria-pressed'),'true');
  // Dates move across the new year, and February 29 is reachable.
  for(let i=0;i<7;i++)await p.click('#pastNext');
  assert.equal(await picked(),'1-1');assert.deepEqual(await heads(),['작년2025년 1월 1일 (수)']);
  await p.click('#pastPrev');assert.equal(await picked(),'12-31');
  await p.selectOption('#pastMonth','2');assert.equal(await picked(),'2-29');assert.deepEqual(await heads(),['재작년2024년 2월 29일 (목)']);await fits();
  await p.selectOption('#pastDate','28');assert.equal((await heads()).length,2);
  // A chosen date survives a reload and coming back from that day's schedule.
  await p.reload();await p.waitForSelector('#pastRows .videoCard');assert.equal(await picked(),'2-28');
  await p.locator('#pastRows .homeHead button').first().click();
  assert.equal(await p.isVisible('#layout'),true);assert.equal(await p.evaluate(()=>ymd(date)),'2025-02-28');
  await p.goBack();await p.waitForSelector('#pastRows .videoCard');assert.equal(await picked(),'2-28');
  await p.click('#pastToday');assert.equal(await picked(),'12-25');
  // Members picked at the top narrow the list, and a day without them says so.
  await p.evaluate(()=>selectMember(1));
  const owners=await p.locator('#pastRows .clipMeta strong').allTextContents();assert.ok(owners.every(x=>x==='우왁굳'));
  const none=await p.evaluate(()=>{const has=new Set(videos.filter(v=>v.owner==='우왁굳'&&v.key<'2026').map(v=>v.key.slice(5)));let d=new Date(2024,0,1);while(has.has(ymd(d).slice(5)))d=add(d,1);choosePast(d);return el('pastRows').innerText});
  assert.match(none,/고른 멤버는 .*볼 수 있는 다시보기가 없어요/);
  // Leaving and returning starts from today again. Searching goes to the full list.
  await p.evaluate(()=>selectMember(0));await p.click('#toBest');assert.equal(await p.isVisible('#past'),false);
  await p.click('#toPast');assert.equal(await picked(),'12-25');
  await p.fill('#keyword','노래');assert.equal(await p.isVisible('#archive'),true);assert.equal(await p.isVisible('#past'),false);
  assert.deepEqual(errors,[]);await ctx.close()
 }));
 console.log('Past year checks passed.')
}finally{await browser.close()}
