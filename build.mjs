// Cloudflare Pages: node build.mjs, output directory dist.
// The GitHub Pages host can redirect without redirecting the Pages deployment.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import {writeFeeds} from './tools/wak-feeds.mjs';
import {publishPlayer} from './tools/wak-player.mjs';
import {eligible} from './tools/wak-timelines.mjs';
import {viewSets} from './tools/wak-clock.mjs';
import evidence from './isegyeidol/wak-quality.js';

const read = file => readFileSync(file, 'utf8');
// A saved block may be spread over several lines.
function data(html, id) {
  return JSON.parse(html.match(new RegExp('<script [^>]*id="' + id + '"[^>]*>(.*?)</script>', 's'))[1]);
}
// Hourly broadcast checks only touch live.json (its waktaverse key). Start each deployment from the newer state.
// A malformed hourly file must not block a schedule update, so keep the embedded state instead.
function withLatestLive(html) {
  try {
    const {liveChecked, live} = JSON.parse(read('live.json')).waktaverse, notices = data(html, 'notices');
    assert.ok(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(liveChecked) && Array.isArray(live));
    if (liveChecked <= notices.liveChecked) return html;
    return html.replace(/(<script [^>]*id="notices"[^>]*>).*?(<\/script>)/s, (_, start, end) =>
      start + JSON.stringify({...notices, liveChecked, live}).replaceAll('<', '\\u003c') + end);
  } catch (error) {
    console.warn('Ignored live.json waktaverse state:', error.message);
    return html;
  }
}
const wak = withLatestLive(read('isegyeidol/index.html')), soop = read('soop.html');
const recent = data(wak, 'vodData');
const archive = JSON.parse(read('isegyeidol/waktaverse-history.json'));
const videos = [...recent, ...archive];
// Check the full dataset before moving older guests into the archive. Kept in sync by wak-stage1.
function validGuests(row,info){
 return Array.isArray(info)&&info.length>=4&&info.length<=6&&info[0]===row[0]&&info[1]===(row[8]||row[2])&&
  info.slice(2,5).every(group=>Array.isArray(group)&&new Set(group).size===group.length&&
   group.every(i=>Number.isInteger(i)&&i>=0&&i<7&&i!==row[0]))&&
  (info.length<6||typeof info[5]==='string')
}
const byId = new Map(videos.map(row=>[row[1],row]));
const guests = data(wak,'guestData');
assert.ok(guests && typeof guests==='object' && !Array.isArray(guests), 'guestData');
for (const [id,info] of Object.entries(guests))
  assert.ok(byId.has(id) && validGuests(byId.get(id),info), 'Invalid guestData for replay '+id);
const corrections = data(wak, 'reviewData');
const withdrawn = status => status === 'private' || status === 'deleted';
function publicRows(rows) {
  return rows.map(row => {
    const out = [...row];
    // Keep the importer schema stable without publishing popularity data.
    out[7] = null;
    const change = corrections.vod[row[1]] || {};
    if (withdrawn(change.status) || withdrawn(corrections.sources['https://vod.sooplive.com/player/' + (change.id || row[1])])) {
      out[3] = out[4] = out[6] = '';
    }
    return out;
  });
}
assert.ok(archive.length && recent.length);
const lastArchiveDay = archive.reduce((day, row) => [day,row[2],row[8] || ''].sort().at(-1), '');
// Keep only the public schedule references needed by a cold collaboration dialog.
// Full titles, metadata and the replay index stay in the separate archive.
const referenced = new Set(data(wak,'notices').entries
  .filter(n=>n.kind==='합방'&&!n.cancelled).flatMap(n=>n.vods||[]).map(String));
