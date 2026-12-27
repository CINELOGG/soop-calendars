'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {initial,step,road,widthAt}=vm.runInNewContext(fs.readFileSync('dist/engine.js','utf8')+
 "\n;selectTrack('ironforge'); ({initial,step,road,widthAt})");
let count=0;
for(const id of [0,1,2,3,4,5,6])for(const side of [-1,0,1])for(const dry of [false,true])
for(const rush of [0,2])for(const [uses,timer] of id===0?[[0,0],[1,0],[1,1]]:[[0,0]]){
 const d=4999.95,pts=73000;
 const p=Object.assign(initial(id),{d,x:road(d)+side*(widthAt(d)+.25),pts,hp:dry?1e-7:45,uses,timer,rush,paceTime:65});
 const events=[];
 step(p,false,1/120,type=>events.push(type));
 assert.deepEqual([p.d,p.reason,Math.floor(p.pts)],[5000,'완주',pts+(rush?2001:1000)]);
 if(id===0)assert.equal(p.uses,uses);
 assert.equal(p.hp===0,dry);assert.equal(p.skipFrom,null);
 assert.equal(events.filter(e=>e==='bonus').length,1);
 assert.ok(!events.includes('low'));
 const frozen=JSON.stringify(p);
 step(p,true,1/120);
 assert.equal(JSON.stringify(p),frozen);count++;
}
for(const side of [-1,1]){
 const p=Object.assign(initial(0),{d:4999,x:road(4999)+side*(widthAt(4999)+3),uses:1});
 step(p,false,1/120);
 assert.equal(p.reason,'코스 이탈');assert.ok(p.d<5000);assert.equal(p.pts,0)
}
console.log('PASS',count,'finish crossings, final bonus once, pre-line exit still fails');
