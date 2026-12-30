'use strict';
// Stadium props are drawn in the same camera as the race. The field is
// painted before the asphalt, so no pitch line can become a false turn.
function chalk(points,width,color='#f8fff1df'){
 c.beginPath();
 for(let i=0;i<points.length;i+=2){
  if(i)c.lineTo(points[i],points[i+1]);else c.moveTo(points[i],points[i+1])
 }
 stroke(color,width)
}
function goalNet(x,y,w,side){
 c.save();c.translate(x,y);c.scale(side*w/160,w/160);
 poly('#063d545e',[-72,0,63,10,97,-2,96,-14,-42,-18]);
 const post=[-72,0,-72,-50,63,-44,63,10];
 const back=[-44,-12,-44,-59,85,-52,98,-3];
 poly('#dfffff40',[...back,-44,-12]);
 poly('#e7fcff45',[-72,0,-44,-12,-44,-59,-72,-50]);
 poly('#b0dcfa63',[-72,-50,-44,-59,85,-52,63,-44]);
 for(let n=0;n<=16;n++){
  const a=n/16;
  chalk([-72+135*a,-50+6*a,-44+129*a,-59+7*a,-44+142*a,-12+9*a],1.05,'#fffefaad')
 }
 for(let n=0;n<=6;n++){
  const a=n/6;
  chalk([-72,-50+50*a,-44,-59+47*a,85+13*a,-52+49*a,63,-44+54*a],1.05,'#fffefaac')
 }
 for(let n=0;n<=3;n++){
  const a=n/3;
  chalk([-72+28*a,-12*a,-72+28*a,-50-9*a,63+22*a,-44-8*a,63+35*a,10-13*a],1,'#dcefffbb')
 }
 chalk(back,2.5,'#e3edff');chalk([63,10,98,-3],3);
 chalk(post,7,'#27628699');chalk(post,4.7,'#fff');
 chalk([-72,-50,-44,-59],2.8);chalk([63,-44,85,-52],2.8);
 c.restore()
}
function pennant(x,y,h,side){
 c.save();c.translate(x,y);c.scale(side*h/48,h/48);
 oval('#104b4b47',5,0,9,1.8);
 chalk([0,0,0,-48],3.1,'#fff');chalk([1,0,1,-33],1,'#2645848c');
 poly('#ff4146',[0,-49,23,-43,0,-35],'#a72840',.55);
 poly('#ffde3d',[0,-49,8,-47,0,-35]);c.restore()
}
function matchBall(x,y,r){
 c.save();c.translate(x,y);c.scale(r,r);
 oval('#06294244',.10,.03,1.26,.23);oval('#14294285',0,.02,.82,.15);
 c.translate(0,-.93);c.rotate(-.22);
 const shine=c.createRadialGradient(-.37,-.48,.07,-.28,-.38,1.45);
 shine.addColorStop(0,'#fff');shine.addColorStop(.5,'#f7fcff');shine.addColorStop(.8,'#afc9e9');shine.addColorStop(1,'#6c8cba');
 oval(shine,0,0,1,1,ink,.064);c.clip();
 for(let i=0;i<5;i++){
  c.rotate(Math.PI*.4);
  chalk([0,-.28,0,-.66,-.31,-.83,-.58,-.80],.033,'#587599');
  poly(ink,[0,-.63,.30,-.8,.20,-1.07,-.24,-1.04,-.31,-.8]);
 }
 poly(ink,[0,-.38,.36,-.117,.224,.307,-.224,.307,-.36,-.117]);
 oval('#ffffff55',-.36,-.53,.22,.09);c.restore()
}
function menuPitch(h,foot,w){
 // A view across the halfway line with the kart on the centre spot.
 const depth=foot-h,unit=Math.min(W,H*1.16),mid=W/2;
 for(let n=0;n<14;n++){
  const y=h+(H-h)*(n/14)**1.62,b=h+(H-h)*((n+1)/14)**1.62;
  box(n%2?'#33b569':'#4ac96c',0,Math.floor(y),W,Math.ceil(b-y)+2)
 }
 box(grad(h,H,'#d2ff8944','#30834800','#02483875'),0,h,W,H-h);
 const pitchWhite='#efffeeec',lw=Math.max(2,unit*.005);
 const end=h+depth*.12;
 chalk([0,end,W,end],lw*.5,pitchWhite);
 const center=foot-w*.054;
 oval('#8feb9138',mid,center,Math.min(W*.47,w*.93),w*.18,pitchWhite,lw);
 chalk([mid,end,mid,H],lw,pitchWhite);
 for(const side of [-1,1]){
  const edge=mid+side*W*.46;
  const gx=mid+side*W*.336,gy=h+depth*.46;
  const gw=Math.min(W*.225,Math.max(unit*.166,depth*.93));
  const sx=gx-side*gw*.62;
  chalk([edge,end,mid+side*W*.66,center],lw*.6);
  chalk([edge,h+depth*.31,sx+side*gw*.09,h+depth*.31,sx-side*gw*.22,h+depth*.66,mid+side*W*.55,h+depth*.66],lw*.65);
  chalk([gx+side*gw*.86,gy-depth*.07,gx-side*gw*.52,gy-depth*.07,gx-side*gw*.64,gy+depth*.10,gx+side*gw,gy+depth*.10],lw*.5);
  goalNet(gx,gy,gw,side);
  pennant(edge,end,Math.min(depth*.56,unit*.11),side)
 }
 matchBall(mid+w*.5,foot+.009*w,Math.max(12,w*.121))
}
function racePitch(d,h,len,base,camera){
 const mid=W/2,scale=base/7.4;
 const factor=z=>23/(23+z),row=z=>h+len*factor(z);
 const x=(u,z)=>mid+(u-camera)*scale*factor(z);
 box('#59cd77',0,h-1,W,H-h+2);
 for(let z=175-d%10;z>=-20;z-=10){
  const far=row(z+5),near=row(z);
  if(far>=H)break;
  box('#3fbd69',0,far,W,near-far+1)
 }
 const paint='#edffdfc9';
 // Repeating pitch markings scroll at ground speed with the camera.
 for(let k=0;k<3;k++){
  const z=160-d%80-80*k;
  if(z< -22||z>146)continue;
  const left=z+36,front=Math.max(z-36,-12);
  if(left<=front)continue;
  for(const side of [-1,1]){
   const line=side*29;
   chalk([x(line,left),row(left),x(line,front),row(front)],Math.max(1,scale*.13*factor(Math.max(z,0))),paint);
   for(const zz of [z+35,z-35]){
    if(zz< -10||zz>124)continue;
    chalk([x(-29,zz),row(zz),x(29,zz),row(zz)],Math.max(.7,scale*.13*factor(zz)),paint)
   }
   const far=z+15,near=Math.max(-12,z-15);
   if(far>near){
    for(const [w,dz] of [[12,0],[5,8]]){
     const a=far-dz,b=Math.max(-12,z-15+dz);
     if(a>b)chalk([x(line,a),row(a),x(line-side*w,a),row(a),x(line-side*w,b),row(b),x(line,b),row(b)],Math.max(.8,scale*.14*factor(Math.max(0,z))),paint)
    }
   }
   if(z> -7&&z<110){
    const gx=x(side*29,z),gw=scale*factor(z)*10;
    if(gx+gw>0&&gx-gw<W)goalNet(gx,row(z),gw,side)
   }
   if(left<110&&left> -4)pennant(x(line,left),row(left),scale*factor(left)*3.6,side)
  }
  if(z> -10){
   const lw=Math.max(1,scale*.15*factor(z));
   chalk([x(-29,z),row(z),x(29,z),row(z)],lw,paint);
   const circle=[];
   for(let j=0;j<=36;j++){
    const a=j*Math.PI/18,v=z+10*Math.cos(a);
    circle.push(x(10*Math.sin(a),v),row(v))
   }
   chalk(circle,lw,paint)
  }
 }
}
