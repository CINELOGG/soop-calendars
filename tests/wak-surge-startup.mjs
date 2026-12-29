// Run after build.mjs. No requests, waits, or mutations outside this in-memory DOM.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const script=readFileSync('dist/index.html','utf8').match(/<script data-boot>([\s\S]*?)<\/script>/)[1];
function startup({hostname='wakcalendar.kr',status='waiting',hidden=false,search='',online=true}={}){
  let ready,timeout,attempts=0;
  const backup=new URL('https://cinelogg.github.io/soop-calendars/isegyeidol/?stay=1');
  const button={click(){attempts++}},boot={className:status,isConnected:true,querySelector:q=>q==='button'?button:{}};
  vm.runInNewContext(script,{URLSearchParams,location:{hostname,search,hash:'#day=2026-12-29&video=123&private=omit'},navigator:{onLine:online},
    setTimeout(fn,ms){assert.ok(ms>=18000&&ms<=24000);timeout=fn},
    document:{hidden,readyState:'loading',getElementById:k=>k==='wakBoot'?boot:backup,addEventListener:(type,f)=>{ready=f}}});
  return {timeout,ready,boot,backup,count:()=>attempts};
}
const slow=startup();
slow.timeout();slow.ready();assert.equal(slow.count(),1);
assert.equal(slow.backup.href,'https://soop-calendars.pages.dev/?stay=1#day=2026-12-29&video=123');
const completed=startup();completed.boot.isConnected=false;completed.ready();completed.timeout();assert.equal(completed.count(),0);
const retry=startup({search:'?wakRetry=1'});retry.timeout();retry.ready();assert.equal(retry.count(),0);
const mirror=startup({hostname:'soop-calendars.pages.dev'});assert.equal(mirror.backup.hostname,'cinelogg.github.io');
const offline=startup({online:false});offline.ready();assert.equal(offline.count(),0);
const background=startup({hidden:true});background.timeout();assert.equal(background.count(),0);
assert.equal(startup({status:'failed'}).timeout,undefined);
console.log('Startup retry, loaded/background/failed pages and alternate host passed');
