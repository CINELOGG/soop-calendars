import {readFileSync} from 'node:fs';
const roster=JSON.parse(readFileSync('isegyeidol/gomem.json'));
const seen=new Set();
for(const {id,boards} of roster){
 for(const [type,url] of [['live','https://api-channel.sooplive.com/v1.1/channel/'+id+'/home/section/broad'],
 ['vod','https://chapi.sooplive.co.kr/api/'+id+'/vods/review?page=1&per_page=20&orderby=reg_date'],
 ...boards.map(b=>['board','https://chapi.sooplive.co.kr/api/'+id+'/board/'+b+'?page=1&per_page=20&start_date=&end_date=&field=title,contents,user_nick,user_id,hashtags&keyword=&type=all&order_by=reg_date&board_number='+b])]){
 try{
 const res=await fetch(url,{signal:AbortSignal.timeout(8000)});
 if(!res.ok){console.log('error',type,id,res.status);if([429,403].includes(res.status))process.exit(1);continue}
 const s=await res.text(),d=s.trim()?JSON.parse(s):null;
 if(type==='live'&&!d)continue;
 const p=type==='live'?d:d.data?.find(x=>x.user_id===id&&x.auth_no==101);
 if(!p){console.log('empty',id,type,d?.data?.length);continue}
 if(!seen.has(type)){console.log('fields',type,Object.keys(p).join(','));seen.add(type)}
 if(type==='live')console.log('live',id,p.broadStart,p.broadType,p.isPassword,p.subscriptionOnly,p.broadGrade);
 if(type==='vod')console.log('vod',id,p.reg_date,/rowKey=(\d+)_/.exec(p.ucc?.thumb)?.[1],p.ucc?.grade,p.ucc?.file_type);
 if(type==='board'&&id==='jey422')console.log('post',p.bbs_no,typeof p.content,typeof p.contents,p.reg_date);
 }catch(e){console.log('failed',type,id,e.name)}
 }
}
