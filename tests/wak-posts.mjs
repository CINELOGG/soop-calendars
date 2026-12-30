// Run after node build.mjs. Board posts come from a local fixture; no external calls.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8').replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({checked:'2026-12-22 17:07',
 target:'2026-12-22',liveChecked:'2026-12-22 17:01',live:[],entries:[{date:'2026-12-22',member:2,source:'soop',post:'700',time:'20:00',kind:'방송',title:'저녁 방송',note:''},
 {date:'2026-12-22',member:4,source:'cafe',post:'800',time:'',kind:'휴방',title:'휴방',note:''},{date:'2026-12-23',member:6,source:'cafe',post:'801',time:'',kind:'방송',title:'내일 방송',note:''}],
 // Posts of the cafe board. Rows with a wrong member, number, time or title are left out without stopping the page.
 cafe:[[6,'801','2026-12-22 15:10','내일 8시에 만나요'],[1,'802','2026-12-22','<i>안내</i>'],[1,'802','2026-12-22','같은 글'],[9,'803','2026-12-22','멤버'],[1,'x','2026-12-22','번호'],[1,'804','어제','시각'],[1,'805','2026-12-22',' '],null]})+b);
const first=[[5,'703','2026-12-22 18:30','<b>합격자</b> 발표'],[0,'702','2026-12-22 02:22','팬아트 모집'],[2,'700','2026-12-22 17:00','8시 방송'],[2,'600','2026-01-05 12:00','옛날 안내']];
try{
 await Promise.all([390,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
  let remote=first,fallback=0;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url()),json=body=>r.fulfill({body:JSON.stringify(body),contentType:'application/json',headers:{'access-control-allow-origin':'*'}});
   if(u.href==='https://cinelogg.github.io/soop-calendars/isegyeidol/waktaverse-posts.json')return remote?json({posts:remote}):r.abort();
   if(u.host!=='posts.test')return r.abort();
   // Exercise both board URLs without sharing a cached response across fixture updates.
   if(u.pathname==='/wak-boards.mjs')return r.fulfill({contentType:'text/javascript',body:'export const boardFeed=(url,options)=>fetch(url,options)'});
   if(u.pathname==='/waktaverse-posts.json'){fallback++;return json({posts:first})}
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):
    u.pathname==='/waktaverse-archive.json'?r.fulfill({path:'dist/waktaverse-archive.json'}):r.abort()
  });
  await p.addInitScript(()=>localStorage.setItem('wak.updates.roadmap.13-20','1'));
  await p.clock.setFixedTime(new Date('2026-12-22T20:10:00+09:00'));
  const day=()=>p.evaluate(()=>[broadcastDay('2026-12-22').description,document.querySelector('#grid .today').getAttribute('aria-label'),document.querySelector('#agendaBody .sectionhead small').textContent]);
  const tabs=()=>p.locator('.parts button').evaluateAll(a=>a.map(x=>x.textContent+(x.ariaPressed==='true'?' *':'')+(x.disabled?' -':'')));
  const open=async name=>{await p.locator('.parts button',{hasText:name}).click();assert.ok((await tabs()).some(x=>x.startsWith(name)&&x.endsWith('*')))};
  const lines=()=>p.locator('.noNotice').evaluateAll(a=>a.map(x=>[x.querySelector('b').textContent,[...x.querySelectorAll('a,button')].map(y=>y.textContent.trim()).join()]));
  const notes=()=>p.locator('#agendaBody .notes').evaluateAll(a=>a.map(x=>[...x.querySelectorAll('.name')].map(y=>[y.textContent.trim(),...[...y.nextElementSibling.querySelectorAll('a')].map(z=>[z.querySelector('span').textContent,z.querySelector('small').textContent,z.href.split('/').slice(-3).join('/')])])));
  remote=null;await p.goto('https://posts.test/');await p.locator('.parts button',{hasText:'공지6'}).waitFor();assert.equal(fallback,1);
  const shown=await p.evaluate(()=>videosOn(today).length);assert.ok(shown);
  // A new post must not move a member out of the single undecided row.
  const checkUndecided=async()=>{
   assert.deepEqual(await lines(),[['미정','우왁굳,아이네,릴파,고세구,비챤']]);
   assert.equal(await p.locator('.noNotice button').count(),0);
   assert.equal(await p.locator('#agendaBody .notes').count(),0);
  };
  assert.deepEqual(await tabs(),['방송 *','공지6','다시보기'+shown]);
  await checkUndecided();
  assert.equal(await p.locator('#agendaBody .entry').count(),2);assert.equal(await p.locator('#agendaBody .videoCard').count(),0);
  // The notice tab retains every post, including scheduled ones. Markup in a title stays text.
  await open('공지');
  const cafe='27842958/articles/',wak=['우왁굳',['팬아트 모집','숲 · 02:22 ↗','ecvhao/post/702']],ine=['아이네',['<i>안내</i>','왁물원 ↗',cafe+'802']],jing=['징버거',['8시 방송','숲 · 17:00 ↗','jingburger1/post/700']],
   jururu=['주르르',['휴방','왁물원 ↗',cafe+'800']],gosegu=['고세구',['<b>합격자</b> 발표','숲 · 18:30 ↗','gosegu2/post/703']],viichan=['비챤',['내일 8시에 만나요','왁물원 · 15:10 ↗',cafe+'801']];
  assert.deepEqual(await notes(),[[wak,ine,jing,jururu,gosegu,viichan]]);assert.deepEqual(await tabs(),['방송','공지6 *','다시보기'+shown]);
  assert.equal(await p.locator('#agendaBody :is(.entry,.videoCard,.noNotice)').count(),0);
  await open('다시보기');assert.equal(await p.locator('#agendaBody .videoCard').count(),shown);assert.equal(await p.locator('.notes').count(),0);await open('공지');
  // Posts change neither the day's dots nor its counts.
  const withPosts=await day();await p.evaluate(()=>{posts=[];noteRecords=null;redraw(false,false)});
  assert.deepEqual(await notes(),[[ine,jururu,viichan]]);assert.deepEqual(await day(),withPosts);
  // Newer posts arrive without a reload; a broken file keeps the last list.
  const lilpa=['릴파',['새 글','숲 · 20:05 ↗','lilpa0309/post/704']],all=[[wak,ine,jing,lilpa,jururu,gosegu,viichan]];
  remote=[[3,'704','2026-12-22 20:05','새 글'],...first];await p.evaluate(()=>refreshPosts());assert.deepEqual(await notes(),all);
  remote=[[9,'1','x','']];await p.evaluate(()=>refreshPosts());assert.deepEqual(await notes(),all);assert.equal(fallback,1);
  await open('방송');await checkUndecided();
  // Advancing the check time cannot change the row or remove any posts.
  await p.evaluate(()=>{notices.checked='2026-12-22 20:09';render()});await checkUndecided();
  await open('공지');assert.deepEqual(await notes(),all);
  // No limit per member, newest first, and long titles are shown whole.
  const long='아주 긴 제목 '.repeat(30).trim();
  remote=[[3,'707','2026-12-22 20:09',long],[3,'706','2026-12-22 20:08','둘째'],[3,'704','2026-12-22 20:05','새 글'],...first];await p.evaluate(()=>refreshPosts());
  assert.deepEqual((await notes())[0][3].map(x=>x[0]),['릴',long,'둘째','새 글']);
  assert.ok(await p.locator('.notes a span').evaluateAll(a=>a.every(x=>x.scrollHeight<=x.clientHeight||getComputedStyle(x).display==='inline')));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // The circle matches the one beside the date.
  const circles=await p.evaluate(()=>{const day=document.createElement('div');day.innerHTML=broadcastDay('2026-12-22').html;
   return [...document.querySelectorAll('.notes .name')].map(x=>[x.querySelector('i').classList.contains('hollow'),day.children[names.indexOf(x.textContent.trim())].classList.contains('hollow')])});
  assert.equal(circles.length,7);for(const [here,date] of circles)assert.equal(here,date);assert.equal(new Set(circles.map(String)).size,2);
  remote=[[3,'704','2026-12-22 20:05','새 글'],...first];await p.evaluate(()=>refreshPosts());
  // Cafe posts saved with the next notice check arrive without a reload. Number 7 is a post for the whole group.
  const kept=await p.evaluate(()=>{const kept=notices,html=document.documentElement.outerHTML.replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({...notices,checked:'2026-12-22 20:10',cafe:[...notices.cafe,[7,'806','2026-12-22 19:00','단체 안내']]}).replaceAll('<','\\u003c')+b).replace(/(<script [^>]*id="syncData"[^>]*>).*?(<\/script>)/,'$1{}$2');reconcile(html);return kept});
  assert.deepEqual(await notes(),[[...all[0],['이세계아이돌',['단체 안내','왁물원 · 19:00 ↗',cafe+'806']]]]);
  await p.evaluate(x=>{notices=x;noteRecords=null;render()},kept);assert.deepEqual(await notes(),all);
  // Member filter.
  await p.evaluate(()=>selectMember(6));assert.deepEqual(await notes(),[[gosegu]]);await p.evaluate(()=>selectMember(0));
  // The chosen list stays on other dates. A date without it opens what it has, and returning brings the list back.
  await p.evaluate(()=>pick(+new Date(2026,0,5)));assert.deepEqual(await notes(),[[['징버거',['옛날 안내','숲 · 12:00 ↗','jingburger1/post/600']]]]);
  await p.waitForFunction(()=>archiveReady);
  const bare=await p.evaluate(()=>{for(let d=add(today,-60),i=0;i<900;i++,d=add(d,-1))if(videosOn(d).length&&!notesOn(d).length&&!items(d).length){pick(+d);return ymd(d)}});
  assert.match((await tabs()).join(),/^방송 -,공지 -,다시보기\d+ \*$/,bare);assert.ok(await p.locator('#agendaBody .videoCard').count());
  await p.evaluate(()=>pick(+today));assert.deepEqual(await notes(),all);
  // Nothing at all: no tabs, one sentence.
  await p.evaluate(()=>pick(+add(today,40)));assert.equal(await p.locator('.parts').count(),0);assert.equal(await p.locator('#agendaBody .blank').count(),1);
  // The full list of a week is split the same way. A cafe schedule whose post is listed is not repeated on its broadcast day.
  await p.evaluate(()=>{date=today;mode=1;range=true;render()});assert.equal(await p.locator('.parts').count(),1);
  const week=await notes();assert.deepEqual(week.find(x=>x.length===7),all[0]);assert.ok(!week.some(x=>x!==week.find(y=>y.length===7)&&x.some(y=>y[0]==='비챤'&&y[1][2]===cafe+'801')));
  await p.locator('.parts button',{hasText:'방송'}).click();assert.equal(await p.locator('.notes').count(),0);assert.ok(await p.locator('.range .sectionhead').count());
  // The first screen always starts on the schedule.
  await p.evaluate(()=>{choosePart(1);resetAll()});assert.match((await tabs())[0],/^방송 \*/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);console.log('PASS board posts',width);await ctx.close()
 }))
}finally{await browser.close()}
