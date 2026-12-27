// Run against the built site, with all requests served locally. No changes to the incoming broadcast data.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
const cases=[
 ['2026-12-26','에겐즈의 뒤풀이',['주르르','비챤']],
 ['2026-12-26','후열 롤',['비챤','주르르']],
 ['2026-12-25','크리스마스 현실합방',['비챤','릴파']],
 ['2026-12-23','로스트아크.. 드디어',['징버거','고세구','비챤']],
 ['2026-12-23','화양님의 미스테리',['고세구','징버거','비챤']],
 // The notice belongs to JuRuru, the single linked replay to Gosegu.
 ['2026-06-30','발레 배우기',['고세구','주르르']],
 ['2026-07-01','플라잉 요가',['고세구','주르르']]
];
try{
 for(const width of [320,390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<821,timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  p.setDefaultTimeout(10000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const u=new URL(route.request().url()),file='dist'+(u.pathname==='/'?'/index.html':u.pathname);
   return u.host==='lineup.test'&&existsSync(file)?route.fulfill({path:file}):route.abort()
  });
  await p.goto('https://lineup.test/#day=2026-12-26');
  for(const [day,text,expected] of cases){
   await p.evaluate(day=>jump(day,-1,0),day);
   const row=p.locator('#agendaBody .entry').filter({hasText:text});
   await row.waitFor();
   assert.deepEqual(await row.locator('.meta .name b').allTextContents(),expected,text);
   assert.deepEqual(await row.locator('.splitBar span').evaluateAll(nodes=>nodes.map(n=>names[n.dataset.owner])),expected,text);
   assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1),text);
   await row.click();await p.waitForSelector('#detail[open]');
   assert.equal(await p.locator('#detail').getByText(expected.join(' · '),{exact:true}).count(),1,text);
   await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'})
  }
  // The host can be member zero. Keep announced guests before unlisted guests, without changing matching order.
  const order=await p.evaluate(()=>{
   const date='2026-12-25',member=0,post='111',title='합방 순서';
   const notice={date,member,post,title,kind:'합방',time:'',source:'soop',participants:[6,0,3,6]};
   const live={date,member,post,id:'222',title,active:true,seen:date+' 19:00',participants:[4,0,2,6,3]};
   const row=buildRecords({entries:[notice],live:[live]},today,'1 - 방송 0 fixture|v123||3').find(r=>r.post===post);
   return [displayLineup(row),lineup(row),notice.participants]
  });
  assert.deepEqual(order,[['우왁굳','비챤','릴파','징버거','주르르'],['우왁굳','징버거','릴파','주르르','비챤'],[6,0,3,6]]);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS host first, notice order, channel colors and details',width)
 }
}finally{await browser.close()}
