import assert from 'node:assert/strict';
import {reviewTrial,reviewNotices} from '../tools/wak-gomem-review.mjs';
import {roster} from '../tools/wak-gomem.mjs';
const sha='2fe150cc69bcb1ee4b0860a520ec17f9c789e6c7',initial='2026-12-26 15:10';
function sample(run,now,live){
 const state=Object.fromEntries(roster.map(({id},i)=>[id,{
  live:i<live?now:initial,posts:i<24&&now>='2026-12-26 16:00'?now:initial,
  vod:initial,rows:[],rules:3,last:i<24?'2026-12-26':i<28?'2026-12-15':'2026-11-15'
 }]));
 return {run,attempt:1,sha,event:'workflow_dispatch',artifact:1000+run,conclusion:'success',state,
  report:{now,finished:now,live,posts:24,vod:0,active:0,plans:0,videos:0,rules:3,
   failures:[],candidates:[],accepted:0,noBoard:['kreaze']}}
}
const a=sample(1,initial,36),b=sample(2,'2026-12-26 16:04',24);
let r=reviewTrial([b,a],'2026-12-26 17:20');
assert.deepEqual(r.counts,{success:2,recovered:0,check:0,missing:0,pending:1,future:45});
assert.equal(r.slots[1].attempts[0].skipped,12);
assert.equal(r.completeWindow,false);
assert.throws(()=>reviewTrial([a,a],initial),/Repeated evidence/);
const channel=roster[0].id,fail=structuredClone(b);
fail.state[channel].live=initial;fail.report.live--;fail.report.failures=[[channel,'live','Error']];
const retry=sample(3,'2026-12-26 16:15',24);
const ended=sample(4,'2026-12-28 15:08',36);
const old=sample(5,'2026-12-26 15:07',36);
const fake=sample(6,'2026-12-26 17:08',24);fake.sha='not-verified';
r=reviewTrial([retry,a,fail,ended,old,fake],'2026-12-28 15:08');
assert.equal(r.counts.success,1);assert.equal(r.counts.recovered,1);
assert.equal(r.counts.missing,45);assert.equal(r.counts.check,1);assert.equal(r.excluded.length,2);
assert.equal(r.slots[1].attempts[0].missing[0],channel+'/live');
assert.equal(r.recovered.length,1);assert.deepEqual(r.unresolved,{});
assert.equal(r.slots[2].attempts[0].issue,'unverified-source');
assert.deepEqual(r.repeatedSlots,['2026-12-26 16:08']);
assert.equal(r.slots.at(-1).expected,'2026-12-28 14:08');
const midnight=sample(7,'2026-12-27 00:09',36);
midnight.state[channel].rows.push({type:'live',active:false,at:'2026-12-26 23:00',seen:'2026-12-27 00:02',id:'999'});
midnight.state[channel].vod=midnight.report.now;
r=reviewTrial([midnight],'2026-12-27 00:11');
assert.deepEqual(r.overnight,[channel+'/999']);assert.deepEqual(r.checkReplayDays,[channel+'/2026-12-26']);
assert.equal(reviewTrial([{...a,artifact:null}],initial).slots[0].attempts[0].issue,'missing-evidence');
assert.equal(reviewTrial([{...a,report:{...a.report,live:0,posts:0}}],initial).slots[0].attempts[0].issue,'cache-only');
console.log('PASS 48 KST slots, run evidence, cadence, retry, overnight, unverified and missing data');
const candidates=Array.from({length:20},(_,i)=>({channel,post:String(i+1),at:'2026-12-26 18:00'}));
const checks=candidates.map(({post,at})=>({post,author:channel,observed:at,source:'https://www.sooplive.com/station/'+channel+'/post/'+post}));
assert.equal(reviewNotices([...candidates,...candidates],checks.slice(0,19)).remaining,1);
assert.equal(reviewNotices(candidates,checks).thresholdMet,true);
checks[0].observed='2026-12-26 17:00';
assert.equal(reviewNotices(candidates,checks).thresholdMet,true);
checks[1].observed=checks[0].observed;
assert.equal(reviewNotices(candidates,checks).thresholdMet,false);
checks[1].ambiguous=true;checks[2].author='other';checks[3].source='https://example.org/';
assert.equal(reviewNotices(candidates,checks).verified,17);
assert.equal(reviewNotices([...candidates,{...candidates[0],at:initial}],checks).verified,16);
assert.throws(()=>reviewNotices([{...candidates[0],channel:'kreaze'}]),/Invalid notice/);
console.log('PASS distinct source posts, direct author checks, conflicting times, sample size and error boundary')
