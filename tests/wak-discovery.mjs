// Run from the repo root after node build.mjs. No live requests or reports.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://discovery.test/',errors=[];
async function open(width){
 const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
 await ctx.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(url.origin+'/'!==root)return r.abort();
  if(url.pathname==='/')return r.fulfill({path:'dist/index.html'});
  if(/^\/(wak-library\.(?:js|css)|waktaverse-archive\.json|(?:chapters|scenes)\/\d+\.json)$/.test(url.pathname))return r.fulfill({path:'dist'+url.pathname});
  return r.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(18000);
 p.on('pageerror',e=>{errors.push(e.stack);console.warn(e.stack)});
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('캘린더 기능'))errors.push(m.text())});
 await p.goto(root);await p.locator('#dock [data-go=toList]').click();await p.locator('#scBrowser summary').click();
 await p.waitForSelector('#scList li');await p.waitForFunction(()=>archiveReady);
 return p;
}
async function fits(p){
 const ok=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1));
 assert.ok(ok,'overflow '+p.viewportSize().width);
}
async function find(p,query,expected){
 await p.locator('#scWord').fill(query);
 await p.waitForFunction(text=>el('scList').textContent.includes(text),expected);
}
try{
 const p=await open(390);
 await find(p,'고잘알 1번 문제','1번 문제');await p.waitForFunction(()=>el('scList').children.length===1);
 const lines=p.locator('#scList li');
 assert.equal(await lines.count(),1);
 assert.deepEqual(await lines.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
  'https://vod.sooplive.com/player/216110589?change_second=1316',
  'https://vod.sooplive.com/player/216122931?change_second=5220'
 ]);
 await fits(p);
 await p.evaluate(()=>{selected.add('징버거');review={...review,vod:{...review.vod,'216110589':{status:'private'}}};WakKit.refresh()});
 await p.waitForFunction(()=>el('scList').textContent.includes('다른 시점'));
 assert.equal(await lines.locator('a').count(),1);
 assert.match(await lines.locator('a').getAttribute('href'),/216122931/);
 await p.evaluate(()=>{selected.clear();WakKit.refresh()});
 await find(p,'피자 가게','피자 가게 시작');
 await p.selectOption('#scLimit','600');
 await p.waitForFunction(()=>el('scList').textContent.includes('6분 31초'));
 assert.equal(await lines.count(),1);
 assert.ok(!(await p.locator('#scList').textContent()).includes('미확인'));
 await p.fill('#scWord','');
 await p.waitForFunction(()=>el('scList').textContent.includes('오닉시아'));
 const short=await lines.count();
 assert.ok(short>=2);
 await p.selectOption('#scLimit','1800');
 assert.ok(await lines.count()>=short);
 assert.ok(!(await p.locator('#scList').textContent()).includes('미확인'));
 await p.selectOption('#scLimit','0');
 await find(p,'하이잘 레이드 준비','방송자 챕터');
 assert.equal(await p.locator('#scList a[href$="215172015?change_second=4396"]').count(),1);
 await p.evaluate(()=>{el('keyword').value='215172015';searchArchive()});
 await p.locator('[data-fold=videoMore]').first().click();
 await p.locator('[data-sc-video="215172015"]').click();
 await p.waitForFunction(()=>el('scStatus').textContent.includes('재생 순서'));
 const at=await lines.evaluateAll(rows=>rows.map(row=>Number(new URL(row.querySelector('a[href*="215172015"]').href).searchParams.get('change_second'))));
 assert.deepEqual(at,at.slice().sort((a,b)=>a-b));assert.ok(at.length>4);
 console.log('PASS 52–54 chapter order, shared links, removed view, confirmed duration boundaries');
 await p.locator('#scBrowser [data-sc-hide]').check();
 await p.click('#scReset');
 await find(p,'5주년 Q.28','결과 가림');
 assert.ok(!(await p.locator('#scList').innerHTML()).includes('RE:WIND'));
 await p.locator('#scList [data-sc-unhide]').first().press('Enter');
 assert.match(await p.locator('#scList').innerText(),/RE:WIND/);
 await p.evaluate(()=>{el('keyword').value='징버거의 배그 우승';switchView(false,false,true)});
 const highlight=p.locator('.bestPlay[href*="177699309?change_second=3672"]');
 await highlight.waitFor();
 assert.doesNotMatch(await highlight.innerHTML(),/배그 우승/);
 assert.doesNotMatch(await highlight.ariaSnapshot(),/배그 우승/);
 await highlight.press('Enter');assert.match(await highlight.innerText(),/배그 우승/);
 await p.reload();
 await p.evaluate(()=>show(records.find(r=>r.key==='2026-12-17'&&viewSetOf(r)?.[1].includes('5주년')).id,'77640'));
 await p.waitForSelector('#content .viewScenes');
 assert.ok(!(await p.locator('.viewSet').innerHTML()).includes('RE:WIND'));
 assert.ok(!(await p.locator('.viewSet').ariaSnapshot()).includes('RE:WIND'));
 await p.locator('.viewScenes button[aria-pressed=true]').press('Enter');
 await p.waitForFunction(()=>el('content').textContent.includes('RE:WIND'));
 await p.evaluate(()=>{el('detail').close();el('keyword').value='';switchView(true)});
 await p.waitForFunction(()=>archiveReady);
 await p.click('[data-sc-guide=school]');
 await p.waitForFunction(()=>el('scGuide').textContent.includes('입학식'));
 await p.evaluate(()=>{review.vod['214239269']={status:'private'};watch.items['215341763']={state:'done'};WakKit.refresh()});
 await p.waitForFunction(()=>el('scGuide').textContent.includes('대신 보기'));
 assert.equal(await p.locator('#scGuide a[href*="214239269"]').count(),0);
 assert.match(await p.locator('#scGuide li').nth(2).innerText(),/편집자 추천 · 다음으로 볼 회차/);
 await fits(p);
 await p.evaluate(()=>show(records.find(r=>r.key==='2026-12-12'&&viewSetOf(r)?.[1].includes('먼작귀')).id));
 await p.click('#scChain summary');
 const chain=await p.locator('#scChain li').allTextContents();
 assert.equal(chain.length,4);
 assert.match(chain.at(-1),/다음 날 0:02:11/);
 assert.match(chain[0],/징버거/);assert.match(chain[3],/고세구/);
 await fits(p);
 console.log('PASS 55–57 local spoiler policy, keyboard reveal, editorial vs watched, unavailable episode, midnight aftershow');
 for(const width of [320,390,820,821,1440]){
  await p.setViewportSize({width,height:844});await fits(p);
 }
 await p.evaluate(()=>{el('detail').close();clearSearch();switchView(true)});
 await p.locator('#scBrowser summary').click();
 await p.waitForSelector('#scList li');
 for(const width of [320,390,820,821,1440]){
  await p.setViewportSize({width,height:844});
  for(const theme of ['light','gray','dark','black']){
   await p.evaluate(value=>{document.documentElement.dataset.theme=value;document.documentElement.dispatchEvent(new Event('wakdisplay'))},theme);await fits(p);
  }
 }
 await p.context().close();
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
