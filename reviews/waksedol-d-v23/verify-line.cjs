'use strict';
// Document v23 outcomes for discussion. This is not a decision about the desired priority.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const engine = vm.runInNewContext(fs.readFileSync('dist/engine.js', 'utf8') +
  "\n;selectTrack('ironforge'); ({road, widthAt, initial, step})");
for (const [name, fuel, edge, timer, reason, pts] of [
  ['win',         45, false, 0, '완주',       74000],
  ['dry-line',  1e-7, false, 0, '연료 소진',  73000],
  ['exit-line',   45, true,  0, '코스 이탈',  73000],
  ['shield-line', 45, true,  1, '완주',       74000]
]) {
  const d=4999.95;
  const p=Object.assign(engine.initial(0),{
    d, x:engine.road(d)+(edge?engine.widthAt(d)+.25:0),
    pts:73000, hp:fuel, elapsed:61.59, paceTime:65, uses:1, timer
  });
  engine.step(p,false,1/120);
  assert.deepEqual([p.d,p.reason,Math.floor(p.pts),p.uses],[5000,reason,pts,1]);
  const frozen=JSON.stringify(p);
  engine.step(p,true,1/120);
  assert.equal(JSON.stringify(p),frozen);
  console.log('PASS', name, p.d+'m', p.reason, Math.floor(p.pts));
}
