// Checks a list of best scenes and saves it into isegyeidol/index.html.
//   node tools/wak-best.mjs <scenes.txt>     run from the repo root
// One scene a line: replay|H:MM:SS|kind|name. The list replaces the saved one.
// Comment text and commenters are never saved. Names are written for this page.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {eligible} from './wak-timelines.mjs';
import {setBlock} from './wak-auto.mjs';

const seconds=s=>s.split(':').reduce((n,x)=>n*60+Number(x),0);
export const bestKinds=html=>JSON.parse(html.match(/const bestKinds=(\[[^\]]*\])/)[1].replaceAll("'",'"'));
// {replay:[length as shown on the page, [second, name, kind number], ...]}
export function bestData(text,rows,kinds){
 const byId=new Map(rows.map(r=>[r[1],r])),out={};
 for(const line of text.split(/\r?\n/)){
  if(!line.trim()||line.startsWith('#'))continue;
  const [id,time,kind,name,...rest]=line.split('|').map(s=>s.trim()),row=byId.get(id),at=seconds(time||'');
  if(rest.length||!row)throw Error('Not a public replay: '+line);
  if(!/^\d{1,2}:[0-5]\d:[0-5]\d$/.test(time)||at>=seconds(row[4]))throw Error('Time: '+line);
  if(!kinds.includes(kind)||!name||name.length>40)throw Error('Name or kind: '+line);
  const scenes=out[id]??=[row[4]];
  if(scenes.slice(1).some(([s])=>s===at))throw Error('Twice: '+line);
  scenes.push([at,name,kinds.indexOf(kind)])
 }
 return Object.fromEntries(Object.entries(out).map(([id,[length,...scenes]])=>[id,[length,...scenes.sort((a,b)=>a[0]-b[0])]]))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file='isegyeidol/index.html',html=readFileSync(file,'utf8');
 const data=bestData(readFileSync(process.argv[2],'utf8'),eligible(html,JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8'))),bestKinds(html));
 writeFileSync(file,setBlock(html,'bestData',data));
 console.log(Object.keys(data).length+'편 '+Object.values(data).reduce((n,x)=>n+x.length-1,0)+'개 저장')
}
