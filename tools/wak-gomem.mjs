// Verify public field names before importing. Never log post text or profile data.
for(const path of ['station','vods/review?page=1&per_page=5&orderby=reg_date','board/0?page=1&per_page=20&type=all&order_by=reg_date']){
 const res=await fetch('https://chapi.sooplive.co.kr/api/jey422/'+path,{signal:AbortSignal.timeout(10000)});
 console.log(path, res.status);
 if(!res.ok){if([401,403,429].includes(res.status))break;continue}
 const data=await res.json(),keys=v=>Object.keys(v||{}).join(',');
 console.log('keys',keys(data),'post',keys(data.data?.[0]),'ucc',keys(data.data?.[0]?.ucc),'menus',keys(data.menus?.[0]));
 console.log('menu',JSON.stringify(data.menus?.map(m=>[m.bbs_no,m.name,m.type,keys(m.child?.[0])]).slice(0,10)));
 console.log('board self',data.data?.filter(p=>p.user_id==='jey422'&&p.auth_no==101).length)
}
