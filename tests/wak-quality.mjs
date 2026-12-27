// node build.mjs && node tests/wak-quality.mjs. All requests are served locally or blocked.
import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {load,report,render,compareScene,timeline,transition,projectStatus} from '../tools/wak-quality.mjs';
import quality from '../isegyeidol/wak-quality.js';
import {call} from '../tools/wak-inbox/test.mjs';

const base=load(),data=report([],base);
assert.deepEqual(JSON.parse(readFileSync('dist/wak-public-lengths.json','utf8')),
 Object.fromEntries(base.rows.map(([,id,,,length])=>[id,length])));
assert.equal(data.channels.length,7);
assert.equal(data.channels.reduce((n,c)=>n+c.unlinked,0),data.coverage.filter(v=>!v.linked).length);
assert.equal(data.sample.length,19);
assert.equal(data.sample.filter(v=>v.native.stored===0).length,19);
assert.equal(data.sample.filter(v=>v.comment.stored===0).length,13);
assert.ok(data.sample.slice(0,13).every(v=>v.comment.status==='unknown'));
assert.equal(new Set(data.sample.map(r=>r.id)).size,data.sample.length);
assert.ok(data.scenes.some(v=>v.id==='205691077'&&v.second===13080&&v.state==='hold'));
assert.ok(data.scenes.some(v=>v.id==='205701589'&&v.second===1701&&v.state==='seen'));
assert.equal(data.readings.filter(r=>r.state==='seen').length,22);
assert.ok(!quality.hold('205691077',13079)&&quality.hold('205691077',13080));
assert.deepEqual(data.scenes.filter(v=>v.sync==='matched').map(v=>[v.id,v.second,v.offset]),[
 ['145456753',25487,0],['145454005',26032,-4],['205712919',4550,0],['205701589',1701,-2]
]);
assert.equal(data.scenes.find(v=>v.id==='145466543'&&v.second===14194).sync,'unknown');
for(const group of quality.approvedGroups){
 assert.deepEqual(compareScene({...group,points:group.points.map((p,i)=>i?p:{...p,length:'1:00:00'})},base),[]);
 assert.deepEqual(compareScene({...group,clock:'00:00:00'},base),[])
}
assert.ok(!data.scenes.some(v=>v.day==='2026-12-24'&&['216231375','216218169'].includes(v.id)));
const old=data.sample[0],at='2026-12-27 12:10',after='2026-12-27 12:15';
const nativeCheck={id:old.id,person:old.person,posted:old.posted,length:old.length,checked:at,status:'found',count:3};
const nativeReport=report([{chapters:{checks:[nativeCheck,nativeCheck]}}],base);
assert.equal(nativeReport.coverage.find(x=>x.id===old.id).native.count,3);
assert.equal(nativeReport.log.filter(x=>x.id===old.id&&x.source==='native').length,1);
// Real PR runs 51999536519 and 52000336636, Dec 27 KST. Only public counts are used.
const variations=[['216332281',2,15],['216314027',13,0],['216210049',0,9],['216350147',3,3]];
const observedAt=['2026-12-27 04:50','2026-12-27 04:57'];
const snapshots=observedAt.map((checked,i)=>({chapters:{checks:variations.map(([id,a,b])=>{
 const [person,,posted,,length]=base.byId.get(id),count=i?b:a;
 return {person,id,posted,length,checked,status:count?'found':'empty',count}
})}}));
const checkedAgain=report([snapshots[1],snapshots[0],snapshots[1]],base);
const differences=checkedAgain.coverage.filter(v=>v.native.difference);
assert.equal(differences.length,3);
for(const [id,before,after] of variations.slice(0,3)){
 assert.deepEqual(differences.find(v=>v.id===id).native.difference,{from:observedAt[0],before,to:observedAt[1],after})
}
assert.ok(render(checkedAgain).includes('숲 구간 수 변경 3건'));
const failedCheck={...nativeCheck,checked:after,status:'failed',count:0};
assert.equal(report([{chapters:{checks:[failedCheck,nativeCheck]}}],base).sample[0].native.difference,undefined);
const conflict={...nativeCheck,status:'empty',count:0};
assert.equal(report([{chapters:{checks:[{...nativeCheck,checked:after},nativeCheck,conflict]}}],base).sample[0].native.difference,undefined);
const raw={...old,checked:at,response:{result:1,data_type:'BJ',data_cnt:1,data:[{time_sec:245,time_stamp:'04:05',title:'NOT_PUBLIC'}],data_ai:[]}};
const collection={native:[raw,{...raw,...data.sample[1],response:{...raw.response,data_cnt:0,data:[]}},
 {...raw,...data.sample[2],response:{result:0}},{...raw,...data.sample[3],length:'01:10'}],
 chapters:{checked:at,records:[{...old,checked:at,sections:[]}],failed:[data.sample[1].id+' NOT_PUBLIC']},
 live:{checked:at,stations:['failed',null,null,null,null,null,null]},
 vods:{checked:at,rows:[],failed:['릴파 NOT_PUBLIC'],skipped:['3/101 auth 9']},
 events:[{person:3,source:'vod',at,state:'missing',id:'203'},{person:3,source:'review',at,state:'ended',id:'204'}]};
