// node tests/wak-recovery.mjs (Node 24). No traffic leaves this test.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync('build.mjs','utf8');
const worker=source.slice(source.indexOf('function installFallback('),source.indexOf('const failurePage ='));
const origin='https://wakcalendar.kr',listeners={};
let tries=0,queue=[];
const self={location:{origin},addEventListener:(k,v)=>listeners[k]=v};
const fetch=async req=>{
  tries++;
  const step=queue.shift();
  if(step==='reset')throw new TypeError('connection reset');
  if(step==='short')return new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(7));c.error(Error('stream reset'))}}));
  return new Response(step==='incomplete'?'partial':new URL(req.url).pathname==='/'?'<main id="syncData"></main></html>':'complete',{status:step==='incomplete'?200:step,headers:{'Content-Security-Policy':"default-src 'none'"}});
};
vm.runInNewContext(worker+';installFallback("calendar failure");',{self,Response,URL,AbortController,fetch,setTimeout:(fn,t)=>{if(t<5000)fn()},clearTimeout:()=>{}});
async function run(path,steps,extra={}){
  queue=steps;tries=0;let result;
  const request={url:new URL(path,origin).href,method:'GET',headers:new Headers(),mode:'navigate',destination:'document',...extra};
  listeners.fetch({request,respondWith:p=>{result=p}});
  return result;
}
for(const path of ['/','/admin','/visit-settings','/wak-library.js?v=1','/waktaverse-history.json']){
 const res=await run(path,['reset','short',200]);
 assert.equal(tries,3);assert.equal(await res.text(),path==='/'?'<main id="syncData"></main></html>':'complete');
 assert.equal(res.headers.get('Content-Security-Policy'),"default-src 'none'");
}
for(const status of [403,404,429]){
 assert.equal((await run('/admin',[status])).status,status);assert.equal(tries,1);
}
assert.equal((await run('/admin',[502,200])).status,200);
const fail=await run('/admin',['reset','reset','reset']);
assert.equal(fail.status,503);assert.equal(tries,3);assert.equal(fail.headers.get('cache-control'),'no-store');
assert.match(await fail.text(),/href="\/admin"/);
for(const path of ['/visit','/stats-data','https://example.org/admin','/other'])assert.equal(await run(path,[]),undefined);
assert.equal(await run('/admin',[],{method:'POST'}),undefined);
assert.equal(await run('/admin',[],{headers:new Headers({range:'bytes=0-100'})}),undefined);
console.log('Recovery checks passed');

assert.equal((await run('/?wakRetry=1',['incomplete',200])).status,200);assert.equal(tries,2);
