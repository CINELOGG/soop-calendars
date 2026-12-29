(()=>{
'use strict';
const $=s=>document.querySelector(s),status=$('#status'),report=$('#report'),locked=$('#locked'),button=$('#refresh');
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
function element(tag,value){
  const e=document.createElement(tag);e.textContent=value;return e;
}
function request(req){
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
}
async function credentials(){
  const open=indexedDB.open('wak-stats-owner',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('keys');
  const db=await request(open);
  const get=()=>request(db.transaction('keys').objectStore('keys').get('owner'));
  try{
    const existing=await get();
    if(existing)return existing;
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
    try{await request(db.transaction('keys','readwrite').objectStore('keys').add(pair,'owner'))}
    catch(err){if(err.name!=='ConstraintError')throw err}
    return await get();
  }finally{db.close()}
}
const fmt=n=>n.toLocaleString('ko-KR'),md=d=>d.slice(5).replace('-','/');
const maps={stadium:'잔디동 경기장',ironforge:'와우 원정길',club:'신스멀게동 릴레이'};
const karts=['우왁굳','아이네','징버거','릴파','주르르','고세구','비챤'];
const ratio=(v,total)=>total?(v/total*100).toFixed(1).replace(/\.0$/,'')+'%':'–';
const txt=(id,value)=>{document.getElementById(id).textContent=value};
const row=(target,values)=>{
  const tr=document.createElement('tr');
  for(const value of values)tr.append(element('td',value));
  target.append(tr);
};
function summarize(runs){
  let starts=0,eligible=0,wins=0;
  for(const run of runs){
    starts+=run.starts;
    if(run.track!=='stadium'){eligible+=run.starts;wins+=run.finishes}
  }
  return {starts,eligible,wins,rate:ratio(wins,eligible)};
}
function ranks(target,labels,key,runs,total){
  target.replaceChildren();
  const list=Object.entries(labels).map(([id,name])=>({
    id,name,...summarize(runs.filter(r=>String(r[key])===id))
  })).sort((a,b)=>b.starts-a.starts);
  if(!total)target.append(Object.assign(element('p','아직 시작한 주행이 없습니다.'),{className:'empty'}));
  for(const item of list){
    const line=element('div',''),bar=element('div',''),fill=element('div','');
    line.className='rank';bar.className='rail';
    line.append(element('b',item.name),element('span',fmt(item.starts)+'회 · '+ratio(item.starts,total)));
    fill.style.width=(total?item.starts*100/total:0)+'%';
    bar.append(fill);target.append(line,bar);
    if(key==='track')target.append(element('small',item.id==='stadium'?'무한 주행 · 완주율 제외':'완주 '+fmt(item.wins)+'회 · '+item.rate));
  }
}
const regions=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['ko'],{type:'region'}):null;
function countryLabel(code){
  if(!/^[A-Z]{2}$/.test(code)||code==='XX'||code==='ZZ')return '미확인';
  return regions?.of(code)||code;
}
function paintRoutes(blocks,sites,today,monday,weekStart){
  const period=$('#routePeriod').value;
  const from=period==='1'?today:period==='week'?monday:weekStart;
  const target=$('#routeSites');
  target.replaceChildren();
  for(const [key,name] of sites){
    const source=blocks?.[key],days=source?.days?.filter(d=>d.day>=from&&d.day<=today);
    const group=element('div',''),heading=element('h4',name),marker=element('i','');
    group.className='routeGroup';marker.className='key '+key;
    heading.prepend(marker);group.append(heading);target.append(group);
    const message=value=>group.append(Object.assign(element('p',value),{className:'routeMsg'}));
    if(!days?.length){message('차단 통계를 불러오지 못했습니다.');continue}
    const total=days.reduce((sum,d)=>sum+d.total,0);
    heading.append(element('span',blockTotal(days,from,today)+'건'));
    if(!Array.isArray(source.routes)){message('상세 기록을 불러오지 못했습니다.');continue}
    if(!total){message('이 기간에 차단된 요청이 없습니다.');continue}
    const grouped=new Map();
    let count=0;
    for(const r of source.routes){
      if(r.day<from||r.day>today)continue;
      const id=r.country+'|'+r.path,previous=grouped.get(id);
      if(previous){
        previous.total+=r.total;
        previous.last=Math.max(previous.last,r.last);
      }else grouped.set(id,{...r});
      count+=r.total;
    }
    if(grouped.size){
      const scroll=element('div',''),table=element('table',''),head=element('thead','');
      const title=element('tr',''),body=element('tbody','');
      scroll.className='routeScroll';table.className='routeTable';
      table.setAttribute('aria-label',name+' 차단 국가와 요청 경로');
      if(grouped.size>4)scroll.tabIndex=0;
      for(const label of ['국가','요청 경로','건수','마지막 차단'])title.append(element('th',label));
      head.append(title);table.append(head,body);scroll.append(table);group.append(scroll);
      for(const r of [...grouped.values()].sort((a,b)=>b.last-a.last||b.total-a.total)){
        const kst=new Date(r.last+9*3600000).toISOString();
        row(body,[countryLabel(r.country),r.path,fmt(r.total),md(kst.slice(0,10))+' '+kst.slice(11,19)]);
      }
    }
    if(count<total)message('상세 기록이 없는 '+fmt(total-count)+'건은 합계에만 포함됩니다.');
  }
}
function blockTotal(days,start,end){
  const span=days.filter(d=>d.day>=start&&d.day<=end);
  if(!span.length)return '—';
  const total=span.reduce((n,d)=>n+d.total,0);
  return fmt(total)+(span.some(d=>d.limited)?'+':'');
}
function paintBlocks(blocks,view,today,monday,weekStart){
  const sites=[['cal','왁캘린더'],['game','왁세돌D']].filter(([key])=>view==='all'||key===view);
  const summary=$('#blockSummary'),head=$('#blockHead'),body=$('#blockDays');
  for(const el of [summary,head,body])el.replaceChildren();
  const title=element('tr',''),days=new Set();
  title.append(element('th','기준일'));head.append(title);
  let limited=false;
  for(const [key,name] of sites){
    const records=blocks?.[key]?.days;
    const tr=element('tr',''),label=element('td',name),marker=element('i','');
    marker.className='key '+key;label.prepend(marker);tr.append(label);summary.append(tr);
    title.append(element('th',name));
    if(!records?.length){
      const missing=element('td',key==='cal'&&blocks?.issue?'조회 실패 · '+blocks.issue:'집계 연결 확인 필요');
      missing.className='missing';missing.colSpan=3;tr.append(missing);continue;
    }
    for(const d of records){days.add(d.day);limited||=d.limited}
    for(const from of [today,monday,weekStart])tr.append(element('td',blockTotal(records,from,today)));
  }
  $('#blockDetails').hidden=!days.size;
  for(const day of Array.from(days).sort().reverse()){
    row(body,[day,...sites.map(([key])=>blockTotal(blocks?.[key]?.days||[],day,day))]);
  }
  paintRoutes(blocks,sites,today,monday,weekStart);
  const notes=['배포 점검과 확인된 모의 요청을 제외했습니다. 국가는 접속 IP 기준이며, 같은 국가와 경로의 요청은 묶어서 표시합니다.'];
  if(view!=='game'&&blocks?.cal)notes.push(blocks.cal.estimated?'왁캘린더는 Cloudflare 표본을 반영한 추정치입니다.':'왁캘린더는 Cloudflare 집계가 늦게 반영될 수 있습니다.');
  notes.push('경로에서 쿼리 문자열은 제외하고, 식별자로 보이는 부분과 긴 경로는 …로 줄입니다.');
  if(weekStart<'2026-12-29')notes.push('12월 29일 각 기능을 켠 시점부터 집계합니다.');
  if(limited)notes.push('+는 집계 한도에 도달한 기간입니다.');
  txt('blockNote',notes.join(' '));
}
let view='all',data;
const tabs=Array.from(document.querySelectorAll('nav button'));
function paint(){
  const {rows,game}=data;
  if(!game)view='cal';
  document.body.dataset.view=view;
  for(const tab of tabs){
    tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
    tab.disabled=!game&&tab.dataset.view!=='cal';
  }
  $('#warning').hidden=!!game;
  $('#compare').hidden=view!=='all';
  $('#races').hidden=view==='cal';
  $('#runTable').hidden=view!=='game';
  const hasCal=view!=='game',hasGame=view!=='cal';
  const today=rows[0].day,date=new Date(today+'T00:00:00Z');
  const prior=n=>new Date(date.getTime()-86400000*n).toISOString().slice(0,10);
  const monday=prior((date.getUTCDay()+6)%7);
  paintBlocks(data.blocks,view,today,monday,prior(6));
  const visits=new Map((game?.visits||[]).map(r=>[r.day,r]));
  const metrics=rows.map(r=>{
    const g=visits.get(r.day);
    if(hasGame&&!g)throw Error('Missing day');
    const both=key=>(hasCal?r[key]:0)+(hasGame?g[key]:0);
    return {day:r.day,cal:hasCal?r.daily:0,game:hasGame?g.daily:0,daily:both('daily'),weekly:both('weekly'),rolling:both('rolling')};
  });
  txt('title',{all:'사이트별 순방문 합계',cal:'왁캘린더 순방문',game:'왁세돌D 순방문'}[view]);
  txt('scope',view==='all'?'두 사이트를 모두 이용한 브라우저는 각각 한 번씩 합계에 포함됩니다.':'같은 브라우저의 반복 방문은 기간별로 한 번만 셉니다.');
  const cards=$('.cards'),chart=$('#chart'),legend=$('.legend'),tbody=$('#daily'),summary=$('#summary');
  for(const e of [cards,chart,legend,tbody,summary])e.replaceChildren();
  const current=metrics[0];
  for(const [label,value,range] of [['오늘',current.daily,md(today)],['이번 주',current.weekly,md(monday)+'~'+md(today)],['최근 7일',current.rolling,md(prior(6))+'~'+md(today)]]){
    const card=element('article','');
    card.append(element('b',label),element('strong',fmt(value)),element('small',range));cards.append(card);
  }
  for(const [key,name,day] of [['cal','왁캘린더',rows[0]],['game','왁세돌D',visits.get(today)]]){
    if(view!=='all'&&view!==key)continue;
    const label=element('span',name),marker=element('i','');
    marker.className='key '+key;label.prepend(marker);legend.append(label);
    row(summary,[name,fmt(day.daily),fmt(day.weekly),fmt(day.rolling)]);
  }
  const week=metrics.slice(0,7).reverse(),max=Math.max(1,...week.map(r=>r.daily));
  for(const r of week){
    const col=element('figure',''),bars=element('div','');
    for(const key of ['cal','game']){
      const bar=element('i','');bar.className=key;bar.style.height=(115*r[key]/max)+'px';bars.append(bar);
    }
    col.title=legend.children.length===2?'왁캘린더 '+fmt(r.cal)+' · 왁세돌D '+fmt(r.game):fmt(r.daily);
    col.append(element('b',fmt(r.daily)),bars,element('figcaption',md(r.day)));chart.append(col);
  }
  for(const r of metrics)row(tbody,[r.day,fmt(r.daily),fmt(r.weekly),fmt(r.rolling)]);
  if(hasGame){
    const period=$('#period').value,start=period==='week'?monday:prior(Number(period)-1);
    const first=start<metrics.at(-1).day?metrics.at(-1).day:start;
    const runs=game.runs.filter(r=>r.day>=first&&r.day<=today);
    const {starts,wins,eligible,rate}=summarize(runs);
    txt('starts',fmt(starts)+'회');txt('wins',fmt(wins)+'회');txt('rate',rate);
    txt('basis',md(first)+'~'+md(today)+' 출발 기준 · 완주 대상 '+fmt(eligible)+'회 중 '+fmt(wins)+'회 완주'+(eligible?'':' · 대상 주행 없음'));
    ranks($('#tracks'),maps,'track',runs,starts);ranks($('#karts'),karts,'kart',runs,starts);
    const history=$('#runDays');history.replaceChildren();
    for(const r of metrics){
      const d=summarize(game.runs.filter(g=>g.day===r.day));
      row(history,[r.day,fmt(d.starts),fmt(d.eligible),fmt(d.wins),d.rate]);
    }
  }
}
function render(result){
  data=result;paint();
  status.textContent='관리자 전용 · '+data.rows[0].day+' '+new Date(data.at).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' 조회';
  report.hidden=false;
}
for(const tab of tabs)tab.onclick=()=>{view=tab.dataset.view;paint()};
$('#period').onchange=paint;
$('#routePeriod').onchange=paint;
async function reportRequest(keys){
  for(let attempt=0;attempt<3;attempt++){
    if(attempt){
      status.textContent='연결을 다시 확인하고 있습니다…';
      await new Promise(resolve=>setTimeout(resolve,attempt*650));
    }
    try{
      const time=String(Date.now());
      const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},keys.privateKey,new TextEncoder().encode('wakcalendar.kr/stats-data/v1/'+time));
      const r=await fetch('/stats-data',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',headers:{'X-Stats-Time':time,'X-Stats-Signature':b64(signature)},signal:AbortSignal.timeout(8000)});
      if(r.status===403)return null;
      if(r.status===429)break;
      if(r.ok)return await r.json();
      if(r.status<500)break;
    }catch{}
  }
  throw Error('Stats unavailable');
}
async function refresh(){
  if(button.disabled)return;
  button.disabled=true;report.hidden=locked.hidden=true;
  status.textContent='조회 권한 확인 중…';
  try{
    if(location.origin!=='https://wakcalendar.kr'||window!==top){status.textContent='운영 사이트에서만 조회할 수 있습니다.';return}
    const keys=await credentials(),result=await reportRequest(keys);
    if(!result){
      status.textContent='조회 권한이 없습니다.';
      $('#pub').textContent=b64(await crypto.subtle.exportKey('raw',keys.publicKey));
      locked.hidden=false;return;
    }
    render(result);
  }catch{status.textContent='통계를 불러오지 못했습니다. 연결과 사이트 저장 권한을 확인한 뒤 새로고침해 주세요.'}
  finally{button.disabled=false}
}
button.onclick=refresh;
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
})();
