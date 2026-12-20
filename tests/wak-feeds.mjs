// Run after node build.mjs.
import assert from 'node:assert/strict';
import {readFileSync as read,readdirSync} from 'node:fs';
import {calendarRules} from '../tools/wak-feeds.mjs';
const {kit,addNoticeSlots}=calendarRules(read('dist/index.html','utf8'));
const base={member:5,participants:[4,5,6],date:'2026-12-21',kind:'합방',post:'123',time:'19:30',title:'특집 🎄,;\nBEGIN:VALARM'+'한글'.repeat(38)};
function resolve(delta={},sources={}){
 const out=[];
 addNoticeSlots(out,{entries:[{...base,...delta}]},null,{sources,vod:{}});
 return out.map(kit.item).filter(Boolean)[0]
}
const a=resolve(),b=resolve({time:'20:30',post:'456',replaces:'soop/123'}),c=resolve({cancelled:true});
assert.equal(a.uid,b.uid);assert.equal(a.uid,c.uid);assert.notEqual(a.uid,resolve({event:'side'}).uid);
assert.deepEqual([...a.scopes],['all','joint','cotton1217','gosegu2','viichan6']);
for(const status of ['deleted','private'])assert.equal(resolve({},{'https://www.sooplive.com/station/gosegu2/post/123':status}),undefined);
for(const x of [{source:'fm'},{kind:'휴방'},{time:'25:99'},{date:'2026-02-29'}])assert.equal(resolve(x),undefined);
const format=(e,t='00:05')=>kit.ics([e],'2026-12-21 '+t,10,'테스트');
const one=format(a),two=format(b,'00:06'),cancel=format(c,'00:07');
assert.match(one,/DTSTART:20261221T103000Z/);
assert.match(two,/DTSTART:20261221T113000Z/);
assert.ok(+two.match(/SEQUENCE:(\d+)/)[1]>+one.match(/SEQUENCE:(\d+)/)[1]);
assert.match(cancel,/STATUS:CANCELLED/);assert.doesNotMatch(cancel,/\r\nBEGIN:VALARM/);assert.equal(kit.google(c),'');
assert.equal(one.match(/\r\nBEGIN:VALARM/g).length,1);assert.match(one,/TRIGGER:-PT10M/);
assert.ok(one.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
for(const r of [resolve({time:''}),resolve({note:'저녁 7시 30분쯤 시작'})]){
 assert.match(format(r),/DTSTART;VALUE=DATE:20261221/);assert.doesNotMatch(format(r),/TRIGGER/);
 assert.equal(new URL(kit.google(r)).searchParams.get('dates'),'20261221/20261222')
}
assert.throws(()=>kit.ics([a,a],'2026-12-21 01:12',0,'test'));
assert.throws(()=>kit.feed('../notes',0));
assert.equal(readdirSync('dist/feeds').length,27);
for(const scope of kit.scopes)for(const minutes of [0,10,30]){
 const body=read('dist/'+kit.feed(scope,minutes),'utf8');
 assert.ok(body.endsWith('END:VCALENDAR\r\n')&&!body.replaceAll('\r\n','').includes('\n'));
 assert.ok(body.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
 assert.doesNotMatch(body,/wak\.watch|watchNote|\/player\/|fmkorea/);
 const events=body.replaceAll('\r\n ','').split('BEGIN:VEVENT').slice(1);
 assert.equal(events.length,new Set(events.map(e=>e.match(/UID:(.*)/)[1])).size);
 for(const event of events){
  if(!minutes||/STATUS:(TENTATIVE|CANCELLED)/.test(event))assert.doesNotMatch(event,/TRIGGER/);
  else assert.ok(event.includes('TRIGGER:-PT'+minutes+'M'))
 }
}
console.log('PASS 27 feeds, identity, rescheduling, cancellation, privacy, timezone, alarms and UTF-8 folding');
