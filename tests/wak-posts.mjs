// Run after node build.mjs. Board posts come from a local fixture; no external calls.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8').replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({checked:'2026-12-22 17:07',
 target:'2026-12-22',liveChecked:'2026-12-22 17:01',live:[],entries:[{date:'2026-12-22',member:2,source:'soop',post:'700',time:'20:00',kind:'방송',title:'저녁 방송',note:''}]})+b);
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
   if(u.pathname==='/waktaverse-posts.json'){fallback++;return json({posts:first})}
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):
    u.pathname==='/waktaverse-history.json'?r.fulfill({path:'dist/waktaverse-history.json'}):r.abort()
  });
  await p.addInitScript(()=>localStorage.setItem('wak.updates.roadmap.13-20','1'));
  await p.clock.setFixedTime(new Date('2026-12-22T20:10:00+09:00'));
  const rows=p.locator('#agendaBody .post'),links=()=>rows.evaluateAll(a=>a.map(x=>x.href)),day=()=>p.evaluate(()=>[broadcastDay('2026-12-22').description,document.querySelector('#grid .today').getAttribute('aria-label'),document.querySelector('#agendaBody .sectionhead small').textContent]);
  remote=null;await p.goto('https://posts.test/');await rows.first().waitFor({state:'attached'});assert.equal(fallback,1);
  // Posts stay folded below the day until asked for.
  assert.equal(await rows.first().isVisible(),false);assert.match(await p.innerText('.postFold summary'),/숲 공지 2개/);
  await p.click('.postFold summary');assert.ok(await rows.first().isVisible());
  // The post already behind a schedule is not repeated, and markup in a title stays text.
  assert.deepEqual(await links(),['https://www.sooplive.com/station/ecvhao/post/702','https://www.sooplive.com/station/gosegu2/post/703']);
  assert.equal(await rows.nth(1).locator('strong').textContent(),'<b>합격자</b> 발표');
  // Posts change neither the day's dots nor its counts.
  const withPosts=await day();await p.evaluate(()=>{posts=[];postRecords=null;redraw(false,false)});
  assert.equal(await rows.count(),0);assert.deepEqual(await day(),withPosts);
  // Newer posts arrive without a reload; a broken file keeps the last list.
  remote=[[3,'704','2026-12-22 20:05','새 글'],...first];await p.evaluate(()=>refreshPosts());assert.equal(await rows.count(),3);
  remote=[[9,'1','x','']];await p.evaluate(()=>refreshPosts());assert.equal(await rows.count(),3);assert.equal(fallback,1);
  // Only a post newer than the last notice check replaces "no notice yet", also under the status filter.
  const pending=()=>p.locator('.noNotice').evaluateAll(a=>a.map(x=>[x.querySelector('b').textContent,[...x.querySelectorAll('a')].map(y=>y.textContent.trim()).join(),x.querySelector('a').href]));
  const lines=[['새 글 있음 · 일정 확인 전','릴파,고세구','https://www.sooplive.com/station/lilpa0309/post/704'],['아직 공지 없음','우왁굳,아이네,주르르,비챤']];
  const check=async()=>{const got=await pending();assert.deepEqual(got[0],lines[0]);assert.deepEqual(got[1].slice(0,2),lines[1])};
  await check();await p.evaluate(()=>{el('status').value='공지 미정';render()});await check();
  await p.evaluate(()=>{el('status').selectedIndex=0;render()});
  // Member and content filters.
  await p.evaluate(()=>selectMember(6));assert.deepEqual(await links(),['https://www.sooplive.com/station/gosegu2/post/703']);
  await p.evaluate(()=>{selectMember(0);el('contentMode').selectedIndex=2;render()});assert.equal(await rows.count(),0);
  await p.evaluate(()=>{el('contentMode').selectedIndex=0;pick(+new Date(2026,0,5))});assert.equal(await rows.count(),1);
  await p.evaluate(()=>{date=today;mode=1;range=true;render()});assert.equal(await rows.count(),3);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);console.log('PASS board posts',width);await ctx.close()
 }))
}finally{await browser.close()}
