// Check the built picker with in-memory storage and SOOP-free fixtures.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
const html=readFileSync('dist/index.html','utf8');
assert.ok(gzipSync(html,{level:9}).length<245000);
const script=readFileSync('dist/wak-gomem-ui.js','utf8');
const sample=JSON.parse(readFileSync('isegyeidol/gomem-preview.json'));
const first=sample.people[0],date='2026-12-25';
first.rows.push({type:'plan',id:'1',at:date+' 10:00',title:'예정 제외'},
 {type:'live',id:'2',at:date+' 15:00',seen:date+' 16:00',title:'생방송',active:true});
const nodes={},el=id=>nodes[id]??={value:'',hidden:false,showModal(){this.open=true},close(){this.open=false}};
let saved,loads=0,now=Date.parse(date+'T16:01:00+09:00');
const context={el,document:{createElement:()=>({}),head:{append(){}},addEventListener(){}},
 localStorage:{getItem:()=>saved,setItem:(k,v)=>{saved=v}},window:{addEventListener(){}},nav:null,
 AbortSignal,Date:class extends Date{static now(){return now}},setTimeout(){},clearTimeout(){},setInterval(){},
 fetch:async()=>{loads++;return {ok:true,json:async()=>sample}},safe:x=>x,homeMode:false,indexMode:true};
const mount=runInNewContext(script.replace('export async function mount','async function mount')+';mount',context);
const picker=await mount();
picker.open();
assert.equal(loads,0);
const toggle=(key,checked)=>el('gm-'+key).onchange({target:{checked}});
toggle('classic',true);toggle('academy',true);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(loads,1);
assert.equal(el('gomemNames').innerHTML.match(/data-gid=/g).length,36);
el('gomemApply').onclick();
assert.match(picker.agenda(date),/play.sooplive.com/);
assert.doesNotMatch(picker.agenda(date),/예정 제외/);
picker.open();
toggle('only',true);
el('gomemApply').onclick();assert.equal(el('gomemSettings').open,true);
el('gomemNames').onclick({target:{closest:()=>({dataset:{gid:first.id},setAttribute(){},textContent:first.name})}});
el('gomemApply').onclick();
assert.match(picker.agenda(date),/고멤 방송 · 1명/);
now+=66*60000;
assert.match(picker.agenda(date),/play.sooplive.com/);
now+=8*60000-1;
assert.match(picker.agenda(date),/play.sooplive.com/);
now++;
const restored=await mount();await new Promise(resolve=>setImmediate(resolve));
assert.doesNotMatch(restored.agenda(date),/play.sooplive.com/);
assert.match(restored.agenda(date),/216340687/);
restored.open();toggle('classic',false);toggle('academy',false);el('gomemApply').onclick();
assert.equal(restored.agenda(date),'');
assert.equal(el('gomemBar').hidden,true);
console.log('PASS initial budget, no default fetch, 36 choices, live expiry, favorite persistence, opt-out');
