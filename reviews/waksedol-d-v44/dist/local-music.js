'use strict';
// One local media element for the session. No file, filename or playback state is persisted.
const localMusic=(()=>{
 const info=$('localInfo'),pick=$('localPick'),input=$('localFile'),clear=$('localClear');
 const mini=$('miniMedia'),collapse=$('miniCollapse'),frame=$('mediaFrame');
 const note='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4.5 21 2v14a4 3.3 0 1 1-2-2.86V7.1L11 8.8V18a4 3.3 0 1 1-2-2.86Z"/></svg>';
 let track=null,volume=45,error='',attempt=0,folded=false;
 function clock(t){
  return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 }
 function progress(){
  const media=track?.media,now=media?.currentTime||0,len=media?.duration;
  const timed=Number.isFinite(len)&&len>0;
  const label=(media?.paused?'일시정지 · ':'')+clock(now)+(timed?' / '+clock(len):'');
  if($('mediaTime').textContent!==label)$('mediaTime').textContent=label;
  $('mediaFill').style.transform='scaleX('+(timed?Math.min(1,now/len):0)+')'
 }
 function fold(value){
  folded=value;mini.classList.toggle('collapsed',folded);
  collapse.title='미니 플레이어 '+(folded?'펼치기':'접기');
  collapse.setAttribute('aria-label',collapse.title);
  collapse.setAttribute('aria-expanded',String(!folded))
 }
 function paint(){
  const playing=track&&!track.media.paused;
  const open=!!(track||error);
  const title=track?.title||error;
  const status=error?'파일 오류':playing?(track.video?'영상 재생 중':'음악 재생 중'):'일시정지';
  const action=playing?'일시정지':'재생';
  mini.hidden=!track;mini.classList.toggle('video',!!track?.video);
  mini.classList.toggle('playing',!!playing);
  $('mediaTitle').textContent=title;
  mini.setAttribute('aria-label','미니 플레이어 · '+title+' · '+status);
  progress();
  $('musicBar').classList.toggle('hasLocal',open);
  info.hidden=clear.hidden=!open;
  $('localTitle').textContent=title;
  $('localTitle').title=title;
  $('localState').textContent=status;
  pick.title=open?'다른 파일 선택':'내 음악·영상 선택';
  pick.setAttribute('aria-label',pick.title);
  for(const id of ['localSwitch','raceMusic']){
   const button=$(id);
   button.hidden=!track;
   button.title=(track?.video?'내 영상 ':'내 음악 ')+action+(track?' · '+title:'');
   button.setAttribute('aria-label',button.title);
   button.innerHTML=(id==='raceMusic'?note:'')+
    '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="'+(playing?'M2 2h4v12H2zM10 2h4v12h-4z':'M3 1v14L15 8Z')+'"/></svg>'
  }
  if($('musicVolume')){
   $('musicTitle').textContent=track?title+' · '+status:error||'기기에서 음악이나 영상을 골라 주세요.';
   $('musicSelect').textContent=track?'파일 변경':'파일 선택';
   $('musicToggle').hidden=!track;
   $('musicToggle').textContent=action;
   $('musicRemove').hidden=!open;
   $('musicVolume').value=volume;
   $('musicPercent').textContent=volume+'%'
  }
 }
 function release(message=''){
  const old=track;
  track=null;error=message;attempt++;
  if(old){
   const m=old.media;
   m.onplay=m.onpause=m.onerror=m.ontimeupdate=m.onloadedmetadata=null;
   m.pause();m.removeAttribute('src');m.load();
   if(old.video)m.remove();
   URL.revokeObjectURL(old.url)
  }
  fold(false);paint()
 }
 function pause(){
  if(!track)return;
  attempt++;track.media.pause();paint()
 }
 async function play(){
  const current=track,n=++attempt;
  try{await current.media.play()}
  catch(e){
   if(track!==current||n!==attempt)return;
   if(e.name==='NotAllowedError'||e.name==='AbortError')pause();
   else release('재생할 수 없는 파일입니다.')
  }
 }
 function toggle(){
  if(!track)return;
  if(track.media.paused)play();else pause()
 }
 function select(control){
  const file=control.files[0];
  control.value='';
  if(!file)return;
  const generic=!file.type||file.type==='application/octet-stream';
  const video=file.type.startsWith('video/')||generic&&/\.(mp4|webm|m4v|mov|ogv|mkv)$/i.test(file.name);
  const audio=file.type.startsWith('audio/')||generic&&/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba)$/i.test(file.name);
  if(!file.size||(!audio&&!video)){
   release('음악이나 영상 파일을 선택해 주세요.');return
  }
  release();
  const media=video?document.createElement('video'):new Audio();
  media.loop=true;media.volume=volume/100;
  if(video){
   media.playsInline=true;media.disablePictureInPicture=true;
   media.setAttribute('aria-hidden','true');
   frame.append(media)
  }
  const url=URL.createObjectURL(file);
  track={media,url,video,title:file.name.replace(/\.[^.]+$/,'')||file.name};
  media.onplay=media.onpause=()=>{if(track?.media===media)paint()};
  media.ontimeupdate=media.onloadedmetadata=()=>{if(track?.media===media)progress()};
  media.onerror=()=>{if(track?.media===media)release('재생할 수 없는 파일입니다.')};
  media.src=url;
  paint();play()
 }
 pick.onclick=()=>input.click();
 input.onchange=()=>select(input);
 clear.onclick=()=>release();
 $('localSwitch').onclick=toggle;
 $('raceMusic').onclick=()=>{toggle();$('raceMusic').blur()};
 collapse.onclick=()=>{fold(!folded);collapse.blur()};
 window.addEventListener('pagehide',e=>{if(!e.persisted)release()});
 function settings(){
  return '<section class="deviceMix"><h3>내 음악·영상</h3><div id="musicTitle" role="status"></div>'+
   '<div class="fileActions"><button id="musicSelect">파일 선택</button><input hidden id="settingsFile" type="file" accept="audio/*,video/*">'+
   '<button id="musicToggle" hidden></button><button id="musicRemove" hidden>닫기</button></div>'+
   '<label for="musicVolume">파일 음량<input id="musicVolume" type="range" min="0" max="100"><output id="musicPercent" for="musicVolume"></output></label>'+
   '<small>주행 중 오른쪽 아래에서 미니 플레이어를 접거나 펼칠 수 있어요. 오른쪽 위 음표를 누르면 재생하거나 멈춰요. 파일은 기기에서만 반복 재생되며 새로고침하면 해제돼요.</small></section>'
 }
 function bindSettings(){
  const file=$('settingsFile');
  $('musicSelect').onclick=()=>file.click();
  file.onchange=()=>select(file);
  $('musicToggle').onclick=toggle;
  $('musicRemove').onclick=()=>release();
  $('musicVolume').oninput=()=>{
   volume=Number($('musicVolume').value);
   if(track)track.media.volume=volume/100;
   $('musicPercent').textContent=volume+'%'
  };
  paint()
 }
 return {settings,bindSettings,pause}
})();
