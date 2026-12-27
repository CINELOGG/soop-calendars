'use strict';
const dlg=$('dialog'),sheet=$('sheet'),num=x=>Math.floor(x).toLocaleString('ko-KR');
const key='wak-timeattack-map1-v1';
let db={name:'테스터',pilots:{},audio:true,selected:0},storageOK=true;
try{const v=JSON.parse(localStorage.getItem(key));if(v?.pilots&&Karts[v.selected])db=v}catch{storageOK=false}
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{storageOK=false}}
const blank=()=>({runs:0,total:0,dist:0,turns:0,perfect:0,off:0,used:0,top:null});
// Keep existing stadium runs in place. Other maps use independent score tables.
db.hardPilots??={};db.feverPilots??={};db.trackPilots??={};db.mapPilots??={};
delete db.difficulty;
selectTrack(db.trackId);
function table(){
 if(activeTrack.id==='stadium')return db.trackPilots;
 return db.mapPilots['@'+activeTrack.id]??={}
}
const numberOfTrack=t=>'MAP '+String(tracks.indexOf(t)+1).padStart(2,'0');
const venue=()=>numberOfTrack(activeTrack)+' '+activeTrack.name;
function bestInMap(){
 const best=Math.max(0,...mine().map(s=>s.top?.pts||0));
 $('bestScore').textContent=best?num(best)+'점':'–'
}
function mine(){return table()['@'+db.name]??=Karts.map(blank)}
const selected=()=>db.selected;
let p=initial(selected()),state='menu',down=false,space=false,clock=0,acc=0,last=0,activePointer=null,dialogClose=null,flash=0,noteLevel=0,view=0;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const {tone:beep,unlock}=raceSound;
function soundIcon(){
 $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="'+(db.audio?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6')+'"/></svg><span>음향</span>';
 const label='음향 설정 및 배경음악'+(db.audio?'':' (음소거 중)');
 $('sound').setAttribute('aria-label',label);$('sound').title=label;
 $('soundTip').hidden=db.audio;
 if($('mixMute'))$('mixMute').textContent=db.audio?'게임 소리 끄기':'게임 소리 켜기';
}
function toggleSound(){
 db.audio=!db.audio;
 if(db.audio){unlock();beep(630)}else raceSound.stop();
 soundIcon();save()
}
$('sound').onclick=()=>audioSettings(false);
$('soundTip').onclick=toggleSound;
soundIcon();
function pick(i){
 db.selected=i;p=initial(i);const [name,col,,skill,trait]=Karts[i];
 for(const [j,x] of Array.from($('roster').children).entries())x.setAttribute('aria-pressed',String(i===j));
 $('kartName').textContent=name;$('skill').textContent=i===0?skillText(p):skill;$('trait').textContent=handlingText(i);
 document.documentElement.style.setProperty('--accent',col);save()
}
Karts.forEach((k,i)=>{
 let btn=document.createElement('button');btn.className='pick';btn.innerHTML='<canvas></canvas>'+k[0];btn.onclick=()=>{unlock();beep(430+45*i);pick(i)};btn.setAttribute('aria-label',k[0]+' 카트');
 $('roster').append(btn);thumbnail(btn.firstChild,i)
});
function changeTrack(id){
 if(state!=='menu')return;
 selectTrack(id);
 db.trackId=activeTrack.id;
 for(const b of $('venue').children)b.setAttribute('aria-pressed',String(b.dataset.map===activeTrack.id));
 $('progress').hidden=!activeTrack.finish;
 $('race').classList.toggle('journey',!!activeTrack.finish);
 pick(selected());bestInMap()
}
for(const t of tracks){
 const b=document.createElement('button');
 b.dataset.map=t.id;
 b.innerHTML='<span>'+numberOfTrack(t)+'</span><strong>'+esc(t.name)+'</strong><small>'+(t.finish?'5 km':'∞')+'</small>';
 b.onclick=()=>{changeTrack(t.id);b.blur();unlock();beep(t.finish?680:490)};
 $('venue').append(b)
}
changeTrack(db.trackId);
const actions=(a,b,sa='다시 달리기',sb='카트 선택')=>'<div class="actions"><button class="soft" data-action="'+b+'">'+sb+'</button><button class="yellow" data-action="'+a+'">'+sa+'</button></div>';
function show(title,html,close=hide){
 dialogClose=close;sheet.innerHTML='<div class="top"><h2>'+title+'</h2><button class="close" aria-label="닫기" data-action="close">×</button></div>'+html;
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function hide(){raceSound.stop();dlg.close();delete dlg.dataset.wreck;dialogClose=null;document.activeElement?.blur()}
dlg.addEventListener('cancel',e=>{e.preventDefault();dialogClose?.()});
// Navigation only. No embedded player, media requests or audio cache for external clips.
function outbound(url,body){
 return '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+body+'</a>'
}
function resultCaption(id,line){
 const url=resultUrl(id,line);
 if(!url)return esc(line);
 const label=url.startsWith('https://www.sooplive.com/station/')?'SOOP 원문 ↗':'SOOP ↗';
 return outbound(url,esc(line)+' <b>'+label+'</b>')
}
const songs=[
 ['RE : WIND','ZuttYdmPfzU'],['KIDDING','93mZo1XTH5I'],['Another World','JtETM1FFA6I'],
 ['REBELS','y-klhPVFblg'],['Nameless','97b2L28I5Yg'],['Be My Light','3cEUPoPXz7E'],
 ['Smile For You','tGMwZ0O2-Oc']
];
const songLink=id=>'https://www.youtube.com/watch?v='+id;
const songPick=$('songPick'),songPlay=$('songPlay');
songPick.innerHTML=songs.map(([name,id])=>'<option value="'+id+'">'+esc(name)+'</option>').join('');
function chooseSong(id){
 const [name,video]=songs.find(song=>song[1]===id)||songs[0];
 songPick.value=video;
 songPlay.href=songLink(video);
 songPlay.title=name+' · YouTube에서 재생 (새 탭)';
 songPlay.setAttribute('aria-label',songPlay.title);
 if(db.songId!==video){db.songId=video;save()}
}
chooseSong(db.songId);
songPick.onchange=()=>chooseSong(songPick.value);
function audioSettings(paused){
 const controls=[['master','전체'],['engine','엔진·배기'],['effects','효과음'],['voice','캐릭터 음성']];
 const rows=controls.map(([key,name])=>
  '<label for="mix-'+key+'">'+name+'<input type="range" min="0" max="100" id="mix-'+key+'" value="'+raceSound.level(key)+'"><output id="pct-'+key+'" for="mix-'+key+'">'+raceSound.level(key)+'%</output></label>'
 ).join('');
 show('음향 설정','<section class="mixer"><div class="driveMode" role="group" aria-label="주행음"><strong>주행음</strong><button id="basicMode">기본</button><button id="f1Mode">F1 모드</button></div>'+
  '<p id="driveDescription"></p>'+rows+
  '<div class="mixActions"><button class="soft" id="mixMute"></button><button class="soft" id="mixDefault">기본값 복원</button></div>'+
  raceSound.panel()+'</section>'+
  localMusic.settings()+
  '<section class="soundtrack"><div><strong>이세계아이돌</strong>'+outbound('https://www.youtube.com/@isegyeidol_ofcl','공식 채널 ↗')+'</div>'+
  '<p>곡을 누르면 새 탭에서 열려요. 음악 음량은 YouTube에서 조절하세요.</p>'+
  '<div class="songs">'+songs.map(([name,id])=>outbound(songLink(id),name+' ↗')).join('')+'</div></section>'+
  '<button class="yellow mixDone" data-action="close">'+(paused?'일시정지 화면으로':'완료')+'</button>',
  paused?()=>{raceSound.stop();pauseMenu()}:hide);
 localMusic.bindSettings();
 sheet.querySelectorAll('.songs a').forEach((link,i)=>{
  link.onclick=()=>{localMusic.pause();chooseSong(songs[i][1])}
 });
 function update(){
  const f1=db.driveSound==='f1';
  $('basicMode').setAttribute('aria-pressed',String(!f1));
  $('f1Mode').setAttribute('aria-pressed',String(f1));
  $('driveDescription').textContent=f1?'속도에 따라 배기음과 바람 소리가 커져요.':'출발 후에는 은은한 엔진음으로 달려요.';
  for(const [key] of controls){
   const value=raceSound.level(key);
   $('mix-'+key).value=value;
   $('mix-'+key).setAttribute('aria-valuetext',value+'%');
   $('pct-'+key).textContent=value+'%'
  }
  raceSound.sync()
 }
 for(const [key] of controls){
  $('mix-'+key).oninput=e=>{
   db.mix={...db.mix,[key]:Number(e.target.value)};
   update();save()
  }
 }
 $('basicMode').onclick=()=>{db.driveSound='basic';update();save()};
 $('f1Mode').onclick=()=>{db.driveSound='f1';update();save()};
 $('mixMute').onclick=()=>{toggleSound();raceSound.bindPanel(selected())};
 $('mixDefault').onclick=()=>{
  db.mix={};db.driveSound='basic';update();save()
 };
 soundIcon();update();raceSound.bindPanel(selected())
}
function itinerary(){
 if(!activeTrack.finish)return '';
 return '<section class="guideTrail"><b>왕궁까지 5 km</b><ol>'+activeTrack.stages.map((name,i)=>
  '<li><canvas width="126" height="126" aria-hidden="true"></canvas><div><small>'+i+' – '+(i+1)+' km</small>'+name+'</div><div>'+encounters[i].name+'<strong>−'+num(encounters[i].loss)+'점</strong></div></li>').join('')+
  '</ol><p>동전은 한 줄로 이어지다가 몹 근처에서 두세 줄로 퍼져요. 몹 바로 앞에서는 동전이 있는 쪽이 안전해요. 붉은 타원에 닿으면 점수만 깎여요.</p>'+
  '<p>던모로 빙판에서는 조금 일찍 꺾으세요. 아이언포지에서는 대용광로를 한 바퀴 돌아 왕궁에 도착하면 완주예요. 5,000m에 닿는 순간 연료가 떨어지거나 코스를 벗어나도 완주로 인정해요.</p></section>'
}
function details(k){
 return Karts[k][5]+(activeTrack.finish&&k===0?' 남은 거리가 100m보다 짧으면 왕궁까지만 이동해요.':'')
}
function help(){
 show('주행 방법 · '+esc(activeTrack.name),itinerary()+
  '<h3>누르면 오른쪽, 떼면 왼쪽</h3><p>오른쪽부터 빨간불이 하나씩 켜져요. 다섯 개가 한꺼번에 꺼지는 순간 출발해요. 처음 24m는 자동으로 직진해요. 터치나 마우스, 스페이스바로 조작하세요. 화면 위 Ⅱ 또는 ESC로 잠시 멈출 수 있어요.</p>'+
  '<h3>코너와 드리프트</h3><p>표지판을 보고 미리 방향을 바꾸세요. 커브 꼭짓점 전후 12m에서 꺾으면 카트에 따라 최대 8~19% 감속해요. 중앙 가까이에서 전후 5.5m 안에 꺾으면 노란 불꽃과 함께 200점, 연료 '+activeTrack.fuel.drift+', 짧은 가속을 얻어요.</p>'+
  '<h3>동전 콤보</h3><p>동전을 '+comboWindow+'초 안에 이어 먹으면 '+comboSize+'콤보마다 '+comboValue+'점, 피버 중에는 '+(comboValue*2)+'점을 더 받아요. 징버거의 빵사와로 모은 동전도 하나씩 세요. 몹에 부딪히거나 스킵안이 발동하면 콤보가 끊겨요.</p>'+
  '<h3>피버 · 4초간 점수 2배</h3><p>정밀 코너는 16%, 일반 통과는 4%, 노란 드리프트는 6%, 동전과 트로피는 2%씩 게이지를 채워요. 코너를 통과하며 100%를 채우면 양옆에 응원단이 나타나고 점수가 두 배가 돼요.</p>'+
  raceSound.panel()+raceSound.samples()+
  '<p>결과 화면에서 대사를 누르면 SOOP ↗는 영상이, SOOP 원문 ↗는 게시글이 새 탭에서 열려요.</p>'+
  '<h3>연료 관리</h3><p>오래 달릴수록 빨라지고, 멀리 갈수록 연료 소모가 늘어요. 가장자리에서는 100m당 연료 '+(activeTrack.finish?'3':'5.5')+'이 더 들어요. '+(activeTrack.finish?'1~4km 지점을 직접 통과할 때마다 연료를 최대 '+kmFuel+' 보급해요. 스킵안으로 건너뛴 보급은 받을 수 없어요. ':'')+'200m마다 도로 중앙에 있는 빨간 연료통을 노리세요. 기본 회복량은 '+activeTrack.fuel.can+'이고, 잔량이 25 이하면 경고가 떠요.</p>'+
  '<h3>기록과 점수</h3><p>1m에 10점, 동전 50점, 트로피 300점, 코너 50점 또는 정밀 100점, 500m마다 1,000점을 받아요. 민트색 중앙선을 연속으로 통과하면 코너 점수가 최대 1.5배예요.</p>'+
  '<p>'+(activeTrack.finish?'':esc(activeTrack.name)+'은 '+num(activeTrack.period)+'m마다 코스가 반복돼요. ')+'연료가 다하거나 길 밖으로 나가면 주행이 끝나요.</p>'+
  '<h3>우왁굳 · 스킵안 +100m</h3><p>'+details(0)+'</p>'+actions('start','close','주행 시작','돌아가기'));
 sheet.querySelectorAll('.guideTrail canvas').forEach((cv,i)=>cv.getContext('2d').drawImage(mobSprite(i,1),0,35,360,300,0,10,126,105));
 raceSound.bindPanel(selected());raceSound.bindSamples(selected())
}
$('guide').onclick=help;
$('go').onclick=()=>start();
$('ability').onclick=()=>{
 const k=selected(),a=Karts[k],s=mine()[k];
 show(a[0]+' · '+a[3],fanSection(k)+'<p>'+a[4]+'</p><p>'+details(k)+'</p><h3>가속과 코너링</h3><p>'+handlingText(k)+'<br>부스터와 감속을 제외한 10초 후 속도는 '+Math.round(3.6*speedAt(10,k))+' km/h예요. 실제 주행 시간에 따라 빨라져요.</p><h3>약점</h3><p>'+a[6]+'</p><h3>나의 최고 기록</h3><p>'+(s.top?num(s.top.pts)+'점 · '+num(s.top.d)+' m':'아직 주행 기록이 없어요.')+'</p>'+actions('start','close','주행 시작','돌아가기'));
 setupFans(k)
};
function compare(a,b){return b.pts-a.pts||b.d-a.d||b.hp-a.hp||a.when-b.when}
function ranking(filter=-1){
 let list=[];for(let [n,rows] of Object.entries(table())){
  let best=rows.map(a=>a.top).filter(a=>a&&(filter<0||a.id===filter)).sort(compare)[0];
  if(best)list.push({...best,name:n.slice(1)})
 }
 return list.sort(compare)
}
const dots=i=>'<span style="color:'+Karts[i][2]+'">●</span> '+Karts[i][0];
const emptyRuns=s=>s.runs-s.off-(s.wins||0);
function records(tab=0,filter=-1){
 const a=mine(),total=a.reduce((s,b)=>s+b.total,0);view=tab;
 let html='<div class="mini">'+esc(venue())+'　·　'+esc(db.name)+'　·　누적 '+num(total)+'점</div>'+
 '<div class="tabs">'+['밸런스','TOP 100','테스터'].map((s,i)=>'<button data-action="tab'+i+'" class="'+(tab===i?'active':'')+'">'+s+'</button>').join('')+'</div>';
 if(tab===0){
  html+='<table><thead><tr><th>카트</th><th>주행</th><th>최고점</th><th>평균 점수</th><th>평균 m</th></tr></thead><tbody>'+a.map((s,i)=>'<tr class="'+(i===selected()?'on':'')+'"><td>'+dots(i)+'</td><td>'+s.runs+'</td><td>'+(s.top?num(s.top.pts):'–')+'</td><td>'+(s.runs?num(s.total/s.runs):'–')+'</td><td>'+(s.runs?num(s.dist/s.runs):'–')+'</td></tr>').join('')+'</tbody></table><h3>주행 분석</h3><table><tr><th>카트</th><th>정밀률</th><th>능력/판</th><th>이탈</th><th>연료 소진</th>'+(activeTrack.finish?'<th>완주</th>':'')+'</tr>'+
  a.map((s,i)=>'<tr><td>'+dots(i)+'</td><td>'+(s.turns?Math.round(100*s.perfect/s.turns)+'%':'–')+'</td><td>'+(s.runs?(s.used/s.runs).toFixed(1):'–')+'</td><td>'+s.off+'</td><td>'+emptyRuns(s)+'</td>'+(activeTrack.finish?'<td>'+(s.wins||0)+'</td>':'')+'</tr>').join('')+'</table>';
  html+='<h3>피버 분석</h3><table><tr><th>카트</th><th>피버/판</th><th>노란 드리프트</th><th>피버 점수/판</th></tr>'+a.map((s,i)=>'<tr><td>'+dots(i)+'</td><td>'+(s.runs?(s.fires/s.runs).toFixed(1):'–')+'</td><td>'+(s.drifts?Math.round(s.clean*100/s.drifts)+'%':'–')+'</td><td>'+(s.runs?num(s.bonusPts/s.runs):'–')+'</td></tr>').join('')+'</table>';
  html+='<p class="mini">정밀률은 통과한 코너 중 중앙 통과 비율이에요. 중단한 주행은 제외해요.</p>'
 }else if(tab===1){
  const list=ranking(filter),idx=list.findIndex(x=>x.name===db.name);
  html+='<select id="filter" aria-label="기록 종류">'+['전체',...Karts.map(a=>a[0])].map((v,i)=>'<option value="'+(i-1)+'" '+(filter===i-1?'selected':'')+'>'+v+' TOP 100</option>').join('')+'</select>';
  html+=list.length?'<div class="mini">'+(idx<0?'나의 기록 없음':'내 순위 '+(idx+1)+'위')+'</div><table><tr><th>순위</th><th>테스터</th><th>카트</th><th>최고점</th><th>거리 m</th></tr>'+list.slice(0,100).map((x,i)=>'<tr class="'+(i===idx?'on':'')+'"><td>'+(i+1)+'</td><td style="max-width:20vw;overflow:hidden;text-overflow:ellipsis">'+esc(x.name)+'</td><td>'+dots(x.id)+'</td><td>'+num(x.pts)+'</td><td>'+num(x.d)+'</td></tr>').join('')+'</table>':'<p>아직 주행 기록이 없어요.</p>';
  html+='<p class="mini">이 브라우저에서 테스터별 최고 기록 한 건씩 비교합니다. 동점은 거리, 남은 연료 순으로 정해요.</p>'
 }else{
  html+='<h3>테스터 바꾸기</h3><p>같은 기기에서 이름별로 기록을 분리해 비교할 수 있어요. 기존 이름을 고르거나 새 이름을 입력하세요.</p><select id="tester" aria-label="저장된 테스터">'+[...new Set([...Object.keys(db.pilots),...Object.keys(db.hardPilots),...Object.keys(db.feverPilots),...Object.keys(db.trackPilots),...Object.values(db.mapPilots).flatMap(t=>Object.keys(t))])].map(n=>'<option '+(n.slice(1)===db.name?'selected':'')+'>'+esc(n.slice(1))+'</option>').join('')+'</select><label><input id="nick" aria-label="테스터 이름" maxlength="8" placeholder="테스터 이름 · 최대 8자" value="'+esc(db.name)+'"><button class="soft" style="white-space:nowrap" data-action="rename">적용</button></label><h3>내 기록 관리</h3><div class="actions"><button class="soft" data-action="export">CSV 저장</button><button class="soft" data-action="reset">기록 초기화</button></div>'
 }
 if(tab===0&&activeTrack.id==='stadium'){
  for(const [title,archive] of [['일반',db.pilots],['하드',db.hardPilots],['피버 터널',db.feverPilots]]){
   const old=archive['@'+db.name];
   if(!old?.some(row=>row.runs))continue;
   html+='<details><summary>이전 '+title+' 기록</summary><table><tr><th>카트</th><th>주행</th><th>최고점</th><th>최고점 거리</th><th>누적 점수</th></tr>'+old.map((row,i)=>'<tr><td>'+dots(i)+'</td><td>'+row.runs+'</td><td>'+num(row.top?.pts||0)+'</td><td>'+num(row.top?.d||0)+'m</td><td>'+num(row.total)+'</td></tr>').join('')+'</table></details>'
  }
 }
 show('기록실 · '+esc(activeTrack.name),html+'<p class="mini">'+(storageOK?'테스트 기록은 이 브라우저에만 저장됩니다.':'저장 공간에 접근할 수 없어 현재 창에서만 유지됩니다.')+'</p>');
 if($('filter'))$('filter').onchange=()=>records(1,+$('filter').value);
 if($('tester'))$('tester').onchange=()=>$('nick').value=$('tester').value
}
$('stats').onclick=()=>records();
function download(){
 const lines=['카트,주행,최고점,평균점수,평균거리m,정밀코너,전체코너,능력발동,이탈,연료소진,누적점수,피버,드리프트,노란드리프트,피버추가점수'+(activeTrack.finish?',완주':''),...mine().map((v,i)=>[Karts[i][0],v.runs,v.top?.pts||0,Math.floor(v.total/(v.runs||1)),Math.floor(v.dist/(v.runs||1)),v.perfect,v.turns,v.used,v.off,emptyRuns(v),v.total,v.fires||0,v.drifts||0,v.clean||0,v.bonusPts||0,...(activeTrack.finish?[v.wins||0]:[])].join(','))];
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));link.download='왁세돌D-'+venue().replaceAll(' ','-')+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function resetInput(){activePointer=null;space=down=false}
let holdUntil=0,contact=null,resultsAt=0,displayResults=null;
// Extend only the portrait and score hold. Keep the two arcs and the driving clock unchanged.
const skipDurationMs=4040,skipReturnMs=skipDurationMs-500,skipArcMs=440;
function clearImpact(){
 holdUntil=0;contact=null;$('mobLoss').hidden=true;$('arrival').hidden=true;$('impact').hidden=true;$('skipHit').hidden=true;
 race.classList.remove('hit','retired');
}
// Use the same portrait in the garage and results, with a dedicated rescue pose.
const bossPortrait=$('bossPortrait');
expressionsReady.then(wink=>{
 if(wink)bossPortrait.getContext('2d').drawImage(wink,0,0,bossPortrait.width,bossPortrait.height);
 else thumbnail(bossPortrait,0)
});
const garageReady=hoodReady.then(()=>{
 for(const [id,btn] of Array.from($('roster').children).entries()){
  const image=hoodArt[id];
  if(!image)continue;
  const icon=btn.firstChild;icon.width=icon.height=224;
  icon.getContext('2d').drawImage(image,0,0,icon.width,icon.height);
  cars[id][0]=makeKart(id,false,driverArt[id])
 }
});
function impact(t,save){
 flash=0;
 race.classList.add('hit');
 race.classList.toggle('retired',!save);
 const layer=$('impact');
 layer.className=save?'rescue':'';
 layer.hidden=true;
 $('skipHit').hidden=!save;
 contact={...p,incident:true,rescued:save,near:false,impactAt:t,rollTime:0};
 // Fuel can run out on the centre line or long after a rescue. Its roll
 // direction belongs to this frame, not to the last recorded exit.
 if(!save&&p.reason==='연료 소진'){
  contact.outSign=Math.sign(p.x-road(p.d))||Math.sign(p.v)||Math.sign(p.lean)||1
 }
 if(save){
  // Hold the exit view during the flip. Physics is frozen until touchdown.
  Object.assign(contact,p.skipFrom);
  $('skipPath').textContent='우왁굳 · '+num(contact.d)+'m → '+num(p.d)+'m';
  $('skipTitle').textContent=p.reason==='완주'?'스킵안 · 왕궁 도착':'스킵안 +100m';
  $('shieldNote').textContent=p.reason==='완주'?'':' · 2초 보호';
  $('skipReward').textContent='+'+num(p.skipPoints)+'점'
 }
 holdUntil=t+(save?skipDurationMs:1150);
 acc=0;
 if(save||p.reason!=='연료 소진')raceSound.impact();
}
function rollFrame(t){
 contact.rollTime=(t-contact.impactAt)/1000;
 if(contact.rescued&&contact.rollTime>=.68){
  if($('impact').hidden)raceSound.event('skip');
  $('skipHit').hidden=true;$('impact').hidden=false;
  // Cut to the landing camera at the top of the return arc, after the banner.
  if(t-contact.impactAt>=skipReturnMs+skipArcMs/2&&contact.d!==p.d){
   Object.assign(contact,p);hud()
  }
 }
 draw(contact,false,contact.elapsed)
}
// The reference grid counts from the right. One clock drives both the lamps
// and the horn. The race clock stays frozen through the red hold.
const gridCues=[.85,1.85,2.85,3.85,4.85],lightsOut=6.90,resumeDelay=1.25;
let lit=-1,quickGrid=false;
function updateLights(){
 const go=clock<=1e-8;
 const next=go?0:quickGrid?5:gridCues.filter(t=>lightsOut-clock+1e-8>=t).length;
 if(next===lit&&!go)return;
 lit=next;
 const lamps=$('startLights').children;
 for(let i=0;i<lamps.length;i++)lamps[i].classList.toggle('lit',i>=lamps.length-lit);
 $('count').classList.toggle('launch',go);
 $('signal').textContent=go?'GO!':'READY';
 $('signal').setAttribute('aria-label',go?'출발':lit?'빨간불 '+lit+'개':'출발 준비');
 if(go){
  state='run';clock=.52;
  raceSound.event(quickGrid?'resume':'start')
 }else if(lit)raceSound.event('light')
}
function start(resume=false){
 if(resume&&contact?.rescued){
  unlock();hide();resetInput();state='run';last=performance.now();
  contact.impactAt=last-contact.rollTime*1000;holdUntil=contact.impactAt+skipDurationMs;
  return
 }
 clearImpact();
 unlock();hide();resetInput();if(!resume)p=initial(selected());
 $('main').hidden=true;$('race').hidden=false;state='count';acc=0;flash=0;lit=-1;
 quickGrid=resume&&p.elapsed>0;clock=quickGrid?resumeDelay:lightsOut;last=performance.now();
 $('pilot').textContent=Karts[p.id][0];$('pilot').style.color=Karts[p.id][1];$('shout').textContent='';$('count').hidden=false;updateLights();hud();
}
function menu(){hide();clearImpact();bestInMap();resetInput();state='menu';$('main').hidden=false;$('race').hidden=true;pick(selected())}
function pause(){
 if(state!=='run'&&state!=='count')return;
 state='pause';resetInput();raceSound.stop();pauseMenu()
}
function pauseMenu(){
 show('잠시 멈춤','<p>다시 시작하거나 카트를 바꾸면 이번 주행은 기록에 남지 않아요.</p><button class="soft" id="pauseSound">음향 설정 · 배경음악</button>'+actions('resume','start','계속 달리기','다시 시작')+'<button class="soft" style="width:100%;margin-top:12px" data-action="menu">카트 선택</button>',()=>start(true));
 $('pauseSound').onclick=()=>audioSettings(true)
}
$('pause').onclick=pause;
function finish(t){
 state='end';resetInput();raceSound.stop();
 let s=mine()[p.id],now={id:p.id,pts:Math.floor(p.pts),d:Math.floor(p.d),hp:Math.ceil(p.hp),when:Date.now()},best=!s.top||compare(now,s.top)<0;
 s.runs++;s.total+=now.pts;s.dist+=now.d;s.turns+=p.turns;s.perfect+=p.precision;s.off+=p.reason==='코스 이탈'?1:0;s.used+=p.uses;
 s.fires=(s.fires||0)+p.fires;s.clean=(s.clean||0)+p.clean;s.drifts=(s.drifts||0)+p.drifts;s.bonusPts=(s.bonusPts||0)+p.bonusPts
 const won=p.reason==='완주';
 if(won)s.wins=(s.wins||0)+1;
 if(best)s.top=now;save();
 let stats=[['이동 거리',num(p.d)+' m'],['주행 시간',p.elapsed.toFixed(1)+'초'],['정밀 코너',p.precision+' / '+p.turns],['능력 발동',p.uses+'회']];
 stats.push(['노란 드리프트',p.clean+' / '+p.drifts],['최고 속도' ,Math.round(p.peak*3.6)+' km/h'],['피버 '+p.fires+'회','+'+num(p.bonusPts)+'점'],['남은 연료',Math.ceil(p.hp)+' / '+p.max]);
 const off=p.reason==='코스 이탈';
 const list=ranking(),place=list.findIndex(x=>x.name===db.name)+1;
 // Only this run can trigger the silver line, never a previous personal best.
 const second=place===2&&best&&list[1].id===p.id&&list[1].when===now.when;
 const quip=resultLine(p.id,p.reason,second);
 const speech='<div class="bossQuip'+(p.id?' memberQuip':'')+'"><canvas width="336" height="336" aria-hidden="true"></canvas><span>'+resultCaption(p.id,quip)+'</span></div>';
 const comboReport=p.coinBest>=2?'<br>최고 '+num(p.coinBest)+'콤보 · 보너스 +'+num(p.comboPoints)+'점':'';
 const mobReport=activeTrack===expedition?(won?'5 km 완주 · ':'')+'몹 충돌 '+p.hits+'회 · 감점 '+num(p.loss)+'점':'';
 const results=()=>{
  state='end';
  race.hidden=true;
  if(won){
   clearImpact();dlg.dataset.wreck='arrived'
  }else{
   // Render the settled pose even if a frame was missed. Keep it on resize.
   rollFrame(resultsAt);
   dlg.dataset.wreck=contact.outSign<0?'left':'right';
   if(off)beep(best?660:180,.25);else raceSound.event('empty')
  }
  show(Karts[p.id][0]+' · '+(off?'주행 결과':won?'왕궁 도착!':p.reason),speech+'<div class="resultSummary"><div class="mini">'+(best?'개인 최고 기록!':'최고 '+num(s.top.pts)+'점')+'</div><div class="number">'+num(p.pts)+'</div><div class="mini">'+esc(venue())+' · 전체 '+place+'위 · 이 브라우저</div></div><div class="data">'+stats.map(a=>'<div>'+a[0]+'<b>'+a[1]+'</b></div>').join('')+'</div><p class="mini">'+(mobReport|| (p.d<100?'첫 커브는 오른쪽이에요. 출발 직후 누르고 있다가 중앙에서 살짝 떼 보세요.':'최장 연속 정밀 '+p.best+'회　·　연료통 '+p.hearts+'개'))+comboReport+'</p>'+actions('start','menu')+'<button data-action="stats">카트별 기록 비교</button>',menu);
  // Keep a held steering key away from Close. Tab still reaches it first.
  sheet.tabIndex=-1;
  sheet.focus({preventScroll:true});
  sheet.querySelector('.top').insertBefore(sheet.querySelector('.bossQuip'),sheet.querySelector('.close'));
  const face=sheet.querySelector('.bossQuip canvas'),id=p.id;
  raceSound.result(id,quip,face,.18);
  const reason=p.reason;
  const paintResultFace=()=>{
   if(!face.isConnected)return;
   const image=resultFace(id,reason)||$('roster').children[id].firstChild;
   const ctx=face.getContext('2d');ctx.clearRect(0,0,face.width,face.height);
   ctx.drawImage(image,0,0,face.width,face.height)
  };
  paintResultFace();
  Promise.all([garageReady,expressionsReady,reactionReady]).then(paintResultFace)
 };
 // All unsuccessful finishes share the roll and upper results sheet.
 // The actual reason still determines the message, voice and statistics.
 displayResults=results;
 if(!won){
  state='out';impact(t,false);resultsAt=holdUntil;
  hud();draw(contact,false,sceneTime)
 }else{
  state='arrival';resultsAt=t+2100;
  race.hidden=false;$('arrival').hidden=false;
  raceSound.event('finish');hud();draw(p,false,sceneTime)
 }
}
sheet.onclick=e=>{
 const act=e.target.closest('button')?.dataset.action;if(!act)return;
 if(act==='close')dialogClose?.();if(act==='start')start();if(act==='resume')start(true);if(act==='menu')menu();
 if(act==='stats'){menu();records()}
 if(act.startsWith('tab'))records(+act.slice(-1));
 if(act==='rename'){let name=$('nick').value.trim();if(!name){$('nick').focus();return}db.name=name;mine();bestInMap();save();records()}
 if(act==='export')download();
 if(act==='reset')show('기록 초기화','<p>'+esc(db.name)+' 님의 '+esc(venue())+' 7종 카트 기록과 누적 점수가 삭제됩니다. 되돌릴 수 없어요.</p>'+actions('clear','tab2','삭제','취소'),()=>records(2));
 if(act==='clear'){table()['@'+db.name]=Karts.map(blank);bestInMap();save();records(0)}
};
const race=$('race');
race.addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||!['count','run'].includes(state)||activePointer!==null||e.button!==0)return;
 e.preventDefault();race.setPointerCapture(e.pointerId);activePointer=e.pointerId;down=true
});
for(let event of ['pointerup','pointercancel','lostpointercapture'])race.addEventListener(event,e=>{if(e.pointerId===activePointer){activePointer=null;down=false}});
race.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{
 if(dlg.open||e.target.closest?.('#musicBar')||(e.target.id==='raceMusic'||e.target.id==='miniCollapse')&&e.code==='Space'||e.target.closest?.('#venue button')&&e.code==='Space')return;
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat)pause();return}
 if(e.code==='Space'){e.preventDefault();if(e.repeat)return;if(state==='menu')start();if(['run','count'].includes(state))space=true}
 if(state==='menu'&&['ArrowLeft','ArrowRight'].includes(e.code))pick((selected()+(e.code==='ArrowRight'?1:6))%7)
});
window.addEventListener('keyup',e=>{if(e.code==='Space')space=false});
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();raceSound.stop()}});
// render.js resets the canvas on resize. Restore the parked kart immediately.
window.addEventListener('resize',()=>{
 if(state==='end')draw(contact||p,false,p.elapsed)
});
function tell(type,message,detail){
 raceSound.event(type,p.id,detail);
 if(type==='mob'){$('mobLoss').textContent=message;return}
 if(type==='fever'||type==='bank'){if(noteLevel!==5)flash=0;return}
 if(type==='drift'||type==='clean'||type==='low')return;
 const level={coin:0,pass:1,perfect:2,heart:3,trophy:3,bonus:4,skill:5,stage:6}[type];
 if(!level||flash>0&&(noteLevel===5||noteLevel>level&&level!==5))return;
 flash=level===6?1.6:level>2?1.05:.55;noteLevel=level;$('shout').textContent=message
}
function updateRoute(d){
 const final=activeTrack.finish,ring=d>=4000;
 $('district').textContent=ring?'아이언포지':stageName(d);
 $('remaining').textContent=num(Math.ceil(final-d))+'m 남음';
 $('distanceFill').style.transform='scaleX('+d/final+')';
 $('lapDial').hidden=!ring;
 if(ring){
  $('district').textContent=d>=4900?'아이언포지 왕궁':d<4150?'아이언포지':d<4460?'대용광로':d<4700?'군사 지구':'왕궁 진입로';
  $('lapDial').style.setProperty('--turn',forgeLap(d)+'turn');
  $('lapDial').setAttribute('aria-label','아이언포지 한 바퀴 '+Math.floor(100*forgeLap(d))+'%')
 }
}
function showCombo(){
 const badge=$('coinCombo'),count=p.coinCombo,wasHidden=badge.hidden;
 badge.hidden=count<2||state!=='run'||!!contact||!!p.reason;
 if(badge.hidden)return;
 const bonus=p.comboAward;
 const paid=!!bonus&&p.elapsed-bonus.at<.64;
 const label=$('comboNumber');
 if(wasHidden||label.textContent!==String(count)){
  label.textContent=count;
  const slots=(count-1)%comboSize+1;
  for(const [i,slot] of Array.from(badge.querySelectorAll('i')).entries())slot.classList.toggle('full',i<slots);
  if(!lowMotion.matches)label.animate?.([{transform:'scale(1.22)'},{transform:'scale(1)'}],{duration:145,easing:'ease-out'})
 }
 badge.classList.toggle('paid',paid);
 const reward=$('comboReward');
 reward.hidden=!paid;
 if(paid&&(wasHidden||reward.dataset.tick!==String(bonus.at))){
  reward.dataset.tick=bonus.at;
  reward.textContent='+'+num(bonus.points)+'점';
  if(!lowMotion.matches)reward.animate?.([{transform:'translateY(-4px) scale(.84)'},{transform:'translateY(0) scale(1.12)',offset:.45},{transform:'scale(1)'}],{duration:230})
 }
}
function hud(){
 showCombo();
 if(!contact&&!p.reason&&(state==='count'||state==='run'))raceSound.engine(p,state==='count',lit,quickGrid?null:lightsOut-clock);
 const move=space||down,shown=contact||p;
 if(activeTrack.finish){
  updateRoute(shown.d);
  $('mobLoss').hidden=!p.lastHit||p.elapsed-p.lastHit.at>1.03||!!contact||!!p.reason
 }
 race.classList.toggle('right',move);
 $('score').classList.toggle('six',shown.pts>=100000);$('score').textContent=num(shown.pts);$('meters').textContent=num(shown.d)+' m';$('speed').textContent=(state==='count'&&!quickGrid?0:Math.round(p.speed*3.6))+' km/h';
 $('lifeText').textContent='연료 '+Math.ceil(p.hp);
 race.classList.toggle('danger',p.hp<=25);race.classList.toggle('heated',p.rush>0);
 $('reserve').hidden=p.hp>25||!!p.reason;
 $('reserve').textContent=activeTrack.finish-shown.d<=200?'연료 부족 · 왕궁까지 '+Math.ceil(activeTrack.finish-shown.d)+'m':'연료 부족 · 다음 주유까지 '+Math.ceil(200-shown.d%200)+'m';
 const bar=$('gauge').firstElementChild;bar.style.width=Math.min(100,p.hp/p.max*100)+'%';bar.style.background=p.hp>p.max?'#65d5ff':p.hp>25?'#38edaa':'#ff5364';
 const shield=shielded(p)&&!contact;
 $('abilityText').textContent=contact?.rescued?$('skipTitle').textContent:skillText(p);
 race.classList.toggle('safe',shield);

 const hot=p.rush>0;
  const banked=!hot&&p.elapsed-p.bankedAt<1.15;
  const ready=p.meter>=96;
  const stage=hot?'active':banked?'paid':ready?'ready':'build';
  const flame=$('flame');
  if(flame.className!==stage)flame.className=stage;
  $('phase').textContent=hot?'피버! 점수 ×2':banked?'피버 종료':ready?'다음 코너 피버!':'피버 충전';
  $('extra').textContent=hot||banked?'+'+num(shown.burst)+'점':'';
  $('seconds').textContent=hot?(Math.ceil(p.rush*10)/10).toFixed(1)+'초':banked?'보너스':p.meter+'%';
  $('charge').style.transform='scaleX('+(hot?p.rush/frenzyDuration:p.meter/100)+')'
 const slide=$('slide');
 slide.hidden=p.drift<.08;
 if(!slide.hidden){
  slide.className=p.tight?'clean':'';
  slide.textContent=p.tight?(p.drift>.46?'연료 +'+activeTrack.fuel.drift:(p.swing>0?'BOOST  »':'«  BOOST')):'DRIFT'
 }
 $('shout').style.opacity=contact||p.id===0&&shield&&noteLevel===5?0:Math.min(1,Math.max(0,flash*6))
}
let lastHud=0,sceneTime=0,frame=0;
function loop(t){
 const dt=Math.max(0,Math.min(.15,(t-last)/1000));last=t;sceneTime+=dt;
 if(state==='out'||state==='arrival'){
  if(t>=resultsAt){const done=displayResults;displayResults=null;done()}
  else if(state==='arrival')draw(p,false,sceneTime);else rollFrame(t);
  requestAnimationFrame(loop);return
 }
 if(state==='count'){
  clock-=dt;updateLights()
 }else if(state==='run'){
  if(clock>0&&(clock-=dt)<=0)$('count').hidden=true;
  if(contact){
   if(t>=holdUntil){clearImpact();hud();if(p.reason==='완주')finish(t)}
   else {rollFrame(t);requestAnimationFrame(loop);return}
  }else{
   acc+=dt;flash-=dt;
   while(acc>=1/120&&!p.reason){
    const previous=stageIndex(p.d);
    step(p,space||down,1/120,tell);acc-=1/120;
    if(activeTrack.finish&&stageIndex(p.d)!==previous&&p.savedAt!==p.elapsed&&!p.reason){
     tell('stage',stageName(p.d)+(p.d>=4000?' · 순환로 진입':''))
    }
    if(p.savedAt===p.elapsed){impact(t,true);hud();break}
   }
   if(p.reason&&!contact){hud();draw(p,false,sceneTime);finish(t)}
  }
 }
 if(state==='count'||state==='run'){
  if(t-lastHud>=32){hud();lastHud=t}
  draw(contact||p,false,contact?contact.elapsed:sceneTime)
 }else if(state==='menu'&&t-frame>=40){draw(p,true,sceneTime);frame=t}
 else if(state==='pause'||state==='end'){
  if(t-frame>=600){
   draw(contact||p,false,p.elapsed);frame=t
  }
 }
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
