// Public SOOP player chapters. VOD metadata is rechecked at build time.
// The raw response, AI narratives and any account fields stay out of the site.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {eligible} from './wak-timelines.mjs';
const read=p=>readFileSync(p,'utf8');
const parse=p=>JSON.parse(read(p));
const seconds=s=>s.split(':').reduce((v,n)=>60*v+Number(n),0);
const types=['BJ','TITLE_HISTORY'];
function label(raw){
 if(typeof raw!=='string')return '';
 const s=raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').trim();
 if(s.length>180||/https?:|www\.|[\w.+-]+@[\w.-]+\.|\d(?:[ .-]?\d){7}|카톡|카카오톡|계좌|전화번호|비밀번호|비번|실명|사생활|집주소|개인정보|주민등록|시청자\s*수|조회\s*수|출석률|순위|랭킹|비공개|본명|연락처|집\s*주소|초대\s*코드|폭로|신상|계정|삭제|[<>]/iu.test(s))return '';
 return s
}
export function normalise(row,response){
 const [member,id,date,,length,locked]=row;
 if(locked!==0||!/^\d+$/.test(id)||!Number.isInteger(member)||member<0||member>6||
    response?.result!==1||!types.includes(response.data_type)||
    !Array.isArray(response.data)||response.data.length!==response.data_cnt||
    !Array.isArray(response.data_ai))throw Error('Invalid SOOP response for '+id);
 const duration=seconds(length);
 function points(rows){
  const result=new Map();
  for(const item of rows){
   const t=item?.time_sec;
   if(!Number.isSafeInteger(t)||t<0||t>=duration||typeof item.time_stamp!=='string'||
      !/^(?:\d+:)?[0-5]?\d:[0-5]\d$/.test(item.time_stamp)||seconds(item.time_stamp)!==t)continue;
   const name=label(item.title);
   if(result.has(t)&&result.get(t)!==name)result.set(t,'');
   else result.set(t,name);
  }
  return [...result].sort((a,b)=>a[0]-b[0])
 }
 const basic=points(response.data),ai=points(response.data_ai).map(([t])=>t);
 // A single start marker is not an additional chapter.
 const native=basic.some(([t])=>t>0)?basic:[];
 const generated=ai.some(t=>t>0)?ai:[];
 return native.length||generated.length?[member,date,length,response.data_type,native,generated]:null
}
export function matches(row,entry){
 if(!row||!Array.isArray(entry)||entry.length!==6)return false;
 const [member,date,length,source,normal,ai]=entry;
 const valid=t=>Number.isSafeInteger(t)&&t>=0&&t<seconds(length);
 return row[5]===0&&member===row[0]&&date===row[2]&&length===row[4]&&types.includes(source)
  &&Array.isArray(normal)&&Array.isArray(ai)&&(normal.length||ai.length)>0
  &&normal.every((p,i)=>Array.isArray(p)&&p.length===2&&valid(p[0])&&(!i||normal[i-1][0]<p[0])&&label(p[1])===p[1])
  &&ai.every((t,i)=>valid(t)&&(!i||ai[i-1]<t))
  &&(!normal.length||normal.at(-1)[0]>0)&&(!ai.length||ai.at(-1)>0)
}
const input='isegyeidol/chapters';
export function publishPlayer(html,archive,dist,onChapter){
 const rows=eligible(html,archive),byYear=new Map();
 for(const row of rows){
  const year=row[2].slice(0,4);
  if(!/^20\d\d$/.test(year))continue;
  if(!byYear.has(year))byYear.set(year,[]);
  byYear.get(year).push(row)
 }
 const ids=[];
 mkdirSync(join(dist,'chapters'),{recursive:true});
 for(const [year,group] of byYear){
  const file=join(input,year+'.json');
  const source=existsSync(file)?parse(file):{},result={};
  for(const row of group){
   const id=row[1],entry=source[id];
   if(!matches(row,entry))continue;
   onChapter?.(id,entry);
   result[id]=entry;ids.push(id)
  }
  writeFileSync(join(dist,'chapters',year+'.json'),JSON.stringify(result))
 }
 const tag='<script type="application/json" id="playerData">';
 if(html.split(tag).length!==2)throw Error('Missing or duplicate player marker');
 return html.replace(tag,tag.slice(0,-1)+' data-ids="'+ids.join(',')+'">')
}
// node tools/wak-player.mjs <response directory> <verified public rows.json>
// Require a complete input before rebuilding. An empty successful list is valid.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const dir=process.argv[2],verified=process.argv[3];
 if(!dir||!verified)throw Error('Expected player responses and an independently verified public row list');
 const list=parse(verified);
 if(!Array.isArray(list)||!list.length)throw Error('Missing public rows');
 const allowed=new Map(list.map(r=>[r[1],r]));
 if(allowed.size!==list.length)throw Error('Duplicate public rows');
 const grouped={},rows=eligible(read('isegyeidol/index.html'),parse('isegyeidol/waktaverse-history.json'));
 for(const row of rows){
  const year=row[2].slice(0,4),id=row[1];
  if(!/^20\d\d$/.test(year))throw Error('Invalid posting date');
  const group=grouped[year]??={};
  const checked=allowed.get(id);
  if(!checked)continue;
  if(![0,1,2,4,5].every(i=>checked[i]===row[i]))throw Error('Metadata mismatch '+id);
  allowed.delete(id);
  const entry=normalise(row,parse(join(dir,id+'.json')));
  if(!entry)continue;
  if(!matches(row,entry))throw Error('Invalid chapter '+id);
  group[id]=entry
 }
 if(allowed.size)throw Error('Unexpected public rows');
 mkdirSync(input,{recursive:true});
 for(const [year,group] of Object.entries(grouped)){
  const lines=Object.entries(group).map(([id,value])=>JSON.stringify(id)+':'+JSON.stringify(value));
  writeFileSync(join(input,year+'.json'),'{\n'+lines.join(',\n')+'\n}\n')
 }
}
