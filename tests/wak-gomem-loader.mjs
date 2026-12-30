// Offline reproduction of the desktop report on built and unbuilt Pages.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const fixture=JSON.parse(readFileSync('isegyeidol/gomem-preview.json'));
try{
 for(const mode of ['raw','missing','retry']){
  const raw=mode==='raw',dir=raw?'isegyeidol/':'dist/';
  const root=raw?'https://cinelogg.github.io/soop-calendars/isegyeidol/':'https://preview.test/';
  const p=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
  const errors=[],scripts=[];
  let blocked=mode==='retry',rosters=0,feeds=0;
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
  await p.route('**/*',route=>{
   const url=new URL(route.request().url()),path=url.origin+url.pathname;
   if(path===root)return route.fulfill({path:dir+'index.html',contentType:'text/html'});
   if(path===root+'wak-gomem-ui.js'||path===root+'gomem-picker.js'){
    scripts.push(url.href);
    if(blocked)return route.fulfill({status:503});
    if(mode==='missing'&&path.endsWith('wak-gomem-ui.js'))return route.fulfill({body:'<!doctype html>',contentType:'text/html'});
    return route.fulfill({path:dir+url.pathname.split('/').pop(),contentType:'text/javascript'});
   }
   if(path===root+'gomem.json'){
    rosters++;return route.fulfill({path:'isegyeidol/gomem.json',contentType:'application/json'});
   }
   if(path===root+'gomem-calendar.json'||(!raw&&path==='https://cinelogg.github.io/soop-calendars/isegyeidol/gomem-calendar.json')){
    feeds++;return route.fulfill({json:fixture,headers:{'access-control-allow-origin':'*'}});
   }
   return route.abort();
  });
  await p.goto(root+'?stay=1&waktest=1#day=2026-12-25');
  await p.waitForSelector('.sectionhead');
  assert.equal(scripts.length+rosters+feeds,0);
  await p.click('#moreOpen');await p.click('#gomemOpen');
  if(blocked){
   await p.waitForSelector('#gomemEdit');
   assert.equal(scripts.length,2);
   blocked=false;await p.click('#gomemEdit');
  }
  await p.waitForSelector('#gomemSettings[open]');
  assert.equal(rosters,raw?1:0);
  assert.equal(scripts.length,raw?1:mode==='retry'?3:2);
  assert.equal(new Set(scripts).size,scripts.length);
  assert.equal(feeds,0);
  await p.check('#gm-classic');assert.equal(await p.locator('[data-gid]').count(),20);
  await p.check('#gm-academy');assert.equal(await p.locator('[data-gid]').count(),36);
  await p.click('[data-gid=nnininin]');await p.check('#gm-only');await p.click('#gomemApply');
  await p.waitForSelector('.gmRows');assert.match(await p.innerText('.gmRows'),/닌닌/);
  assert.equal(await p.locator('.gmRows>div').count(),1);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS 1920px',mode,'20+16, favorite, VOD');
 }
}finally{await browser.close()}
