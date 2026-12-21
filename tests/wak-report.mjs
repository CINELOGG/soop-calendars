// node build.mjs && node tests/wak-report.mjs. No reports are sent.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://calendar.test/';
assert.match(readFileSync('dist/wak-loading.js','utf8'),/report\.html#kind=loading/);
try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:810},hasTouch:true,timezoneId:'Asia/Seoul'});
  const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==new URL(root).origin){external.push(u.hostname);return route.abort()}
   if(u.pathname==='/report.html')return route.fulfill({path:'dist/report.html'});
   if(u.pathname==='/waktaverse-history.json')return route.fulfill({path:'dist/waktaverse-history.json'});
   return route.fulfill({path:'dist/index.html'})
  });
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const issue=async()=>new URL(await page.getAttribute('#send','href'));
  const submit=()=>page.click('#report button');
  await page.goto(root+'?test=secret#day=2026-12-15&video=215436955');
  const button=page.locator('.shared [data-report="215436955"]');
  await button.waitFor();
  await fits();
  await button.click();
  await page.waitForSelector('#report');
  assert.equal(await page.inputValue('#kind'),'video');
  assert.equal(await page.inputValue('#member'),'릴파');
  assert.equal(await page.inputValue('#day'),'2026-12-15');
  assert.equal(await page.inputValue('#video'),'215436955');
  assert.ok(!page.url().includes('secret'));
  assert.match(await page.innerText('#report'),/GitHub에서 직접 등록/);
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
   const body=(await issue()).searchParams.get('body');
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
  const link=await issue();
  assert.equal(link.origin+link.pathname,'https://github.com/CINELOGG/soop-calendars/issues/new');
  assert.match(link.searchParams.get('title'),/숲 챕터.*릴파.*215436955/);
  assert.match(link.searchParams.get('body'),/change_second=23384/);
  assert.equal(await page.locator('#summary b').count(),0);
  assert.ok(link.searchParams.get('body').includes('제목 <b>확인</b> & #1'));
  await page.click('#edit');
  await page.selectOption('#kind','timeline');
  await page.fill('#video','https://vod.sooplive.com/player/215436955?tracking=private');await submit();
  assert.ok(!(await issue()).href.includes('private'));
  await page.click('#edit');await page.selectOption('#kind','site');await submit();
  assert.ok(!/릴파|215436955|6:29:44/.test(await page.innerText('#summary')));
  await page.click('#edit');await page.fill('#description','내용'.repeat(450));await submit();
  assert.ok(!(await issue()).searchParams.has('body'));
  assert.match(await page.innerText('#nextStep'),/복사/);
  assert.ok((await page.innerText('#summary')).endsWith('내용'.repeat(450)));
  await page.click('#copy');
  await page.waitForFunction(()=>document.getElementById('message').textContent.includes('복사'));
  await page.goBack();await page.waitForSelector('#reportOpen');
  await page.click('#reportOpen');await page.waitForSelector('#kind');
  assert.equal(await page.inputValue('#kind'),'site');await fits();
  await page.goto(root+'#day=2026-12-17&event=sjingburger1%2F215555323');
  await page.click('#reportEvent');await page.waitForSelector('#kind');
  assert.equal(await page.inputValue('#kind'),'schedule');
  assert.equal(await page.inputValue('#day'),'2026-12-17');
  await page.goBack();await page.waitForSelector('#reportOpen');
  await page.goto(root+'report.html#kind=loading');
  assert.equal(await page.inputValue('#kind'),'loading');
  assert.deepEqual(errors,[]);assert.deepEqual(external.filter(h=>h==='github.com'),[]);
  await page.close();console.log('PASS report',width)
 }
}finally{await browser.close()}
