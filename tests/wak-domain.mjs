// Run after node build.mjs. No real browsers, profiles or network requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setImmediate as settle} from 'node:timers/promises';
const read = path => readFileSync('dist/'+path,'utf8');
const old='https://soop-calendars.pages.dev', current='https://wakcalendar.kr';
const html=read('index.html'), script=read('wak-domain.js');
assert.match(html, /<script defer src="\/wak-domain\.js\?v=[0-9a-f]+"><\/script>/);
assert.ok(!read('soop.html').includes('wak-domain.js'));
const report = read('report.html').match(/<script data-wak-report>([\s\S]*?)<\/script>/)[1];
const tail='?src=share#day=2026-12-17&event=joint%2F%ED%95%A9%EB%B0%A9&scene=77640';
async function visit(url,opts={}) {
  const location=new URL(url), moves=[], requests=[], listeners=new Map();
  location.replace=value=>moves.push(value);
  const window={}; window.top=window;
  const link={},backup={},close={},actions=[];
  const notice={
    style:{},setAttribute(){},querySelector:()=>link,querySelectorAll:()=>[backup,close],
    remove(){actions.push('close')}
  };
  const document={
    createElement:()=>notice,
    querySelector:()=>({prepend(){actions.push('notice')}})
  };
  let key=opts.stored;
  runInNewContext(opts.report?report:script,{
    location,window,URL,document,AbortController,setTimeout,clearTimeout,
    openWatch:()=>actions.push('open'),watchChoose:tab=>actions.push(tab),
    localStorage:{getItem(k){if(opts.blocked)throw Error('storage denied');return k===key?'private data':null}},
    addEventListener:(name,fn)=>listeners.set(name,fn),
    fetch:async(url,options)=>{
      requests.push(url);
      assert.equal(options.credentials,'omit');
      assert.equal(options.referrerPolicy,'no-referrer');
      if(opts.offline)throw Error('offline');
      if(opts.action)listeners.get(opts.action)();
      key=opts.concurrent;
      return {ok:true,text:async()=>opts.response??read('page.txt')};
    }
  },{timeout:1000});
  await settle();
  return {moves,requests,actions,link,backup,close};
}
const empty=await visit(old+'/'+tail);
assert.deepEqual(empty.moves,[current+'/'+tail]);
assert.deepEqual(empty.requests,[current+'/page.txt']);
for(const stored of ['wak.watch.v1','wak.calendar.v1.saved','wak.series.pins.v1','wak.alerts.v1','wak.display.v1','wak.view.v1']){
  const user=await visit(old+'/'+tail,{stored});
  assert.deepEqual(user.moves,[]);
  assert.deepEqual(user.requests,[]);
  assert.equal(user.link.href,current+'/'+tail);
  user.backup.onclick();user.close.onclick();
  assert.deepEqual(user.actions,['notice','open','files','close']);
}
for(const opts of [{blocked:true},{concurrent:'wak.watch.v1'},{action:'pointerdown'},{action:'pagehide'},{offline:true},{response:'not a calendar'}])
  assert.deepEqual((await visit(old+'/',opts)).moves,[]);
for(const url of [current+'/',old+'/?stay=1',old+'/soop',old+'/report',old+'/feeds/all.ics','https://12345678.soop-calendars.pages.dev/']){
  const page=await visit(url);
  assert.deepEqual(page.moves,[]);
  assert.deepEqual(page.requests,[]);
}
const path='/report?src=calendar#kind=video&video=215586065';
assert.deepEqual((await visit(current+path,{report:true})).moves,[old+path]);
assert.deepEqual((await visit(old+path,{report:true})).moves,[]);
console.log('PASS safe calendar migration, storage, unavailable target, deep links, opt-out, previews and reports');
