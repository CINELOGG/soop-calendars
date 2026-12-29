// Only these public SOOP posts touch this cache. No visitor or game identifiers.
let base, pending;
export async function reconstruct(posts,delta){
  if(delta?.v!==1||!Array.isArray(delta.head)||!delta.head.length||delta.head.length>24)return;
  const at=delta.anchor===null?posts.length:posts.findIndex(row=>row[1]===delta.anchor);
  if(at<0)return;
  const combined=delta.head.concat(posts.slice(at));
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(combined)));
  if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===delta.sha)return combined;
}
export async function boardFeed(url,options){
  if(pending)return (await pending).clone();
  async function read(){
    let cache,old;
    try{
      cache=await caches.open('wak-boards-v2');
      old=await cache.match(url);
      const age=Date.now()-Number(old?.headers.get('x-wak-time'));
      if(old && age>=0 && age<270000)return old;
    }catch{}
    if(!base)try{
      const local=await fetch('./waktaverse-posts.json',{...options,cache:'default'});
      if(local.ok){
        const json=await local.json();
        if(json?.posts?.length)base=json.posts;
      }
    }catch{}
    const change=await fetch(url.replace('waktaverse-posts.json','wak-post-head.json'),options);
    if(!change.ok)throw Error('board updates unavailable');
    const delta=await change.json();
    let rows;
    try{
      if(old)rows=await reconstruct((await old.clone().json()).posts,delta);
      if(!rows && base)rows=await reconstruct(base,delta);
    }catch{}
    if(!rows){
      // Very old baseline or a historical correction. Get the authoritative copy once.
      const full=await fetch(url,options);
      if(!full.ok)throw Error('board archive unavailable');
      rows=(await full.json()).posts;
    }
    if(!Array.isArray(rows)||!rows.length)throw Error('invalid board');
    const res=new Response(JSON.stringify({posts:rows}),{headers:{'content-type':'application/json','x-wak-time':String(Date.now())}});
    if(cache)try{await cache.put(url,res.clone());}catch{}
    return res;
  }
  pending=navigator.locks?navigator.locks.request('wak:'+url,read):read();
  try{return (await pending).clone();}finally{pending=null;}
}
