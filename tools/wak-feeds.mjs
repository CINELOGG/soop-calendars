// Reuse the standalone page's schedule rules without evaluating HTML, notices or browser code.
import {runInNewContext} from 'node:vm';
import {mkdirSync,writeFileSync} from 'node:fs';
export function calendarRules(html){
 const constants=['unavailable','names','types','states','station','sourceLabel','priority','validDate','ymd','address'];
 const rules=['videoReview','slotKey','uncertainStart','addNoticeSlots','calendarKit'];
 const lines=html.split('\n<script>\n').at(-1).split('\n');
 const code=constants.map(name=>lines.find(line=>line.startsWith('const '+name+'=')));
 for(const name of rules){
  const i=lines.findIndex(line=>line.startsWith('function '+name+'('));
  const j=lines.indexOf('}',i);
  if(i<0||j<i)throw Error(name);
  code.push(lines.slice(i,j+1).join('\n'))
 }
 return runInNewContext(code.join('\n')+'\n;({kit:calendarKit(),names,addNoticeSlots})',{URLSearchParams},{timeout:1000})
}
export function writeFeeds(html,notices,review){
 const {kit,names,addNoticeSlots}=calendarRules(html),rows=[];
 addNoticeSlots(rows,{...notices,ineBreak:null,live:[]},null,review);
 const events=rows.map(kit.item).filter(Boolean);
 mkdirSync('dist/feeds',{recursive:true});
 for(const [i,scope] of kit.scopes.entries()){
  const label='왁타버스 · '+['전체','합방',...names][i];
  for(const minutes of [0,10,30]){
   const body=kit.ics(events.filter(e=>e.scopes.includes(scope)),notices.checked,minutes,label);
   writeFileSync('dist/'+kit.feed(scope,minutes),body)
  }
 }
 console.log('Calendar feeds:',kit.scopes.length*3,'files,',events.length,'official slots.')
}
