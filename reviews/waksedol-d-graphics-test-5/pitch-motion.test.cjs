'use strict';
// Run from reviews/waksedol-d-graphics-test-5, optionally passing a test 6 HTML.
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {patch,racePitch,movingGrass}=require('./pitch-motion.cjs');
const input=fs.readFileSync(process.argv[2]||'dist/index.html','utf8');
const result=patch(input);
assert(result.includes('racePitch(b,M,x,u)'));
assert.throws(()=>patch(result));
const scripts=html=>[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
const before=scripts(input),after=scripts(result);
assert.equal(before.length,after.length);
const changed=after.filter((s,i)=>s!==before[i]);
assert.equal(changed.length,3);
assert(changed.some(s=>s.replace('racePitch(b,M,x,u)','racePitch(39,M,x,u,0,b)')===before[after.indexOf(s)]));
const targets=[];
const ctx={globalAlpha:1,save(){},restore(){this.globalAlpha=1},createLinearGradient(){return {addColorStop(){}}},
  drawImage(_,sx,sy,sw,sh,x,y,w,h){assert(w>0&&h>0&&sy>=0&&sy+sh<=256);assert(Number.isFinite(x+y))}};
const env={mainCtx:ctx,c:ctx,stadiumArt:{turf(h,d,span,scale){env.movingGrass(null,h,span,scale,d)}},
  goalNet(x,y,r){targets.push(['net',x,y,r,ctx.globalAlpha])},
  pennant(x,y,r){targets.push(['flag',x,y,r,ctx.globalAlpha])},
  chalk(points,w){assert(points.every(Number.isFinite)&&Number.isFinite(w)&&w>0)}};
vm.runInNewContext([racePitch,movingGrass].map(f=>f.toString()).join('\n'),env);
for(const [W,H] of [[774,710],[390,844],[844,390]]){
 Object.assign(env,{W,H});
 const M=.285*H,span=.51*H,u=Math.min(.425*W,.57*H);
 function scene(d){
  targets.length=0;env.racePitch(d,M,span,u);
  return targets.map(a=>[...a]);
 }
 const flags=[0,39,49,62,76].map(d=>{
  const z=76-d,expected=M+span*23/(23+z);
  const point=scene(d).find(([type,x,y])=>type==='flag'&&x<W/2&&Math.abs(y-expected)<1e-6);
  assert(point);return point[2];
 });
 assert(flags.every((y,i)=>!i||y>flags[i-1]));
 assert.deepEqual(scene(39),scene(119));
 assert.deepEqual(scene(39),scene(39));
 for(const boundary of [10,32,80,160,320,1600]){
  const left=scene(boundary-.0001),right=scene(boundary+.0001);
  assert.equal(left.length,right.length);
  left.forEach((a,i)=>{assert.equal(a[0],right[i][0]);assert(Math.abs(a[2]-right[i][2])<.05)});
 }
 for(let d=0;d<=1600;d+=.5)scene(d);
 console.log(W,H,'left corner flag y',flags.map(n=>n.toFixed(2)).join(' '));
}
console.log('OK: patch scope, projection, repeat, pause, seams and finite geometry.');
