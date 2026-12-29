// Count active browsers only. Never let analytics interfere with the calendar.
(()=>{
  if(location.hostname!=='wakcalendar.kr'||window.top!==window||navigator.webdriver||
     navigator.globalPrivacyControl||new URLSearchParams(location.search).has('waktest'))return;
  let busy=false,done='';
  async function visit(event){
    if(!event.isTrusted||document.visibilityState!=='visible'||busy)return;
    const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
    if(done===today)return;
    busy=true;
    try{
      if(localStorage.getItem('wak.noStats')==='1'||localStorage.getItem('wak.counted')===today)return;
      let id=localStorage.getItem('wak.visitor');
      if(!id){
        localStorage.setItem('wak.visitor',crypto.randomUUID());
        id=localStorage.getItem('wak.visitor');
      }
      const r=await fetch('/visit',{method:'POST',headers:{'X-Wak-Visit':id},
        credentials:'omit',referrerPolicy:'origin',keepalive:true});
      if(r.status===204){done=today;localStorage.setItem('wak.counted',today)}
      else if(r.status===403)done=today;
    }catch{}finally{setTimeout(()=>{busy=false},15000)}
  }
  for(const type of ['pointerdown','touchstart','keydown','wheel','click'])
    window.addEventListener(type,visit,{passive:true,capture:true});
})();
