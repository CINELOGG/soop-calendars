// Run after node build.mjs. The first screen stays small, search finds older timelines, and the keyboard never loses its place.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const html=readFileSync('dist/index.html','utf8'),source=readFileSync('isegyeidol/index.html','utf8');
const size=gzipSync(html,{level:9}).length;
assert.ok(size<245e3,'first page '+size);
// No picture depends on a second download.
assert.ok(/<image id="idolFaces"[^>]*? href="data:image\/webp/.test(html)&&/id="wakProfile"[^>]*><img [^>]*src="data:image\/webp/.test(html));
assert.deepEqual([...html.matchAll(/<(?:img|image) [^>]*?(?:src|href)="(?!data:)[^"]*"/g)].map(m=>m[0]),[]);
assert.ok(!readFileSync('dist/_headers','utf8').includes('immutable'));
// Nothing may get lost between the first page and the archive.
const block=(page,id)=>JSON.parse(page.match(new RegExp('<script [^>]*id="'+id+'"[^>]*>(.*?)</script>','s'))[1]);
const chapters=page=>JSON.parse(page.match(/const replayChapters=(\{[\s\S]*?\});/)[1]);
const {columns}=JSON.parse(readFileSync('dist/waktaverse-archive.json','utf8')),plain=JSON.parse(readFileSync('dist/waktaverse-history.json','utf8'));
const rows=columns[0].map((_,i)=>columns.map(c=>c[i])),byId=new Map(rows.map(r=>[r[1],r]));
assert.deepEqual(rows.map(r=>r.slice(0,9)),plain.map(r=>Array.from({length:9},(_,i)=>r[i]??null)));
const moved=(all,near,key,back)=>{
 let n=0;
 for(const [id,row] of Object.entries(all)){
  if(near[id]){assert.deepEqual(near[id],row);continue}
  const video=byId.get(id);assert.ok(video,id);
  if(video[9]?.[key]){n++;assert.deepEqual(back(video[9][key],video),row,id)}
  else assert.ok(!video[3]||row[key==='c'?2:0]!==video[4],'missing '+key+' '+id)
 }
 assert.ok(n>100,key+' '+n)
};
const told=Object.fromEntries(Object.entries(chapters(source)).map(([id,r])=>[id,[...r.slice(0,3),r[3].map(p=>p.slice(0,2))]]));
const near=Object.fromEntries(Object.entries(chapters(html)).map(([id,r])=>[id,[...r.slice(0,3),r[3].map(p=>p.slice(0,2))]]));
moved(told,near,'c',(c,v)=>[v[0],v[2],v[4],c]);
moved(block(source,'bestData'),block(html,'bestData'),'b',(b,v)=>[v[4],...b]);
moved(block(source,'guestData'),block(html,'guestData'),'g',g=>g);

const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 await Promise.all([390,1280].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'}),p=await ctx.newPage(),errors=[];
  let broken=0,odd=0,pages=0,version=readFileSync('dist/page.txt','utf8');
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='speed.test')return r.abort();
   if(u.pathname==='/'){pages++;return r.fulfill({body:html,contentType:'text/html'})}
   // While a deployment spreads, a new file can be answered with the page itself.
   if(u.pathname==='/waktaverse-archive.json'&&odd-->0)return r.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/page.txt')return version?r.fulfill({body:version}):r.abort();
   if(u.pathname==='/waktaverse-archive.json'&&broken-->0)return r.fulfill({path:'dist/waktaverse-history.json'});
   return /^\/(waktaverse-archive\.json|chapters\/\d+\.json)$/.test(u.pathname)?r.fulfill({path:'dist'+u.pathname}):r.abort()
  });
  const open=async()=>{await p.goto('https://speed.test/');await p.waitForSelector('#agendaBody .sectionhead')};
  const at=()=>p.evaluate(()=>{const a=document.activeElement;return a.getAttribute('aria-label')||a.textContent.trim()});
  // An archive without details, such as the backup, is completed afterwards.
  odd=1;await open();await p.evaluate(()=>loadArchive());await p.waitForFunction(()=>archiveReady&&Object.keys(replayChapters).length>1000);
  broken=1;await open();await p.evaluate(()=>loadArchive());
  await p.waitForFunction(()=>archiveReady&&Object.keys(replayChapters).length>1000&&playerIds.size>1000);
  broken=0;await open();
  assert.ok(await p.evaluate(()=>document.querySelector('#wakProfile img').decode().then(()=>true)));
  // An unchanged page is not downloaded again. A new name brings the new page once, and an unreachable one the page itself.
  const refresh=async(name)=>{version=name;pages=0;await p.evaluate(()=>refreshCalendar());assert.equal(await p.locator('#syncError').isVisible(),false);return pages};
  const same=version;
  assert.deepEqual([await refresh(same),await refresh('new'),await refresh(same),await refresh('')],[0,1,0,1]);version=same;
  // The keyboard: skip the header, choose a day and stay on it.
  await p.keyboard.press('Tab');assert.equal(await at(),'일정으로 바로가기');
  if(process.env.WAK_SHOTS)await p.screenshot({path:process.env.WAK_SHOTS+'/skip'+width+'.png'});
  await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>!!document.activeElement.closest('#archiveNav,#dock')),true);
  // The 18th must have a schedule for the detail and focus checks below.
  await p.evaluate(()=>{date=toDay('2026-12-01');chooseView(2)});
  const day=p.locator('#grid .day:not(.out)');
  await day.nth(9).focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowDown');
  const picked=await at();assert.equal(picked,await day.nth(17).getAttribute('aria-label'));
  await p.keyboard.press('Enter');assert.equal(await at(),picked);assert.match(picked,/18일/);
  await p.evaluate(()=>redraw(false,false));assert.equal(await at(),picked);
  await p.locator('#legend button').focus();await p.keyboard.press('Enter');assert.equal(await at(),'선택일 보기');
  await p.keyboard.press('Enter');
  // Going to another screen continues from its heading, and closing an event from the row that opened it.
  await p.evaluate(()=>choosePart(0));const row=p.locator('#agendaBody .entry').first();
  await row.focus();const name=await at();await p.keyboard.press('Enter');await p.waitForSelector('#detail[open]');
  assert.ok(await p.getAttribute('#detail','aria-label'));
  await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'});await p.waitForTimeout(100);assert.equal(await at(),name);
  // Search says how much it found, once.
  await p.evaluate(()=>switchView(true));await p.focus('#keyword');await p.keyboard.type('오버워치');
  await p.waitForFunction(()=>playerYears.size>2&&/^검색 결과 방송 \d+건, 공지 \d+건, 다시보기 \d+편$/.test(el('spoken').textContent));
  assert.equal(await p.evaluate(()=>document.activeElement.id),'keyword');
  await p.locator('.jumpDay').first().focus();await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.closest('#agendaBody')&&document.activeElement.tagName),'H3');
  assert.equal(await p.locator('[role=heading][aria-level="1"]').count(),1);
  // A search that began before the details came still looks through the chapters of every year.
  broken=1;await p.goto('about:blank');await p.goto('https://speed.test/');await p.waitForSelector('#keyword',{state:'attached'});await p.evaluate(()=>switchView(false));await p.evaluate(()=>{const k=el('keyword');k.focus();k.value='뱅';k.dispatchEvent(new Event('input',{bubbles:true}))});
  await p.waitForFunction(()=>indexMode&&playerYears.size>2);
  assert.deepEqual(errors,[]);await ctx.close()
 }));
 console.log('speed ok, first page',Math.round(size/1024)+'KB')
}finally{await browser.close()}
