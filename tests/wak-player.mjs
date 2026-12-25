import {strict as assert} from 'node:assert';
import {readFileSync,readdirSync} from 'node:fs';
import {eligible} from '../tools/wak-timelines.mjs';
import {normalise,matches} from '../tools/wak-player.mjs';
const row=[3,'215436955','2026-12-16','두고머독','9:12:25',0];
const point=(time_sec,time_stamp,title)=>({time_sec,time_stamp,title});
const sample={result:1,data_type:'TITLE_HISTORY',data_cnt:6,data:[
 point(0,'00:00','시작'),point(40,'00:40','두 번째'),point(40,'00:40','변경'),
 point(80,'01:20','<tag>'),point(23384,'6:29:44','두고머독'),point(33145,'9:12:25','끝')
],data_ai:[point(10,'00:10','unverified AI'),point(20,'00:19','invalid timestamp')]};
const entry=normalise(row,sample);
assert.deepEqual(entry,[3,row[2],row[4],'TITLE_HISTORY',[[0,'시작'],[40,''],[80,''],[23384,'두고머독']],[10]]);
assert.ok(matches(row,entry));
for(const field of [{0:0},{2:'2020-01-01'},{4:'1:00'},{5:1}])assert.ok(!matches(Object.assign([...row],field),entry));
assert.equal(normalise(row,{...sample,data_cnt:1,data:sample.data.slice(0,1),data_ai:[]}),null);
assert.throws(()=>normalise(row,{...sample,result:0}));
assert.throws(()=>normalise(row,{...sample,data_cnt:1}));
assert.ok(!matches(row,[...entry.slice(0,-1),[1,1]]));
assert.ok(!matches(row,[...entry.slice(0,-1),[-2]]));
assert.ok(!matches(row,[...entry.slice(0,-1),[33145]]));
const read=p=>readFileSync(p,'utf8');
const html=read('isegyeidol/index.html'), archive=JSON.parse(read('isegyeidol/waktaverse-history.json'));
const rows=new Map(eligible(html,archive).map(r=>[r[1],r]));
const ids=new Set(),years=new Set([...rows.values()].map(r=>r[2].slice(0,4)));
for(const year of years){
 const part=JSON.parse(read('dist/chapters/'+year+'.json'));
 for(const [id,c] of Object.entries(part)){
  assert.ok(!ids.has(id)&&matches(rows.get(id),c)&&c[1].startsWith(year+'-'),id);
  ids.add(id)
 }
}
const index=read('dist/index.html').match(/id="playerData" data-ids="([^"]*)"/)[1].split(',').filter(Boolean);
const packed=JSON.parse(read('dist/waktaverse-archive.json')).columns;
packed[9].forEach((more,i)=>{if(more?.p)index.push(packed[1][i])});
assert.deepEqual([...ids].sort(),index.sort());
console.log('PASS player data, identities, source isolation, duplicates, bounds and publication',ids.size);

// Withdrawal must remove the ID from both the initial page and the static file,
// even when the versioned source still has chapters from an earlier check.
const {mkdtempSync,rmSync}=await import('node:fs');
const {tmpdir}=await import('node:os');
const {join}=await import('node:path');
const {publishPlayer}=await import('../tools/wak-player.mjs');
const scratch=mkdtempSync(join(tmpdir(),'wak-chapters-'));
try{
 const id=ids.values().next().value,v=rows.get(id);
 assert.ok(v&&ids.has(id));
 for(const change of [null,{status:'private'},{status:'deleted'},{locked:1},{id:'123456789'},{length:v[4]==='1:10:11'?'1:10:12':'1:10:11'}]){
  const fixes={vod:change?{[id]:change}:{},sources:{}};
  const input='<script id="reviewData">'+JSON.stringify(fixes)+'</script><script id="vodData">'+JSON.stringify([v])+'</script><script type="application/json" id="playerData">{}</script>';
  const output=publishPlayer(input,[[0,'1',v[2],'test','1:00',0]],scratch);
  assert.equal(output.includes('data-ids="'+id+'"'),!change);
  assert.equal(Object.hasOwn(JSON.parse(read(join(scratch,'chapters',v[2].slice(0,4)+'.json'))),id),!change);
 }
}finally{rmSync(scratch,{recursive:true,force:true})}
console.log('PASS withdrawn, restricted, replaced and trimmed VODs excluded from page and yearly file');
