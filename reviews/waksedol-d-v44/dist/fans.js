'use strict';
// The built-in cheering squad uses the redrawn mascot sheet. Local overrides never leave this browser.
const fanNames=['팬치','둘기','똥강아지','박쥐','주폭도','세균냥이','고라니'];
const fanImages=new Map();
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
const fanStore=new Promise(resolve=>{
 try{
  const open=indexedDB.open('wak-map1-cheers',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('images');
  open.onsuccess=()=>resolve(open.result);
  open.onerror=open.onblocked=()=>resolve(null)
 }catch{resolve(null)}
});
async function fanFile(id,blob){
 const db=await fanStore;
 if(!db)throw Error('unavailable');
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('images',blob===undefined?'readonly':'readwrite');
  const store=tx.objectStore('images');
  const req=blob===undefined?store.get(id):blob===null?store.delete(id):store.put(blob,id);
  tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(Error('storage'))
 })
}
async function loadSupporter(blob){
 if(!blob||!['image/png','image/webp','image/jpeg','image/gif'].includes(blob.type)||blob.size>12*1024*1024)throw Error('format');
 const src=URL.createObjectURL(blob);
 try{
  const im=new Image();im.src=src;await im.decode();
  if(!im.naturalWidth||!im.naturalHeight)throw Error('format');
  return im
 }finally{URL.revokeObjectURL(src)}
}
function fanSet(i){return fanImages.get(i)||originals.get(i)}
const hoodReady=loadHoods().catch(()=>console.warn('카트 초상화를 불러올 수 없습니다'));
const expressionsReady=loadExpressions().catch(()=>console.warn('표정 그림을 불러올 수 없습니다'));
const reactionReady=loadReactions().catch(()=>console.warn('결과 표정을 불러올 수 없습니다'));
const cheersReady=loadCheers().catch(()=>console.warn('응원단 그림을 불러올 수 없습니다'));
const fanReady=fanNames.map(async(_,i)=>{
 await Promise.all([cheersReady,hoodReady,expressionsReady]);
 try{
  const file=await fanFile(i);
  if(file)fanImages.set(i,await loadSupporter(file))
 }catch{}
});
function fanSection(i){
 return '<section id="cheers"><div class="cheerRow"><strong>'+fanNames[i]+' 응원단</strong><button type="button" id="pickFan" disabled>그림 선택</button><button type="button" id="clearFan" hidden>해제</button></div>'+
 '<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden id="fanFile">'+
 '<canvas id="cheerPreview" width="780" height="200" hidden aria-label="'+fanNames[i]+' 피버 응원 미리보기"></canvas>'+
 '<div id="fanNote" role="status">피버 때 코스 양쪽에서 응원해요. 선택한 그림은 이 브라우저에만 저장돼요.</div></section>'
}
async function setupFans(i){
 const panel=$('cheers'),input=$('fanFile'),pick=$('pickFan'),remove=$('clearFan'),sample=$('cheerPreview'),note=$('fanNote');
 await fanReady[i];
 if(!panel.isConnected)return;
 function update(){
  const visible=!!fanSet(i);
  sample.hidden=!visible;remove.hidden=!fanImages.has(i);
  remove.textContent=originals.has(i)?'기본 복원':'해제';
  if(originals.has(i)&&!fanImages.has(i))note.textContent='피버가 시작되면 '+fanNames[i]+' 응원단이 코스 양쪽에 나타나요.';
  pick.textContent=visible?'그림 변경':'그림 선택';pick.disabled=remove.disabled=false
 }
 async function apply(file){
  pick.disabled=remove.disabled=true;
  try{
   const im=file?await loadSupporter(file):null;
   if(im)fanImages.set(i,im);else fanImages.delete(i);
   try{
    await fanFile(i,file);
    note.textContent=file?'피버 때 양쪽에서 응원해요. 이 브라우저에만 저장했어요.':'응원 그림을 해제했어요.'
   }catch{note.textContent='저장 공간을 사용할 수 없어 이번 창에서만 반영돼요.'}
  }catch{note.textContent='12MB 이하의 PNG, JPG, WebP, GIF 그림을 선택해 주세요.'}
  update()
 }
 pick.onclick=()=>input.click();
 input.onchange=()=>{const file=input.files[0];if(file)apply(file);input.value=''};
 remove.onclick=()=>apply(null);
 update();
 function preview(now){
  if(!panel.isConnected||!$('dialog').open)return;
  const im=fanSet(i);
  if(im){
   const g=sample.getContext('2d');
   g.clearRect(0,0,780,200);
   for(const side of [-1,1])cheerTeam(g,im,i,390+side*249,102,206,now/1000,side,1);
   g.font='italic 1000 36px system-ui';g.textAlign='center';g.fillStyle='#ffdf49';
   g.fillText('FEVER',390,97);g.font='bold 25px system-ui';g.fillStyle='white';g.fillText('점수 ×2',390,132)
  }
  requestAnimationFrame(preview)
 }
 requestAnimationFrame(preview)
}
// Three supporters on each side. Translate and rotate the whole picture without
// stretching the source or mirroring any lettering it contains.
function cheerTeam(g,im,id,x,y,size,t,side,alpha,stacked=false){
 const accent=id===3?"#aac6ff":Karts[id][1],still=lowMotion.matches;
 if(still)t=.24;
 g.save();g.globalAlpha*=alpha;
 g.translate(x+side*(still?0:1-alpha)*size*.75,y);g.scale(size/220,size/220);
 const wave=t*10+side*.56;
 // A steady warm halo underneath, with distinct points of light around the outside.
 const halo=g.createRadialGradient(0,0,8,0,0,133);
 halo.addColorStop(0,'#fff7b6f0');halo.addColorStop(.48,'#ffda35bb');halo.addColorStop(1,'#ffb00000');
 g.fillStyle=halo;g.fillRect(-135,-135,270,270);
 const penchi=id===0,bundled=Array.isArray(im);
 // Switch between matching hand-drawn expressions in time with the cheering.
 const beat=still?0:Math.floor((t+.09)/.63)%2;
 for(let i=0;i<13;i++){
  const a=i*2.4+side*.24;
  const r=.86+.19*Math.cos(i*31+t*3);
  const x=Math.cos(a)*(stacked?83:132)*r;
  const y=Math.sin(a)*(stacked?156:92)*r;
  sparkle(g,x,y,5+10*(.5+.5*Math.sin(i*3.7+t*6)),i%3===0?'#fff87d':'#fff')
 }
 for(const j of [-1,1,0]){
  const phase=wave+j*1.15;
  const cheer=beat^(j<0?1:0);
  const raised=beat?hoodArt[id]:raceFaces[id];
  const lead=!penchi&&j===0&&bundled&&(raised||hoodArt[id]);
  const pose=lead||(bundled?im[cheer%im.length][penchi&&j?1:0]:im);
  const height=stacked?(j?116:penchi?171:152):j?102:penchi?148:131;
  const scale=height/Math.max(pose.width,pose.height);
  const w=pose.width*scale,h=pose.height*scale;
  const jump=Math.pow(Math.max(0,Math.sin(phase)),2)*(j?13:18);
  g.save();
  const px=stacked?(j?side*29:-side*6):j*(penchi?75:78);
  const py=stacked?j*114:Math.abs(j)*10;
  g.translate(px,py+5-jump);
  if(bundled&&!lead&&(id===4?side<0:side>0))g.scale(-1,1);
  g.rotate((lead?.065:.115)*Math.sin(phase+.8));
  g.drawImage(pose,-w/2,-h/2,w,h);g.restore()
 }
 if(!(id===3&&Array.isArray(im)))for(let j of [-1,1]){
  g.save();g.translate(j*(stacked?90:110),41);g.rotate(j*(.36+.27*Math.sin(wave+j)));
  g.lineCap='round';g.beginPath();g.moveTo(0,4);g.lineTo(0,-43);
  g.lineWidth=13;g.strokeStyle='#112644';g.stroke();g.lineWidth=8;g.strokeStyle=accent;g.stroke();
  g.restore()
 }

 g.restore()
}
function sparkle(g,x,y,r,tint){
 g.save();g.translate(x,y);g.scale(r*.74,r);
 g.beginPath();g.moveTo(0,-1);
 for(let i=0;i<4;i++){g.quadraticCurveTo(.1,-.1,1,0);g.rotate(Math.PI/2)}
 g.closePath();g.lineWidth=.24;g.strokeStyle='#ffaf16bd';g.stroke();g.fillStyle=tint;g.fill();g.restore()
}
function trackFans(p,power,project){
 const im=fanSet(p.id);
 if(!im||p.reason||p.incident||power<=0)return;
 // Keep faces in screen space as the camera leans. In portrait the side
 // supporters form a column, leaving more horizontal space for the course.
 const stack=W/H<1.02, t=frenzyDuration-p.rush;
 const size=stack?Math.min(W*.257,H*.33,285):Math.min(W*.214,H*.43,415);
 const y=H*.5;
 for(const side of [-1,1]){
  const x=W/2+side*(W/2-size*(stack?.486:.646));
  c.save();
  // A bend can run all the way to the edge of a phone screen. Show a faint
  // silhouette there and the full picture only outside the road.
  const mat=c.getTransform();
  c.setTransform(D,0,0,D,0,0);
  c.globalAlpha=.38;
  cheerTeam(c,im,p.id,x,y,size,t,side,power,stack);
  c.globalAlpha=1;
  c.setTransform(mat);
  c.beginPath();
  const edge=side===1?W+80:-80;
  c.moveTo(edge,-80);c.lineTo(W/2,-80);
  for(let z=369;z>=-14;z-=z>120?4:1){
   const [xx,yy,ww]=project(z);
   c.lineTo(xx+side*(ww*1.18+2),yy);
   if(yy>H+50)break
  }
  c.lineTo(edge,H+80);c.closePath();c.clip();
  c.setTransform(D,0,0,D,0,0);
  cheerTeam(c,im,p.id,x,y,size,t,side,power*(.62+.38*power),stack);
  c.restore()
 }
}
