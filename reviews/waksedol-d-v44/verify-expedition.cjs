'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInThisContext(fs.readFileSync('dist/engine.js','utf8'));
const tick=1/120,within=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const points=[500,650,800,950,1200];
selectTrack('ironforge');
assert.deepEqual(encounters.map(m=>m.name),['시궁창 악어','멀록','검은 새끼용','얼음발톱흰곰','아이언포지 경비병']);
const counts=points.map(()=>0),widths=[0,0,0,0];
let rows=0,near=0,far=0;
const zones=points.map(()=>[0,0,0,0]);
function cross(at,off,id,opts={}){
 const run=Object.assign(initial(id),{d:at-.05,x:road(at)+off,pts:5000},opts);
 const events=[];
 step(run,true,tick,(kind,text)=>events.push([kind,text]));
 assert.ok(run.d>=at&&run.d<at+1&&run.reason==='');
 return {run,events}
}
for(let at=40;at<5000;at+=10){
 const row=rowAt(at),i=Math.floor(at/1000),r=encounters[i].radius;
 const {mobs,pickups}=row;
 assert.equal(row.zone,i);
 assert.ok(pickups.length<=3);
 assert.deepEqual(pickupsAt(at),pickups);
 const n=pickups.filter(([,type])=>type===1).length;
 const isNear=trailRows.slice(at/10-2,at/10+3).some(q=>q.mobs.length);
 if(isNear)near+=n;else far+=n;
 if(mobs.length){
  // Players following the last two rows must be in an open lane.
  const last=rowAt(at-10);
  assert.equal(last.pickups.length,3-mobs.length);
  assert.equal(n,3-mobs.length);
  for(const [x] of last.pickups){
   assert.ok(mobs.every(m=>Math.abs(m-x)>r+2.4))
  }
  for(const offset of [-20,10,20])assert.equal(rowAt(at+offset).pickups.length,3)
 }
 if(!pickups.length){
  for(const offset of [-6,0,6]){
   const blank=cross(at,offset,4,{timer:3,cd:5});
   assert.equal(blank.run.items+blank.run.hearts,0)
  }
 }
 assert.equal(new Set(pickups.map(([x])=>x)).size,pickups.length);
 assert.equal(pickups.some(([,type])=>type===2),at%200===0);
 assert.equal(pickups.some(([,type])=>type===3),at%400===100);
 widths[n]++;zones[i][n]++;
 if(mobs.length)rows++;
 counts[i]+=mobs.length;
 for(const [x,type] of pickups){
  assert.ok(Math.abs(x)<widthAt(at));
  assert.ok(mobs.every(m=>Math.abs(m-x)>r+2.4));
  const {run,events}=cross(at,x,1);
  assert.equal(run.hits,0);
  assert.equal(run.items+(run.hearts||0),1);
  assert.equal(events.filter(([e])=>e===['','coin','heart','trophy'][type]).length,1)
 }
 for(const x of mobs){
  assert.ok(Math.abs(x)+r<widthAt(at));
  assert.ok(mobs.every(m=>m===x||Math.abs(m-x)>2*r));
  assert.ok(!gate(at)&&!isCheckpoint(at));
  for(const rush of [0,3]){
   const {run,events}=cross(at,x,1,{rush});
   assert.equal(run.items,0);assert.equal(run.hits,1);assert.equal(run.loss,points[i]);
   assert.equal(run.lastHit.zone,i);
   assert.equal(events.filter(([e])=>e==='mob').length,1);
   within(run.pts,5000+10*(run.d-at+.05)*(rush?2:1)-points[i]);
   within(run.hp,100-.88*fuelBurn(at-.05,run.d-at+.05,false));
   step(run,true,tick);
   assert.equal(run.hits,1);assert.equal(run.loss,points[i])
  }
  const safe=cross(at,x,0,{uses:1,timer:2}).run;
  assert.equal(safe.loss,0);assert.equal(safe.hits,0);
  const expired=cross(at,x,0,{uses:1,timer:tick}).run;
  assert.equal(expired.loss,points[i]);assert.equal(expired.hits,1);
  const low=cross(at,x,1,{pts:2}).run;
  assert.ok(low.pts>=0&&low.pts<1);assert.equal(low.loss,4)
 }
}
assert.deepEqual(counts,[10,12,14,13,15]);assert.equal(rows,49);
assert.deepEqual(widths,[85,184,80,147]);
assert.ok(zones.every(m=>m.slice(1).every(n=>n>0)));
assert.equal(near,607);assert.equal(far,178);
assert.ok((near+far)<1129*.71&&near/(near+far)>.75);
console.log('PASS 5 zones, 49 groups, 64 mobs. 184 single, 80 double, 147 triple rows. 607/785 coins within 20 m of mobs');
console.log('PASS every mob: score only, once, floor at zero, no fever doubling, rescue shield and expiry');
for(const from of [40,62.7,932,1960,2019.7,2020,2968,3942,4881,4965]){
 for(const rush of [0,3]){
  const p=Object.assign(initial(0),{d:from,hp:53,pts:370,rush});
  let total=10*Math.min(5000-from,100);
  for(let j=40;j<=5000;j+=10){
   if(j<=from||j>from+100)continue;
   if(j<5000)for(const [,kind] of trailRows[j/10].pickups)total+=[0,50,0,300][kind];
   if(j>=80&&j<4960&&j%40===0)total+=50;
   if(j%500===0)total+=1000
  }
  skipAhead(p);
  within(p.pts,370+total*(rush?2:1));within(p.skipPoints,p.pts-370);
  within(p.d,Math.min(5000,from+100));
  within(p.x,road(p.d));within(p.hp,53);assert.equal(p.loss+p.items+p.hits+p.precision+p.meter,0);
  const pts=p.pts,d=p.d;
  if(p.d<5000){
   step(p,false,tick);
   within(p.pts-pts,10*(p.d-d)*(rush?2:1));
   assert.equal(p.hits,0)
  }
 }
}
const guarded=cross(70,0,4,{timer:2,cd:5});
assert.equal(guarded.run.items,1);assert.equal(guarded.events.filter(([k])=>k==='coin').length,1);
assert.equal(cross(70,0,4).run.items,1);
assert.equal(initial(0).hits+initial(0).loss,0);
selectTrack('stadium');
for(let d=40;d<6000;d+=10){
 assert.equal(rowAt(d),null);assert.deepEqual(pickupsAt(d),[coin(d)])
}
console.log('PASS Skip Eye through hazards, items and milestones, guarded single-lane pickup, restart and stadium isolation');
