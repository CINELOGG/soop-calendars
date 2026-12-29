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
  assert.doesNotMatch(query,/clientIP|rayName|clientRequestQuery|referer/i);
  for(const field of ['userAgent','clientAsn','clientCountryName','clientRequestPath'])assert.ok(query.includes(field));
  assert.doesNotMatch(JSON.stringify(out),/test-only|datetime|sampleInterval|userAgent|clientAsn/);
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
    setAttribute(name,value){this[name]=value}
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
  const game={days:[{day:today,total:3},{day:'2027-01-03',total:5}],routes:[
    {day:today,country:'NL',path:'/.git/config',total:2,last:now},
    {day:'2027-01-03',country:'NL',path:'/.git/config',total:5,last:now-86400000},
    {day:today,country:'XX',path:'/<img onerror=bad>',total:1,last:now-60000}
  ]};
  const groups=()=>get('#routeSites').items;
  const routeRows=()=>groups().at(-1).items[1].items[0].items[1].items.map(tr=>tr.values);
  const draw=(view,blocks={cal,game})=>paint(blocks,view,today,today,'2026-12-29');
  const summary=()=>get('#blockSummary').items.map(row=>row.values);
  draw('all');
  assert.deepEqual(summary(),[['왁캘린더','0','0','4'],['왁세돌D','3','3','8']]);
  assert.deepEqual(get('#blockDays').items[0].values,[today,'0','3']);
  assert.equal(groups().length,2);
  assert.match(groups()[0].items[1].textContent,/불러오지/);
  assert.deepEqual(routeRows(),[['네덜란드','/.git/config','7','01/04 11:00:00'],['미확인','/<img onerror=bad>','1','01/04 10:59:00']]);
  get('#routePeriod').value='week';
  draw('game');assert.equal(groups().length,1);assert.equal(routeRows()[0][2],'2');
  get('#routePeriod').value='1';
  draw('cal',{cal:{...cal,routes:[]},game});
  assert.equal(groups().length,1);assert.match(groups()[0].items[1].textContent,/없습니다/);
  draw('cal');assert.deepEqual(summary(),[['왁캘린더','0','0','4']]);
  draw('game');assert.deepEqual(summary(),[['왁세돌D','3','3','8']]);
  draw('all',{cal:null,game});
  assert.equal(summary()[0][1],'집계 연결 확인 필요');
  assert.deepEqual(get('#blockDays').items[0].values,[today,'—','3']);
});

test('simulation fingerprints are excluded before grouping, other requests from the same country or agent are counted',async()=>{
  const base={datetime:'2027-01-04T01:00:00Z',sampleInterval:1,clientCountryName:'US',clientAsn:'132892',userAgent:'Cloudflare Trace'};
  const events=['/.env','/.git/config','/wp-login.php'].map(clientRequestPath=>({...base,clientRequestPath}));
  events.push({...base,clientRequestPath:'/',userAgent:'WakCalendar-Test (l9scan/test)'});
  const live={...base,clientCountryName:'NL',clientAsn:'12345',userAgent:'browser',clientRequestPath:'/.git/config?private=secret'};
  events.push(live);
  const read=async()=> (await blockStats(env,today,now,async()=>reply(events))).cal;
  const single=await read();
  assert.equal(single.days[0].total,1);
  assert.deepEqual(single.routes,[{country:'NL',path:'/.git/config',day:today,total:1,last:Date.parse(live.datetime)}]);
  events.push({...live,datetime:'2027-01-04T01:01:00Z',sampleInterval:2},
    {...base,clientRequestPath:'/.git/config',clientAsn:'12345'},
    {...base,userAgent:'other',clientRequestPath:'/.env'},
    {...live,clientCountryName:'',clientRequestPath:'/123456789/.env#secret'});
  const multi=await read();
  assert.equal(multi.days[0].total,6);
  assert.equal(multi.routes.length,4);
  assert.equal(multi.routes[0].total,3);
  assert.equal(multi.routes[0].last,Date.parse('2027-01-04T01:01:00Z'));
  assert.equal(multi.routes[3].country,'XX');
  assert.equal(multi.routes[3].path,'/…/.env');
  assert.doesNotMatch(JSON.stringify(multi),/secret|private|userAgent|browser|clientAsn|Trace|123456789/);
});

test('daily totals survive route cardinality limits and missing historical details',async()=>{
  const events=Array.from({length:270},(_,i)=>({datetime:'2027-01-04T01:00:00Z',sampleInterval:1,
    clientCountryName:'KR',clientRequestPath:'/folder'+i+'/.env'}));
  const out=await blockStats(env,today,now,async()=>reply(events));
  assert.equal(out.cal.days[0].total,270);
  assert.equal(out.cal.routes.length,256);
  assert.equal(out.game.routes,null);
  assert.equal(out.game.days[0].total,4);
});

test('game route join does not double count the daily total or lose older daily-only counters',async()=>{
  db.exec('CREATE TABLE game_block_routes(day TEXT,country TEXT,path TEXT,total INT,last_at INTEGER)');
  const insert=db.prepare('INSERT INTO game_block_routes VALUES (?,?,?,?,?)');
  insert.run(today,'KR','/.env',3,now);
  insert.run(today,'US','/',1,now-2000);
  insert.run('2026-12-28','US','/stale',4,now-7*86400000);
  const out=await blockStats(env,today,now,async()=>reply([]));
  assert.deepEqual(out.game.days.map(d=>d.total),[4,10,0,0,0,0,8]);
  assert.equal(out.game.routes.length,2);
  assert.deepEqual(out.game.routes.find(r=>r.country==='KR'),{day:today,country:'KR',path:'/.env',total:3,last:now});
});
