'use strict';
// All distances in metres, time in simulated seconds. No rendering clock or random source in the simulation.
const invincibilityInfo='무적 중에는 코스 밖으로 밀려나지 않고, 몹에 부딪혀도 점수와 콤보를 잃지 않아요. 연료 소모도 멈춰요.';
const Karts=[
 ['우왁굳','#a8db25','#56901b','스킵안','최대 연료 110 · 첫 이탈 시 100m 전진','주행 중 첫 코스 이탈 때 한 번, 100m 앞 도로 중앙으로 이동해 2초간 보호받아요. 연료가 다하면 발동하지 않아요. 건너뛴 거리와 별·트로피, 500m 돌파, 코너 기본 점수를 모두 받아요. 발동 시 피버 중이면 2배예요. 연료와 피버 게이지는 그대로이고 정밀 연속 기록은 끊겨요.','아이템 획득 반경 −15%'],
 ['아이네','#bb91ff','#7443c7','천상의 목소리','연료 소모 −12% · 정밀 코너 15회 연속 성공 시 5초 무적',invincibilityInfo+' 재사용 대기 25초.','방향 전환 반응 −8%'],
 ['징버거','#ffca27','#ed8421','빵사와','연료 회복량 +30% · 연료통 4개마다 발동','앞뒤 100m씩, 모든 줄에서 놓친 동전과 앞으로 나올 동전을 한 번에 모아요. 동전마다 콤보와 피버 배율이 적용돼요. 트로피와 연료통은 직접 챙기세요.','기본 연료 소모 +10%'],
 ['릴파','#5270ed','#20348b','전투 읍읍읍','회전 반경 −15% · 정밀 코너 8회 연속 성공 시 5초 무적',invincibilityInfo,'아이템 회복량 −15%'],
 ['주르르','#ff87bc','#db347e','참을 수 없어욧','획득 반경 +40% · 점수 아이템 20개 수집 시 5초 무적',invincibilityInfo+' 재사용 대기 20초.','점수 아이템 기본 점수 −10%'],
 ['고세구','#5fe5ff','#0799d5','세 세구 라이드','주행 속도 +5% · 무접촉 12초마다 가속','12초간 가장자리를 피하면 4초간 속도 +15%, 획득 점수 +20%. 발동 1초 전에 알려 드려요.','기본 연료 소모 +12%'],
 ['비챤','#46e69c','#009579','우~ 나 핫걸','빙판 미끄러짐 −20% · 위험할 때 시간 감속','0.5초 안에 코스를 벗어날 것 같으면 실제 1.5초간 시간이 절반 속도로 흘러요. 재사용 대기 30초.','최대 연료 95']
];

// Lateral positions are sampled every span metres. Tracks start and finish
// at the centre and use a multiple of 10 m for the existing item grid.
const tracks=[{
 id:'stadium',name:'잔디동 경기장',period:1600,span:40,arc:.155,
 fuel:{can:15,drift:3,growth:.000023},
 nodes:[0,0,12,-1,11,-3,-16,-5,8,-5,8,17,4,-8,3,-8,-15,-4,8,-6,6,-8,5,16,4,-10,4,-8,-18,-4,7,-4,5,-6,4,16,3,-10,2,-12,0],
 iceZones:[[310,390],[765,845],[1200,1340]],
 widthAt(d){
  return 6.8-1.6*Math.min(1,Math.max(0,d-100)/500)-.75*Math.min(1,Math.max(0,d-600)/800)
 }
},{
 id:'ironforge',name:'와우 원정길',period:5000,finish:5000,span:40,arc:.18,
 fuel:{can:7,drift:1.5,growth:.000004},
 stages:['스톰윈드','골드샤이어','불타는 평원','던모로','아이언포지'],
 // One independent 25-span terrain profile per kilometre. The final section
 // is in radial coordinates on a circular boulevard around the great forge.
 nodes:[0,0,8,0,9,1,-7,2,-6,3,-8,0,10,2,-7,2,-7,-14,-5,4,-4,6,-4,4,-5,0,
  9,0,-10,-2,8,-3,7,15,4,-5,6,-3,-11,-2,7,-2,9,-2,-12,0,-8,2,12,2,-8,
  5,-6,4,15,3,-8,5,-6,5,-6,-15,-4,8,-3,10,0,-12,1,-11,2,-9,4,-7,6,-5,
  5,-4,5,14,6,-3,5,-4,-13,-5,3,-5,4,-5,4,13,4,-5,4,-6,3,-6,4,12,0,
  -7,5,-6,4,-8,3,15,4,-7,6,-6,-15,-5,8,-5,7,-6,4,15,3,-9,3,-9,0,0],
 iceZones:[[3080,3380],[3470,3620],[3720,3940]],
 widthAt(d){
  const widths=[11.8,11.1,10.6,11.4,11.1],i=stageIndex(d);
  const u=Math.min(1,Math.max(0,(d-i*1000)/65));
  return i?widths[i-1]+(widths[i]-widths[i-1])*u:widths[0]
 }
}];
// Only the expedition uses a broad, sweeping line. Its final 40 m stay straight.
const expedition=tracks.find(t=>t.id==='ironforge');
expedition.nodes=expedition.nodes.map((x,i)=>Math.round(x*[1.57,1.72,1.83,1.62,1.76][stageIndex(i*40)]));
function stageIndex(d){return Math.max(0,Math.min(4,Math.floor(d/1000)))}
function stageName(d){
 return d>=activeTrack.finish?'아이언포지 왕궁':activeTrack.stages[stageIndex(d)]
}
function forgeLap(d){return Math.min(1,Math.max(0,(d-4000)/1000))}
function isCheckpoint(d){return activeTrack.finish&&d>0&&d<activeTrack.finish&&d%1000===0}
const kmFuel=45;
let activeTrack=tracks[0];
function selectTrack(id){
 activeTrack=tracks.find(track=>track.id===id)??tracks[0];
 return activeTrack
}
function widthAt(d){return activeTrack.widthAt(d)}
function gate(d){return d>=2*activeTrack.span&&d%activeTrack.span===0&&(!activeTrack.finish||d<activeTrack.finish-activeTrack.span)}

