// After node build.mjs. Browser requests are served exclusively from the build.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--disable-gpu']}:{channel:'chrome'});
try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({timezoneId:'Asia/Seoul',viewport:{width,height:900},hasTouch:width<800});
  const errors=[];let requests=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.host!=='test.invalid')return route.abort();
   if(url.pathname.startsWith('/chapters/')&&++requests===1)return route.fulfill({status:503,body:'offline'});
   return route.fulfill({path:url.pathname==='/'?'dist/index.html':'dist'+url.pathname})
  });
  await page.goto('https://test.invalid/');
  await page.click(width<821?'[data-go=toList]':'#toList');
  if(width<821)await page.click('#toggleIndex');
  await page.selectOption('#category',{label:'숲 챕터'});
  await page.fill('#keyword','215436955');
  const box=page.locator('#results [data-player="215436955"]');
  const open=()=>box.locator(':scope > summary').click();
  // The chapter list opens in the same tap when a replay has nothing else to choose from.
  const unfold=async list=>{
   const card=list.locator('xpath=ancestor::*[contains(concat(" ",@class," ")," videoCard ")]');
   await list.waitFor({state:'attached'});assert.equal(await list.isVisible(),false);
   await card.locator('[data-fold=videoParts]').click();
   if(!await list.evaluate(e=>e.open))await list.locator(':scope > summary').click()
  };
  await box.waitFor({state:'attached'});assert.equal(requests,0);
  await unfold(box);await box.getByText(/접었다가/).waitFor();await open();await open();
  const link=box.locator('.nativeTimes a').last();await link.waitFor();
  assert.equal(await box.locator('.nativeTimes a').count(),4);
  assert.match(await link.getAttribute('href'),/215436955\?change_second=23384$/);
  assert.equal(await box.locator('.aiTimes a').count(),30);
  assert.equal(await box.locator('.aiTimes a').first().isVisible(),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await box.scrollIntoViewIfNeeded();
  if(process.env.WAK_SHOTS)await page.screenshot({path:'chapter-'+width+'.png'});
  await box.locator('details summary').click();
  assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(requests,2);
  const ok=await page.evaluate(()=>{
   const v=videos.find(v=>v.id==='215436955'),id=v.id,old=review.vod[id];
   const c=[v.person,v.posted,v.length,'TITLE_HISTORY',[[4,'<tag>']],[]];
   try{
    if(!renderPlayer(v,c).includes('&lt;tag&gt;')||renderPlayer(v,c).includes('<tag>'))return false;
    for(const patch of [{status:'private'},{status:'deleted'},{id:'100'},{locked:1},{length:'1:00'}]){
     review.vod[id]=patch;
     if(renderPlayer(v,c)||playerPanel(v))return false
    }
    return true
   }finally{if(old)review.vod[id]=old;else delete review.vod[id]}
  });
  assert.ok(ok);
  await page.fill('#keyword','215772569');
  const ai=page.locator('#results [data-player="215772569"]');
  await unfold(ai);await ai.locator('.aiTimes a').first().waitFor();
  assert.equal(await ai.locator('.nativeTimes').count(),0);
  assert.equal(await ai.locator('.aiTimes a').count(),21);
  assert.equal(requests,2);
  assert.deepEqual(errors,[]);
  console.log('PASS player UI',width);
  await page.close()
 }
}finally{await browser.close()}
