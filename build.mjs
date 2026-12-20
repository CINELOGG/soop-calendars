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
const recent = data(wak, 'vodData');
const archive = JSON.parse(read('isegyeidol/waktaverse-history.json'));
const videos = [...recent, ...archive];
const corrections = data(wak, 'reviewData');
const withdrawn = status => status === 'private' || status === 'deleted';
function publicRows(rows) {
  return rows.map(row => {
    const out = [...row];
    // Keep the importer schema stable without publishing popularity data.
    out[7] = null;
    const change = corrections.vod[row[1]] || {};
    if (withdrawn(change.status) || withdrawn(corrections.sources['https://vod.sooplive.com/player/' + (change.id || row[1])])) {
      out[3] = out[4] = out[6] = '';
    }
    return out;
  });
}
assert.ok(archive.length && recent.length);
const lastArchiveDay = archive.reduce((day, row) => [day,row[2],row[8] || ''].sort().at(-1), '');
// Keep only the public schedule references needed by a cold collaboration dialog.
// Full titles, metadata and the replay index stay in the separate archive.
const referenced = new Set(data(wak,'notices').entries
  .filter(n=>n.kind==='합방'&&!n.cancelled).flatMap(n=>n.vods||[]).map(String));
for(const line of wak.match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/)[1].trim().split(/\r?\n/)){
  const [event,links='']=line.split('|');
  if(event.split(' ')[2]==='합방')for(const link of links.split(' '))if(/^v\d+$/.test(link))referenced.add(link.slice(1));
}
const archiveLinks = [];
for(const [person,id,posted,title,,locked,,,started] of archive){
  if(!referenced.has(String(id)))continue;
  const change=corrections.vod[id]||{}, day=started||posted;
  if(!title||(change.locked??locked)!==0||withdrawn(change.status)||change.id&&String(change.id)!==String(id)||
     withdrawn(corrections.sources['https://vod.sooplive.com/player/'+id]))continue;
  assert.ok(/^\d+$/.test(id)&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isInteger(person)&&person>=0&&person<7);
  archiveLinks.push([String(id),day,person]);
}
const published = wak.replace(/(<script [^>]*id="vodData")>.*?(<\/script>)/, (_, tag, end) =>
  tag + ' data-archive-links="' + encodeURIComponent(JSON.stringify(archiveLinks)) + '" data-archive-count="' + archive.length + '" data-archive-before="' + lastArchiveDay + '">' +
  JSON.stringify(publicRows(recent)).replaceAll('<', '\\u003c') + end);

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
writeFileSync('dist/waktaverse-history.json', JSON.stringify(publicRows(archive)));
copyFileSync('soop-history.txt','dist/soop-history.txt');
for(const [name,page] of [['index.html',published],['soop.html',soop]]) {
  let output = page.replace(/<script id="github-redirect">[\s\S]*?<\/script>/, '');
  if(name==='soop.html')output=output.replace(/(<script id="liveNow" type="application\/json">).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(now).replace(/</g,'\\u003c')+b);
  writeFileSync('dist/'+name,output);
}
writeFileSync('dist/_headers','/soop-history.txt\n  Cache-Control: public, max-age=86400\n/waktaverse-history.json\n  Cache-Control: public, max-age=86400\n');
console.log('Checked', videos.length, 'Waktaverse videos,', all.length, 'SOOP broadcasts.');
