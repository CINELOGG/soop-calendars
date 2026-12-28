'use strict';
// Node.js 18+, no dependencies. The unmodified game and its four map images live in dist/.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const vm = require('node:vm');
const file = name => fs.readFileSync(path.join(__dirname, 'dist', name));
const source = file('index.html');
assert.equal(createHash('sha256').update(source).digest('hex'), 'e7e6f57e836b61cc24e1b86e1971139490e140496c8d25abf3b27c7d7d7c062e');
const page = source.toString('utf8');
const atlas = {};
const original = page.match(/const localAssets=(\{[^;]+\});async function readAudio/)[1];
const svgUri = s => 'data:image/svg+xml;base64,'+Buffer.from(s).toString('base64');
for (const name of Object.keys(JSON.parse(original))) {
  // Omitted sounds follow the game's local, silent fallback.
  if (!name.startsWith('supporters/')) continue;
  const key = /cheers|excited/.test(name) ? 'cheerFrames' : 'driverFrames';
  const frames = JSON.parse(page.split(key+'=')[1].split(']],')[0]+']]');
  const labels = frames.map(([x,y,w,h],i) => {
    const cx=x+w/2, cy=y+h/2;
    return `<circle cx="${cx}" cy="${cy}" r="136" fill="#183154" stroke="white" stroke-width="8"/><text x="${cx}" y="${cy+52}" font-family="sans-serif" text-anchor="middle" font-size="150" fill="white">${i+1}</text>`;
  });
  atlas[name]=svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="900">'+labels.join('')+'</svg>');
}
assert.equal(Object.keys(atlas).length,5);
let count=0;
const preview=page.replace(original,()=>JSON.stringify(atlas))
 .replace(/\/media\/([0-9]+-[a-f0-9]+\.webp)/g,(_,name)=>{
   const bytes=file('media/'+name);
   assert.equal(createHash("sha256").update(bytes).digest("hex").slice(0,10),name.split("-")[1].slice(0,10));
   assert.equal(bytes.subarray(8,12).toString(),'WEBP');
   count++;
   return 'data:image/webp;base64,'+bytes.toString('base64');
 });
assert.equal(count,4);
assert(!preview.includes('/media/'));
for (const match of preview.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
if (!process.argv.includes('--check')) {
  const out=path.join(process.cwd(),'WaksedolD-Graphics-12-Review.html');
  fs.writeFileSync(out,preview,{flag:'wx'});
  console.log(out);
}
console.log('Verified test 12 HTML, 4 mapsheets, 5 substitute sheets and script syntax.');
