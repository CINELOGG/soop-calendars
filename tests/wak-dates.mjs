// Run after node build.mjs. A link shared with the old upload day must still open the replay.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://dates.test/',html=readFileSync('dist/index.html','utf8');
const rows=JSON.parse(readFileSync('dist/waktaverse-history.json','utf8')),moved=rows.find(r=>r[1]==='185367787');
assert.deepEqual([moved[2],moved[8]],['2026-01-31','2026-01-30']);
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
  await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==new URL(root).origin)return route.abort();
   if(u.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/waktaverse-archive.json')return route.fulfill({path:'dist/waktaverse-archive.json'});
   return route.abort()
  });
  for(const day of ['2026-01-31','2026-01-30']){
   await p.goto('about:blank');await p.goto(root+'#day='+day+'&video=185367787');
   await p.waitForSelector('.videoCard.shared [data-save="185367787"]');
   assert.equal(await p.evaluate(()=>ymd(date)),'2026-01-30');
   assert.equal(await p.evaluate(()=>history.state.day),'2026-01-30');
   await p.reload();await p.waitForSelector('.videoCard.shared [data-save="185367787"]')
  }
  if(process.env.WAK_SHOTS)await p.screenshot({path:process.env.WAK_SHOTS+'/dates'+width+'.png'});
  assert.deepEqual(errors,[]);console.log('PASS dates',width);await p.close()
 }
}finally{await browser.close()}