const observed=report([collection,collection,{live:{checked:after,stations:[null,null,null,null,null,null,null]}}],base);
assert.equal(observed.sample.length,data.sample.length);
assert.deepEqual(observed.sample.slice(0,4).map(v=>v.native.status),['found','empty','failed','changed']);
assert.equal(observed.sample[0].comment.status,'empty');
assert.equal(observed.sample[1].comment.status,'failed');
assert.equal(observed.channels[0].counts.recovered,1);
const reversed=report([{native:[{...raw,checked:after}]},{native:[{...raw,failed:true}]}],base);
assert.equal(reversed.sample[0].native.status,'found');
assert.equal(reversed.channels[old.person].counts.recovered,1);
for(const state of ['skip','missing','ended','failed'])assert.equal(observed.channels[3].counts[state],1);
assert.ok(!JSON.stringify(observed).includes('NOT_PUBLIC')&&!render(observed).includes('NOT_PUBLIC'));
assert.equal(timeline([{person:0,at,state:'failed',source:'live'},{person:0,at:after,state:'ok',source:'vod'}]).filter(x=>x.recoveredFrom).length,0);
const p=(id,second,delta)=>({...data.coverage.find(v=>v.id===id),second,first:second+delta,marker:'synthetic-frame'});
const first={...p('216110589',1316,3),reference:true},second=p('216122931',5220,18);
const check=(other=second,clock='20:18:56')=>compareScene({day:'2026-12-23',clock,points:[first,other]},base);
assert.deepEqual(check().map(r=>r.state),['matched','matched']);
assert.deepEqual(check({...second,first:5239}).map(r=>r.state),['matched','hold']);
assert.equal(check({...second,first:5207})[1].state,'hold');
assert.equal(check({...second,different:true})[1].state,'hold');
assert.deepEqual(check({...second,marker:''}).map(r=>r.state),['unknown','unknown']);
assert.deepEqual(check({...second,length:'8:22:22'}),[]);
assert.deepEqual(check(second,'20:18:57'),[]);
const reviewBefore=base.byId.get(first.id);
base.byId.set(first.id,[...reviewBefore.slice(0,4),'5:27:12',0]);
assert.ok(report([],base).readings.some(v=>v.person===2&&v.state==='changed'&&!v.id));
base.byId.set(first.id,reviewBefore);
console.log('PASS 19-item window, source evidence, retries, 15-second boundary, re-review and operations log');

