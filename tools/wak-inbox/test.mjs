import worker from './worker/index.js';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./drizzle/0000_reports.sql',import.meta.url),'utf8'));
const DB={prepare(sql){const st=db.prepare(sql);let values=[];return {bind(...a){values=a;return this},first:()=>st.get(...values),run:()=>({meta:st.run(...values)})}},batch:async qs=>qs.map(q=>q.run())};
const home='https://soop-calendars.pages.dev';
export async function call(data,path='/report',origin=home,address='192.0.2.1'){
 const r=await worker.fetch(new Request('https://test.local'+path,{method:'POST',headers:{Origin:origin,...(address?{'CF-Connecting-IP':address}:{})},body:JSON.stringify(data)}),{DB});
 return {status:r.status,data:await r.json(),allow:r.headers.get('Access-Control-Allow-Origin')};
}
const sample={receipt:randomUUID(),kind:'chapter',day:'2026-12-15',video:'215436955',member:'릴파',point:'1:23',description:'mock-only'};
assert.equal((await call(sample,'/report','https://unrelated.test')).status,403);
for(const bad of [{video:'http://test'},{member:'other'},{point:'1:66'},{day:'2026-02-30'},{kind:'site'},{description:'  '},{description:'test@example.org'},{description:'010-1234-1234'},{receipt:'bad'},{secret:'x'},{description:'a'.repeat(1001)}])assert.equal((await call({...sample,...bad})).status,422-(bad.receipt?22:0));
assert.equal((await call({...sample,description:'한'.repeat(4000)})).status,400);
const saved=await call(sample);
assert.equal(saved.status,201);assert.equal(saved.allow,home);
assert.equal((await call(sample)).status,200);
const check=await call({receipt:sample.receipt},'/status');
assert.equal(check.status,200);assert.deepEqual(Object.keys(check.data),['ok','handle']);
assert.equal((await call({receipt:check.data.handle},'/status')).status,404);
assert.equal(db.prepare('SELECT count(*) as n FROM reports').get().n,1);
for(let i=0;i<6;i++)assert.equal((await call({...sample,receipt:randomUUID()})).status,i===5?429:201);
db.exec('UPDATE reports SET received=0; DELETE FROM limits_by_hour');
assert.equal((await call({receipt:sample.receipt},'/status')).status,404);
assert.equal((await call({kind:'loading',description:'테스트',receipt:randomUUID()})).status,201);
assert.equal(db.prepare('SELECT count(*) as n FROM reports').get().n,1);
console.log('PASS intake, CORS, validation, limits, retries, receipt isolation, expiry');

// Synthetic occupancy only. Restore the empty fixture for importers.
const realNow=Date.now;
try{
 let clock=realNow();
 Date.now=()=>clock;
 db.exec('DELETE FROM reports; DELETE FROM limits_by_hour');
 for(let i=1;i<=31;i++){
  const result=await call({...sample,receipt:randomUUID()},'/report',home,null);
  assert.equal(result.status,i<=30?201:429);
 }
 db.exec('DELETE FROM reports; DELETE FROM limits_by_hour');
 const seed=db.prepare("INSERT INTO reports VALUES (?,?,?,'site','{}','fixture')");
 for(let i=0;i<3499;i++)seed.run(String(i),String(i),clock-86400000);
 const submit=()=>call({...sample,receipt:randomUUID()});
 assert.equal((await call(sample)).status,201);
 assert.equal((await submit()).status,429);
 assert.equal((await call(sample)).status,200);
 assert.equal((await call({receipt:sample.receipt},'/status')).status,200);
 clock+=1799999;
 assert.equal((await submit()).status,429);
 clock++;
 assert.equal((await submit()).status,201);
 assert.equal(db.prepare('SELECT count(*) AS n FROM reports').get().n,3501);
 for(let i=3501;i<5000;i++)seed.run(String(i),String(i),clock-86400000);
 clock+=3600000;
 assert.equal((await submit()).status,429);
 clock+=30*86400000;
 assert.equal((await submit()).status,201);
 assert.equal(db.prepare('SELECT count(*) AS n FROM reports').get().n,1);
}finally{
 Date.now=realNow;
 db.exec('DELETE FROM reports; DELETE FROM limits_by_hour');
}
console.log('PASS capacity reserve, retry, status, hard cap and expiry');
