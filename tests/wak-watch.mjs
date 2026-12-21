// Optional browser checks. Run from repo root with node build.mjs and Playwright + Chrome installed.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const width of [320,390,1440,1920]){
  const errors=[];
  async function fresh(){
   const page=await browser.newPage({viewport:{width,height:810},hasTouch:true,timezoneId:'Asia/Seoul',acceptDownloads:true});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(5000);
   await page.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='watch.test')return route.fulfill({body:'test'});
    return route.fulfill({path:url.pathname==='/'?'dist/index.html':'dist/waktaverse-history.json'})
   });
   await page.goto('https://watch.test/');
   await page.click('#updatesDone');await page.waitForFunction(()=>!history.state?.updatesOpen);return page
  }
  const p=await fresh();
  const tab=key=>p.locator('#watch [data-tab="'+key+'"]').click();
  const close=async()=>{await p.click('#watchClose');await p.waitForSelector('#watch',{state:'hidden'})};
  await p.click('#myWatch');await tab('likes');
  await p.click('[data-person="3"]');
  await p.click('[data-act="apply"]');assert.equal(await p.locator('#memberControl').innerText(),'릴파');
  await p.click('#myWatch');await tab('likes');await p.click('[data-act="all"]');
  assert.match(await p.locator('#memberControl').innerText(),/멤버 선택/);
  await p.click('#toList');await p.selectOption('#series',{label:'여우도시'});await p.click('#pinShow');
  await p.waitForSelector('#results [data-watch]');assert.equal(await p.locator('.hit').count(),7);
  const btn=p.locator('#results [data-watch]').first();
  const id=await btn.getAttribute('data-watch');
  const star=p.locator('#results [data-save="'+id+'"]');
  await star.click();
  await btn.click();await p.click('[data-state="later"]');
  await p.fill('#watchPoint','99:99');await p.click('#watchForm [type=submit]');
  assert.match(await p.locator('#watchStatus').innerText(),/영상 길이/);
  await p.fill('#watchPoint','00:10');
  const note='<b>메모</b> · 첫 장면';
  await p.fill('#watchNote',note);await p.click('#watchForm [type=submit]');
  assert.match(await p.locator('#watchStatus').innerText(),/저장했습니다/);
  assert.equal(decodeURIComponent(p.url()),'https://watch.test/#videos?series=여우도시');
  await p.goBack();await p.waitForSelector('#watch',{state:'hidden'});
  assert.equal(await btn.innerText(),'나중에 보기');
  const anchor=p.locator('#results a[href$="/'+id+'"]').first();
  const popup=p.waitForEvent('popup');await anchor.click();await (await popup).close();
  await p.reload();await p.click('#myWatch');await tab('recent');
  await p.waitForSelector('#watch article');
  assert.equal(await p.locator('#watch article').count(),1);
  assert.ok((await p.locator('.watchMemo').innerText()).includes(note));
  assert.equal(await p.locator('.watchMemo b').count(),1);
  await tab('later');await p.click('#watch [data-edit]');await p.click('[data-state="done"]');
  await p.click('#watchForm [type=submit]');await p.click('#watchTabs button');await tab('done');
  assert.equal(await p.locator('#watch article').count(),1);
  await tab('later');assert.equal(await p.locator('#watch article').count(),0);
  for(const key of ['notes','stars','likes','files']){
   await tab(key);assert.ok(await p.locator('#watch').evaluate(d=>d.scrollWidth<=d.clientWidth),key)
  }
  const dl=p.waitForEvent('download');await p.click('[data-act="export"]');const path=await (await dl).path();
  const backup=JSON.parse(readFileSync(path,'utf8'));
  assert.deepEqual(backup.saved,[id]);assert.deepEqual(backup.people,['릴파']);assert.equal(backup.pins.length,1);
  assert.equal(backup.items[id].note,note);assert.equal(backup.items[id].point,'00:10');
  assert.deepEqual(backup.recent,[id]);
  assert.match(await p.locator('#watchBody').innerText(),/최근 기록/);
  for(const key of ['done','notes']){
   await tab(key);assert.doesNotMatch(await p.locator('#watchBody').innerText(),/기록을 남겨 보세요/)
  }
  await tab('recent');
  const forget=p.locator('[data-act="forget"]');
  await forget.click();
  assert.match(await p.locator('#watchBody').innerText(),/최근 기록만 지워집니다/);
  assert.equal(await p.locator('[data-act="cancelForget"]').evaluate(b=>b===document.activeElement),true);
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#watch article').count(),1);
  await forget.press('Enter');
  assert.ok(await p.locator('#watch').evaluate(d=>d.scrollWidth<=d.clientWidth));
  const confirm=p.locator('[data-act="confirmForget"]');
  if(width<400)await confirm.tap();else await confirm.click();
  assert.match(await p.locator('#watchStatus').innerText(),/최근 기록을 지웠습니다/);
  assert.equal(await p.locator('#watch article').count(),0);
  assert.ok(await forget.isDisabled());
  await p.reload();await tab('recent');
  await forget.waitFor();assert.ok(await forget.isDisabled());
  assert.equal(await p.locator('#watch article').count(),0);
  await tab('files');
  const after=p.waitForEvent('download');await p.click('[data-act="export"]');
  assert.deepEqual(JSON.parse(readFileSync(await (await after).path(),'utf8')),{...backup,recent:[]});
  await close();
  const q=await fresh();await q.click('#myWatch');await q.click('[data-tab="files"]');
  await q.setInputFiles('#watchFile',path);await q.waitForSelector('#watchStatus:not(:empty)');
  assert.match(await q.locator('#watchStatus').innerText(),/합쳤습니다/);
  await q.click('[data-tab="recent"]');assert.equal(await q.locator('#watch article').count(),1);
  await q.click('[data-tab="done"]');assert.ok((await q.locator('.watchMemo').innerText()).includes(note));
  await q.click('[data-tab="likes"]');assert.equal(await q.locator('[data-person="3"]').getAttribute('aria-pressed'),'true');
  await q.click('[data-program]');assert.equal(await q.locator('#pinShow').getAttribute('aria-pressed'),'true');
  await q.click('#myWatch');await q.click('[data-tab="files"]');
  await q.setInputFiles('#watchFile',{name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":7}')});
  await q.waitForSelector('#watchStatus:not(:empty)');assert.match(await q.locator('#watchStatus').innerText(),/못했습니다/);
  await q.click('[data-tab="stars"]');assert.equal(await q.locator('#watch article').count(),1);
  assert.deepEqual(errors,[]);console.log('PASS watch',width);
  await q.close();await p.close()
 }
}finally{await browser.close()}
