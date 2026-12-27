// Run after node build.mjs. No network requests, clipboard writes or reports leave this process.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {call} from '../tools/wak-inbox/test.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://calendar.test/',html=readFileSync('dist/index.html','utf8'),errors=[],submitted=[];
let handle;
async function open(width,copy=false){
 const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<=820,serviceWorkers:'block',timezoneId:width===320?'America/New_York':'Asia/Seoul'});
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  const send=(status,json)=>route.fulfill({status,json,headers:{'Access-Control-Allow-Origin':'*'}});
  if(u.host==='calendar.test'){
   if(u.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(/^\/(report\.html|waktaverse-archive\.json|(chapters|scenes)\/\d{4}\.json)$/.test(u.pathname))return route.fulfill({path:'dist'+u.pathname})
  }
  if(u.host==='wak-calendar-inbox.well-yew-8398.chatgpt.site'){
   if(u.pathname==='/health')return send(200,{ok:true,service:'wak-inbox-v1'});
   const body=JSON.parse(req.postData());
   const reply=await call(body,u.pathname);
   if(u.pathname==='/report')submitted.push(body);
   else handle=reply.data.handle;
   return send(reply.status,reply.data)
  }
  if(u.host==='raw.githubusercontent.com'&&u.pathname.endsWith('/status.json'))return send(200,{[handle]:'verified'});
  return route.abort()
 });
 await ctx.addInitScript(copy=>{
  Object.defineProperty(navigator,'share',{value:copy?undefined:async data=>window.sharedURL=data.url});
  // Exercise the clipboard path without needing OS clipboard permissions.
  if(copy)Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copiedURL=text}})
 },copy);
 const p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
 return p
}
const close=p=>p.context().close();
const links=p=>p.locator('.viewLinks a').evaluateAll(list=>list.map(a=>a.href));
const choose=(p,text)=>p.locator('.viewScenes').getByRole('button',{name:text,exact:true}).click();
async function fits(p){
 assert.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+p.viewportSize().width)
}
async function share(p){
 await p.evaluate(()=>window.sharedURL='');await p.click('#shareEvent');
 const url=new URL(await p.evaluate(()=>window.sharedURL));
 assert.equal(url.search,'');assert.equal(url.origin+'/',root);assert.ok(!decodeURIComponent(url.href).includes('secret'));
 return url.href
}
const current=p=>p.locator('.viewScenes button[aria-pressed=true]').innerText();
async function copiedScene(){
 const p=await open(1920,true),event='#day=2026-12-23&event=slot%2F2026-12-23%2F5%2Fmain';
 await p.goto(root+'?secret=1'+event);
 await choose(p,'1번 문제');
 const before=await links(p);
 assert.ok(before.includes('https://vod.sooplive.com/player/216110589?change_second=1316'));
 assert.ok(before.includes('https://vod.sooplive.com/player/216122931?change_second=5220'));
 await p.getByRole('button',{name:'이 장면 공유',exact:true}).click();
 const url=await p.evaluate(()=>window.copiedURL);
 assert.equal(url,root+event+'&scene=73136');
 const other=await open(390);
 await other.goto(url);
 assert.equal(await current(other),'1번 문제');assert.deepEqual(await links(other),before);
 await close(other);await close(p);
 console.log('PASS clipboard fallback restores the copied scene in a fresh mobile tab')
}
async function heldMoment(){
 const p=await open(320,true);
 await p.goto(root+'#day=2026-08-29');
 await p.locator('#agendaBody .entry',{hasText:'고지전 3'}).first().click();
 await p.click('.viewFind summary');
 await p.fill('.viewFind input','https://vod.sooplive.com/player/205691077?change_second=13080');
 await p.click('.viewFind form button');
 await p.click('#shareEvent');
 const url=await p.evaluate(()=>window.copiedURL);
 assert.match(url,/&moment=205691077\.13080\./);
 const other=await open(390);
 await other.goto(url);
 for(const tab of [p,other]){
  await tab.click('.viewIssue summary');
  assert.match(await tab.innerText('.viewLinks'),/시점 확인 중/);
  assert.equal(await tab.locator('.viewIssue option[value="205691077"]').count(),0);
  const id=await tab.inputValue('.viewIssue select');
  assert.ok(id,'held source must leave a reportable point selected');
  const time=await tab.innerText('.viewLinks a[href*="/player/'+id+'?change_second="] time');
  await tab.click('.viewIssue button');await tab.waitForSelector('#report');
  assert.equal(await tab.inputValue('#video'),id);
  assert.equal(await tab.inputValue('#point'),time);
  await close(tab)
 }
 console.log('PASS held source keeps a valid report target after lookup and copied-link restoration')
}
async function matrix(width){
 const p=await open(width);
 await p.goto(root+'?secret=1#day=2024-12-17');
 for(const theme of ['light','gray','dark','black']){
  await p.click('#appearance');await p.click('[data-theme-choice="'+theme+'"]');await p.keyboard.press('Escape');await p.waitForSelector('#displayBox',{state:'hidden'});
  assert.equal(await p.getAttribute('html','data-theme'),theme);
  await p.locator('#agendaBody .entry',{hasText:'데뷔 3주년 합방'}).click();
  await choose(p,'3주년 피날레 · 무대와 불꽃놀이');await fits(p);
  const first=await links(p);assert.equal(first.length,7);assert.ok(first.includes('https://vod.sooplive.com/player/145466543?change_second=14194'));
  const url=await share(p);
  assert.equal(new URLSearchParams(new URL(url).hash.slice(1)).get('scene'),'89181');
  await p.goBack();await p.waitForSelector('#detail',{state:'hidden'});
  assert.equal(await p.evaluate(()=>history.state.day),'2024-12-17');
  await p.goForward();assert.equal(await current(p),'3주년 피날레 · 무대와 불꽃놀이');assert.deepEqual(await links(p),first);
  await p.click('.viewIssue summary');await fits(p);
  assert.equal(await p.locator('.viewIssue option').count(),7);
  await p.click('#detail .row button');await p.waitForSelector('#detail',{state:'hidden'});
  if(theme==='light'){
   const other=await open(width===320?1440:320);await other.goto(url);
   assert.equal(await current(other),'3주년 피날레 · 무대와 불꽃놀이');assert.deepEqual(await links(other),first);
   await other.reload();assert.equal(await current(other),'3주년 피날레 · 무대와 불꽃놀이');await fits(other);
   await other.goto(url.replace('scene=89181','scene=89182'));
   await other.getByText('공유한 장면을 더 이상',{exact:false}).waitFor();
   assert.ok(await other.isVisible('#detail'));assert.ok((await links(other)).every(x=>!x.includes('change_second')));
   await close(other)
   if(width===390)await offline(url,first)
  }
 }
 await close(p);console.log('PASS scene share, new device, missing scene, back and forward in four themes',width)
}
async function offline(url,first){
 const p=await open(390);
 for(const path of ['waktaverse-archive.json','scenes/2024.json'])await p.route(root+path,r=>r.abort(),{times:2});
 await p.goto(url);await p.click('.sceneWait button');await p.click('.viewLoad button');
 assert.equal(await current(p),'3주년 피날레 · 무대와 불꽃놀이');assert.deepEqual(await links(p),first);
 await close(p);console.log('PASS shared scene survives failed archive and annual file retries')
}
async function search(){
 const p=await open(390);
 await p.goto(root+'?secret=1#day=2026-12-15');
 await p.click('#searchOpen');
 await p.fill('#keyword','합방');await p.waitForFunction(()=>archiveReady&&found&&playerYears.size);
 assert.deepEqual(await p.evaluate(()=>viewSets.filter(([day,title])=>{
  const r=records.find(row=>row.key===day&&row.kind==='합방'&&jointTitle(row)===title);
  return !r||uniqueEvent(day,eventKey(r))!==r
 }).map(([day,title])=>[day,title])),[],'all scene links resolve uniquely');
 await p.locator('#resultTop .parts button',{hasText:'방송'}).click();
 const hit=p.locator('#results .entry',{hasText:'왁세돌 합방'}).filter({has:p.locator('text=시점 선택')}).first();
 await hit.evaluate(node=>node.scrollIntoView({block:'center'}));
 const y=await p.evaluate(()=>scrollY);assert.ok(y>0);
 await hit.click();await choose(p,'2판');
 const url=await share(p);assert.ok(!decodeURIComponent(url).includes('keyword'));
 const before=await links(p);await p.goBack();await p.waitForSelector('#detail',{state:'hidden'});
 await p.waitForFunction(y=>Math.abs(scrollY-y)<3,y);
 assert.equal(await p.inputValue('#keyword'),'합방');assert.equal(await hit.isVisible(),true);
 await p.goForward();assert.equal(await current(p),'2판');assert.deepEqual(await links(p),before);
 await p.click('.viewFind summary');
 await p.fill('.viewFind input','https://vod.sooplive.com/player/215411679?change_second=2031&secret=1');
 await p.click('.viewFind form button');const manual=await share(p),targets=await links(p);
 assert.match(manual,/moment=215411679\.2031\./);assert.ok(targets.includes('https://vod.sooplive.com/player/215436747?change_second=6204'));
 const q=await open(821);await q.goto(manual);await q.waitForSelector('.viewIssue:visible');
 assert.deepEqual(await links(q),targets);assert.equal(await q.inputValue('.viewIssue select'),'215411679');
 await q.goto(manual.replace(/\.\d+$/,'.1'));await q.getByText('공유한 장면을 더 이상',{exact:false}).waitFor();
 await q.goto(manual.replace('moment=215411679','moment=111'));await q.getByText('공유한 장면을 더 이상',{exact:false}).waitFor();
 await close(q);await close(p);console.log('PASS search, scroll, manual source, unrecognized replay and private parameters')
}
async function report(wrong){
 const p=await open(wrong?1440:320);
 await p.goto(root+'?secret=1#day=2026-12-15');
 await p.locator('#agendaBody .entry',{hasText:'왁세돌 합방'}).click();
 await choose(p,'2판');await p.click('.viewIssue summary');
 await p.selectOption('.viewIssue select','215436955');await p.click('.viewIssue button');
 await p.waitForSelector('#report');
 assert.deepEqual(await Promise.all(['kind','day','member','video','point'].map(id=>p.inputValue('#'+id))),['scene','2026-12-15','릴파','215436955','1:33:40']);
 assert.ok(!p.url().includes('secret'));await fits(p);
 await p.fill('#description','두 번째 판을 확인해 주세요.');await p.fill('#correct','2:80');await p.click('#report button');assert.ok(!await p.isVisible('#preview'));
 await p.fill('#correct','1:33:48');
 if(wrong)await p.selectOption('#kind','video');
 const count=submitted.length;
 await p.click('#report button');await p.waitForSelector('#preview');await fits(p);
 assert.equal(submitted.length,count);
 const summary=await p.innerText('#summary');
 assert.ok(summary.includes('change_second=5620'));assert.equal(summary.includes('올바른 시작 시각 1:33:48'),!wrong);
 await p.click('#edit');await p.click('#report button');await p.click('#send');await p.waitForSelector('#done');
 assert.equal(submitted.length,count+1);
 const body=submitted.at(-1);
 assert.equal(body.kind,wrong?'video':'timeline');assert.equal(body.video,'215436955');assert.equal(body.point,'1:33:40');
 assert.equal(body.description.includes('올바른 시작 시각 1:33:48'),!wrong);
 assert.equal(body.description.includes('[합방 장면 시작 시각 오류]'),!wrong);
 assert.ok(summary.endsWith(body.description));assert.equal(await p.innerText('#reference'),body.receipt);
 await p.click('#track summary');await p.click('#lookup button');await p.getByText('수정 완료 · 공개판 확인',{exact:true}).waitFor();
 await close(p);console.log('PASS scene prefill, preview, in-memory acceptance and receipt',body.kind)
}
try{
 await heldMoment();await copiedScene();await search();await report(false);await report(true);
 for(const widths of [[320,390],[820,821],[1440]])await Promise.all(widths.map(matrix));
 assert.deepEqual(errors,[])
}finally{await browser.close()}
