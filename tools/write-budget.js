// A soft local budget for this application, not the account's billing meter.
// Sample 1 in 16 eligible writes, reserving headroom for index changes, retries,
// expiry, manual removal and other apps. Store only one anonymous UTC counter.
const schema="CREATE TABLE IF NOT EXISTS wak_write_budget (slot INTEGER PRIMARY KEY, day INTEGER NOT NULL, units INTEGER NOT NULL)";
const add=`INSERT INTO wak_write_budget(slot,day,units) VALUES(1,?,?)
  ON CONFLICT(slot) DO UPDATE SET day=excluded.day,
    units=CASE WHEN day=excluded.day THEN units+excluded.units ELSE excluded.units END
  WHERE day<=excluded.day RETURNING units`;
let closedUntil=0, active=0, since=0;
export async function budget(db,request,units,limit,draw=Math.random,now=Date.now()){
  const day=Math.floor(now/86400000), until=(day+1)*86400000;
  const busy=seconds=>new Response(null,{status:429,headers:{'Cache-Control':'no-store','Retry-After':String(seconds)}});
  const rest=()=>busy(Math.max(1,Math.ceil((until-now)/1000)));
  if(closedUntil>now)return rest();
  if(now-since>=1000){since=now;active=0}
  if(++active>24)return busy(180);
  const key=new Request(new URL('/_budget/write-'+day,request.url));
  const edge=globalThis.caches?.default;
  try{
    if(edge && await edge.match(key)){closedUntil=until;return rest()}
  }catch{}
  if(draw()>=1/16)return;
  try {
    const result=await db.batch([db.prepare(schema),db.prepare(add).bind(day,units*16)]);
    const estimate=result[1].results[0]?.units;
    if(estimate>=limit){
      closedUntil=until;
      if(edge)try{
        await edge.put(key,new Response('pause',{headers:{'Cache-Control':'public, max-age='+Math.ceil((until-now)/1000)}}));
      }catch{}
      return rest();
    }
  }catch{return busy(300)}
}
