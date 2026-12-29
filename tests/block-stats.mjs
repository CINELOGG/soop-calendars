import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {blockStats} from '../tools/block-stats.js';
const today='2027-01-04', now=Date.parse(today+'T02:00:00Z');
const db=new DatabaseSync(':memory:');
db.exec("CREATE TABLE game_block_days(day TEXT PRIMARY KEY,total INT,limited INT); INSERT INTO game_block_days VALUES('2026-12-28',999,0),('2026-12-29',8,0),('2027-01-03',10,0),('2027-01-04',4,0)");
const env={WAK_WAF_SCOPE:'a'.repeat(32)+':'+'b'.repeat(32),WAK_WAF_READ:'test-only',
 WAK_BLOCKS:{prepare:q=>({bind:(...v)=>({all:()=>({results:db.prepare(q).all(...v)})})})}};
const client=readFileSync('isegyeidol/admin-stats.js','utf8');
const total=vm.runInNewContext('const fmt=String;'+client.slice(client.indexOf('function blockTotal'),client.indexOf('function paintBlocks'))+';blockTotal');
const reply=events=>Response.json({data:{viewer:{zones:[{firewallEventsAdaptive:events}]}}});
test('weekly totals reset on Monday in Seoul, repeated requests are counted, only the bot rule is queried',async()=>{
  let request;
  const out=await blockStats(env,today,now,async (endpoint,options)=>{
    request={endpoint,options};
    return reply([{datetime:'2027-01-03T14:59:59Z',sampleInterval:1},
      {datetime:'2027-01-03T15:00:00Z',sampleInterval:1},
      {datetime:'2027-01-03T15:00:00Z',sampleInterval:1},
      {datetime:'2026-12-28T15:00:00Z',sampleInterval:3}]);
  });
  assert.equal(request.endpoint,'https://api.cloudflare.com/client/v4/graphql');
  assert.equal(request.options.redirect,'manual');
  const {query,variables}=JSON.parse(request.options.body);
  assert.equal(variables.filter.action,'block');
  assert.equal(variables.filter.ruleId,'b'.repeat(32));
  assert.equal(variables.filter.datetime_geq,'2026-12-28T15:00:00Z');
  assert.doesNotMatch(query,/clientIP|userAgent|rayName|clientRequest/);
  assert.doesNotMatch(JSON.stringify(out),/test-only|datetime|sampleInterval/);
  assert.equal(out.cal.estimated,true);
  assert.deepEqual(out.cal.days.map(x=>x.total),[2,1,0,0,0,0,3]);
  assert.deepEqual(out.game.days.map(x=>x.total),[4,10,0,0,0,0,8]);
  assert.equal(total(out.cal.days,today,today),'2');
  assert.equal(total(out.game.days,today,today),'4');
  assert.equal(total(out.game.days,'2026-12-29',today),'22');
  assert.equal(total(out.cal.days,'2026-12-29',today),'6');
  assert.equal(total([{day:today,total:100,limited:true}],today,today),'100+');
});
test('split a full Cloudflare page without counting its events twice',async()=>{
  let requests=0;
  const out=await blockStats(env,today,now,async(_,options)=>{
    requests++;
    const v=JSON.parse(options.body).variables.filter;
    return reply(requests===1?Array(1000).fill({}):[{datetime:v.datetime_geq,sampleInterval:1}]);
  });
  assert.equal(requests,3);assert.equal(total(out.cal.days,'2026-12-29',today),'2');
});
test('missing data stays unavailable while successful zeroes and the other source remain visible',async()=>{
  let calls=0;
  const redir=await blockStats(env,today,now,async()=>{
    calls++;return Response.redirect('https://example.org/',302);
  });
  assert.equal(calls,1);assert.equal(redir.issue,'HTTP 302');assert.equal(redir.cal,null);
  assert.equal(redir.game.days[0].total,4);
  const a=await blockStats(env,today,now,async()=>Response.json({errors:[{message:'no access'}]}));
  assert.equal(a.cal,null);assert.equal(a.game.days[0].total,4);
  const b=await blockStats({...env,WAK_BLOCKS:null},today,now,async()=>reply([]));
  assert.equal(b.game,null);assert.equal(b.cal.days[0].total,0);
  const c=await blockStats(env,today,now,async()=>{throw Error('offline')});
  assert.equal(c.cal,null);
  const d=await blockStats(env,'2026-12-29',Date.parse('2026-12-29T12:00Z'),async()=>reply([]));
  assert.equal(d.cal.days.length,1);assert.equal(d.game.days.length,1);
});

test('all three tabs render their own summary and date rows, keeping outages distinct from zero',()=>{
  class Node {
    constructor(){this.items=[]}
    append(...els){this.items.push(...els)}
    prepend(el){this.items.unshift(el)}
    replaceChildren(){this.items=[]}
    get values(){return this.items.map(child=>child.textContent)}
  }
  const elements=new Map();
  const get=id=>{if(!elements.has(id))elements.set(id,new Node());return elements.get(id)};
  const paint=vm.runInNewContext(client.slice(client.indexOf('const $='),client.indexOf('let view='))+';paintBlocks',
    {document:{querySelector:get,createElement:()=>new Node(),getElementById:id=>get('#'+id)}});
  const cal={days:[{day:today,total:0},{day:'2027-01-03',total:4}]};
  const game={days:[{day:today,total:3},{day:'2027-01-03',total:5}]};
  const draw=(view,blocks={cal,game})=>paint(blocks,view,today,today,'2026-12-29');
  const summary=()=>get('#blockSummary').items.map(row=>row.values);
  draw('all');
  assert.deepEqual(summary(),[['왁캘린더','0','0','4'],['왁세돌D','3','3','8']]);
  assert.deepEqual(get('#blockDays').items[0].values,[today,'0','3']);
  draw('cal');assert.deepEqual(summary(),[['왁캘린더','0','0','4']]);
  draw('game');assert.deepEqual(summary(),[['왁세돌D','3','3','8']]);
  draw('all',{cal:null,game});
  assert.equal(summary()[0][1],'집계 연결 확인 필요');
  assert.deepEqual(get('#blockDays').items[0].values,[today,'—','3']);
});
