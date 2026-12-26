// node build.mjs && node tests/wak-report.mjs. No reports are sent.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://calendar.test/';
assert.match(readFileSync('dist/wak-loading.js','utf8'),/report\.html#kind=loading/);
try{
 for(const width of [320,390,768,1440,1920]){
  const page=await browser.newPage({viewport:{width,height:810},hasTouch:true,timezoneId:'Asia/Seoul'});
  const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  const posts=[];let mode='offline';
  const handle='12345678-1234-4567-8901-123456789012';
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   const json=(status,data)=>route.fulfill({status,json:data,headers:{'Access-Control-Allow-Origin':'*'}});
   if(u.origin==='https://wak-calendar-inbox.well-yew-8398.chatgpt.site'){
    if(u.pathname==='/health')return json(200,{ok:true,service:'wak-inbox-v1'});
    const data=JSON.parse(route.request().postData());
    if(u.pathname==='/status')return json(200,{ok:true,handle});
    assert.equal(u.pathname,'/report');posts.push(data);
    if(mode==='offline')return route.abort();
    if(mode==='busy')return json(429,{ok:false});
    return json(201,{ok:true,receipt:data.receipt});
   }
   if(u.hostname==='raw.githubusercontent.com')return json(200,{[handle]:'verified'});
   if(u.origin!==new URL(root).origin){external.push(u.hostname);return route.abort()}
   if(/^\/wak-(library\.(js|css)|quality\.js)$/.test(u.pathname))return route.fulfill({path:'dist'+u.pathname});
   if(u.pathname==='/report.html')return route.fulfill({path:'dist/report.html'});
   if(u.pathname==='/waktaverse-archive.json')return route.fulfill({path:'dist/waktaverse-archive.json'});
   return route.fulfill({path:'dist/index.html'})
  });
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const summary=()=>page.innerText('#summary');
  const submit=()=>page.click('#report button');
  await page.goto(root+'?test=secret#day=2026-12-15&video=215436955');
  const button=page.locator('.shared [data-report="215436955"]');
  const menu=async id=>{await page.click(width<821?'[data-go=moreOpen]':'#moreOpen');await page.click(id)};
  await page.click('.shared [data-fold=videoMore]');
  await button.waitFor();
  await fits();
  await button.click();
  await page.waitForSelector('#report');
  assert.equal(await page.inputValue('#kind'),'video');
  assert.equal(await page.inputValue('#member'),'릴파');
  assert.equal(await page.inputValue('#day'),'2026-12-15');
  assert.equal(await page.inputValue('#video'),'215436955');
  assert.ok(!page.url().includes('secret'));
  assert.match(await page.innerText('#report'),/로그인 없이/);
  assert.equal(await page.getAttribute('#send','href'),null);
  assert.ok(await page.isVisible('#point'));
  await page.fill('#point','1:23');
  const detail='설명'.repeat(125);
  await page.fill('#description',detail);
  for(const bad of ['https://m.sooplive.com.example/player/215436955','https://vod.sooplive.com/player/215436955/other','1234567890123456']){
   await page.fill('#video',bad);await submit();
   assert.equal(await page.isVisible('#preview'),false);
  }
  for(const source of ['https://m.sooplive.com/player/215436955?src=private','http://vod.sooplive.com/player/215436955/catch#private','vod.sooplive.com/player/215436955/']){
   await page.fill('#video',source);await submit();
   const body=await summary();
   assert.ok(body.includes('https://vod.sooplive.com/player/215436955?change_second=83'));
   assert.ok(body.endsWith(detail)&&!body.includes('private'));
   await page.click('#edit');
   assert.equal(await page.getAttribute('#send','href'),null);
  }
  await page.fill('#video','215436955');
  await page.selectOption('#kind','chapter');await fits();
  await page.fill('#description','   ');await submit();assert.equal(await page.isVisible('#preview'),false);
  await page.fill('#description','제목 <b>확인</b> & #1');
  await page.fill('#point','12:90');await submit();assert.equal(await page.isVisible('#preview'),false);
  await page.fill('#point','6:29:44');await submit();await fits();
  assert.match(await summary(),/숲 챕터.*릴파.*215436955/);
  assert.match(await summary(),/change_second=23384/);
  assert.equal(await page.locator('#summary b').count(),0);
  assert.ok((await summary()).includes('제목 <b>확인</b> & #1'));
  await page.click('#edit');
  await page.selectOption('#kind','timeline');
  await page.fill('#video','https://vod.sooplive.com/player/215436955?tracking=private');await submit();
  assert.ok(!(await summary()).includes('private'));
  await page.click('#edit');await page.selectOption('#kind','site');await submit();
  assert.ok(!/릴파|215436955|6:29:44/.test(await page.innerText('#summary')));
  await page.click('#edit');await page.fill('#description','내용'.repeat(450));await submit();
  assert.equal(posts.length,0);
  assert.ok((await page.innerText('#summary')).endsWith('내용'.repeat(450)));
  await page.click('#copy');
  await page.waitForFunction(()=>document.getElementById('message').textContent.includes('복사'));
  await page.click('#send');await page.waitForSelector('#send:enabled');
  assert.match(await page.innerText('#message'),/확인하지 못/);
  assert.deepEqual(Object.keys(posts[0]).sort(),['description','kind','receipt']);
  assert.equal(posts[0].description,'내용'.repeat(450));
  mode='busy';await page.click('#send');await page.waitForSelector('#send:enabled');
  assert.match(await page.innerText('#message'),/몰리고/);
  mode='success';await page.click('#send');await page.waitForSelector('#done');await fits();
  assert.equal(await page.innerText('#reference'),posts[0].receipt);
  assert.deepEqual(posts[0],posts[2]);assert.ok(!page.url().includes(posts[0].receipt));
  await page.click('summary');await page.click('#lookup button');
  await page.waitForSelector('#lookup button:enabled');
  assert.match(await page.innerText('#lookupResult'),/수정 완료/);
  const guarded=()=>page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  assert.equal(await guarded(),true);
  page.once('dialog',d=>d.dismiss());
  await page.click('#again');assert.ok(await page.isVisible('#done'));
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error()}}}));
  await page.click('#copyId');assert.equal(await guarded(),true);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{}}}));
  await page.click('#copyId');assert.equal(await guarded(),false);
  await page.click('#again');assert.equal(await page.inputValue('#number'),'');
  await page.fill('#description','test@example.org');await submit();
  assert.ok(await page.isVisible('#report'));assert.equal(posts.length,3);
  await page.goBack();await page.waitForSelector('#archiveNav');
  await menu('#reportOpen');await page.waitForSelector('#kind');
  assert.equal(await page.inputValue('#kind'),'site');await fits();
  await page.goto(root+'#day=2026-12-17&event=sjingburger1%2F215555323');
  await page.click('#reportEvent');await page.waitForSelector('#kind');
  assert.equal(await page.inputValue('#kind'),'schedule');
  assert.equal(await page.inputValue('#day'),'2026-12-17');
  await page.goBack();await page.waitForSelector('#archiveNav');
  await page.goto(root+'report.html#kind=loading');
  assert.equal(await page.inputValue('#kind'),'loading');
  assert.deepEqual(errors,[]);assert.deepEqual(external.filter(h=>h==='github.com'),[]);
  await page.close();console.log('PASS report',width)
 }
}finally{await browser.close()}
