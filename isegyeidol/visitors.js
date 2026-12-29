// Only an interaction on the public calendar can be counted. Analytics is optional.
(()=>{
  if(location.hostname!=='wakcalendar.kr'||window.top!==window||navigator.webdriver||
     navigator.globalPrivacyControl||new URLSearchParams(location.search).has('waktest'))return;
  let busy=false,done='';
  const day=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
  async function count(today){
    if(localStorage.getItem('wak.noStats')==='1'||localStorage.getItem('wak.counted')===today||
       Number(localStorage.getItem('wak.visitAfter'))>Date.now())return;
    // During an announced surge keep one stable 1/16 subset. Never extrapolate it.
    let id=localStorage.getItem('wak.visitor');
    if(!id){
      localStorage.setItem('wak.visitor',crypto.randomUUID());
      id=localStorage.getItem('wak.visitor');
    }
    if(!id)return;
    const delay=ms=>localStorage.setItem('wak.visitAfter',String(Date.now()+ms));
    try{
      const response=await fetch('/traffic.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3000)});
      const mode=await response.json();
      const start=Date.parse(mode.start),end=Date.parse(mode.end),now=Date.now();
      if(mode.version===1 && start<=now && now<end && end-start<=86400000 && id[0]!=='0'){
        delay(end-now+Math.random()*1800000);return;
      }
    }catch{delay(300000);return}
    if(day()!==today||localStorage.getItem('wak.noStats')==='1'||localStorage.getItem('wak.counted')===today)return;
    // Survive rapid tab switching, failures and reloads without a 15-second retry loop.
    delay(120000+Math.random()*120000);
    const r=await fetch('/visit',{method:'POST',headers:{'X-Wak-Visit':id},
      credentials:'omit',referrerPolicy:'origin',keepalive:true,signal:AbortSignal.timeout(8000)});
    if(r.status===204){done=today;localStorage.setItem('wak.counted',today);delay(0)}
    else if(r.status===403||r.status===400)done=today;
    else if(r.status===429||r.status>=500){
      const retry=Math.min(86400000,Number(r.headers.get('Retry-After'))*1000||0);
      // For a short burst, allow another trusted gesture after a spread-out wait.
      // Long quota pauses and outages keep the conservative backoff.
      if(r.status===429 && retry>0 && retry<=30000)delay(retry+Math.random()*90000);
      else delay(Math.max(1800000,retry)+Math.random()*900000);
    }
  }
  async function visit(event){
    if(!event.isTrusted||document.visibilityState!=='visible'||busy)return;
    const today=day();
    if(done===today)return;
    busy=true;
    try{
      if(navigator.locks)await navigator.locks.request('wak:visit',{ifAvailable:true},lock=>lock&&count(today));
      else await count(today);
    }catch{}finally{setTimeout(()=>{busy=false},15000)}
  }
  for(const type of ['pointerdown','touchstart','keydown','wheel','click'])
    window.addEventListener(type,visit,{passive:true,capture:true});
})();
