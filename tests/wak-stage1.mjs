// Run node build.mjs first. Execute the shipped calendar logic with a small DOM test double.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync(f,'utf8');
const original=read('dist/index.html'), archive=read('dist/waktaverse-history.json');
const updateBlock=(page,id,data)=>page.replace(new RegExp('(<script [^>]*id="'+id+'"[^>]*>).*?(</script>)'),(_,start,end)=>start+JSON.stringify(data)+end);
const fixtureNotices={checked:'2026-12-20 03:03',liveChecked:'2026-12-20 03:03',target:'2026-12-19',live:[],
 entries:[{member:1,date:'2026-12-20',time:'19:30',source:'soop',post:'42',kind:'방송',title:'demo'},
          {member:2,date:'2026-12-20',time:'',source:'fm',post:'43',kind:'방송',title:'unverified'}]};
const html=updateBlock(updateBlock(updateBlock(original,'notices',fixtureNotices),'syncData',
 {reviewUpdated:null,vodChecked:null,vodUpdated:null}),'reviewData',{vod:{},sources:{},archiveLocked:0});
const elements=new Map();
function get(id) {
 if(!elements.has(id)){
  assert.ok(html.includes('id="'+id+'"'),id);
  elements.set(id,{dataset:{},style:{setProperty(){}},value:'',innerHTML:'',textContent:'',selectedIndex:0,
   setAttribute(){},addEventListener(){},scrollIntoView(){},classList:{toggle(){}},
   showModal(){this.open=true},close(){this.open=false},querySelector(){return false}
  });
 }
 return elements.get(id);
}
for(const [,tag,id,body] of html.matchAll(/<script ([^>]*id="([^"]+)"[^>]*)>([\s\S]*?)<\/script>/g)){
 get(id).textContent=body;
 for(const [,k,v] of tag.matchAll(/data-([a-z-]+)="([^"]+)"/g))
  get(id).dataset[k.replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=v;
}
let now=Date.parse('2026-12-20T03:05:00+09:00');
class Clock extends Date{ static now(){return now} }
const ctx=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[],addEventListener(){}},
 window:{addEventListener(){}},innerWidth:390,location:{protocol:'https:'},Date:Clock,
 URL,AbortController,AbortSignal,setTimeout,clearTimeout,setInterval(){},fetch:async()=>({ok:true,text:async()=>archive}),html});
const run=js=>vm.runInContext(js,ctx);
run(html.split('<script>').at(-1).split('</script>')[0]);
run('reconcile(html)');
assert.ok(get('grid').innerHTML.includes('2026')||get('title').textContent.includes('년'));
assert.ok(run("records.some(r=>r.title==='demo')&&!records.some(r=>r.title==='unverified')"));
assert.ok(run('records.every((r,i)=>r.id===i&&!r.links.some(l=>/^\\d+$/.test(l)))'));
assert.ok(!html.includes('조회순')&&!html.includes('조회수'));
assert.ok([...JSON.parse(get('vodData').textContent),...JSON.parse(archive)].every(r=>r[7]===null));
const expected=run('recentRows.length+archiveCount');
assert.ok(run("validDate(archiveBefore)&&archiveCount>0"));
run('switchView(true)');
await run('archivePending');
assert.equal(run('videos.length'),expected);
assert.equal(run('hits.length'),expected);
assert.doesNotMatch(get('results').innerHTML,/조회 /);
// Confirm that verified viewpoints are tied to the schedule and remain public.
run("el('category').selectedIndex=1;searchArchive()");
assert.ok(run('hits.length>0&&hits.every(v=>!v.locked&&viewIndex().has(v.originalId))'));
assert.match(get('results').innerHTML,/시점 선택/);
run("const eventRow=records.find(r=>r.title==='하이퍼드 푸키몬 서버 오픈'&&r.key==='2026-12-13');show(eventRow.id)");
assert.match(get('content').innerHTML,/징버거 1부/);
assert.match(get('content').innerHTML,/징버거 2부/);
assert.equal((get('content').innerHTML.match(/player\/215249199/g)||[]).length,1);
assert.ok(run("!perspectives({...eventRow,cancelled:true}).length&&!perspectives({...eventRow,title:'다른 일정'}).length"));
assert.ok(run("!perspectives({...eventRow,links:['v215249199','v215270537']}).length"));
assert.ok(run("!perspectives({...eventRow,members:[names[2]],participants:[names[2]]}).length"));
run("el('detail').close();const viewSample=videos.find(v=>v.originalId==='215249199')");
for(const patch of [{status:'private'},{status:'deleted'},{locked:1},{id:'99999999'}]){
 run('review.vod[viewSample.originalId]='+JSON.stringify(patch)+';searchArchive();show(eventRow.id)');
 assert.ok(run("!hits.includes(viewSample)"));
 assert.doesNotMatch(get('content').innerHTML,/player\/(215249199|99999999)"/);
 run("delete review.vod[viewSample.originalId];el('detail').close()");
}
run("clearSearch();el('series').selectedIndex=1;searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>/마법\\s*학교/.test(v.title))"));
run("el('series').selectedIndex=2;el('category').selectedIndex=2;searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>v.game==='마인크래프트'&&v.title.includes('하이퍼드'))"));
run("clearSearch()");
assert.ok(run("!el('category').selectedIndex&&!el('series').selectedIndex"));
run("selectMember(2);el('keyword').value='아이네';searchArchive()");
assert.ok(run("hits.length>0&&hits.every(v=>v.owner==='아이네')"));
assert.doesNotMatch(get('resultTop').innerHTML,/\d+편/);
run('clearSearch();switchView(false)');
assert.ok(run('validDate("2028-02-29")&&!validDate("2027-02-29")'));
assert.equal(run("buildRecords({entries:[],live:[]},today,'2027-01-01 1200 방송 3 확인|slilpa0309/123||1')[0].key"),'2027-01-01');
assert.throws(()=>run("buildRecords({entries:[],live:[]},today,'2027-02-29 1200 방송 3 확인|slilpa0309/123||1')"));
run("date=toDay('2026-12-31');move(1)");
assert.equal(run('ymd(date)'),'2027-01-31');
run('move(1)');assert.equal(run('ymd(date)'),'2027-02-28');
run(`const sample={date:'2026-12-19',member:0,id:'183',active:true,title:'test',seen:'2026-12-20 03:03'};
 const fixture={entries:[],live:[sample]};
 const demo=buildRecords(fixture,today);
 const row=demo.find(r=>r.live);
 records=demo;currentLive=liveNow();show(row.id)`);