for(const line of wak.match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/)[1].trim().split(/\r?\n/)){
  const [event,links='']=line.split('|');
  if(event.split(' ')[2]==='합방')for(const link of links.split(' '))if(/^v\d+$/.test(link))referenced.add(link.slice(1));
}
const archiveLinks = [];
for(const [person,id,posted,title,,locked,,,started] of archive){
  if(!referenced.has(String(id)))continue;
  const change=corrections.vod[id]||{}, day=started||posted;
  if(!title||(change.locked??locked)!==0||withdrawn(change.status)||change.id&&String(change.id)!==String(id)||
     withdrawn(corrections.sources['https://vod.sooplive.com/player/'+id]))continue;
  assert.ok(/^\d+$/.test(id)&&/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isInteger(person)&&person>=0&&person<7);
  archiveLinks.push([String(id),day,person]);
}
// Keep the cold replay index small as the archive grows. Encode consecutive
// numbers as differences, including the calendar's YYYYMMDD integer.
const linkRows=archiveLinks.map(([id,day,member])=>[Number(id),Number(day.replaceAll('-','')),member]).sort((a,b)=>a[0]-b[0]);
const linkDeltas=linkRows.map(([id,day,member],i)=>{
  assert.ok(Number.isSafeInteger(id)&&id>0);
  const [lastId,lastDay]=linkRows[i-1]||[0,0];
  return [id-lastId,day-lastDay,member].join(':')
}).join(',');
// Scenes are only needed once their collaboration is opened. Those of older replays go to one file a year, with the times of the replays.
function moveScenes(html){
  const near = new Set(recent.map(row=>String(row[1]))), clocks = data(html,'clockData'), years = {}, kept = {};
  const rows = viewSets(html).map(([day,title,views,scenes])=>{
    const old = scenes?.length&&!views.some(([,id])=>near.has(id)), year = day.slice(0,4);
    const to = old?(years[year]??={sets:[],clocks:{}}).clocks:kept;
    for(const [,id] of views)if(clocks[id])to[id]=clocks[id];
    if(old)years[year].sets.push([day,title,scenes]);
    return [day,title,views,...(old?[0]:scenes?[scenes]:[])];
  });
  mkdirSync('dist/scenes',{recursive:true});
  for(const [year,scenes] of Object.entries(years))writeFileSync('dist/scenes/'+year+'.json',JSON.stringify(scenes));
  const text = value=>JSON.stringify(value).replaceAll('<','\\u003c');
  return html.replace(/(const viewSets=\[\n)[\s\S]*?(\n\];)/,(_,a,z)=>a+rows.map(text).join(',\n')+z)
    .replace(/(<script [^>]*id="clockData">).*?(<\/script>)/s,(_,a,z)=>a+text(kept)+z);
}
// Timelines, scenes and guests of replays in the archive are only shown together with them, so they travel in its last column.
// An entry that no longer fits its replay was never shown and is left out.
const details = {};
// Capture only candidate song segments from the already validated player files.
// The actual classification runs in the same browser function for all sources.
const songChapters={};
function collectSongs(id,[person,posted,length,source,normal]){
  const points=normal.filter(([,name])=>/노래|래뱅|흥얼뱅|싱크룸|걍불러|어쿠스틱쇼|밴드세션|뮤지컬성악|데뷔곡불러/.test(name.replace(/\s+/g,'')));
  if(points.length)songChapters[id]=[person,posted,length,source,points,[]];
}
function moveDetails(html){
  const old = new Map(archive.map(row=>[row[1],row])), lives = data(html,'notices').live.map(l=>l.date).sort();
  const shown = id=>!withdrawn(corrections.vod[id]?.status)&&!withdrawn(corrections.sources['https://vod.sooplive.com/player/'+id]);
  const split = (rows,key,slim,stay=()=>false)=>Object.fromEntries(Object.entries(rows).filter(([id,row])=>{
    if(!old.has(id)||stay(row))return true;
    const video=old.get(id).slice(), length=corrections.vod[id]?.length;
    if(length)video[4]=length;
    const value=shown(id)&&slim(row,video);
    if(value){
      (details[id]??={})[key]=value;
      if(length&&key!=='g')details[id].l=length;
    }
    return false
  }));
  const text = value=>JSON.stringify(value).replaceAll('<','\\u003c');
  const block = (id,key,slim,stay)=>{html=html.replace(new RegExp('(<script [^>]*id="'+id+'"[^>]*>).*?(</script>)','s'),(_,a,z)=>a+text(split(data(html,id),key,slim,stay))+z)};
  const songs=split(songChapters,'s',row=>row);
  html=html.replace('<script type="application/json" id="songData">{}</script>',
    ()=>'<script type="application/json" id="songData">'+text(songs)+'</script>');
  block('jointSongData','j',(row,v)=>[0,2,4].every((k,i)=>row[i]===v[k])&&row[3]);
  block('bestData','b',(row,video)=>row[0]===video[4]&&row.slice(1));
  // An ended broadcast looks up the guests of its own day before the archive arrives.
  block('guestData','g',row=>row,row=>lives.length&&row[1]>=lives[0]);
  const chapters = /const replayChapters=(\{[\s\S]*?\n\});/;
  assert.ok(chapters.test(html));
  html = html.replace(chapters,(_,rows)=>'const replayChapters='+text(split(JSON.parse(rows),'c',(row,video)=>[0,2,4].every((k,i)=>row[i]===video[k])&&row[3].map(point=>point.slice(0,2))))+';');
  return html.replace(/(id="playerData" data-ids=")([^"]*)/,(_,a,ids)=>a+ids.split(',').filter(id=>{
    if(!old.has(id))return true;
    if(shown(id))(details[id]??={}).p=1;
    return false
  }).join(','));
}
// The members' pictures stay in the page. As separate files they broke on phones that opened the site during a deployment.
// Keep documentation in source, omit stand-alone JS comments from the shipped app.
function compactScript(page){
  return page.replace(/<script(?: data-[\w-]+)?>\n[\s\S]*?<\/script>/g,script=>{
    const code=script.replace(/^[ \t]*\/\/[^\n]*\n/gm,'');
    // Preserve whitespace inside template literals and continued strings.
    return /\x60|\\\r?\n/.test(code)?code:code.replace(/^[ \t]+/gm,'');
  });
}
const published = moveDetails(publishPlayer(moveScenes(wak),archive,'dist',collectSongs)).replace(/(<script [^>]*id="vodData")>.*?(<\/script>)/s, (_, tag, end) =>
  tag + ' data-archive-details="1" data-archive-deltas="' + linkDeltas + '" data-archive-count="' + archive.length + '" data-archive-before="' + lastArchiveDay + '">' +
  JSON.stringify(publicRows(recent)).replaceAll('<', '\\u003c') + end);

