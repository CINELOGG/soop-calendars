// Run after node build.mjs. Uses a disposable loopback origin with no external requests.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const manifest=JSON.parse(readFileSync('dist/manifest.webmanifest'));
assert.equal(manifest.display,'standalone');
assert.equal(manifest.start_url,'/');
assert.match(readFileSync('dist/_headers','utf8'),/waktaverse-history.json\n  Cache-Control: no-store/);
assert.doesNotMatch(readFileSync('dist/wak-loading.js','utf8'),/caches\./);
// Browser offline emulation can leave the worker's loopback fetch online.
let outage=null;
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(outage && (path==='/' || path==='/index.html')){
  outage.hits++;
  if(outage.hits>=outage.recoverAt)outage=null;
 }
 if(outage && (path==='/' || path==='/index.html')){
  if(outage.mode==='disconnect')return req.socket.destroy();
  res.writeHead(503,{'Cache-Control':'no-store'});return res.end('Unavailable')
 }
 const file=path==='/'?'index.html':path.slice(1);
 const types={html:'text/html',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png',json:'application/json'};
 try{
  if(!/^[a-z0-9./-]+$/.test(file)||file.includes('..'))throw Error();
  const data=readFileSync('dist/'+file);
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'text/plain','Cache-Control':'no-store'});
  res.end(data)
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 for(const width of [320,390,1440,1920]){
  const p=await browser.newPage({viewport:{width,height:840},hasTouch:true,colorScheme:'dark',timezoneId:'Asia/Seoul'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(16000);
  const shot=async name=>{if(process.env.WAK_SHOTS)await p.screenshot({path:name+width+'.png'})};
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('dialog[open],#dock')].every(e=>e.scrollWidth<=e.clientWidth+1)),'overflow '+width);
  const dark=()=>p.evaluate(()=>document.documentElement.classList.contains('night'));
  await p.goto(base);
  const more=async id=>{await p.click(width<821?'[data-go=moreOpen]':'#moreOpen');await p.click(id)};
  await p.evaluate(async()=>{await navigator.serviceWorker.ready});
  if(width===320){
   // Check the original and maskable icons against the circular safe zone.
   for(const purpose of ['any','maskable']){
    const icon=manifest.icons.find(i=>(i.purpose||'any')===purpose&&i.sizes==='512x512');
    assert.ok(icon);
    const pixels=await p.evaluate(async src=>{
     const image=new Image();image.src=src;await image.decode();
     const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
     const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
     const data=ctx.getImageData(0,0,512,512).data;
     let clear=0,mark=0,outside=0;
     for(let i=0;i<data.length;i+=4){
      if(data[i+3]!==255)clear++;
      if(data[i+1]<60||data[i+3]<128)continue;
      mark++;
      if(Math.hypot((i/4)%512-255.5,Math.floor(i/2048)-255.5)>204.8)outside++;
     }
     return {clear,mark,outside}
    },icon.src);
    assert.ok(pixels.mark>10000);
    if(purpose==='maskable')assert.deepEqual([pixels.clear,pixels.outside],[0,0]);
   }
  }
  assert.equal(await dark(),true,'A dark device defaults to navy');
  assert.equal(await p.getAttribute('html','data-theme'),'system');
  if(width===320){
   for(const value of ['{"theme":"system","size":"large"}','{"theme":"invalid"}','{','{"theme":"dark"}']){
    await p.evaluate(v=>localStorage.setItem('wak.display.v1',v),value);
    await p.reload();
    assert.equal(await p.getAttribute('html','data-theme'),value.includes('"dark"')?'dark':'system');
    if(value.includes('system'))assert.equal(await p.getAttribute('html','data-size'),'large');
   }
   await p.evaluate(()=>localStorage.removeItem('wak.display.v1'));
   await p.reload();
  }
  assert.equal(await p.isVisible('#dock'),width<821);
  const header=p.locator('.idolTools #appearance');
  assert.equal(await header.getAttribute('aria-label'),'화면 설정');
  assert.ok(await header.evaluate(button=>{
   const rect=button.getBoundingClientRect();
   return rect.right<=innerWidth && rect.top>=0 && rect.bottom<innerHeight && rect.height>=44 &&
    [...button.closest('header').querySelectorAll('.idolWord,.idolStrip button')].every(el=>{
     const box=el.getBoundingClientRect();
     return box.right<=rect.left || box.top>=rect.bottom
    })
  }),'header overlap '+width);
  await shot('base');
  await header.click();
  const choices=p.locator('[data-theme-choice]');
  const selected=()=>p.locator('[data-theme-choice][aria-pressed=true]').getAttribute('data-theme-choice');
  assert.deepEqual(await choices.evaluateAll(els=>els.map(e=>e.dataset.themeChoice)),['system','light','gray','dark','black']);
  assert.deepEqual(await p.locator('[data-theme-choice]:not([data-theme-choice=system])').allInnerTexts(),['라이트','그레이','네이비','블랙']);
  assert.equal(await p.innerText('#systemName'),'시스템 (기본)');
  assert.equal(await p.innerText('#systemHint'),'기기 설정에 따라 자동 전환');
  assert.equal(await selected(),'system');
  const layout=async()=>assert.ok(await choices.evaluateAll(els=>{
   const [system,light,gray,navy,black]=els.map(el=>el.getBoundingClientRect());
   return system.left===light.left && system.right===gray.right && system.bottom<light.top &&
    light.top===gray.top && light.bottom<navy.top && navy.top===black.top && navy.left===light.left &&
    black.left===gray.left && els.every(el=>el.scrollWidth<=el.clientWidth+1)
  }),'Theme layout '+width);
  const checkAccent=async(bg,line)=>{
   // Query and read in one step; a background refresh may replace the calendar cells in between.
   const samples=await p.evaluate(()=>
    [...document.querySelectorAll('#displayBox [aria-pressed=true],#toCal,#grid .day.pick,#dock [aria-current=page]')].map(el=>{
     const css=getComputedStyle(el);
     return [el.id||el.className,css.backgroundColor,css.borderTopColor,css.boxShadow]
    })
   );
   assert.ok(samples.length>=4);
   for(const [name,fill,border,ring] of samples){
    assert.equal(fill,bg,name+' selected background');
    assert.equal(border,line,name+' selected border');
    assert.ok(ring.includes(line),name+' selected ring');
   }
  };
  const checkNavy=()=>checkAccent('rgb(52, 75, 118)','rgb(184, 196, 240)');
  await layout();await shot('system');
  await checkNavy();
  const scheme=async (colorScheme,color)=>{
   await p.emulateMedia({colorScheme});
   await p.waitForFunction(expected=>document.querySelector('meta[name="theme-color"]').content===expected,color);
   assert.equal(await selected(),'system');
   assert.equal(await dark(),colorScheme==='dark');
  };
  await scheme('light','#096e9e');
  assert.equal(await p.locator('[data-theme-choice=system]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(7, 105, 151)');
  await scheme('dark','#101e2b');
  await checkNavy();
  await p.evaluate(()=>{
   const event=new Event('beforeinstallprompt',{cancelable:true});
   event.prompt=()=>{window.simulatedInstall=true};
   event.userChoice=Promise.resolve({outcome:'dismissed'});
   window.dispatchEvent(event)
  });
  await p.click('#installApp');
  assert.equal(await p.evaluate(()=>window.simulatedInstall),true);
  assert.equal(await p.isVisible('#installApp'),false);
  await p.click('[data-theme-choice=light]');assert.equal(await dark(),false);
  const canvas=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await p.click('[data-size-choice=larger]');await p.click('[data-theme-choice=gray]');
  assert.equal(await selected(),'gray');
  assert.equal(await canvas(),'rgb(52, 52, 52)');
  assert.equal(await p.getAttribute('meta[name="theme-color"]','content'),'#343434');
  await checkAccent('rgb(48, 48, 48)','rgb(209, 209, 209)');
  await layout();await fits();await shot('grayPanel');
  await p.click('#displayClose');await p.waitForSelector('#displayBox',{state:'hidden'});
  await p.reload();
  await p.emulateMedia({colorScheme:'light'});
  assert.equal(await canvas(),'rgb(52, 52, 52)');
  await fits();await shot('grayCalendar');
  await header.click();
  assert.equal(await selected(),'gray');
  await p.click('[data-theme-choice=dark]');
  assert.equal(await canvas(),'rgb(16, 30, 43)');
  await checkNavy();
  await p.click('[data-theme-choice=black]');
  await checkAccent('rgb(44, 45, 49)','rgb(255, 255, 255)');
  assert.equal(await canvas(),'rgb(0, 0, 0)');
  assert.equal(await p.getAttribute('meta[name="theme-color"]','content'),'#000000');
  assert.equal(await selected(),'black');
  await fits();await shot('panel');
  await p.goBack();await p.waitForSelector('#displayBox',{state:'hidden'});
  await p.goForward();await p.waitForSelector('#displayBox[open]');
  await p.keyboard.press('Escape');await p.waitForSelector('#displayBox',{state:'hidden'});
  await p.emulateMedia({colorScheme:'light'});await p.reload();
  assert.equal(await dark(),true);assert.equal(await p.getAttribute('html','data-size'),'larger');
  assert.equal(await canvas(),'rgb(0, 0, 0)');
  await p.locator('#archiveNav').evaluate(el=>el.scrollIntoView());
  await fits();await shot('calendar');
  // Native selects can clip their selected text without causing page overflow.
  const toggle=p.locator('#toggleFilters');
  const expand=await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false';
  if(expand)await toggle.click();
  const checkFilters=async(selector,ids)=>{
   const filters=await p.locator(selector).evaluateAll(async controls=>{
    await document.fonts.ready;
    return controls.map(s=>{
     const css=getComputedStyle(s),probe=document.createElement('span');
     Object.assign(probe.style,{position:'absolute',whiteSpace:'pre',font:css.font,letterSpacing:css.letterSpacing});
     document.body.append(probe);
     const longest=Math.max(...Array.from(s.options,o=>{
      probe.textContent=o.text;
      return probe.getBoundingClientRect().width
     }));
     probe.remove();
     const arrow=css.appearance==='none'?0:20;
     const space=s.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-arrow;
     return {id:s.id,margin:space-longest,wrap:css.whiteSpace}
    })
   });
   assert.deepEqual(filters.map(f=>f.id),ids);
   for(const f of filters){
    assert.ok(f.margin>=4,width+'px '+f.id+' filter text margin '+f.margin);
    assert.equal(f.wrap,'nowrap');
   }
  };
  await checkFilters('#calTools select',['contentMode','type','status']);
  // Keep a nonempty summary and update stamp even on days without a notice.
  const insets=await p.locator('#agendaBody').evaluate(body=>{
   const head=body.querySelector('.sectionhead'),summary=head.querySelector('small');
   const saved=summary.textContent,info=document.createElement('div');
   info.className='noticeInfo';
   info.innerHTML='<b>공지 · 생방송</b><span>12.21 14:04 갱신</span>';
   summary.textContent='일정 3건 · 영상 12편';
   head.after(info);
   try{
    return [summary,info.lastElementChild].map(label=>{
     const rect=label.getBoundingClientRect();
     const right=Math.min(label.parentElement.getBoundingClientRect().right,body.closest('#agenda').getBoundingClientRect().right);
     return rect.width>0&&label.scrollWidth<=label.clientWidth+1&&right-rect.right>=8
    })
   }finally{summary.textContent=saved;info.remove()}
  });
  assert.deepEqual(insets,[true,true],width+'px agenda summary and update stamp');
  await fits();
  if(expand)await toggle.click();
  let downloads=0;
  p.on('request',req=>{if(req.url()===base+'waktaverse-history.json')downloads++});
  if(width<821){
   const swipe=(a,b)=>p.evaluate(([a,b])=>{
    const layout=document.querySelector('#layout');
    for(const [type,x] of [['touchstart',a],['touchend',b]]){
     const t=new Touch({identifier:1,target:layout,clientX:x,clientY:320});
     layout.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t],touches:type==='touchstart'?[t]:[]}))
    }
   },[a,b]);
   const title=()=>p.innerText('#title'),before=await title();
   await swipe(4,170);assert.equal(await title(),before);
   await swipe(240,90);assert.notEqual(await title(),before);
   await p.goBack();assert.equal(await title(),before);
   await p.click('[data-go=toList]');await p.click('#toJoint');await p.waitForSelector('#joint:not([hidden])');await fits();await shot('joint');
   await p.click('#toAll');
   await p.click('#toggleIndex')
  }else await p.click('#toList');
  await p.waitForSelector('#results [data-save]');
  await checkFilters('#access,#order',['access','order']);
  await p.locator('#results').evaluate(el=>el.scrollIntoView());
  await fits();await shot('list');
  await p.click(width<821?'[data-go=toCal]':'#toCal');
  await p.click(width<821?'[data-go=toList]':'#toList');
  await p.waitForSelector('#results [data-save]');
  assert.equal(downloads,1,'Reuse the loaded archive in this document only');
  if(width<821)await p.click('[data-go=myWatch]');else await more('#myWatch');
  await p.waitForSelector('#watch[open]');await fits();await shot('watch');
  await p.goBack();await p.waitForSelector('#watch',{state:'hidden'});
  await more('#displayOpen');
  await p.click('[data-theme-choice=light]');assert.equal(await dark(),false);
  await p.emulateMedia({colorScheme:'dark'});
  assert.equal(await selected(),'light');assert.equal(await dark(),false);
  await p.click('#systemHint');
  assert.equal(await canvas(),'rgb(16, 30, 43)');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('wak.display.v1')).theme),'system');
  await scheme('light','#096e9e');
  await layout();await fits();await shot('systemLarge');
  await p.click('#displayClose');await p.waitForSelector('#displayBox',{state:'hidden'});
  // Read the notice at once; the same event also starts a refresh that sets the real state again.
  const warning=await p.evaluate(()=>{
   document.getElementById('airStamp').dataset.late='true';
   if(navigator.connection)Object.defineProperty(navigator.connection,'effectiveType',{configurable:true,value:'2g'});
   window.dispatchEvent(new Event('online'));
   return document.getElementById('netNote').textContent
  });
  assert.match(warning,/갱신이 늦어/);
  if(await p.evaluate(()=>!!navigator.connection))assert.match(warning,/연결이 느려/);
  await p.context().setOffline(true);
  await p.waitForFunction(()=>document.getElementById('netNote').textContent.includes('오프라인'));
  assert.equal(await p.evaluate(()=>navigator.onLine),false);
  await p.context().setOffline(false);
  await p.waitForFunction(()=>navigator.onLine && !!navigator.serviceWorker.controller);
  for(const mode of ['disconnect','503']){
   outage={mode,hits:0};
   try{
    const response=await p.reload({waitUntil:'domcontentloaded'});
    assert.ok(outage.hits>0,'No network attempt for '+mode);
    assert.equal(response.status(),503);
    assert.equal(response.fromServiceWorker(),true);
    await p.waitForSelector('#wakBoot.failed');
    assert.equal(await p.locator('#results,.videoCard,#vodData,#notices').count(),0);
    assert.deepEqual(await p.evaluate(()=>caches.keys()),[]);
   }finally{outage=null}
   await p.click('#wakBoot button');
   await p.waitForSelector('#appearance');
   assert.equal(await p.locator('#wakBoot').count(),0);
  }
  // A brief failure must recover without showing the error screen.
  // Chrome itself repeats a dropped request once, so drop three.
  for(const [mode,recoverAt] of [['disconnect',4],['503',2]]){
   outage={mode,hits:0,recoverAt};
   try{
    const response=await p.reload({waitUntil:'domcontentloaded'});
    assert.equal(outage,null,'No recovery for '+mode);
    assert.equal(response.status(),200);
    assert.equal(response.fromServiceWorker(),true);
    await p.waitForSelector('#appearance');
    assert.equal(await p.locator('#wakBoot').count(),0);
   }finally{outage=null}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS display, navigation, network-only fallback',width);await p.close()
 }
}finally{await browser.close();server.close()}
