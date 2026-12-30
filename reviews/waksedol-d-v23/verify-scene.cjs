'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const fixture=read('engine')+`
let p,state,clock,last;
const changeTrack=selectTrack,pick=id=>{p=initial(id)},start=()=>{},$=()=>({});
`+read('scene')+'\n;step(p,false,1/120);p';
let count=0;
for(const map of [1,2])for(const kart of [0,1,2,3,4,5,6]){
 for(const scene of ['left','right','rescue']){
  if(scene==='rescue'&&kart!==0)continue;
  const search='?'+new URLSearchParams({map,kart,scene});
  const p=vm.runInNewContext(fixture,{URLSearchParams,location:{search},performance:{now:()=>0}});
  assert.equal(p.id,kart);
  assert.equal(p.outSign,scene==='left'?-1:1);
  assert.equal(p.reason,scene==='rescue'?'':'코스 이탈');
  assert.equal(!!p.skipFrom,scene==='rescue');
  count++
 }
}
console.log('PASS',count,'immediate exits and rescues in the selected direction');
