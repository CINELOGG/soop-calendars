// Run node build.mjs, then node tests/wak-songs.mjs. Never contact a player.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8');
const history=JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8'));
const source=readFileSync('isegyeidol/index.html','utf8');
const data=id=>JSON.parse(source.match(new RegExp('id="'+id+'">(.*?)</script>','s'))[1]);
const refs=new Set(data('notices').entries.filter(n=>!n.cancelled&&n.kind==='합방').flatMap(n=>n.vods||[]).map(String));
for(const line of source.match(/<script id="data"[^>]*>(.*?)<\/script>/s)[1].trim().split(/\r?\n/)){
 const [main,links='']=line.split('|');
 if(main.split(' ')[2]==='합방')for(const match of links.matchAll(/\bv(\d+)\b/g))refs.add(match[1]);
}
const review=data('reviewData');
const expected=history.filter(([person,id,posted,title,,locked])=>{
 const change=review.vod[id]||{};
 return refs.has(id)&&title&&(change.locked??locked)===0&&(!change.id||String(change.id)===id)&&
  ![change.status,review.sources['https://vod.sooplive.com/player/'+id]].some(s=>['private','deleted'].includes(s))
}).map(([person,id,posted,,,,,,day])=>[id,day||posted,person]).sort();
try{
 await Promise.all([320,390,820,1440].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:880},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  let requested=0;
  await ctx.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.host!=='songs.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(/^\/chapters\/\d+\.json$/.test(u.pathname)){
    requested++;
    return r.abort()
   }
   if(u.pathname==='/wak-library.js')return r.fulfill({path:'dist/wak-library.js',contentType:'text/javascript'});
   if(u.pathname==='/waktaverse-archive.json')return r.fulfill({path:'dist/waktaverse-archive.json'});
   return r.abort()
  });
  await p.goto('https://songs.test/');
  assert.equal(requested,0);
  assert.ok(await p.evaluate(()=>['노래 부르기','주래뱅','후열 노래뱅','노래 방송','징래뱅','흥얼뱅','왕잠시 노래를','노래 타임','라이브 밴드세션 세구 라디오','데뷔곡 불러보고 파트짜기'].every(songTitle)&&
   ['노래 추천','노래 맞추기','노래 듣기','AI로 노래 만들기','노래 월드컵','노래 부르기 받습니다','노래방송출','싱크룸 테스트중','노래틀고 작업'].every(s=>!songTitle(s))));
  assert.deepEqual(await p.evaluate(()=>[...earlyLinks.values()].map(v=>[v.id,v.key,v.person]).sort()),expected);
  await p.click(width<=820?'[data-go=toList]':'#toList');
  await p.click('#toSongs');
  const ready=()=>p.waitForFunction(()=>archiveReady&&!playerPending&&songSelected()&&indexMode&&hits.length);
  await ready();
  assert.equal(await p.locator('.foundMissing').count(),0);
  const pressed=()=>p.locator('#replayKinds [aria-pressed=true]').evaluateAll(a=>a.map(b=>b.id));
  assert.deepEqual(await pressed(),['toSongs']);
  assert.equal(requested,0);
  assert.equal(await p.inputValue('#category'),'노래뱅');
  const ids=await p.evaluate(()=>hits.map(v=>v.id));
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ['196018709','187385619','136027105','214429669','118846861','199150821','208628715','135230343','136097159','172943957','197169967','178663665','181265483','177207811','145912339','200669339','136193715','178396775','213935375','143037003','198708215','128701889','135823383'])assert.ok(ids.includes(id),id);
  for(const id of ['119070553','120833945','191918723','170582927','206069081','201858049','147909247','137087033','136020061','198231443','190950687','132341311','142095319','194524887','176885775','212341851','164572463','206435733'])assert.ok(!ids.includes(id),id);
  assert.equal((await p.innerText('#resultTop h3')).trim(),'노래뱅 '+ids.length+'편');
  for(const font of ['normal','larger']){
   await p.evaluate(font=>{if(font==='normal')delete document.documentElement.dataset.size;else document.documentElement.dataset.size=font},font);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
    [...document.querySelectorAll('#replayKinds button')].every(b=>b.clientWidth>=40&&b.scrollWidth<=b.clientWidth+1)),'width '+width+' '+font)
  }
  if(process.env.WAK_SHOTS)await p.screenshot({path:process.env.WAK_SHOTS+'/songs'+width+'.png'});
  await p.click('#toJoint');await p.goBack();await ready();assert.deepEqual(await pressed(),['toSongs']);
  await p.click('[data-idol="1"]');
  assert.ok(await p.evaluate(()=>hits.length>0&&hits.every(v=>v.owner==='아이네')));
  await p.click('[data-idol="1"]');
  for(const [id,at] of [['199150821',14901],['118846861',13789],['136027105',12660],['208628715',3465],['177207811',19752],['127552119',8534],['136193715',14833],['145912339',11440],['200574611',9428],['178396775',17560],['213935375',9438],['215354063',13392],['128701889',699],['198708215',256],['143037003',0],['135823383',1063],['140998753',14612]]){
   await p.fill('#keyword',id);
   assert.equal(await p.locator('#results .hit').count(),1);
   const link=p.locator('#results .foundPoints a[href="https://vod.sooplive.com/player/'+id+'?change_second='+at+'"]');
   assert.ok(await link.isVisible(),id);
   assert.equal(await link.getAttribute('target'),'_blank')
  }
  await p.fill('#keyword','174609743');
  const comments=p.locator('#results .foundPoints');
  assert.ok(await comments.locator('a').count()>=15);
  const tail=comments.locator('a[href$="174609743?change_second=21567"]');
  assert.ok(!await tail.isVisible());
  await comments.locator('summary').click();assert.ok(await tail.isVisible());
  await p.fill('#keyword','200663225');
  const more=p.locator('#results details.moreSongs');
  assert.equal(await more.count(),1);
  const last=p.locator('#results .foundPoints a[href$="200663225?change_second=21437"]');
  assert.ok(!await last.isVisible());
  await more.locator('summary').click();assert.ok(await last.isVisible());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.fill('#keyword','붉은 노을');
  for(const [id,t] of [['200663225',21437],['200669339',21504]]){
   assert.ok(await p.locator('#results .foundPoints a[href$="'+id+'?change_second='+t+'"]').isVisible())
  }
  assert.ok(await p.evaluate(()=>videos.every(v=>{
   const pts=singing(v)?.points||[];
   return pts.every(([t],i)=>!v.locked&&t>=0&&t<watchSeconds(v.length)&&(!i||t-pts[i-1][0]>15))
  })));
  await p.fill('#keyword','노래뱅');assert.deepEqual(await p.evaluate(()=>hits.map(v=>v.id)),ids);
  await p.fill('#keyword','');
  if(width<=820)await p.click('#toggleIndex');
  await p.selectOption('#access',{label:'구독 전용'});
  assert.ok(await p.evaluate(()=>hits.length>0&&hits.every(v=>v.locked)));
  assert.equal(await p.locator('#results .foundPoints').count(),0);
  await p.selectOption('#access',{label:'일반 영상'});
  await p.fill('#since','2026-01-01');
  await p.selectOption('#order',{label:'오래된순'});
  assert.ok(await p.evaluate(()=>hits.length>0&&hits.every((v,i)=>!v.locked&&v.key>='2026-01-01'&&(!i||hits[i-1].key<=v.key))));
  await p.click('#toAll');assert.deepEqual(await pressed(),['toAll']);
  assert.equal(await p.inputValue('#category'),'전체 콘텐츠');
  await p.selectOption('#category',{label:'노래뱅'});assert.deepEqual(await pressed(),['toSongs']);
  await p.selectOption('#category',{label:'음악·노래'});assert.deepEqual(await pressed(),['toAll']);
  await p.goto('about:blank');await p.goto('https://songs.test/#videos?category=singing');await ready();
  assert.deepEqual(await p.evaluate(()=>hits.map(v=>v.id)),ids);
  await p.reload();await ready();
  assert.deepEqual(await p.evaluate(()=>hits.map(v=>v.id)),ids);
  assert.equal(requested,0,'the tab needs only the existing archive even on reload');
  const stat=await p.evaluate(()=>{
   const points=hits.filter(v=>singing(v).points.length);
   return {total:hits.length,normal:hits.filter(v=>!v.locked).length,timed:points.length,byMember:roster.map(n=>hits.filter(v=>v.owner===n).length)}
  });
  assert.ok(await p.evaluate(()=>{
   const v=videos.find(v=>v.id==='199150821'),old=review.vod[v.originalId];
   try{
    for(const change of [{length:'0:15'},{locked:1},{status:'private'},{status:'deleted'},{id:'99999'}]){
     review.vod[v.originalId]=change;
     if(singing(v))return false
    }
    return true
   }finally{if(old)review.vod[v.originalId]=old;else delete review.vod[v.originalId]}
  }));
  assert.deepEqual(errors,[]);console.log('PASS songs',width,stat,'early links',expected.length);await ctx.close();
 }))
}finally{await browser.close()}
