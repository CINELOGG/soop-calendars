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
    return new Response(JSON.stringify({rows:results,at:Date.now()}),{headers});
  }catch{return fail(503)}
}
