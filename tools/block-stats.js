// Read within the authenticated stats handler. Never forward event details to the browser.
const dayMs=86400000, kst=9*3600000;
const iso=n=>new Date(n).toISOString().slice(0,19)+'Z';
const date=n=>new Date(n+kst).toISOString().slice(0,10);
const start='2026-12-29';

function calendarWindow(today) {
  const end=Date.parse(today+'T00:00:00+09:00')+dayMs;
  const from=Math.max(end-7*dayMs,Date.parse(start+'T00:00:00+09:00'));
  const days=[];
  for(let t=end-dayMs;t>=from;t-=dayMs)days.push({day:date(t),total:0,limited:false});
  return {from,end,days};
}

async function gameCounts(db,today) {
  if(!db)return null;
  const {days}=calendarWindow(today);
  const {results}=await db.prepare('SELECT day,total,limited FROM game_block_days WHERE day BETWEEN ? AND ?')
    .bind(days.at(-1).day,today).all();
  const byDate=new Map(days.map(d=>[d.day,d]));
  for(const r of results){
    if(!Number.isSafeInteger(r.total)||r.total<0||![0,1].includes(r.limited))throw Error('Counter');
    Object.assign(byDate.get(r.day),{total:r.total,limited:!!r.limited});
  }
  return {days};
}

// The Free zone exposes individual WAF events. Subdivide full pages on disjoint
// UTC time boundaries. Only the bot rule and its final block decisions count.
async function firewallCounts(env,today,now,send) {
  const token=env.WAK_WAF_READ?.trim(),scope=env.WAK_WAF_SCOPE?.trim()||'';
  if(!token||!/^[0-9a-f]{32}:[0-9a-f]{32}$/.test(scope))throw Error('Configuration');
  const [zoneTag,ruleId]=scope.split(':');
  const {days,from,end}=calendarWindow(today);
  const byDate=new Map(days.map(d=>[d.day,d]));
  const signal=AbortSignal.timeout(4200);
  let estimated=false;
  const query=`query BlockDays($zoneTag: string, $filter: FirewallEventsAdaptiveFilter_InputObject) {
    viewer { zones(filter:{zoneTag:$zoneTag}) {
      firewallEventsAdaptive(filter:$filter,limit:1000,orderBy:[datetime_DESC]) { datetime sampleInterval }
    } }
  }`;
  async function read(a,b,depth){
    const filter={action:'block',ruleId,datetime_geq:iso(a),datetime_lt:iso(b)};
    const response=await send('https://api.cloudflare.com/client/v4/graphql',{
      // Pages compatibility date 2026-12-19 predates redirect: 'error'.
      // Do not follow redirects with the token. Reject non-200s below.
      method:'POST',redirect:'manual',signal,
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({query,variables:{zoneTag,filter}})
    });
    if(response.status!==200)throw Error('HTTP '+response.status);
    const json=await response.json();
    const events=json.data?.viewer?.zones?.[0]?.firewallEventsAdaptive;
    if(json.errors?.length){
      const reason=String(json.errors[0].message||'');
      if(/access|auth|permission|forbidden/i.test(reason))throw Error('Permission');
      if(/duration|older than|time range|limit/i.test(reason))throw Error('Limit');
      throw Error('Query');
    }
    if(!Array.isArray(events))throw Error('Events');
    if(events.length>=1000){
      const middle=Math.floor((a+b)/2000)*1000;
      if(depth<4 && middle>a && middle<b){
        await Promise.all([read(a,middle,depth+1),read(middle,b,depth+1)]);
        return;
      }
      for(const d of days){
        const t=Date.parse(d.day+'T00:00:00+09:00');
        if(t<b && t+dayMs>a)d.limited=true;
      }
    }
    for(const ev of events){
      const t=Date.parse(ev.datetime),n=Number(ev.sampleInterval);
      if(!(t>=a&&t<b)||!Number.isSafeInteger(n)||n<1)throw Error('Invalid event');
      byDate.get(date(t)).total+=n;
      if(n>1)estimated=true;
    }
  }
  await read(from,Math.min(end,Math.floor(now/1000)*1000+1000),0);
  return {days,estimated};
}

export async function blockStats(env,today,now=Date.now(),send=fetch) {
  let issue;
  const [cal,game]=await Promise.all([
    firewallCounts(env,today,now,send).catch(e=>{
      // Never expose upstream error messages, credentials or request metadata.
      const causes={Configuration:'서버 설정',Permission:'통계 읽기 권한',Limit:'조회 범위',
        Query:'조회 형식',Events:'영역 응답','Invalid event':'이벤트 형식'};
      issue=Object.hasOwn(causes,e?.message)?causes[e.message]:
        /^HTTP [1-5][0-9]{2}$/.test(e?.message)?e.message:
        e?.name==='TimeoutError'?'시간 초과':'연결 오류';
      return null;
    }),
    gameCounts(env.WAK_BLOCKS,today).catch(()=>null)
  ]);
  return {cal,game,issue};
}
