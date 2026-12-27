'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes=new Map(),live=new Map(),players=[],external=[];
const noop=()=>{},tick=()=>new Promise(resolve=>setImmediate(resolve));
class Control extends EventTarget{
 dataset={};classList={toggle:noop,add:noop,remove:noop};style={};clicks=0;
 setAttribute(name,value){this[name]=String(value)}
 removeAttribute(name){delete this[name]}
 blur(){}
 emit(type,fields){
  const event=Object.assign(new Event(type),fields);
  this.dispatchEvent(event);
  this['on'+type]?.(event)
 }
 click(){this.clicks++;this.emit('click')}
}
const $=id=>{if(!nodes.has(id))nodes.set(id,new Control());return nodes.get(id)};
let next=0,rejectPlay;
class Audio extends Control{
 paused=true;volume=1;currentTime=0;
 constructor(src){super();this.src=src;players.push(this)}
 play(){
  assert.ok(live.has(this.src));
  if(rejectPlay==='blocked')return Promise.reject(new DOMException('user gesture required','NotAllowedError'));
  this.paused=false;this.emit('play');
  if(rejectPlay===true)return new Promise((_,reject)=>{rejectPlay=reject});
  this.emit('playing');return Promise.resolve()
 }
 pause(){if(!this.paused){this.paused=true;this.emit('pause')}}
 load(){}
}
const URL={
 createObjectURL(file){const url='blob:local/'+(++next);live.set(url,file);return url},
 revokeObjectURL(url){assert.ok(live.delete(url),'unexpected or duplicate URL release')}
};
const window=new Control(),document=new Control();
const record=(...args)=>external.push(args);
const env={$,Audio,URL,document,window,fetch:record,localStorage:{setItem:record},
 sessionStorage:{setItem:record},indexedDB:{open:record},navigator:{sendBeacon:record},save:record};
Object.assign(window,env);
const player=vm.runInNewContext(fs.readFileSync('dist/local-music.js','utf8')+'\n;localMusic',env);
const input=$('localFile');
async function pick(name){
 input.value=name;input.files=name?[{name,type:'audio/mpeg',size:5000}]:[];
 input.emit('change');await tick();
 return players.at(-1)
}
(async()=>{
 assert.equal(live.size,0);
 $('localPick').click();assert.equal(input.clicks,1);
 const first=await pick('테스트.mp3');
 assert.equal(input.value,'');assert.equal(first.paused,false);assert.equal(first.loop,true);
 const url=first.src;assert.equal(live.get(url).name,'테스트.mp3');
 await pick('');assert.equal(first.src,url);assert.equal(first.paused,false);
 first.currentTime=42;
 $('localSwitch').click();assert.equal(first.paused,true);
 $('raceMusic').click();await tick();assert.equal(first.paused,false);assert.equal(first.currentTime,42);
 player.bindSettings();
 const volume=$('musicVolume');volume.value='37';volume.emit('input');assert.equal(first.volume,.37);
 rejectPlay=true;await pick('pending.mp3');assert.equal(live.has(url),false);
 const reject=rejectPlay;rejectPlay=false;
 const current=await pick('테스트.mp3');
 reject(new Error('stale playback'));await tick();
 assert.equal(live.size,1);assert.equal(live.get(current.src).name,'테스트.mp3');
 assert.equal(current.paused,false);assert.equal(current.volume,.37);
 assert.equal(players.filter(p=>!p.paused).length,1);
 current.error={code:4};current.emit('error');await tick();
 rejectPlay='blocked';
 const recovered=await pick('new.mp3');assert.equal(recovered.paused,true);assert.equal(live.size,1);
 rejectPlay=false;$('localSwitch').click();await tick();assert.equal(recovered.paused,false);
 $('localClear').click();await tick();
 assert.equal(live.size,0);assert.equal(recovered.paused,true);assert.ok(!recovered.src);
 const last=await pick('last.mp3');assert.equal(last.paused,false);
 window.emit('pagehide',{persisted:false});await tick();
 assert.equal(live.size,0);assert.equal(last.paused,true);assert.ok(!last.src);
 assert.deepEqual(external,[]);
 console.log('PASS local audio: pick, cancel, loop, pause/resume, volume, stale playback, blocked-play recovery, clear/pagehide cleanup, no persistence or upload')
})().catch(e=>{console.error(e);process.exitCode=1});
