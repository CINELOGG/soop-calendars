// Only the authenticated handler gets aggregates. Never return raw firewall records.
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

// Use the encoded pathname only. Never store query parameters, full addresses,
// cookies, user agents or request bodies. Hide opaque and identifying segments.
function reportPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/')) return '경로 미상';
  const path = value.split(/[?#]/,1)[0].replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'');
  const safe = path.split('/').map(s =>
    /@|%40|:|%3a|=|(?:\d{1,3}\.){3}\d{1,3}|[\da-z_-]{24,}|\d{8,}/i.test(s) ? '…' : s
  ).join('/');
  return safe.length > 160 ? safe.slice(0,159)+'…' : safe;
}

const countryCode = code => typeof code==='string' && /^[A-Z]{2}$/.test(code) ? code : 'XX';

async function gameCounts(db,today) {
  if(!db)return null;
  const {days}=calendarWindow(today);
  const byDate=new Map(days.map(d=>[d.day,d]));
  const read=sql=>db.prepare(sql).bind(days.at(-1).day,today).all();
  let routes=[],rows;
  // Read counters and route keys in the same snapshot, including legacy days.
  try{
    rows=await read(`SELECT d.day,d.total,d.limited,r.country,r.path,r.total AS hits,r.last_at
      FROM game_block_days d LEFT JOIN game_block_routes r ON d.day=r.day
      WHERE d.day BETWEEN ? AND ?`);
  }catch{
    rows=await read('SELECT day,total,limited FROM game_block_days WHERE day BETWEEN ? AND ?');
    routes=null;
  }
  for(const r of rows.results){
    if(!Number.isSafeInteger(r.total)||r.total<0||![0,1].includes(r.limited))throw Error('Counter');
    Object.assign(byDate.get(r.day),{total:r.total,limited:!!r.limited});
    if(routes && Number.isSafeInteger(r.hits) && r.hits>0 && Number.isSafeInteger(r.last_at)){
      routes.push({day:r.day,country:countryCode(r.country),path:reportPath(r.path),total:r.hits,last:r.last_at});
    }
  }
  return {days,routes};
}

// The Free zone exposes individual WAF events. Subdivide full pages on disjoint
// UTC time boundaries. Only the bot rule and its final block decisions count.
async function firewallCounts(env,today,now,send) {
  const token=env.WAK_WAF_READ?.trim(),scope=env.WAK_WAF_SCOPE?.trim()||'';
  if(!token||!/^[0-9a-f]{32}:[0-9a-f]{32}$/.test(scope))throw Error('Configuration');
  const [zoneTag,ruleId]=scope.split(':');
  const {days,from,end}=calendarWindow(today);
  const byDate=new Map(days.map(d=>[d.day,d]));
  // Keep each country paired with its path. Group before sending to the owner.
  const grouped=new Map(days.map(d=>[d.day,new Map()]));
  const signal=AbortSignal.timeout(4200);
  let estimated=false;
  const query=`query BlockDays($zoneTag: string, $filter: FirewallEventsAdaptiveFilter_InputObject) {
    viewer { zones(filter:{zoneTag:$zoneTag}) {
      firewallEventsAdaptive(filter:$filter,limit:1000,orderBy:[datetime_DESC]) { datetime sampleInterval clientCountryName clientRequestPath clientAsn userAgent }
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
      // Match both the simulator network and its exact test marker. A forged
      // User-Agent alone must not suppress real attempts from other networks.
      if(String(ev.clientAsn)==='132892' &&
        (ev.userAgent==='Cloudflare Trace'||ev.userAgent==='WakCalendar-Test (l9scan/test)'))continue;
      const day=date(t),country=countryCode(ev.clientCountryName),path=reportPath(ev.clientRequestPath);
      byDate.get(day).total+=n;
      const routes=grouped.get(day),key=country+'|'+path;
      const item=routes.get(key);
      if(item){
        item.total+=n;
        item.last=Math.max(item.last,t);
      }else if(routes.size<256){
        routes.set(key,{day,country,path,total:n,last:t});
      }
      if(n>1)estimated=true;
    }
  }
  await read(from,Math.min(end,Math.floor(now/1000)*1000+1000),0);
  return {days,estimated,routes:days.flatMap(d=>Array.from(grouped.get(d.day).values()))};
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
