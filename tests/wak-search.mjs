// Run after node build.mjs. One search box covers schedules, notices, replays, series, comment timelines and SOOP chapters.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8').replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({checked:'2026-12-22 17:07',
 target:'2026-12-22',liveChecked:'2026-12-22 17:01',live:[],ineBreak:{from:'2026-10-27',post:'2673'},entries:[{date:'2026-12-22',member:2,source:'soop',post:'700',time:'20:00',kind:'방송',title:'옵치 내전',note:''},
 {date:'2026-12-25',member:5,source:'soop',post:'701',time:'20:00',kind:'방송',title:'오버워치 대회',note:''}],
 cafe:[[6,'801','2026-12-22 15:10','오버워치 <b>모집</b>']]})+b);
const posts=[[3,'704','2026-12-21 20:05','오버워치 하실 분'],[5,'701','2026-12-20 12:00','크리스마스 안내']];
try{
 await Promise.all([320,390,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),p=await ctx.newPage(),errors=[];
  let asked=0,broken=false;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/wak-boards.mjs')return r.fulfill({path:'dist/wak-boards.mjs',contentType:'text/javascript'});
   if(u.pathname.endsWith('/wak-post-head.json'))return r.fulfill({json:{},headers:{'access-control-allow-origin':'*'}});
   if(u.pathname.endsWith('/waktaverse-posts.json'))return r.fulfill({body:JSON.stringify({posts}),contentType:'application/json',headers:{'access-control-allow-origin':'*'}});
   if(u.host!=='search.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/waktaverse-archive.json')return r.fulfill({path:'dist/waktaverse-archive.json'});
   if(/^\/chapters\/\d+\.json$/.test(u.pathname)){asked++;return broken?r.abort():r.fulfill({path:'dist'+u.pathname})}
   return r.abort()
  });
  await p.clock.setFixedTime(new Date('2026-12-22T20:10:00+09:00'));
  await p.goto('https://search.test/');await p.waitForFunction(()=>posts.length);
  const tabs=()=>p.locator('#resultTop .parts button').evaluateAll(a=>a.map(x=>x.textContent+(x.ariaPressed==='true'?' *':'')+(x.disabled?' -':'')));
  const open=name=>p.locator('#resultTop .parts button',{hasText:name}).click();
  const search=async text=>{await p.fill('#keyword',text);await p.waitForFunction(()=>archiveReady&&found&&(!playerNode.dataset.ids||playerYears.size||playerMissing))};
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
  const shot=async name=>{if(process.env.WAK_SHOTS){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:process.env.WAK_SHOTS+'/'+name+width+'.png'})}};
  // Nothing extra is shown until something is typed. Choosing the search box may already download the chapters.
  assert.equal(asked,0);
  await p.click(width<=820?'#searchOpen':'#toList');
  await p.waitForFunction(()=>archiveReady);assert.equal(await p.locator('#resultTop .parts').count(),0);
  await search('오버워치');await shot('search');await fits();
  assert.ok(asked>=3);
  const first=await tabs();assert.match(first.join(),/^방송\d+,공지2,다시보기\d+ \*$/);
  const shown=await p.evaluate(()=>found[0].map(r=>[r.key,r.title]));assert.ok(shown.every(x=>/오버워치|옵치/.test(x[1])),JSON.stringify(shown));
  // The short name finds the same schedules and notices, and the long break is listed once.
  await search('옵치');assert.deepEqual((await tabs()).slice(0,2),first.slice(0,2));
  await search('장기 휴방');assert.equal((await tabs())[0].replace(' *',''),'방송1');
  await search('오버워치');await open('방송');await shot('search-shows');await fits();
  assert.deepEqual(await p.locator('#results .jumpDay').allTextContents(),shown.map(x=>x[0]));assert.deepEqual(shown.slice(0,2),[['2026-12-25','오버워치 대회'],['2026-12-22','옵치 내전']]);
  await p.locator('#results .entry').first().click();await p.waitForSelector('#detail[open]');assert.match(await p.innerText('#content h2'),/오버워치 대회/);
  await p.goBack();await p.waitForFunction(()=>!document.querySelector('#detail').open);
  assert.equal((await tabs())[0],first[0]+' *','closing a schedule keeps the results');
  await open('공지');await shot('search-notes');await fits();
  assert.deepEqual(await p.locator('.noteHit').evaluateAll(a=>a.map(x=>[x.querySelector('strong').textContent,x.querySelector('a').href])),
   [['오버워치 <b>모집</b>','https://cafe.naver.com/f-e/cafes/27842958/articles/801'],['오버워치 하실 분','https://www.sooplive.com/station/lilpa0309/post/704']]);
  // A result opens its day on the matching list, and going back returns to the same results.
  await p.locator('#results .jumpDay').first().click();await p.waitForSelector('#agendaBody .notes');
  assert.equal(await p.evaluate(()=>ymd(date)),'2026-12-22');
  await p.goBack();await p.waitForSelector('.noteHit');assert.equal(await p.inputValue('#keyword'),'오버워치');assert.equal((await tabs())[1],'공지2 *');
  // Members and dates narrow every list. Replay filters leave only replays.
  await p.evaluate(()=>selectMember(4));assert.match((await tabs()).join(),/^방송 -,공지1 \*,/);await p.evaluate(()=>selectMember(0));
  await p.evaluate(()=>{el('until').value='2026-12-21';searchArchive()});assert.deepEqual((await tabs()).slice(0,2),['방송'+(shown.length-2),'공지1 *']);
  await p.evaluate(()=>{el('until').value='';el('access').selectedIndex=1;searchArchive()});assert.equal(await p.locator('#resultTop .parts').count(),0);
  await p.evaluate(()=>{el('access').selectedIndex=0;searchArchive()});
  // Words found only in a SOOP chapter lead to that second of the replay.
  const sample=await p.evaluate(()=>{
   for(const v of videos){
    const own=searchText(v.owner);
    for(const [t,name] of pointsFor(v).slice(chaptersFor(v).length)){const w=compact(name);if(w.length>7&&!v.text.includes(w)&&!own.includes(w))return {id:v.id,t,name}}
   }
  });
  await search(sample.name);await open('다시보기');
  const hit=p.locator('#results .foundPoints a[href="https://vod.sooplive.com/player/'+sample.id+'?change_second='+sample.t+'"]');
  assert.equal(await hit.count(),1,sample.name);assert.ok(await hit.isVisible());await fits();
  // Every match is real: each word is in the replay, its event, series or a named point.
  await search('릴파 마크');
  assert.ok(await p.evaluate(()=>hits.length&&hits.every(v=>v.owner==='릴파'||/릴파/.test(v.title)||pointsFor(v).some(x=>x[2].includes('릴파'))||viewIndex().has(v.originalId))));
  assert.equal(await p.locator('.foundPoints').evaluateAll(a=>a.filter(x=>x.querySelectorAll('a').length>3).length),0);
  // Series names open the series.
  await search('여우도시');await shot('search-series');await fits();
  await p.locator('.foundSeries button',{hasText:'여우도시'}).click();assert.equal(await p.inputValue('#keyword'),'');assert.match(await p.innerText('#resultTop h3'),/여우도시 \d+편/);
  await p.goBack();await p.waitForSelector('.foundSeries');assert.equal(await p.inputValue('#keyword'),'여우도시');
  await p.evaluate(()=>{document.querySelector('[data-theme-choice=dark]').click()});await search('오버워치');await open('공지');await shot('dark-notes');await open('다시보기');await shot('dark');
  await search('없는말없는말');assert.equal(await p.locator('#resultTop .parts').count(),0);assert.match(await p.innerText('#results .blank'),/찾는 방송, 공지, 다시보기가 없습니다/);
  await p.click('#results .blank button');assert.equal(await p.evaluate(()=>found),null);
  // A failed chapter file is reported and can be tried again; everything else still works.
  broken=true;await p.reload();await search('오버워치');await p.waitForSelector('.foundMissing');await fits();assert.equal((await tabs())[0].replace(' *',''),first[0]);
  broken=false;await p.click('.foundMissing button');await p.waitForFunction(()=>!document.querySelector('.foundMissing')&&playerYears.size>2);
  assert.ok(await p.evaluate(()=>{const t=performance.now();searchArchive(true);return performance.now()-t<400}),'slow search');
  assert.deepEqual(errors,[]);console.log('PASS search',width);await ctx.close()
 }))
}finally{await browser.close()}
