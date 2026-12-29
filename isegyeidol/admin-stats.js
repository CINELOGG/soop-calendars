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
function render(rows,at){
  const today=rows[0],date=new Date(today.day+'T00:00:00Z');
  const from=n=>md(new Date(date.getTime()-86400000*n).toISOString().slice(0,10));
  const cards=$('.cards'),chart=$('#chart'),tbody=$('tbody');
  cards.replaceChildren();chart.replaceChildren();tbody.replaceChildren();
  for(const [label,count,range] of [['오늘',today.daily,md(today.day)],['이번 주',today.weekly,from((date.getUTCDay()+6)%7)+'~'+md(today.day)],['최근 7일',today.rolling,from(6)+'~'+md(today.day)]]){
    const card=document.createElement('article');
    card.append(element('b',label),element('strong',fmt(count)),element('small',range));cards.append(card);
  }
  const week=rows.slice(0,7).reverse(),max=Math.max(1,...week.map(r=>r.daily));
  for(const r of week){
    const col=document.createElement('figure'),bar=document.createElement('i');
    bar.style.height=Math.round(115*r.daily/max)+'px';
    col.append(element('b',fmt(r.daily)),bar,element('figcaption',md(r.day)));chart.append(col);
  }
  for(const r of rows){
    const tr=document.createElement('tr');
    for(const v of [r.day,fmt(r.daily),fmt(r.weekly),fmt(r.rolling)])tr.append(element('td',v));
    tbody.append(tr);
  }
  status.textContent=today.day+' · '+new Date(at).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' 조회 (한국 시간)';
  report.hidden=false;
}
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
    render(result.rows,result.at);
  }catch{status.textContent='통계를 불러오지 못했습니다. 연결과 사이트 저장 권한을 확인한 뒤 새로고침해 주세요.'}
  finally{button.disabled=false}
}
button.onclick=refresh;
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
})();