const frenzyDuration=4,skipLength=100;
const pointsPerMetre=10,passPoints=50,milestonePoints=1000;
// The simulation clock controls scoring, the counter and its sound even on mute.
const comboWindow=.65,comboSize=5,comboValue=100;
function breakCoins(p){
 p.coinCombo=0;p.coinAt=-1;p.comboAward=null
}
function takeCoins(p,count,tell){
 const before=p.coinCombo;
 p.coinCombo+=count;p.coinAt=p.elapsed;
 p.coinBest=Math.max(p.coinBest,p.coinCombo);
 const groups=Math.floor(p.coinCombo/comboSize);
 const passed=groups-Math.floor(before/comboSize);
 if(passed){
  const points=award(p,passed*comboValue);
  p.comboPoints+=points;
  p.comboAward={at:p.elapsed,combo:groups*comboSize,points}
 }
 tell('coin','',{count:p.coinCombo,bonus:passed>0})
}
function itemPoints(type){return type===2?0:type===3?300:50}
function chargeMeter(p,gain,tell){
 if(p.rush>0)return;
 p.meter=Math.min(100,p.meter+gain);
 if(p.meter<100)return;
 p.meter=0;p.fires++;p.rush=frenzyDuration;p.burst=0;
 tell('fever','FEVER ×2')
}
function award(p,v){
 const n=v*(p.boost?1.2:1);
 p.pts+=n;
 if(p.rush>0){p.pts+=n;p.bonusPts+=n;p.burst+=n}
 return p.rush>0?n*2:n
}
function fuelBurn(s,delta,near){
 const growth=activeTrack.fuel.growth;
 if(activeTrack.finish)return delta*(.066+growth*s+(near?.03:0));
 return delta*(.107+growth*s+(near?.055:0))
}
function canFuel(k){
 const base=activeTrack.fuel.can;
 return Math.round(base*(k===2?130:k===3?85:100))/100
}
function fillTank(p,amount){
 const old=p.hp;
 p.hp=Math.min(p.id===2?115:p.max,p.hp+amount);
 return p.hp-old
}
// Each kart has its own pace clock. The rate is in m/s² before boosts.
// Rows follow the roster. Corner drag is the maximum loss on one reversal.
const handling=[
 {accel:.67,drag:.13}, // 우왁굳
 {accel:.55,drag:.08}, // 아이네
 {accel:.64,drag:.16}, // 징버거
 {accel:.71,drag:.10}, // 릴파
 {accel:.69,drag:.14}, // 주르르
 {accel:.80,drag:.19}, // 고세구
 {accel:.60,drag:.09}  // 비챤
];
function acceleration(id){return handling[id].accel}
function speedAt(t,id=0){
 const gain=t*acceleration(id);
 const ramp=activeTrack.finish?18*Math.tanh(gain/18):Math.min(14,gain)+5*Math.log1p(Math.max(0,gain-14)/7.5);
 return (26+ramp)*(id===5?1.05:1)
}
function handlingText(id){
 return '초반 매초 +'+(acceleration(id)*(id===5?1.05:1)*3.6).toFixed(2)+' km/h · 코너 감속 '+Math.round(handling[id].drag*100)+'%'
}
// Join straight approaches with short quadratic arcs. Position and slope
// remain continuous at the apex and where the arc meets the approach.
function cornerProfile(t){
 const arc=activeTrack.arc;
 const u=Math.min(t,1-t);
 const y=(u<arc?u*u/(2*arc):u-arc/2)/(1-arc);
 return t<.5?y:1-y
}
function road(d){
 if(d<=0||d>=activeTrack.finish)return 0;
 const {nodes,period,span}=activeTrack;
 const f=d%period/span,i=Math.floor(f);
 return nodes[i]+(nodes[i+1]-nodes[i])*cornerProfile(f-i)
}
// Derivative of the road's quadratic approaches and linear middle section.
function roadSlope(d){
 if(d>=activeTrack.finish)return 0;
 const {nodes,period,span,arc}=activeTrack;
 const f=d%period/span,i=Math.floor(f),t=f-i;
 return (nodes[i+1]-nodes[i])/span*Math.min(1,t/arc,(1-t)/arc)/(1-arc)
}
function ice(d){
 if(d>=activeTrack.finish||d<0)return false;
 const t=d%activeTrack.period;
 return activeTrack.iceZones.some(([start,end])=>t>=start&&t<end)
}
function coin(d){
 if(d%200===0)return [0,2];
 const j=(d%activeTrack.period)/10;
 return [gate(d)?0:2.45*Math.sin(j*.76),j%40===10?3:1]
}
// Lane centres and collision stripes are shared by rendering, the race and Skip Eye.
// Absolute road marks keep the course reproducible for all drivers.
const encounters=[
 {name:'시궁창 악어',loss:500,radius:3.4},
 {name:'멀록',loss:650,radius:3.1},
 {name:'검은 새끼용',loss:800,radius:2.88},
 {name:'얼음발톱흰곰',loss:950,radius:2.97},
 {name:'아이언포지 경비병',loss:1200,radius:3.02}
];
const lanePlan=[
 [[0],[1],[-1],[0],[1],[0],[-1],[1],[0],[-1]],
 [[-1],[0],[1],[-1,1],[0],[1],[-1],[0],[-1,1],[0]],
 [[0,1],[-1],[0],[-1,1],[0],[1],[-1,0],[1],[0],[-1,1]],
 [[-1,1],[0],[1],[-1],[0],[1],[-1,1],[0],[1],[-1,0]],
 [[0,1],[-1,1],[0],[-1,0],[1],[0,1],[-1,1],[0],[-1,0],[1]]
];
// Keep the same hazards, trophies and fuel marks for every driver. Groups of
// three fan out either side of a hazard. The last 10 m lead only to open lanes.
function buildTrail(){
 const rows=[],all=[-1,0,1];
 for(let d=40;d<expedition.finish;d+=10){
  const zone=stageIndex(d),group=Math.floor(d/100);
  const gap=d%100-(group%2?40:60);
  const pattern=group<49?lanePlan[zone][group%10]:[];
  const open=all.filter(i=>!pattern.includes(i));
  const lane=expedition.widthAt(d)*.60;
  const mobs=gap===0?pattern.map(i=>i*lane):[];
  const pickups=[];
  if(d%200===0)pickups.push([0,2]);
  else if(d%400===100){
   const prize=(Math.floor(d/400)+zone)%2?1:-1;
   pickups.push([prize*lane,3])
  }else{
   let lanes;
   if(!pattern.length)lanes=[0]; // final approach to the palace
   else if(gap===-10||gap===0)lanes=open;
   else if(gap===-20||gap===10||gap===20)lanes=all;
   else if(Math.abs(gap)===50)lanes=[]; // leave air between groups
   else if(gap===-30&&group%3===1)lanes=open;
   else if(Math.abs(gap)===40)lanes=[0];
   else lanes=[open.includes(0)?0:open[group%open.length]];
   for(const i of lanes)pickups.push([i*lane,1])
  }
  // Empty rows are intentional. Falling back to stadium items would refill them.
  rows[d/10]={pickups,mobs,zone}
 }
 return rows
}
const trailRows=buildTrail();
function rowAt(d){return activeTrack===expedition?trailRows[d/10]:null}
function pickupsAt(d){return rowAt(d)?.pickups??[coin(d)]}
function invincible(p){return p.timer>0&&(p.id===1||p.id===3||p.id===4)}
function shielded(p){return invincible(p)||p.id===0&&p.timer>0}
function sweptCoin(p,d){return p.id===2&&d<=p.sweptTo}
function collectCoins(p,count,tell){
 if(!count)return;
 p.items+=count;
 if(!p.rush)p.meter=Math.min(99,p.meter+2*count);
 award(p,itemPoints(1)*count*(p.id===4?.9:1));
 takeCoins(p,count,tell)
}
function sweepCoins(p,d,tell){
 // Anchor to the can's grid mark, not the fractional end of the tick.
 // Each row allows just one ordinary pickup. Keep absolute marks across laps.
 const end=Math.min(d+100,(activeTrack.finish??Infinity)-10);
 let count=0;
 for(let at=Math.max(40,d-100,p.sweptTo+10);at<=end;at+=10){
  for(const [,type] of pickupsAt(at))if(type===1)count++;
  if(p.recentCoins.includes(at))count--
 }
 p.sweptTo=end;p.sweepCount=count;p.recentCoins.length=0;
 collectCoins(p,count,tell)
}
function meetMob(p,row,pos,tell){
 if(!row?.mobs.length||shielded(p))return;
 const mob=encounters[row.zone];
 if(!row.mobs.some(x=>Math.abs(pos-x)<=mob.radius))return;
 // Never multiply a penalty, even in fever. Fractions of distance points survive.
 const loss=Math.min(Math.floor(p.pts),mob.loss);
 breakCoins(p);p.pts-=loss;p.hits++;p.loss+=loss;p.lastHit={at:p.elapsed,zone:row.zone,loss};
 tell('mob',mob.name+' −'+loss.toLocaleString('ko-KR')+'점')
}
function skipAhead(p){
 breakCoins(p);
 const {d,x,v,lean,swing,drift}=p;
 p.skipFrom={d,x,v,lean,swing,drift,pts:p.pts,burst:p.burst};
 const end=Math.min(d+skipLength,activeTrack.finish??Infinity);
 // Normal driving settles everything through d. Only score marks in (d, end].
 // Keep absolute distances for milestones and gates, even on the next lap.
 let points=(activeTrack.finish?end-d:skipLength)*pointsPerMetre;
 for(let at=(Math.floor(d/10)+1)*10;at<=end;at+=10){
  if(at>=40&&at!==activeTrack.finish)for(const [,type] of pickupsAt(at))points+=itemPoints(type);
  if(gate(at))points+=passPoints;
  if(at%500===0)points+=milestonePoints
 }
 p.skipPoints=award(p,points);
 p.d=end;p.x=road(end);p.v=roadSlope(end)*p.speed;
 p.streak=0;p.approach=0;p.lean=0;p.swing=0;p.drift=0;p.tight=false;p.near=false;
 // A reversal just after landing cannot claim a skipped apex retroactively.
 p.lastBend=Math.floor(end/activeTrack.span)*activeTrack.span
}
// A drift is earned by reversing real lateral motion at a bend, once per apex.
function bendAt(at){
 const span=activeTrack.span;
 if(at<2*span||at>=activeTrack.finish)return 0;
 const a=road(at)-road(at-span), b=road(at+span)-road(at);
 return a*b<0?Math.sign(b):0
}
function steerThrough(p,oldV,tell){
 if(Math.abs(p.v)>.24*p.speed)p.approach=Math.sign(p.v);
 if(!p.approach||oldV*p.v>0||p.approach*p.v>=0)return;
 const way=-p.approach;
 p.approach=0;
 const span=activeTrack.span,at=Math.round(p.d/span)*span;
 if(at===p.lastBend||Math.abs(p.d-at)>12||way!==bendAt(at))return;
 p.lastBend=at;p.drift=.82;p.swing=way;p.drifts++;
 p.tight=Math.abs(p.d-at)<=5.5&&Math.abs(p.x-road(p.d))<=(activeTrack===expedition?4.4:widthAt(p.d)*.62);
 if(p.tight){
  p.clean++;
  fillTank(p,activeTrack.fuel.drift);award(p,200);
  p.meter=p.rush>0?0:Math.min(99,p.meter+6)
 }
 tell(p.tight?'clean':'drift',p.tight?'NICE DRIFT':'DRIFT')
}
function initial(id){return {id,d:0,x:0,v:0,hp:id===0?110:id===6?95:100,max:id===0?110:id===6?95:100,pts:0,elapsed:0,slow:0,streak:0,best:0,precision:0,turns:0,items:0,recentCoins:id===2?[]:null,sweptTo:0,sweepCount:0,coinCombo:0,coinBest:0,coinAt:-1,comboAward:null,comboPoints:0,hits:0,loss:0,lastHit:null,hearts:0,uses:0,timer:0,cd:0,charge:0,reason:'',outSign:0,skipFrom:null,skipPoints:0,savedAt:-1,paceTime:0,speed:speedAt(0,id),boost:false,near:false,notice:'',stamp:-9,peak:0,lastBend:-1,drift:0,drifts:0,swing:0,approach:0,meter:0,fires:0,bonusPts:0,rush:0,burst:0,clean:0,tight:false,lean:0,warned:false}}
function step(p,right,dt,tell=()=>{}){
 if(p.reason)return;
 const k=p.id;
 p.elapsed+=dt;
 if(p.coinCombo&&p.elapsed-p.coinAt>comboWindow+1e-9)breakCoins(p);
 if(p.rush>0){
  p.rush=Math.max(0,p.rush-dt);
  if(p.rush<1e-8){p.rush=0;p.bankedAt=p.elapsed;tell('bank','피버 +'+Math.floor(p.burst).toLocaleString('ko-KR'))}
 }
 p.slow=Math.max(0,p.slow-dt);
 if(p.slow>0)dt*=.5;
 const protectedFuel=invincible(p);
 p.cd=Math.max(0,p.cd-dt);p.timer=Math.max(0,p.timer-dt);
 if(k<=4&&p.timer<1e-9)p.timer=0;
 if((k===1||k===4)&&p.cd<1e-9)p.cd=0;
 const skill=(duration,lock=0)=>{p.charge=0;p.uses++;p.timer=duration;p.cd=lock;tell('skill',Karts[k][3])};
 const s=p.d, half=widthAt(s), oldX=p.x, side=right?1:-1;
 if(k===5){
  if(Math.abs(p.x-road(s))>=half-1.25)p.charge=0;
  else if(!p.timer)p.charge+=dt;
  if(p.charge>=12)skill(4);
 }
 p.boost=k===5&&p.timer>0;
 p.drift=Math.max(0,p.drift-dt);
 // Load the front wheels, then unwind. A clean exit gives a short kick.
 const age=.82-p.drift;
 const drag=handling[k].drag*Math.min(1,age/.085,Math.max(0,.44-age)/.355);
 const kick=p.tight&&age>.36?.085*Math.sin(Math.PI*(age-.36)/.46):0;
 p.paceTime+=dt;
 p.speed=speedAt(p.paceTime,k)*(p.boost?1.15:1)*(1-drag+kick);
 p.peak=Math.max(p.peak,p.speed);
 const speed=p.speed,oldI=Math.floor(s/10);
 const delta=Math.min(dt*speed,(activeTrack.finish??Infinity)-s);
 if(activeTrack.finish)dt=delta/speed;
 const slip=ice(s)?(k===6?.8:1):0;
 const switching=side*p.v<0;
 const response=switching?.114:p.drift>.5?.122:.16;
 const lag=(response+.155*slip)*(k===3?.85:k===1?1/.92:1);
 const grip=activeTrack===expedition?.76:.56;
 const gain=grip*Math.min(1,Math.max(0,(s-24)/16));
 const target=side*gain*speed,oldV=p.v;
 p.v+=(target-p.v)*(1-Math.exp(-dt/lag));p.d+=delta;p.x+=p.v*dt;
 p.lean+=(side*Math.min(1,gain/grip)-p.lean)*(1-Math.exp(-dt/.095));
 steerThrough(p,oldV,tell)
 const dist=p.x-road(p.d),edge=Math.abs(dist);
 if(k===6&&!p.cd&&edge>2.4&&Math.abs(p.x+p.v*.5-road(p.d+speed*.5))>half){
  p.slow=1.5;skill(.75,30)
 }
 p.near=edge>=half-1.25;
 const burn=fuelBurn(s,delta,p.near);
 if(!protectedFuel)p.hp-=burn*[1,.88,1.10,1,1,1.12,1][k];
 // A tick clipped at the palace still earns distance and the final milestone.
 const arrived=p.d===activeTrack.finish;
 p.hp=Math.max(0,p.hp);
 if(!arrived&&p.hp===0){p.reason='연료 소진';return}
 if(!arrived&&p.hp<=25&&!p.warned){tell('low','연료 부족');p.warned=true}
 if(p.hp>30)p.warned=false;
 const outside=!arrived&&edge>=half;
 const skip=outside&&k===0&&p.uses===0;
 if(outside&&!skip){
  if(shielded(p)){p.x=road(p.d)+Math.sign(dist)*(half-.4);p.v=0}
  else {p.outSign=Math.sign(dist);p.reason='코스 이탈';return}
 }
 const score=v=>award(p,v);
 score(delta*pointsPerMetre);
 if(Math.floor(p.d/10)>oldI){
  const d=(oldI+1)*10, pos=oldX+(p.x-oldX)*(d-s)/delta-road(d);
  if(d>=40&&d!==activeTrack.finish){
   const radius=k===4?3.36:k===0?2.04:2.4;
   const row=rowAt(d);
   if(k===2)while(p.recentCoins.length&&p.recentCoins[0]<d-100)p.recentCoins.shift();
   // When two grab zones overlap, normal driving takes the nearest lane only.
   let type=0,gap=Infinity;
   for(const [off,t] of pickupsAt(d)){
    if(t===1&&sweptCoin(p,d))continue;
    const dx=Math.abs(pos-off);
    if(dx<gap){gap=dx;type=t}
   }
   if(gap<=radius*(row&&type===2?1.6:1)){
    if(type===2){
     p.hearts++;
     const hp=canFuel(k);
     fillTank(p,hp);tell('heart','연료 +'+(activeTrack.id==='stadium'?hp:Number(hp.toFixed(1))));
     if(k===2&&p.hearts%4===0){sweepCoins(p,d,tell);skill(1.5)}
    }else{
     if(type===1){
      if(k===2)p.recentCoins.push(d);
      collectCoins(p,1,tell)
     }else{
      p.items++;if(!p.rush)p.meter=Math.min(99,p.meter+2);
      score(itemPoints(type)*(k===4?.9:1));tell('trophy','트로피')
     }
     if(k===4&&++p.charge>=20&&!p.cd)skill(5,20)
    }
   }
   meetMob(p,row,pos,tell)
  }
  if(gate(d)){
   p.turns++;
   if(Math.abs(pos)<=(activeTrack===expedition?2.15:half*.3)){
    p.precision++;p.streak++;p.best=Math.max(p.best,p.streak);
    score(100*(p.streak>=30?1.5:p.streak>=20?1.3:p.streak>=10?1.2:p.streak>=5?1.1:1));
    tell('perfect','PERFECT ×'+p.streak);
    if((k===1||k===3)&&++p.charge>=(k===1?15:8)&&!p.cd)skill(5,k===1?25:0);
   }else{
    if(k===1||k===3)p.charge=0;
    p.streak=0;score(passPoints);tell('pass','코너 통과')
   }
   chargeMeter(p,p.streak?16:4,tell);
  }
  if(d%500===0){score(milestonePoints);tell('bonus',d.toLocaleString()+' m 돌파')}
  if(isCheckpoint(d))fillTank(p,kmFuel)
 }
 if(skip){
  p.outSign=Math.sign(dist);p.savedAt=p.elapsed;
  skill(2);skipAhead(p)
 }
 if(p.d===activeTrack.finish)p.reason='완주';
}
function skillText(p){
 if(p.id===0){
  if(p.timer)return '스킵안 보호 '+(Math.ceil(p.timer*10-1e-9)/10).toFixed(1)+'초';
  return p.uses?'스킵안 사용 완료':activeTrack.finish-p.d<skipLength?'스킵안 · 왕궁 직행':'스킵안 +'+skipLength+'m'
 }
 if(invincible(p))return '무적 '+(Math.ceil(p.timer*10-1e-9)/10).toFixed(1)+'초';
 if(p.timer&&p.id===2)return '동전 +'+p.sweepCount+'개';
 if(p.timer)return Karts[p.id][3]+' '+(p.slow||p.timer).toFixed(1)+'s';
 if(p.cd)return '재사용 '+Math.ceil(p.cd)+'초';
 return ['', '정밀 '+Math.min(15,p.charge)+'/15','주유 '+p.hearts%4+'/4','정밀 '+p.charge+'/8','수집 '+Math.min(20,p.charge)+'/20',p.charge>=11?'곧 가속!':'가속 '+Math.floor(p.charge)+'/12','감속 준비'][p.id]
}
