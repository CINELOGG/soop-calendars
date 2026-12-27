const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('dist/engine.js','utf8');
vm.runInThisContext(src);
function drive(id,pattern){
 let p=initial(id),input=false;
 for(let i=0;i<36000&&!p.reason;i++){
  if(i%18===0)input=pattern==='idle'?false:p.x+.22*p.v<road(p.d+p.speed*.21);
  step(p,input,1/120)
 }
 return p
}
assert.equal(Karts.length,7);
assert.equal(new Set(tracks.map(t=>t.id)).size,tracks.length);
assert.equal(activeTrack,tracks[0]);
assert.equal(activeTrack.id,'stadium');
assert.equal(activeTrack.name,'잔디동 경기장');
assert.equal(activeTrack.period,1600);
assert.equal(initial(6).hp,95);
assert.equal(speedAt(0),26);
for(const track of tracks){
 assert.equal(track.period,track.span*(track.nodes.length-1));
 assert.equal(track.span%10,0);
 assert.equal(track.nodes[0],0);assert.equal(track.nodes.at(-1),0);
 selectTrack(track.id);
 for(let d=0;d<track.period;d+=10){
  if(track.finish){
   assert.equal(road(d+track.finish),0);assert.equal(roadSlope(d+track.finish),0);
   assert.equal(ice(d+track.finish),false);assert.equal(gate(d+track.finish),false)
  }else{
   assert.equal(road(d),road(d+track.period));
   assert.equal(ice(d),ice(d+track.period));
  }
  assert.ok(Math.abs(coin(d)[0])<widthAt(d));
 }
}
// Try a second layout in memory to catch any stadium constants leaking into
// the corner, lane, ice, and item logic. This course is never shipped.
const fixture={id:'fixture',name:'test',period:200,span:50,arc:.22,fuel:{can:7,drift:1.5,growth:.000004},
 nodes:[0,0,4,-4,0],iceZones:[[30,70]],widthAt:()=>7};
tracks.push(fixture);
assert.equal(selectTrack(fixture.id),fixture);
assert.equal(activeTrack,fixture);
assert.equal(widthAt(100),7);assert.equal(ice(230),true);assert.equal(ice(270),false);
assert.equal(gate(80),false);assert.equal(gate(100),true);
assert.equal(road(100),4);assert.equal(road(350),-4);assert.equal(bendAt(100),-1);
assert.deepEqual(coin(300),[0,3]);
const corner=initial(0);
Object.assign(corner,{d:100,x:4,v:-.1,approach:1});
steerThrough(corner,.1,()=>{});assert.equal(corner.clean,1);
tracks.pop();
assert.equal(selectTrack('unavailable'),tracks[0]);assert.equal(activeTrack,tracks[0]);
assert.equal(ice(230),false);assert.equal(gate(80),true);assert.equal(road(80),12);
assert.equal(drive(0,'idle').uses,1);
assert.ok(widthAt(0)>widthAt(500)&&widthAt(500)>widthAt(1100));
console.log('PASS track selection, geometry, hazards and fallback')
// v16: 150ms inputs, including the next exit after the old tank ran dry.
const stadiumBaseline=[
 [1327,28542,1,10],[992,21199,4,8],[989,22206,3,10],[881,20627,3,10],
 [974,23282,4,10],[891,21122,2,10],[1026,24347,2,10]
];
assert.ok(speedAt(400)>speedAt(0)&&speedAt(1000)>speedAt(400)&&speedAt(2400)>speedAt(1600));
assert.ok(widthAt(950)<widthAt(500));
assert.equal(bendAt(80),-1);assert.equal(bendAt(200),0);
const drift=initial(0);
drift.d=80;drift.x=road(80);drift.v=-.1;drift.approach=1;
steerThrough(drift,.1,()=>{});assert.equal(drift.drifts,1);
drift.approach=1;steerThrough(drift,.1,()=>{});assert.equal(drift.drifts,1);
for(let j=0;j<15;j++)step(drift,false,1/120);
assert.ok(drift.speed<.90*speedAt(drift.paceTime,drift.id));
for(let j=0;j<88;j++)step(drift,drift.x+.22*drift.v<road(drift.d+drift.speed*.21),1/120);
assert.ok(!drift.reason&&drift.drift===0&&drift.speed>.99*speedAt(drift.paceTime,drift.id));
const straight=initial(0);
straight.d=200;straight.v=-.1;straight.approach=1;
steerThrough(straight,.1,()=>{});assert.equal(straight.drifts,0);
for(let k=0;k<7;k++){
 const a=drive(k,'center');
 assert.ok(a.drifts>0&&a.fires===2&&a.reason);
 assert.deepEqual([Math.floor(a.d),Math.floor(a.pts-a.comboPoints),a.hearts,a.clean],stadiumBaseline[k]);
 assert.equal(a.comboPoints,[500,800,1000,1000,1600,940,800][k]);
 assert.equal(drive(k,'idle').reason,'코스 이탈');
 assert.deepEqual(a,drive(k,'center'));
 const run=initial(k);run.d=280;run.paceTime=10;run.x=road(280);run.hp=54;run.cd=4;
 chargeMeter(run,100,()=>{});
 let plain=structuredClone(run);plain.rush=0;
 for(let j=0;j<480;j++){
  const side=run.x+.18*run.v<road(run.d+run.speed*.18);
  step(run,side,1/120);step(plain,side,1/120);
  assert.equal(run.d,plain.d);assert.equal(run.x,plain.x);assert.equal(run.hp,plain.hp);
  if(j===100)assert.ok(Math.abs(run.pts-plain.pts*2)<.00001)
 }
 assert.equal(run.reason,'');assert.equal(run.rush,0);assert.ok(run.d>385&&run.cd<1);
 assert.ok(run.hearts===1&&run.clean===2&&run.hp>54&&run.hp<54+canFuel(k)+2*3);
 assert.ok(run.bonusPts>0&&run.pts>run.bonusPts);
 const empty=initial(k);empty.hp=.002;empty.rush=2;
 step(empty,false,1/120);assert.equal(empty.reason,'연료 소진')
}
const check=initial(4);
check.hp=50;check.d=80;check.x=road(80);check.v=-.1;check.approach=1;
steerThrough(check,.1,()=>{});assert.equal(check.hp,53);assert.equal(check.clean,1);assert.equal(check.pts,200);
let high=0,low=Infinity;
for(let i=0;i<100;i++){step(check,check.x+.18*check.v<road(check.d+check.speed*.18),1/120);
 high=Math.max(high,check.speed/speedAt(check.paceTime,check.id));low=Math.min(low,check.speed/speedAt(check.paceTime,check.id))}
