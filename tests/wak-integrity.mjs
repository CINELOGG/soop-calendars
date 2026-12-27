// Build first. Exercises the deployed data split, with no outbound requests.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const b=await chromium.launch({channel:'chrome'}),errors=[];
const base=readFileSync('dist/index.html','utf8'),original='215587851';
async function tab(html){
 const p=await b.newPage({timezoneId:'Asia/Seoul',viewport:{width:390,height:844}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(id=>localStorage.setItem('wak.watch.v1',JSON.stringify({
  recent:[id],items:{[id]:{state:'later',note:'keep',point:'04:00:00'}}
 })),original);
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),f='dist'+u.pathname;
  if(u.host!=='wak.test')return r.abort();
  if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  return existsSync(f)?r.fulfill({path:f}):r.abort()
 });
 await p.goto('https://wak.test/');
 await p.evaluate(()=>{loadArchive();for(const year of new Set(viewSets.filter(r=>r[3]===0).map(r=>r[0].slice(0,4))))loadScenes(year)});
 await p.waitForFunction(()=>archiveReady&&[...sceneYears.values()].every(x=>x==='done'));
 return p
}
try{
 const p=await tab(base);
 const result=await p.evaluate(async listUnlinked=>{
  const fail=(message,...args)=>{throw Error([message,...args].join(' '))};
  const rows=[...recentRows,...historyRows],byId=new Map(videos.map(v=>[v.originalId,v]));
  const totals={rows:rows.length,restricted:0,linked:0,unconfirmed:0,missing:0,wrong:0,details:0,
   sets:0,scenes:0,links:0,absent:0,fromStart:0,maxError:0,afterMidnight:0,adult:0,split:0,
   native:0,comments:0,best:0,changedDay:0};
  const direct=new Set(),box=document.createElement('div');
  const expectedPosts=new Map([['216030527',['216120903']],['216121937',['216231375','216218169']],
   ['10683229537',['216110589','216122931']],['216068445',['216110589','216122931']]]);
  const playerIdsIn=el=>[...el.querySelectorAll('a[href^="https://vod.sooplive.com/player/"]')].map(a=>new URL(a.href).pathname.split('/').pop());
  for(const r of records){
   const ids=r.links.filter(l=>/^v\d+$/.test(l)).map(l=>l.slice(1));
   if(!ids.length&&!expectedPosts.has(r.post))continue;
   fillDetail(r.id);
   const rendered=playerIdsIn(el('content'));totals.details++;
   if(expectedPosts.has(r.post)){
    for(const id of expectedPosts.get(r.post))if(!rendered.includes(id))fail('missing notice',r.post,id);
    if(['10683229537','216068445'].includes(r.post)&&!el('content').querySelector('[data-air]'))fail('quiz',r.post);
    expectedPosts.delete(r.post)
   }
   for(const id of ids){
    const v=byId.get(id),patch=videoReview(id);
    if(patch.reason){if(rendered.includes(id))fail('withdrawn',id);continue}
    if(!v||!lineup(r).includes(v.owner))fail('owner',id,r.key);
    if(v.key!==r.key&&!(toDay(v.key)-toDay(r.key)===86400000&&viewSetOf(r)?.[2].some(([m,x])=>m===v.person&&x===id)))fail('day',id,r.key);
    if(publicVideo(v)&&!r.cancelled){
     if(!rendered.includes(id))fail('missing detail',id,r.key);
     direct.add(id)
    }
   }
   for(const id of rendered)if(!ids.some(x=>videoReview(x).id===id))fail('unexpected link',r.key,id)
  }
  if(expectedPosts.size)fail('missing posts',[...expectedPosts.keys()]);
  switchView(true);searchArchive();
  const searched=new Set(hits.map(v=>v.originalId));
  if(searched.size!==videos.length||hits.length!==videos.length)fail('search size');
  for(const [person,id,posted,,, ,,,start] of rows){
   const v=byId.get(String(id));
   if(!v){
    if(!videoReview(id).reason||searched.has(id))fail('absent',id);
    totals.restricted++;continue
   }
   if(!searched.has(v.originalId)||v.person!==person||v.owner!==names[person]||start&&v.key!==start||
    v.id===v.originalId&&v.posted!==posted||!videosOn(toDay(v.key)).includes(v))fail('daily/search',id);
   if(v.posted!==v.key)totals.changedDay++;
   box.innerHTML=clip(v);
   if(box.querySelector('.playRow')?.href!=='https://vod.sooplive.com/player/'+v.id)fail('player',id);
   if(v.locked)totals.restricted++;
   else if(direct.has(v.originalId))totals.linked++;
   else totals.unconfirmed++;
   const native=hasPlayer(v)?await readPlayer(v):null;
   if(native&&!validPlayer(v,native))fail('native metadata',id);
   for(const [type,markup] of [['comments',chapterLinks(v)],['best',sceneLinks(v)],['native',native?renderPlayer(v,native):'']]){
    if(!markup)continue;
    for(const match of markup.matchAll(/href="([^"]+)"/g)){
     const u=new URL(match[1]),s=u.searchParams.get('change_second');
     if(u.origin!=='https://vod.sooplive.com'||u.pathname!=='/player/'+id||!/^\d+$/.test(s)||+s>=watchSeconds(v.length)||!publicVideo(v))fail('chapter',type,id,s);
     totals[type]++
    }
   }
  }
  // Independently integrate the source parts, counting cuts and restricted intervals.
  const points=new Map();
  for(const [day,title,refs,scenes] of viewSets){
   const r=records.find(r=>r.key===day&&r.kind==='합방'&&jointTitle(r)===title);
   if(!r||!scenes?.length)fail('event',day,title);
   const views=perspectives(r);
   if(views.length!==refs.length||views.some((v,i)=>v.id!==refs[i][1]||v.person!==refs[i][0]||!publicVideo(v)))fail('view',day,title);
   if(new Set(views.map(v=>v.person)).size<refs.length)totals.split++;
   totals.sets++;
   const midnight=Date.parse(day+'T00:00:00+09:00')/1000;
   box.innerHTML=perspectiveLinks(views,r);
   const buttons=box.querySelectorAll('button[data-air]');
   if(buttons.length!==scenes.length)fail('buttons',day,title);
   for(const [i,[ts,label]] of scenes.entries()){
    const air=midnight+ts.split(':').reduce((s,n)=>s*60+Number(n),0);
    if(+buttons[i].dataset.air!==air||buttons[i].textContent!==label)fail('button',day,title,label);
    totals.scenes++;if(air>=midnight+86400)totals.afterMidnight++;
    const members=new Set();let age=false;
    const markup=viewLinks(views,air);
    box.innerHTML=markup;
    if(box.children.length!==views.length)fail('link count',day,title);
    for(const [j,v] of views.entries()){
     const link=box.children[j],parts=clockOf(v),duration=watchSeconds(v.length);
     let offset=0,expected=null;
     for(const [at,len,restricted] of parts||[]){
      if(!restricted&&at<=air+5&&at+len>air){expected=Math.floor(offset+Math.max(0,air-at));break}
      offset+=len
     }
     if(expected!==null&&expected>=duration)expected=null;
     if(v.id==='205691077'&&expected===13080){
      if(link.href||!link.textContent.includes('시점 확인 중'))fail('unconfirmed jump',v.id,expected);
      totals.held=(totals.held||0)+1;continue
     }
     if(!link.href){
      if(expected!==null||!link.classList.contains('noView'))fail('missing',v.id,ts,expected);
      totals.absent++;continue
     }
     const url=new URL(link.href),s=url.searchParams.get('change_second');
     if(url.origin!=='https://vod.sooplive.com'||url.pathname!=='/player/'+v.id||!link.textContent.includes(v.owner))fail('wrong link',v.id,ts);
     if(s===null){
      if(expected!==null||!link.textContent.includes('처음부터'))fail('fallback',v.id,ts);
      totals.fromStart++;continue
     }
     if(!/^\d+$/.test(s)||+s!==expected||+s>=duration||members.has(v.person))fail('seconds',v.id,s,expected);
     const error=Math.abs(airAt(parts,+s)-air);
     if(!Number.isFinite(error)||error>5)fail('clock',v.id,s,error);
     totals.maxError=Math.max(totals.maxError,error);
     if(parts.some(([at,,flag])=>flag&&at<=air))age=true;
     members.add(v.person);totals.links++;points.set(v.id+':'+s,label)
    }
    if(members.size<2){
     if(members.size!==1||!box.textContent.includes('시점 확인 중')||!box.querySelector('a[href$="/205701589?change_second=1701"]'))fail('not enough perspectives',day,title,ts)
    }
    if(age)totals.adult++
   }
  }
  for(const key of ['215586065:7600','215576469:10415','215607133:8381'])if(!/41번째 문제 · Q\.28/.test(points.get(key)))fail('quiz number',key);
  for(const [s,label] of [[4564,'10번째 문제 · Q.10'],[5531,'20번째 문제 · Q.42'],[6338,'30번째 문제 · Q.2']])
   if(points.get('215586065:'+s)!==label)fail('quiz order',s);
  if(points.has('125853891:926'))fail('autoplay at end');
  if(points.get('216110589:1316')!==points.get('216122931:5220')||!points.has('216110589:1316'))fail('recent quiz');
  // A same-day candidate is not proof of a missing replay. Never attach these automatically.
  if(listUnlinked){
   const byDay=new Map(),pairs=[];
   for(const r of records){
    if(r.cancelled)continue;
    if(!byDay.has(r.key))byDay.set(r.key,[]);
    byDay.get(r.key).push(r)
   }
   for(const v of videos){
    if(v.locked||direct.has(v.originalId))continue;
    for(const r of byDay.get(v.key)||[]){
     if(!lineup(r).includes(v.owner))continue;
     if(r.links.some(l=>/^v\d+$/.test(l)&&byId.get(l.slice(1))?.owner===v.owner))continue;
     pairs.push({day:v.key,owner:v.owner,video:v.originalId,event:r.id,title:r.title})
    }
   }
   totals.unlinkedPairs=pairs.sort((a,b)=>a.day.localeCompare(b.day))
  }
  return totals
 },process.argv.includes('--unlinked'));
 assert.equal(result.linked+result.restricted+result.unconfirmed+result.missing+result.wrong,result.rows);
 if(result.unlinkedPairs){
  const {unlinkedPairs,...totals}=result;
  console.log(totals);
  console.log(JSON.stringify(unlinkedPairs))
 }else console.log(result);
 // Old tabs get an HTML refresh. New tabs start with the same reviewed data.
 const replace=(html,id,fn)=>html.replace(new RegExp('(<script [^>]*id="'+id+'"[^>]*>)([\\s\\S]*?)(</script>)'),
  (_,prefix,value,end)=>prefix+JSON.stringify(fn(JSON.parse(value)))+end);
 // A live-only commit can arrive well after the last replay correction.
 const stamp=await p.evaluate(()=>[syncMeta.reviewUpdated,syncMeta.vodChecked,syncMeta.vodUpdated,notices.liveChecked,notices.checked].filter(Boolean).sort().at(-1));
 const start=Date.parse(stamp.replace(' ','T')+':00+09:00');
 await p.clock.setFixedTime(new Date(start+600000));
 const inspect=page=>page.evaluate(async id=>{
  const v=videos.find(v=>v.originalId===id);
  const record=records.find(r=>r.key==='2026-12-17'&&r.title.includes('5주년')&&perspectives(r).length);
  fillDetail(record.id);
  const detail=el('content').querySelector('a[href*="/player/'+id+'"]')!==null;
  const player=v&&hasPlayer(v)&&validPlayer(v,await readPlayer(v));
  return {
   detail,stored:watch.items[id]?.note,history:watch.recent.includes(id),point:watch.items[id]?.point,
   id:v?.id,locked:!!v?.locked,library:watchIndex().has(id),joint:viewIndex().has(id),
   seek:!!(v&&publicVideo(v)&&(scenesOf(v).length||chaptersFor(v).length||clockOf(v)||player||savedPoint(watch.items[id],v)))
  }
 },original);
 assert.ok((await inspect(p)).seek);
 let n=0;
 for(const patch of [{status:'private'},{status:'deleted'},{locked:1},{id:'999999999'},{length:'1:23:45'},{length:'5:13:00'},{}]){
  const when=new Date(start+(++n)*60000+32400000).toISOString().slice(0,16).replace('T',' ');
  const html=replace(replace(base,'reviewData',d=>({...d,vod:{...d.vod,[original]:patch}})),'syncData',d=>({...d,reviewUpdated:when}));
  await p.evaluate(html=>reconcile(html),html);
  const other=await tab(html);
  try{
   const old=await inspect(p),fresh=await inspect(other);
   assert.deepEqual(old,fresh);
   assert.equal(old.stored,'keep');assert.ok(old.history);assert.equal(old.point,'04:00:00');
   assert.equal(old.id,patch.status?undefined:patch.id||original);
   assert.equal(old.locked,!!patch.locked);
   assert.equal(old.seek,!Object.keys(patch).length);
   for(const field of ['detail','library','joint'])assert.equal(old[field],!(patch.status||patch.locked||patch.id),field)
  }finally{await other.close()}
 }
 assert.deepEqual(errors,[]);
 console.log('PASS daily, detail, search, scene clocks, corrections, private history, existing and fresh tabs')
}finally{await b.close()}
