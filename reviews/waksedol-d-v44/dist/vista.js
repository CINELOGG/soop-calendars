'use strict';
// Original skyline art. Coordinates are in a 300-unit high strip, extended
// sideways to keep towers and houses in proportion on different displays.
function drawVista(g,w,h,zone){
 if(!(w>0&&h>0))return;
 g.save();
 const W=300*w/h,M=W/2,S=Math.max(.6,Math.min(1.12,W/830)),T=Math.ceil(W/(80*S));
 g.scale(h/300,h/300);g.beginPath();g.rect(0,0,W,300);g.clip();
 g.lineJoin='round';g.lineCap='round';
 let seed=284993+zone;
 function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const rect=(f,x,y,a,b)=>{g.fillStyle=f;g.fillRect(x,y,a,b)};
 function paint(f,l,n){
  if(f){g.fillStyle=f;g.fill()}
  if(l){g.strokeStyle=l;g.lineWidth=n;g.stroke()}
 }
 function shape(f,p,l,n=1){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  if(f)g.closePath();
  paint(f,l,n)
 }
 function ink(f,p,n=1){shape(null,p,f,n)}
 function oval(f,x,y,a,b=a,l,n=1){
  g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);paint(f,l,n)
 }
 function gradient(a,b,...colors){
  const grd=g.createLinearGradient(0,a,0,b);
  colors.forEach((c,i)=>grd.addColorStop(i/(colors.length-1),c));
  return grd
 }
 function glow(x,y,a,color){
  const grd=g.createRadialGradient(x,y,0,x,y,a);
  grd.addColorStop(0,color);grd.addColorStop(1,color.slice(0,7)+'00');
  rect(grd,x-a,y-a,a*2,a*2)
 }
 function place(x,y,s,paint,angle=0){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);paint();g.restore()
 }
 function row(n,fn){for(let i=0;i<n;i++)fn(i)}
 function cloud(x,y,s,tint,shine){
  place(x,y,s,()=>{
   oval(tint,2,0,92,9);
   for(const [a,b,c] of [[-56,-9,17],[-25,-13,26],[5,-21,33],[35,-13,23],[62,-6,17]]){
    oval(tint,a,b,c*1.3,c*.87);oval(shine,a-4,b-3,c*1.22,c*.75)
   }
   oval(shine,-71,0,50,3);oval(shine,86,-5,44,2)
  })
 }
 function ridge(base,size,spacing,f,light){
  let y=base-r()*size;
  for(let x=-spacing;x<W+spacing;x+=spacing){
   const next=base-r()*size,p=x+spacing*(.24+r()*.53),tip=base-size*(.65+r());
   shape(f,[x-1,320,x,y,p,tip,x+spacing,next,x+spacing+1,320]);
   if(light)shape(light,[x,y,p,tip,p-4,tip+(y-tip)*.33,p+7,tip+(y-tip)*.42,p-13,base+21,x,base+30]);
   y=next
  }
 }
 function peak(x,y,s,base,lit,snow){
  place(x,y,s,()=>{
   shape(base,[-208,240,-185,165,-118,100,-104,86,-90,89,-36,27,-24,29,0,0,36,50,55,45,96,104,112,106,138,133,190,186,210,280]);
   shape(lit,[0,0,-24,29,-36,27,-90,89,-104,86,-118,100,-185,165,-72,140,-59,109,-29,91,-47,102,-16,49,-20,72,0,52,11,32,-5,32]);
   shape(lit,[54,46,37,75,48,73,42,95,70,122,53,77]);
   if(snow){
    shape(snow,[-74,70,-36,27,-24,29,0,0,36,50,55,45,83,85,56,63,40,69,17,42,20,54,-2,26,-22,57,-19,43,-47,72,-38,51]);
    shape(snow,[-118,111,-104,86,-90,89,-80,78,-91,106,-99,99]);
   }
  })
 }
 function pine(x,y,s,dark,light,snow){
  place(x,y,s,()=>{
   rect(dark,-3,-48,6,48);
   for(let i=0;i<4;i++){
    const a=28-4*i,b=-10-i*19;
    shape(dark,[-a,b+4,0,b-43,a,b+2,a*.45,b-2,2,b+6,-a*.45,b-1]);
    shape(light,[-a,b+4,0,b-43,-4,b-21,4,b-23,-6,b-9,-a*.51,b-6]);
    if(snow)shape(snow,[-a-1,b,0,b-45,a*.91,b-4,7,b-13,1,b-8,-6,b-15,-a*.59,b-6,-a*.5,b-12]);
   }
  })
 }
 function sun(x,y,l,c){
  glow(x,y,156,c+'b0');glow(x,y,69,c);oval(l,x,y,24);
  for(const a of [-.46,-.18,.08,.28]){
   const b=x+Math.tan(a)*240;
   shape('#fff7dc20',[x-3,y,x+5,y,b+24,304,b-20,304])
  }
 }
 function birds(){
  row(10,i=>{
   const x=W*(.04+i*.098)+r()*18,y=88+Math.sin(i*4)*38+r()*18;
   place(x,y,.6+r()*.72,()=>ink('#2741659e',[-6,-2,-2,-1,0,1,2,-1,6,-3],1.3))
  })
 }
 function arch(x,y,a,b,f){
  g.beginPath();g.moveTo(x-a,y);g.lineTo(x-a,y-b);
  g.arc(x,y-b,a,Math.PI,Math.PI*2);g.lineTo(x+a,y);g.closePath();paint(f)
 }
 function flag(x,y,s){
  place(x,y,s,()=>{
   rect('#56466a',-1,-34,2,37);oval('#ffe480',0,-35,2.7);
   shape('#195bc8',[1,-33,13,-36,26,-33,40,-33,27,-26,37,-22,25,-19,14,-22,1,-18]);
   ink('#ffd967',[2,-31,13,-34,26,-31,37,-32],2);
   shape('#ffdd6c',[9,-26,14,-31,18,-26,13,-23])
  })
 }
 function tower(x,b,s){
  place(x,b,s,()=>{
   const shadow='#496099';
   rect(shadow,-31,-95,62,118);rect('#d5deef',-27,-95,52,118);
   rect('#fff5d8',-26,-95,15,118);rect('#859abf',11,-95,16,118);
   row(8,i=>{
    const y=-82+i*13;
    rect('#667bb02f',-26,y,52,1.5);rect('#667bb030',i%2?-13:1,y,1.5,13)
   });
   for(const x of [-15,0,15]){
    arch(x,-45,4,15,shadow);rect('#91dcfd',x-1,-59,2,13)
   }
   for(const y of [-78,-29]){
    rect(shadow,-33,y,66,11);rect('#fef3ca',-31,y,60,6);rect('#a1b9db',15,y,16,6);
    rect('#dfaa46',-32,y+4,64,2)
   }
   rect(shadow,-37,-101,74,21);rect('#d4ddf0',-36,-100,72,16);
   for(let i=-3;i<=3;i++)rect(shadow,i*10-3,-96,6,8);
   shape('#21488c',[-43,-100,-28,-118,-4,-174,4,-174,29,-118,43,-100,38,-96,-38,-96],shadow,3);
   shape('#1178df',[-41,-101,-26,-119,0,-176,12,-124,25,-101]);
   shape('#53b8fd',[-39,-102,-24,-120,0,-176,-10,-127,-10,-112]);
   for(let a=1;a<5;a++)rect('#a6f2ff5e',-5-a*5.1,-167+a*13,10+a*10.2,2);
   rect('#ffcf57',-40,-101,80,4);rect('#ffcf57',-7,-174,14,5);
   flag(0,-174,1)
  })
 }
 function cottage(x,y,s,snow=false){
  place(x,y,s,()=>{
   const timber=snow?'#374769':'#653438';
   rect(timber,-48,-54,96,58);
   rect(snow?'#9cb6d5':'#ffe3a0',-44,-52,54,52);
   rect(snow?'#788eb5':'#ca7950',13,-52,30,52);
   rect(timber,5,-83,14,38);rect(snow?'#e9feff':'#924f43',3,-86,18,6);
   if(snow)for(let i=0;i<5;i++)oval('#ffffff99',10+i*5,-93-i*10,6+i*2,6+i);
   shape(snow?'#306791':'#b64429',[-59,-46,-24,-85,25,-85,60,-45],timber,4);
   shape(snow?'#bbdbe8':'#fff0ba',[-53,-48,-21,-79,12,-48],timber,4);
   if(snow)shape('#f4fdff',[-61,-46,-25,-90,27,-90,61,-45,42,-48,34,-44,14,-46,-21,-76,-40,-56]);
   else {
    shape('#fa8245',[-20,-83,24,-83,41,-64,0,-64]);ink('#ffb25c',[-58,-46,-24,-85,25,-85],4)
   }
   for(const i of [-39,-21,6])rect(timber,i,-50,4,49);
   rect(timber,-44,-31,58,4);ink(timber,[-42,-49,-21,-32,-1,-49],3);
   rect(timber,-25,-72,5,24);
   for(let i of [-29,-8,27]){
    rect(timber,i-7,-24,15,18);rect('#ffbb51',i-5,-22,11,14);rect('#fff39e',i-5,-22,11,6);
    rect(timber,i,-22,1.4,14);glow(i,-17,19,'#ffae365b')
   }
  })
 }
 if(zone<4){
  const palettes=[
   ['#1658bd','#45c5ff','#fff6cb'],['#459adb','#ffda86','#fff4c4'],
   ['#31132f','#ba343d','#ffa13a'],['#3e609e','#83bee8','#f6fcff']
  ];
  rect(gradient(0,300,...palettes[zone]),0,0,W,300);
  if(zone!==2){
   sun(W*(zone===1?.74:.22),85,zone===3?'#fffaff':'#fffad9',zone===1?'#ffd045':'#fff6c0');
   row(T,i=>cloud((i+r())*W/T,36+r()*118,(.22+r()*.6)*S,zone===1?'#ffd4a5aa':'#b2dffcbb','#fffef9bb'))
  }
 }
 if(zone===0){
  ridge(245,76,105,'#72acdc','#a1e1eb');
  for(const side of [-1,1])peak(M+side*W*.35,104,1.18,'#72a5cf','#aad8e9','#ebf6fc');
  ridge(282,72,80,'#467dae','#70abcb');
  for(let i=-T;i<=T;i++){
   const x=M+i*56*S,b=260+r()*37;
   tower(x,b,(.28+r()*.29)*S)
  }
  rect(gradient(142,275,'#b6edff00','#b6edff9e'),0,133,W,162);
  tower(M,263,.88*S);
  for(const side of [-1,1]){
   tower(M+side*.39*W,274,.9*S);
   tower(M+side*.20*W,260,.68*S);
  }
  rect('#52649b',0,248,W,55);rect('#b6cbe1',0,245,W,46);
  row(Math.ceil(W/26),i=>{
   rect('#566795',26*i,232,18,18);rect('#e6f0ef',26*i,232,14,17);
   arch(26*i+10,300,9,24,'#476090');rect('#2357ad',26*i+16,257,12,23);
   shape('#ffd367',[26*i+15,279,26*i+28,279,26*i+22,285])
  });
  rect('#fff4cb',0,250,W,4);rect('#b48b47',0,254,W,3);
  for(const side of [-1,1]){
   tower(M+side*W*.29,299,1.29*S);
   tower(M+side*W*.47,307,.83*S);
   tower(M+side*61*S,302,.67*S)
  }
  place(M,300,S,()=>{
   rect('#43609c',-46,-72,92,72);rect('#fff4d8',-43,-69,86,69);
   arch(0,0,36,24,'#738dbd');arch(0,0,30,24,'#294477');
   rect('#2257bd',-45,-77,90,9);rect('#ffd369',-46,-78,92,3);
   shape('#1854bc',[-13,-80,13,-80,11,-63,0,-55,-11,-63],'#ffc651',3)
  });
  birds()
 }else if(zone===1){
  ridge(235,63,132,'#bc9673','#f3bb75');ridge(251,36,60,'#94704b','#deaa50');
  for(let i=0;i<11;i++)oval('#8a903a',i*W/10,293,124,53+r()*30);
  function oak(x,y,s){
   place(x,y,s,()=>{
    shape('#6d3930',[-7,3,-4,-41,-24,-67,0,-51,24,-73,6,-39,10,5]);
    for(const [a,b,d] of [[-24,-57,23],[16,-61,27],[-5,-78,31],[8,-93,19]]){
     oval('#994222',a,b,d*1.2,d);
     oval('#e47120',a-3,b-6,d*1.13,d*.92);
     oval('#ffa626',a-5,b-13,d*.94,d*.74);
     oval('#ffda46',a-9,b-17,d*.75,d*.56);
     row(6,()=>oval('#fff289',a-16+r()*d,b-14-r()*d*.63,3.4,2.7))
    }
   })
  }
  row(T*2,i=>oak((i+r())*W/(T*2),260+r()*20,(.21+r()*.39)*S));
  place(W*.735,286,S,()=>{
   shape('#82504a',[-35,0,-20,-118,20,-118,35,0]);
   shape('#ffe4aa',[-32,0,-18,-111,4,-111,12,0]);
   shape('#cc4733',[-35,-111,0,-149,35,-111],'#673535',3);
   arch(-2,-37,6,14,'#864135');
   place(0,-104,1,()=>{
    for(let i=0;i<4;i++)place(0,0,1,()=>{
     rect('#744439',-3,-90,6,90);rect('#fff6c5',2,-89,18,58);
     ink('#aa6836',[1,-89,21,-89,21,-31,1,-31],2);
     row(4,j=>rect('#c1945e',2,-80+j*13,18,2));
    },i*Math.PI*.5+.47);
    oval('#864027',0,0,10);oval('#f9c754',0,0,5)
   })
  });
  row(T,i=>cottage((i+r())*W/T,287+r()*10,(.45+r()*.4)*S));
  for(const f of [.03,.31,.57,.92])oak(W*f,304,(f>.8||f<.1?1.86:1)*S);
  cottage(W*.17,302,1.45*S);cottage(W*.818,304,1.09*S);
  birds()
 }else if(zone===2){
  glow(W*.28,182,217,'#ff9500');
  row(T,i=>cloud(i*W/T,20+r()*70,.58+r()*.8,'#7b2937aa','#35133188'));
  ridge(258,84,128,'#843042','#c34a30');
  function volcano(x,y,s){
   place(x,y,s,()=>{
    row(13,i=>{
     const a=10+i*3.4,b=-i*13;
     oval('#5f2438',i*5,b,a*1.42,a);oval('#432139',i*6,b-4,a*1.23,a*.83)
    });
    glow(0,1,90,'#ff5300');glow(0,0,43,'#fffb54');
    row(22,()=>{const x=(r()-.5)*116;ink('#ffb422',[x,-5-r()*72,x*.78,-14],r()*2)});
    shape('#461a35',[-240,188,-117,92,-84,82,-28,0,26,0,76,62,118,74,172,154,230,202]);
    shape('#7d2838',[-239,188,-117,92,-84,82,-28,0,5,3,-61,101,-50,119]);
    shape('#b43527',[20,0,76,62,118,74,130,113,97,84,77,81]);
    for(const d of [-1,1]){
     let a=d*11,b=1;
     for(let i=0;i<10;i++){
      const u=a+d*(r()*22+(i===3?-17:1)),v=b+8+r()*14;
      ink('#fa3c1b',[a,b,u,v],9-i*.45);ink('#ffb115',[a,b,u,v],4-i*.22);ink('#fff28b',[a,b,u,v],1.5);
      a=u;b=v
     }
    }
    oval('#ff5b21',0,1,30,6);oval('#fff8ae',1,0,24,3)
   })
  }
  volcano(W*.76,163,.83*S);volcano(W*.22,129,1.18*S);
  ridge(269,44,64,'#301735','#692238');
  rect(gradient(237,287,'#ff571800','#ff6b16ad'),0,237,W,58);
  for(let i=0;i<T*2;i++){
   const x=r()*W,b=4+r()*18,y=303-r()**3*(60+100*Math.abs(x/W-.5));
   shape('#241733',[x-b,313,x-b*.45,y,x+b*.6,y-9,x+b,313]);
   shape('#9b2e37',[x-b,313,x-b*.45,y,x+b*.6,y-9,x-b*.17,y+6])
  }
  ridge(314,20,38,'#19152d','#482037');
  row(T*5,()=>{let x=r()*W,y=130+r()*176;oval('#ffc353',x,y,1.4,2);glow(x,y,7,'#ff710088')})
 }else if(zone===3){
  ridge(232,87,100,'#a7cbea','#deecf9');
  for(let i=-T;i<=T;i++){
   peak(M+i*189*S,96+38*r(),.91*S,'#7393ca','#bdd8f7','#e4f9fd')
  }
  for(const side of [-1,1])peak(M+side*W*.31,side===1?59:82,1.45,'#486596','#8eafdf','#f2feff');
  rect(gradient(132,252,'#d3f5ff00','#eaf8ffae'),0,132,W,129);
  for(let i=0;i<T*6;i++)pine(r()*W,265+r()*20,(.18+r()*.43)*S,'#395f93','#608dba','#b4d8f5');
  for(let i=0;i<9;i++)oval('#e1f5ff',i*W/8,314,130,41+r()*14);
  for(let side of [-1,1]){
   cottage(M+side*W*.26,285,(side<0?.99:.78)*S,true);
   for(let i=0;i<7;i++)pine(M+side*(.31+i*.036)*W,288+r()*23,(.74+r()*.78)*S,'#143c63','#29648a','#f5fdff');
   oval('#d1ecfc',M+side*W*.34,314,W*.22,24)
  }
  row(T*6,()=>oval('#ffffffbd',r()*W,r()*276,1+r()*1.3))
 }else{
  const royal=zone===5;
  rect(gradient(0,300,'#181327',royal?'#663451':'#8a3023',royal?'#ffad52':'#ff6417'),0,0,W,300);
  const metal='#23172b',gold=royal?'#ffbf4b':'#e78639',bright=royal?'#fff193':'#ffbb54';
  function gear(x,y,s){
   place(x,y,s,()=>{
    row(18,i=>place(0,0,1,()=>{rect('#492441',-7,-79,14,15);rect(gold,-7,-79,14,4)},i*Math.PI/9));
    oval(null,0,0,62,62,metal,16);oval(null,0,0,61,61,'#ab542d',7);
    row(8,i=>place(0,0,1,()=>rect(metal,-5,-58,10,63),i*Math.PI/4));
    oval(metal,0,0,19);oval(gold,0,0,10);oval(metal,0,0,6)
   })
  }
  function pier(x,s){
   place(x,300,s,()=>{
    rect(metal,-40,-600,80,600);rect('#6c3840',-28,-520,56,520);rect('#3b263c',-15,-520,38,520);
    for(let a of [-1,1])rect(gold,a*33-2,-570,4,570);
    for(let y of [-239,-75,-32]){
     rect(metal,-49,y,98,20);rect('#bc6643',-46,y+2,92,12);rect(bright,-46,y+2,92,3);
     for(let i=-2;i<=2;i++)oval('#542a32',i*18,y+9,3)
    }
    if(royal){
     shape('#99172b',[-34,-211,34,-211,34,-106,0,-74,-34,-106],gold,4);
     shape('#ffbd51',[0,-189,23,-141,0,-103,-23,-141]);
     shape('#871529',[0,-168,10,-140,0,-124,-10,-140])
    }else{
     for(let y=-218;y<-100;y+=16)oval(null,0,y,6,12,'#d38342',4);
     shape('#ffdb65',[-16,-110,16,-110,11,-80,-11,-80],metal,5);glow(0,-90,60,'#ff8c19b3')
    }
   })
  }
  row(T,i=>{
   const x=i*W/T;
   shape('#421b29',[x-24,300,x-17,207,x-20,200,x-2,180,x+17,200,x+14,231,x+33,300]);
   rect('#ffab36',x-14,207,18,4);rect('#ff7126',x-5,222,8,69)
  });
  for(const side of [-1,1]){
   const x=M+side*W*.325;
   if(!royal)gear(x,132,1.2*S);
   const a=x-32*S;
   rect(gradient(133,300,'#fff6a8','#ffbf23','#ff4508'),a,148,64*S,153);
   for(let i=0;i<12;i++)rect('#fffeb94d',a+i*5*S,147,2*S,62+r()*79);
   glow(x,235,124,'#ff6100b5');
   for(let i=0;i<3;i++){
    const y=85+i*24;
    ink(metal,[M,y-80,W*(.5+.27*side),y,W*(.5+.42*side),y+8,M+side*W,y-92],22);
    ink(gold,[M,y-70,W*(.5+.27*side),y+10,W*(.5+.42*side),y+18,M+side*W,y-82],3)
   }
   pier(M+side*W*.43,1.18*S);pier(M+side*W*.215,.95*S);
   gear(M+side*W*.49,300,.85*S);
   if(royal)glow(M+side*W*.215,161,58,'#ffc85a77')
  }
  // Interior of a mountain: vaulted stone galleries, furnace conduits and hanging chains.
  const basalt='#211626',brass='#cd7730',rim='#ffda75';
  for(const side of [-1,1]){
   g.save();g.translate(M,0);g.scale(side,1);
   const length=W*.55;
   shape(basalt,[0,0,length,0,length,74,length*.70,52,length*.46,69,0,16]);
   for(let n=0;n<18;n++){
    const x=length*n/18,y=9+Math.sin(n*.46)*13+n*2.35;
    shape(n%2?'#342337':'#432535',[x,0,x+length/18+2,0,x+.055*length,y+7,x,y+19]);
   }
   for(const [x,h] of [[length*.24,127],[length*.64,125],[length*.79,89]]){
    for(let y=4;y<h;y+=11){
     oval(null,x,y,4,9,basalt,4);oval(null,x,y,4,9,'#ce723c',1.3)
    }
    rect(basalt,x-10,h-4,20,24);rect('#ff9e27',x-6,h,12,15);
    rect('#fff59f',x-3,h,6,13);glow(x,h+5,42,'#ff982ea0')
   }
   for(let n=0;n<3;n++){
    const y=201+n*37;
    for(let j=0;j<length/44;j++){
     const x=j*44+3;
     rect('#231426',x,y,40,31);rect('#853627',x+3,y+3,34,27);
     for(let k=0;k<3;k++){
      rect('#ff8c23',x+6+k*11,y+9,6,12);rect('#ffe086',x+6+k*11,y+9,6,5)
     }
    }
    rect('#341d2a',0,y-4,length,6);rect('#efa248',0,y-4,length,1.5)
   }
   const falls=length*.49;
   for(let j=0;j<3;j++){
    const x=falls+34*j*S,y=151+j*10;
    rect(basalt,x-5,y-7,31*S+10,29);
    rect('#b25f34',x-5,y-7,31*S+10,7);
    rect(gradient(y,299,'#ff5711','#ffcb25','#ff5513'),x,y+7,31*S,154);
    rect('#fffbbc',x+7*S,y+7,9*S,154);
    rect('#ffa51d',x+17*S,y+22,6*S,154);
    glow(x+10,267,65,'#ff7829bc')
   }
   // Monumental bearded stone sentinels cut from the mountain.
   place(length*(royal?.39:.67),294,Math.min(1.16,W/900)*1.12,()=>{
    const iron='#5a4352',wall='#302437',lit='#d48952';
    shape(wall,[-50,6,-38,-68,-58,-90,-48,-137,0,-160,58,-134,70,-90,42,-56,45,6],brass,4);
    shape(iron,[-44,2,-32,-93,37,-93,40,2],basalt,3);
    for(let d of [-1,1]){
     shape(lit,[d*12,-142,d*55,-138,d*65,-103,d*40,-114,d*27,-95],wall,4);
     shape(iron,[d*6,-128,d*42,-136,d*47,-117,d*31,-105],wall,3);
     shape(lit,[d*29,-79,d*40,-8,d*12,-10],wall,3);
     rect(wall,d*23-4,-61,8,47)
    }
    shape(iron,[-33,-172,29,-172,28,-113,15,-94,0,-67,-23,-96],basalt,5);
    shape(lit,[-24,-143,0,-137,23,-146,20,-122,0,-94,-1,-117,-9,-100],wall,3);
    shape(wall,[-30,-163,29,-163,19,-139,-23,-139]);
    for(let i of [-1,1])ink(rim,[i*6,-148,i*19,-151],4);
    shape(lit,[0,-164,10,-140,0,-135,-10,-140],wall,3);
    shape('#865646',[-36,-156,-40,-177,-24,-173,0,-199,24,-173,38,-177,34,-156,0,-162],basalt,5);
    ink(rim,[-36,-156,0,-163,34,-156],3);ink(brass,[0,-197,0,-161],6);
    rect(wall,-10,-87,20,82);rect(brass,-6,-87,12,77);
    rect(basalt,-42,-94,84,25);rect(lit,-37,-90,74,15);rect(wall,-35,-87,70,6);
    rect(brass,-9,-94,18,25);
    rect(basalt,-56,-11,112,14);rect(lit,-54,-11,108,4)
   });
   g.restore()
  }
  place(M,300,Math.min(S*1.17,1.1,W/467),()=>{
   // Stepped stone arch and a brass-keystoned opening.
   const arch=[-142,0,-142,-135,-107,-135,-107,-175,-68,-175,-68,-204,0,-235,68,-204,68,-175,107,-175,107,-135,142,-135,142,0];
   shape('#2c2132',arch,brass,8);ink(rim,arch,2);
   shape('#5d3140',[-96,1,-96,-116,-67,-164,0,-201,67,-164,96,-116,96,1],gold,6);
   shape(royal?'#7a1d29':'#fa5a08',[-84,0,-84,-106,-60,-155,0,-185,60,-155,84,-106,84,0],basalt,6);
   for(const side of [-1,1]){
    for(let j=0;j<6;j++){
     const x=side*117,y=-20*j-20;
     rect('#814831',x-18,y,36,18);rect('#59313c',x-9,y,24,14);rect('#cf8832',x-15,y,30,2)
    }
    shape('#a1232e',[side*91,-167,side*140,-167,side*140,-73,side*116,-51,side*91,-73],gold,3);
    const x=side*116;
    rect(bright,x-14,-130,28,9);rect(bright,x-4,-126,8,35);
    ink(gold,[x-11,-146,x,-155,x+11,-146],3)
   }
   if(royal){
    glow(0,-70,103,'#ff96495c');
    for(let j of [-1,1,0])place(j*48,-20,j?.65:1,()=>{
     shape('#591f30',[-29,-10,-34,-56,-25,-64,-27,-96,-14,-85,0,-126,14,-85,27,-96,25,-64,34,-56,29,-10],gold,5);
     rect('#ce2e2f',-14,-75,28,39);rect('#f26434',-24,-44,48,9);
     for(const x of [-22,22])rect(rim,x-4,-57,8,39);
     shape('#fff8ab',[-6,-92,0,-103,6,-92,0,-81])
    })
   }else{
    glow(0,-71,117,'#ffb113');oval('#fff9a9',0,-63,60);
    for(let i=-2;i<=2;i++)ink('#ffd65a',[i*25,-130,i*20,-75],5);
    shape(basalt,[-87,-99,79,-99,54,-73,24,-65,20,-44,43,-26,-45,-26,-26,-43,-26,-65,-58,-68],brass,4);
    rect('#8c543c',-66,-93,120,9);rect('#ffd438',-53,-94,101,3);
    shape(gold,[-15,-68,0,-81,15,-68,0,-53]);shape(basalt,[-7,-68,0,-74,7,-68,0,-61])
   }
   row(5,i=>rect(i%2?brass:metal,-105-i*7,-24+i*5,210+i*14,6))
  });
  row(T*6,()=>{let x=r()*W,y=140+r()*176;oval('#ffe866',x,y,1.1,2.2);glow(x,y,6,'#ff710088')})
 }
 g.restore()
}
