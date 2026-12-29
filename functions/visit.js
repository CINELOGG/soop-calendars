import {budget} from '../tools/write-budget.js';
// Keep retention tied to the first successful visit of each Korean day.
// A cold isolate may repeat the indexed purge, never skip a failed batch.
const cleaned=new WeakMap();
export async function onRequest({request, env}) {
  const reply = status => new Response(null,{status,headers:{'Cache-Control':'no-store'}});
  const h=request.headers, origin='https://wakcalendar.kr';
  if (request.method!=='POST' || new URL(request.url).origin!==origin ||
      h.get('Origin')!==origin || h.get('Sec-Fetch-Site')!=='same-origin') return reply(403);
  const ua=h.get('User-Agent')||'', bot=request.cf?.botManagement;
  if (!/Mozilla\/5\.0/.test(ua) || /bot|crawler|spider|slurp|preview|headless|lighthouse|playwright|puppeteer|selenium|monitor|chatgpt|openai|facebookexternalhit/i.test(ua)
      || bot?.verifiedBot || (bot?.score>=1 && bot.score<30)) return reply(403);
  const id=h.get('X-Wak-Visit')||'';
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) return reply(400);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id.toLowerCase()));
  const visitor=Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join('');
  const db=env.WAK_VISITS;
  if (!db) return reply(503);
  if(request.cf){
    const pause=await budget(db,request,1);
    if(pause)return pause;
  }
  try{
    const day=Math.floor((Date.now()+32400000)/86400000);
    const insert=db.prepare("INSERT OR IGNORE INTO visits VALUES(date('now','+9 hours'),?)").bind(visitor);
    if(cleaned.get(db)===day){
      await db.batch([insert]);
    }else{
      await db.batch([insert,db.prepare("DELETE FROM visits WHERE day < date('now','+9 hours','-33 days')")]);
      cleaned.set(db,day);
    }
  }catch{return reply(503)}
  return reply(204);
}
