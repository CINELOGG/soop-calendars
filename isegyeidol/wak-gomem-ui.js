// Loaded only after opting in or opening the picker. The build supplies a public roster, no board IDs.
// The calendar owns the render/navigation helpers in the page's global lexical scope.
const builtRoster=null;
const feedURL='./gomem-calendar.json';
const liveTTL=75*60000;
async function localRoster(){
 // GitHub Pages serves the unbuilt module. Read only the three public fields.
 const res=await fetch('./gomem.json',{credentials:'omit',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('gomem.json HTTP '+res.status);
 const list=(await res.json()).map(({id,name,group})=>({id,name,group}));
 if(list.length!==36||new Set(list.map(m=>m.id)).size!==36||
    list.filter(m=>m.group==='classic').length!==20||
    !list.every(m=>typeof m.id==='string'&&/^[a-z0-9_]+$/.test(m.id)&&typeof m.name==='string'&&
     ['classic','academy'].includes(m.group)))throw Error('invalid gomem.json');
 return list;
}
export async function mount(){
 const members=builtRoster??await localRoster();
 const style=document.createElement('style');
 style.textContent=`#gomemSettings{width:min(445px,94vw);max-height:86dvh;overflow:auto;padding:20px}
#gomemSettings .row,#gomemBar,.gmCount{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#gomemSettings h2{margin-right:auto}#gomemSettings label{display:inline-flex;align-items:center;gap:5px;min-height:42px;margin-right:8px;font-weight:650}
#gomemSettings input[type=checkbox]{width:18px;height:18px;accent-color:#0076a6}
#gomemFind{width:100%;box-sizing:border-box;background:transparent;color:inherit;border:1px solid var(--div);border-radius:12px;padding:10px;font:inherit}
#gomemNames{max-height:34dvh;overflow:auto;margin:12px 0;overscroll-behavior:contain}
#gomemNames h3{margin:12px 0 6px;font-size:14px}
#gomemNames>div{display:flex;gap:6px;flex-wrap:wrap}
#gomemNames button{padding:7px 10px;font-size:14px}
#gomemNames button[aria-pressed=true],#gomemApply{background:#006f98;color:white}
#gomemApply{width:100%;margin-top:12px}#gomemBar[hidden]{display:none}
#gomemBar{margin-top:10px;font-size:13px}#gomemBar button{font-size:13px;padding:6px 10px}
.gmRows{margin:16px 0 0;border-top:1px solid var(--div);padding-top:14px}
.gmRows summary{cursor:pointer;font-weight:750}
.gmRows>div{padding:12px 4px;overflow-wrap:anywhere;border-bottom:1px solid var(--div)}
.gmRows small{font-size:12px;margin-inline:6px;opacity:.85}
.gmRows a{display:block;padding-top:6px;font-size:14px;color:inherit;text-decoration:none;line-height:1.5}
.gmRows a:hover{text-decoration:underline}.gmRows a small{margin-left:0;font-weight:700}
.gmRows a.gmLive{margin-top:6px;padding:8px 10px;border-radius:8px;background:#fff0f3;color:#541b2c;font-weight:650;box-shadow:inset 3px 0 #c2224c}
.gmRows a.gmLive small{display:inline-block;vertical-align:middle;line-height:1.25;margin-right:4px;padding:3px 7px;border-radius:6px;background:#ae1842;color:#fff;opacity:1;letter-spacing:.05em;white-space:nowrap}
html.night #agendaBody .gmRows a.gmLive{background:#412431;color:#fff3f6;box-shadow:inset 3px 0 #ff7596}
html.night #agendaBody .gmRows a.gmLive small{background:#ac2146;color:#fff}
.grid .day .gmCount{justify-content:center;flex-wrap:nowrap;gap:3px;line-height:1.35;font-weight:700;font-size:clamp(9px,2.7cqw,12px);color:#12618a}
html.night body .gmCount{color:#aee7ff}
@container(max-width:330px){.grid .day .gmCount{gap:1px;font-size:9px}}
`;
 document.head.append(style);

 const storage='wak.gomem.v1',labels={classic:'클래식',academy:'아카데미'};
 let prefs={},data,loading=false,error=false,temporary=false,days=new Map(),draft;
 try{prefs=JSON.parse(localStorage.getItem(storage)||'{}')||{}}catch{}
 const groups=Object.keys(labels);
 prefs={classic:prefs.classic===true,academy:prefs.academy===true,only:prefs.only===true,
  picks:Array.isArray(prefs.picks)?prefs.picks.filter(id=>members.some(m=>m.id===id)):[]};
 const enabled=p=>!el('gomemOpen').hidden&&groups.some(g=>p[g]===true);
 const dialog=el('gomemSettings');
 const expires=row=>Date.parse(row.seen?.replace(' ','T')+':00+09:00')+liveTTL;
 let expiryTimer,nextExpiry=Infinity;
 function current(row){
  if(row.type!=='live')return false;
  const remaining=expires(row)-Date.now();
  return row.active===true&&remaining>0&&remaining<=liveTTL
 }
 function expire(){
  if(!document.hidden&&Date.now()>=nextExpiry)repaint()
 }
 function index(){
  clearTimeout(expiryTimer);nextExpiry=Infinity;
  days=new Map();
  if(!data||!enabled(prefs))return;
  for(const m of data.people){
   if(!prefs[m.group]||prefs.only&&!prefs.picks?.includes(m.id))continue;
   for(const row of m.rows){
    // Scheduled posts are a separate review. Never present a trial prediction as a confirmed plan.
    if(row.type!=='vod'&&!current(row))continue;
    if(current(row))nextExpiry=Math.min(nextExpiry,expires(row));
    const key=row.at.slice(0,10);
    const byDay=days.get(key)||new Map();days.set(key,byDay);
    if(!byDay.has(m.id))byDay.set(m.id,{...m,rows:[]});
    byDay.get(m.id).rows.push(row)
   }
  }
  if(Number.isFinite(nextExpiry))expiryTimer=setTimeout(expire,Math.max(0,nextExpiry-Date.now())+5)
 }
 function options(){
  const box=el('gomemNames'),term=el('gomemFind').value.trim().replace(/ /g,'');
  if(!enabled(draft)){box.textContent='그룹을 켜면 멤버를 고를 수 있어요.';return}
  const list=members.filter(m=>draft[m.group]&&m.name.replace(/ /g,'').includes(term));
  box.innerHTML=groups.map(g=>{
   const people=list.filter(m=>m.group===g);
   return people.length?'<h3>'+labels[g]+'</h3><div>'+people.map(m=>'<button type="button" data-gid="'+m.id+'" aria-pressed="'+draft.picks.includes(m.id)+'">'+(draft.picks.includes(m.id)?'★ ':'☆ ')+safe(m.name)+'</button>').join('')+'</div>':''
  }).join('')||'표시할 멤버가 없습니다.'
 }
 function status(){
  const note=loading?'불러오는 중…':error?'고멤 자료를 불러오지 못했어요.':data?data.label:'';
  el('gomemStatus').textContent=note;
  el('gomemBar').hidden=!enabled(prefs);
  el('gomemSummary').textContent=[temporary?'이 화면에서만 적용':'',...groups.filter(g=>prefs[g]).map(g=>labels[g]),prefs.only?'즐겨찾기':'',note].filter(Boolean).join(' · ');
  el('gomemRetry').hidden=!error
 }
 function repaint(){
  index();status();
  if(!indexMode&&!homeMode&&!jointMode&&!bestMode&&!pastMode){
   const scroll=el('agenda').scrollTop,focus=focusMark();render();keepFocus(focus);el('agenda').scrollTop=scroll
  }
 }
 async function load(){
  if(loading)return;
  loading=true;error=false;status();
  try{
   const response=await fetch(feedURL,{credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error();
   const got=await response.json();
   if(!Array.isArray(got.people)||got.people.length!==members.length||new Set(got.people.map(p=>p.id)).size!==members.length||typeof got.label!=='string'||
    !got.people.every(m=>members.some(r=>r.id===m.id&&r.group===m.group&&r.name===m.name)&&/^[a-z0-9_]+$/.test(m.id)&&typeof m.name==='string'&&Array.isArray(m.rows)&&
    m.rows.every(r=>['live','plan','vod'].includes(r.type)&&/^\d+$/.test(r.id)&&typeof r.title==='string'&&
      typeof r.at==='string'&&/^20\d\d-\d\d-\d\d( \d\d:\d\d)?$/.test(r.at)&&(r.type!=='live'||typeof r.seen==='string'))))throw Error();
   if(!data?.people.some(m=>m.liveChecked>got.people.find(p=>p.id===m.id).liveChecked))data=got
  }catch{error=true}
  loading=false;
  if(dialog.open&&error)options();
  if(enabled(prefs))repaint();else status()
 }
 function open(){
  if(dialog.open||el('gomemOpen').hidden)return;
  draft={...prefs,picks:Array.isArray(prefs.picks)?[...prefs.picks]:[]};
  for(const key of [...groups,'only'])el('gm-'+key).checked=!!draft[key];
  el('gomemFind').value='';options();status();
  if(nav&&!nav.state?.gomemOpen){rememberPosition();nav.pushState({...nav.state,gomemOpen:true},'')}
  dialog.showModal();
  if(enabled(draft)&&(!data||error))load()
 }
 for(const key of [...groups,'only'])el('gm-'+key).onchange=e=>{
  draft[key]=e.target.checked;
  if(enabled(draft)&&(!data||error))load();
  options()
 };
 el('gomemFind').oninput=options;
 el('gomemNames').onclick=e=>{
  const b=e.target.closest('[data-gid]');if(!b)return;
  const id=b.dataset.gid;
  draft.picks=draft.picks.includes(id)?draft.picks.filter(p=>p!==id):[...draft.picks,id];
  b.setAttribute('aria-pressed',String(draft.picks.includes(id)));b.textContent=(draft.picks.includes(id)?'★ ':'☆ ')+b.textContent.slice(2)
 };
 el('gomemApply').onclick=()=>{
  if(enabled(draft)&&draft.only&&!members.some(m=>draft[m.group]&&draft.picks.includes(m.id))){
   el('gomemStatus').textContent='선택한 그룹에서 별표를 눌러 멤버를 골라 주세요.';return
  }
  prefs=draft;try{localStorage.setItem(storage,JSON.stringify(prefs));temporary=false}catch{temporary=true}
  // Finish the dialog history transition before showing the calendar from another view.
  if(enabled(prefs)&&el('calNav').hidden)dialog.addEventListener('close',()=>el('toCal').click(),{once:true});
  close();repaint()
 };
 function close(){if(nav?.state?.gomemOpen)nav.back();else dialog.close()}
 el('gomemClose').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close()};
 window.addEventListener('popstate',e=>{
  if(e.state?.gomemOpen&&!dialog.open)open();
  else if(!e.state?.gomemOpen&&dialog.open)dialog.close()
 });
 el('gomemOpen').onclick=open;el('gomemEdit').onclick=open;el('gomemRetry').onclick=load;
 function counts(key){
  const people=[...days.get(key)?.values()||[]];
  if(!people.length)return {label:'',html:''};
  const totals=groups.map(g=>[labels[g],people.filter(p=>p.group===g).length]).filter(([,n])=>n);
  const label=totals.map(([group,n])=>group+' '+n+'명').join(' · ');
  return {label:', '+label,html:'<span class="gmCount" aria-hidden="true">'+totals.map(([group,n])=>'<span>'+group[0]+n+'</span>').join('')+'</span>'}
 }
 function agenda(key){
  if(homeMode||!days.has(key))return '';
  const all=[...days.get(key).values()];
  const links=m=>{
   const ordered=m.rows.filter(r=>r.type==='vod'||current(r)).sort((a,b)=>Number(current(b))-Number(current(a))||a.at.localeCompare(b.at));
   return ordered.map(r=>{
    const live=current(r);
    const url=r.type==='vod'?'https://vod.sooplive.com/player/'+r.id:
     live?'https://play.sooplive.com/'+m.id+'/'+r.id:'https://www.sooplive.com/station/'+m.id;
    const tag=r.type==='vod'?'다시보기':live?'LIVE':r.at.slice(11)+' 방송';
    return '<a href="'+url+'" target="_blank" rel="noopener noreferrer"'+(live?' class="gmLive"':'')+'><small>'+tag+'</small> '+safe(r.title)+' ↗</a>'
   }).join('')
  };
  return '<details class="gmRows" open><summary>고멤 방송 · '+all.length+'명</summary>'+all.map(m=>'<div><b>'+safe(m.name)+'</b><small>'+labels[m.group]+'</small>'+links(m)+'</div>').join('')+'</details>'
 }
 if(enabled(prefs))load();
 document.addEventListener('visibilitychange',expire);
 setInterval(()=>{if(enabled(prefs)&&!document.hidden)load()},300000);
 return {counts,agenda,open};
}
