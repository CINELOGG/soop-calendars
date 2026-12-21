// Run after node build.mjs. All pages use disposable storage and local fixtures.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://updates.test/';
const html=readFileSync('dist/index.html','utf8');
try{
 for(const [width,height,theme,size] of [[390,844,'light','normal'],[1440,900,'light','normal'],[320,568,'black','larger'],[860,600,'gray','large'],[412,760,'dark','normal']]){
  const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block',hasTouch:width<820});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==new URL(root).origin)return route.abort();
   if(u.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/waktaverse-history.json')return route.fulfill({path:'dist/waktaverse-history.json'});
   return route.abort()
  });
  await p.addInitScript(v=>localStorage.setItem('wak.display.v1',JSON.stringify(v)),{theme,size});
  const visible=()=>p.waitForSelector('#updates[open]');
  const closed=()=>p.waitForFunction(()=>!document.querySelector('#updates[open]')&&!history.state?.updatesOpen);
  const shot=async name=>{if(process.env.WAK_SHOTS)await p.screenshot({path:name+width+'.png'})};
  await p.goto(root);await shot('popup');await visible();
  assert.equal(await p.locator('#updatesList li').count(),12);
  const fits=async()=>assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#updates[open],#updatesList')].every(n=>n.scrollWidth<=n.clientWidth+1)&&document.querySelector('#updatesDone').getBoundingClientRect().bottom<=innerHeight));
  await fits();
  await p.locator('#updatesList').evaluate(el=>el.scrollTop=el.scrollHeight);
  assert.ok(await p.evaluate(()=>document.querySelector('#updatesList section:last-child li:last-child').getBoundingClientRect().bottom<=document.querySelector('#updatesDone').getBoundingClientRect().top+1));
  if(width===390)await shot('end');
  if(width===320)await p.goBack();else if(width===860)await p.keyboard.press('Escape');else await p.click('#updatesDone');
  await closed();await p.reload();await closed();await fits();await shot('page');
  await p.click('#updatesOpen');await visible();
  assert.equal(await p.locator('#updatesList').evaluate(e=>e.scrollTop),0);
  await p.goBack();await closed();await p.goForward();await visible();
  await p.click('#updatesClose');await closed();
  await p.evaluate(()=>localStorage.removeItem('wak.updates.1-12'));
  await p.goto(root+'?shared=1#day=2026-12-18');await closed();
  assert.equal(await p.evaluate(()=>history.state.day),'2026-12-18');
  assert.deepEqual(errors,[]);console.log('PASS updates',width,theme,size);await p.close()
 }
}finally{await browser.close()}
