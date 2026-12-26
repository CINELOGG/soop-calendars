// Run after node build.mjs. No live data, browser profile or network is used.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read = name => readFileSync('dist/'+name,'utf8');
const old='https://soop-calendars.pages.dev', current='https://wakcalendar.kr';
const html=read('index.html'), script=html.match(/<script data-wak-switch>([\s\S]*?)<\/script>/)[1];
assert.ok(html.indexOf('data-wak-switch') < html.indexOf('<body>'));
assert.ok(!read('soop.html').includes('wak-domain.js'));
const report=read('report.html').match(/<script data-wak-report>([\s\S]*?)<\/script>/)[1];
const tail='?src=share#day=2026-12-17&event=joint%2F%ED%95%A9%EB%B0%A9&scene=77640';
function visit(url,opts={}) {
  const location=new URL(url), moves=[], actions=[], link={}, backup={}, close={};
  location.replace=value=>moves.push(value);
  const window={};window.top=opts.frame?{}:window;
  const notice={
    style:{},setAttribute(){},querySelector:()=>link,querySelectorAll:()=>[backup,close],
    remove(){actions.push('close')}
  };
  let asset,ready;
  const document={
    createElement:tag=>tag==='script'?{}:notice,
    head:{append:s=>{asset=s.src}},
    readyState:opts.loading?'loading':'interactive',
    addEventListener:(event,fn)=>{if(event==='DOMContentLoaded')ready=fn},
    querySelector:()=>({prepend(){actions.push('notice')}})
  };
  const context={
    location,window,URLSearchParams,document,navigator:{onLine:!opts.offline},
    openWatch:()=>actions.push('open'),watchChoose:tab=>actions.push(tab),
    localStorage:{getItem(k){if(opts.blocked)throw Error('denied');return k===opts.stored?'private':null}}
  };
  runInNewContext(opts.report?report:script,context,{timeout:1000});
  if(asset){
    assert.match(asset,/^\/wak-domain\.js\?v=[0-9a-f]{12}$/);
    runInNewContext(read('wak-domain.js'),context,{timeout:1000});
    if(opts.loading){assert.deepEqual(actions,[]);ready()}
  }
  return {moves,actions,link,backup,close};
}
assert.deepEqual(visit(old+'/'+tail).moves,[current+'/'+tail]);
assert.deepEqual(visit(old+'/index.html#video=215586065').moves,[current+'/#video=215586065']);
for(const stored of ['wak.library.v1','wak.watch.v1','wak.calendar.v1.saved','wak.series.pins.v1','wak.alerts.v1','wak.display.v1','wak.view.v1']){
  const user=visit(old+'/'+tail,{stored,loading:stored==='wak.watch.v1'});
  assert.deepEqual(user.moves,[]);
  assert.equal(user.link.href,current+'/'+tail);
  user.backup.onclick();user.close.onclick();
  assert.deepEqual(user.actions,['notice','open','files','close']);
}
for(const opts of [{blocked:true},{frame:true},{offline:true}])
  assert.deepEqual(visit(old+'/',opts).moves,[]);
for(const url of [current+'/',old+'/?stay=1',old+'/soop',old+'/report',old+'/feeds/all.ics','https://12345678.soop-calendars.pages.dev/']){
  const page=visit(url);
  assert.deepEqual(page.moves,[]);
  assert.deepEqual(page.actions,[]);
}
const path='/report?src=calendar#kind=video&video=215586065';
assert.deepEqual(visit(current+path,{report:true}).moves,[old+path]);
assert.deepEqual(visit(old+path,{report:true}).moves,[]);
console.log('PASS early redirect, preserved storage and links, blocked storage, opt-out, previews and reports');
