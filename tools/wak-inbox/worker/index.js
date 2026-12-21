// The public API only accepts a report or verifies a receipt. No read/list route for report text.
const home='https://soop-calendars.pages.dev';
const day=86400000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const kinds=['site','loading','schedule','video','timeline','chapter'];
const members=['우왁굳','아이네','징버거','릴파','주르르','고세구','비챤','합방'];
const allowed=o=>o===home||o==='https://cinelogg.github.io'||/^https:\/\/(?:[a-f0-9]{8}|wak-inbox-v1)\.soop-calendars\.pages\.dev$/.test(o);
async function digest(s){
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('');
}
function valid(d){
 if(!kinds.includes(d.kind)||!d.description.trim()||d.description.length>1000||
  /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(d.description))return false;
 if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|01[016789][ .-]?\d{3,4}[ .-]?\d{4}/i.test(d.description))return false;
 const fields=['receipt','kind','description'];
 if(['site','loading'].includes(d.kind))fields.push('device');
 else if(d.kind==='schedule')fields.push('member','day');
 else fields.push('member','day','video','point');
 if(!Object.keys(d).every(k=>fields.includes(k)))return false;
 if(d.day&&(!/^20\d\d-\d\d-\d\d$/.test(d.day)||d.day<'2023-01-01'||!Number.isFinite(Date.parse(d.day))||new Date(d.day).toISOString().slice(0,10)!==d.day))return false;
 if(d.device&&!['안드로이드','아이폰 · 아이패드','PC','기타'].includes(d.device))return false;
 if(d.member&&!members.includes(d.member))return false;
 if(d.video&&!/^\d{1,15}$/.test(d.video))return false;
 if(d.point&&!/^(?:\d{1,3}:)?[0-5]?\d:[0-5]\d$/.test(d.point))return false;
 return true;
}
async function parse(req){
 const reader=req.body?.getReader();
 if(!reader||Number(req.headers.get('content-length'))>8192)return null;
 const bytes=new Uint8Array(8192);let offset=0;
 for(;;){
  const {value,done}=await reader.read();if(done)break;
  if(offset+value.length>bytes.length){await reader.cancel();return null}
  bytes.set(value,offset);offset+=value.length;
 }
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)));
}
export default {
 async fetch(req,{DB}){
  const path=new URL(req.url).pathname,origin=req.headers.get('Origin')||'';
  const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  if(allowed(origin))headers['Access-Control-Allow-Origin']=origin;
  const respond=(status,data={ok:false})=>Response.json(data,{status,headers});
  try{
   if(req.method==='GET'&&path==='/')return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>왁타버스 캘린더 오류 접수</title><main style="margin:12vh auto;padding:24px;max-width:32rem;font:1rem/1.6 system-ui;color:#143852"><h1>왁타버스 캘린더</h1><p>로그인 없이 오류를 제보하고 접수번호로 처리 상태를 확인할 수 있습니다.</p><a href="'+home+'/report">캘린더 제보 화면 열기</a></main></html>',{headers:{...headers,'content-type':'text/html;charset=utf-8'}});
   if(!['/report','/status','/health'].includes(path))return respond(404);
   if(path==='/health'&&req.method==='GET'){
    await DB.prepare('SELECT handle FROM reports LIMIT 1').first();
    return respond(200,{ok:true,service:'wak-inbox-v1'});
   }
   if(!allowed(origin))return respond(403);
   if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0]!=='text/plain')return respond(405);
   let d;try{d=await parse(req)}catch{return respond(400)}
   if(!d||typeof d!=='object'||Array.isArray(d)||!Object.values(d).every(x=>typeof x==='string')||!uuid.test(d.receipt))return respond(400);
   const now=Date.now(),hour=Math.floor(now/3600000),hash=await digest(d.receipt);
   const query=(sql,...args)=>DB.prepare(sql).bind(...args);
   const lookup=()=>query('SELECT handle FROM reports WHERE receipt_hash=? AND received>?',hash,now-30*day).first();
   if(path==='/status'){
    if(Object.keys(d).length!==1)return respond(400);
    const found=await lookup();
    return found?respond(200,{ok:true,handle:found.handle}):respond(404);
   }
   if(!valid(d))return respond(422);
   const old=await lookup();if(old)return respond(200,{ok:true,receipt:d.receipt});
   const {kind,description,receipt,...details}=d;
   // The quota key rotates hourly. No network identifier is stored in a report.
   const address=req.headers.get('CF-Connecting-IP');
   const bucket=await digest(hour+'|'+(address||'shared'));
   const max=address?6:30;
   const results=await DB.batch([
    query('DELETE FROM limits_by_hour WHERE started<?',hour),
    query('DELETE FROM reports WHERE received<=?',now-30*day),
    query('INSERT INTO limits_by_hour VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1',bucket,hour),
    // Reserve room for the full retention period without evicting earlier reports.
    // Above 3500, at most 1440 further admissions in any 30 days (one per 30 min).
    query(`INSERT OR IGNORE INTO reports
     SELECT ?,?,?,?,?,? FROM (SELECT count(*) AS used FROM reports)
     WHERE (SELECT hits FROM limits_by_hour WHERE bucket=?)<=?
      AND (SELECT count(*) FROM reports WHERE received>?)<120
      AND used<5000
      AND (used<3500 OR NOT EXISTS(SELECT 1 FROM reports WHERE received>?))`,
     crypto.randomUUID(),hash,now,kind,JSON.stringify(details),description.trim(),bucket,max,now-3600000,now-1800000)
   ]);
   if(!results[3].meta.changes&&!(await lookup()))return respond(429);
   return respond(201,{ok:true,receipt});
  }catch{return respond(503)}
 }
};
