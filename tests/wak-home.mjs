// Run after node build.mjs. 나만의 홈 gathers favorite members' schedules and new replays, unfinished replays, recommendations and stars.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {eligible} from '../tools/wak-timelines.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const today='2026-12-25',shots=process.env.SHOTS;
const videos=eligible(readFileSync('isegyeidol/index.html','utf8'),JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8')));
const recent=videos.filter(r=>r[2]>='2026-12-05'&&r[2]<='2026-12-18').sort((a,b)=>b[2].localeCompare(a[2]));
const old=videos.filter(r=>r[2]<'2025-01-01').at(-1);
const own=n=>recent.filter(r=>r[0]===n),[later,pointed,opened]=[own(3)[0],own(5)[0],own(6)[0]];
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 await Promise.all([320,390,768,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),errors=[];let archives=0;
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host==='vod.sooplive.com')return r.fulfill({body:'test'});
   if(u.host!=='home.test')return r.abort();
   if(u.pathname==='/waktaverse-archive.json'){archives++;return r.fulfill({path:'dist/waktaverse-archive.json'})}
   return u.pathname==='/'?r.fulfill({path:'dist/index.html'}):r.abort()
  });
  const p=await ctx.newPage(),small=width<821;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.clock.setFixedTime(new Date(today+'T10:30:00+09:00'));
  await p.goto('https://home.test/');await p.waitForSelector('#agendaBody .sectionhead');
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
  const open=async()=>{if(small)await p.click('[data-go=toHome]');else{await p.click('#moreOpen');await p.click('#toHome')}await p.waitForSelector('#home:not([hidden])')};
  const block=n=>p.locator('#homeRows>section').nth(n),stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wak.watch.v1')||'{}'));
  // The first screen is still the calendar. Home asks for favorite members and shows everyone until then.
  assert.equal(await p.isVisible('#home'),false);assert.equal(await p.isVisible('#layout'),true);
  await open();await fits();
  assert.equal(await p.isVisible('#layout'),false);assert.equal(await p.isVisible('#homePeople'),true);
  assert.deepEqual(await p.locator('#homeRows h3').allTextContents(),['오늘과 다가오는 일정','새 다시보기','이어 볼 영상','추천 다시보기','즐겨찾기']);
  assert.match(await block(2).innerText(),/여기에 남아요/);assert.match(await block(3).innerText(),/골라 드려요/);assert.match(await block(4).innerText(),/☆를 누르면/);assert.equal(archives,0);
  assert.equal(await p.locator('#toCal[aria-pressed=true],#toList[aria-pressed=true]').count(),0);
  if(small)assert.equal(await p.getAttribute('[data-go=toHome]','aria-current'),'page');
  if(shots)await p.screenshot({path:shots+'/first-'+width+'.png',fullPage:true});
  // Several members can be picked in a row, and the choice is the one the library uses.
  await p.focus('#homePeople [data-person="3"]');await p.keyboard.press('Enter');await p.waitForFunction(()=>archiveReady&&document.querySelector('#morePicks'));
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.person),'3');await p.click('#homePeople [data-person="5"]');
  assert.deepEqual((await stored()).people,['릴파','고세구']);assert.equal(await p.isVisible('#homePeople'),true);
  await p.click('#homePick');assert.equal(await p.isVisible('#homePeople'),false);assert.equal(await p.innerText('#homePick'),'관심 멤버 2명');
  assert.equal(await p.evaluate(()=>selected.size),0);
  const fresh=await block(1).locator('.homePlay').evaluateAll(a=>a.map(x=>videos.find(v=>x.href.endsWith('/'+v.id)).owner));
  assert.ok(fresh.length&&fresh.every(x=>['릴파','고세구'].includes(x)),fresh.join());
  assert.ok(await block(0).locator('.entry .meta').evaluateAll(a=>a.every(x=>/릴파|고세구|이세계아이돌/.test(x.textContent))));
  // Opening a new replay moves it to the unfinished list.
  const first=block(1).locator('.homePlay').first(),href=await first.getAttribute('href');
  const popup=p.waitForEvent('popup');await first.click();await (await popup).close();
  await p.waitForFunction(h=>document.querySelectorAll('#homeRows>section')[2].querySelector('a[href="'+h+'"]'),href);
  assert.equal(await block(1).locator('a[href="'+href+'"]').count(),0);
  await block(1).locator('[data-save]').first().click();assert.equal(await block(1).locator('[data-save]').first().getAttribute('aria-pressed'),'true');
  // Records of any member are listed. A saved time opens the replay there.
  // Favorite members alone are enough for recommendations, which look through the older replays once.
  await p.waitForFunction(()=>archiveReady);assert.equal(archives,1);assert.equal(await p.isVisible('#archiveStatus'),false);
  const pickRows=()=>block(3).locator('.homePlay').evaluateAll(a=>a.map(x=>({id:x.href.split('/').at(-1),owner:videos.find(v=>x.href.endsWith('/'+v.id)).owner,why:x.querySelector('em').textContent})));
  let rows=await pickRows();
  assert.equal(rows.length,5);assert.equal(new Set(rows.map(x=>x.id)).size,5);assert.ok(rows.some(x=>x.owner==='릴파')&&rows.some(x=>x.owner==='고세구'));
  // Asking for others changes every row. Marking one as watched replaces only that row.
  await p.click('#morePicks');const others=await pickRows();
  assert.equal(others.length,5);assert.ok(others.every(x=>!rows.some(y=>y.id===x.id)));
  await block(3).locator('[data-home-done]').nth(1).click();rows=await pickRows();
  assert.equal((await stored()).items[others[1].id].state,'done');
  assert.deepEqual([0,2,3,4].map(i=>rows[i].id),[0,2,3,4].map(i=>others[i].id));assert.ok(!others.some(x=>x.id===rows[1].id));
  await p.evaluate(([later,pointed,opened,old])=>{
   localStorage.setItem('wak.watch.v1',JSON.stringify({people:['릴파','고세구'],recent:[opened],items:{[later]:{state:'later',note:'',point:''},[pointed]:{state:'',note:'메모',point:'0:10:05'}}}));
   localStorage.setItem('wak.calendar.v1.saved',JSON.stringify([later,old]))
  },[later[1],pointed[1],opened[1],old[1]]);
  await p.reload();await p.waitForFunction(()=>homeMode&&archiveReady);await fits();
  assert.equal(archives,2);
  const going=block(2).locator('.homePlay');
  assert.deepEqual(await going.evaluateAll(a=>a.map(x=>x.getAttribute('href').split('/').at(-1))),[pointed[1]+'?change_second=605',opened[1],later[1]]);
  assert.match(await going.first().innerText(),/0:10:05부터/);assert.match(await going.last().innerText(),/나중에 보기/);
  assert.equal(await block(4).locator('.homePlay').first().getAttribute('href'),'https://vod.sooplive.com/player/'+old[1]);
  if(shots)await p.screenshot({path:shots+'/home-'+width+'.png',fullPage:true});
  if(shots&&width===390){await p.evaluate(()=>{document.documentElement.dataset.theme='dark';document.documentElement.dispatchEvent(new Event('wakdisplay'))});await p.screenshot({path:shots+'/dark-390.png',fullPage:true})}
  // Nothing already in the records or in the new replays above is recommended, and every row says why.
  rows=await pickRows();const above=await p.locator('#homeRows>section:nth-child(-n+3) .homePlay,#homeRows>section:last-child .homePlay').evaluateAll(a=>a.map(x=>x.href.split('/').at(-1).split('?')[0]));
  assert.equal(rows.length,5);assert.ok(rows.every(x=>x.why&&!above.includes(x.id)));
  // An episode of a series leads to the next one, a star to similar broadcasts. Hidden replays are never offered.
  const reasons=await p.evaluate(()=>{
   const keep=[watch,saved,pins],index=watchIndex(),run=(recent,stars=[],shows=[])=>{watch={people:[],recent,items:{},tracking:true};saved=new Set(stars);pins=new Set(shows);return rankPicks(index,[])};
   const school=run(['215341763'])[0],horror=[...index.values()].find(v=>/공포/.test(v.title)&&v.key<'2026-01-01');
   const alike=run([],[horror.originalId]),pinned=run([],[],['wow']),none=run([]);[watch,saved,pins]=keep;
   return {school:[school.v.originalId,school.why],alike:alike[0].why,open:alike.every(x=>publicVideo(x.v)&&x.v.originalId!==horror.originalId),pinned:pinned.map(x=>x.why),none:none.length}
  });
  assert.deepEqual(reasons,{school:['215680893','마법학교 다음 회차'],alike:'비슷한 방송 · 공포 게임',open:true,pinned:['와우동 첫 회차'],none:0});
  // Watched replays leave the list and keep their note.
  await block(2).locator('[data-home-done]').first().click();
  assert.equal(await going.count(),2);assert.deepEqual((await stored()).items[pointed[1]],{state:'done',note:'메모',point:'0:10:05'});
  // A member picked at the top narrows everything, without changing the favorites.
  await p.evaluate(()=>selectMember(7));assert.deepEqual(await going.evaluateAll(a=>a.map(x=>x.getAttribute('href').split('/').at(-1))),[opened[1]]);assert.ok((await pickRows()).every(x=>x.owner==='비챤'));
  await p.evaluate(()=>selectMember(0));assert.deepEqual((await stored()).people,['릴파','고세구']);
  // All new replays open in 다시보기 with the favorites selected, and back returns home.
  if(await p.locator('#homeVideos').count()){
   await p.click('#homeVideos');assert.equal(await p.isVisible('#archive'),true);assert.deepEqual(await p.evaluate(()=>[...selected]),['릴파','고세구']);
   await p.goBack();await p.waitForSelector('#home:not([hidden])');assert.equal(await p.evaluate(()=>selected.size),0)
  }
  // The library opens over home and closes back to it.
  await p.locator('#home .jointTools button',{hasText:'내 보관함'}).click();assert.equal(await p.isVisible('#watch'),true);
  await p.click('#watchClose');await p.waitForSelector('#watch',{state:'hidden'});assert.equal(await p.isVisible('#home'),true);
  // A new notice opens today's notices. Searching leaves home.
  await p.evaluate(()=>choosePart(1));assert.equal(await p.isVisible('#layout'),true);assert.equal(await p.isVisible('#home'),false);
  await open();await p.fill('#keyword','노래');assert.equal(await p.isVisible('#archive'),true);assert.equal(await p.isVisible('#home'),false);
  await p.click(small?'[data-go=toCal]':'#toCal');assert.equal(await p.isVisible('#layout'),true);
  assert.deepEqual(errors,[]);await ctx.close()
 }));
 // Without favorites the first replay opened or starred is enough for recommendations, and stars come and go at once.
 await Promise.all(['open','star'].map(async way=>{
  const p=await browser.newPage({viewport:{width:390,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.context().route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host==='vod.sooplive.com')return r.fulfill({body:'test'});
   return u.host!=='home.test'?r.abort():u.pathname==='/'?r.fulfill({path:'dist/index.html'}):u.pathname==='/waktaverse-archive.json'?r.fulfill({path:'dist/waktaverse-archive.json'}):r.abort()
  });
  await p.clock.setFixedTime(new Date(today+'T10:30:00+09:00'));
  await p.goto('https://home.test/');await p.waitForSelector('#agendaBody .sectionhead');await p.click('[data-go=toHome]');
  const block=n=>p.locator('#homeRows>section').nth(n),stars=()=>block(4).locator('.homePlay').count();
  if(way==='open'){
   const popup=p.waitForEvent('popup');await block(1).locator('.homePlay').first().click();await (await popup).close()
  }else{
   const star=block(1).locator('[data-save]').first();await star.focus();await p.keyboard.press('Enter');
   assert.equal(await stars(),1);assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-pressed')),'true')
  }
  await p.waitForFunction(()=>archiveReady&&document.querySelectorAll('#homeRows>section:nth-child(4) .homePlay').length);
  if(way==='star'){
   await block(4).locator('[data-save]').first().focus();await p.keyboard.press('Enter');
   assert.equal(await stars(),0);assert.ok(await p.evaluate(()=>!!document.activeElement.closest('#home')))
  }
  // Seven series give seven recommendations. The last two are followed by the first five again.
  await p.evaluate(()=>{localStorage.clear();localStorage.setItem(pinKey,JSON.stringify(programmes.map(x=>x[0]).slice(0,7)))});
  await p.reload();await p.waitForSelector('#morePicks');
  const counts=[];for(let i=0;i<3;i++){counts.push(await block(3).locator('.homePlay').count());await p.click('#morePicks')}
  assert.deepEqual(counts,[5,2,5]);assert.deepEqual(errors,[]);await p.close()
 }));
 console.log('Home checks passed.')
}finally{await browser.close()}
