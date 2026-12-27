// Test the published build with isolated origins, including the actual backup file flow.
// No external website, signed-in browser, device storage or live inbox is used.
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const old='https://soop-calendars.pages.dev/',current='https://wakcalendar.kr/',id='216110589';
const scene='#day=2026-12-23&event=slot%2F2026-12-23%2F5%2Fmain&scene=73136';
const errors=[],container='wak.library.v1',tabs=tab=>'#watchTabs [data-tab="'+tab+'"]';
const page=readFileSync('dist/index.html','utf8');
async function context(width){
 const ctx=await browser.newContext({viewport:{width,height:844},timezoneId:'Asia/Seoul',hasTouch:width<=820,acceptDownloads:true,serviceWorkers:'block'});
 ctx.setDefaultTimeout(10000);
 ctx.on('page',p=>{
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('캘린더 기능'))errors.push(m.text())})
 });
 await ctx.route('**/*',r=>{
  const u=new URL(r.request().url()),file='dist'+u.pathname;
  if(![current,old].includes(u.origin+'/'))return r.abort();
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:page});
  if(!existsSync(file))return r.abort();
  return r.fulfill({path:file})
 });
 return ctx
}
async function open(p,url=current){
 await p.goto(url,{waitUntil:'commit'});
 await p.waitForFunction(()=>window.WakKit&&watchLabels.moments)
}
async function edit(p){
 await p.evaluate(id=>openWatch(id),id);
 await p.waitForSelector('#wm-editor')
}
async function addPoint(p,label,at){
 await p.fill('#wm-label',label);
 await p.fill('#wm-time',String(at));
 await p.click('#wm-save button[type=submit]');
 await p.locator('#wm-list .wm-caption b').filter({hasText:label}).first().waitFor()
}
async function fit(p){
 assert.ok(await p.locator('#watch').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'library overflow '+p.viewportSize().width)
}
async function linkContrast(p,selector){
 const ratio=await p.locator(selector).first().evaluate(a=>{
  const luminance=rgb=>rgb.match(/[0-9.]+/g).slice(0,3).map(n=>n/255)
   .map(n=>n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4))
   .reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
  const s=getComputedStyle(a),text=luminance(s.color),bg=luminance(s.backgroundColor);
  return (Math.max(text,bg)+.05)/(Math.min(text,bg)+.05)
 });
 assert.ok(ratio>=4.5,'low contrast '+selector+' '+ratio)
}
async function matrix(width){
 const ctx=await context(width),p=await ctx.newPage();
 await open(p);
 for(const [i,theme] of ['light','gray','dark','black'].entries()){
  await p.click('#appearance');await p.click('[data-theme-choice="'+theme+'"]');await p.keyboard.press('Escape');
  await p.waitForSelector('#displayBox',{state:'hidden'});assert.equal(await p.getAttribute('html','data-theme'),theme);
  await edit(p);await addPoint(p,'장면 '+(i+1),1316+i);await fit(p);
  if(i===0)await p.click('#watch [data-wkp="enqueue"][data-key="'+id+'"]');
  await p.click('[data-wm="library"]');await p.waitForSelector('#wm-library');
  assert.equal(await p.locator('#wm-list li').count(),i+1);await fit(p);await linkContrast(p,'#wm-list .wm-play');
  await p.click(tabs('queue'));await p.waitForSelector('#wk-queue [data-position="'+id+'"]');
  assert.equal(await p.locator('#wk-queue [data-position]').count(),1);await linkContrast(p,'#wk-queue a');
  await fit(p);await p.click('#watchClose');await p.waitForSelector('#watch',{state:'hidden'})
 }
 await p.reload();await p.evaluate(()=>openWatch());await p.click(tabs('moments'));await p.waitForSelector('#wm-library');
 assert.equal(await p.locator('#wm-list li').count(),4);await ctx.close();
 console.log('PASS library and queue across four themes',width)
}
async function redirect(){
 const ctx=await context(390),p=await ctx.newPage(),moves=[];
 p.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===p.mainFrame())moves.push(r.url().split('#')[0])});
 await p.goto(old+scene,{waitUntil:'commit'});await p.waitForURL(current+scene);
 for(const phase of ['redirect','reload']){
  if(phase==='reload')await p.reload();
  await p.waitForSelector('.viewLinks a[href$="/216110589?change_second=1316"]');
  await p.waitForSelector('.viewLinks a[href$="/216122931?change_second=5220"]');
  assert.equal(await p.innerText('.viewScenes [aria-pressed=true]'),'1번 문제')
 }
 assert.deepEqual(moves,[old,current,current]);
 await open(p,old+'?stay=1');assert.equal(p.url(),old+'?stay=1');
 await edit(p);await addPoint(p,'기존 주소 첫 장면',1316);
 await p.evaluate(k=>{for(const key of Object.keys(localStorage))if(key!==k)localStorage.removeItem(key)},container);
 await open(p,old);await p.getByRole('button',{name:'백업·복원 열기'}).click();assert.equal(p.url(),old);
 await p.waitForSelector('#watchFile',{state:'attached'});
 assert.equal(await p.evaluate(()=>WakKit.read('moments').items.length),1);
 // The base calendar must not erase this record when the extension is unavailable.
 const stored=await p.evaluate(k=>localStorage.getItem(k),container);
 const blocked=await ctx.newPage();
 await blocked.route('**/wak-library.js*',r=>r.abort());
 await blocked.goto(old+'?stay=1');
 assert.equal(await blocked.evaluate(()=>!!window.WakKit),false);
 await blocked.evaluate(()=>openWatch());await blocked.waitForFunction(()=>archiveReady);
 assert.equal(await blocked.evaluate(k=>localStorage.getItem(k),container),stored);
 await blocked.unroute('**/wak-library.js*');await open(blocked,old);assert.equal(await blocked.evaluate(()=>WakKit.read('moments').items[0].at),1316);
 await ctx.close();console.log('PASS one redirect, exact shared scene, stay, library-only protection and missing bundle')
}
async function legacy(p,note){
 await edit(p);await p.fill('#watchPoint','00:10');await p.fill('#watchNote',note);
 await p.click('#watchForm button[type=submit]')
}
async function files(p){
 await p.evaluate(()=>{openWatch();watchChoose('files')});await p.waitForSelector('#watchFile',{state:'attached'})
}
async function backup(){
 const ctx=await context(390),p=await ctx.newPage();
 await open(p,old+'?stay=1');await legacy(p,'휴대폰의 메모');
 await addPoint(p,'시작',0);await addPoint(p,'첫 문제',1316);await files(p);
 const download=p.waitForEvent('download');await p.click('[data-act="export"]');
 const file=await (await download).path(),incoming=JSON.parse(readFileSync(file,'utf8'));
 assert.equal(incoming.library.moments.items.length,2);assert.equal(incoming.items[id].note,'휴대폰의 메모');
 await open(p);await legacy(p,'PC의 메모');await addPoint(p,'첫 문제',1316);await files(p);
 const disk=()=>p.evaluate(()=>[watchKey,savedKey,pinKey,'wak.library.v1'].map(k=>localStorage.getItem(k)));
 const initial=await disk();
 const preview=async input=>{
  await p.setInputFiles('#watchFile',input);await p.waitForSelector('#wk-import [data-confirm]');await fit(p)
 };
 const confirm=async()=>{await p.click('#wk-import [data-confirm]');await p.waitForSelector('#wk-import',{state:'detached'})};
 await preview(file);assert.deepEqual(await disk(),initial);
 await p.click('#wk-import [data-cancel]');assert.deepEqual(await disk(),initial);
 await preview(file);
 const failWrite=()=>p.evaluate(key=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===key){Storage.prototype.setItem=set;throw new DOMException('test','QuotaExceededError')}
   return set.call(this,k,v)
  }
 },container);
 await failWrite();
 await confirm();assert.match(await p.innerText('#watchStatus'),/못했습니다/);
 assert.deepEqual(await disk(),initial,'failed fourth write rolls back all earlier writes');
 for(let round=1;round<=2;round++){
  await preview(file);await confirm();assert.match(await p.innerText('#watchStatus'),/합쳤습니다/);
  const [base,,,ext]=await disk(),local=JSON.parse(ext);
  assert.equal(JSON.parse(base).items[id].note,'PC의 메모');
  assert.deepEqual(local.conflicts.list.map(x=>x.note),['휴대폰의 메모']);
  assert.deepEqual(local.moments.items.map(x=>x.at).sort((a,b)=>a-b),[0,1316])
 }
 const after=await disk();
 const upload=x=>({name:'watch.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 const legacyFile={...incoming};delete legacyFile.library;
 // Two imports for the same video must remain individually removable.
 const extra=structuredClone(legacyFile);extra.items[id].note='태블릿의 메모';
 await preview(upload(extra));await confirm();
 const panel=p.locator('#wk-conflicts'),rows=panel.locator('article');
 await panel.locator(':scope > summary').click();await fit(p);
 assert.equal(await rows.count(),2);
 const first=rows.first(),remove=first.locator('[data-remove-conflict]');
 const both=await disk();
 await first.locator('summary').click();await first.getByRole('button',{name:'취소'}).click();
 assert.deepEqual(await disk(),both);
 await first.locator('summary').click();
 await failWrite();
 await remove.click();assert.match(await p.innerText('#watchStatus'),/저장하지 못했어요/);
 assert.deepEqual(await disk(),both);assert.equal(await rows.count(),2);
 // A newer list from a different tab invalidates the pending choice even for the same video.
 const second=await ctx.newPage();await open(second);
 assert.ok(await second.evaluate(()=>WakKit.save('conflicts',{list:WakKit.read('conflicts').list.reverse()})));
 await first.locator('.watchMemo').filter({hasText:'태블릿의 메모'}).waitFor();
 assert.equal(await remove.isVisible(),false);
 await second.close();
 await first.locator('summary').click();await remove.click();
 assert.deepEqual(await disk(),after,'only the chosen imported note was removed');
 const next=p.waitForEvent('download');await p.click('[data-act="export"]');
 const exported=JSON.parse(readFileSync(await (await next).path(),'utf8'));
 assert.deepEqual(exported.library,JSON.parse(after[3]));assert.equal(exported.items[id].note,'PC의 메모');
 await first.locator('summary').click();await remove.click();
 await panel.waitFor({state:'detached'});
 const cleared=await disk(),local=JSON.parse(after[3]);local.conflicts.list=[];
 assert.deepEqual(cleared.slice(0,3),after.slice(0,3));assert.deepEqual(JSON.parse(cleared[3]),local);
 await p.reload();await files(p);await p.waitForFunction(()=>archiveReady);
 assert.equal(await panel.count(),0);assert.deepEqual(await disk(),cleared);
 await preview(file);await confirm();assert.deepEqual(await disk(),after);
 console.log('PASS individual conflict deletion, cancel, quota, concurrent reorder, export and reload');
 // With no existing extension data a legacy file must still wait for the merge preview.
 const offline=await context(390),missing=await offline.newPage();
 await missing.route('**/wak-library.js*',r=>r.abort());
 await missing.goto(current);await files(missing);await missing.waitForFunction(()=>archiveReady);
 const keys=()=>missing.evaluate(()=>[watchKey,savedKey,pinKey,'wak.library.v1'].map(k=>localStorage.getItem(k)));
 const before=await keys();
 assert.equal(before[3],null);
 await missing.setInputFiles('#watchFile',upload(legacyFile));
 await missing.waitForSelector('#watchStatus:not(:empty)');
 assert.deepEqual(await keys(),before);
 assert.match(await missing.innerText('#watchStatus'),/새로고침/);
 await offline.close();
 await preview(upload(legacyFile));await p.click('#wk-import [data-cancel]');assert.deepEqual(await disk(),after);
 incoming.library.moments.items[0].at=-1;
 await p.setInputFiles('#watchFile',upload(incoming));await p.locator('#watchStatus').filter({hasText:/복원하지 못했습니다/}).waitFor();
 assert.deepEqual(await disk(),after);assert.equal(await p.locator('#wk-import').count(),0);
 await p.click(tabs('moments'));await p.waitForSelector('#wm-list li a');
 // Snapshot change in an existing tab and the same review data in a clean page.
 await ctx.route(current,r=>r.fulfill({contentType:'text/html',body:page.replace(/(<script [^>]*id="reviewData"[^>]*>)(.*?)(<\/script>)/s,(_,a,b,c)=>{
  const data=JSON.parse(b);data.vod[id]={status:'private'};return a+JSON.stringify(data).replaceAll('<','\\u003c')+c
 })}));
 await p.evaluate(id=>{
  review.vod[id]={status:'private'};
  ({videos,videosByDay}=indexVideos(recentRows,historyRows,records,review));
  renderWatch(true)
 },id);
 const other=await ctx.newPage();await open(other);await other.evaluate(()=>openWatch());await other.click(tabs('moments'));
 for(const q of [p,other]){
  await q.locator('#wm-list li').filter({hasText:'비공개'}).first().waitFor();
  assert.equal(await q.locator('#wm-list li a').count(),0);
  assert.equal(await q.locator('#wm-list [data-wm=share]').count(),0);
  assert.equal(await q.evaluate(id=>watch.items[id].note,id),'PC의 메모')
 }
 await ctx.close();console.log('PASS cross-origin backup, cancel, quota rollback, note conflict, repeated import, invalid file and withdrawal')
}
// Supply a previous public build to run a rollback rehearsal entirely in this test context.
async function rollback(folder){
 const ctx=await context(390),p=await ctx.newPage();
 await open(p);await legacy(p,'복귀 전 기록');await addPoint(p,'돌아올 장면',1316);
 await p.click('#watch [data-wkp="enqueue"]');
 const saved=await p.evaluate(key=>localStorage.getItem(key),container);
 const prior=readFileSync(folder+'/index.html','utf8');
 assert.ok(prior!==page&&!prior.includes('wak-library.js'));
 await p.route(current,r=>r.fulfill({contentType:'text/html',body:prior}));
 await p.goto(current);await p.evaluate(id=>openWatch(id),id);
 assert.equal(await p.inputValue('#watchNote'),'복귀 전 기록');
 await p.fill('#watchNote','구버전에서 추가한 메모');await p.click('#watchForm [type=submit]');
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),container),saved);
 await p.unroute(current);await open(p);
 assert.equal(await p.evaluate(id=>watch.items[id].note,id),'구버전에서 추가한 메모');
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),container),saved);
 await p.evaluate(()=>openWatch());await p.click(tabs('queue'));await p.waitForSelector('#wk-queue [data-position]');
 await p.click(tabs('moments'));await p.waitForSelector('#wm-list li');
 assert.ok((await p.innerText('#wm-list')).includes('돌아올 장면'));
 await ctx.close();console.log('PASS actual previous build, legacy edit, queue, moment and note retained on return')
}
try{
 if(process.env.WAK_PREVIOUS_DIST)await rollback(process.env.WAK_PREVIOUS_DIST);
 if(!process.argv.includes('--rollback-only')){
 await redirect();await backup();
 for(const width of [320,390,820,821,1440])await matrix(width);
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
