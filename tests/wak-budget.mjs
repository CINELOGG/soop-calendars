import {budget,isPaidWindow,paidFrom,paidUntil} from '../tools/write-budget.js';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
const db={prepare:q=>({q,bind:(...args)=>({q,args})}),batch:items=>items.map(i=>({results:sql.prepare(i.q).all(...(i.args??[]))}))};
const req=new Request('https://test.invalid/visit');
const tick=(time,draw=0)=>budget(db,req,1,()=>draw,time);
const units=slot=>sql.prepare('SELECT units FROM wak_write_budget WHERE slot=?').get(slot).units;
assert.equal(isPaidWindow(paidFrom-1),false);
assert.equal(isPaidWindow(paidFrom),true);
assert.equal(isPaidWindow(paidUntil-1),true);
assert.equal(isPaidWindow(paidUntil),false);
// A pre-upgrade daily pause must not close the paid path.
await tick(paidFrom-2000);
sql.exec('UPDATE wak_write_budget SET units=11984 WHERE slot=1');
assert.equal((await tick(paidFrom-1)).status,429);
assert.equal(units(1),12000);
const cached=new Map();
globalThis.caches={default:{
  match:async k=>cached.get(k.url),
  put:async (k,v)=>cached.set(k.url,v)
}};
const oldKey='https://test.invalid/_budget/write-'+Math.floor(paidFrom/86400000);
cached.set(oldKey,new Response('pause'));
for(let i=0;i<100000;i++)assert.equal(await tick(paidFrom+i*6,i%64?1:0),undefined);
assert.equal(units(2),100032);
assert.equal(await tick(paidFrom+86400000),undefined);
assert.equal(units(2),100096);
for(let i=0;i<192;i++)assert.equal(await tick(paidUntil-2000,1),undefined);
assert.equal((await tick(paidUntil-2000,1)).status,429);
sql.exec('UPDATE wak_write_budget SET units=3999936 WHERE slot=2');
assert.equal((await tick(paidUntil-1000)).status,429);
assert.equal((await tick(paidUntil-1)).headers.get('Retry-After'),'1');
assert.equal(units(2),4000000);
assert.ok([...cached.keys()].some(url=>url.endsWith('write-period-'+paidUntil)));
// The paid pause must not close the free path, even on the same UTC day.
assert.equal(await tick(paidUntil),undefined);
assert.equal(units(1),16);
for(let i=0;i<24;i++)assert.equal(await tick(paidUntil+3000,1),undefined);
assert.equal((await tick(paidUntil+3000,1)).status,429);
assert.equal(await tick(paidUntil+4000,1),undefined);
sql.exec('UPDATE wak_write_budget SET units=11984 WHERE slot=1');
assert.equal((await tick(paidUntil+5000)).status,429);
const reset=(Math.floor(paidUntil/86400000)+1)*86400000;
assert.equal((await tick(reset-1000,1)).headers.get('Retry-After'),'1');
assert.equal(await tick(reset),undefined);
assert.equal(units(1),16);
sql.close();
console.log('100k visits in 10 simulated minutes, monthly guard, edge pauses, paid expiry and UTC rollover passed');
