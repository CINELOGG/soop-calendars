'use strict';
// Pixel bounds in the transparent 1774 x 887 sheets. Cells are in kart order.
// The last column of row two contains the alternate Skip Eye and Penchi poses.
const driverFrames=[
 [55,0,342,443],[462,36,398,405],[878,3,454,440],[1349,5,400,439],
 [26,447,418,437],[452,445,413,439],[895,452,426,432],[1365,445,366,436]
];
const cheerFrames=[
 [29,23,388,394],[473,28,387,397],[910,32,393,391],[1344,34,406,391],
 [20,471,391,396],[449,472,425,394],[905,455,378,419],[1361,479,389,390]
];
const originals=new Map(),hoodArt=[],driverArt=[],raceFaces=[],reactions=[];
function spriteFrame(pic,[x,y,w,h]){
 const frame=document.createElement('canvas');frame.width=w;frame.height=h;
 frame.getContext('2d').drawImage(pic,x,y,w,h,0,0,w,h);
 return frame
}
async function atlas(name,frames){
 // Review only. Match the frame sizes and kart colors without loading the artwork.
 return frames.map(([,,w,h],i)=>{
  const id=i%Karts.length,tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  const ctx=tile.getContext('2d');
  ctx.fillStyle=Karts[id][1];ctx.beginPath();
  ctx.arc(w/2,h/2,Math.min(w,h)*.42,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#102348';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 '+Math.round(Math.min(w,h)*.46)+'px system-ui';
  ctx.fillText(String(id+1),w/2,h/2);
  return tile
 })
}
function badgeFor(id,image){
 const tile=document.createElement('canvas');tile.width=tile.height=384;
 const g=tile.getContext('2d'),accent=Karts[id][1];
 const wash=g.createLinearGradient(0,35,0,380);
 wash.addColorStop(0,'white');wash.addColorStop(.65,accent);wash.addColorStop(1,Karts[id][2]);
 for(const [r,color] of [[181,'#081736'],[175,'white'],[169,accent],[159,'#14213c'],[154,wash]]){
  g.beginPath();g.arc(192,202,r,0,Math.PI*2);g.fillStyle=color;g.fill()
 }
 // Let the ears and antennae project above the ring without clipping the chin.
 g.beginPath();g.arc(192,202,154,0,Math.PI*2);
 g.rect(4,0,376,202);g.clip();
 const scale=Math.min(371/image.width,366/image.height);
 const w=image.width*scale,h=image.height*scale;
 const dx=[-10,0,0,1,-2,0,0][id];
 g.imageSmoothingQuality='high';
 g.drawImage(image,192-w/2+dx,372-h,w,h);
 return tile
}
async function loadHoods(){
 driverArt.push(...await atlas('starting',driverFrames));
 for(const id of Karts.keys())hoodArt[id]=badgeFor(id,driverArt[id])
}
async function loadExpressions(){
 const frames=await atlas('drivers',driverFrames);
 for(const id of Karts.keys())raceFaces[id]=badgeFor(id,frames[id]);
 return frames[7]
}
async function loadReactions(){
 const frames=await atlas('crash',driverFrames);
 for(const id of Karts.keys())reactions[id]=badgeFor(id,frames[id]);
 reactions[7]=badgeFor(0,frames[7])
}
function resultFace(id,reason){
 if(reason==='코스 이탈')return reactions[id]||raceFaces[id]||hoodArt[id];
 if(reason==='완주'&&id===0&&reactions[7])return reactions[7];
 if(reason==='완주'&&id===2)return hoodArt[id]||raceFaces[id];
 return raceFaces[id]||hoodArt[id]
}
async function loadCheers(){
 const sets=await Promise.allSettled(['excited','cheers'].map(key=>atlas(key,cheerFrames)));
 const sheets=sets.filter(s=>s.status==='fulfilled').map(s=>s.value);
 if(!sheets.length)throw Error('No mascot sheet');
 for(const id of Karts.keys()){
  originals.set(id,sheets.map(art=>id===0?[art[0],art[7]]:[art[id]]))
 }
}
