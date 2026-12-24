// When each part of a replay went on air, for the collaborations that have scenes (viewSets in isegyeidol/index.html).
//   node tools/wak-clock.mjs     run from the repo root after adding scenes or a replay
// SOOP answers with the start time and length of every part. A part cut from a replay leaves a gap of up to hours,
// so the start of the broadcast alone is not enough. Subscriber-only replays come without parts and are left out.
import {readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {eligible} from './wak-timelines.mjs';
import {members,kstMs,block,setBlock} from './wak-auto.mjs';

const seconds=s=>s.split(':').reduce((n,x)=>n*60+Number(x),0);
export const sceneSets=html=>JSON.parse(vm.runInNewContext('JSON.stringify('+html.match(/const viewSets=(\[[\s\S]*?\n\]);/)[1]+')')).filter(row=>row[3]?.length);
// [length as shown on the page, [start of a part in seconds since 1970, its length in seconds], ...]
export function readClock(row,answer){
 const [person,id,,,length]=row,data=answer?.data;
 if(answer?.result!==1||String(data?.title_no)!==id||data.writer_id!==members[person].id)throw Error('Unexpected answer '+id);
 const parts=(data.files||[]).map(f=>[kstMs(f.file_start)/1000,Math.round(f.duration/100)/10]);
 if(!parts.length)return null;
 let end=0,total=0;
 for(const [start,long] of parts){
  // Neighbouring parts may overlap by a few seconds.
  if(!Number.isInteger(start)||!(long>0)||start<end-10)throw Error('Unexpected parts '+id);
  end=start+long;total+=long
 }
 // A later edit would move every scene.
 const whole=data.total_file_duration/1000;
 if(total>whole+2||Math.abs(whole-seconds(length))>2)throw Error('Length changed '+id);
 // A hidden part counts in the length but is not listed. Only the parts before the first gap surely kept their place.
 if(total<whole-2){
  const gap=parts.findIndex(([start],i)=>i&&start-parts[i-1][0]-parts[i-1][1]>10);
  if(gap<0)throw Error('Hidden part '+id);
  parts.length=gap
 }
 return [length,...parts]
}
async function ask(id){
 const res=await fetch('https://api.m.sooplive.com/station/video/a/view',{method:'POST',headers:{Referer:'https://vod.sooplive.com/player/'+id,Origin:'https://vod.sooplive.com'},
  body:new URLSearchParams({nTitleNo:id,nApiLevel:11,nPlaylistIdx:0}),signal:AbortSignal.timeout(25000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 return res.json()
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file='isegyeidol/index.html',html=readFileSync(file,'utf8');
 const rows=new Map(eligible(html,JSON.parse(readFileSync('isegyeidol/waktaverse-history.json','utf8'))).map(r=>[r[1],r]));
 const old=block(html,'clockData'),next={};
 for(const id of new Set(sceneSets(html).flatMap(row=>row[2].map(([,id])=>id)))){
  const row=rows.get(id);
  if(!row){console.log(id,'공개 다시보기 아님');continue}
  // Read once. Only a replay with a new length is asked for again.
  if(old[id]?.[0]===row[4]){next[id]=old[id];continue}
  try{const clock=readClock(row,await ask(id));if(clock)next[id]=clock;else console.log(id,'시각 정보 없음')}
  // Keep the last good reading when SOOP does not answer. The page drops it if the length no longer fits.
  catch(error){console.log(id,error.message);if(old[id])next[id]=old[id]}
  await wait(850)
 }
 writeFileSync(file,setBlock(html,'clockData',next));
 console.log(Object.keys(next).length+'편 저장')
}
