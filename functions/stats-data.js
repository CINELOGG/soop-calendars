import {blockStats} from '../tools/block-stats.js';
const origin='https://wakcalendar.kr';
const bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
export async function onRequest({request,env}) {
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json','Cross-Origin-Resource-Policy':'same-origin'};
  const fail=status=>new Response(null,{status,headers});
  const h=request.headers;
  if(request.method!=='POST'||new URL(request.url).origin!==origin||
    h.get('Origin')!==origin||h.get('Sec-Fetch-Site')!=='same-origin')return fail(403);
  const time=h.get('X-Stats-Time'),sig=h.get('X-Stats-Signature');
  if(!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>60000||sig?.length!==88)return fail(403);
  const db=env.WAK_VISITS;
  if(!db)return fail(503);
  try{
    const owner=await db.prepare('SELECT public_key FROM stats_owner WHERE slot=1').first();
    if(!owner)return fail(403);
    const key=await crypto.subtle.importKey('raw',bytes(owner.public_key),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    const message=new TextEncoder().encode('wakcalendar.kr/stats-data/v1/'+time);
    if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(sig),message))return fail(403);
  }catch{return fail(403)}
  try{
    const {results}=await db.prepare('SELECT "기준일" AS day,"일간" AS daily,"월요일부터" AS weekly,"최근7일" AS rolling FROM visitors ORDER BY "기준일" DESC LIMIT 28').all();
    const blocked=blockStats(env,results[0]?.day);
    let game=null;
    try{
      const visits=await db.prepare(`WITH RECURSIVE days(d) AS (SELECT date('now','+9 hours') UNION ALL SELECT date(d,'-1 day') FROM days WHERE d>max('2026-12-29',date('now','+9 hours','-27 days'))) SELECT d AS dayLabel, count(DISTINCT CASE WHEN day=d THEN visitor END) AS daily, count(DISTINCT CASE WHEN day>=date(d,'-6 days','weekday 1') THEN visitor END) AS weekly, count(DISTINCT visitor) AS rolling FROM days LEFT JOIN game_visits ON day BETWEEN date(d,'-6 days') AND d GROUP BY d ORDER BY d DESC`).all();
      const runs=await db.prepare(`SELECT day,track,kart,count(*) AS starts,sum(result) AS finishes
        FROM game_runs WHERE day BETWEEN date('now','+9 hours','-27 days') AND date('now','+9 hours')
        AND result<2 GROUP BY day,track,kart`).all();
      game={visits:visits.results.map(({dayLabel,daily,weekly,rolling})=>({day:dayLabel,daily,weekly,rolling})),runs:runs.results};
    }catch{/* Preserve access to calendar counts if the game DB is not ready. */}
    return new Response(JSON.stringify({rows:results,game,blocks:await blocked,at:Date.now()}),{headers});
  }catch{return fail(503)}
}
