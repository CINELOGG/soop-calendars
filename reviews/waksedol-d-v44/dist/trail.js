'use strict';
// Colours for the outer terrain, shoulder masonry, racing line and haze.
const districts=[
 ['#79c87b','#47a46f','#345eb2','#dceafb','#7285a0','#788da7','#f7d267','#d9f5ff'],
 ['#d9b044','#8dbc43','#894321','#ffdf8e','#a46a49','#ac704d','#ffde75','#ffefb2'],
 ['#83383a','#3c2332','#ab3e29','#ff982d','#544455','#504053','#ffdc61','#f07843'],
 ['#f2fbff','#9cc9ee','#3789b2','#ecfaff','#6e9bc2','#6896bc','#bcedff','#f4fcff'],
 ['#923723','#4a2533','#a85937','#ffb62e','#5b5061','#554858','#ffc963','#e9853d']
];
const panoramas=new Map();
function vista(zone,h){
 const key=[zone,W,h,D].join(':');
 if(!panoramas.has(key)){
  const layer=document.createElement('canvas'),w=W*1.15;
  layer.width=Math.ceil(w*D);layer.height=Math.ceil(h*D);
  const g=layer.getContext('2d');
  g.scale(D,D);drawVista(g,w,h,zone);
  if(panoramas.size>=3)panoramas.delete(panoramas.keys().next().value);
  panoramas.set(key,layer)
 }
 return panoramas.get(key)
}
function trailSky(d,h,menu){
 const i=stageIndex(d),rel=d-i*1000,turn=forgeLap(d);
 const drawZone=(j,alpha)=>{
  c.save();c.globalAlpha=alpha;
  const pan=j===4?-.068*Math.sin(turn*2*Math.PI):j===5||menu?0:-.034*Math.sin(d/190)-.0015*road(d);
  c.drawImage(vista(j,h),W*(-.075+pan),0,W*1.15,h+1);
  c.restore()
 };
 if(i>0&&rel<26){drawZone(i-1,1);drawZone(i,rel/26)}
 else drawZone(i,1);
 if(d>4860)drawZone(5,Math.min(1,(d-4860)/70))
}
// At 4 km the reference line becomes a 1 km ring. Apply its rotation in
// the camera's tangent frame to the road, markers, items and turn boards.
function cityPoint(d,z,offset){
 const radius=1000/(2*Math.PI);
 const arc=1000*(forgeLap(d+z)-forgeLap(d));
 if(!arc)return [offset,z];
 // Keep the foreground circular. Smooth out the distant bend so the
 // road cannot fold back as it approaches the horizon or the palace.
 const visible=Math.min(155,arc),theta=visible/radius;
 const x=radius*(1-Math.cos(theta))+offset*Math.cos(theta);
 const y=z-visible+(radius-offset)*Math.sin(theta);
 const u=Math.min(1,Math.max(0,(z-115)/253)),fade=u*u*(3-2*u);
 return [x*(1-fade),y+(z-y)*fade]
}
function terrain(d,h,len,i,time){
 const theme=districts[i];
 box(grad(h,H,theme[0],theme[1]),0,h-1,W,H-h+1);
 for(let z=126-d%6;z>=-12;z-=6){
  const f=23/(23+z),y=h+f*len;
  if(y>H+80)break;
  const row=Math.round((z+d)/6);
  if(row%2===0)box('#fffbce12',0,y,W,(f-23/(29+z))*len+1);
  const w=f*Math.min(W,H)*.0028;
  for(let n=0;n<11;n++){
   const j=row*70+n,ax=W/2+(rand(j)*2-1)*W*f*1.7;
   if(ax<0||ax>W)continue;
   if(i===2||i===4){
    const line=[ax-w*25,y-3*w,ax+6*w,y-1*w,ax-5*w,y+2*w,ax+25*w,y+3*w];
    chalk(line,4*w,'#f5401366');chalk(line,w*1.45,'#ff9a22')
   }else{
    oval(i===3?'#578fcc44':'#29583c44',ax,y,6*w,1.3*w);
    if(i===3)oval('#fff',ax,y-w,w*4,w*1.6);
    else for(let v=-1;v<2;v++)chalk([ax,y,ax+v*3*w,y-(3+rand(j+5)*2)*w],w,v?'#368753':'#f5eb79')
   }
  }
 }
}
function decor(i,x,y,size,side,seed){
 // Small silhouettes at the outside edge of the road, tapering with depth.
 if(size<3||x<-size||x>W+size)return;
 c.save();c.translate(x,y);c.scale(side*size/100,size/100);
 oval('#10142b45',11,0,36,6);
 if(i===0||i===4){
  const forge=i===4,stone=forge?'#39213a':'#90a5c0',metal=forge?'#ffab39':'#fff2cb',flag=forge?'#a42427':'#26489d';
  box(stone,-10,-122,20,121,2,ink,2);box(metal,-10,-108,5,103);
  for(const y of [-12,-26,-104])box(metal,-16,y,32,8,1,ink,2);
  box(stone,-20,-8,40,8,1,ink,2);
  poly(metal,[-10,-121,0,-144,10,-121,0,-113],ink,2);
  chalk([0,-96,56,-96],6,ink);chalk([0,-97,56,-97],3,metal);
  poly(flag,[16,-94,51,-94,51,-43,33,-30,16,-43],metal,3);
  poly(metal,[33,-86,46,-68,33,-47,21,-68]);
  poly(flag,[33,-79,39,-68,33,-57,27,-68])
 }else if(i===1){
  box('#693d31',-6,-76,14,76,3);
  for(const [a,b,r] of [[0,-97,28],[-16,-69,30],[25,-70,28],[0,-80,28]]){
   oval('#826429',a,b+5,r,r*.9);
   oval(seed%3?'#db842a':'#649e36',a,b,r,r*.91);
   oval(seed%3?'#ffbf35':'#a4ca3b',a-3,b-6,r*.9,r*.65)
  }
  for(let n=0;n<6;n++)oval('#ffee7a',rand(seed+n)*53-25,-90+rand(seed-n)*23,3,2)
 }else if(i===2){
  for(const j of [1,-1,0]){
   const h=44+rand(seed+j)*90,a=j*18;
   poly('#3f2330',[a-13,0,a-8,-h*.8,a+12,-h,a+19,0],'#271728',2);
   poly('#753333',[a-8,-h*.8,a+12,-h,a,-h*.61,a-9,-h*.39]);
   chalk([a+4,-h*.7,a,-h*.42,a+9,-h*.33,a+4,0],3,'#ff6031')
  }
  oval('#ffbe38',3,-4,31,3)
 }else{
  box('#3f3b54',-6,-41,13,41);
  for(let k=0;k<3;k++){
   let b=-10-30*k,w=42-k*9;
   poly('#25537a',[-w,b,0,b-75,w,b,0,b-5]);
   poly('#ccf3ff',[-w,b-6,0,b-78,w,b-6,w*.42,b-12,0,b-3,-w*.5,b-13]);
   poly('#fff',[-w,b-6,0,b-78,w*.17,b-50,0,b-20])
  }
 }
 c.restore()
}
function trailMenu(h,foot,carW){
 const y=H*.398;
 trailSky(0,y,true);
 terrain(0,y,H-y,0,0);
 const w=Math.min(W*.325,carW*1.08),m=W/2;
 for(let side of [-1,1]){
  poly('#41577c',[m+side*W*.062,y,m+side*W*.106,y,m+side*w*2.75,H,m+side*w*1.8,H]);
  for(let k=1;k<=4;k++){
   const u=k*k/16;
   decor(0,m+(W*.088+u*w*1.11)*side,y+u*(foot-y),carW*(.13+.42*u),side,k)
  }
 }
 poly('#899cb4',[m-W*.061,y,m+W*.061,y,m+1.85*w,H,m-1.85*w,H]);
 for(let k=1;k<12;k++){
  const u=(k/11)**2,y1=y+(H-y)*u,w1=W*.061+(w*1.85-W*.061)*u;
  chalk([m-w1,y1,m+w1,y1],Math.max(.8,u*4),'#4c67897d');
  for(const s of [-1,1])if(k===11)chalk([m+s*W*.054,y,m+s*w*1.57,H],Math.max(2,W*.005),'#ffdc76')
 }
 oval('#223c69aa',m,foot,w*.70,carW*.114,'#ffdd80',2.5)
}
function weather(d,time){
 const i=stageIndex(d);
 if(i===0||lowMotion.matches)return;
 const snow=i===3,fire=i===2||i===4;
 const num=Math.min(146,Math.ceil(W*(snow?.16:.072)));
 const weight=snow?'#ffffffdc':fire?'#ffbb40dd':'#ffe752bd';
 for(let j=1;j<=num;j++){
  const a=rand(j)*1.8+.4,t=(time*(fire?-.19:snow?.118:.084)*a+rand(j+55)*9+1234)%1;
  const x=W*rand(j+12)+Math.sin(time*a+j)*14+(W*rand(j+12)-W*.5)*t*.18,y=H*t;
  if(snow)oval(weight,x,y,a*1.11,a*1.22);
  else if(y<H*.35||Math.abs(x-W*.5)>W*.28)oval(weight,x,y,a*1.22,a*.74)
 }
}
function palaceGate(x,y,w){
 c.save();c.translate(x,y);c.scale(w/160,w/160);
 for(let side of [-1,1]){
  c.save();c.scale(side,1);
  box('#341e2f',163,-180,36,182,3,'#f7a937',4);
  box('#ad4931',169,-153,10,137);box('#ffcc54',170,-151,3,131);
  for(const h of [-26,-136,-175])box('#673142',155,h,51,19,2,'#ffcf69',4);
  poly('#ee942b',[155,-178,180,-223,206,-178],'#351d2f',5);
  poly('#fff6ad',[163,-184,180,-212,180,-184]);c.restore()
 }
 poly('#431e36',[-196,-183,-86,-187,0,-203,86,-187,196,-183,172,-141,-172,-141],'#ffc354',5);
 for(let i=-3;i<=3;i++)if(Math.abs(i)>1)poly('#ffd866',[i*46,-171,i*46+7,-161,i*46,-151,i*46-7,-161]);
 txt('아이언포지 왕궁',0,-165,25,'#fff2bd',3);
 c.restore()
}