assert.ok(low<.88&&high>1.08)
const miss=initial(4);miss.hp=50;miss.d=72;miss.x=road(72);miss.v=-.1;miss.approach=1;
steerThrough(miss,.1,()=>{});assert.ok(miss.drifts===1&&!miss.clean&&miss.hp===50);
assert.ok(fuelBurn(1000,1,false)>fuelBurn(0,1,false)&&fuelBurn(300,1,true)>fuelBurn(300,1,false))
const gas=initial(0);gas.d=199.95;gas.x=road(200);gas.hp=50;gas.rush=1;step(gas,false,1/120);assert.ok(gas.hp>64.9&&gas.hp<65&&gas.hearts===1);
const over=initial(3);over.rush=3;over.x=20;step(over,false,1/120);assert.equal(over.reason,'코스 이탈')
console.log('PASS 7 karts, continuous track, 2x bonus, progressive fuel, corner timing, exit acceleration, low fuel and lane limits')
assert.equal(new Set(Karts.map((_,i)=>speedAt(10,i)-speedAt(0,i))).size,7);
assert.equal(new Set(handling.map(a=>a.drag)).size,7);
assert.ok(widthAt(0)>5.6&&widthAt(1400)>3.4);
assert.ok(cornerProfile(.1)>(.5-.5*Math.cos(.1*Math.PI)));
for(let i=0;i<7;i++){
 const p=initial(i);p.drift=.82;
 for(let j=0;j<10;j++)step(p,false,1/120);
 assert.ok(Math.abs(1-p.speed/speedAt(p.paceTime,i)-handling[i].drag)<.005)
}
const tick=1/120;
function close(actual,expected,eps=1e-8){
 assert.ok(Math.abs(actual-expected)<eps,actual+' should be '+expected)
}
function checkSkip(p){
 assert.equal(p.reason,'');assert.equal(p.uses,1);
 assert.equal(p.savedAt,p.elapsed);assert.equal(p.timer,2);
 close(p.d,p.skipFrom.d+100);close(p.x,road(p.d));
 const slope=(road(p.d+.001)-road(p.d-.001))/.002;
 close(p.v,slope*p.speed,.001)
}
// Compare the first departure with a run that has already spent its skill.
// No positions are injected into these runs.
for(const sign of [-1,1]){
 const right=sign>0,run=initial(0),control=initial(0),events=[];
 control.uses=1;
 let previous;
 for(let i=0;i<1200&&!control.reason;i++){
  previous={...run};
  step(control,right,tick);step(run,right,tick,e=>events.push(e))
 }
 assert.equal(control.reason,'코스 이탈');assert.equal(control.outSign,sign);
 checkSkip(run);assert.equal(run.outSign,sign);
 close(run.skipFrom.d,control.d);close(run.skipFrom.x,control.x);
 assert.equal(run.skipPoints,1850);
 close(run.hp,control.hp);close(run.pts,previous.pts+run.speed*tick*10+1850);
 close(run.elapsed,control.elapsed);close(run.paceTime,control.paceTime);
 assert.equal(events.filter(e=>e==='skill').length,1);
 // Deliberately cross the boundary on every tick, including expiry.
 let expectedD=run.d;
 for(let i=1;i<=240;i++){
  run.x=road(run.d)-sign*12;
  step(run,!right,tick);
  expectedD+=run.speed*tick;close(run.d,expectedD);
  assert.equal(run.uses,1);
  if(i<240)assert.equal(run.reason,'');
  if(i===239)close(run.timer,tick)
 }
 assert.equal(run.timer,0);assert.equal(run.reason,'코스 이탈');
 assert.equal(run.outSign,-sign);
 const restart=initial(0);
 assert.equal(restart.uses,0);assert.ok(!restart.skipFrom);assert.ok(restart.savedAt<0);
 restart.x=sign*12;step(restart,right,tick);checkSkip(restart);
 const dry=initial(0);dry.hp=.001;dry.x=sign*12;step(dry,right,tick);
 assert.equal(dry.reason,'연료 소진');assert.equal(dry.uses,0);assert.ok(!dry.skipFrom);
 console.log('PASS skip',sign,control.d.toFixed(3),'→',(control.d+100).toFixed(3),'m, expiry, restart, fuel priority')
}
// Marks are settled on (departure, arrival]. In particular, 500 is a
// trophy and a milestone, 200 is a fuel can and a gate, and 1600 wraps.
const skipAnchors=[[100,1600],[200,1600],[400,2850],[500,1600],[1500,1600],
 [1525,1550],[1600,1850],[399.95,1600],[499.95,2850]];
