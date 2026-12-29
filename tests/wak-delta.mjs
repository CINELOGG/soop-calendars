import {boardDelta} from '../tools/wak-posts.mjs';
import {reconstruct,boardFeed} from '../isegyeidol/wak-boards.mjs';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const read=path=>readFileSync(path,'utf8');
const full=read('isegyeidol/waktaverse-posts.json'), posts=JSON.parse(full).posts;
const delta=read('isegyeidol/wak-post-head.json');
assert.equal(boardDelta(posts),delta);
const row=[2,'999999999','2026-12-29 17:00','테스트'];
for(const next of [posts,[row,...posts],posts.slice(1),[row,...posts.slice(1)],posts.slice(0,6)]){
  assert.deepEqual(await reconstruct(posts,JSON.parse(boardDelta(next))),next);
}
const edit=[...posts.slice(0,-1),row];
assert.equal(await reconstruct(posts,JSON.parse(boardDelta(edit))),undefined);
const url='https://cinelogg.github.io/soop-calendars/isegyeidol/waktaverse-posts.json';
let calls=[],head=delta;
globalThis.fetch=async path=>{
  calls.push(path);
  if(path.startsWith('./'))return new Response(full);
  if(path.endsWith('wak-post-head.json'))return new Response(head);
  if(path===url)return Response.json({posts:edit});
  throw Error(path);
};
const all=await Promise.all(Array.from({length:25},()=>boardFeed(url,{})));
for(const r of all)assert.deepEqual((await r.json()).posts,posts);
assert.equal(calls.length,2);
assert.ok(!calls.includes(url));
head=boardDelta(edit);
assert.deepEqual((await (await boardFeed(url,{})).json()).posts,edit);
assert.equal(calls.filter(c=>c===url).length,1);
console.log('Board delta, historical edit, removal, fallback & dedup OK. Gzip bytes:',gzipSync(full).length,'->',gzipSync(delta).length);
