import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequest} from '../functions/visit.js';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('tools/visitor-schema.sql','utf8').replaceAll("'now','+9 hours'","'2026-12-29'"));
const origin='https://wakcalendar.kr',id=crypto.randomUUID();
let purges=0,failPurge=true;
const env={WAK_VISITS:{prepare:q=>({bind:v=>()=>db.prepare(q.replace("'now','+9 hours'","'2026-12-29'")).run(v),run:()=>db.prepare(q.replace("'now','+9 hours'","'2026-12-29'")).run()}),batch:items=>{
  if(items.length===2){
    purges++;
    if(failPurge){failPurge=false;throw Error('simulated D1 failure')}
  }
  return items.map(i=>i.run?i.run():i());
}}};
async function send(headers={},val=id){
  return (await onRequest({env,request:new Request(origin+'/visit',{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','user-agent':'Mozilla/5.0 Chrome','x-wak-visit':val,...headers}})})).status;
}
assert.equal(await send({origin:'https://example.com'}),403);
assert.equal(await send({'user-agent':'Mozilla/5.0 Googlebot'}),403);
assert.equal(await send({},'bad'),400);
db.exec("INSERT INTO visits VALUES('2026-11-24','expired')");
assert.equal(await send(),503);
assert.equal(await send(),204);
assert.equal(await send(),204);
assert.equal(purges,2);
assert.equal(db.prepare("SELECT count(*) AS n FROM visits WHERE visitor='expired'").get().n,0);
db.exec("INSERT INTO visits SELECT '2026-12-28',visitor FROM visits; INSERT INTO visits VALUES('2026-12-28','b'),('2026-12-27','c'),('2026-12-22','d')");
assert.deepEqual(Object.values(db.prepare('SELECT * FROM visitors').get()),['2026-12-29',1,2,3]);
async function simulate({search='',hostname='wakcalendar.kr',webdriver=false,off=false,isTrusted=true,peak=false,code=204,retry=0}){
  let cb,n=0;
  const window={addEventListener:(type,fn)=>cb=fn};window.top=window;
  const data=new Map([['wak.noStats',off?'1':'0'],['wak.visitor','b1234567-8888-4444-8888-123456789abc']]);
  vm.runInNewContext(readFileSync('isegyeidol/visitors.js','utf8'),{crypto,window,AbortSignal,location:{hostname,search},navigator:{webdriver},URLSearchParams,document:{visibilityState:'visible'},localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},fetch:async path=>{
 if(path==='/traffic.json')return Response.json({version:1,start:peak?new Date(Date.now()-1000):null,end:new Date(Date.now()+60000)});
 assert.equal(path,'/visit');n++;return new Response(null,{status:code,headers:{'Retry-After':String(retry)}});
},setTimeout:f=>f()});
  await cb?.({isTrusted});await cb?.({isTrusted});
  const wait=Number(data.get('wak.visitAfter'))-Date.now();
  if(retry===30)assert.ok(wait>28000 && wait<=120000);
  if(retry===3600)assert.ok(wait>3598000 && wait<=4500000);
  return n;
}
for(const opts of [{off:true},{search:'?waktest=1'},{webdriver:true},{hostname:'preview.pages.dev'},{isTrusted:false}])assert.equal(await simulate(opts),0);
assert.equal(await simulate({}),1);
assert.equal(await simulate({peak:true}),0);
assert.equal(await simulate({code:503}),1);
assert.equal(await simulate({code:429}),1);
for(const retry of [30,3600])assert.equal(await simulate({code:429,retry}),1);
console.log('Visitor tests passed');