const receipt=crypto.randomUUID(),description='MOCK_ONLY';
const ack=await call({receipt,description,kind:'chapter',day:'2026-12-23',video:first.id,member:'징버거',point:'21:00'});
assert.equal(ack.status,201);
const {handle}=(await call({receipt},'/status')).data;
assert.ok(handle&&handle!==receipt);
const target={id:first.id,second:1316,length:first.length,privateMemo:'DO_NOT_PUBLISH'};
const review=transition(null,'review',{original:{id:first.id,second:1260,description,receipt}});
const fix=transition(review,'fixing',{target},base.byId);
const recheck=(patch={})=>transition(fix,'verified',{observed:{...target,second:1318,public:true,sameScene:true,...patch}},base.byId);
assert.throws(()=>transition(review,'verified',{target},base.byId));
for(const patch of [{id:'123'},{public:false},{sameScene:false},{second:1332},{length:'04:00'}])assert.throws(()=>recheck(patch));
const corrected=recheck(),firstStatus=projectStatus({},handle,review,base.byId);
const secondStatus=projectStatus(firstStatus,handle,fix,base.byId);
const ledger=projectStatus(secondStatus,handle,corrected,base.byId);
assert.throws(()=>projectStatus(firstStatus,handle,corrected,base.byId));
assert.throws(()=>projectStatus(secondStatus,handle,{state:'verified',result:{...target,id:'123'}},base.byId));
assert.deepEqual(Object.keys(ledger._results[handle]).sort(),['id','length','second']);
assert.equal(ledger[handle],'verified');
// An older replay can change between two unrelated operations. Never let its
// obsolete result block a new report or erase a different valid link.
const prior=crypto.randomUUID(),next=crypto.randomUUID();
const priorResult={id:'205712919',second:4550,length:'10:49:44'};
const history={...ledger,[prior]:'verified',_results:{...ledger._results,[prior]:priorResult}};
assert.deepEqual(projectStatus(history,next,review,base.byId),{...history,[next]:'review'});
for(const change of ['shortened','removed']){
 const current=new Map(base.byId),id=priorResult.id;
 if(change==='removed')current.delete(id);
 else current.set(id,[...current.get(id).slice(0,4),'10:40:00']);
 assert.deepEqual(projectStatus(history,next,review,current),{...ledger,[prior]:'verified',[next]:'review'});
 assert.deepEqual(projectStatus({[prior]:'verified',_results:{[prior]:priorResult}},next,review,current),
  {[prior]:'verified',[next]:'review'});
 assert.throws(()=>projectStatus({[prior]:'fixing'},prior,{state:'verified',result:priorResult},current),/공개 상태/);
 assert.equal(history._results[prior],priorResult)
}
assert.throws(()=>projectStatus(history,next,review),/공개 영상 목록/);
assert.throws(()=>projectStatus(secondStatus,handle,{state:'verified'},base.byId),/공개 상태/);
for(const secret of [receipt,description,target.privateMemo,'1260'])assert.ok(!JSON.stringify(corrected).includes(secret));
assert.equal(quality.resultURL({...target,id:'123?private'}),null);
assert.equal(quality.resultURL({...target,second:quality.seconds(target.length)}),null);
assert.equal(quality.resultURL({...target,id:'205691077',second:13080}),null);
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--disable-gpu']}:{channel:'chrome'});
try{
 const errors=[],page=await browser.newPage({viewport:{width:320,height:760},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&m.text().includes('quality'))errors.push(m.text())});
 page.setDefaultTimeout(14000);
 let lengths='deployed',requests=0;
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  const send=(status,json)=>route.fulfill({status,json,headers:{'Access-Control-Allow-Origin':'*'}});
  if(u.host==='calendar.test'){
   if(u.pathname==='/wak-public-lengths.json'){
    requests++;
    assert.equal(u.search,'');assert.equal(req.headers().referer,undefined);
    if(lengths==='offline')return route.abort();
    if(lengths!=='deployed')return send(200,lengths)
   }
   const file='dist'+(u.pathname==='/'?'/index.html':u.pathname);
   if(existsSync(file))return route.fulfill({path:file})
  }
  if(u.pathname==='/health')return send(200,{ok:true,service:'wak-inbox-v1'});
  if(u.pathname==='/status'){
   const reply=await call(JSON.parse(req.postData()),'/status');
   return send(reply.status,reply.data)
  }
  if(u.host==='raw.githubusercontent.com'&&u.pathname.endsWith('/status.json'))return send(200,ledger);
  return route.abort()
 });
 const root='https://calendar.test/';
 await page.goto(root+'#day=2026-12-23&event=slot%2F2026-12-23%2F5%2Fmain&scene=73136');
 await page.click('.wk-evidence summary');
 assert.match(await page.innerText('.wk-evidence'),/징버거 0:21:56 · 재생 확인/);
 assert.match(await page.innerText('.wk-evidence'),/고세구 1:27:00 · 재생 확인/);
 assert.equal(await page.evaluate(()=>WakQuality.proof('216110589',1317)), '');
 const labels=await page.evaluate(async()=>{
  const v=videos.find(v=>v.id==='216231375'),t=chaptersFor(v)[0][0];
  const w=videos.find(v=>hasPlayer(v));
  const entry=await readPlayer(w),at=entry[4][0]?.[0]??entry[5][0];
  return [WakQuality.proof(v.id,t),WakQuality.proof(w.id,at)]
 });
 assert.equal(labels[0],'댓글 기준');
 assert.match(labels[1],/^숲 (AI )?챕터$/);
 assert.notEqual(await page.evaluate(()=>WakQuality.proof('216110589',1316,{...videos.find(v=>v.id==='216110589'),length:'5:27:12'})), '재생 확인');
 await page.locator('.viewScenes button[aria-pressed=true]').click();
 await page.waitForFunction(()=>!document.querySelector('.wk-evidence'));
 await page.evaluate(()=>{el('detail').close();el('guideBox').showModal()});
 await page.click('.wk-freshness summary');
 assert.match(await page.innerText('.wk-freshness'),/아이네/);
 await page.goto(root+'?older=1#day=2026-08-29');
 await page.locator('#agendaBody .entry',{hasText:'고지전 3'}).first().click();
 await page.locator('.viewScenes button',{hasText:'우왁굳의 시작 인사'}).click();
 await page.waitForSelector('.wk-evidence');
 assert.equal(await page.locator('.viewLinks a[href*="205691077"]').count(),0);
 assert.equal(await page.locator('.viewLinks a[href*="205701589?change_second=1701"]').count(),1);
 assert.match(await page.innerText('.viewLinks'),/시점 확인 중/);
  await page.click('.wk-evidence summary');
  assert.match(await page.innerText('.wk-evidence'),/접속 종료 문구가 뜸 0:28:34 \(2초 빠름\)/);
  await page.evaluate(()=>{videos.find(v=>v.id==='205712919').length='10:49:45';WakKit.refresh()});
  await page.waitForFunction(()=>!document.querySelector('.wk-evidence').textContent.includes('접속 종료 문구'));
 await page.goto(root+'report.html');
 await page.evaluate(()=>document.getElementById('lookup').closest('details').open=true);
 await page.fill('#number',receipt);
 await page.click('#lookup button');
 await page.waitForSelector('#lookupResult a');
 assert.equal(await page.getAttribute('#lookupResult a','href'),quality.resultURL(target));
 for(lengths of [{[target.id]:'5:27:12'},{},'offline']){
  await page.click('#lookup button');
  await page.waitForFunction(()=>!document.querySelector('#lookup button').disabled);
  assert.equal(await page.innerText('#lookupResult'),'수정 완료 · 공개판 확인');
  assert.equal(await page.locator('#lookupResult a').count(),0);
 }
 assert.equal(requests,4);
 ledger[handle]='fixing';await page.click('#lookup button');
 await page.waitForFunction(()=>document.getElementById('lookupResult').textContent==='수정 중');
 assert.equal(await page.locator('#lookupResult a').count(),0);
 assert.equal(requests,4);
 assert.deepEqual(errors,[]);
 console.log('PASS verified readings, held point and guide at 320px, mock receipt through verified-only result URL');
}finally{await browser.close()}
