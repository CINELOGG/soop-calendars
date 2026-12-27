// Run after node build.mjs. No requests leave the mock calendar origin.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const html=readFileSync('dist/index.html','utf8'),cut=html.slice(0,html.indexOf('<main>'));
assert.ok(cut.includes('id="wakBoot"'));
const base='https://startup.test/';
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 await Promise.all([[1366,768],[1920,1080]].map(async ([width,height])=>{
  const p=await browser.newPage({viewport:{width,height},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  const errors=[],requests=[];
  let broken=0;
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(20000);
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!==new URL(base).origin)return r.abort();
   if(u.pathname==='/'&&r.request().isNavigationRequest()){
    requests.push(u.searchParams.get('wakRetry'));
    const body=broken>0?cut:html;
    if(broken>0)broken--;
    return r.fulfill({contentType:'text/html',body})
   }
   return /^\/(page\.txt|wak-(domain|library|quality)\.js|waktaverse-(posts|archive)\.json)$/.test(u.pathname)?r.fulfill({path:'dist'+u.pathname}):r.abort()
  });
  await p.addInitScript(()=>{
   if(location.search==='?partial'&&!history.state)history.replaceState({wak:3,day:'2026-12-27',people:['아이네']},'');
   if(location.search==='?blocked')history.replaceState=()=>{throw new DOMException('blocked','SecurityError')};
  });
  const ready=async()=>{
   await p.waitForSelector('#agendaBody .sectionhead');
   assert.equal(await p.locator('#wakBoot').count(),0);
   return p.textContent('#title')
  };
  for(const scenario of ['partial','blocked']){
   await p.goto(base+'?'+scenario);
   const today=await ready();
   await p.click('#next');
   const next=await ready();
   assert.notEqual(next,today);
   if(scenario==='partial'){await p.reload();assert.equal(await ready(),next)}
  }
  assert.deepEqual(requests,[null,null,null]);
  await p.evaluate(()=>localStorage.setItem('keep','untouched'));
  for(const failures of [1,Infinity]){
   broken=failures;requests.length=0;
   const target=base+'?shared='+failures+'#day=2026-12-27';
   await p.goto(target,{waitUntil:'commit'});
   if(failures===Infinity){
    await p.waitForURL(u=>u.searchParams.has('wakRetry'));
    await p.waitForSelector('#wakBoot.failed button');
    assert.equal(requests.length,2);
    broken=0;
    await p.click('#wakBoot button');
   }
   assert.match(await ready(),/12월 27일/);
   assert.equal(p.url(),target);
   assert.equal(await p.evaluate(()=>localStorage.getItem('keep')),'untouched');
   assert.equal(requests.length,failures===1?2:3);
   assert.equal(requests[0],null);
   assert.ok(requests.slice(1).every(Boolean));
   assert.equal(new Set(requests).size,requests.length);
  }
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('Calendar startup and retry passed',width,height)
 }))
}finally{await browser.close()}
