'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInThisContext(fs.readFileSync(__dirname+'/dist/engine.js','utf8'));
const tick=1/120,close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function cross(p,d,pos=0){
 Object.assign(p,{d:d-.05,x:road(d)+pos,v:0,approach:0});
 const log=[];
 step(p,true,tick,k=>log.push(k));
 assert.ok(!p.reason&&p.d>=d);
 return log
}
for(const track of ['stadium','ironforge']){
 selectTrack(track);
 for(const [id,target,lock] of [[1,15,25],[3,8,0],[4,20,20]])for(const side of [-1,1]){
  const p=initial(id);
  p.charge=target-2;
  cross(p,id===4?70:80,id===4?pickupsAt(70)[0][0]:0);
  assert.deepEqual([p.uses,p.charge],[0,target-1]);
  assert.ok(cross(p,id===4?80:120).includes('skill'));
  assert.deepEqual([p.uses,p.timer,p.cd],[1,5,lock]);
  const hp=p.hp;
  // Hold just outside on an empty straight to isolate the expiry tick.
  for(let i=1;i<=600;i++){
   Object.assign(p,{d:11,x:road(11)+side*(widthAt(11)+1),v:0});
   step(p,side>0,tick);
   if(i<600){
    assert.equal(p.reason,'');assert.equal(p.hp,hp);
    assert.ok(Math.abs(p.x-road(p.d))<widthAt(p.d));
    close(p.timer,(600-i)*tick)
   }
  }
  assert.deepEqual([p.timer,p.reason,p.uses],[0,'코스 이탈',1]);
  if(track==='ironforge'){
   const q=Object.assign(initial(id),{timer:2,pts:1000});
   cross(q,60);cross(q,70);
   assert.deepEqual([q.hits,q.loss,q.items],[0,0,1]); // centre mob, then three lanes
   q.timer=0;cross(q,60);assert.equal(q.hits,1)
  }
 }
 if(track==='stadium'){
  const lilpa=Object.assign(initial(3),{timer:3});
  cross(lilpa,80);
  close(lilpa.pts,10*(lilpa.d-79.95)+50+100)
 }

 // Normal fourth and eighth cans, then a shifted fourth with a coin at +100.
 for(const [d,mult] of [[800,1],[1600,2],[1400,1]]){
  const p=initial(2);
  if(d===1600)cross(p,70,pickupsAt(70)[0][0]); // same course position as 1670
  for(let m=d===1400?800:200;m<d;m+=200){
   cross(p,m);assert.equal(p.uses,Math.floor(p.hearts/4))
  }
  assert.equal(p.hearts,d===1600?7:3);
  const prior=p.items;
  cross(p,d-50,pickupsAt(d-50)[0][0]);
  assert.equal(p.items,prior+1);
  let count=-1; // only the single lane actually collected at -50
  for(let m=d-100;m<=d+100;m+=10)count+=pickupsAt(m).filter(([,t])=>t===1).length;
  Object.assign(p,{hp:30,pts:0,streak:0,rush:mult===2?2:0,meter:0,
                   coinCombo:4,coinAt:p.elapsed,comboPoints:0,bonusPts:0});
  assert.equal(cross(p,d).filter(k=>k==='skill').length,1);
  const delta=p.d-(d-.05),bonus=100*Math.floor((4+count)/5);
  const base=10*delta+100+50*count+bonus;
  close(p.hp,30+canFuel(2)-1.1*fuelBurn(d-.05,delta,false));
  close(p.pts,mult*base);close(p.bonusPts,(mult-1)*base);
  assert.deepEqual([p.items,p.coinCombo,p.comboPoints,p.hearts,p.uses],
   [prior+1+count,4+count,mult*bonus,d===1600?8:4,d===1600?2:1]);
  const items=p.items;
  for(let m=d+10;m<=d+100;m+=10){
   const [pick]=pickupsAt(m);
   if(!pick)continue;
   const log=cross(p,m,pick[0]);
   assert.ok(!log.includes('coin'));assert.equal(log.includes('trophy'),pick[1]===3)
  }
  assert.equal(p.items,items+(d===1400?0:1));
  assert.ok(cross(p,d+110,pickupsAt(d+110)[0][0]).includes('coin'))
 }
}
console.log('PASS shields (triggers, cooldowns, 600 ticks, both edges, mobs), normal pickups and corner points, coin sweeps (lanes, boundaries, lap, combo, fever, fuel, trophies)');

assert.deepEqual(Karts.map(k=>k[3]),['스킵안','천상의 목소리','빵사와','전투 읍읍읍','참을 수 없어욧','세 세구 라이드','우~ 나 핫걸']);
for(const track of tracks){
 selectTrack(track.id);
 for(const [id,target] of [[1,15],[3,8],[4,20]]){
  const p=initial(id);
  for(let d=80;d<=800&&!p.uses;d+=id===4?10:40){
   const lane=id===4?(pickupsAt(d)[0]?.[0]??0):0;
   cross(p,d,lane);
   assert.equal(p.uses,Number((id===4?p.items:p.streak)>=target))
  }
  assert.equal(skillText(p),'무적 5.0초');
  assert.equal(invincible(initial(id)),false);
  if(id!==4){
   const broken=initial(id);
   cross(broken,80);cross(broken,120,3.4);
   assert.equal(broken.charge,0)
  }
 }
 const p=initial(2);
 for(const d of [200,400,600,800])cross(p,d);
 const total=track.id==='stadium'?19:34;
 assert.equal(skillText(p),'동전 +'+total+'개');
 assert.equal(p.sweepCount,total);assert.equal(p.items,total);
 assert.equal(shielded(p),false);
 assert.equal(sweptCoin(p,900),true);assert.equal(sweptCoin(p,910),false);
 assert.ok(cross(initial(2),820,pickupsAt(820)[0][0]).includes('coin'));
 for(const id of [5,6]){
  const other=Object.assign(initial(id),{timer:.5});
  assert.equal(shielded(other),false);assert.ok(skillText(other).startsWith(Karts[id][3]))
 }
}
console.log('PASS skill names, full charge counts, broken streaks, active HUD, 19/34-coin sweeps and fresh starts');