assert.equal(new Set(videos.map(row => row[1])).size, videos.length);
assert.ok(videos.length >= 4394 && Array.isArray(data(wak,'notices').entries));
const history = JSON.parse(gunzipSync(Buffer.from(read('soop-history.txt'), 'base64')));
const summary = data(soop, 'past');
let position = 0;
for (const [date, codes] of summary.days) {
  for (const ch of codes) {
    const row = history[position++];
    const [category, pick, parts] = summary.codes[ch.charCodeAt(0)-65];
    assert.deepEqual([date, summary.cats[category], pick, parts], [row.date, row.category, row.pick, row.parts?.length || 0]);
  }
}
assert.equal(position, history.length);
const all = [...data(soop,'replays'), ...history];
assert.equal(new Set(all.map(row => String(row.id))).size, all.length);
const {popular, cinety} = JSON.parse(read('live.json')), now = {popular, cinety};
assert.ok(Array.isArray(now.popular.items) && Array.isArray(now.cinety.items));
mkdirSync('dist',{recursive:true});
writeFeeds(wak,data(wak,'notices'),corrections);
writeFileSync('dist/waktaverse-history.json', JSON.stringify(publicRows(archive)));
writeFileSync('dist/waktaverse-archive.json', JSON.stringify({columns:Array.from({length:10},(_,i)=>publicRows(archive).map(row=>(i===9?details[row[1]]:row[i])??null))}));
// Let Pages return 404 on unknown paths instead of serving the calendar shell.
copyFileSync('isegyeidol/404.html','dist/404.html');
copyFileSync('soop-history.txt','dist/soop-history.txt');
// A fallback for the newer copy on GitHub Pages, which is updated between deployments.
assert.ok(JSON.parse(read('isegyeidol/waktaverse-posts.json')).posts.every(p=>Number.isInteger(p[0])&&p[0]>=0&&p[0]<7&&/^\d+$/.test(p[1])&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(p[2])&&p[3]));
copyFileSync('isegyeidol/waktaverse-posts.json','dist/waktaverse-posts.json');
// Production reads the public snapshot from GitHub Pages, independently of HTML deployments.
const preview=process.env.GOMEM_PREVIEW==='1'||process.env.CF_PAGES_BRANCH==='wak-gomem-opt-in';
const gomemEnabled=process.env.GOMEM_DISABLED!=='1';
const roster=JSON.parse(read('isegyeidol/gomem.json')).map(({id,name,group})=>({id,name,group}));
assert.equal(new Set(roster.map(m=>m.id)).size,36);
const feedURL=preview?'./gomem-calendar.json':'https://cinelogg.github.io/soop-calendars/isegyeidol/gomem-calendar.json';
if(gomemEnabled&&preview)copyFileSync('isegyeidol/gomem-preview.json','dist/gomem-calendar.json');
else rmSync('dist/gomem-calendar.json',{force:true});
const gmScript=read('isegyeidol/wak-gomem-ui.js')
 .replace('const builtRoster=null;',()=> 'const builtRoster='+JSON.stringify(roster)+';')
 .replace("const feedURL='./gomem-calendar.json';",()=> 'const feedURL='+JSON.stringify(feedURL)+';');
