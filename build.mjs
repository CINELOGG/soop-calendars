// Cloudflare Pages: node build.mjs, output directory dist.
// The GitHub Pages host can redirect without redirecting the Pages deployment.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const read = file => readFileSync(file, 'utf8');
function data(html, id) {
  return JSON.parse(html.match(new RegExp('<script [^>]*id="' + id + '"[^>]*>(.*?)</script>'))[1]);
}
const wak = read('isegyeidol/index.html'), soop = read('soop.html');
const videos = [...data(wak,'vodData'), ...JSON.parse(read('isegyeidol/waktaverse-history.json'))];
assert.equal(new Set(videos.map(row => row[1])).size, videos.length);
assert.ok(videos.length >= 4394 && Array.isArray(data(wak,'notices').entries));
const history = JSON.parse(gunzipSync(Buffer.from(read('soop-history.txt'), 'base64')));
const summary = data(soop, 'past');
let position = 0;
for (const [date, codes] of summary.days) {
  for (const ch of codes) {
    const row = history[position++];
    const [category, pick, parts] = summary.codes[ch.charCodeAt(0)-65];
    assert.deepEqual([date, summary.cats[category], pick, parts], [row.date, row.category, row.pick, row.parts?.length || 0]);
  }
}
assert.equal(position, history.length);
const all = [...data(soop,'replays'), ...history];
assert.equal(new Set(all.map(row => String(row.id))).size, all.length);
const now = JSON.parse(read('live.json'));
assert.ok(Array.isArray(now.popular.items) && Array.isArray(now.cinety.items));
mkdirSync('dist',{recursive:true});
copyFileSync('isegyeidol/waktaverse-history.json','dist/waktaverse-history.json');
copyFileSync('soop-history.txt','dist/soop-history.txt');
for(const [name,page] of [['index.html',wak],['soop.html',soop]]) {
  let output = page.replace(/<script id="github-redirect">[\s\S]*?<\/script>/, '');
  if(name==='soop.html')output=output.replace(/(<script id="liveNow" type="application\/json">).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(now).replace(/</g,'\\u003c')+b);
  writeFileSync('dist/'+name,output);
}
writeFileSync('dist/_headers','/soop-history.txt\n  Cache-Control: public, max-age=86400\n/waktaverse-history.json\n  Cache-Control: public, max-age=86400\n');
console.log('Checked', videos.length, 'Waktaverse videos,', all.length, 'SOOP broadcasts.');
