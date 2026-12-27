// Run after node build.mjs. Use a clean local browser without external requests.
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome'});
try{
 const html=readFileSync('dist/index.html','utf8');
 console.log('gzip bytes',gzipSync(html,{level:9}).length);
 for(const ext of ['css','js']){
  const path='dist/wak-library.'+ext;
  if(existsSync(path))console.log(ext,'gzip bytes',gzipSync(readFileSync(path),{level:9}).length)
 }
 for(const width of [320,390,820,821,1440]){
  const p=await browser.newPage({viewport:{width,height:844},timezoneId:'Asia/Seoul'});
  await p.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.host!=='wak.test')return r.abort();
   if(/^\/wak-(library\.(js|css)|quality\.js)$/.test(url.pathname))return r.fulfill({path:'dist'+url.pathname});
   if(url.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
   if(/^\/(waktaverse-archive|chapters\/\d+)\.json$/.test(url.pathname))return r.fulfill({path:'dist'+url.pathname});
   return r.abort()
  });
  await p.goto('https://wak.test/');
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  // Chromium may enqueue its paint timing entry after both animation callbacks.
  await p.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint','paint').length>0,null,{timeout:4000});
  console.log(width,'first contentful paint (ms)',await p.evaluate(()=>performance.getEntriesByType('paint').find(p=>p.name==='first-contentful-paint')?.startTime??null));
  const bounds=await p.evaluate(()=>Object.fromEntries(['header','.idolStrip','#airList','#archiveNav','#calNav','#views','#agenda','#agendaBody .sectionhead','#agendaBody .entry'].map(q=>{const e=document.querySelector(q),r=e?.getBoundingClientRect();return [q,[r?.y,r?.bottom].map(Math.round)]})));
  console.log(width,JSON.stringify(bounds));
  if([390,1440].includes(width)){
   await p.evaluate(()=>{switchView(true);el('keyword').value='릴파';searchArchive()});
   await p.waitForFunction(()=>archiveReady&&playerYears.size>=3);
   console.log(width,await p.evaluate(()=>{
    const times=[];
    for(let i=0;i<6;i++)for(const q of ['고세구','오버워치','주이봤','5주년','216314027']){
     const t=performance.now();el('keyword').value=q;searchArchive();void document.body.offsetHeight;
     if(i>0)times.push(performance.now()-t)
    }
    times.sort((a,b)=>a-b);
    return {samples:times.length,medianMs:times[12],p95Ms:times[23]}
   }))
  }
  await p.close()
 }
}finally{await browser.close()}
