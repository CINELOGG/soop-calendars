// Run with both GOMEM_PREVIEW=1 and a clean production build. No live services.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
const html=readFileSync('dist/index.html','utf8'),preview=existsSync('dist/wak-gomem-ui.js');
const sample=JSON.parse(readFileSync('isegyeidol/gomem-preview.json'));
const date='2026-12-25',root='https://trial.test/';
sample.people[0].rows.push(
 {type:'live',id:'12345',at:date+' 20:00',title:'시각 검증',active:true,seen:date+' 20:00'},
 {type:'live',id:'12346',at:date+' 18:00',title:'지연 자료',active:true,seen:date+' 18:30'},
 {type:'plan',id:'12347',at:date+' 22:00',title:'미검증 예정'}
);
try{
 for(const [width,theme] of [[390,'light'],[1440,'dark'],[320,'black'],[821,'gray']]){
  const p=await browser.newPage({viewport:{width,height:900},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6500);
  let failure=0,loads=0;
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/wak-gomem-ui.js')return r.fulfill({path:'dist/wak-gomem-ui.js',contentType:'text/javascript'});
   if(u.pathname==='/soop-calendars/isegyeidol/gomem-calendar.json'){
    assert.equal(u.origin,'https://cinelogg.github.io');
    u.pathname='/gomem-calendar.json';
    u.host=new URL(root).host;
   }
   if(u.origin!==root.slice(0,-1))return r.abort();
   if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(u.pathname==='/gomem-calendar.json'){
    loads++;
    if(failure===1)return r.fulfill({status:503});
    return r.fulfill({headers:{'access-control-allow-origin':'*'},json:failure===2?{people:[{}],label:'bad'}:sample})
   }
   return r.abort()
  });
  const menu=async id=>{await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');await p.click(id)};
  const exit=async()=>{await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'})};
  await p.addInitScript(()=>localStorage.setItem('wak.gomem.v1',JSON.stringify({classic:true,academy:false,picks:[]})));
  await p.addInitScript(theme=>localStorage.setItem('wak.display.v1',JSON.stringify({theme})),theme);
  await p.clock.install({time:new Date(date+'T21:14:00+09:00')});
  await p.goto(root+'#day='+date);await p.waitForSelector('.sectionhead');
  const main=p.locator('#agendaBody .entry'),live=p.locator('.gmRows a[href^="https://play.sooplive.com/"]');
  const before=await main.allInnerTexts();assert.ok(before.some(t=>t.includes('베란다즈')));
  if(preview){
   await p.waitForSelector('.gmRows');
   assert.equal(await live.count(),1);
   assert.match(await live.first().getAttribute('href'),/\/jey422\/12345$/);
   assert.equal(await p.locator('.gmRows .gmLive').count(),1);
   assert.equal(await live.locator('small').innerText(),'LIVE');
   const badge=await live.evaluate(a=>{
    const s=getComputedStyle(a.querySelector('small'));
    return [a.classList.contains('gmLive'),getComputedStyle(a).backgroundColor,s.backgroundColor,s.color,s.opacity]
   });
   const light=theme==='light';
   assert.deepEqual(badge,[true,light?'rgb(255, 240, 243)':'rgb(65, 36, 49)',
    light?'rgb(174, 24, 66)':'rgb(172, 33, 70)','rgb(255, 255, 255)','1']);
   const replay=p.locator('.gmRows a[href$="/player/216340687"]');
   assert.equal(await replay.locator('small').innerText(),'다시보기');
   assert.notEqual(await replay.evaluate(a=>getComputedStyle(a).backgroundColor),badge[1]);
   assert.doesNotMatch(await p.innerText('.gmRows'),/미검증 예정|아카데미/);
   await p.clock.fastForward(63000);
   await p.waitForSelector('.gmRows a[href^="https://play.sooplive.com/"]',{state:'detached'});
   assert.equal(await p.locator('.gmRows .gmLive').count(),0);
   assert.doesNotMatch(await p.innerText('.gmRows'),/시각 검증|지연 자료/);
   assert.equal(loads,1,'expiry must not rely on a second fetch');
   await p.click('#gomemEdit');await p.check('#gm-academy');await p.uncheck('#gm-classic');
   await p.click('#gomemApply');await p.waitForSelector('#gomemSettings',{state:'hidden'});
   const members=await p.innerText('.gmRows');
   assert.match(members,/아카데미/);assert.doesNotMatch(members,/클래식/);
   failure=1;await p.reload();await p.waitForSelector('#gomemRetry');
   failure=2;await p.click('#gomemRetry');await p.waitForSelector('#gomemRetry');
   assert.equal(await p.locator('.gmRows').count(),0);
  }else{
   await p.evaluate(()=>dispatchEvent(new PopStateEvent('popstate',{state:{gomemOpen:true}})));
   assert.equal(await p.isVisible('#gomemSettings'),false);
   assert.equal(await p.isVisible('#gomemBar'),false);
   assert.equal(await p.locator('.gmRows').count(),0);
   assert.equal(loads,0,'rollback must ignore existing opt-in')
  }
  assert.deepEqual(await main.allInnerTexts(),before);
  await menu('#subscribeCalendar');await p.waitForSelector('#feedUrl');
  assert.match(await p.inputValue('#feedUrl'),/\/feeds\/.+\.ics/);await exit();
  await menu('#alertsOpen');await p.waitForSelector('#alertSave');await exit();
  assert.equal(await p.evaluate(()=>localStorage.getItem('wak.alerts.v1')),null);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS',width,theme,preview?'LIVE expiry, isolated groups, unverified plans, 503 and malformed JSON':'rollback with preferences and history','calendar, feeds, alerts')
 }
}finally{await browser.close()}
