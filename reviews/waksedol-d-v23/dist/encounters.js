'use strict';
// Original race sprites in a local frame. One unit of radius is 50 pixels.
// Cache the poses so drawing several hazards does not cost dozens of paths per frame.
const mobCache=new Map();
function makeMob(zone,frame){
 const tile=document.createElement('canvas'),save=c;
 tile.width=360;tile.height=360;
 c=tile.getContext('2d');c.translate(180,304);c.scale(2.1,2.1);c.lineJoin='round';
 const beat=Math.sin(frame*Math.PI/4),line='#23162b',cream='#fff4cd',gold='#ffbd42';
 const part=(f,d,s=3)=>path(f,d,line,s);
 const dot=(f,x,y,r,b=r)=>oval(f,x,y,r,b,line,2.7);
 function pair(fn){
  for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}
 }
 function eyes(pupil,glare){
  pair(()=>{
   dot(glare,17,-42,10,10);
   oval(pupil,15,-42,4,7);oval('#fff',17,-45,1.7,2);
   path(line,'M4 -54 L32 -61 L27 -53 L7 -48Z')
  })
 }
 function teeth(a,y,gap){
  for(let j=-a;j<=a;j++)poly(cream,[j*gap-3,y,j*gap+3,y,j*gap,y+(j%2?8:5)])
 }
 if(zone===0){
  // Canal crocodile, with a long jaw, river-green scutes and a flicking tail.
  c.save();c.translate(0,-19);c.rotate(beat*.13);
  part('#178667','M-9 4 Q-84 -7 -52 -65 Q-57 -33 -16 -45 L14 -17Z');
  path('#a5e852','M-50 -31 L-64 -46 -54 -49 -53 -59 -42 -35 -24 -39 -15 -28Z');
  c.restore();
  pair(side=>{
   c.translate(0,side*beat*2);
   part('#29af73','M21 -31 Q47 -34 51 -19 L55 -6 41 -9 31 -3 20 -19Z');
   path('#ffeea0','M48 -17 L56 -8 47 -11 43 -6 40 -12 31 -6 35 -17Z')
  });
  part('#16876a','M-39 -27 L-39 -49 -29 -68 -21 -64 -12 -76 0 -70 11 -79 18 -65 27 -70 37 -55 41 -26 Q0 8 -39 -27Z');
  dot('#85da59',0,-39,37,27);
  eyes(line,'#ffdf54');
  c.translate(0,beat*2);
  part('#ffbd48','M-36 -26 Q-44 -4 -22 -2 L24 -2 Q41 -5 36 -27Z');
  part('#551933','M-37 -27 L37 -27 27 -10 Q0 1 -28 -11Z');
  teeth(3,-24,9);
  part('#59cf59','M-37 -24 Q-42 -42 -21 -36 Q0 -31 22 -36 Q42 -42 37 -24 L19 -22 -20 -22Z');
  pair(()=>{oval('#194337',23,-30,5,3);poly(cream,[26,-23,34,-24,29,-12],line,1.3)});
 }else if(zone===1){
  // A little lagoon runner, with a coral fan, webbed feet and a bubbled splash.
  const blue='#16709c',sea='#3de0cd',orange='#ff663b';
  pair(side=>{
   c.save();c.translate(0,beat*side*4);
   part(blue,'M6 -39 L25 -39 18 -16 33 -10 25 -5 9 -6Z');
   part('#ff9445','M10 -15 Q25 -14 39 -5 L30 -6 32 -1 21 -4 14 0 6 -5Z',2);
   c.restore();
   for(let n=0;n<3;n++){
    const x=33+n*10,y=-5-(.5+.5*beat)*(n+1)*4;
    oval('#a5f6ff',x,y,3.8,5.5,'#3787b9',1.7);oval('#fff',x-1,y-2,1.5,2)
   }
  });
  c.translate(0,-4-Math.max(0,beat)*9);
  part(orange,'M-24 -53 L-29 -82 -15 -72 -10 -100 0 -82 13 -94 16 -74 30 -81 24 -52Z');
  path('#ffe179','M-17 -65 L-11 -88 -5 -67 10 -83 12 -62Z');
  pair(side=>{
   c.save();c.translate(23,-32);c.rotate(.26*side*beat);
   part(blue,'M-4 -12 Q19 -8 19 5 L32 4 25 13 31 18 18 19 13 26 6 11 -11 5Z');
   path(sea,'M-2 -9 Q14 -6 14 9 L21 16 12 18 6 6 -7 3Z');c.restore();
   part(orange,'M25 -59 L51 -74 46 -58 53 -55 35 -38Z')
  });
  dot(sea,0,-44,35,30);
  oval('#fff0a6',0,-32,27,17);
  pair(()=>{dot('#ffb233',23,-62,13,13);dot('#fffede',23,-62,10,10);oval(line,21,-61,5,7);oval('white',22,-64,2,2)});
  part('#591734','M-25 -40 Q-1 -46 25 -40 Q17 -19 0 -19 Q-17 -19 -25 -40Z');
  path('#fd5578','M-12 -25 Q0 -33 12 -25 Q0 -18 -12 -25Z');
  teeth(2,-40,8);
  pair(()=>{oval(blue,5,-49,2,3);oval('#ff8078',29,-44,5,2)});
 }else if(zone===2){
  // Obsidian hatchling. The wings pivot at the shoulders and the feet stay tucked.
  c.translate(0,-10-beat*5);
  pair(()=>{
   c.save();c.translate(20,-42);c.scale(.82,1);c.rotate(beat*.42);
   part('#4c354f','M-6 11 Q1 -41 56 -49 Q44 -17 58 12 Q36 -10 26 16 Q14 3 2 23Z');
   path('#eb3e29','M5 1 Q12 -28 47 -40 Q34 -27 28 4 L18 -1 8 12Z M34 1 Q35 -16 48 -34 L48 0Z');
   path('#ffaa33','M7 -5 Q14 -26 42 -36 L24 -21Z');
   c.restore();
   part('#39304b','M10 -24 L28 -20 31 -4 18 -6 12 -2Z');
   poly(cream,[29,-11,35,-1,23,-7,21,0,17,-9])
  });
  dot('#46304b',0,-28,22,24);oval('#fc8f33',0,-21,13,14);
  pair(()=>{
   part('#ffe099','M17 -57 Q42 -63 45 -89 Q51 -64 33 -47Z');
   part('#503957','M27 -49 L50 -56 36 -33 23 -30Z');
  });
  part('#302640','M-34 -53 L-13 -66 0 -80 13 -66 34 -53 29 -31 9 -21 -9 -21 -29 -31Z');
  path('#765171','M-23 -55 L-5 -63 0 -71 8 -64 21 -57 1 -50Z');
  path('#f56929','M0 -65 L5 -56 0 -50 -5 -56Z');
  eyes('#681726','#ffe34f');
  part('#754454','M-18 -36 L18 -36 23 -22 8 -13 -12 -13 -23 -23Z');
  pair(()=>{oval('#ff9929',10,-27,4,3);poly(cream,[14,-20,20,-23,15,-11])});
  path('#ff5821','M-7 -20 Q-14 -10 0 5 Q13 -7 6 -20Z');path('#fff197','M-3 -18 L0 0 4 -17Z')
 }else if(zone===3){
  const snow='#f7fcff',iceBlue='#94c9e6';
  pair(side=>{
   dot(iceBlue,25,-54,15,15);dot('#445475',25,-55,8);
   c.translate(0,side*beat*3);dot(iceBlue,28,-23,18,19);
   dot(snow,32,-14,15,13);
   for(let n=0;n<3;n++)poly('#1d4672',[23+n*9,-10,29+n*9,-10,26+n*9,-3])
  });
  part(iceBlue,'M-39 -36 L-32 -57 -8 -66 0 -73 6 -66 19 -70 35 -52 39 -35 34 -16 14 -10 9 -3 -1 -9 -15 -6 -32 -17Z');
  path(snow,'M-35 -32 L-31 -52 -8 -62 0 -70 5 -63 17 -66 31 -50 35 -30 28 -17 10 -15 0 -10 -25 -16Z');
  eyes('#0d3151','#8ee5ff');
  oval('#c1e3f1',0,-24,19,14);
  part(line,'M-13 -31 Q-13 -37 0 -37 Q14 -37 13 -31 L5 -24 -5 -24Z');
  oval('#6f96ad',-3,-33,5,1.8);
  part('#53233d','M-13 -21 Q0 -16 13 -21 Q8 -9 0 -11 Q-10 -10 -13 -21Z',2);
  pair(()=>poly('#fff',[5,-19,12,-20,9,-12]))
 }else{
  // A stocky road guard with copper scale, round shield and a smith's hammer.
  pair(side=>{
   c.translate(0,side*beat*2);box('#472637',4,-23,26,22,5,line,3);
   box('#b56437',3,-11,31,9,3,line,3);box(gold,8,-10,19,3);
   box('#4e5273',16,-58,26,36,6,line,4);box('#dc8130',14,-60,30,14,4,line,3);
   box('#ffdf65',18,-56,20,4)
  });
  box('#ad292e',-23,-56,46,42,6,line,3);
  c.translate(0,beat*2);
  part('#b34424','M-27 -56 L26 -56 21 -24 14 -28 1 -9 -14 -27 -21 -23Z');
  path('#ff8d31','M-21 -39 L-8 -42 0 -34 10 -45 21 -40 16 -30 12 -33 1 -17 -11 -32 -17 -29Z');
  box('#30223a',-25,-66,50,20,6);
  pair(()=>{oval('#fff5aa',12,-53,5,3);path('#ffce65','M0 -50 Q12 -40 22 -46 Q18 -31 0 -42Z')});
  part('#68617a','M-30 -57 Q-27 -85 -5 -85 L0 -95 7 -85 Q28 -84 30 -57 L17 -59 0 -55 -17 -59Z');
  path('#adb5c7','M-23 -63 Q-21 -81 -6 -81 L-12 -65Z');
  part(gold,'M-30 -66 L-6 -64 -5 -84 5 -84 6 -64 30 -66 29 -57 6 -57 0 -48 -6 -57 -29 -57Z',2);
  dot('#ffae68',0,-50,7,6);
  c.save();c.translate(-34,-29);c.rotate(-.20+beat*.09);
  box('#cd843b',-4,-40,8,55,2,line,3);box('#747288',-20,-49,40,22,4,line,3);
  box('#ffc85c',-5,-52,10,28,2,line,2);box(cream,-18,-45,36,3);dot('#6e4651',0,0,9);c.restore();
  dot(gold,32,-31,22);dot('#39395f',32,-31,17);
  path('#ffc24a','M20 -38 H44 L41 -31 H36 V-19 H28 V-31 H23Z')
 }
 c=save;return tile
}
function mobSprite(zone,frame){
 const key=zone*8+frame;
 if(!mobCache.has(key))mobCache.set(key,makeMob(zone,frame));
 return mobCache.get(key)
}
function drawMob(zone,x,y,unit,at,time){
 const frame=lowMotion.matches?1:Math.floor(time*10+at/10)%8;
 const r=unit*encounters[zone].radius;
 if(x+r*2<0||x-r*2>W||y<0||r<1)return;
 const w=Math.max(16,r*(zone===2?2.14:2.42));
 // The ellipse encodes the actual collision width even for the flying hatchling.
 oval('#2a0c24aa',x,y,r*1.05,r*.30);
 oval('#ed152a9d',x,y,r,r*.245,'#ffe2bc',Math.max(1,r*.038));
 oval('#e8262f',x,y,r*.82,r*.16);
 c.drawImage(mobSprite(zone,frame),x-w*.5,y-w*304/360,w,w);
 const sy=y-w*(zone===1||zone===2||zone===4?.66:.54),s=Math.max(6,Math.min(15,w*.153));
 c.save();c.translate(x,sy);c.scale(s,s);
 poly('#e01d2c',[0,-1.08,1,0,0,1.08,-1,0],'#fff7c5',.15);
 box('white',-.14,-.57,.28,.69,.06);oval('white',0,.43,.15,.15);c.restore()
}
