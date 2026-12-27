// Shared by the calendar, report lookup and the local quality check. No requests or storage.
(function(){
 'use strict';
 // replay-review.md, recorded SOOP player readings. A reading is not the first frame of a common action.
 // [original video, requested second, observed second, channel, posting date, duration].
 const readings=[
  ["215586065",7600,7605,2,"2026-12-18","4:39:19"],
  ["215576469",10415,10418,3,"2026-12-17","3:46:15"],
  ["215607133",8381,8391,6,"2026-12-18","10:08:27"],
  ["180557475",15994,15996,0,"2025-12-13","10:06:41"],
  ["180548573",6681,6683,2,"2025-12-13","5:48:42"],
  ["180541349",9145,9148,5,"2025-12-13","5:24:30"],
  ["145466543",14194,14196,0,"2024-12-18","6:41:59"],
  ["145456753",25487,25489,3,"2024-12-18","7:43:52"],
  ["145454005",26032,26039,5,"2024-12-18","7:29:06"],
  ["205691077",13080,3,2,"2026-08-30","7:52:42"],
  ["205701589",1701,1705,3,"2026-08-30","6:24:31"],
  ["216110589",1316,1318,2,"2026-12-24","5:27:11"],
  ["216122931",5220,5222,5,"2026-12-24","9:43:58"],
  ["125853891",926,null,5,"2024-05-26","15:26"],
  ["147909247",16337,16339,0,"2025-01-12","7:49:30"],
  ["204350261",3161,3163,0,"2026-08-15","1:24:16"],
  ["183405629",2392,2394,1,"2026-01-11","3:12:42"],
  ["214620345",7186,7188,2,"2026-12-07","6:03:36"],
  ["118588347",25223,25224,3,"2024-03-10","7:17:08"],
  ["215587851",18372,18374,4,"2026-12-18","5:13:56"],
  ["208093257",12310,12312,4,"2026-09-26","4:08:04"],
  ["180908697",13279,13281,5,"2025-12-17","3:46:47"],
  ["156060753",4812,4813,6,"2025-04-03","6:18:24"],
  ["191469961",3335,3337,6,"2026-04-01","3:11:04"],
 ];
 const seconds=value=>typeof value==='string'&&/^(?:\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(value)?value.split(':').reduce((n,x)=>60*n+Number(x),0):NaN;
 const point=(t,length)=>Number.isSafeInteger(t)&&t>=0&&t<seconds(length);
 const same=(row,v)=>!!v&&v.id===row[0]&&v.originalId===v.id&&!v.locked&&v.person===row[3]&&v.posted===row[4]&&v.length===row[5];
 const known=new Map(readings.map(row=>[row[0]+':'+row[1],row]));
 const lookup=id=>typeof videos==='undefined'?null:videos.find(v=>v.id===id);
 function reading(id,t,v){
  const row=known.get(id+':'+t);
  if(!row||!same(row,v)||!point(t,v.length))return null;
  if(typeof publicVideo==='function'&&!publicVideo(v))return null;
  return row
 }
 // Only reviewer-approved comparisons belong here. The offline report never writes this list.
 const approvedGroups=[
  {day:'2024-12-17',clock:'24:46:21',points:[
   {id:'145456753',person:3,posted:'2024-12-18',length:'7:43:52',second:25487,first:25530,marker:'초록 손글씨 둘째 줄의 ㅇ이 닫힘',reference:true},
   {id:'145454005',person:5,posted:'2024-12-18',length:'7:29:06',second:26032,first:26071,marker:'초록 손글씨 둘째 줄의 ㅇ이 닫힘'}
  ]},
  {day:'2026-08-29',clock:'20:53:31',points:[
   {id:'205712919',person:0,posted:'2026-08-30',length:'10:49:44',second:4550,first:4565,marker:'게임 로비에 접속 종료 문구가 뜸',reference:true},
   {id:'205701589',person:3,posted:'2026-08-30',length:'6:24:31',second:1701,first:1714,marker:'게임 로비에 접속 종료 문구가 뜸'}
  ]}
 ];
 const held=new Set();
 for(const {points:group} of approvedGroups)compare(group).forEach((result,i)=>{
  if(result.state==='hold')held.add(group[i].id+':'+group[i].second)
 });
 function hold(id,t){
  const row=known.get(id+':'+t);
  return held.has(id+':'+t)||!!row&&(row[2]===null||Math.abs(row[2]-row[1])>15)
 }
 function proof(id,t,v){
  if(hold(id,t))return '시점 확인 중';
  if(reading(id,t,v||lookup(id)))return '재생 확인';
  v=v||lookup(id);
  if(!v||v.id!==id||typeof publicVideo!=='function'||!publicVideo(v))return '';
  const entry=playerYears.get(v.posted.slice(0,4))?.[id]||playerEmbedded[id];
  if(validPlayer(v,entry)){
   if(entry[4].some(([s])=>s===t))return '숲 챕터';
   if(entry[5].includes(t))return '숲 AI 챕터'
  }
  if(chaptersFor(v).some(([s])=>s===t))return '댓글 기준';
  return ''
 }
 // A shared marker means the same action/subtitle at its first appearance. Never compare elapsed
 // player positions directly across channels. The reference channel is chosen by a reviewer.
 function compare(group){
  const valid=r=>r&&typeof r.id==='string'&&/^\d{1,20}$/.test(r.id)&&Number.isInteger(r.person)&&r.person>=0&&r.person<=6&&point(r.second,r.length);
  const seen=r=>valid(r)&&point(r.first,r.length)&&typeof r.marker==='string'&&!!r.marker.trim();
  const refs=group.filter(r=>r?.reference===true&&seen(r)&&!r.different);
  const ref=refs.length===1?refs[0]:null;
  return group.map(r=>{
   if(!valid(r))return {state:'unknown'};
   if(r.different===true)return {state:'hold'};
   if(!ref||!seen(r)||ref.marker!==r.marker||!group.some(x=>seen(x)&&!x.different&&x.marker===ref.marker&&x.person!==ref.person&&x.id!==ref.id))return {state:'unknown'};
   const offset=(r.first-r.second)-(ref.first-ref.second);
   return {state:Math.abs(offset)>15?'hold':'matched',offset}
  })
 }
 function resultURL(value){
  if(!value||typeof value.id!=='string'||!/^\d{1,20}$/.test(value.id)||!point(value.second,value.length)||hold(value.id,value.second))return null;
  return 'https://vod.sooplive.com/player/'+value.id+'?change_second='+value.second
 }
 function showResult(out,map,handle){
  if(map[handle]!=='verified')return;
  const value=map._results?.[handle],url=resultURL(value);
  if(!url)return;
  const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  a.textContent='수정된 구간 열기 · '+value.second+'초부터 (새 창)';
  out.append(document.createElement('br'),a)
 }
 if(typeof module!=='undefined'&&module.exports){
  module.exports={approvedGroups,held,readings,same,seconds,point,hold,reading,compare,resultURL,showResult};
  return
 }
 window.WakQuality={hold,proof,showResult};
 if(!window.WakKit)return;
 function panel(host,cls,title,lines){
  if(!host)return;
  const key=JSON.stringify([title,lines]);
  let d=host.querySelector('.'+cls);
  if(d&&d.qualityKey===key)return;
  if(!lines.length){d?.remove();return}
  const summary=document.createElement('summary');summary.textContent=title;
  const rows=lines.map(text=>{const p=document.createElement('p');p.textContent=text;p.className='wk-muted';return p});
  if(!d){d=document.createElement('details');d.className='wk-panel '+cls;host.append(d)}
  d.qualityKey=key;d.replaceChildren(summary,...rows)
 }
 const observer=new MutationObserver(()=>window.WakKit.refresh());
 let previousLinks;
 // Never extend one verified action to a different seek, or to a changed recording.
 function comparison(id,t){
  const group=approvedGroups.find(g=>g.points.some(p=>p.id===id&&p.second===t));
  if(!group)return '';
  const {points}=group;
  for(const p of points){
   const v=lookup(p.id);
   if(!publicVideo(v)||v.person!==p.person||v.posted!==p.posted||v.length!==p.length||hold(p.id,p.second))return ''
  }
  const i=points.findIndex(p=>p.id===id),result=compare(points)[i],p=points[i];
  if(result.state!=='matched')return '';
  const label=p.reference?'기준':Math.abs(result.offset)+'초 '+(result.offset<0?'빠름':result.offset>0?'느림':'차이');
  return ' · '+p.marker+' '+clockText(p.first)+' ('+label+')'
 }
 function refresh(){
  const host=document.querySelector('#detail[open] #content .viewSet');
  const links=host?.querySelector('.viewLinks');
  if(links!==previousLinks){
   observer.disconnect();
   if(links)observer.observe(links,{childList:true});
   previousLinks=links
  }
  if(host){
   const lines=[];
   for(const a of host.querySelectorAll('.viewLinks a[href*="change_second="]')){
    const pair=a.href.match(/^https:\/\/vod\.sooplive\.com\/player\/(\d+)\?change_second=(\d+)$/);
    if(!pair)continue;
    const v=lookup(pair[1]),t=Number(pair[2]);
    if(!v||!publicVideo(v))continue;
    const row=reading(v.id,t,v);
    lines.push(v.owner+' '+clockText(t)+' · '+(proof(v.id,t,v)||'방송 시각 기준')+(row&&!hold(v.id,t)?' (관측 '+clockText(row[2])+')':'')+comparison(v.id,t))
   }
   if(lines.length)lines.push('재생 확인은 해당 영상의 지정 시점에서 화면을 확인했다는 뜻입니다. 같은 동작의 시작 시각은 별도로 대조합니다.');
   panel(host,'wk-evidence','장면별 확인 근거',lines)
  }
  for(const parts of document.querySelectorAll('.videoCard .videoParts:not([hidden])')){
   const id=parts.closest('.videoCard').querySelector('[data-save]')?.dataset.save;
   const v=id&&lookup(id),lines=[];
   if(v&&publicVideo(v)){
    const shown=new Set();
    for(const a of parts.querySelectorAll('a[href*="change_second="]')){
     const pair=a.href.match(/^https:\/\/vod\.sooplive\.com\/player\/(\d+)\?change_second=(\d+)$/);
     if(!pair||pair[1]!==id||shown.has(pair[2]))continue;
     const t=+pair[2],row=reading(id,t,v);
     if(!row||hold(id,t))continue;
     shown.add(pair[2]);
     lines.push(clockText(t)+' · 재생 확인 (관측 '+clockText(row[2])+')')
    }
   }
   panel(parts,'wk-readings','재생 확인 기록',lines)
  }
  const guide=document.querySelector('#guideBox[open] .guideBody');
  if(guide){
   const lines=['공지 확인 '+(notices.checked||'기록 없음')+' · 다시보기 전체 채널 확인 '+(syncMeta.vodChecked||'기록 없음'),
    '생방송 수집 '+(notices.liveChecked||'기록 없음')+' · 채널별 시각은 마지막 방송 관측입니다. 조회에 실패한 시각은 포함하지 않습니다.'];
   names.slice(0,7).forEach((name,i)=>{
    const seen=(notices.live||[]).filter(v=>v.member===i).map(v=>v.seen).sort().at(-1);
    lines.push(name+' · '+(seen||'관측 기록 없음'))
   });
   panel(guide,'wk-freshness','자료 확인 시각 · 한국 시간',lines)
  }
 }
 const guide=document.getElementById('guideBox');
 if(guide)new MutationObserver(()=>window.WakKit.refresh()).observe(guide,{attributes:true,attributeFilter:['open']});
 document.addEventListener('click',e=>{if(e.target.closest?.('[data-fold="videoParts"],.playerChapters summary'))window.WakKit.refresh()});
 window.WakKit.register('quality',{refresh})
})();
