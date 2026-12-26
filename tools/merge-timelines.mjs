// Run at repo root. The JSONL checkpoint stays outside the published site.
// node tools/merge-timelines.mjs checkpoint.jsonl [full-embedded.html]
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {eligible,registerGames,validLabel} from './wak-timelines.mjs';
const marker=/const replayChapters=(\{[\s\S]*?\});/;
const same=(row,person,posted,length)=>row&&row[0]===person&&row[2]===posted&&row[4]===length;
export function merge(html,archive,records){
 const rows=eligible(html,archive);
 registerGames(rows);
 const byId=new Map(rows.map(r=>[r[1],r]));
 if(byId.size!==rows.length)throw Error('Duplicate public replay');
 const previous=JSON.parse(html.match(marker)[1]);
 const result={},conflicts=[],latest=new Map();
 for(const x of records){
  if(!same(byId.get(x.id),x.person,x.posted,x.length)||!Number.isSafeInteger(x.checked)||!Array.isArray(x.sections))continue;
  if(!latest.has(x.id)||latest.get(x.id).checked<x.checked)latest.set(x.id,x);
 }
 for(const [id,row] of byId){
  const [person,,posted,,length]=row;
  const duration=length.split(':').reduce((s,x)=>60*s+Number(x),0);
  const old=previous[id],sections=new Map(),blocked=new Set();
  const known=old&&same(row,...old)?old[3]:[];
  const add=(s,n,ref,reviewed)=>{
   if(!Number.isInteger(s)||s<0||s>=duration||typeof ref!=='string'||!/^\d+$/.test(ref)||!validLabel(n,person)){
    if(reviewed)throw Error('Check existing label for '+id);
    conflicts.push([id,'invalid']);return
   }
   if(blocked.has(s))return;
   const existing=sections.get(s);
   if(!existing)sections.set(s,[s,n,ref]);
   else if(existing[1]!==n){
    conflicts.push([id,s]);blocked.add(s);
    if(!known.some(a=>a[0]===s))sections.delete(s)
   }
  };
  for(const [s,n,ref] of known)add(s,n,ref,true);
  for(const [s,n,ref] of latest.get(id)?.sections||[])add(s,n,ref,false);
  // One timeline sometimes marks the heading and the first line a second apart.
  // Keep the earliest marker only for the same title and source comment.
  const ordered=[...sections.values()].sort((a,b)=>a[0]-b[0]),kept=[];
  for(const [t,title,ref] of ordered){
   const last=kept.at(-1);
   if(last&&last[0]+1===t&&last[1]===title&&last[2]===ref)continue;
   kept.push([t,title,ref])
  }
  if(kept.length)result[id]=[person,posted,length,kept];
 }
 const json='{\n'+Object.keys(result).map(id=>' '+JSON.stringify(id)+':'+JSON.stringify(result[id]).replaceAll('<','\\u003c')).join(',\n')+'\n}';
 return {html:html.replace(marker,()=> 'const replayChapters='+json+';'),result,
  summary:{eligible:rows.length,checked:latest.size,unchecked:rows.length-latest.size,
   videos:Object.keys(result).length,sections:Object.values(result).reduce((n,v)=>n+v[3].length,0),conflicts}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=f=>readFileSync(f,'utf8');
 const [, ,checkpoint,embedded]=process.argv;
 const target=embedded||'isegyeidol/index.html';
 const html=read(target),archive=embedded?[]:JSON.parse(read('isegyeidol/waktaverse-history.json'));
 const lines=read(checkpoint).split(/\r?\n/).filter(Boolean).map(JSON.parse);
 const merged=merge(html,archive,lines);
 if(merged.html!==html)writeFileSync(target,merged.html);
 console.log(JSON.stringify(merged.summary));
}