for(const [d,base] of skipAnchors)for(const rush of [0,1.5]){
 const run=Object.assign(initial(0),{d,x:road(d)+12,hp:46,pts:1234,rush,burst:6,bonusPts:13,
  streak:7,best:10,turns:12,items:8,precision:9,hearts:2,drifts:2,clean:1,meter:rush?0:76});
 const before={...run};
 skipAhead(run);
 assert.equal(run.skipFrom.d,d);assert.equal(run.skipFrom.x,before.x);
 close(run.d,d+100);close(run.x,road(d+100));close(run.v,roadSlope(d+100)*run.speed);
 assert.equal(run.skipPoints,base*(rush?2:1));
 assert.equal(run.pts,before.pts+run.skipPoints);assert.equal(run.streak,0);
 for(const key of ['burst','bonusPts'])assert.equal(run[key],before[key]+(rush?base:0));
 for(const key of ['hp','turns','precision','best','hearts','items','drifts','clean','fires','meter','rush','elapsed','paceTime'])
  assert.equal(run[key],before[key],key);
 const marked=run.pts;
 const next=d===399.95?1300:d===499.95?100:0;
 step(run,true,tick);close(run.pts,marked+(run.speed*tick*10+next)*(rush?2:1))
}
console.log('PASS',skipAnchors.length*2,'normal and fever skip payouts, including lap wraps')
// The exit tick still uses the original lane position. Crossing 500 m on the
// verge pays a milestone without the trophy. Crossing 480 pays a basic turn.
for(const [d,line,mark,points] of [[499.85,'bonus',1000,1600],[479.9,'pass',50,2850]]){
 const run=Object.assign(initial(0),{d,x:road(d)+12}),events=[];
 step(run,true,tick,e=>events.push(e));
 checkSkip(run);assert.deepEqual(events,[line,'skill']);
 close(run.pts,points+mark+10*run.speed*tick);assert.equal(run.skipPoints,points);
 assert.equal(run.items,0);assert.equal(run.turns,+(line==='pass'))
}
// Land just before real rewards and make sure each pays exactly once.
for(const [departure,skip,points,awards] of [
 [99.95,1850,100,['heart','perfect']],   // next real gate and fuel at 200
 [399.95,1600,1300,['trophy','bonus']],  // next real trophy and milestone at 500
 [459.95,2850,150,['coin','perfect']]    // next real gate and coin at 560
]){
 const run=Object.assign(initial(0),{d:departure-speedAt(tick)*tick,x:road(departure)+12,hp:51});
 const events=[];
 step(run,true,tick,e=>events.push(e));
 checkSkip(run);close(run.skipFrom.d,departure);assert.equal(run.skipPoints,skip);
 assert.deepEqual(events,['skill']);
 const before={...run};
 for(let n=0;n<2;n++){
  step(run,true,tick,e=>events.push(e));
  assert.deepEqual(events,['skill',...awards]);
  close(run.pts-before.pts,points+10*(run.d-before.d));
  assert.equal(run.turns,+awards.includes('perfect'));
  assert.equal(run.hearts,+awards.includes('heart'));
  assert.equal(run.items,+!awards.includes('heart'))
 }
}
console.log('PASS 2 departure line crossings and 3 single post-skip payouts')
// A real gate can complete the meter on the exit tick. Only the skip and
// later driving use the new multiplier, never the gate that triggered it.
const ignite=Object.assign(initial(0),{d:479.9,x:road(479.9)+12,meter:96});
step(ignite,true,tick);
checkSkip(ignite);
assert.equal(ignite.fires,1);assert.equal(ignite.skipPoints,5700);
close(ignite.pts,ignite.speed*tick*10+50+5700);
assert.equal(ignite.burst,2850);assert.equal(ignite.bonusPts,2850);
// A direction change immediately after landing cannot claim a skipped apex.
const landed=Object.assign(initial(0),{d:61,hp:50,x:road(61)+12});
skipAhead(landed);
const beforeTurn=landed.pts;
assert.equal(bendAt(160),-1);
landed.approach=1;landed.v=-.1;
steerThrough(landed,.1,()=>{});
assert.equal(landed.pts,beforeTurn);assert.equal(landed.hp,50);assert.equal(landed.drifts,0);
console.log('PASS same-tick fever activation and duplicate apex prevention')
// v10 held-left and held-right distances and scores for all six other karts.
const exitBaseline=[
 [[46,463],[58,637]],[[46,460],[57,576]],[[45,456],[56,559]],
 [[46,506],[57,622]],[[46,461],[58,634]],[[46,461],[57,577]]
];
for(let k=1;k<7;k++)for(const right of [false,true]){
 const run=initial(k);
 for(let i=0;i<1200&&!run.reason;i++)step(run,right,tick);
 assert.equal(run.reason,'코스 이탈');assert.equal(run.outSign,right?1:-1);
 assert.ok(!run.skipFrom&&run.savedAt<0);assert.equal(run.uses,k===6?1:0);
 assert.deepEqual([Math.floor(run.d),Math.floor(run.pts)],exitBaseline[k-1][+right])
}
console.log('PASS 12 non-boss exits match the previous release')
for(let k=0;k<7;k++){
 let p=initial(k),dir=false;
 for(let i=0;!p.reason&&i<36000;i++){
  if(i%8===0)dir=p.x+.22*p.v<road(p.d+p.speed*.21);
  step(p,dir,1/120)
 }
 assert.ok(p.savedAt<0&&p.reason==='연료 소진');
 assert.equal(Math.floor(p.d),[2113,3305,2009,1567,2978,1495,2229][k]);
 console.log(Karts[k][0],handlingText(k),Math.floor(p.d)+'m');
}
console.log('PASS corner shape, widths, 7 handling profiles, both exits, rescue protection')

