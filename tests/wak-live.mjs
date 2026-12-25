// Run after node build.mjs. The hourly broadcast file is a local fixture; no external calls.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const source=readFileSync('dist/index.html','utf8');
const embedded=JSON.parse(source.match(/<script [^>]*id="notices"[^>]*>(.*?)<\/script>/)[1]);
const html=source.replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({...embedded,
 checked:'2026-12-22 17:07',liveChecked:'2026-12-22 17:01',live:[]}).replaceAll('<','\\u003c')+b);
const stream={member:3,id:'299999999',date:'2026-12-22',title:'<b>테스트</b> 방송',seen:'2026-12-22 20:01',active:true,post:'1',participants:[3]};
const on={liveChecked:'2026-12-22 20:01',live:[stream]};
try{
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/New_York',serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];let reply=on,calls=0,hold=null;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.href==='https://cinelogg.github.io/soop-calendars/live.json'){
    calls++;await hold;
    if(reply===null)return r.abort();
    return r.fulfill({body:typeof reply==='string'?reply:JSON.stringify({popular:{},cinety:{},waktaverse:reply}),contentType:'application/json',headers:{'access-control-allow-origin':'*'}})
   }
   if(u.host!=='live.test')return r.abort();
   return u.pathname==='/'?r.fulfill({body:html,contentType:'text/html'}):
    u.pathname==='/waktaverse-archive.json'?r.fulfill({path:'dist/waktaverse-archive.json'}):r.abort()
  });
  await p.addInitScript(()=>localStorage.setItem('wak.updates.roadmap.13-20','1'));
  await p.clock.setFixedTime(new Date('2026-12-22T20:10:00+09:00'));
  const stamp=()=>p.textContent('#airStamp'),state=()=>p.evaluate(()=>notices.liveChecked);
  const settled=()=>p.waitForFunction(()=>!livePending&&!liveRefreshing);
  const refresh=async next=>{reply=next;await p.evaluate(()=>refreshLive())};
  // An old deployment is not called late before the first answer.
  let release;hold=new Promise(done=>release=done);
  await p.goto('https://live.test/');
  assert.equal(await stamp(),'생방송 확인 중');assert.equal(await p.getAttribute('#airStamp','data-late'),'false');
  release();hold=null;await settled();
  assert.equal(await stamp(),'9분 전 확인');
  assert.equal(await p.locator('#airList .airLink').count(),1);
  assert.equal(await p.locator('#airList .airTitle').textContent(),stream.title);
  // Malformed, partial, future and older files leave the verified state alone.
  for(const bad of [null,'{','{}',undefined,{...on,liveChecked:'2026-12-22 23:00'},{liveChecked:'2026-12-22 20:05',live:[{...stream,member:9}]},
   {liveChecked:'2026-12-22 20:05',live:[stream,stream]},{liveChecked:'2026-12-22 20:05',live:[{...stream,seen:'2026-12-22 19:01'}]},
   {liveChecked:'2026-12-22 19:01',live:[]}]){
   await refresh(bad);assert.equal(await state(),'2026-12-22 20:01');assert.equal(await p.locator('#airList .airLink').count(),1)
  }
  // The page data has an older broadcast check. It must not roll the newer file back.
  await p.evaluate(()=>refreshCalendar());
  assert.equal(await state(),'2026-12-22 20:01');assert.equal(await p.locator('#airList .airLink').count(),1);
  // A time-only check keeps the records, then the end of the stream clears the live list.
  await p.evaluate(()=>window.kept=records);
  await refresh({liveChecked:'2026-12-22 20:09',live:[stream]});
  assert.equal(await stamp(),'1분 전 확인');assert.ok(await p.evaluate(()=>kept===records));
  await refresh({liveChecked:'2026-12-22 20:10',live:[{...stream,active:false}]});
  assert.equal(await p.locator('#airList .airLink').count(),0);
  // An unreachable file eventually reports the delay.
  reply=null;const before=calls;await p.clock.setFixedTime(new Date('2026-12-22T21:30:00+09:00'));await p.reload();await settled();
  assert.ok(calls>before);assert.match(await stamp(),/^갱신 지연 · \d+시간 전 확인$/);
  assert.deepEqual(errors,[]);console.log('PASS live file',width);await ctx.close()
 }
}finally{await browser.close()}
