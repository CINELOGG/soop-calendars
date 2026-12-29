// Offline harness: one hundred thousand independent browser stores, two interactions each.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const script=vm.compileFunction(readFileSync('isegyeidol/visitors.js','utf8'),['window','document','location','navigator','fetch','localStorage','setTimeout','AbortSignal','crypto']);
const now=Date.now(), mode={version:1,start:new Date(now-1000).toISOString(),end:new Date(now+3600000).toISOString()};
for(const emergency of [false,true]){
mode.start=emergency?new Date(now-1000).toISOString():null;
let settings=0,counted=0;
const api=async path=>{
 if(path==='/traffic.json'){settings++;return {json:async()=>mode}}
 assert.equal(path,'/visit');counted++;return {status:204};
};
for(let i=0;i<100000;i++){
 const data=new Map();
 let cb;
 const w={addEventListener:(_,f)=>cb=f};w.top=w;
 const prefix=(i%16).toString(16);
 script(w,{visibilityState:'visible'},{hostname:'wakcalendar.kr',search:''},{},api,
  {getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)},f=>f(),{timeout:()=>undefined},
  {randomUUID:()=>prefix+'0000000-0000-4000-8000-'+String(i).padStart(12,'0')});
 await cb({isTrusted:true});await cb({isTrusted:true});
}
assert.equal(settings,100000);assert.equal(counted,emergency?6250:100000);
console.log(emergency?'Scheduled fallback':'Normal traffic','Even UUID prefix distribution: 100k separate stores, 200k gestures,',settings,'static checks,',counted,'visit POSTs');
}
