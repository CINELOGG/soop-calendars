'use strict';
// Node 18+. Produces a new file, never overwrites a test build or the source.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

// This function is inserted into the current game's renderer. The old v72
// and first-pass functions live in their own closures and remain untouched.
function racePitch(distance, horizon, span, radius) {
  const scale = radius / 7.4;
  const zoom = z => 23 / (23 + z);
  const y = z => horizon + span * zoom(z);
  const x = (worldX, z) => W / 2 + worldX * scale * zoom(z);
  stadiumArt.turf(horizon, distance, span, radius);

  const paint = mainCtx.createLinearGradient(0, y(120), 0, y(60));
  paint.addColorStop(0, '#f9fff400');
  paint.addColorStop(.48, '#f9fff448');
  paint.addColorStop(1, '#f9fff4bb');
  const width = z => Math.max(.75, .13 * scale * zoom(z));
  // Project the visible portion only. Never cross the camera plane at z = -23.
  const near = 23 * (span / (H + 8 - horizon) - 1);
  const far = 120;
  function mark(x0, x1, z) {
    if (z >= near && z <= far) chalk([x(x0,z), y(z), x(x1,z), y(z)], width(z), paint);
  }
  function edge(wx, a, b) {
    a = Math.max(a, near);
    b = Math.min(b, far);
    if (a < b) chalk([x(wx,a), y(a), x(wx,b), y(b)], width((a+b)/2), paint);
  }

  // Preserve the opening layout. Test 6's first visible centre was 41 m ahead.
  // Include the previous pitch while its far corners are still on screen.
  const first = Math.ceil((distance + near - 36 - 41) / 80);
  const last = Math.floor((distance + far + 36 - 41) / 80);
  for (let i = last; i >= first; --i) {
    const z = (41 + 80*i) - distance;
    for (const side of [-1,1]) {
      const line = side * 29;
      edge(line, z-35, z+35);
      for (const [depth, half] of [[12,15],[5,7]]) {
        const inner = line - side * depth;
        edge(inner, z-half, z+half);
        mark(line, inner, z-half);
        mark(line, inner, z+half);
      }
      // Use the same station and projection for painted corners and objects.
      const flag = z + 35;
      if (flag > near-4 && flag < far) {
        mainCtx.save();
        mainCtx.globalAlpha *= Math.min(1,(far-flag)/42);
        pennant(x(line,flag), y(flag), scale*zoom(flag)*3.6, side);
        mainCtx.restore();
      }
      if (z > near-4 && z < far) {
        const gx = x(line,z), size = scale*zoom(z)*10;
        if (gx + size > 0 && gx - size < W) {
          mainCtx.save();
          mainCtx.globalAlpha *= Math.min(1,(far-z)/42);
          goalNet(gx, y(z), size, side);
          mainCtx.restore();
        }
      }
    }
    mark(-29,29,z-35);
    mark(-29,29,z);
    mark(-29,29,z+35);
    if (z + 10 >= near && z - 10 <= far) {
      let arc = [];
      const flush = () => { if (arc.length >= 4) chalk(arc,width(Math.max(near,z)),paint); arc = []; };
      for (let j=0;j<=48;j++) {
        const angle=j*Math.PI/24, depth=z+10*Math.cos(angle);
        if (depth < near || depth > far) { flush(); continue; }
        arc.push(x(10*Math.sin(angle),depth),y(depth));
      }
      flush();
    }
  }
}

// Grass and mowing bands use the same perspective as the field. Each strip
// samples a fixed metre of the texture, so pausing or scrubbing cannot drift.
function movingGrass(texture, h, span, scale, d) {
  const zoom = z => 23 / (23 + z);
  const near = 23 * (span / (H+2-h) - 1);
  c.save();
  for (let m=Math.floor(d+60);m>=Math.floor(d+near);--m) {
    const z=m-d, q=zoom(z+.5);
    const top=h+span*zoom(z+1), bottom=h+span*zoom(z);
    const tile=64*scale*q/7.4;
    const left=W/2;
    const sy=8*((31-m%32+32)%32);
    c.globalAlpha=.13*Math.min(1,Math.max(0,(60-z)/48));
    for(let x=left-Math.ceil(left/tile)*tile;x<W;x+=tile)
      c.drawImage(texture,0,sy,512,8,x,top,tile,bottom-top+.2);
  }
  c.restore();
}

function patch(input) {
  const call='racePitch(39,M,x,u,0,b)';
  assert.equal(input.split(call).length,2,'Expected the fixed MAP 01 call exactly once');
  const from=input.indexOf('function racePitch(a,c,t,o,f,travel){');
  const end=input.indexOf('</script>',from);
  assert(from>0 && end>from && end<input.indexOf(call));
  assert(input.slice(from,end).trimEnd().endsWith('chalk(c,a,r)}}}}'));
  const startGrass=input.indexOf('// Anchor the sparse, low contrast grass');
  const endGrass=input.indexOf(' };\n stadiumArt.asphalt=',startGrass);
  assert(startGrass>end && endGrass>startGrass);
  const turf='stadiumArt.turf=function(h,d=0,span,scale=400,offset=0,travel=0)';
  assert(input.includes(turf));
  const menu=input.slice(startGrass,endGrass)
    .replace('const drift=menu?0:travel;', '')
    .replace('const v=Math.round(drift%32*8);','const v=0;');
  const field='if (!menu) return movingGrass(texture,h,span,scale,d);\n  ';
  const output=(input.slice(0,from)+racePitch.toString()+'\n'+movingGrass.toString()+'\n'+
    input.slice(end,startGrass)+field+menu.slice(menu.indexOf('c.save();'))+input.slice(endGrass))
    .replace(turf,turf.replace(',offset=0,travel=0',''))
    .replace(call,'racePitch(b,M,x,u)');
  for(const script of output.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)) new vm.Script(script[1]);
  return output;
}

if (require.main===module) {
  const [, ,source,dest]=process.argv;
  assert(source && dest,'node pitch-motion.cjs INPUT.html OUTPUT.html');
  fs.writeFileSync(dest,patch(fs.readFileSync(source,'utf8')),{flag:'wx'});
}
module.exports={patch,racePitch,movingGrass};
