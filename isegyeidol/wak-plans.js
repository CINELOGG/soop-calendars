// Stages 37–42. Only IDs cross from a waiting broadcast to a replay. Titles are display text.
;(() => {
'use strict';
const kit=window.WakKit;
const id=x=>typeof x==='string'&&/^\d{1,20}$/.test(x);
const ids=a=>Array.isArray(a)&&a.length<=8000&&a.every(id)&&new Set(a).size===a.length;
const str=(s,max)=>typeof s==='string'&&s.length<=max;
const only=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
const stable=x=>x.day+'/'+x.member+'/'+x.live;
const uniq=a=>[...new Set(a)];
const byKey=(a,b,k)=>[...new Map([...a,...b].map(row=>[k(row),row])).values()];
const day=x=>typeof x==='string'&&validDate(x);
const fields=['name','query','period','from','to','people','every','favorites','order','series','category','access'];
const validSearch=x=>only(x,fields)&&str(x.name,50)&&x.name.trim()&&str(x.query,500)&&[0,7,30,90].includes(x.period)&&
 (x.from===''||day(x.from))&&(x.to===''||day(x.to))&&Array.isArray(x.people)&&x.people.length<=7&&x.people.every(n=>roster.includes(n))&&
 typeof x.every==='boolean'&&typeof x.favorites==='boolean'&&[0,1].includes(x.order)&&[0,1,2].includes(x.access)&&str(x.series,200)&&str(x.category,200);
function validate(x){
 return only(x,['wait','queue','search'])&&ids(x.queue)&&Array.isArray(x.wait)&&x.wait.length<=1000&&
  x.wait.every(w=>only(w,['live','day','member','seen','chosen','linked'])&&id(w.live)&&day(w.day)&&Number.isInteger(w.member)&&!!roster[w.member]&&
    ids(w.chosen)&&ids(w.seen)&&ids(w.linked))&&new Set(x.wait.map(stable)).size===x.wait.length&&
  Array.isArray(x.search)&&x.search.length<=200&&x.search.every(validSearch)
}
function merge(a,b){
 const waits=new Map(a.wait.map(w=>[stable(w),w]));
 for(const w of b.wait){
  const prev=waits.get(stable(w));if(!prev)waits.set(stable(w),w);
  else for(const k of ['chosen','seen','linked'])prev[k]=uniq([...prev[k],...w[k]])
 }
 return {wait:[...waits.values()],search:byKey(a.search,b.search,JSON.stringify),queue:uniq([...a.queue,...b.queue])}
}
function load(){return {wait:[],queue:[],search:[],...kit.read('plans')}}
function commit(s,msg){
 if(!kit.save('plans',s))return false;
 if(msg)kit.message(msg);
 return true
}
const button=(action,label,n='',attr='')=>'<button type="button" data-wkp="'+action+'" data-key="'+safe(n)+'" '+attr+'>'+safe(label)+'</button>';
const quiet='data-quiet';
const badge=(text,bright=false)=>'<span class="wk-badge'+(bright?' new':'')+'">'+safe(text)+'</span>';
const link=(v,text)=>'<a target="_blank" rel="noopener noreferrer" href="https://vod.sooplive.com/player/'+v.id+'">'+safe(text)+' ↗</a>';
const same=(w,l)=>l.member===w.member&&l.id===w.live&&l.date===w.day;
const related=w=>records.filter(r=>!r.cancelled&&r.key===w.day&&streamsOf(r).some(l=>same(w,l)));
const known=(o,v)=>Array.isArray(o)&&id(o[0])&&Number.isInteger(o[1])&&o[2]===v.person&&o[3]===v.key;
function inspect(w){
 const shows=related(w),event=shows.length===1?shows[0]:null;
 const origins=syncMeta.broadcasts||{};
 const l=event&&streamsOf(event).find(x=>same(w,x));
 const source=videosByDay.get(w.day)||[];
 const matches=source.filter(v=>v.person===w.member&&v.id===v.originalId);
 const references=matches.filter(v=>event?.links.includes('v'+v.originalId));
 const exact=matches.filter(v=>known(origins[v.id],v)&&origins[v.id][0]===w.live);
 const possible=matches.filter(v=>!known(origins[v.id],v)||origins[v.id][0]===w.live);
 const confirmed=new Set(w.linked);
 // Explicit broadcast/part identities survive a retitle. Duplicate part numbers need a decision.
 const parts=new Map();
 for(const v of exact){
  const n=origins[v.id][1];parts.set(n,(parts.get(n)||0)+1)
 }
 for(const v of exact)if(parts.get(origins[v.id][1])===1)confirmed.add(v.id);
 // Older records without part data require a unique validated event link on the same channel.
 if(!exact.length&&l?.active===false&&references.length===1&&possible.includes(references[0])&&
  streamsOf(event).filter(x=>x.member===w.member).length===1&&
  !records.some(r=>r!==event&&r.links.includes('v'+references[0].id)&&streamsOf(r).some(x=>x.member===w.member&&x.id!==w.live)))
  confirmed.add(references[0].id);
 const verified=possible.filter(v=>confirmed.has(v.id)&&(!known(origins[v.id],v)||parts.get(origins[v.id][1])===1));
 const rank=v=>known(origins[v.id],v)?origins[v.id][1]:Number(v.id);
 // A public recording can lose its automatic match when a duplicate part appears.
 const available=possible.filter(publicVideo);
 const selected=available.filter(v=>verified.includes(v)||w.chosen.includes(v.id)).sort((a,b)=>rank(a)-rank(b));
 const options=available.filter(v=>!verified.includes(v));
 const restricted=verified.some(v=>!publicVideo(v))||archiveReady&&[...w.linked,...w.chosen].some(k=>!available.some(v=>v.id===k));
 const fresh=selected.filter(v=>!w.seen.includes(v.id));
 return {event,l,selected,options,fresh,verified,restricted,rank}
}
function toggle(l){
 const data=load(),w={day:l.date,member:l.member,live:l.id,chosen:[],seen:[],linked:[]};
 const n=data.wait.findIndex(x=>stable(x)===stable(w));
 if(n<0){
  const info=inspect(w);
  w.seen=info.selected.map(v=>v.id);w.linked=info.verified.map(v=>v.id);
  data.wait.unshift(w)
 }else data.wait.splice(n,1);
 commit(data,n<0?'나만의 홈에 저장했습니다.':'다시보기 대기를 해제했습니다.')
}
let compareOpen=false;
function comparison(){
 const host=el('agendaBody'),key=ymd(date);
 const visible=!el('layout').hidden&&mode===0&&!range;
 if(!visible){el('wk-compare')?.remove();return}
 const list=items(date).filter(r=>!r.cancelled&&!restOf(r)&&!unknownOf(r));
 const people=selected.size?selected:new Set(watch.people);
 // A postshow guest is not automatically a participant in the scheduled event.
 // Group distinct notices only when they reference the same verified set of recordings.
 const groups=new Map();
 for(const r of list){
  const set=r.kind==='합방'&&viewSetOf(r);
  const shared=set&&set[2].length>1&&set[2].every(([,v])=>r.links.includes('v'+v));
  const k=shared?JSON.stringify([set[0],set[1],set[2],r.event||'main']):r;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push(r)
 }
 const rows=[...groups.values()].map(group=>{
  const r=group.find(x=>x.official)||group[0];
  const channels=byKey([],group.flatMap(streamsOf),l=>l.id);
  const participants=uniq(group.flatMap(row=>{
   if(!row.slot)return lineup(row);
   const n=notices.entries.find(x=>x.date===row.key&&x.post===row.post&&slotKey(x)===row.slot);
   return [...row.members,...(n?.participants||[]).map(i=>roster[i]).filter(Boolean)]
  }).concat(channels.map(l=>roster[l.member]))).sort((a,b)=>roster.indexOf(a)-roster.indexOf(b));
  const role=displayLineup(r,participants);
  const moment=channels.map(l=>l.start).filter(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x)).sort()[0];
  const time=moment||group.map(row=>row.time).filter(Boolean).sort()[0]||'';
  const status=channels.some(onAir)?'방송 중':channels.length?channels.every(l=>l.active===false)?'방송 종료':'상태 확인 중':time?'공지 시각':'시각 미정';
  const show=channels.length>1||role.length>1;
  const lines=show?'<details><summary>참여 채널 '+role.length+'명</summary>'+role.map(m=>{
   const l=channels.find(x=>roster[x.member]===m);
   const source=l&&group.find(row=>streamsOf(row).includes(l));
   const label=m+' · '+(l?(l.start?l.start+' · ':'')+signal(l):'참여 공지');
   return '<p>'+(source&&source!==r?button('show',label+' 상세',source.id,quiet):safe(label))+'</p>'
  }).join('')+'</details>':'';
  return {key:r.key,time,role,html:'<div class="wk-item wk-line"><time>'+safe(time||(channels.length?'미확인':'미정'))+'</time><div>'+(time&&channels.length?badge(moment?'시작 시각':'공지 시각'):'')+badge(status,channels.some(onAir))+
   (r.key<key?badge('전날 이전 시작 · '+r.key.slice(5)):channels.some(l=>l.seen?.slice(0,10)>r.key)?badge('자정 넘김'):'')+
   '<div>'+safe(role.join(' · '))+'</div>'+button('show',r.original||r.title,r.id,'class="wk-plain"')+lines+'</div></div>'}
 }).filter(x=>!people.size||x.role.some(p=>people.has(p))).sort((a,b)=>a.key.localeCompare(b.key)||(a.time||'99:99').localeCompare(b.time||'99:99'));
 if(!list.length){el('wk-compare')?.remove();return}
 const content='<summary>'+(people.size?'관심 멤버 ':'')+'방송 시간 비교 · '+rows.length+'건</summary><div class="wk-muted">한국 시간 · 확인된 시작 시각을 우선 표시합니다. 종료 시각은 추정하지 않아요.</div>'+
  (rows.map(x=>x.html).join('')||'<p>해당 멤버의 등록된 일정이 없습니다.</p>');
 const header=host.querySelector('.sectionhead');
 if(!header)return;
 let box=el('wk-compare');
 if(!box){
  box=document.createElement('details');box.id='wk-compare';box.className='wk-panel';box.open=compareOpen;
  // A date change can replace the panel before the deferred toggle event fires.
  new MutationObserver(()=>{compareOpen=box.open}).observe(box,{attributes:true,attributeFilter:['open']});
  header.after(box)
 }
 paint(box,content)
}
function detail(s){
 const box=el('detail');if(!box.open)return;
 const r=records[box.dataset.record],streams=r&&!r.cancelled?streamsOf(r):[];
 if(!streams.length){el('wk-save')?.remove();return}
 const html='<h3 class="wk-title">다시보기 대기</h3><div class="wk-row">'+streams.map(l=>{
  const on=s.wait.some(w=>same(w,l));return button('toggle',roster[l.member]+(on?' 대기 해제':' 대기 저장'),l.id,'data-quiet aria-pressed="'+on+'"')
 }).join('')+'</div><p class="wk-muted">나만의 홈에서 이 방송의 다시보기 공개 여부를 확인할 수 있어요.</p>';
 panel('wk-save',el('content'),'beforeend',html)
}
const painted=new WeakMap();
function paint(box,html){
 if(painted.get(box)===html)return;
 const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
 const expanded=[...box.querySelectorAll('details[open][data-keep]')].map(d=>d.dataset.keep);
 box.innerHTML=html;painted.set(box,html);
 for(const d of box.querySelectorAll('details[data-keep]'))if(expanded.includes(d.dataset.keep))d.open=true;
 if(focus?.wkp)Array.from(box.querySelectorAll('[data-wkp]')).find(b=>b.dataset.wkp===focus.wkp&&b.dataset.key===focus.key)?.focus({preventScroll:true})
}
function panel(id,host,where,html,kind='section'){
 let box=el(id);
 if(!html){box?.remove();return}
 if(!box){box=document.createElement(kind);box.className='wk-panel';box.id=id;host.insertAdjacentElement(where,box)}
 paint(box,html)
}
function waits(s){
 if(!homeMode)return;
 if(s.wait.length&&!archiveReady&&!archivePending&&el('archiveStatus').hidden)loadArchive();
 if(!s.wait.length){el('wk-wait')?.remove();return}
 const list=s.wait.map(w=>({w,...inspect(w)})).sort((a,b)=>Number(!!b.fresh.length)-Number(!!a.fresh.length));
 const count=list.reduce((n,r)=>n+r.fresh.length,0);
 const html='<h3 class="wk-title">다시보기 대기 '+badge('새 영상 '+count,!!count)+'</h3>'+
 '<p class="wk-muted">저장한 방송만 표시해요. 확인 표시는 시청 완료 기록과 별개입니다.</p>'+
 list.map(({w,l,selected,options,fresh,restricted})=>{
  const status=selected.length?'시청 가능':restricted?'접근 제한':options.length?'연결 확인 중':'다시보기 대기';
  const key=stable(w);
  return '<div class="wk-item">'+badge(status,!!fresh.length)+'<strong>'+safe(roster[w.member])+'</strong> · '+w.day+
   '<p>'+safe(l?.title||'방송 번호 '+w.live)+'</p>'+
   selected.map((v,i)=>'<p>'+(fresh.includes(v)?badge('새 영상',true):'')+link(v,(selected.length>1?(i+1)+'번째 영상 · ':'')+v.title)+'</p>').join('')+
   (restricted?'<p class="wk-muted">공개 상태가 바뀐 영상은 재생을 보류합니다.</p>':'')+
   (options.length?'<details data-keep="'+key+'"><summary>직접 연결할 영상 확인 · '+options.length+'편</summary><p>같은 날 같은 채널의 영상입니다. 해당 방송이 맞는 경우에만 선택해 주세요.</p>'+
    options.map(v=>'<div class="wk-row">'+link(v,v.title+' · '+v.length)+button('attach',w.chosen.includes(v.id)?'연결 해제':'연결',key+':'+v.id,quiet)+'</div>').join('')+'</details>':'')+
   '<div class="wk-row">'+(fresh.length?button('seen','여기까지 확인',key,'data-quiet '+(archiveReady?'':'disabled')):'')+button('drop','대기 해제',key,quiet)+'</div></div>'
 }).join('');
 panel('wk-wait',el('homeRows'),'beforebegin',html);
 // Keep verified references when a broadcast falls out of the live feed. Never clear a wait on failure.
 const updates=list.map(x=>[x.w,uniq([...x.w.linked,...x.verified.map(v=>v.id)])]);
 if(archiveReady&&updates.some(([w,next])=>w.linked.length!==next.length)){
  for(const [w,next] of updates)w.linked=next;
  commit(s)
 }
}
function prepareSearch(){
 const period=Number(el('wk-period').value), query=el('keyword').value.trim();
 const people=roster.filter(name=>selected.has(name)),filters=controls.map(k=>el(k).selectedIndex);
 const [access,order,c,p]=filters;
 const name=el('wk-name').value.trim()||[query,people.join('·'),c?categories[c][0]:'',p?series[p][0]:'',period?'최근 '+period+'일':''].filter(Boolean).join(' / ').slice(0,50)||'저장한 검색';
 return {name,period,query,from:period?'':el('since').value,to:period?'':el('until').value,
  people,every:requireEvery,favorites:onlySaved,order,access,category:categories[c][0],series:series[p][0]}
}
function useSearch(x){
 const from=x.period?ymd(add(today,1-x.period)):x.from,to=x.period?ymd(today):x.to;
 const ci=categories.findIndex(a=>a[0]===x.category),si=series.findIndex(a=>a[0]===x.series);
 if(ci<0||si<0)return kit.message('이 검색에 저장된 시리즈나 분류가 바뀌었습니다.');
 el('keyword').value=x.query;el('since').value=from;el('until').value=to;
 for(const [i,k] of controls.entries())el(k).selectedIndex=[x.access,x.order,ci,si][i];
 selected.clear();for(const name of x.people)selected.add(name);
 onlySaved=x.favorites;requireEvery=x.every;page=1;foundPart=2;
 el('wk-period').value=String(x.period);el('wk-name').value='';
 switchView(true);el('wk-search').open=false;el('resultTop').scrollIntoView({block:'start'})
}
function searches(s){
 if(!indexMode)return;
 if(!el('wk-search')){
  const host=el('resultTop');
  host.insertAdjacentHTML('beforebegin','<details id="wk-search" class="wk-panel"><summary>검색 조건 저장</summary>'+
   '<div id="wk-queries"></div><div class="wk-row"><label>기간 <select id="wk-period"><option value="0">현재 날짜 조건 유지</option><option value="7">최근 7일</option><option value="30">최근 30일</option><option value="90">최근 90일</option></select></label>'+
   button('every','선택한 멤버 모두 참여','','aria-pressed="false"')+'</div>'+
   '<p class="wk-muted">두 명 이상 고르면 모든 멤버의 참여가 확인된 영상만 찾습니다. 최근 기간은 검색을 열 때 다시 계산해요.</p>'+
   '<div class="wk-row"><input type="text" id="wk-name" aria-label="저장할 검색 이름" placeholder="검색 이름 (선택)" maxlength="50">'+button('save','현재 조건 저장','',quiet)+'</div></details>')
 }
 const box=el('wk-search');
 const summary='검색 조건 저장'+(s.search.length?' · '+s.search.length:'')+(requireEvery?' · 모두 참여':'');
 if(box.querySelector('summary').textContent!==summary)box.querySelector('summary').textContent=summary;
 box.querySelector('[data-wkp=every]').setAttribute('aria-pressed',String(requireEvery));
 paint(el('wk-queries'),s.search.map((x,i)=>'<div class="wk-item"><div class="wk-row">'+button('apply',x.name,i)+button('rename','이름 변경',i,quiet+' aria-label="'+safe(x.name)+' 이름 변경"')+button('forget','삭제',i,quiet+' aria-label="'+safe(x.name)+' 삭제"')+'</div><div class="wk-muted">'+
  safe([x.period?'최근 '+x.period+'일':[x.from,x.to].filter(Boolean).join(' ~ '),x.people.join('·'),x.every?'모두 참여':'',x.query,x.favorites?'즐겨찾기':''].filter(Boolean).join(' · '))+'</div></div>').join(''))
}
function renameSearch(b,k,original){
 const box=el('wk-queries');
 box.querySelector('form')?.remove();
 const form=document.createElement('form');
 form.className='wk-row';
 form.innerHTML='<input aria-label="새 검색 이름" maxlength="50" required autocomplete="off"><button type="submit">변경 저장</button><button type="button" data-quiet>취소</button>';
 const field=form.querySelector('input'),cancel=()=>{form.remove();b.focus()};
 field.value=original.name;
 field.oninput=()=>field.setCustomValidity('');
 form.querySelector('[type=button]').onclick=cancel;
 form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel()}};
 form.onsubmit=e=>{
  e.preventDefault();
  const name=field.value.trim(),s=load();
  if(JSON.stringify(s.search[k])!==JSON.stringify(original))return kit.message('검색 목록이 변경됐어요. 다시 시도해 주세요.');
  const next={...original,name};
  if(!name||s.search.some((x,i)=>i!==Number(k)&&JSON.stringify(x)===JSON.stringify(next))){
   field.setCustomValidity(name?'이미 저장한 검색입니다.':'이름을 입력해 주세요.');field.reportValidity();return
  }
  if(name===original.name)return cancel();
  s.search[k]=next;
  if(commit(s,'검색 이름을 변경했습니다.')){
   searches(s);
   box.querySelectorAll('[data-wkp=rename]')[k]?.focus()
  }
 };
 b.closest('.wk-row').after(form);field.select();field.focus()
}
function gaps(show){
 // A click is never a completion. A complete perspective covers an episode only after all of its parts.
 const episodes=episodesFor(show);
 const rows=episodes.map(e=>{
  const byPerson=new Map();
  for(const v of e.views){if(!byPerson.has(v.person))byPerson.set(v.person,[]);byPerson.get(v.person).push(v)}
  const complete=v=>watch.items[v.originalId]?.state==='done';
  const done=[...byPerson.values()].some(views=>views.every(complete));
  const stopped=e.views.find(v=>!complete(v)&&savedPoint(watch.items[v.originalId]||{},v));
  const partial=e.views.some(complete);
  return {...e,done,stopped,partial}
 });
 const furthest=rows.findLastIndex(x=>x.done||x.stopped||x.partial);
 return rows.filter((e,i)=>!e.done&&(e.stopped||e.partial||i<furthest))
}
function missed(){
 if(!archiveReady||!homeMode&&!indexMode)return;
 const selectedShow=indexMode?currentSeries():null;
 const programmesToCheck=selectedShow?[selectedShow]:homeMode?programmes.filter(p=>pins.has(p[0])):[];
 const lists=programmesToCheck.map(p=>[p,gaps(p)]);
 const host=homeMode?el('homeRows'):el('results');
 const html=lists.map(([p,rows])=>'<div class="wk-item"><strong>'+safe(p[1])+'</strong>'+
  (rows.length?rows.map(e=>{
   const stopped=e.stopped;
   return '<div class="wk-item">'+badge(stopped||e.partial?'보다 멈춤':'건너뛴 회차')+safe(e.day+' · '+e.label)+
    '<div class="wk-row">'+e.views.map(v=>v===stopped?
    '<a href="'+sceneLink(v,watchSeconds(watch.items[v.originalId].point))+'" target="_blank" rel="noopener noreferrer">'+safe(v.owner)+' 이어보기</a>':link(v,v.owner+jointPart(v))).join('')+'</div></div>'
  }).join(''):'<p class="wk-muted">확인된 공개 회차 중 건너뛰거나 멈춘 회차가 없어요.</p>')+'</div>').join('');
 panel(homeMode?'wk-gaps-home':'wk-gaps-list',host,'beforebegin',html?'<summary>놓친 회차 · '+lists.reduce((n,[,r])=>n+r.length,0)+'</summary>'+html:'','details')
}
let removed=null;
watchLabels.queue='시청 순서';
function queue(s){
 if(!watchBox.open&&!indexMode&&el('layout').hidden)return;
 const active=watchBox.open&&(watchTab==='queue'||watchEdit);
 const index=active?watchIndex():null;
 // New rows enter via either the results menu or the video's own management form.
 const places=[...document.querySelectorAll('.videoMore [data-watch]')];
 if(watchBox.open&&watchEdit&&el('watchForm'))places.push(el('watchForm'));
 for(const anchor of places){
  const k=anchor.dataset.watch||watchEdit;
  if(!id(k)||index&&!index.has(k))continue;
  let b=anchor.nextElementSibling;
  if(!b||b.dataset.wkp!=='enqueue'){
   anchor.insertAdjacentHTML('afterend',button('enqueue','시청 순서에 추가',k,'data-quiet class="wk-btn"'));b=anchor.nextElementSibling
  }
  const on=s.queue.includes(k),label=on?'시청 순서에 담김':'시청 순서에 추가';
  if(b.textContent!==label)b.textContent=label;
  b.disabled=on
 }
 if(!watchBox.open||watchEdit||watchTab!=='queue'||!archiveReady)return;
 if(!el('wk-queue'))watchBody.innerHTML='<section class="wk-panel" id="wk-queue"></section>';
 const next=s.queue.map(k=>index.get(k)).find(v=>v&&watch.items[v.originalId]?.state!=='done');
 const html='<h3 class="wk-title">시청 순서 · '+s.queue.length+'편</h3>'+
  (next?'<p>'+link(next,'다음 영상 · '+next.owner+' '+next.title)+'</p>':'')+
  '<p class="wk-muted">영상 더보기나 시청 관리에서 추가하세요. 위·아래 버튼 또는 Alt와 방향키로 순서를 바꿉니다.</p>'+
  (removed?button('undo','삭제 취소','',quiet):'')+s.queue.map((k,i)=>{
   const v=index.get(k),done=watch.items[k]?.state==='done';
   const label=v?v.owner+' · '+v.title:'현재 열 수 없는 영상';
   return '<div class="wk-item" data-position="'+k+'"><span class="wk-muted">'+(i+1)+' · '+(v?v.key+' · '+v.length:'건너뛰기')+'</span>'+
    (done?badge('시청 완료'):'')+'<p>'+(v?link(v,label):label)+'</p><div class="wk-row">'+
    button('up','위로',k,quiet+' aria-label="'+(i+1)+'번 위로" '+(!i?'disabled':''))+
    button('down','아래로',k,quiet+' aria-label="'+(i+1)+'번 아래로" '+(i===s.queue.length-1?'disabled':''))+
    (v?button('manage','시청 관리',k,quiet):'')+button('remove','제외',k,quiet)+'</div></div>'
  }).join('');
 paint(el('wk-queue'),html)
}
function moveItem(s,key,dir){
 const at=s.queue.indexOf(key),n=at+dir;if(at<0||n<0||n>=s.queue.length)return;
 [s.queue[at],s.queue[n]]=[s.queue[n],s.queue[at]];
 if(commit(s,(n+1)+'번째로 옮겼습니다.')){
  queue(s);const row=el('wk-queue')?.querySelector('[data-position="'+key+'"]');
  (row?.querySelector('[data-wkp='+(dir<0?'up':'down')+']:enabled')||row?.querySelector('button:enabled'))?.focus()
 }
}
watchBox.addEventListener('keydown',e=>{
 const row=e.target.closest('[data-position]');if(!row||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();moveItem(load(),row.dataset.position,e.key==='ArrowUp'?-1:1)
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-wkp]');if(!b)return;
 const {wkp:act,key:k}=b.dataset,s=load();
 if(act==='show'){show(Number(k));return}
 if(act==='toggle'){
  const r=records[el('detail').dataset.record],live=r&&streamsOf(r).find(l=>l.id===k);
  if(live)toggle(live);return
 }
 if(act==='drop'||act==='seen'||act==='attach'){
  const [key,vid]=k.split(':'),w=s.wait.find(x=>stable(x)===key);if(!w)return;
  const info=inspect(w);
  if(act==='drop')s.wait.splice(s.wait.indexOf(w),1);
  if(act==='seen'&&archiveReady)w.seen=uniq([...w.seen,...info.selected.map(v=>v.id)]);
  if(act==='attach'&&info.options.some(v=>v.id===vid))w.chosen=w.chosen.includes(vid)?w.chosen.filter(x=>x!==vid):[...w.chosen,vid];
  commit(s);return
 }
 if(act==='every'){requireEvery=!requireEvery;page=1;searchArchive();refresh();return}
 if(act==='save'){
  const x=prepareSearch();
  if(!validSearch(x)||x.from&&x.to&&x.from>x.to)return kit.message('검색 조건과 날짜를 확인해 주세요.');
  if(s.search.some(y=>JSON.stringify(x)===JSON.stringify(y)))return kit.message('이미 저장한 검색입니다.');
  s.search.unshift(x);if(commit(s,'검색 조건을 저장했습니다.'))el('wk-name').value='';return
 }
 if(act==='apply'&&s.search[k])return useSearch(s.search[k]);
 if(act==='rename'&&s.search[k])return renameSearch(b,k,s.search[k]);
 if(act==='forget'){s.search.splice(Number(k),1);commit(s);return}
 if(act==='manage'){openWatch(k);return}
 if(act==='enqueue'){
  if(!watchIndex().has(k)||s.queue.includes(k))return;
  s.queue.push(k);commit(s,'내 보관함의 시청 순서에 추가했습니다.');return
 }
 if(act==='up'||act==='down'){moveItem(s,k,act==='up'?-1:1);return}
 if(act==='remove'){
  const at=s.queue.indexOf(k);if(at<0)return;
  s.queue.splice(at,1);if(commit(s))removed={at,k};return
 }
 if(act==='undo'&&removed){
  if(!s.queue.includes(removed.k))s.queue.splice(removed.at,0,removed.k);
  if(commit(s))removed=null
 }
},true);
function refresh(){
 const s=load();
 if(!el('layout').hidden)comparison();
 detail(s);waits(s);searches(s);missed();queue(s)
}
window.WakPlans=Object.freeze({inspect,gaps,needsArchive:()=>!!load().wait.length});
kit.register('plans',{validate,merge,refresh});
refresh()
})();
