// Run after node build.mjs. Compare an open tab with a new tab on the same published page.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const page=readFileSync('dist/index.html','utf8'),id='216314027';
const block=name=>new RegExp('(<script [^>]*id="'+name+'"[^>]*>)(.*?)(</script>)','s');
const read=name=>JSON.parse(page.match(block(name))[2]);
function snapshot(version,data){
 let html=page.replace(/ data-page="\w+"/,' data-page="'+version+'"');
 for(const [name,value] of Object.entries(data))html=html.replace(block(name),(_,a,b,c)=>a+JSON.stringify(value).replaceAll('<','\\u003c')+c);
 return html
}
// Reproduce the four imports from 724ab73. Optional pair of historical snapshots for the original transition.
const added=new Set([id,'216332281','216338885','216350147']);
const after={vodData:read('vodData'),guestData:read('guestData'),syncData:read('syncData')};
const before={...after,vodData:after.vodData.filter(r=>!added.has(r[1])),guestData:{...after.guestData},
 syncData:{...after.syncData,vodUpdated:'2026-12-25 10:25',vodChecked:'2026-12-25 17:25'}};
delete before.guestData[id];
const [a,b]=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):[before,after];
assert.equal(b.vodData.length-a.vodData.length,4);
// Corrections must stay newer than the published data as the calendar keeps updating.
const later=minutes=>new Date(Date.parse(b.syncData.vodChecked.replace(' ','T')+':00Z')+minutes*60000).toISOString().slice(0,16).replace('T',' ');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 for(const width of [390,1440]){
  const errors=[],ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  let version='before',body=snapshot(version,a),requests=0;
  await ctx.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.host!=='refresh.test')return r.abort();
   if(url.pathname==='/page.txt')return r.fulfill({body:version});
   if(url.pathname==='/'){requests++;return r.fulfill({body,contentType:'text/html'})}
   if(/^\/(waktaverse-archive|chapters\/\d+)\.json$/.test(url.pathname))return r.fulfill({path:'dist'+url.pathname});
   return r.abort()
  });
  const open=async()=>{
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
   await p.clock.install({time:new Date(Math.max(Date.parse('2026-12-27T00:01:00+09:00'),...[read('notices').liveChecked,read('notices').checked,after.syncData.reviewUpdated].filter(Boolean).map(x=>Date.parse(x.replace(' ','T')+':00+09:00'))))});
   await p.goto('https://refresh.test/#day=2026-12-25');
   await p.evaluate(()=>switchView(true));await p.waitForFunction(()=>archiveReady);
   return p
  };
  const query=async(p,q)=>p.evaluate(q=>{el('keyword').value=q;switchView(true)},q);
  const joint=p=>p.evaluate(()=>{switchView(false,true);el('keyword').value='릴파 비챤';jointMonth='2026-12';renderJoint()});
  const links=p=>p.locator('#jointRows a[href$="/'+id+'"]').count();
  const state=p=>p.evaluate(id=>({
   cast:guestData[id],rows:videos.filter(v=>v.originalId===id).length,
   ids:replayJoints().filter(x=>x.views.some(v=>v.id===id)).map(x=>x.people),
   archive:historyRows.map(r=>r[1]).filter(k=>guestData[k]).sort(),
   updated:syncMeta.vodUpdated,checked:syncMeta.vodChecked
  }),id);
  const publish=(v,data)=>{version=v;body=snapshot(v,data)};
  const refresh=async(p,failed=false)=>{
   await p.evaluate(()=>refreshCalendar());
   assert.equal(await p.isVisible('#syncError'),failed);
  };
  const old=await open();
  if(width===390)await joint(old);else await query(old,id);
  const first=await state(old);assert.equal(first.rows,0);assert.ok(first.archive.length);
  publish('after',b);
  const downloads=requests;
  await old.clock.fastForward(300001);
  await old.waitForFunction(()=>!refreshing&&pageVersion==='after');
  assert.equal(requests,downloads+1);
  const next=await state(old);
  assert.deepEqual(next.cast,[6,'2026-12-25',[3],[3],[3]]);
  assert.equal(next.rows,1);assert.deepEqual(next.archive,first.archive);
  if(width===390)assert.equal(await links(old),1);
  else assert.deepEqual(await old.evaluate(()=>hits.map(v=>v.id)),[id]);
  const fresh=await open();assert.deepEqual(next,await state(fresh));
  for(const p of [old,fresh]){
   await p.evaluate(()=>switchView(false));
   const cards=p.locator('#agendaBody .entry',{hasText:'베란다즈 현실 합방'});
   assert.equal(await cards.count(),1);
    assert.deepEqual(await cards.locator('.meta .name b').allTextContents(),['비챤','릴파']);
    assert.deepEqual(await cards.locator('.splitBar span').evaluateAll(els=>els.map(e=>e.dataset.owner)),['6','3']);
   await cards.click();await p.waitForSelector('#detail[open]');
   assert.equal(await p.locator('#detail a[href$="/'+id+'"]').count(),1);
   const source=b.notices||read('notices');
   const post=source.entries.find(n=>n.date==='2026-12-25'&&n.title==='베란다즈 현실 합방').post;
   assert.equal(await p.locator('#detail a[href$="/'+post+'"]').count(),1);
   await p.keyboard.press('Escape');await p.waitForSelector('#detail',{state:'hidden'});
   await joint(p);assert.equal(await links(p),1);
    const card=p.locator('#jointRows article').filter({hasText:'베란다즈 현실 합방'});
    assert.deepEqual(await card.locator('.jointBody p span').allTextContents(),['비챤','릴파']);
   await query(p,id);assert.deepEqual(await p.evaluate(()=>hits.map(v=>v.id)),[id])
  }
  const count=requests;await refresh(old);assert.equal(requests,count);
  // Only the guest evidence changes. A prior archive load must survive replacement and removal.
  const correction={...b,guestData:{...b.guestData,[id]:[6,'2026-12-25',[3],[5],[3]]},
   syncData:{...b.syncData,vodChecked:later(1)}};
  await query(old,'고세구 '+id);assert.equal(await old.evaluate(()=>hits.length),0);
  publish('correction',correction);await refresh(old);
  assert.deepEqual(await old.evaluate(()=>hits.map(v=>v.id)),[id]);
  const corrected=await state(old);assert.deepEqual(corrected.archive,first.archive);
  publish('stale',b);await refresh(old);assert.deepEqual(await state(old),corrected);
  publish('partial',{...a,syncData:correction.syncData});await refresh(old);
  assert.deepEqual(await state(old),corrected);
  // An indexing failure after reading a valid cast must not publish that cast.
  publish('duplicate',{...b,vodData:[...b.vodData,b.vodData[0]],
   syncData:{...b.syncData,vodUpdated:later(2),vodChecked:later(2)}});
  await refresh(old,true);assert.deepEqual(await state(old),corrected);
  for(const bad of [null,[],{[id]:[6,'2026-12-25',[9],[],[]]},{[id]:[3,'2026-12-25',[],[5],[]]}]){
   publish('bad',{...b,guestData:bad,syncData:{...b.syncData,vodChecked:later(2)}});
   await refresh(old,true);assert.deepEqual(await state(old),corrected)
  }
  const removed={...correction.guestData};delete removed[id];
  publish('fixed',{...b,guestData:removed,syncData:{...b.syncData,vodChecked:later(3)}});
  await refresh(old);assert.equal(await old.evaluate(()=>hits.length),0);
  const last=await state(old);assert.equal(last.cast,undefined);assert.deepEqual(last.archive,first.archive);
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS open and new tabs, search, joint archive, correction, stale and invalid data',width);
 }
}finally{await browser.close()}
