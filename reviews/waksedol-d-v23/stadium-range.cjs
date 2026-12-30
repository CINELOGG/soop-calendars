// Run 'node stadium-range.cjs' or supply a path to a previous engine for comparison.
// The controller only sees the track, speed, position and lateral velocity.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
vm.runInThisContext(fs.readFileSync(process.argv[2]||'dist/engine.js','utf8'));
selectTrack('stadium');
function drive(id,lag,lookAhead){
 const p=initial(id);
 let right=false;
 for(let i=0;!p.reason&&i<36000;i++){
  if(i%3===0){
   const slippery=ice(p.d);
   const lateral=p.x+(slippery?.28:lag)*p.v;
   right=lateral<road(p.d+p.speed*(slippery?.19:lookAhead))
  }
  step(p,right,1/120)
 }
 assert.ok(p.reason);
 return p
}
for(let k=0;k<Karts.length;k++){
 const runs=[];
 for(let lag=.09;lag<.21;lag+=.012)
  for(let ahead=.03;ahead<.22;ahead+=.013)
   runs.push(drive(k,lag,ahead));
 assert.equal(runs.length,150);
 runs.sort((a,b)=>a.d-b.d);
 const best=runs.at(-1),median=(runs[74].d+runs[75].d)/2;
 console.log(Karts[k][0],JSON.stringify({
  n:runs.length,lap:runs.filter(r=>r.d>=activeTrack.period).length,
  over3km:runs.filter(r=>r.d>=3000).length,median:Math.round(median),
  best:best.d,reason:best.reason,cans:best.hearts,clean:best.clean,uses:best.uses
 }))
}
