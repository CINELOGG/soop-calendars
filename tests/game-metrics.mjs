import {onRequest as recordGame} from '../functions/game-event.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {onRequest as dashboard} from '../functions/stats-data.js';
const db=new DatabaseSync(':memory:');
for(const name of ['visitor-schema','stats-owner','game-stats'])db.exec(readFileSync('tools/'+name+'.sql','utf8'));
const env={WAK_VISITS:{
  prepare:q=>({first:()=>db.prepare(q).get(),all:()=>({results:db.prepare(q).all()}),
    bind:(...params)=>()=>({meta:db.prepare(q).run(...params)})}),
  batch:ops=>ops.map(op=>op())
}};
const host='https://wakcalendar.kr',game='https://waksedol-d.pages.dev';
const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
const yesterday=new Date(Date.now()+32400000-86400000).toISOString().slice(0,10);
async function send(event,origin=game,ua='Mozilla/5.0'){
  return (await recordGame({request:new Request(host+'/game-event',{method:'POST',headers:{
    Origin:origin,'Sec-Fetch-Mode':'cors','User-Agent':ua,'Content-Type':'text/plain'},body:JSON.stringify(event)}),env})).status;
}
const id=crypto.randomUUID(),run=crypto.randomUUID();
assert.equal(await send(['visit',id],host),403);
assert.equal(await send(['visit',id],game,'Mozilla/5.0 Chrome Headless'),403);
assert.equal(await send(['start',run,'club',7,today]),400);
assert.equal(await send(['finish',run,'stadium',1,today]),400);
assert.equal(await send(['visit',id]),204);assert.equal(await send(['visit',id]),204);
const play=[run,'club',1,today];
for(const type of ['finish','start','finish'])assert.equal(await send([type,...play]),204);
const auto=[crypto.randomUUID(),'club',2,today];
for(const type of ['start','assisted','start'])assert.equal(await send([type,...auto]),204);
assert.equal(await send(['start',crypto.randomUUID(),'stadium',0,today]),204);
assert.equal(await send(['start',crypto.randomUUID(),'ironforge',4,today]),204);
const late=[crypto.randomUUID(),'ironforge',4,yesterday];
for(const type of ['start','finish'])assert.equal(await send([type,...late]),204);
assert.equal(db.prepare('SELECT count(*) AS n FROM game_visits').get().n,1);
assert.equal(db.prepare('SELECT result FROM game_runs WHERE day=?').get(yesterday).result,1);
const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
const b64=b=>Buffer.from(b).toString('base64');
db.prepare('INSERT INTO stats_owner VALUES(1,?)').run(b64(await crypto.subtle.exportKey('raw',keys.publicKey)));
const t=String(Date.now());
const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},keys.privateKey,new TextEncoder().encode('wakcalendar.kr/stats-data/v1/'+t));
const response=await dashboard({request:new Request(host+'/stats-data',{method:'POST',headers:{
  Origin:host,'Sec-Fetch-Site':'same-origin','X-Stats-Time':t,'X-Stats-Signature':b64(signature)}}),env});
const out=await response.json();
assert.equal(out.rows[0].daily,0);
assert.equal(out.game.visits[0].daily,1);
assert.equal(out.game.runs.length,4);
assert.equal(JSON.stringify(out).includes(run),false);
const source=readFileSync('isegyeidol/admin-stats.js','utf8');
const summary=vm.runInNewContext(source.slice(source.indexOf('const ratio='),source.indexOf('function ranks'))+';summarize');
const result=summary(out.game.runs.filter(r=>r.day===today));
assert.deepEqual({...result},{starts:3,eligible:2,wins:1,rate:'50%'});
assert.equal(summary([]).rate,'–');
console.log('Verified games, signed aggregate, midnight rollover, completion eligibility, deduplication and privacy');
