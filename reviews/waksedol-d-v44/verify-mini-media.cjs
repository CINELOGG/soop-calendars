'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(__dirname+'/dist/'+name,'utf8');
const controls=new Map(),players=[],urls=new Map(),external=[];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
class Element extends EventTarget{
 constructor(id=''){
  super();this.id=id;this.style={setProperty(){}};this.dataset={};this.children=[];
  const classes=new Set();
  this.classList={contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),
   toggle(k,on=!classes.has(k)){if(on)classes.add(k);else classes.delete(k);return on}}
 }
 setAttribute(name,value){this[name]=String(value);if(name==='playsinline')this.playsInline=true}
 getAttribute(name){return this[name]??null}
 removeAttribute(name){delete this[name]}
 append(...nodes){for(const node of nodes){node.remove();this.children.push(node);node.parentNode=this}}
 appendChild(node){this.append(node);return node}
 replaceChildren(...nodes){for(const child of [...this.children])child.remove();this.append(...nodes)}
 remove(){if(this.parentNode){const a=this.parentNode.children;a.splice(a.indexOf(this),1);this.parentNode=null}}
 blur(){}
 emit(type,data){
  const event=Object.assign(new Event(type),data);
  this.dispatchEvent(event);this['on'+type]?.(event)
 }
 click(){this.emit('click')}
}
const $=id=>{if(!controls.has(id))controls.set(id,new Element(id));return controls.get(id)};
let serial=0;
const URL={
 createObjectURL(file){const url='blob:device/'+(++serial);urls.set(url,file);return url},
 revokeObjectURL(url){assert.ok(urls.delete(url),'URL already released')}
};
class Media extends Element{
 paused=true;currentTime=0;duration=60;
 constructor(kind='audio'){super();this.tagName=kind.toUpperCase();players.push(this)}
 play(){
  assert.ok(urls.has(this.src));this.paused=false;this.emit('play');this.emit('playing');
  return Promise.resolve()
 }
 pause(){if(!this.paused){this.paused=true;this.emit('pause')}}
 load(){}
}
const document=new Element(),window=new Element();
document.createElement=type=>type==='video'?new Media('video'):new Element();
const record=(...args)=>external.push(args);
const env={$,document,window,URL,Audio:Media,fetch:record,save:record,navigator:{sendBeacon:record},
 localStorage:{setItem:record},sessionStorage:{setItem:record},indexedDB:{open:record}};
Object.assign(window,env);
const player=vm.runInNewContext(read('local-music.js')+'\n;localMusic',env);
async function pick(id,name,type,size=5000){
 const input=$(id);input.value=name;input.files=name?[{name,type,size}]:[];
 input.emit('change');await tick();assert.equal(input.value,'');
 return players.at(-1)
}
const mini=$('miniMedia'),frame=$('mediaFrame');
(async()=>{
 const html=read('index.html');
 for(const id of ['miniMedia','mediaFrame','miniCollapse','mediaTitle'])assert.ok(html.includes('id="'+id+'"'));
 for(const form of [html,player.settings()]){
  const accept=form.match(/<input[^>]+accept="([^"]+)"/)?.[1];
  assert.ok(accept?.includes('audio/')&&accept.includes('video/'))
 }
 player.bindSettings();
 const first=await pick('localFile','레이스.v1.mp4','video/mp4');
 assert.equal(first.tagName,'VIDEO');assert.equal(first.playsInline,true);assert.equal(first.loop,true);
 assert.ok(frame.children.includes(first));assert.equal(mini.hidden,false);
 assert.equal($('mediaTitle').textContent,'레이스.v1');assert.equal(first.paused,false);
 const source=first.src;
 first.currentTime=21;
 for(const on of [true,false]){
  $('miniCollapse').click();assert.equal(mini.classList.contains('collapsed'),on);
  assert.equal(first.currentTime,21);assert.equal(first.paused,false)
 }
 $('raceMusic').click();assert.equal(first.paused,true);
 $('localSwitch').click();await tick();assert.equal(first.paused,false);assert.equal(first.currentTime,21);
 const volume=$('musicVolume');volume.value='31';volume.emit('input');assert.equal(first.volume,.31);
 await pick('settingsFile','');assert.equal(first.src,source);
 const next=await pick('settingsFile','교체.webm','video/webm');
 assert.notEqual(next,first);assert.equal(next.tagName,'VIDEO');assert.equal(next.volume,.31);
 assert.equal(first.paused,true);assert.equal(urls.has(source),false);
 assert.ok(!frame.children.includes(first)&&frame.children.includes(next));
 first.emit('error');first.emit('pause');await tick();
 assert.equal($('mediaTitle').textContent,'교체');assert.equal(next.paused,false);assert.equal(urls.size,1);
 const audio=await pick('localFile','내 음악.mp3','audio/mpeg');
 assert.equal(audio.tagName,'AUDIO');assert.equal(audio.loop,true);assert.equal(audio.paused,false);
 assert.equal($('mediaTitle').textContent,'내 음악');assert.equal(audio.volume,.31);
 assert.ok(!frame.children.includes(next));assert.equal(next.paused,true);
 $('musicRemove').click();assert.equal(mini.hidden,true);assert.equal(urls.size,0);
 for(const [name,type,size] of [['빈 영상.mp4','video/mp4',0],['문서.txt','text/plain',12]]){
  await pick('localFile',name,type,size);assert.equal(urls.size,0);assert.equal(mini.hidden,true)
 }
 const broken=await pick('settingsFile','오류.mp4','video/mp4');broken.emit('error');await tick();
 assert.equal(urls.size,0);assert.equal(mini.hidden,true);
 await pick('localFile','복구.mp4','video/mp4');$('localClear').click();
 assert.equal(urls.size,0);assert.equal(mini.hidden,true);
 const last=await pick('localFile','마지막.mp4','video/mp4');
 window.emit('pagehide',{persisted:false});assert.equal(last.paused,true);assert.equal(urls.size,0);
 assert.deepEqual(external,[]);
 console.log('PASS device mini player: inline video, audio, titles, collapse, switch, stale events, volume, invalid files, cleanup, no upload/storage')
})().catch(e=>{console.error(e);process.exitCode=1});