// The palace is a terminal result, even if the last metres are a skip.
selectTrack('ironforge');
assert.equal(activeTrack.finish,5000);
assert.deepEqual([0,1000,2000,3000,4000,5000].map(stageName),
 ['스톰윈드','골드샤이어','불타는 평원','던모로','아이언포지','아이언포지 왕궁']);
assert.deepEqual([4000,4250,4500,4750,5000].map(forgeLap),[0,.25,.5,.75,1]);
assert.equal(road(4000),road(5000));
assert.ok(ice(3200)&&!ice(2999)&&!ice(4000));
for(let id=0;id<7;id++){
 const run=drive(id,'center');
 assert.equal(run.reason,'완주',Karts[id][0]+' at '+run.d);
 assert.equal(run.d,5000);assert.ok(run.hp>0);
 const final=structuredClone(run);
 step(run,true,tick);assert.deepEqual(run,final);
 assert.equal(drive(id,'idle').reason,'코스 이탈')
}
for(const end of [1000,2000,3000,4000,5000]){
 const near=Object.assign(initial(1),{d:end-.1,hp:23,x:road(end)});
 const events=[];step(near,false,tick,e=>events.push(e));
 if(end<5000){
  assert.ok(near.hp>74&&near.hp<75&&near.hearts===1);
  step(near,false,tick);assert.ok(near.hp<75&&near.hearts===1)
 }else{
  assert.equal(near.reason,'완주');assert.equal(near.d,5000);assert.equal(near.hearts,0);
  close(near.pts,1001);
 }
 assert.equal(events.filter(e=>e==='bonus').length,1);
 const skip=Object.assign(initial(0),{d:end-80,x:road(end-80)+13,hp:23});
 step(skip,true,tick);assert.equal(skip.hearts,0);assert.ok(skip.hp<23);
 assert.equal(skip.d,Math.min(skip.skipFrom.d+100,5000));
 assert.equal(skip.reason,end===5000?'완주':'')
}
for(const rush of [0,2]){
 const near=Object.assign(initial(0),{d:4975,x:15,hp:50,rush});
 step(near,true,tick);
 assert.equal(near.d,5000);assert.equal(near.uses,1);assert.equal(near.reason,'완주');
 close(near.pts,(rush?2:1)*(250+100+1000));assert.equal(near.x,0);
 const other=structuredClone(near);
 step(near,false,tick);assert.deepEqual(near,other);
 const dry=Object.assign(initial(0),{d:4999.95,x:15,hp:.001,rush});
 step(dry,false,tick);assert.equal(dry.reason,'완주');assert.equal(dry.uses,0);
 assert.equal(dry.hp,0);close(dry.pts,(rush?2:1)*1000.5);
 const short=Object.assign(initial(0),{d:4999,x:15,hp:.001,rush});
 step(short,false,tick);assert.equal(short.reason,'연료 소진');assert.equal(short.uses,0);
 assert.ok(short.d<5000);assert.equal(short.pts,0)
}
assert.equal(selectTrack('stadium').id,'stadium');assert.equal(road(1680),12);
console.log('PASS 5 stages, one city lap, 7 finishers, 4 fuel stops, final skip/fever and terminal scoring');


