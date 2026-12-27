'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=f=>fs.readFileSync('dist/'+f,'utf8');
vm.runInThisContext(read('engine.js'));
const dt=1/120,close=(v,expected)=>assert.ok(Math.abs(v-expected)<1e-6,v+' != '+expected);
function cross(p,at,pos=pickupsAt(at)[0][0]){
 Object.assign(p,{d:at-.05,x:road(at)+pos,v:0});
 const log=[];
 step(p,true,dt,(kind,_,detail)=>log.push({kind,...detail}));
 assert.ok(!p.reason&&p.d>=at);
 return log.filter(e=>e.kind==='coin')
}
function chain(k,count=4){
 return Object.assign(initial(k),{coinCombo:count,coinBest:count,coinAt:0})
}
selectTrack('stadium');
const run=initial(1);
let n=0;
for(let d=40;d<=210;d+=10){
 run.elapsed+=.2;
 const coins=cross(run,d);
 if(d===100||d===200)assert.equal(coins.length,0);
 else{
  n++;
  assert.deepEqual(coins,[{kind:'coin',count:n,bonus:n%5===0}])
 }
 assert.deepEqual([run.coinCombo,run.coinBest,run.comboPoints],[n,n,Math.floor(n/5)*100])
}
assert.equal(n,16);
for(const [id,rush,timer,prize] of [[1,0,0,100],[1,2,0,200],[5,0,3,120],[5,2,3,240]]){
 const p=Object.assign(chain(id),{rush,timer});
 cross(p,90);
 assert.equal(p.comboAward.points,prize);
 assert.equal(p.comboPoints,prize);
 close(p.pts,((p.d-89.95)*10+50+100)*prize/100);
 close(p.burst,rush?p.pts/2:0);
 step(p,true,dt);
 assert.equal(p.comboPoints,prize);
 assert.equal(p.items,1)
}
for(const [gap,expected] of [[.65,5],[.65+dt,1]]){
 const p=chain(2);p.elapsed=gap-dt;
 cross(p,90);
 assert.equal(p.coinCombo,expected);
 assert.equal(p.comboPoints,expected===5?100:0);
 p.elapsed+=.66;step(p,false,dt);
 assert.equal(p.coinCombo,0);assert.equal(p.comboAward,null);assert.equal(p.coinBest,Math.max(4,expected))
}
const skip=chain(0);
skip.d=46.304;skipAhead(skip);
close(skip.d,146.304);
assert.deepEqual([skip.coinCombo,skip.comboPoints,skip.skipPoints,skip.items],[0,0,1850,0]);
assert.deepEqual([initial(0).coinBest,initial(0).comboPoints,initial(0).coinCombo],[0,0,0]);
selectTrack('ironforge');
for(const prev of [1,2,4,7,9]){
 const p=Object.assign(chain(4,prev),{timer:3,cd:4});
 const bonus=prev%5===4;
 assert.deepEqual(cross(p,70,0),[{kind:'coin',count:prev+1,bonus}]);
 const prize=bonus?100:0;
 close(p.pts,(p.d-69.95)*10+45+prize);
 step(p,true,dt);
 assert.deepEqual([p.items,p.coinCombo,p.comboPoints],[1,prev+1,prize])
}
for(const protectedKart of [true,false]){
 const p=Object.assign(chain(0),{pts:1000,timer:protectedKart?1:0});
 cross(p,60,0);
 assert.deepEqual([p.hits,p.coinCombo,p.loss],protectedKart?[0,4,0]:[1,0,500])
}
console.log('PASS coin rows, 5/10/15, fever, boost, expiry, trophy, fuel, Skip Eye, restart, invincibility and collision');
const art=read('render.js'),play=read('play.js'),lowMotion={matches:false};
const pose=vm.runInNewContext(art.slice(art.indexOf('const rearNames='),art.indexOf('function raceLabel'))+
 play.slice(play.indexOf('const skipDurationMs='),play.indexOf('function clearImpact'))+
 art.slice(art.indexOf('function kartSupport('),art.indexOf('function overturned('))+
 '\n;({kartSupport,rollPose,skipDurationMs})',{Karts,lowMotion,W:390});
for(const id of Karts.keys())for(const outSign of [-1,1])for(const reduced of [false,true]){
 lowMotion.matches=reduced;
 const x=195+outSign*128,w=150;
 const p={id,outSign,rollTime:1.15};
 const stop=pose.rollPose(p,x,w);
 assert.ok(stop.x>=w/2&&stop.x<=390-w/2);
 const degrees=stop.angle*outSign*180/Math.PI;
 assert.ok(degrees>124&&degrees<126);
 const {shell,body}=pose.kartSupport(id,stop.angle);
 assert.ok(Math.abs(shell-body)<1e-4);
 assert.equal(stop.height,0);
 const rescue=pose.rollPose({...p,rescued:true,rollTime:pose.skipDurationMs/1000},x,w);
 close(rescue.angle,0);close(rescue.height,0);close(rescue.x,195)
}
console.log('PASS 7 karts × 2 sides × 2 motion settings: helmet/body contact, lean, viewport and centred recovery');