assert.ok(!gmScript.includes('const builtRoster=null;')&&gmScript.includes('const feedURL='+JSON.stringify(feedURL)+';'));
const gmVersion=createHash('sha256').update(gmScript).digest('hex').slice(0,12);
// A separate path lets the picker recover from a missing or stale JS response.
for(const path of ['dist/wak-gomem-ui.js','dist/gomem-picker.js']){
 if(gomemEnabled)writeFileSync(path,gmScript);
 else rmSync(path,{force:true});
}
// Serve the actual form from its trusted origin. Never redirect the old /report back.
const formRedirect = `<script data-wak-report>
if(location.origin==='https://wakcalendar.kr'){
  location.replace('https://soop-calendars.pages.dev/report'+location.search+location.hash);
}
</script>`;
// One version for the optional library UI and the calendar pointing to it.
const features=['kit','plans','moments','discovery','quality'];
// A partial document can run deferred scripts before the retry navigation commits.
const bundle="if(!document.getElementById('wakBoot')){\n"+read('isegyeidol/visitors.js')+";\n"+features.map(f=>read('isegyeidol/wak-'+f+'.js')).join(';\n')+"\n}";
const featureCSS=read('isegyeidol/wak-kit.css'),quality=read('isegyeidol/wak-quality.js');
const revision=createHash('sha256').update(bundle).update(featureCSS).digest('hex').slice(0,16);
writeFileSync('dist/wak-library.js',bundle);
copyFileSync('isegyeidol/wak-boards.mjs','dist/wak-boards.mjs');
copyFileSync('isegyeidol/traffic.json','dist/traffic.json');
function enableRecovery(){
  if(window.top!==window||!window.isSecureContext||!('serviceWorker' in navigator))return;
  const install=async left=>{
    try{await navigator.serviceWorker.register('/wak-loading.js',{updateViaCache:'none'})}
    catch{if(left&&navigator.onLine)setTimeout(()=>install(left-1),500+Math.random()*400)}
  };
  install(2);
}
const recoveryCode=';('+enableRecovery.toString()+')();\n';
writeFileSync('dist/visit-settings.html',read('isegyeidol/visit-settings.html').replace('<script>',()=>'<script>'+recoveryCode));
const statsClient=recoveryCode+read('isegyeidol/admin-stats.js').replace(/\r\n/g,'\n');
const statsHash=createHash('sha256').update(statsClient).digest('base64');
writeFileSync('dist/admin.html',read('isegyeidol/admin.html').replace('<script src="/admin-stats.js" defer></script>',()=>'<script>'+statsClient+'</script>'));
writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/visit','/stats-data','/game-event'],exclude:[]}));
rmSync('dist/wak-library.css',{force:true});
// Old shared URLs can render before the deferred bundle. Suppress reviewed mismatches on first paint too.
const holdKeys=[...evidence.held,...evidence.readings.filter(([id,s])=>evidence.hold(id,s)).map(([id,s])=>id+':'+s)];
assert.ok(holdKeys.every(k=>/^\d+:\d+$/.test(k)));
writeFileSync('dist/wak-quality.js',quality);
// Lookups can outlive a replay. Publish only eligible IDs and durations, never report data.
const publicLengths=Object.fromEntries(eligible(wak,archive).map(([,id,,,length])=>[id,length]));
writeFileSync('dist/wak-public-lengths.json',JSON.stringify(publicLengths));
const libraryBoot=`<style>${featureCSS}
html.wk-protect :is(#content .viewScenes,#content .viewNow,.vodChapters,.nativeTimes,#bestRows .bestPlay,.wk-scout){visibility:hidden}</style>
<script data-library-boot>window.WakQuality={hold:(id,t)=>${JSON.stringify(holdKeys)}.includes(id+":"+t)};try{if(JSON.parse(localStorage.getItem("wak.library.v1"))?.discovery?.hide)document.documentElement.classList.add('wk-protect')}catch{}</script>
<script defer src="./wak-library.js?v=${revision}"></script>`;
writeFileSync('dist/report.html',read('isegyeidol/report.html').replace('</head>',formRedirect+'<script defer src="./wak-quality.js?v='+revision+'"></script></head>'));
const domainScript = read('isegyeidol/wak-domain.js');
const domainTag = createHash('sha256').update(domainScript).digest('hex').slice(0,12);
writeFileSync('dist/wak-domain.js',domainScript);
// The live host and SSL are verified at rollout. Decide before the calendar can
// consume the shared URL. Only request the backup notice for returning visitors.
const domainBoot = `<script data-wak-switch>
if(location.origin==='https://soop-calendars.pages.dev'&&window.top===window&&
  ['/', '/index.html'].includes(location.pathname)&&new URLSearchParams(location.search).get('stay')!=='1'){
  let stay=true;
  try{stay=['wak.library.v1','wak.watch.v1','wak.calendar.v1.saved','wak.series.pins.v1','wak.alerts.v1','wak.display.v1','wak.view.v1']
    .some(k=>localStorage.getItem(k)!==null)}catch{}
  if(stay){
    const s=document.createElement('script');s.src='/wak-domain.js?v=${domainTag}';document.head.append(s)
  }else if(navigator.onLine!==false)location.replace('https://wakcalendar.kr/'+location.search+location.hash)
}
</script>`;
// The web build alone gets a startup screen. Keep the standalone file and
// GitHub fallback independent of the network worker.
const icon = wak.match(/<link rel="icon"[^>]* href="(data:image\/svg\+xml,[^"]+)"/)?.[1];
const dots = wak.match(/const colors=\[([^\]]+)\]/)?.[1].match(/#[a-f0-9]{6}/gi)?.slice(0,7);
assert.ok(icon && dots?.length === 7, 'Check calendar branding for the startup screen');
// Installable web surface. The standalone HTML keeps its embedded favicon.
const manifest=JSON.parse(read('isegyeidol/manifest.webmanifest'));
mkdirSync('dist/icons',{recursive:true});
for(const [size,maskable] of [[180,false],[192,false],[512,false],[512,true]]){
 const file='icons/wak-'+(maskable?'maskable-':'')+size+'.png',png=readFileSync('isegyeidol/'+file);
 assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
 if(size!==180)assert.ok(manifest.icons.some(i=>i.src==='/'+file&&i.sizes===size+'x'+size&&(i.purpose||'any')===(maskable?'maskable':'any')));
 writeFileSync('dist/'+file,png)
}
writeFileSync('dist/manifest.webmanifest',JSON.stringify(manifest));
const installLinks='<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icons/wak-180.png">';
const bootStyle = `<style>
#wakBoot{position:fixed;inset:0;z-index:2147483646;display:flex;overflow:auto;box-sizing:border-box;padding:24px 16px;
 background:radial-gradient(ellipse at top left,#dbf6ef,transparent 62%),radial-gradient(ellipse at bottom right,#f6e3fa,transparent 62%),#edf7ff;
 color:#19364b;text-align:center;font:16px/1.55 system-ui,sans-serif;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere}
#wakBoot~main{visibility:hidden}
#wakBoot section{box-sizing:border-box;width:min(100%,360px);margin:auto;background:white;border:1px solid #d4e5f3;
 border-radius:26px;padding:32px 20px 26px;box-shadow:0 10px 34px #19456c0d}
#wakBoot img{display:block;margin:auto;border-radius:14px}
#wakBoot h1{font-size:21px;line-height:1.4;margin:14px 0 0;color:#17364b}
#wakBoot p{font-size:15px;color:#486376;margin:6px 0 0}
#wakBoot i{display:inline-block;margin:0 4px;width:10px;height:10px;border-radius:50%;box-shadow:none}
#wakBoot .wakDots{margin:22px 0 0;line-height:1}
#wakBoot .wakActions{margin-top:22px;display:grid;gap:9px}
#wakBoot a,#wakBoot button{display:block;padding:12px 8px;border-radius:13px;text-decoration:none;background:#e7f5ff;
 color:#005e88;border:0;font:600 15px/1.4 system-ui,sans-serif;letter-spacing:inherit;cursor:pointer}
#wakBoot button{background:#006d9f;color:white}
#wakBoot a:focus-visible,#wakBoot button:focus-visible{outline:3px solid #6638ba;outline-offset:2px}
#wakBoot.waiting .wakActions{animation:wakReveal 2.5s step-end both}
@keyframes wakReveal{from{visibility:hidden;height:0;margin-top:0;overflow:hidden}to{visibility:visible;height:auto;margin-top:22px}}
@media(prefers-reduced-motion:no-preference){#wakBoot.waiting i{animation:wakLift 1.4s ease-in-out infinite}}
@keyframes wakLift{0%,40%,100%{transform:translateY(0)}20%{transform:translateY(-6px)}}
</style>`;
function screen(failed) {
  return `<div id="wakBoot" class="${failed?'failed':'waiting'}"><section>
<img alt="" width="56" height="56" src="${icon}">
<h1>왁타버스 캘린더</h1>
<p role="status">${failed?'캘린더에 연결할 수 없어요.':'오늘의 일정을 불러오고 있어요.'}</p>
<div class="wakDots" aria-hidden="true">${dots.map((c,i)=>`<i style="background:${c};animation-delay:${i*90}ms"></i>`).join('')}</div>
<div class="wakActions"><p>${failed?'인터넷 연결을 확인하고 다시 시도해 주세요.':'로딩이 계속되면 대체 주소로 열어 보세요.'}</p>
<button type="button" onclick="const u=new window.URL(location.href);u.searchParams.set('wakRetry',Date.now());location.replace(u.href)">다시 시도</button>
<a id="wakBackup" href="https://cinelogg.github.io/soop-calendars/isegyeidol/?stay=1" referrerpolicy="no-referrer">대체 주소로 열기</a>
<a href="${failed?'https://cinelogg.github.io/soop-calendars/isegyeidol/':'/'}report.html#kind=loading" referrerpolicy="no-referrer">로딩 오류 제보</a></div></section>
<script data-boot>
(()=>{
 const boot=document.getElementById('wakBoot');
 // A partial response or an early script error can leave the overlay behind.
 // Retry a finished parse once with a fresh URL, never loop or retry a 503.
 let handled=false;
 function recover(){
   if(handled||!boot.isConnected||boot.className!=='waiting')return;
   handled=true;
   if(!new URLSearchParams(location.search).has('wakRetry')&&navigator.onLine){
     boot.querySelector('button').click();
   }else{
     boot.querySelector('[role=status]').textContent='일정을 열지 못했어요.';
     boot.className='failed';
   }
 }
 if(boot.className==='waiting'){
   document.addEventListener('readystatechange',recover,{once:true});
   // A stalled body may never reach interactive. Spread one retry across a six-second window.
   setTimeout(()=>{
     if(document.hidden||document.readyState!=='loading'||!boot.isConnected)return;
     if(navigator.serviceWorker?.controller)recover();
     else boot.querySelector('[role=status]').textContent='연결이 늦어지고 있어요. 대체 주소에서도 일정을 볼 수 있어요.';
   },18000+Math.random()*6000);
 }
 const backup=document.getElementById('wakBackup');
 // Prefer the static Pages mirror. Its own rescue link still points to GitHub Pages.
 if(location.hostname==='wakcalendar.kr')backup.href='https://soop-calendars.pages.dev/?stay=1';
 const params=new URLSearchParams(location.hash.slice(1));
 if(/^20\\d\\d-\\d\\d-\\d\\d$/.test(params.get('day'))){
   const share=new URLSearchParams();
   for(const key of ['day','event','video'])if(params.has(key))share.set(key,params.get(key));
   backup.hash=share.toString();
 }
})();
</script></div>`;
}
// Only same-origin, idempotent reads. Never store responses or intercept writes.
function installFallback(failurePage) {
  self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
  self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
  const calendar=['/','/index.html'];
  const documents=[...calendar,'/admin','/admin.html','/visit-settings','/visit-settings.html'];
  const assets=['/wak-library.js','/wak-domain.js','/wak-boards.mjs','/wak-quality.js',
    '/page.txt','/waktaverse-posts.json','/waktaverse-history.json','/waktaverse-archive.json',
    '/wak-public-lengths.json','/traffic.json'];
  self.addEventListener('fetch',event=>{
    const req=event.request,url=new URL(req.url),path=url.pathname;
    if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('range'))return;
    const navigation=req.mode==='navigate'&&req.destination==='document'&&documents.includes(path);
    if(!navigation && !assets.includes(path))return;
    event.respondWith((async()=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),15000);
      try{
        for(const wait of [0,180,750]){
          if(wait)await new Promise(resolve=>setTimeout(resolve,wait+Math.random()*140));
          if(controller.signal.aborted)break;
          try{
            const opts={signal:controller.signal};
            if(navigation||wait)opts.cache='no-cache';
            const res=await fetch(req,opts);
            if([502,503,504].includes(res.status)&&wait!==750){
              res.body?.cancel().catch(()=>{});
              continue;
            }
            if(res.status===200){
              // Headers can arrive before a stream reset. Validate the entire
              // download but return the original response, preserving CSP and URL.
              if(navigation&&calendar.includes(path)&&!res.redirected&&!res.headers.get('cf-mitigated')){
                const html=await res.clone().text();
                if(!html.trimEnd().endsWith('</html>')||!html.includes('id="syncData"'))continue;
              }else await res.clone().arrayBuffer();
            }
            if(res.status===503&&navigation)break;
            return res;
          }catch{ /* Connection failure or a truncated body. */ }
        }
      }finally{clearTimeout(timer)}
      const message='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>연결 확인</title><h1>연결이 끊겼습니다</h1><p>네트워크를 확인한 뒤 다시 열어 주세요.</p><a href="'+path+'">다시 열기</a></html>';
      return new Response(navigation?(calendar.includes(path)?failurePage:message):null,{
        status:503,headers:{'Content-Type':navigation?'text/html; charset=utf-8':'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
      });
    })());
  });
}
const failurePage = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>연결 확인 · 왁타버스 캘린더</title>
${bootStyle}</head><body style="margin:0">${screen(true)}</body></html>`;
writeFileSync('dist/wak-loading.js', `(${installFallback})(${JSON.stringify(failurePage)});\n`);
function addStartup(html) {
  assert.ok(html.includes('</head><body><main>') && html.includes('\nbindNavigation();\n'));
  return html.replace('</head><body><main>',()=>installLinks+bootStyle+'</head><body>'+screen(false)+'<main>')
    .replace('\nbindNavigation();\n',`
