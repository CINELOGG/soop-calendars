// Server clock only. End conservatively at the start of the displayed expiry
// date in Korea. Invalid or expired dates always use the daily free policy.
export const paidFrom=Date.parse("2026-12-29T00:00:00+09:00");
export const paidUntil=Date.parse("2027-01-29T00:00:00+09:00");
export const isPaidWindow=(now=Date.now())=>now>=paidFrom && now<paidUntil;

// Weighted estimates, not a Cloudflare billing meter. Keep the daily UTC
// counter in slot 1, and one non-renewing allowance for this period in slot 2.
const schema="CREATE TABLE IF NOT EXISTS wak_write_budget (slot INTEGER PRIMARY KEY, day INTEGER NOT NULL, units INTEGER NOT NULL)";
const add=`INSERT INTO wak_write_budget(slot,day,units) VALUES(?,?,?)
  ON CONFLICT(slot) DO UPDATE SET day=excluded.day,
    units=CASE WHEN day=excluded.day THEN units+excluded.units ELSE excluded.units END
  WHERE day<=excluded.day RETURNING units`;
const dayMs=86400000;
const closed=[0,0,0];
let active=0, since=0, lastSlot=0;
export async function budget(db,request,units,draw=Math.random,now=Date.now()){
  const paid=isPaidWindow(now);
  const slot=paid?2:1, sample=paid?64:16;
  const limit=paid?4_000_000:12_000;
  const period=Math.floor((paid?paidFrom:now)/dayMs);
  const until=paid?paidUntil:(period+1)*dayMs;
  const remaining=Math.max(1,Math.min(86400,Math.ceil((until-now)/1000)));
  const busy=seconds=>new Response(null,{status:429,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}});
  if(closed[slot]===until)return busy(remaining);
  if(lastSlot!==slot || now<since || now-since>=1000){since=now;active=0;lastSlot=slot}
  if(++active>(paid?192:24))return busy(paid?30:180);
  // The old daily edge key remains valid on Free only. A paid pause must
  // neither survive expiry nor be triggered by a pre-upgrade daily pause.
  const key=new Request(new URL('/_budget/write-'+(paid?'period-'+until:period),request.url));
  const edge=globalThis.caches?.default;
  try{
    if(edge && await edge.match(key)){closed[slot]=until;return busy(remaining)}
  }catch{}
  if(draw()>=1/sample)return;
  try {
    const result=await db.batch([db.prepare(schema),db.prepare(add).bind(slot,period,units*sample)]);
    const estimate=result[1].results[0]?.units;
    if(!Number.isFinite(estimate))return busy(300);
    if(estimate>=limit){
      closed[slot]=until;
      if(edge)try{
        await edge.put(key,new Response('pause',{headers:{'Cache-Control':'public, max-age='+remaining}}));
      }catch{}
      return busy(remaining);
    }
  }catch{return busy(300)}
}