assert.match(get('content').innerHTML,/play\.sooplive/);
run("showAir()");
assert.match(get('airLabel').innerHTML,/LIVE/);
assert.doesNotMatch(get('airLabel').innerHTML,/\d+명/);
assert.match(get('airList').innerHTML,/play\.sooplive\.com\/ecvhao\/183/);
assert.match(get('airList').innerHTML,/새 창/);
assert.ok(run("visibleOn(row,'2026-12-20')&&row.key==='2026-12-19'"));
now=Date.parse('2026-12-20T04:08:00+09:00');
run('tick();show(row.id)');
assert.equal(get('airList').innerHTML,'');
assert.doesNotMatch(get('content').innerHTML,/play\.sooplive/);
run("sample.active=false;show(row.id);records=buildRecords(notices,today);redraw(false,false)");
assert.doesNotMatch(get('content').innerHTML,/play\.sooplive/);
run(`function change(id,value){
 const block=el(id).textContent;
 return html.replace(block,()=>JSON.stringify(value))
}
const key=recentRows[0][1];
const modified=change('syncData',{...syncMeta,reviewUpdated:'2026-12-20 04:00'}).replace(el('reviewData').textContent,()=>JSON.stringify({...review,vod:{...review.vod,[key]:{status:'private'}}}));
reconcile(modified)`);
assert.ok(run('videos.every(v=>v.originalId!==key)&&records.every(r=>!r.links.includes("v"+key))'));
assert.match(get('sourceNote').textContent,/정정 반영/);
run("reconcile(html)");
assert.ok(run('videos.every(v=>v.originalId!==key)'));
run("const save=records;const oldVideos=videos");
assert.throws(()=>run("reconcile(change('notices',{...notices,entries:[{}]}))"));
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 12:00'}))"));
assert.throws(()=>run("reconcile(change('notices',{...notices,checked:'2026-12-20 04:01',entries:[]}))"));
assert.ok(run('save===records&&oldVideos===videos'));
assert.ok(run(`(()=>{
 const original=[...recentRows[0]];original[8]='2026-11-23';
 const patch={vod:{[original[1]]:{id:'99999999999',posted:'2026-12-20'}},sources:{}};
 const revised=indexVideos([original],[],records,patch);
 return revised.videos[0].id==='99999999999'&&revised.videos[0].key===(original[8]||original[2]);
})()`));
assert.ok(run(`(()=>{
 const r=historyRows.at(-1);
 const patch={vod:{[r[1]]:{status:'deleted'}},sources:{}};
 return indexVideos([], [r],records,patch).videos.length===0;
})()`));
assert.throws(()=>run("indexVideos([recentRows[0]],[recentRows[0]],records,review)"));
assert.ok(run('save===records&&oldVideos===videos'));

now=Date.parse('2026-12-31T23:59:59+09:00');
run('tick();pick(+today)');
now+=1000;run('tick()');
assert.equal(run('ymd(today)'),'2027-01-01');
assert.equal(run('ymd(date)'),'2027-01-01');
assert.ok(run('records.filter(r=>r.key.startsWith("2026-12")).length>0'));
console.log('PASS',expected,'rows, rollovers, live expiry, source filters, archive, withdrawal, stale and invalid updates');
