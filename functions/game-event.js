import {budget} from '../tools/write-budget.js';
const allowed='https://waksedol-d.pages.dev';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const cleaned=new WeakMap();
const kst=t=>new Date(t+32400000).toISOString().slice(0,10);
const saveRun=`INSERT INTO game_runs(day,rid,track,kart,result) VALUES(?,?,?,?,?)
 ON CONFLICT(day,rid) DO UPDATE SET result=excluded.result
 WHERE game_runs.track=excluded.track AND game_runs.kart=excluded.kart AND game_runs.result<excluded.result`;
// Result order is deliberate. Retries cannot undo a finish or an assisted-run exclusion.
export async function onRequest({request,env}){
  const h=request.headers;
  const reply=(status,extra={})=>new Response(null,{status,headers:{
    'Cache-Control':'no-store','Access-Control-Allow-Origin':allowed,'Vary':'Origin',...extra}});
  if(new URL(request.url).origin!=='https://wakcalendar.kr'||h.get('Origin')!==allowed||
      request.method!=='POST'||h.get('Sec-Fetch-Mode')!=='cors')return reply(403);
  const ua=h.get('User-Agent')||'',bot=request.cf?.botManagement;
  if(!ua.includes('Mozilla/5.0')||/bot|crawler|spider|slurp|preview|headless|lighthouse|playwright|puppeteer|selenium|monitor|chatgpt|openai|facebookexternalhit/i.test(ua)||
      bot?.verifiedBot||(bot?.score>=1&&bot.score<30))return reply(403);
  if(h.get('Content-Type')?.split(';')[0]!=='text/plain'||Number(h.get('Content-Length'))>200||!request.body)return reply(400);
  let event;
  try{
    let body='';
    for await(const bytes of request.body){
      if(body.length+bytes.length>200)return reply(413);
      body+=new TextDecoder().decode(bytes);
    }
    event=JSON.parse(body);
  }catch{return reply(400)}
  if(!Array.isArray(event))return reply(400);
  const [type,id,track,kart,day]=event;
  const visit=type==='visit',result=['start','finish','assisted'].indexOf(type);
  const now=Date.now(),today=kst(now);
  if(typeof id!=='string'||!uuid.test(id))return reply(400);
  if(visit?event.length!==2:(event.length!==5||result<0||
      !['stadium','ironforge','club'].includes(track)||!Number.isInteger(kart)||kart<0||kart>6||
      (day!==today&&day!==kst(now-86400000))||(result===1&&track==='stadium')||(result===2&&track!=='club')))return reply(400);
  const db=env.WAK_VISITS;
  if(!db)return reply(503);
  try{
    if(request.cf){
      const pause=await budget(db,request,1);
      if(pause)return reply(pause.status,{'Retry-After':pause.headers.get('Retry-After')||'120'});
    }
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode((visit?'game:':'run:')+id));
    const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    const ops=[visit?db.prepare('INSERT OR IGNORE INTO game_visits VALUES(?,?)').bind(today,key):
      db.prepare(saveRun).bind(day,key,track,kart,result)];
    if(cleaned.get(db)!==today){
      const before=kst(now-33*86400000);
      for(const [table,column] of [['game_visits','visitor'],['game_runs','rid']]){
        ops.push(db.prepare(`DELETE FROM ${table} WHERE (day,${column}) IN
          (SELECT day,${column} FROM ${table} WHERE day<? LIMIT 500)`).bind(before));
      }
    }
    const out=await db.batch(ops);
    if(ops.length>1&&out.slice(1).every(item=>item.meta?.changes<500))cleaned.set(db,today);
    return reply(204);
  }catch{return reply(503)}
}
