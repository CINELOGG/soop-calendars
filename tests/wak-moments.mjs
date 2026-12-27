// Run after node build.mjs. All files and shares remain in this test context.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const root='https://moments.test/',id='216110589',target='216122931',other='145466543',errors=[];
const run=async width=>{
 const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<=820,timezoneId:'Asia/Seoul',serviceWorkers:'block'});
 ctx.setDefaultTimeout(7000);
 await ctx.route('**/*',r=>{
  const u=new URL(r.request().url()),file='dist'+(u.pathname==='/'?'/index.html':u.pathname);
  if(u.origin+'/'!==root||!existsSync(file))return r.abort();
  return r.fulfill({path:file})
 });
 await ctx.addInitScript(()=>Object.defineProperty(navigator,'share',{value:async arg=>window.copied=arg}));
 const fresh=async()=>{
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(root+'?secret=hidden');await p.waitForFunction(()=>window.WakKit&&watchLabels.moments);
  await p.evaluate(()=>openWatch());await p.waitForFunction(()=>archiveReady);return p
 };
 const p=await fresh(),act=name=>'[data-wm="'+name+'"]',tab='[data-tab="moments"]',card='#wm-list li';
 const data=()=>p.evaluate(()=>WakKit.read('moments'));
 const edit=async video=>{await p.evaluate(video=>openWatch(video),video);await p.waitForSelector('#wm-editor')};
 const save=async (time,label)=>{
  await p.fill('#wm-time',time);await p.fill('#wm-label',label);
  await p.click('#wm-save button[type=submit]');
 };
 const group=async name=>{await p.fill('#wm-name',name);await p.click('#wm-create button[type=submit]')};
 const select=name=>p.locator(act('select')+'[data-group="'+name+'"]').click();
 const add=async (row,name)=>{
  const g=row.locator('details').first();
  if(!await g.evaluate(e=>e.open))await g.locator('summary').first().click();
  await row.locator(act('assign')+'[data-group="'+name+'"]').click()
 };
 const row=text=>p.locator(card).filter({hasText:text}).first();
 const fits=async()=>assert.ok(await p.locator('#watch').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'watch overflow '+width);
 await edit(id);
 await p.fill('#watchPoint','00:10');await p.fill('#watchNote','내 메모 <script>');await p.click('#watchForm button[type=submit]');
 await p.locator(act('resume')).waitFor();await p.click(act('resume'));assert.equal(await p.inputValue('#wm-time'),'00:10');
 const length=await p.evaluate(id=>watchSeconds(watchIndex().get(id).length),id);
 if(width===390){
  for(const s of ['-1','-00:05','1:60',''+length,''+(length+1),'https://vod.sooplive.com/player/'+target+'?change_second=10',
   'https://vod.sooplive.com.evil.test/player/'+id+'?change_second=10','https://vod.sooplive.com/player/'+id+'?change_second=10&change_second=20']){
   await save(s,'차단');assert.match(await p.innerText('#wm-status'),/끝나기 전/);
  }
  assert.equal((await data()).items?.length||0,0)
 }
 await save('https://vod.sooplive.com/player/'+id+'?secret=hidden&change_second=1316','첫 문제 <b>내 장면</b>');
 await save('00:00','오프닝');
 await save('00:00','오프닝');
 const saved=await data();
 assert.equal(saved.items.length,2);
 assert.ok(!JSON.stringify(saved).includes('secret'));assert.equal(await p.locator('.wm-caption b b').count(),0);
 assert.equal(await p.inputValue('#watchNote'),'내 메모 <script>');assert.equal(await p.inputValue('#watchPoint'),'00:10');
 const first=row('첫 문제');await first.locator(act('views')).click();
 await first.locator('a[href$="/'+target+'?change_second=5220"]').waitFor();await fits();
 await first.locator(act('share')).click();
 assert.deepEqual(await p.evaluate(()=>window.copied),{url:'https://vod.sooplive.com/player/'+id+'?change_second=1316'});
 await p.click(act('library'));await p.waitForSelector('#wm-library');await fits();
 await group('최애 모음');await group('퀴즈');
 await add(first,'최애 모음');await add(first,'퀴즈');
 await edit(other);await save('3:56:34','피날레');
 const finale=row('피날레');await finale.locator(act('views')).click();
 if(await finale.locator(act('load')).isVisible())await finale.locator(act('load')).click();
 await finale.locator('.wm-views a').first().waitFor();await fits();
 await p.click(act('library'));await add(finale,'최애 모음');
 await select('최애 모음');assert.equal(await p.locator(card).count(),2);
 await finale.locator(act('up')).press('Enter');
 assert.match(await p.locator(card).first().innerText(),/피날레/);
 await p.reload();await p.evaluate(()=>openWatch());await p.click(tab);await select('최애 모음');
 assert.match(await p.locator(card).first().innerText(),/피날레/);
 await first.locator(act('exclude')).click();assert.equal(await p.locator(card).count(),1);
 await select('퀴즈');await first.waitFor();await first.locator(act('share')).click();
 assert.deepEqual(await p.evaluate(()=>window.copied),{url:'https://vod.sooplive.com/player/'+id+'?change_second=1316'});
 await select('');assert.equal(await p.locator(card).count(),3);await fits();
 if(width===390){
  await first.locator(act('views')).click();
  await p.evaluate(target=>{
   const prior=WakQuality.hold;
   WakQuality.hold=(id,at)=>id===target&&at===5220||prior(id,at);
   renderWatch(true)
  },target);
  await first.getByText(/시점 오차 검토 중/).waitFor();assert.equal(await first.locator('.wm-views a').count(),0);
  assert.equal(await first.locator('a[href$="?change_second=1316"]').count(),1);
  await p.evaluate(({id,target})=>{
   const at=airAt(clockOf(watchIndex().get(id)),1316);
   viewClocks[target]=[watchIndex().get(target).length,[at+3,500]];
   renderWatch(true)
  },{id,target});
  await first.getByText(/송출 중단/).waitFor();assert.equal(await first.locator('.wm-views a').count(),0);
  await p.evaluate(target=>{viewClocks[target][1][0]-=10;viewClocks[target][1][2]=1;renderWatch(true)},target);
  await first.getByText(/연령 제한/).waitFor();assert.equal(await first.locator('.wm-views a').count(),0);
  const update=async change=>p.evaluate(({id,change})=>{
   review.vod[id]=change;
   ({videos,videosByDay}=indexVideos(recentRows,historyRows,records,review));
   renderWatch(true)
  },{id,change});
  await update({length:'1:31:00'});
  await first.getByText(/길이 변경/).waitFor();assert.equal(await first.locator('[href*="change_second"]').count(),0);
  await edit(id);await p.click('#watchForm button[type=submit]');await p.waitForSelector('#wm-guard');
  assert.notEqual(await p.evaluate(id=>watch.items[id].duration,id),'1:31:00');
  await first.locator(act('confirm')).click();await first.locator('a[href$="?change_second=1316"]').waitFor();
  await p.click(act('library'));
  for(const [change,reason] of [[{status:'private'},'비공개'],[{id:'9999999911'},'교체'],[{locked:1},'구독 전용'],[{status:'deleted'},'삭제']]){
   await update(change);await first.getByText(new RegExp('원본 '+reason+'|'+reason+' · 저장')).first().waitFor();
   assert.equal(await first.locator('a').count(),0);assert.equal(await first.locator(act('share')).count(),0);
   assert.equal(await p.evaluate(id=>watch.items[id].note,id),'내 메모 <script>');
  }
  await update({});assert.equal((await data()).items.length,3);
 }
 await ctx.close();console.log('PASS moments, views, private share, named groups and restoration',width)
};
try{
 for(const width of [390,320,820,821,1440])await run(width);
 assert.deepEqual(errors,[])
}finally{await browser.close()}
