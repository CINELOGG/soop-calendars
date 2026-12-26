// Compares every stored replay with the public SOOP replay lists. Run from the repo root.
//   node tools/wak-audit.mjs collect out.json   network only, writes nothing in the repo
//   node tools/wak-audit.mjs report out.json    prints the differences, changes nothing
//   node tools/wak-audit.mjs apply out.json     stores start dates and withdrawals
// A replay absent from a list is only a candidate, so its own page decides whether it was withdrawn.
import {readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {members,readReplay,block,setBlock,kst} from './wak-auto.mjs';

const api='https://chapi.sooplive.co.kr/api/';
async function getPage(url){
 for(let attempt=1;;attempt++){
  await wait(attempt===1?400:3000*attempt);
  try{
   const res=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
   // A refusal is an answer. Do not retry around it.
   if([401,403,429].includes(res.status))throw Object.assign(Error('HTTP '+res.status),{final:true});
   const body=await res.json().catch(()=>null);
   // SOOP answers 515 with code 1380 for a removed post.
   if(body?.code===1380)return {deleted:true};
   if(!res.ok||!body)throw Error('HTTP '+res.status);
   return body
  }catch(error){if(error.final||attempt===3)throw error}
 }
}
// Reads pages until the list ends. A list that does not end cleanly is a failure, never a short list.
export async function readAll(member,request=getPage){
 const seen=new Map();
 for(let page=1;page<=200;page++){
  const body=await request(api+members[member].id+'/vods/review?page='+page+'&per_page=60&orderby=reg_date');
  if(!Array.isArray(body?.data))throw Error('Unexpected replay list');
  const before=seen.size;
  for(const v of body.data)seen.set(String(v.title_no),v);
  const last=Number(body.meta?.last_page);
  if(last?page>=last:!body.data.length)return [...seen.values()];
  if(seen.size===before)throw Error('Replay list repeats at page '+page)
 }
 throw Error('Replay list is too long')
}
// Hidden posts keep their page but lose the thumbnail. An answer that fits neither case proves nothing.
export async function readOne(member,id,request=getPage){
 const v=await request(api+members[member].id+'/title/'+id);
 if(v.deleted)return {id,member,status:'deleted'};
 if(String(v.title_no)!==id||v.user_id!==members[member].id)throw Error('Unexpected replay '+id);
 if(Number(v.auth_no)===102&&v.ucc?.flag==='BJ_HIDDEN')return {id,member,status:'private'};
 return {id,member,post:v}
}
// A thumbnail key starts with the day the broadcast began, also for later parts of a split recording.
// Without one, the upload time minus the length is the latest moment the recording can have started.
export function startDay(v){
 const key=String(v.ucc?.thumb||'').match(/[?&]rowKey=(20\d\d)(\d\d)(\d\d)_[0-9A-F]+_\d+_\d+/),latest=kst(Date.parse(v.reg_date.replace(' ','T')+'+09:00')-Number(v.ucc.total_file_duration)).slice(0,10);
 const day=key?key.slice(1).join('-'):latest;
 if(!/^20\d\d-\d\d-\d\d$/.test(day)||day>latest)throw Error('Unexpected start day '+v.title_no);
 return day
}
// Fills missing start days and corrects late ones. An earlier stored day comes from a dated title or notice: keep it.
export function applyStarts(rows,posts){
 const found=new Map(posts.map(v=>[String(v.title_no),v])),changed=[];
 const next=rows.map(row=>{
  const v=found.get(String(row[1]));
  if(!v||v.user_id!==members[row[0]].id)return row;
  const day=startDay(v);
  if(row[8]&&row[8]<=day||day>row[2])return row;
  const out=[...row];while(out.length<9)out.push(null);
  out[8]=day;changed.push([row[1],row[8]??null,day,row[2]]);
  return out
 });
 return {rows:next,changed}
}
// Every stored replay against today's lists: which were withdrawn, and which withdrawn ones are public again.
// Keep titles and dates intact. Only confirmed length or access changes can invalidate a point.
// An unread channel or an unclear answer changes nothing.
export async function recheck(html,archive,request=getPage){
 const stored=[...block(html,'vodData'),...archive],review=block(html,'reviewData'),failed=[],gone=[],back=[],changes=[];
 const lists=await Promise.all(members.map(async(m,i)=>{try{return await readAll(i,request)}catch(error){failed.push(m.name+' '+error.message);return null}}));
 for(const row of stored){
  const id=String(row[1]),member=row[0],was=review.vod[id]?.status;
  if(!lists[member])continue;
  let post=lists[member].find(v=>String(v.title_no)===id),status;
  if(!post||!readReplay(post,member))
   try{({post,status}=await readOne(member,id,request))}catch(error){failed.push(id+' '+error.message);continue}
  if(status){if(!was)gone.push({id,status})}
  else {
   const current=readReplay(post,member),old=review.vod[id]||{};
   // A different channel, publication date or replacement needs a separate review.
   if(!current||current[1]!==id||current[2]!==row[2]){failed.push(id+' unconfirmed metadata');continue}
   if(old.id)continue;
   if(['private','deleted'].includes(was))back.push(id);
   const patch={};
   if((old.locked??row[5])!==current[5])patch.locked=current[5];
   if((old.length||row[4])!==current[4])patch.length=current[4];
   if(Object.keys(patch).length)changes.push({id,patch,previous:{length:old.length,locked:old.locked}})
  }
 }
 return {checked:kst(),count:stored.filter(r=>lists[r[0]]).length,gone,back,changes,failed,unread:lists.filter(x=>!x).length}
}
// Marks withdrawn replays, and clears the mark of those that are public again.
export function applyRecheck(html,{checked,gone,back=[],changes=[]}){
 const review=block(html,'reviewData'),meta=block(html,'syncData');
 const out=gone.filter(s=>!review.vod[s.id]?.status),again=back.filter(id=>['private','deleted'].includes(review.vod[id]?.status));
 const changed=[];
 if(meta.reviewUpdated&&checked<=meta.reviewUpdated)return {html,gone:[],back:[],changed};
 for(const {id,patch,previous} of changes){
  const old=review.vod[id]||{};
  if(!/^\d+$/.test(id)||old.id||old.length!==previous.length||old.locked!==previous.locked||old.status&&!again.includes(id))continue;
  const next={...old};
  if([0,1].includes(patch.locked))next.locked=patch.locked;
  if(typeof patch.length==='string'&&/^(?:\d+:)?[0-5]?\d:[0-5]\d$/.test(patch.length))next.length=patch.length;
  if(next.length!==old.length||next.locked!==old.locked){review.vod[id]=next;changed.push(id)}
 }
 if(!out.length&&!again.length&&!changed.length)return {html,gone:out,back:again,changed};
 for(const s of out){
  review.vod[s.id]={...review.vod[s.id],status:s.status};
  // Timelines of a withdrawn replay leave the page with it.
  html=html.replace(new RegExp('^ "'+s.id+'":\\[.*\\n','m'),'')
 }
 for(const id of again){delete review.vod[id].status;if(!Object.keys(review.vod[id]).length)delete review.vod[id]}
 // Open pages take corrections only from a later stamp.
 if(!meta.reviewUpdated||checked>meta.reviewUpdated)meta.reviewUpdated=checked;
 return {html:setBlock(setBlock(html,'reviewData',review),'syncData',meta),gone:out,back:again,changed}
}
export function audit({stored,review,lists}){
 const known=new Map(stored.map(r=>[String(r[1]),r])),alias=new Set(Object.values(review.vod).map(v=>v.id&&String(v.id)).filter(Boolean));
 const out={missing:[],restricted:[],absent:[],changed:[],failed:[]};
 lists.forEach((list,member)=>{
  if(!list){out.failed.push(member);return}
  const listed=new Set(list.map(v=>String(v.title_no)));
  for(const v of list){
   const id=String(v.title_no),old=known.get(id),row=readReplay(v,member);
   if(!old){
    if(alias.has(id)||review.vod[id])continue;
    if(row)out.missing.push(row);else out.restricted.push([member,id,v.reg_date?.slice(0,10),Number(v.auth_no),v.ucc?.file_type||'']);
    continue
   }
   if(!row){out.restricted.push([member,id,v.reg_date?.slice(0,10),Number(v.auth_no),v.ucc?.file_type||'','stored']);continue}
   const patch=review.vod[id]||{},now={title:patch.title||old[3],length:patch.length||old[4],locked:patch.locked??old[5]};
   for(const [name,was,is] of [['title',now.title,row[3]],['length',now.length,row[4]],['locked',now.locked,row[5]],['posted',old[2],row[2]]])
    if(String(was).replace(/\s+/g,' ')!==String(is).replace(/\s+/g,' '))out.changed.push([member,id,name,was,is])
  }
  for(const r of stored)if(r[0]===member&&!listed.has(String(r[1])))out.absent.push(r)
 });
 return out
}
// The same member, title and length posted one after another is one recording uploaded twice.
export function duplicates(stored){
 const groups=new Map();
 for(const r of stored){const k=JSON.stringify([r[0],r[2],r[3],r[4]]);groups.set(k,[...groups.get(k)||[],String(r[1])])}
 return [...groups.values()].filter(ids=>ids.length>1)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,mode,file]=process.argv;
 const archiveFile='isegyeidol/waktaverse-history.json',page='isegyeidol/index.html';
 const html=readFileSync(page,'utf8'),archive=JSON.parse(readFileSync(archiveFile,'utf8')),stored=[...block(html,'vodData'),...archive];
 if(mode==='collect'&&file){
  const lists=await Promise.all(members.map(async(m,i)=>{try{return await readAll(i)}catch(error){console.warn(m.name,error.message);return null}}));
  const single=[];
  for(const r of audit({stored,review:block(html,'reviewData'),lists}).absent)
   try{single.push(await readOne(r[0],String(r[1])))}catch(error){console.warn(r[1],error.message)}
  writeFileSync(file,JSON.stringify({checked:kst(),lists,single}));
  console.log(members.map((m,i)=>m.name+' '+(lists[i]?.length??'실패')).join(' / ')+' / 목록에 없는 '+single.length+'편 개별 확인')
 }else if(mode==='report'&&file){
  const {lists,single=[]}=JSON.parse(readFileSync(file,'utf8')),r=audit({stored,review:block(html,'reviewData'),lists});
  r.absent=r.absent.map(x=>[...x.slice(0,4),single.find(s=>s.id===String(x[1]))?.status||'public']);
  r.duplicates=duplicates(stored);
  for(const [name,items] of Object.entries(r)){console.log('## '+name+' '+items.length);for(const x of items)console.log(JSON.stringify(x))}
 }else if(mode==='apply'&&file){
  const {checked,lists,single=[]}=JSON.parse(readFileSync(file,'utf8'));
  const posts=[...lists.filter(Boolean).flat(),...single.map(s=>s.post).filter(Boolean)];
  const recent=applyStarts(block(html,'vodData'),posts),old=applyStarts(archive,posts);
  const {html:kept,gone}=applyRecheck(html,{checked,gone:single.filter(s=>s.status)}),meta=block(kept,'syncData');
  // Open pages take new rows only from a later stamp.
  if(recent.changed.length&&checked>meta.vodUpdated)meta.vodUpdated=checked;
  if(recent.changed.length||gone.length)writeFileSync(page,setBlock(setBlock(kept,'vodData',recent.rows),'syncData',meta));
  if(old.changed.length)writeFileSync(archiveFile,JSON.stringify(old.rows));
  const all=[...recent.changed,...old.changed];
  console.log('시작일 '+all.length+'편, 날짜가 바뀐 것 '+all.filter(x=>(x[1]||x[3])!==x[2]).length+'편, 비공개·삭제 '+gone.length+'편')
 }else throw Error('collect <out.json> | report <out.json> | apply <out.json>')
}