// Lava channels beyond the iron parapet, rendered in the road's own perspective.
function foundry(d,h,len,time){
 const va=lowMotion.matches?0:time;
 const fade=Math.min(1,Math.max(0,(d-3970)/40));
 c.save();c.globalAlpha=fade;
 box(grad(h,H,'#db4220','#ffac1a','#fa550e','#9a2621'),0,h,W,H-h);
 for(let n=0;n<42;n++){
  const t=(n/42+d/80)%1,f=t*t,y=h+f*H*.72;
  const small=(n%4===1),fire=(n%3===0);
  const x=W*rand(n+43)+Math.sin(n+va*1.8)*16;
  const w=(.05+.2*rand(n+4))*(f+.28)*W;
  oval(fire?'#fff99a99':small?'#862136aa':'#ffdd4d99',x,y,w,1+f*4);
  if(n%4===0)oval('#fffacd',x+w*.7,y,w*.42,.65+f*2)
 }
 c.restore()
}
function forgeRail(x,y,size,side,at,time){
 if(size<3||x<-size||x>W+size)return;
 const t=lowMotion.matches?0:time;
 c.save();c.translate(x,y);c.scale(size*side/100,size/100);
 const black='#281a2b',rim='#ffd066',iron='#633540';
 box(black,-20,-64,40,63,2);box(iron,-13,-54,25,48);
 box('#bc7141',-11,-47,7,38);
 for(const i of [-10,-52,-62]){box(black,-23,i,46,9);box(rim,-20,i+1,40,2)}
 if(at%40===0){
  for(let n=0;n<11;n++){
   const a=n*2*Math.PI/11+t;
   const xx=15*Math.sin(a);
   oval(n%3?'#ff6611':'#ffb612',xx,-74+5*Math.cos(a),11,12+8*Math.sin(a*2+t))
  }
  path('#ffe75d','M-15 -66 Q-26 -82 -10 -96 Q-13 -85 -6 -83 Q4 -94 0 -112 Q23 -90 9 -78 L17 -82 L14 -66Z');
  path('#fffbe1','M-8 -65 Q-11 -81 3 -92 L6 -83 Q15 -77 9 -65Z');
  poly(black,[-34,-70,34,-70,19,-49,-20,-49]);box(rim,-32,-68,64,5)
 }else{poly(iron,[-17,-63,0,-79,17,-63],black,3);poly(rim,[-15,-63,0,-77,0,-63])}
 c.restore()
}