document.getElementById('wakBoot')?.remove?.();
if(new URLSearchParams(location.search).has('wakRetry')){
  const url=new URL(location.href);
  url.searchParams.delete('wakRetry');
  try{window.history.replaceState(null,'',url.href)}catch{}
}
bindNavigation();
${recoveryCode}
`);
}

// Share only public feeds across tabs. No stored user settings or viewing history.
async function publicFeed(url, options) {
  if(url.endsWith('/waktaverse-posts.json'))return (await import('./wak-boards.mjs?v=1')).boardFeed(url,options);
  if (!url.startsWith('https://cinelogg.github.io/')) return fetch(url,options);
  async function read(){
    let cache;
    try {
      cache=await caches.open('wak-feeds-v1');
      const hit=await cache.match(url);
      const age=Date.now()-Number(hit?.headers.get('x-wak-time'));
      if(hit && age>=0 && age<270000)return hit;
    } catch {}
    const res=await fetch(url,options);
    if(cache && res.ok)try {
      const body=await res.clone().text(), data=JSON.parse(body);
      if((url.endsWith('/live.json') && Array.isArray(data.waktaverse?.live) && data.waktaverse.liveChecked) ||
         (url.endsWith('/waktaverse-posts.json') && Array.isArray(data.posts) && data.posts.length)){
        await cache.put(url,new Response(body,{headers:{'content-type':'application/json','x-wak-time':String(Date.now())}}));
      }
    } catch {}
    return res;
  }
  try {
    if(navigator.locks)return navigator.locks.request('wak:'+url,read);
  } catch {}
  return read();
}

function reduceTraffic(html){
  // Keep both independent feeds live between deployments. Large archive retries
  // use the other Pages hostname, never the full GitHub source archive.
  const start=html.indexOf('async function refreshLive()');
  assert.ok(start>0);
  const lead=html.slice(0,start).replace(/const url=backup\?'https:\/\/cinelogg\.github\.io\/soop-calendars\/isegyeidol\/'.*?;|const url=\(backup\?'https:\/\/cinelogg\.github\.io\/soop-calendars\/':'.\/'\)\+file;/g,
    "const url=backup?(location.hostname==='wakcalendar.kr'?'https://soop-calendars.pages.dev/':'https://wakcalendar.kr/')+file:'./'+file;");
  const tail=html.slice(start)
    .replace("fetch('https://cinelogg.github.io/soop-calendars/live.json'", "publicFeed('https://cinelogg.github.io/soop-calendars/live.json'")
    .replace(/(async function refreshPosts\(\)[\s\S]*?)await fetch\(url,/, '$1await publicFeed(url,');
  assert.ok(tail.includes("publicFeed('https://cinelogg.github.io/"));
  return lead+publicFeed.toString()+'\n'+tail;
}

for(const [name,page] of [['index.html',published],['soop.html',soop]]) {
  let output = page.replace(/<script id="github-redirect">[\s\S]*?<\/script>/, '');
  output=reduceTraffic(output);
  if(name==='index.html'){
    if(gomemEnabled){
      output=output.replace('./wak-gomem-ui.js?v=2&backup=1','./gomem-picker.js?v='+gmVersion)
        .replace('./wak-gomem-ui.js?v=2','./wak-gomem-ui.js?v='+gmVersion);
      assert.ok(output.includes('./gomem-picker.js?v='+gmVersion)&&output.includes('./wak-gomem-ui.js?v='+gmVersion));
    }
    else output=output.replace('id="gomemOpen"','id="gomemOpen" hidden')
      .replace(/<button (?:id|data-go)="gomemQuick"[^>]*>.*?<\/button>/g,'')
      .replace(/let gomem=\{counts:[\s\S]*?\n\}(?=\s*function dayLists\()/,
        "const gomem={counts:()=>({label:'',html:''}),agenda:()=>''};");
    // Keep the initial page within its size budget. Strip standalone CSS comments and indentation in the web build only.
    output=output.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g,style=>style.replace(/^[ \t]+/gm,'').replace(/^[ \t]*\/\*[^*\r\n]*\*\/[ \t]*\r?\n/gm,''));
    // Keep the existing secondary archive on both production domains.
    output=output.replace("location.hostname==='soop-calendars.pages.dev'",
      "['soop-calendars.pages.dev','wakcalendar.kr'].includes(location.hostname)");
    output=compactScript(addStartup(output).replace('</title>',()=>'</title>'+domainBoot+libraryBoot));
    const version=createHash('sha256').update(output).digest('hex').slice(0,16),tag=' id="syncData"';
    assert.equal(output.split(tag).length,2);
    output=output.replace(tag,tag+' data-page="'+version+'"');
    writeFileSync('dist/page.txt',version);
  }
  if(name==='soop.html')output=output.replace(/(<script id="liveNow" type="application\/json">).*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(now).replace(/</g,'\\u003c')+b);
  writeFileSync('dist/'+name,output);
}
writeFileSync('dist/_headers','/traffic.json\n  Cache-Control: public, max-age=30\n  Access-Control-Allow-Origin: *\n/wak-boards.mjs\n  Content-Type: text/javascript; charset=utf-8\n/waktaverse-posts.json\n  Cache-Control: public, max-age=300\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/wak-loading.js\n  Cache-Control: no-cache\n/manifest.webmanifest\n  Content-Type: application/manifest+json\n/feeds/*\n  Content-Type: text/calendar; charset=utf-8\n  Cache-Control: no-cache, must-revalidate\n/chapters/*\n  Cache-Control: no-cache\n/scenes/*\n  Cache-Control: no-cache\n/soop-history.txt\n  Cache-Control: public, max-age=86400\n/wak-public-lengths.json\n  Cache-Control: no-cache\n/waktaverse-history.json\n  Cache-Control: no-cache\n/waktaverse-archive.json\n  Cache-Control: no-cache\n');
console.log('Checked', videos.length, 'Waktaverse videos,', all.length, 'SOOP broadcasts.');

const statsHeaders=['Cache-Control: private, no-store','X-Robots-Tag: noindex, nofollow','Referrer-Policy: no-referrer','X-Frame-Options: DENY',"Content-Security-Policy: default-src 'none'; script-src 'sha256-"+statsHash+"'; style-src 'unsafe-inline'; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"];
const headerPath='dist/_headers';
writeFileSync(headerPath,read(headerPath)+['/admin','/admin.html'].map(p=>p+'\n  '+statsHeaders.join('\n  ')+'\n').join(''));
