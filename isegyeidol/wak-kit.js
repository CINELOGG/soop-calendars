// One local namespace for the calendar extensions. Failed storage reads never become empty writes.
(() => {
 'use strict';
 const key='wak.library.v1', modules=new Map(), clone=x=>JSON.parse(JSON.stringify(x));
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const shape=x=>object(x)&&!Object.keys(x).some(k=>['constructor','prototype','__proto__'].includes(k));
 const readDisk=()=>{const x=JSON.parse(localStorage.getItem(key)??'{}');if(!shape(x))throw Error('저장 형식');return x};
 const message=s=>watchBox.open?watchMessage(s):notifyUser(s);
 let state={},broken=false,frame=0;
 try{state=readDisk()}catch{broken=true}
 const stale=()=>JSON.stringify(state)!==JSON.stringify(readDisk());
 const valid=(name,value)=>shape(value)&&modules.has(name)&&modules.get(name).validate?.(value)===true;
 function update(){
  frame=0;
  for(const [name,m] of modules){
   try{m.refresh?.()}catch(e){console.error('캘린더 기능을 표시할 수 없습니다',name,e)}
  }
 }
 const refresh=()=>{if(!frame)frame=requestAnimationFrame(update)};
 function save(name,value){
  try{
   if(broken||stale()||!valid(name,value))throw Error('data');
   const next={...state,[name]:clone(value)};
   localStorage.setItem(key,JSON.stringify(next));state=next;refresh();return true
  }catch{message('변경을 저장하지 못했어요. 기존 기록은 남아 있습니다. 다른 탭의 변경과 저장 공간을 확인해 주세요.');return false}
 }
 function register(name,handler){
  if(modules.has(name))throw Error('duplicate module');
  modules.set(name,handler);
  if(Object.hasOwn(state,name)&&!valid(name,state[name]))broken=true;
  refresh()
 }
 function read(name){return clone(!broken&&Object.hasOwn(state,name)?state[name]:{})}
 const observer=new MutationObserver(refresh);
 // Skip changes within extensions. Reattach only after the calendar redraws a host.
 function observe(){
  observer.disconnect();
  for(const id of ['agendaBody','homeRows','content','results','resultTop','watchBody','watchTabs','jointRows','bestRows','sourceNote','archiveStatus','viewChanges']){
   const node=el(id);if(node)observer.observe(node,{childList:true})
  }
  for(const id of ['watch','detail','home','archive','layout','joint','best']){
   const node=el(id);if(node)observer.observe(node,{attributes:true,attributeFilter:['open','hidden','data-record']})
  }
 }
 window.addEventListener('storage',e=>{
  if(e.key!==null&&e.key!==key)return;
  try{
   const now=readDisk();
   if(!Object.entries(now).every(([k,v])=>valid(k,v)))throw Error();
   state=now;broken=false;refresh()
  }catch{broken=true;message('다른 탭에서 바뀐 기록을 읽지 못했어요. 새로고침해 주세요.')}
 });
 const idOk=id=>typeof id==='string'&&/^\d{1,20}$/.test(id);
 const noteOk=x=>typeof x==='string'&&x.length<=500;
 const instant=s=>!s||typeof s==='string'&&Number.isFinite(watchSeconds(s));
 const extraOK=c=>Array.isArray(c.list)&&c.list.length<=20000&&c.list.every(x=>
  shape(x)&&idOk(x.id)&&noteOk(x.note)&&instant(x.point)&&instant(x.duration));
 const union=(a,b)=>[...new Map([...a,...b].map(x=>[JSON.stringify(x),x])).values()];
 const conflictViews=new WeakMap();
 function conflicts(){
  if(!watchBox.open||watchTab!=='files'||watchEdit||!archiveReady)return;
  const source=broken?null:state.conflicts,c=source?.list||[];
  let box=el('wk-conflicts');
  if(!c.length){box?.remove();return}
  const index=watchIndex();
  const html='<summary>다른 기기의 메모·시점 '+c.length+'건</summary>'+c.map((x,i)=>{
   const v=index.get(x.id);
   return '<article class="wk-item"><b>'+safe(v?v.owner+' · '+v.title:'현재 열 수 없는 영상')+'</b><p class="watchMemo">'+safe([x.point,x.note].filter(Boolean).join(' · '))+'</p>'+
    '<details><summary>이 메모·시점 삭제</summary><p>가져온 이 항목만 지울까요? 이 기기의 기존 기록은 남아요.</p>'+
    '<div class="wk-row"><button type="button" data-remove-conflict="'+i+'">삭제 확인</button><button type="button" data-keep-conflict>취소</button></div></details></article>'
  }).join('');
  if(!box){
   box=document.createElement('details');box.id='wk-conflicts';box.className='wk-panel';watchBody.append(box)
  }
  // Preserve an open confirmation across redraws, but never apply it to a reordered list.
  const view=conflictViews.get(box);
  if(view?.source===source&&view.html===html)return;
  conflictViews.set(box,{source,html});box.innerHTML=html;
  box.onclick=e=>{
   const button=e.target.closest('button');
   if(!button)return;
   if(button.hasAttribute('data-keep-conflict')){
    const ask=button.closest('details');ask.open=false;ask.querySelector('summary').focus();return
   }
   const i=Number(button.dataset.removeConflict);
   if(!c[i]||broken||state.conflicts!==source){message('기록이 바뀌었어요. 목록을 다시 확인해 주세요.');refresh();return}
   if(!save('conflicts',{...source,list:c.filter((_,n)=>n!==i)}))return;
   conflicts();message('가져온 메모·시점 한 건을 삭제했어요.');
   (el('wk-conflicts')?.querySelector('summary')||watchBody.querySelector('[data-act="export"]'))?.focus()
  }
 }
 register('conflicts',{validate:extraOK,refresh:conflicts,merge:(a,b)=>({list:union(a.list||[],b.list)})});
 function validateAll(x){
  if(!shape(x)||!Object.entries(x).every(([k,v])=>valid(k,v)))throw Error('지원하지 않는 기록');
 }
 function backup(base){
  if(broken||stale())throw Error('기기 저장소');
  validateAll(state);
  return Object.keys(state).length?{...base,library:clone(state)}:base
 }
 function preview(data){
  if(broken||stale()||!shape(data)||!shape(data.items))throw Error('backup');
  const ext=Object.hasOwn(data,'library')?data.library:{};
  validateAll(ext);validateAll(state);
  if(!Object.entries(data.items).every(([id,v])=>idOk(id)&&shape(v)&&
    (v.note===undefined||noteOk(v.note))&&instant(v.point)&&instant(v.duration)&&
    (v.state===undefined||['','later','done'].includes(v.state))))throw Error('watch items');
  const {next,stars,shows,excluded}=mergeWatch(data);
  const merged=clone(state),rows=[];
  for(const [key,val] of Object.entries(ext)){
   merged[key]=Object.hasOwn(state,key)?modules.get(key).merge(clone(state[key]),clone(val)):clone(val)
  }
  const incoming=watchData(data,watchIndex());
  for(const [id,v] of Object.entries(incoming.items)){
   const own=watch.items[id];
   if(!own)continue;
   if((own.note&&v.note&&own.note!==v.note)||(own.point&&v.point&&(own.point!==v.point||own.duration!==v.duration)))
    rows.push({id,note:v.note||'',point:v.point||'',duration:v.duration||''})
  }
  if(rows.length)merged.conflicts={list:union(merged.conflicts?.list||[],rows)};
  validateAll(merged);
  const n=Object.keys(next.items).length-Object.keys(watch.items).length;
  const size=s=>JSON.stringify(s).length;
  const labels={plans:'대기·검색·재생 순서',moments:'장면 모음',discovery:'스포일러 설정',conflicts:'별도 메모'};
  const altered=Object.keys(merged).filter(k=>JSON.stringify(merged[k])!==JSON.stringify(state[k])).map(k=>labels[k]||k);
  if(size(merged)>8*1024*1024)throw Error('too large');
  const fingerprint=JSON.stringify([state,watch,[...saved],[...pins],data,merged]);
  return {merged,fingerprint,summary:'시청 기록 '+n+'건, 즐겨찾기 '+(stars.size-saved.size)+'건, 관심 시리즈 '+(shows.size-pins.size)+'건 추가 · 기존 메모와 다른 기록 '+rows.length+'건은 둘 다 보관 · 공개 확인 불가 '+excluded+'건 제외'+(altered.length?' · 변경 항목 '+altered.join(', '):'')}
 }
 function reviewBackup(data){
  const plan=preview(data);
  const old=el('wk-import');old?.remove();
  const tray=document.createElement('section');tray.className='wk-panel';tray.id='wk-import';
  tray.innerHTML='<h3>합치기 전 확인</h3><p>'+safe(plan.summary)+'</p><div class="wk-row"><button type="button" class="wk-btn" data-confirm>기록 합치기</button><button type="button" class="wk-btn" data-cancel>취소</button></div>';
  const input=el('watchFile');if(input)input.value='';
  const done=()=>{tray.remove();el('watchFile')?.previousElementSibling?.focus()};
  tray.querySelector('[data-cancel]').onclick=()=>{done();message('취소했습니다. 저장된 기록은 그대로입니다.')};
  tray.querySelector('[data-confirm]').onclick=()=>{
   try{
    if(preview(data).fingerprint!==plan.fingerprint)throw Error('changed');
    for(const [k,old] of snapshots)if(localStorage.getItem(k)!==old)throw Error('changed');
    restoreWatch(data, Object.keys(plan.merged).length?[key,plan.merged]:null);
    state=plan.merged;done();refresh();message('기존 기록과 합쳤습니다. 겹치는 메모는 백업·복원에서 볼 수 있어요.')
   }catch{done();message('합치지 못했습니다. 다른 탭의 변경과 저장 공간을 확인하고 다시 시도해 주세요.')}
  };
  const snapshots=[watchKey,savedKey,pinKey,key].map(k=>[k,localStorage.getItem(k)]);
  watchBody.append(tray);tray.querySelector('[data-confirm]').focus()
 }
 window.WakKit={read,save,register,message,refresh,backup,reviewBackup};
 observe();
 if(broken)message('기존 보관함을 읽을 수 없어 새 기록 저장을 멈췄어요.');
})();