// Switch back and forth to catch any values leaking between maps.
for(const map of ['stadium','ironforge','stadium']){
 selectTrack(map);
 const stadium=map==='stadium';
 const can=stadium?[15,15,19.5,12.75,15,15,15]:[7,7,9.1,5.95,7,7,7];
 const mult=[1,.88,1.10,1,1,1.12,1];
 for(let k=0;k<7;k++){
  for(const at of [200,800,1600,1800]){
   const run=Object.assign(initial(k),{d:at-.05,x:road(at),hp:40,hearts:at/200-1});
   const from=run.d,events=[];
   step(run,false,tick,e=>events.push(e));
   const expected=can[k]+(k===2&&at%800===0?15:0);
   const burn=(run.d-from)*mult[k]*(stadium?.107+.000023*from:.066+.000004*from);
   close(run.hp,40-burn+expected);
   assert.equal(events.filter(e=>e==='heart').length,1);
   assert.equal(run.hearts,at/200);
   step(run,false,tick);assert.equal(run.hearts,at/200)
  }
  const at=80;
  const turn=Object.assign(initial(k),{d:at,x:road(at),hp:40,v:-.1,approach:1});
  steerThrough(turn,.1,()=>{});
  assert.equal(turn.hp,stadium?43:41.5);assert.equal(turn.pts,200);
  turn.approach=1;steerThrough(turn,.1,()=>{});
  assert.equal(turn.clean,1);assert.equal(turn.hp,stadium?43:41.5);
  fillTank(turn,200);assert.equal(turn.hp,k===2?115:turn.max);
 }
 close(fuelBurn(0,100,false),stadium?10.7:6.6);
 close(fuelBurn(1000,100,false),stadium?13:7);
 close(fuelBurn(1000,100,true),stadium?18.5:10);
}
console.log('PASS both maps: fuel growth, penalties, pickups, kart effects, tank caps and clean drifts');
