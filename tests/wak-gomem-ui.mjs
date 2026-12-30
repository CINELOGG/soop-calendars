// GOMEM_PREVIEW=1 node build.mjs && node tests/wak-gomem-ui.mjs
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
// Keep the cross-channel fixture stable after the official notice moved to
// Viichan's own channel. wak-refresh also exercises the shipped notice.
const html=readFileSync('dist/index.html','utf8').replace(/(<script [^>]*id="notices"[^>]*>)(.*?)(<\/script>)/s,(_,start,json,end)=>{
 const n=JSON.parse(json),date='2026-12-25';
 const slot=n.entries.find(e=>e.date===date&&e.title==='베란다즈 현실 합방');
 Object.assign(slot,{member:3,source:'fm',post:'10689243853'});
 const live=n.live.find(l=>l.id==='299561567');
 delete live.post;delete live.event;
 return start+JSON.stringify(n).replaceAll('<','\\u003c')+end
});
const data=existsSync('dist/wak-gomem-ui.js')?JSON.parse(readFileSync('isegyeidol/gomem-preview.json')):null;
try{
 for(const width of [390,1440,320,820,821,1920]){
  const p=await browser.newPage({viewport:{width,height:880},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
  let loads=0,fail=false;
  const root='https://gomem.test/';
  await p.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.pathname==='/wak-gomem-ui.js')return r.fulfill({path:'dist/wak-gomem-ui.js',contentType:'text/javascript'});
   if(url.pathname==='/soop-calendars/isegyeidol/gomem-calendar.json'){
    assert.equal(url.origin,'https://cinelogg.github.io');
    url.pathname='/gomem-calendar.json';
    url.host=new URL(root).host;
   }
   if(url.origin!=='https://gomem.test')return r.abort();
   if(url.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(url.pathname==='/gomem-calendar.json'){loads++;return fail?r.fulfill({status:503}):r.fulfill({headers:{'access-control-allow-origin':'*'},json:data})}
   return r.abort();
  });
  if(width===320||width===821)await p.addInitScript(()=>localStorage.setItem('wak.display.v1',JSON.stringify({theme:'black',size:'larger'})));
  await p.clock.setFixedTime(new Date('2026-12-26T14:45:00+09:00'));
  await p.goto(root+'#day=2026-12-25');await p.waitForSelector('.sectionhead');
  const rows=p.locator('#agendaBody .entry');
  assert.equal(loads,0);assert.equal(await p.isVisible('#gomemBar'),false);
  const joint=rows.filter({hasText:'베란다즈 현실 합방'});
  assert.equal(await joint.count(),1);assert.equal(await rows.filter({hasText:'크리스마스 현실합방'}).count(),1);
  assert.match(await joint.innerText(),/크리스마스 현실합방/);
  assert.deepEqual(await joint.locator('.meta .name b').allTextContents(),['비챤','릴파']);
  assert.deepEqual(await joint.locator('.splitBar span').evaluateAll(els=>els.map(e=>e.dataset.owner)),['6','3']);
  await joint.click();await p.waitForSelector('#detail[open]');
  assert.doesNotMatch(await p.innerText('#detail'),/299561567/);
  assert.equal(await p.getByText('비챤 · 릴파',{exact:true}).count(),1);
  assert.match(await p.innerText('#detail'),/비챤 · 크리스마스 현실합방/);
  assert.ok(await p.evaluate(()=>records.some(r=>r.original==='베란다즈 현실 합방'&&
   r.streams.some(l=>l.id==='299561567')&&r.links.includes('https://play.sooplive.com/viichan6/299561567'))));
  assert.equal(await p.locator('#detail a[href*="/player/216314027"]').count(),1);
  assert.equal(await p.locator('#detail a[href*="10689243853"]').count(),1);
  await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'});
  const evidence=await p.evaluate(()=>{
   const d='2026-12-25',x=notices.entries.find(n=>n.date===d&&n.member===3),l=notices.live.find(n=>n.id==='299561567');
   const mirror={...x,member:6,source:'soop',post:'7777'};
   const build=(entries,live)=>buildRecords({entries,live},today,'1 - 방송 0 test|v123||3').filter(r=>r.key===d);
   const one=build([x,mirror],[l]);
   const two=build([x],[l,{...l,member:3,id:'8888'}]);
   return [one.length,one[0].post,two.length,two[0].streams.length,two[0].links.includes('v216314027'),
    build([x],[{...l,participants:[6]}]).length,build([x,{...x,event:'evening'}],[l]).length,
    build([{...x,cancelled:true}],[l]).length,build([x],[{...l,post:'123456'}]).length,
    build([{...x,time:'23:59'}],[l]).length]
  });
  assert.deepEqual(evidence,[1,'7777',1,2,true,2,3,2,2,2]);
  const history=await p.evaluate(()=>{
   const d='2026-12-25',x=notices.entries.find(n=>n.date===d&&n.member===3),l=notices.live.find(n=>n.id==='299561567');
   const earlier=[{title:'앞 합방 (w. 고세구)',participants:[5,6]}];
   const segment={title:'합방 (w. 릴파)',participants:[3,6]};
   const solo={...l,participants:undefined,title:'후열 게임',earlier:[segment]};
   const build=(entries,live)=>buildRecords({entries,live},today,'1 - 방송 0 test|v123||3').filter(r=>r.key===d);
   const brief=rs=>[rs.length,rs[0].participants,rs[0].earlier,rs[0].streams?.map(v=>v.id)];
   return [
    brief(build([x],[{...l,earlier}])),
    brief(build([x],[solo])),
    brief(build([x],[{...solo,earlier:[segment,...earlier,segment]}])),
    build([x],[{...solo,active:true}]).length,
    build([x],[{...solo,earlier}]).length,
    build([x],[{...solo,participants:[5,6]}]).length,
    build([x],[solo,{...solo,id:'222'}]).length,
    build([x,{...x,event:'other'}],[solo]).length,
    build([x],[{...solo,earlier:[null,{title:'',participants:[3,6]}]}]).length,
    build([{...x,participants:[3,5,6]}],[{...solo,earlier:[...earlier,segment]}]).length,
    build([x],[{...l,earlier}, {...l,id:'333',member:3}])[0].streams.length
   ]
  });
  assert.deepEqual(history,[
   [1,['릴파','고세구','비챤'],['앞 합방 (w. 고세구)'],['299561567']],
   [1,['릴파','비챤'],['합방 (w. 릴파)'],['299561567']],
   [1,['릴파','고세구','비챤'],['합방 (w. 릴파)','앞 합방 (w. 고세구)'],['299561567']],
   2,2,2,3,3,2,2,2
  ]);
  const open=async()=>{await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');await p.click('#gomemOpen');await p.waitForSelector('#gomemSettings[open]')};
  const shortcut=width<821?'[data-go=gomemQuick]':'#gomemQuick';
  if(!data){
   assert.equal(await p.locator('[aria-controls=gomemSettings]').count(),0);
   await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');
   assert.equal(await p.isVisible('#gomemOpen'),false);
   assert.ok(!html.includes('\ngomem.start();'));
   assert.equal(loads,0);assert.deepEqual(errors,[]);
   await p.close();console.log('PASS regular build, trial disabled and joint history',width);continue
  }
  assert.equal(await p.locator('[aria-controls=gomemSettings]:visible').count(),1);
  assert.ok(await p.locator(shortcut).evaluate(b=>{
   const prev=b.previousElementSibling,r=b.getBoundingClientRect();
   return prev.textContent.trim()==='다시보기'&&r.left>=prev.getBoundingClientRect().right-1&&
    r.right<=innerWidth&&r.bottom<=innerHeight&&b.scrollWidth<=b.clientWidth+1
  }));
  await p.click(shortcut);await p.waitForSelector('#gomemSettings[open]');
  assert.equal(loads,0);await p.goBack();await p.waitForSelector('#gomemSettings',{state:'hidden'});
  await open();await p.check('#gm-classic');await p.check('#gm-academy');
  await p.waitForSelector('[data-gid=nnininin]');assert.equal(await p.locator('[data-gid=kreaze]').count(),1);
  assert.equal(await p.locator('[data-gid]').count(),36);
  assert.equal(await p.locator('[data-gid="2ducksoo"]').count(),1);
  const apply=async()=>{await p.click('#gomemApply');await p.waitForSelector('#gomemSettings',{state:'hidden'})};
  await apply();await p.waitForSelector('.gmRows');
  assert.equal(await p.locator('.gmRows>div').count(),17);
  assert.equal(await p.locator('.gmRows a[href*="/player/216340687"]').count(),1);
  await p.click('#views button:nth-child(3)');
  assert.ok(await p.locator('#grid .day').evaluateAll(all=>all.every(b=>b.querySelectorAll('.dots i').length===7&&b.scrollWidth<=b.clientWidth+1)));
  assert.ok(await p.locator('.day.pick .gmCount').isVisible());assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.click(width<821?'[data-go=toList]':'#toList');
  await p.waitForSelector('#indexNav');
  await p.click(shortcut);await p.waitForSelector('#gomemSettings[open]');
  await p.fill('#gomemFind','닌닌');await p.click('[data-gid=nnininin]');await p.check('#gm-only');await apply();await p.waitForSelector('#calNav');
  assert.equal(await p.locator('.gmRows>div').count(),1);assert.match(await p.innerText('.gmRows'),/닌닌/);
  await p.reload();await p.waitForSelector('.gmRows');assert.equal(await p.locator('.gmRows>div').count(),1);
  fail=true;await p.reload();await p.waitForSelector('#gomemRetry');
  assert.equal(await joint.count(),1);assert.equal(await p.locator('.gmRows').count(),0);
  fail=false;await p.click('#gomemRetry');await p.waitForSelector('.gmRows');
  await p.click('#gomemEdit');await p.uncheck('#gm-classic');await p.uncheck('#gm-academy');await apply();
  assert.equal(await p.locator('.gmRows').count(),0);const count=loads;await p.reload();await p.waitForSelector('.sectionhead');assert.equal(loads,count);
  assert.deepEqual(errors,[]);console.log('PASS joint, picker, calendar, history and failure recovery',width);await p.close()
 }
}finally{await browser.close()}
