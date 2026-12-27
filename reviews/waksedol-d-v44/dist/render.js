'use strict';
const $=id=>document.getElementById(id),world=$('world'),mainCtx=world.getContext('2d',{alpha:false});
let c=mainCtx,W,H,D,sky,menuSky;
const ink='#0b2044';
function fill(col){c.fillStyle=col;c.fill()}
function stroke(col,l){c.strokeStyle=col;c.lineWidth=l;c.lineJoin='round';c.lineCap='round';c.stroke()}
function poly(col,a,line,b=1){
 c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();fill(col);if(line)stroke(line,b)
}
function box(col,x,y,w,h,r=0,st,l=1){if(!r){c.fillStyle=col;c.fillRect(x,y,w,h);return}c.beginPath();c.roundRect(x,y,w,h,r);fill(col);if(st)stroke(st,l)}
function oval(col,x,y,a,b,st,l=1){c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);fill(col);if(st)stroke(st,l)}
function grad(y,e,...cols){const g=c.createLinearGradient(0,y,0,e);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
function txt(v,x,y,size,col,outline=0){c.font='1000 italic '+size+'px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';if(outline){c.lineWidth=outline;c.strokeStyle=ink;c.strokeText(v,x,y)}c.fillStyle=col;c.fillText(v,x,y)}
function path(col,d,line,l){let f=new Path2D(d);c.fillStyle=col;c.fill(f);if(line){c.strokeStyle=line;c.lineWidth=l;c.stroke(f)}}
const rearNames=['WAK','INE','JINGBURGER','LILPA','JURURU','GOSEGU','VICHAN'];
function plateWidth(id){return Math.min(240,Math.max(105,rearNames[id].length*24+19))}
function raceLabel(text,x,y,size,width){
 c.font='1000 '+size+'px Arial,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.fillText(text,x,y,width)
}
function helmet(id,back=false){
 let [,a,b]=Karts[id];
 oval(grad(-53,49,'#ffffff',a,a,b),0,0,60,53,ink,4);
 path('#fff9','M-37 -37 Q-7 -60 29 -40 L24 -37 Q-7 -52 -37 -30Z');
 path('#f9fdff','M-13 -50 Q-23 -7 -15 40 L15 40 Q6 -20 13 -50Z');
 path(b,'M-3 -51 Q-10 -15 -4 40 L3 40 Q-4 -22 4 -51Z');
 for(let s of [-1,1]){oval(b,s*55,10,9,17,ink,3);oval('#dbedff',s*56,8,5,9)}
 if(back){
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   path('#ffffff5c','M23 -36 Q49 -26 48 -3 Q44 -20 24 -26Z');
   path(ink,'M23 20 L43 15 L40 20 L24 24Z M24 27 L38 24 L35 28 L25 31Z');
   c.restore()
  }
 }else{
  box(grad(-19,26,'#416596','#101b37','#15234a','#284c81'),-53,-18,106,46,19,ink,4);
  path('#9bc3e766','M-43 -10 Q-36 -15 -28 -15 L-6 -15 L-33 18 L-46 13Z');
  path('#c3fbffbb','M-2 -15 L4 -15 L-20 14 L-26 14Z');
  for(let s of [-1,1])oval('#c3ffff',s*21,4,4,9);
  box(ink,-13,37,26,5,2);box('#fff9',22,-10,18,4,2);
 }
}
function makeKart(id,rear,portrait){
 const v=document.createElement('canvas');v.width=800;v.height=640;c=v.getContext('2d');c.translate(400,550);c.scale(2.45,2.45);let [,a,b]=Karts[id];
 c.lineJoin='round';
 if(!rear){oval('#08143770',0,-5,154,26);oval('#0513308a',0,-4,128,16)}
 for(let s of [-1,1]){
  c.save();c.scale(s,1);
  box(ink,76,-92,50,64,15);
  box(grad(-74,6,'#4a5674','#17243c','#060f24'),88,-69,50,74,15,ink,4);
  for(let i=0;i<5;i++)poly('#070f25',[92,-56+i*11,111,-51+i*11,133,-56+i*11,133,-52+i*11,111,-46+i*11,92,-52+i*11]);
  box('#52617b',126,-52,5,42,3);
  poly(b,[54,-96,107,-83,111,-56,65,-49],ink,3);
  c.restore()
 }
 box(ink,-87,-105,174,65,29);
 box(grad(-113,-30,a,b),-100,-103,200,64,18,ink,4);
 if(!rear){
  for(let s of [-1,1]){box(ink,s*82-5,-134,10,39,4);box(b,s*91-16,-137,32,21,8,ink,3);box(a,s*91-13,-134,26,9,5)}
  box('#132440',-105,-141,210,10,4);
 }
 box(ink,-53,-135,106,76,28);
 if(!rear&&portrait){
  const s=Math.min(172/portrait.width,151/portrait.height),w=portrait.width*s,h=portrait.height*s;
  c.drawImage(portrait,-w/2-(id===0?4:0),-76-h,w,h)
 }
 else {c.save();c.translate(0,-149);c.scale(1.18,1.18);helmet(id,rear);c.restore()}
 if(!rear){
  for(let s of [-1,1]){
   c.save();c.scale(s,1);oval('#eef9ff',44,-90,19,17,ink,3);box('#a4c2e7',28,-95,29,6,3);c.restore()
  }
 }
 poly(grad(-89,-19,'white',a,a,b),[-50,-87,50,-87,83,-70,103,-32,73,-9,-73,-9,-103,-32,-83,-70],ink,4);
 box(grad(-35,0,'#61799c','#192745','#0c1736'),-112,-35,224,32,13,ink,4);
 box(b,-102,-25,204,8,4);
 if(!rear){
  poly('#ffffff',[-17,-84,17,-84,30,-28,-30,-28]);
  for(let s of [-1,1]){
   c.save();c.scale(s,1);
   poly(ink,[39,-67,81,-67,96,-39,52,-43]);poly('#d8ffff',[46,-62,79,-62,88,-45,55,-48]);poly('white',[48,-62,78,-62,81,-55,55,-55]);c.restore()
  }
  txt('0'+(id+1),0,-53,35,ink);
  box('#070f24',-32,-25,64,19,7);for(let i=-2;i<=2;i++)box('#3e5274',i*11-2,-22,5,13,2);
 }else{
  for(let s of [-1,1]){
   oval('#95a6ba',s*63,-28,18,17,ink,3);oval('#142539',s*63,-26,13,12);oval('#ff9f44',s*63,-25,8,7);
   box('#ff5156',s*76-19,-65,38,15,6,ink,3);box('#ffced1',s*76-14,-62,28,5,3)
  }
  const plate=plateWidth(id);
  box(ink,-121,-104,242,39,9);box(a,-115,-96,230,21,5);
  box('#fff',-plate/2,-103,plate,38,7,ink,3);
  raceLabel(rearNames[id],0,-82,32,plate-10);
  box(ink,-37,-52,74,21,5);for(let i=-2;i<=2;i++)box('#667996',i*13-3,-49,6,14,2);
 }
 c=mainCtx;return v
}
const cars=Karts.map((_,i)=>[makeKart(i,false),makeKart(i,true)]);
function thumbnail(cv,id){cv.width=180;cv.height=140;c=cv.getContext('2d');c.translate(90,70);c.scale(1.18,1.18);helmet(id);c=mainCtx}
const rand=i=>{let n=Math.sin(i*13.123+2.1)*5817.4;return n-Math.floor(n)};
function background(menu){
 const layer=document.createElement('canvas');layer.width=W*D;layer.height=H*D;c=layer.getContext('2d');c.scale(D,D);
 let h=H*(menu?.398:.285),s=Math.min(W/760,H/630),t=Math.min(W/700,H/540);
 box(grad(0,h,'#278bed','#53cbff','#c2f6fc'),0,0,W,h+2);
 for(let i=0;i<15;i++){
  let x=rand(2*i)*W,y=h*(.28+rand(i*3)*.52),w=t*(30+rand(i)*85);
  for(let j=-2;j<=2;j++)oval('#ffffffde',x+j*w*.43,y-w*.05*(2-Math.abs(j)),w*.56,w*(.13+.19*rand(i+j)));
 }
 for(let i=0;i<2;i++){
  let y=h*(.72+i*.09);let a=[0,h+2];for(let x=-5;x<W+20;x+=14)a.push(x,y+h*.04*Math.sin(x/36+i)+h*.05*Math.sin(x/68+i));poly(i?'#52bda6':'#7ac8d7',[...a,W,h+2])
 }
 for(let i=0;i<35;i++){
  let x=rand(i)*W,y=h-t*(35+rand(i+8)*64);box('#72b7d5',x,y,30*t,h-y);box('#a3d8ea',x,y,10*t,h-y)
 }
 for(let side of [-1,1]){
  c.save();c.translate(W/2,h);c.scale(side,1);
  const w=W*.5;
  for(let j=0;j<2;j++){
   let x=w*(j?.87:.52),y=-Math.min(h*.66,t*(j?222:158));box('#496996',x,y,6*t,-y);
   c.save();c.translate(x,y);c.rotate(.1);box('#284979',-32*t,-8*t,64*t,34*t,5*t);
   for(let k=-2;k<=2;k++)for(let n=0;n<2;n++)box('#efffff',(k*12-4)*t,(-3+n*14)*t,9*t,10*t,2*t);c.restore()
  }
  c.scale(w/500,Math.min(h/224,t*1.2));
  poly('#285292',[115,-20,500,-137,500,1,115,1]);
  for(let j=0;j<8;j++)for(let i=0;i<58;i++){
   let x=132+i*6.5,z=(x-80)/420;box(['#ffcb61','#66caff','#fff','#ee7272','#1d3c7c'][Math.floor(rand(i+j*58)*5)],x,-(24+j*11)*z,4,7*z,2)
  }
  poly('#1f4689',[110,-27,500,-162,500,-130,110,-18]);
  poly('#f2ffff',[110,-27,500,-162,500,-151,110,-22]);
  poly('#5488be',[110,-18,500,-130,500,-118,110,-17]);
  for(let j=0;j<7;j++){const x=145+j*54,y=-(x-66)*.35;box('#334f77',x,y-35,2,36);poly(['#ff534d','#ffdb1b','#136fd6'][j%3],[x,y-35,x+30,y-28,x,y-17])}
  poly('#f4faff',[110,-8,500,-25,500,1,110,1]);for(let i=0;i<9;i++)poly(i%2?'#3171d7':'#ff6658',[112+i*48,-8-i*2,149+i*48,-10-i*2,149+i*48,-1,112+i*48,-1]);
  c.restore()
 }
 c=mainCtx;return layer
}
function resize(){
 W=innerWidth;H=innerHeight;D=Math.min(2,devicePixelRatio||1,1750/Math.max(W,H));
 world.width=W*D;world.height=H*D;c=mainCtx;c.setTransform(D,0,0,D,0,0);sky=background(false);menuSky=background(true)
}
window.addEventListener('resize',resize);resize();
function item(type,x,y,r,t){
 c.save();c.translate(x,y);
 oval('#071b4644',0,r*.35,r,r*.29);c.translate(0,-r*(.8+.14*Math.sin(t*5)));
 if(type===2){
  c.scale(r/28,r/28);
  path('#ff5130','M-23 -18 L-5 -18 L4 -28 H18 L25 -17 V22 Q25 28 18 28 H-18 Q-25 28 -25 22Z','#fff',4);
  box('#142847',-23,-27,15,8,2,'white',2);box('#9a2e26',7,-22,9,5,2);
  path('#fff79f','M-4 -12 H10 L0 1 H12 L-10 23 L-4 8 H-15Z')
 }else if(type===3){
  c.scale(r/26,r/26);path('#ffbe00','M-18 -22 H18 V-14 H30 Q31 6 13 5 L5 12 V17 H16 V24 H-16 V17 H-5 V12 L-13 5 Q-31 6 -30 -14 H-18Z','white',3);txt('★',0,-6,19,'white')
 }else{
  oval('#f29309',0,0,r*.84,r,'#fff3a3',r*.15);oval('#ffe336',0,-r*.1,r*.68,r*.77);txt('★',0,0,r*1.1,'#ff9b05')
 }
 c.restore()
}
function draw(p,menu,time){
 const trail=!!activeTrack.finish;
 const live=!menu,hot=live&&p.rush>0&&!p.incident&&p.reason!=='완주';
 const power=hot?Math.min(1,(frenzyDuration-p.rush)*5,p.rush*4):0;
 // Level the camera as the final bounce settles and reserve the lower strip
 // for the kart on every screen. The rescue keeps the original driving camera.
 const pan=p.incident&&!p.rescued?
  (lowMotion.matches?1:Math.min(1,Math.max(0,(p.rollTime-.69)/.46))):0;
 const settled=pan*pan*(3-2*pan);
 if(live){
  c.save();
  const roll=(1-settled)*(p.lean*.009+p.swing*.016*Math.sin(Math.PI*p.drift/.82));
  c.translate(W/2,H*.59);c.rotate(-roll);const zoom=1+Math.abs(roll)*Math.max(W/H,H/W)*1.25;
  c.scale(zoom,zoom);c.translate(-W/2,-H*.59)
 }
 const horizon=trail?(H<530?.365:.335):.285;
 const d=menu?0:p.d,k=p.id,h=H*(menu?.398:horizon),length=H*(menu?.23:(trail?.795-horizon:.51)+.11*settled),base=menu?Math.max(W*.35,H*.48):Math.min(W*.425,H*.57);
 const half=trail?10.9:7.4,r=road(d),cx=W/2,off=menu?0:p.x-r,bend=menu?0:off*.35;
 const projection=trail?Math.min(W*.46,H*.72):base;
 const zone=trail?stageIndex(d):0;
 if(!trail)c.drawImage(menu?menuSky:sky,0,0,W,H);
 else if(!menu)trailSky(d,h,false);
 function project(z){
  let shift=road(d+z)-r-bend,depth=z;
  if(trail&&d+Math.max(z,0)>=4000)[shift,depth]=cityPoint(d,z,shift);
  const f=23/(23+depth);
  return [cx+shift*projection*f/half,h+length*f,projection*f*widthAt(d+z)/half]
 }
 const mini=H<510&&W>H;
 let carW=menu?Math.min(W*.63,H*(mini?.51:.41)):Math.min(Math.max(base*.55,Math.min(119,W*.314)),H*.247);
 if(trail&&!menu)carW=Math.min(W*.209,H*.22,projection*.44);
 let foot=menu?Math.min(H*(mini?.69:.675),$('garage').getBoundingClientRect().top-25):h+length+carW*.09;
 if(menu){
  const roof=Math.max(H*(mini?.23:.285),$('venue').getBoundingClientRect().bottom+13);
  carW=Math.min(carW,Math.max(1,(foot-roof)/.69));
  if(trail)trailMenu(h,foot,carW);else menuPitch(Math.min(h,foot-.54*carW),foot,carW)
 }else{
  if(trail)terrain(d,h,length,zone,time);else racePitch(d,h,length,base,r+bend);
  if(trail&&d>=3970)foundry(d,h,length,time);
  let a=[cx,h-1,0];
  for(let i=368;i>=-16;i-=i>144?8:i>80?4:i>44?2:1){
   const z=i-(d%1);if(z<=-22)break;
   let [x,y,w]=project(z),[u,v,l]=a,at=Math.floor(d+z+.01);
   const iceHere=ice(at),stripe=Math.floor(at/5)%2===0;
   let band=(a,b,col)=>poly(col,[u+l*a,v-1.4,u+l*b,v-1.4,x+w*b,y+.6,x+w*a,y+.6]);
   const theme=trail?districts[stageIndex(at)]:null;
   const edge=trail?theme[2]:'#2f9877',kerb=trail?theme[stripe?2:3]:stripe?'#ff524f':'#fff9e9';
   band(-1.18,-1.13,edge);band(1.13,1.18,edge);band(-1.14,-1.02,kerb);band(1.02,1.14,kerb);
   const roadColor=trail?(at>activeTrack.finish?'#982543':theme[stripe?4:5]):(stripe?'#495f7e':'#465b79');
   band(-1.025,-.992,'#fff');band(.992,1.025,'#fff');band(-1,1,iceHere?(stripe?'#87dff6':'#7ed9ef'):roadColor);
   if(trail&&at>=4000&&at<5000){
    for(const side of [-1,1]){
     const rim=(a,b,col)=>band(Math.min(a*side,b*side),Math.max(a*side,b*side),col);
     rim(1,1.23,'#23172b');rim(1.016,1.2,'#724139');rim(1.04,1.08,'#f4a543');
     rim(1.17,1.19,'#ffd160');rim(.953,.968,'#ffba40');
     if(at%6===0)rim(1.02,1.2,'#291d31')
    }
    if(at>=4900){band(-.39,.39,'#8d1c32');band(-.4,-.38,'#ffbe3e');band(.38,.4,'#ffbe3e')}
   }
   if(trail&&!iceHere){
    if(at%5===0)chalk([u-l,v,u+l,v],Math.max(.45,w*.005),'#25243a52');
    const seam=stripe?-.23:.23;band(seam,seam+.009,'#201e343b');
    band(-.86,-.846,theme[6]);band(.846,.86,theme[6])
   }
   band(-1,-.88,'#162e532f');band(.88,1,'#162e532f');
   if(hot){
    band(-1,-.94,stripe?'#ffb512':'#fff8aa');band(.94,1,stripe?'#ffb512':'#fff8aa');
    band(-.94,-.84,'#ffe17255');band(.84,.94,'#ffe17255')
   }
   if(Math.floor(at/3)%2===0){
    const lane=trail?.30:.5;
    band(-lane-.02,-lane,'#ffffffad');band(lane,lane+.02,'#ffffffad')
   }
   if((at>=1&&at<=3)||(trail&&at>=4998&&at<=5000)){
    for(let j=0;j<24;j++)band(j/12-1,(j+1)/12-1,(j+at)%2?'#fbfff8':'#182945')
   }
   if(gate(at)){
    const clean=trail?2.15/widthAt(at):.3;
    band(-1,1,'#95e8fb99');band(-clean,clean,'#72ffd4')
   }
   a=[x,y,w];if(y>H+18)break
  }
  const fog=trail?districts[zone][7]:'#b0dcf3';
  box(grad(h,h+length*.18,fog+'aa',fog+'00'),0,h,W,length*.18);
  if(trail&&d>=4870){
   const [gx,gy,gw]=project(5000-d);
   palaceGate(gx,gy,Math.min(gw,H*.48,W*.417))
  }
  if(hot)rushGlow(p,power);
  const boards=[],objects=[];
  for(let z=145-Math.floor(d)%5-(d%1);z>-10;z-=5){
   const at=Math.round(z+d),[x,y,w]=project(z),q=w/100;
   if(y>H+70||at>=activeTrack.finish)continue;
   for(let side of [-1,1]){
    let xx=x+side*w*1.34;if(xx<-w*.4||xx>W+w*.4)continue;
    const next=gate(at)?bendAt(at):0;
    if(next&&side===-next&&z>0){
     boards.push([xx,y,next,w])
    }else if(trail){
     if(at%10===0&&z<110){
      const n=stageIndex(at),size=q*(n===0||n===4?48:65);
      if(n===4){
       forgeRail(x+side*w*1.16,y,q*40,side,at,time);
       if(at%30===0)decor(4,x+side*w*1.52,y,q*64,side,at)
      }else decor(n,xx+side*w*.13,y,size,side,at+side);
      if(at%20===0&&n!==0&&n!==4)decor(n,xx+side*w*(.62+rand(at)*.65),y,size*1.18,-side,at)
     }
    }else if(at%20===0){
     pennant(xx,y,q*51,side)
    }else if(at%10===0){
     oval('#1a477041',xx,y,8*q,q*2);poly('#ff6b2b',[xx-q*5,y,xx,y-15*q,xx+5*q,y]);box('white',xx-3*q,y-8*q,6*q,3*q)
    }
   }
   if(at>=40&&at%10===0&&z>=0){
    const unit=w/widthAt(at);
    if(trail){
     const row=rowAt(at);
     if(!row||z===0&&d===at)continue;
     objects.push([row,x,y,unit,at])
    }else{
     const [pos,type]=coin(at);
     if(type===1&&sweptCoin(p,at))continue;
     item(type,x+unit*pos,y,Math.max(2,q*half/widthAt(at)*(type===1?7.7:type===2?13:10)),time+at)
    }
   }
  }
  // Trackside rocks must not hide either a hazard or its open lane on a tight bend.
  for(const [row,x,y,unit,at] of objects){
   for(const [pos,type] of row.pickups){
    if(type===1&&sweptCoin(p,at))continue;
    const size=Math.max(2,unit*(type===1?.86:type===2?1.58:1.2));
    item(type,x+unit*pos,y,size,time+at*.009)
   }
   for(const pos of row.mobs)drawMob(row.zone,x+unit*pos,y,unit,at,time)
  }
  if(trail)weather(d,time);
  if(hot)trackFans(p,power,project);
  for(const [xx,y,next,w] of boards){
     // Place the turn board on the outside, clear of the racing line.
     const size=Math.max(10,Math.min(42,w*.31));
     c.save();c.translate(xx,y);c.scale(size*next,size);
     box('#143453',-.07,-1.3,.14,1.3);
     box('#102444',-1.04,-1.86,2.08,1.18,.2,'#fff',.085);
     for(let j of [-.8,-.04])poly('#ffdb23',[j,-1.68,j+.33,-1.68,j+.73,-1.26,j+.33,-.86,j,-.86,j+.38,-1.26]);
     c.restore()
  }
  }
 let atx=cx+projection*(off-bend)/half;
 if(menu){
  for(let i=0;i<55;i++){
   let j=rand(i+15),x=W*rand(i+21),y=H*((j+time*(.018+.03*rand(i+7)))%1)*.8;
   if(Math.abs(x-cx)<W*.2&&y>H*.32)continue;
   c.save();c.translate(x,y);c.rotate(j*7+time);box(['#ffd91f','#ff5261','#fbffff','#1a71d7'][i%4],0,0,4,7+5*j);c.restore()
  }
 }else{
  if(trail&&p.reason==='완주'&&!p.incident){
   for(let i=0;i<95;i++){
    const dx=rand(i+4)*W,dy=((rand(i)+time*.25)%1)*H;
    c.save();c.translate(dx,dy);c.rotate(time*3+dx);box(['#ffe43a','#ff6447','#90edff','#fff'][i%4],-2,-6,5,10);c.restore()
   }
  }
  if(p.incident){
   // Let the settled car fill the strip below the results, even in portrait.
   const wreckW=Math.min(W*.39,H*.247);
   const size=carW+Math.max(0,wreckW-carW)*settled;
   // Keep the same screen-space arc when the course switches under the kart.
   if(p.rescued){
    const from=p.skipFrom;
    atx=cx+projection*(from.x-road(from.d))*.65/half
   }
   overturned(p,atx,foot+(size-carW)*.09,size);
   if(live)c.restore();
   return
  }
  oval('#08143770',atx,foot-carW*.015,carW*.47,carW*.08);
  oval('#0513308a',atx,foot-carW*.012,carW*.39,carW*.049);
  if(shielded(p)){
   const tint=p.id===0?'#28e4ff':Karts[p.id][1];
   oval(tint+'44',atx,foot-carW*.33,carW*.64,carW*.55,'#fff',4);
   oval(tint+'22',atx,foot-carW*.33,carW*.61,carW*.52,p.id===0?'#52eaff':tint,4)
  }
  if(p.id===2&&p.timer>0&&p.sweepCount&&!lowMotion.matches){
   for(let j=0;j<Math.min(12,p.sweepCount);j++){
    const u=(1.5-p.timer)*1.5-j*.095;
    if(u<0||u>1)continue;
    const a=j*2.4,r=(1-u)*carW;
    item(1,atx+r*Math.cos(a),foot-carW*.34+r*.63*Math.sin(a),carW*.074,time+j)
   }
  }
  if(trail&&p.lastHit&&p.elapsed-p.lastHit.at<.46&&!p.reason){
   const u=(p.elapsed-p.lastHit.at)/.46;
   c.save();c.globalAlpha=(1-u)*.94;
   oval('#ff361849',atx,foot-carW*.20,carW*(.48+.22*u),carW*.25,'#ff4534',3);
   if(!lowMotion.matches)for(let j=0;j<11;j++){
    const a=j*2.4,b=carW*(.46+.42*u);
    sparkle(c,atx+b*Math.cos(a),foot-carW*.19+b*.49*Math.sin(a),carW*.072,'#ffdd91')
   }
   c.restore()
  }
  if(hot)wind(p,atx,foot,carW,power);
  if(p.drift>0)skid(atx,foot,carW,p);
  if(Math.abs(p.v)>6)for(let j=1;j<7;j++)for(let s of [-1,1])oval('#f8ffff38',atx+(s*.32-j*p.v*.002)*carW,foot+carW*(j*.04-.08),j*carW*.024,j*carW*.014);
  if(p.boost||p.timer>0||p.tight&&p.drift>.03&&p.drift<.46)for(let s of [-1,1])poly(p.boost||p.tight&&p.drift>0?'#ffb728ee':'#58edffbb',[atx+s*carW*.15,foot-carW*.07,atx+s*carW*.24,foot-carW*.07,atx+s*.21*carW,foot+carW*(.18+Math.sin(time*39)*.06)]);
  if(p.near&&!invincible(p)){let l=off<0?0:W;c.save();let g=c.createLinearGradient(l,0,l?W*.8:W*.2,0);g.addColorStop(0,'#ff5522ae');g.addColorStop(1,'#ff552200');box(g,0,0,W,H);c.restore()}
 }
 c.save();c.translate(atx,foot+Math.sin(time*(menu?3:32))*(menu?1.9:1));if(!menu){const yaw=p.swing*Math.sin(Math.PI*p.drift/.82);
  const steer=live?p.lean:0;
  if(live){
   const slip=Math.max(-.29,Math.min(.29,p.v*.006+yaw*.11+steer*.085));
   c.rotate(steer*.058+yaw*.055);c.transform(1,0,-slip,1,0,0)
  }else{c.rotate(p.v*.007);c.transform(1,0,-p.v*.014,1,0,0)}}
 c.drawImage(cars[k][menu?0:1],-carW/2,-carW*.6875,carW,carW*.8);c.restore();if(live)c.restore()
}
// Rear sprite geometry in makeKart units. Project the shell and the rounded
// outer corners onto the ground normal, accounting for the outline strokes.
function kartSupport(id,angle){
 const s=Math.abs(Math.sin(angle)),q=Math.cos(angle);
 const shell=-149*q+1.18*(Math.hypot(60*s,53*q)+2);
 const body=Math.max(123*s-(q>=0?10:54)*q+17,111*s-(q>=0?43:77)*q+15,
    112*s-(q>=0?74:95)*q+9,(plateWidth(id)/2-7)*s-(q>=0?72:96)*q+8.5);
 return {shell,body,depth:.3225*q+Math.max(shell,body)*2.45/800}
}
// Two points support the wreck. A long nameplate can touch just before the rear wing.
const restAngles=Karts.map((_,id)=>{
 let low=Math.PI/2,high=Math.PI;
 for(let i=0;i<24;i++){
  const angle=(low+high)/2,{shell,body}=kartSupport(id,angle);
  if(shell>body)high=angle;else low=angle
 }
 return (low+high)/2
});
function rollPose(p,x,w){
 const t=p.rollTime,dir=p.outSign;
 const unit=n=>Math.min(1,Math.max(0,n)),smooth=n=>n*n*(3-2*n);
 const first=unit(t/.46),back=p.rescued?unit((t*1000-skipReturnMs)/skipArcMs):0;
 const bounce=unit((t-.46)/.23),settle=unit((t-.69)/.16);
 const lift=u=>4*u*(1-u);
 const rock=settle===1?0:Math.sin(bounce*Math.PI)*.27-Math.sin(settle*Math.PI)*.11;
 const rest=restAngles[p.id];
 const angle=dir*(rest*(first-smooth(back))+rock);
 const height=.37*lift(first)+.115*lift(bounce)+.035*lift(settle)+.48*lift(back);
 const landed=Math.max(w*.51,Math.min(W-w*.51,x+dir*w*.36));
 const pos=x+(landed-x)*(1-(1-first)**2);
 if(lowMotion.matches)return {x:back>.5?W/2:landed,angle:back>.5?0:dir*rest,height:0};
 return {x:pos+(W/2-pos)*smooth(back),angle,height}
}
function overturned(p,x,foot,w){
 const pose=rollPose(p,x,w),t=p.rollTime;
 const {angle,height}=pose;
 const ground=foot+.014*w,cy=ground-w*(kartSupport(p.id,angle).depth+height);
 c.save();
 const lean=Math.sin(angle);
 oval('#07173858',pose.x-lean*w*.082,ground,w*(.43-height*.28),w*.052);
 if(height<.04&&Math.abs(angle)>2){
  c.save();c.globalAlpha=1-height/.04;
  for(const edge of [-.22,.088])oval('#06153190',pose.x+p.outSign*edge*w,ground,w*.108,w*.021);
  c.restore()
 }
 if(!lowMotion.matches){
  for(const start of [0,.46]){
   const u=(t-start)/.35;
   if(u<0||u>1)continue;
   const hit=rollPose({...p,rollTime:start},x,w).x;
   c.globalAlpha=1-u;
   for(let i=0;i<13;i++){
    const side=i%2?1:-1;
    const a=hit+side*w*(.13+u*(.35+rand(i)*.49));
    const b=ground-w*(.02+4*u*(1-u)*(.07+rand(i+9)*.25));
    if(i%3)oval('#fffbe1aa',a,b,w*(.024+.05*u),w*(.02+.036*u));
    else sparkle(c,a,b,w*.083,'#ffef64')
   }
  }
  c.globalAlpha=1
 }
 c.translate(pose.x,cy);c.rotate(angle);
 c.drawImage(cars[p.id][1],-w/2,-w*.365,w,w*.8);c.restore()
}
function skid(x,y,w,p){
 const a=p.drift/.82,s=p.swing;
 c.save();c.globalAlpha=Math.min(1,a*2);
 for(let m of [-1,1]){
  const u=x+w*m*.32;
  for(let j=0;j<2;j++){
   c.beginPath();c.moveTo(u,y-w*.03);c.quadraticCurveTo(u-s*w*.08,y+w*.12,u-s*w*.52,y+w*.39);
   stroke(j?(p.tight?'#fff483':'#89faff'):'#11234799',w*(j?.017:.1))
  }
  for(let i=0;i<9;i++){
   const z=(i*.19+p.elapsed*3)%1;
   const v=u+w*(m*z*.2-s*z*z*.48),b=y+w*(z*.21-.04);
   c.beginPath();c.moveTo(v,b);c.lineTo(v+w*(s*.08-m*.03),b-w*.04);
   stroke(p.tight?(i%2?'#fff582':'#ff9926'):'#bffaff',Math.max(1,w*.017))
  }
 }
 c.restore()
}
function rushGlow(p,power){
 const t=lowMotion.matches?.34:p.elapsed;
 c.save();c.globalAlpha=power;
 for(const side of [-1,1]){
  const edge=side===1?W:0,glow=c.createLinearGradient(edge,0,edge-side*W*.14,0);
  glow.addColorStop(0,'#ffad2cab');glow.addColorStop(1,'#ffb91100');
  box(glow,0,0,W,H);
  const scale=Math.max(.7,Math.min(1.6,W/680,H/620));
  for(let i=0;i<17;i++){
   const u=(rand(i+51*side)+t*(.22+rand(i+34)*.31))%1;
   const x=edge-side*W*(.018+.137*rand(i+28));
   const y=H*(.94-.82*u);
   const intensity=Math.sin(u*Math.PI)*(.56+.44*Math.cos(6*t+i*1.5));
   const r=scale*(3+intensity*(i%4?10:18));
   sparkle(c,x,y,r,i%3?'white':'#fff698')
  }
  for(let i=0;i<20;i++){
   const u=(rand(i+83)+t*(.8+rand(i+51)))%1;
   const dx=side*(.29+u*u*.25)*W,dy=(rand(i+93)*1.4-.36)*H;
   c.beginPath();c.moveTo(W*.5+dx,H*.33+dy*(.58+u*.52));c.lineTo(W*.5+dx*1.11,H*.33+dy*(.65+u*.58));
   stroke(i%3?'#fff9b2aa':'#ffffffe6',1.2+u*2)
  }
 }
 c.restore()
}
function wind(p,x,y,w,power){
 const t=p.elapsed;
 c.save();c.globalAlpha=power;
 for(const side of [-1,1]){
  const tail=x+side*w*.27;
  const l=w*(.55+.05*Math.sin(t*39));
  poly(grad(y-w*.1,y+l,'#ffffff','#ffdb11','#ff600000'),[tail-w*.09,y-w*.06,tail+w*.09,y-w*.06,tail+side*w*.18-p.v*.64,y+l]);
  for(let i=0;i<18;i++){
   const v=(rand(i+2)+t*2.2)%1;
   const a=tail+(side*rand(i+20)*.44-p.v*.007)*w*v;
   const b=y+w*(v*.45-.09);
   oval(i%3?'#fff494':'white',a,b,(1-v)*w*.017,(1-v)*w*.027)
  }
 }
 c.restore()
}
