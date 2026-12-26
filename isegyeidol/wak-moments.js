// Personal moments are separate from the single resume point in wak.watch.v1.
(()=>{
'use strict';
const kit=window.WakKit;
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const only=(v,names)=>plain(v)&&Object.keys(v).every(k=>names.includes(k));
const title=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
const identity=x=>JSON.stringify([x.video,x.at,x.duration,x.label]);
function validate(v){
 if(!only(v,['items','groups']))return false;
 if(!Object.keys(v).length)return true;
 if(!Array.isArray(v.items)||!Array.isArray(v.groups))return false;
 const ids=new Set(),names=new Set(),known=new Set();
 for(const x of v.items){
  if(!only(x,['id','video','at','duration','label'])||typeof x.id!=='string'||!/^[a-f0-9]{24}$/.test(x.id)||ids.has(x.id)||
     typeof x.video!=='string'||!/^\d{1,20}$/.test(x.video)||!title(x.label,60)||
     !Number.isSafeInteger(x.at)||x.at<0||!Number.isSafeInteger(x.duration)||x.duration>3600000||x.at>=x.duration||
     known.has(identity(x)))return false;
  ids.add(x.id);known.add(identity(x))
 }
 for(const g of v.groups){
  if(!only(g,['name','ids'])||!title(g.name,40)||names.has(g.name)||!Array.isArray(g.ids)||
     g.ids.some(id=>!ids.has(id))||g.ids.length!==new Set(g.ids).size)return false;
  names.add(g.name)
 }
 return true
}
const clone=v=>({items:(v.items||[]).map(x=>({...x})),groups:(v.groups||[]).map(g=>({name:g.name,ids:[...g.ids]}))});
function merge(a,b){
 if(!validate(a)||!validate(b))throw Error('moments');
 const d=clone(a),map=new Map(),byKey=new Map(d.items.map(x=>[identity(x),x.id])),ids=new Set(d.items.map(x=>x.id));
 for(const x of b.items||[]){
  const same=byKey.get(identity(x));
  // Preview and confirmation must both assign the same key after a collision.
  let key=same||x.id;
  while(!same&&ids.has(key))key=(BigInt('0x'+key)+1n).toString(16).slice(-24).padStart(24,'0');
  map.set(x.id,key);
  if(!same){d.items.push({...x,id:key});ids.add(key)}
 }
 for(const incoming of b.groups||[]){
  const group=d.groups.find(g=>g.name===incoming.name),added=incoming.ids.map(id=>map.get(id));
  if(group)group.ids=[...new Set(group.ids.concat(added))];
  else d.groups.push({name:incoming.name,ids:added})
 }
 return d
}
function read(){
 const value=kit.read('moments');
 return validate(value)?clone(value):null
}
// Accept exactly one seek on the original public player. Do not retain URL parameters.
function timeOf(raw,video){
 const s=raw.trim();
 if(/^\d{1,7}$/.test(s))return Number(s);
 if(Number.isFinite(watchSeconds(s)))return watchSeconds(s);
 let u;
 try{u=new URL(s)}catch{return null}
 if(u.protocol!=='https:'||!['vod.sooplive.com','vod.sooplive.co.kr'].includes(u.host)||u.username||u.password||
    u.pathname!=='/player/'+video||u.searchParams.getAll('change_second').length!==1)return null;
 const at=u.searchParams.get('change_second');
 return /^\d{1,7}$/.test(at)?Number(at):null
}
function unavailableReason(id){
 const {id:current,reason,change}=videoReview(id);
 if(reason)return '원본 '+reason;
 if(current!==id)return '다시보기 교체';
 if(change.locked===1||videos.some(v=>v.originalId===id&&v.locked))return '구독 전용';
 return '공개 상태 확인 중'
}
const btn=(action,text,attrs='')=>'<button type="button" class="wk-btn" data-wm="'+action+'" '+attrs+'>'+text+'</button>';
const small=text=>'<small class="wk-muted">'+safe(text)+'</small>';
const play=(video,at,text)=>'<a class="wm-play" href="'+sceneLink(video,at)+'" target="_blank" rel="noopener noreferrer">'+safe(text)+' ↗</a>';
const held=(id,at)=>window.WakQuality?.hold?.(id,at);
const usable=(item,v)=>v&&publicVideo(v)&&watchSeconds(v.length)===item.duration&&item.at<item.duration;
let chosenSet=null;
function otherViews(x,v){
 const rows=viewSets.filter(r=>r[2].some(([person,id])=>person===v.person&&id===v.id));
 if(!rows.length)return small('이 장면과 대조할 합방 기록이 없어요.');
 if(rows.length===1)return compare(x,v,rows[0]);
 // One long replay can cover several distinct events with different participants.
 return small('이 영상에 합방이 여러 개 있어요. 원하는 방송을 골라 주세요.')+
  '<div class="wk-row">'+rows.map(row=>btn('event',safe(row[0]+' · '+row[1]),'data-set="'+viewSets.indexOf(row)+'" aria-pressed="'+(row===chosenSet)+'"')).join('')+'</div>'+
  (rows.includes(chosenSet)?compare(x,v,chosenSet):'')
}
function compare(x,v,row){
 const event=records.find(r=>r.key===row[0]&&r.kind==='합방'&&!r.cancelled&&viewSetOf(r)===row&&r.links.includes('v'+v.id));
 const views=event?perspectives(event):[];
 if(!views.some(other=>other.id===v.id))return small('현재 공개된 다른 멤버의 시점을 확인할 수 없어요.');
 const year=row[0].slice(0,4);
 if(row[3]===0){
  const state=sceneYears.get(year);
  return state==='wait'?small('시점 자료를 불러오고 있어요.'):
   btn('load',state==='failed'?'시점 자료 다시 시도':year+'년 시점 불러오기','data-year="'+year+'"')
 }
 const parts=clockOf(v),air=parts?.length?airAt(parts,x.at):null;
 if(air===null)return small('편집 또는 송출 중단으로 원본의 방송 시각을 확인하기 어려워요.');
 if(afterAdult(parts,air,true))return small('연령 제한 구간 때문에 시점이 달라질 수 있어요. 원래 장면만 열 수 있어요.');
 if(held(v.id,x.at))return small('이 시점은 오차를 검토하고 있어요. 원래 장면만 열 수 있어요.');
 const links=views.filter(o=>o.person!==v.person).map(o=>{
  const label=o.owner+jointPart(o),segments=clockOf(o);
  const gap=msg=>small(label+' · '+msg);
  if(!segments?.length)return gap('길이 변경 또는 시점 자료 없음');
  if(afterAdult(segments,air,true))return gap('연령 제한으로 시점 확인 불가');
  // secondAt allows five seconds of slack. A saved point requires an actual segment.
  if(!segments.some(([start,length])=>start<=air&&air<start+length))return gap('방송 시간이 겹치지 않거나 편집·송출 중단 구간');
  const at=secondAt(segments,air);
  if(!Number.isSafeInteger(at)||at<0||!(at<watchSeconds(o.length)))return gap('영상 범위 밖');
  if(held(o.id,at))return gap('시점 오차 검토 중');
  return play(o,at,label+' '+clockText(at))
 });
 return small('방송 시각 '+airText(air)+' · 한국 시간')+'<div class="wk-row">'+links.join('')+'</div>'
}
let selected='',expanded='',limit=16;
function card(x,index,d,group,order){
 const v=index.get(x.video),ok=usable(x,v),reason=!v?unavailableReason(x.video):'영상 길이 변경';
 const meta=v?safe(v.owner+' · '+v.key+' · '+v.title):'원본 정보를 숨겼습니다.';
 const stamp=clockText(x.at),recheck=v&&x.at<watchSeconds(v.length);
 const actions=ok?play(v,x.at,stamp+'부터 보기')+btn('share','이 장면 공유')+
  btn('views','다른 멤버 시점','aria-expanded="'+(expanded===x.id)+'" aria-controls="wm-views-'+x.id+'"'):
  small(reason+' · 저장한 시점 '+stamp)+(v?'<a href="https://vod.sooplive.com/player/'+x.video+'" target="_blank" rel="noopener noreferrer">처음부터 확인 ↗</a>'+
  (recheck?btn('confirm','시점 재확인 완료','data-duration="'+watchSeconds(v.length)+'"'):small('저장한 시점이 영상 끝을 넘었어요. 새 장면을 저장해 주세요.')):'');
 const sort=group?'<div class="wk-row">'+btn('up','↑ 위로',order?'':'disabled')+btn('down','↓ 아래로',order+1<group.ids.length?'':'disabled')+btn('exclude','모음에서 빼기')+'</div>':'';
 const add=d.groups.filter(g=>!g.ids.includes(x.id));
 const tags=d.groups.filter(g=>g.ids.includes(x.id)).map(g=>g.name);
 return '<li data-wm-id="'+x.id+'"><div class="wm-caption"><b>'+safe(x.label)+'</b><small>'+meta+'</small></div>'+
  '<div class="wk-row">'+actions+'</div>'+(ok?'<div id="wm-views-'+x.id+'" class="wm-views"'+(expanded===x.id?'>'+otherViews(x,v):' hidden>')+'</div>':'')+sort+
  '<details><summary>모음에 담기 · 관리</summary>'+
  (tags.length?small('담은 모음 · '+tags.join(' / ')):'')+
  '<div class="wk-row">'+add.map(g=>btn('assign','＋ '+safe(g.name),'data-group="'+safe(g.name)+'"')).join('')+
  (!d.groups.length?small('장면 모음 탭에서 모음을 먼저 만들어 주세요.'):'')+'</div>'+
  '<details><summary>저장한 장면 삭제</summary>'+small('모든 모음에서 이 장면이 빠져요. 기존 메모와 이어보기 위치는 남아요.')+
  '<div class="wk-row">'+btn('delete','장면 삭제 확인')+'</div></details></details></li>'
}
function watchWarnings(index){
 const notices=[];
 for(const [id,item] of Object.entries(watch.items)){
  const v=index.get(id);
  if(v&&(!item.point||savedPoint(item,v)))continue;
  const reason=v?'영상 길이 변경 · 시점 재확인':unavailableReason(id);
  notices.push('<div class="wm-warning">'+small(reason)+(v?btn('edit','시점 확인','data-vod="'+id+'"'):'')+
   (item.note?'<details><summary>보존한 내 메모</summary><p class="watchMemo">'+safe(item.note)+'</p></details>':'')+'</div>')
 }
 return notices.length?'<details class="wm-warnings"><summary>확인이 필요한 기존 기록 '+notices.length+'건</summary>'+notices.join('')+'</details>':''
}
function feedback(text){
 const status=el('wm-status');
 if(status)status.textContent=text;else watchMessage(text)
}
function save(d,text){
 if(!validate(d)||!kit.save('moments',d)){feedback('장면을 저장하지 못했어요. 저장 공간과 입력 내용을 확인해 주세요.');return false}
 refresh();feedback(text);return true
}
function savePoint(form){
 const v=watchIndex().get(watchEdit),input=el('wm-time'),label=el('wm-label'),at=timeOf(input.value,watchEdit);
 if(!v||v.length!==form.dataset.duration){feedback('영상이 바뀌었어요. 시청 관리를 다시 열어 주세요.');return}
 if(at===null||!(at<watchSeconds(v.length))){
  feedback('이 영상의 0초부터 끝나기 전까지 입력해 주세요. 다른 영상 주소와 음수는 쓸 수 없어요.');input.focus();return
 }
 const d=read(),x={id:uid(),video:v.id,at,duration:watchSeconds(v.length),label:label.value.trim()||clockText(at)};
 if(!d)return feedback('기존 기록을 읽을 수 없어 저장하지 않았어요.');
 if(d.items.some(other=>identity(other)===identity(x)))return feedback('같은 이름과 시점의 장면이 이미 있어요.');
 d.items.unshift(x);
 if(save(d,'장면을 저장했어요. 이어보기 위치와 메모는 그대로예요.')){form.reset();input.focus()}
}
function createGroup(){
 const input=el('wm-name'),name=input.value.trim(),d=read();
 if(!d||!title(name,40))return feedback('모음 이름을 40자 안으로 적어 주세요.');
 if(d.groups.some(g=>g.name===name))return feedback('같은 이름의 모음이 있어요.');
 d.groups.push({name,ids:[]});
 if(save(d,'새 모음을 만들었어요. 장면 아래의 ‘모음에 담기’를 눌러 추가하세요.'))input.value=''
}
function installer(editor,v){
 const section=document.createElement('section');
 section.id=editor?'wm-editor':'wm-library';section.className='wk-panel wm';section.setAttribute('aria-label',editor?'이 영상의 장면 저장':'장면 모음');
 if(editor){
  section.innerHTML='<div class="wk-row"><h3 class="wk-title">이 영상의 장면</h3>'+btn('library','장면 모음 열기')+'</div>'+
   '<form id="wm-save" data-duration="'+safe(v.length)+'"><label>장면 시점<input id="wm-time" required autocomplete="off" maxlength="1000" placeholder="21:56 또는 숲 다시보기 링크"></label>'+
   small('분:초, 시:분:초, 초 단위 숫자 또는 시점이 담긴 이 영상의 주소를 넣으세요.')+
   '<label>장면 이름 (선택)<input id="wm-label" maxlength="60" placeholder="첫 문제" autocomplete="off"></label>'+
   '<div class="wk-row"><button class="watchMain" type="submit">장면 저장</button>'+btn('resume','이어보기 시점 사용','hidden')+'</div></form>';
  section.querySelector('form').onsubmit=e=>{e.preventDefault();savePoint(e.currentTarget)};
  watchBody.append(section)
 }else{
  section.innerHTML='<h3 class="wk-title">장면 모음</h3><div id="wm-groups" class="wk-row" role="group" aria-label="내 장면 모음"></div>'+
   '<form id="wm-create" class="wk-row"><input id="wm-name" maxlength="40" required aria-label="새 모음 이름" placeholder="새 모음 이름" autocomplete="off"><button type="submit">모음 만들기</button></form>';
  section.querySelector('form').onsubmit=e=>{e.preventDefault();createGroup()};
  watchBody.replaceChildren(section)
 }
 section.insertAdjacentHTML('beforeend','<p role="status" id="wm-status"></p><div id="wm-list"></div>');
 return section
}
const htmlCache=new WeakMap();
function patch(node,html){
 if(htmlCache.get(node)===html)return;
 const focus=document.activeElement,inside=node.contains(focus),card=focus?.closest('[data-wm-id]');
 const open=new Set([...node.querySelectorAll('li>details[open]')].map(e=>e.parentElement.dataset.wmId));
 node.innerHTML=html;htmlCache.set(node,html);
 for(const id of open){const box=node.querySelector('[data-wm-id="'+id+'"]>details');if(box)box.open=true}
 if(inside){
  const root=card?node.querySelector('[data-wm-id="'+card.dataset.wmId+'"]'):node;
  const next=root&&[...root.querySelectorAll('[data-wm]')].find(b=>!b.disabled&&b.dataset.wm===focus.dataset.wm&&b.dataset.group===focus.dataset.group&&b.dataset.set===focus.dataset.set);
  const target=next||root?.querySelector('summary')||node.querySelector('button:not([disabled])')||el('wm-time')||el('wm-name');
  target?.focus({preventScroll:true})
 }
}
function guardResume(v){
 const item=watch.items[v.id],stale=item?.point&&!savedPoint(item,v),guard=el('wm-guard');
 if(!stale){guard?.remove();return}
 if(guard?.dataset.source===item.point+'@'+v.length)return;
 guard?.remove();
 const next=document.createElement('label');
 next.id='wm-guard';next.dataset.source=item.point+'@'+v.length;
 next.innerHTML='<input type="checkbox">영상 길이가 바뀌었어요. 예전 위치가 맞는지 확인했습니다.';
 el('watchPoint').closest('label').after(next);
}
watchBox.addEventListener('submit',e=>{
 if(e.target.id!=='watchForm')return;
 const guard=el('wm-guard'),s=el('watchPoint').value.trim();
 if(guard&&!guard.querySelector('input').checked&&s&&watchSeconds(s)===watchSeconds(watch.items[watchEdit]?.point)){
  e.preventDefault();e.stopImmediatePropagation();feedback('같은 위치를 유지하려면 변경된 영상에서 시점을 먼저 확인해 주세요.');
  guard.querySelector('input').focus()
 }
},true);
watchBox.addEventListener('submit',e=>{if(e.target.id==='watchForm')queueMicrotask(refresh)});
function refresh(){
 if(!watchBox.open)return;
 const editor=!!watchEdit;
 if(editor&&!el('watchForm')||!editor&&(watchTab!=='moments'||!archiveReady))return;
 const index=watchIndex(),v=index.get(watchEdit);
 if(editor&&!v)return;
 const host=el(editor?'wm-editor':'wm-library')||installer(editor,v);
 const d=read();
 if(!d)return feedback('저장한 장면을 읽을 수 없어요. 기존 기록을 유지합니다.');
 if(editor){
  guardResume(v);
  const b=host.querySelector('[data-wm="resume"]'),item=watch.items[v.id];
  const hide=!item?.point||!savedPoint(item,v);
  if(hide!==b.hidden)b.hidden=hide
 }
 const group=!editor&&d.groups.find(g=>g.name===selected);
 if(!editor){
  if(!group)selected='';
  patch(el('wm-groups'),[{name:'',ids:d.items},...d.groups].map(g=>btn('select',safe(g.name||'전체 장면')+' '+g.ids.length,
   'data-group="'+safe(g.name)+'" aria-pressed="'+(selected===g.name)+'"')).join(''))
 }
 const lookup=new Map(d.items.map(x=>[x.id,x]));
 const rows=editor?d.items.filter(x=>x.video===v.id):group?group.ids.map(id=>lookup.get(id)):d.items;
 const empty=editor?'다시 보고 싶은 장면을 여러 개 저장할 수 있어요.':group?'전체 장면에서 이 모음에 담을 장면을 골라 주세요.':'다시보기의 ⋯ → 시청 관리에서 장면을 저장해 보세요.';
 const list=rows.length?'<ol>'+rows.slice(0,limit).map((x,i)=>card(x,index,d,group,i)).join('')+'</ol>'+(rows.length>limit?btn('more','장면 더 보기'):''):small(empty);
 patch(el('wm-list'),list+(group?'<details><summary>모음 삭제</summary>'+small('저장한 장면은 전체 장면에 남아요.')+btn('drop','모음 삭제 확인')+'</details>':'')+(!editor?watchWarnings(index):''))
}
async function share(x,v){
 const url=sceneLink(v,x.at);
 try{
  if(navigator.share)await navigator.share({url});else {await navigator.clipboard.writeText(url);feedback('이 장면의 숲 링크만 복사했어요.')}
 }catch(err){
  if(err.name!=='AbortError')window.prompt('장면 주소를 복사해 주세요.',url)
 }
}
watchBox.addEventListener('click',e=>{
 const b=e.target.closest('button[data-wm]');
 if(!b||b.disabled)return;
 const {wm,group:name}=b.dataset;
 if(wm==='library'){selected='';watchChoose('moments');return}
 if(wm==='edit'){openWatch(b.dataset.vod);return}
 if(wm==='resume'){
  const v=watchIndex().get(watchEdit),item=watch.items[watchEdit];
  if(v&&item?.point&&savedPoint(item,v)){el('wm-time').value=item.point;el('wm-label').focus()}
  return
 }
 if(wm==='select'){selected=name;expanded='';limit=16;refresh();return}
 if(wm==='more'){limit+=16;refresh();return}
 const d=read();if(!d)return;
 const group=d.groups.find(g=>g.name===selected);
 if(wm==='drop'&&group){d.groups=d.groups.filter(g=>g!==group);save(d,'모음만 삭제했어요.');return}
 const x=d.items.find(item=>item.id===b.closest('[data-wm-id]')?.dataset.wmId);
 if(!x)return;
 const v=watchIndex().get(x.video);
 if(wm==='load'){
  const year=b.dataset.year;
  if(sceneYears.get(year)!=='wait')loadScenes(year);
  refresh();
  const timer=setInterval(()=>{if(!watchBox.open||sceneYears.get(year)!=='wait'){clearInterval(timer);refresh()}},250);
  return
 }
 if(wm==='event'){chosenSet=viewSets[Number(b.dataset.set)];refresh();return}
 if(wm==='views'||wm==='share'){
  if(!usable(x,v)){refresh();return}
  if(wm==='share'){share(x,v);return}
  chosenSet=null;expanded=expanded===x.id?'':x.id;refresh();return
 }
 if(wm==='confirm'){
  if(!v||Number(b.dataset.duration)!==watchSeconds(v.length)||x.at>=watchSeconds(v.length)){refresh();return}
  x.duration=watchSeconds(v.length);
  if(!validate(d))return feedback('같은 시점과 이름의 장면이 이미 있어요.');
  save(d,'새 영상 길이로 시점을 다시 저장했어요.');return
 }
 if(wm==='delete'){
  d.items=d.items.filter(item=>item.id!==x.id);
  for(const g of d.groups)g.ids=g.ids.filter(id=>id!==x.id);
  save(d,'선택한 장면을 삭제했어요.');return
 }
 if(wm==='assign'){
  const dest=d.groups.find(g=>g.name===name);if(!dest||dest.ids.includes(x.id))return;
  dest.ids.push(x.id);save(d,'장면을 모음에 담았어요.');return
 }
 if(!group)return;
 const idx=group.ids.indexOf(x.id);
 if(idx<0)return;
 if(wm==='exclude'){group.ids.splice(idx,1);save(d,'이 모음에서만 뺐어요.');return}
 if(wm==='up'||wm==='down'){
  const to=idx+(wm==='up'?-1:1);
  if(to<0||to>=group.ids.length)return;
  [group.ids[idx],group.ids[to]]=[group.ids[to],group.ids[idx]];
  save(d,'모음 순서를 바꿨어요.')
 }
});
const style=document.createElement('style');
style.textContent=`
#watch .wm{margin-top:16px;overflow-wrap:anywhere;color:var(--ink)}
#watch .wm :is(button,a,input,summary){min-height:44px;white-space:normal;overflow-wrap:anywhere;max-width:100%;line-height:1.45}
#watch .wm :is(a,summary){display:flex;align-items:center;cursor:pointer}
#watch .wm summary::before{content:'＋';padding-right:6px}#watch .wm details[open]>summary::before{content:'−'}
#watch .wm .wk-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:8px 0}
#watch .wm h3{margin:0 auto 0 0}
#wm-create input{flex:1 1 130px;min-width:0}
#watch .wm ol{list-style:none;padding:0;margin:10px 0}
#watch .wm li,.wm-warning{padding:14px 0;border-top:1px solid var(--div);scroll-margin-top:72px}
#watch .wm small{display:block;line-height:1.55}
#watch .wm .wm-play{font-variant-numeric:tabular-nums;font-weight:700}
#watch .wm .wm-views:not([hidden]),#watch #wm-status:not(:empty){padding:10px;border-radius:10px;border:1px solid var(--div);background:var(--lite)}
#watch #wm-guard{display:flex;gap:8px;align-items:center}
#watch #wm-guard input{width:20px;min-width:20px;height:20px}
#watch .wm [hidden]{display:none!important}
`;
document.head.append(style);
watchLabels.moments='장면 모음';
kit.register('moments',{refresh,validate,merge});
})();
