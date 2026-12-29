// Run after build.mjs. No requests, waits, or mutations outside this in-memory DOM.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const script=readFileSync('dist/index.html','utf8').match(/<script data-boot>([\s\S]*?)<\/script>/)[1];
function startup({hostname='wakcalendar.kr',status='waiting',hidden=false,search='',online=true,controlled=true}={}){
  let ready,timeout,attempts=0;
  const backup=new URL('https://cinelogg.github.io/soop-calendars/isegyeidol/?stay=1');
  const button={click(){attempts++}},boot={className:status,isConnected:true,querySelector:q=>q==='button'?button:{}};
  vm.runInNewContext(script,{URLSearchParams,location:{hostname,search,hash:'#day=2026-12-29&video=123&private=omit'},navigator:{onLine:online,serviceWorker:{controller:controlled}},
    setTimeout(fn,ms){assert.ok(ms>=18000&&ms<=24000);timeout=fn},
    document:{hidden,readyState:'loading',getElementById:k=>k==='wakBoot'?boot:backup,addEventListener:(type,f)=>{ready=f}}});
  return {timeout,ready,boot,backup,count:()=>attempts};
}
const slow=startup();
slow.timeout();slow.ready();assert.equal(slow.count(),1);
assert.equal(slow.backup.href,'https://soop-calendars.pages.dev/?stay=1#day=2026-12-29&video=123');
const first=startup({controlled:false});first.timeout();assert.equal(first.count(),0);
const completed=startup();completed.boot.isConnected=false;completed.ready();completed.timeout();assert.equal(completed.count(),0);
const retry=startup({search:'?wakRetry=1'});retry.timeout();retry.ready();assert.equal(retry.count(),0);
const mirror=startup({hostname:'soop-calendars.pages.dev'});assert.equal(mirror.backup.hostname,'cinelogg.github.io');
const offline=startup({online:false});offline.ready();assert.equal(offline.count(),0);
const background=startup({hidden:true});background.timeout();assert.equal(background.count(),0);
assert.equal(startup({status:'failed'}).timeout,undefined);
console.log('Startup retry, loaded/background/failed pages and alternate host passed');

const sw=readFileSync('dist/wak-loading.js','utf8');
const origin='https://wakcalendar.kr';
async function networkRetry(url,network){
  let fetchHandler,reply;
  const self={location:{origin},addEventListener:(type,listener)=>{if(type==='fetch')fetchHandler=listener}};
  vm.runInNewContext(sw,{self,URL,Response,AbortController,setTimeout:(fn,ms)=>setTimeout(fn,ms>=15000?250:1),clearTimeout,fetch:network});
  fetchHandler({request:{url:origin+url,method:'GET',headers:new Headers(),mode:'navigate',destination:'document'},respondWith:p=>reply=p});
  return reply;
}
const good=()=>new Response('<html><script id="syncData"></script></html>\n');
assert.equal((await networkRetry('/?wakRetry=1',good)).status,200);
assert.equal((await networkRetry('/?wakRetry=1',()=>new Response('<html>truncated'))).status,503);
assert.equal((await networkRetry('/',()=>new Response('<html>streaming'))).status,503);
assert.equal((await networkRetry('/',good)).status,200);
assert.equal((await networkRetry('/admin',good)).status,200);
assert.equal(await networkRetry('/visit',good),undefined);
const stalled=await networkRetry('/?wakRetry=1',(_,opts)=>new Response(new ReadableStream({
  start(controller){opts.signal.addEventListener('abort',()=>controller.error(Error('timeout')))}
})));
assert.equal(stalled.status,503);
assert.match(await stalled.text(),/대체 주소로 열기/);
console.log('Stalled and truncated retry responses keep a rescue screen');
