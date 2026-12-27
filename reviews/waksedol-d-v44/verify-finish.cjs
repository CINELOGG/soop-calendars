'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const noop=()=>{},nodes={},lines=[],ready=Promise.resolve();
function element(){
 return {style:{setProperty:noop},dataset:{},children:[],firstElementChild:{style:{}},
  append(el){this.children.push(el)},classList:{toggle:noop,add:noop,remove:noop},
  addEventListener:noop,setAttribute:noop,querySelector:element,insertBefore:noop,
  blur:noop,focus(opts){assert.equal(this.tabIndex,-1);assert.ok(opts.preventScroll);env.document.activeElement=this},
  showModal(){this.open=true;env.document.activeElement=null},close(){this.open=false}}
}
const $=id=>nodes[id]??=element();
$('startLights').children=Array.from({length:5},element);
let drawn;
const env={$,window:element(),document:{addEventListener:noop,createElement:element,documentElement:element()},
 performance:{now:()=>0},requestAnimationFrame:noop,thumbnail:noop,draw:view=>{drawn=view},
 hoodReady:ready,hoodArt:[],expressionsReady:ready,reactionReady:ready,
 raceSound:{impact:noop,unlock:noop,engine:noop,event:noop,stop:noop,tone:noop,result:(id,line)=>lines.push(line)}};
// Start one simulation step before the incident, then let the actual game loop handle it.
const game=vm.runInNewContext(['engine','quips','play'].map(read).join('\n')+`
 ;({loop,start,mine,emptyRuns,kartLines,jingExitLine,secondLine,resultUrl,resultCaption,songs,
   get state(){return state},get p(){return p},get deadline(){return resultsAt},
   setup(track,id,offset,fuel,used,win){
    menu();changeTrack(track);pick(id);start();state='run';clock=0;
    const d=win?4999.95:2784;
    Object.assign(p,{d,x:road(d)+offset,hp:fuel,uses:used,outSign:used?-Math.sign(offset):0,pts:84094,elapsed:65.6})
   }
 })`,env);
const dlg=$('dialog');
const picker=$('songPick'),playLink=$('songPlay');
assert.match(fs.readFileSync('dist/index.html','utf8'),/<a id="songPlay" target="_blank" rel="noopener noreferrer">/);
assert.equal(picker.value,game.songs[0][1]);
for(const [name,id] of game.songs){
 assert.ok(picker.innerHTML.includes('value="'+id+'">'+name+'</option>'));
 picker.value=id;picker.onchange();
 assert.equal(playLink.href,'https://www.youtube.com/watch?v='+id);
 assert.ok(playLink.title.startsWith(name));
 assert.equal(game.state,'menu')
}
picker.value='bad-id';picker.onchange();
assert.equal(picker.value,game.songs[0][1]);
assert.equal(playLink.href,'https://www.youtube.com/watch?v='+game.songs[0][1]);
console.log('PASS lobby selection, external play destinations for all 7 songs, invalid selection fallback');
function check(map,id,reason,offset=0,used=0){
 const fuel=reason==='연료 소진',win=reason==='완주';
 game.setup(map,id,offset,fuel?1e-7:50,used,win);
 const s=game.mine()[id],prev={...s},n=lines.length;
 game.loop(10);
 assert.equal(game.p.reason,reason);
 assert.equal(game.state,win?'arrival':'out');
 assert.equal(game.p.uses,used);
 assert.equal($('skipHit').hidden,true);
 game.loop(240);
 assert.equal(dlg.open,false);
 if(!win)assert.ok(drawn.incident&&!drawn.rescued&&drawn.rollTime>0);
 game.loop(game.deadline+300); // A late frame must still settle the kart under the sheet.
 game.loop(game.deadline+1200);
 assert.equal(game.state,'end');assert.ok(dlg.open&&$('race').hidden);
 assert.equal(env.document.activeElement,$('sheet'));
 if(win){
  assert.equal(dlg.dataset.wreck,'arrived');assert.ok(!drawn.incident)
 }else{
  assert.ok(drawn.incident&&!drawn.rescued&&drawn.rollTime>=.85);
  assert.equal(Math.abs(drawn.outSign),1);
  if(offset)assert.equal(drawn.outSign,Math.sign(offset));
  assert.equal(dlg.dataset.wreck,drawn.outSign<0?'left':'right')
 }
 assert.equal(s.runs,prev.runs+1);assert.equal(s.used-prev.used,used);
 assert.equal(s.total-prev.total,Math.floor(game.p.pts));
 assert.equal(game.emptyRuns(s)-game.emptyRuns(prev),+fuel);
 assert.equal(s.off-prev.off,Number(!win&&!fuel));
 assert.equal((s.wins||0)-(prev.wins||0),+win);
 assert.equal(lines.length,n+1);
 if(fuel){
  assert.equal(game.p.hp,0);assert.equal(game.p.pts,84094);
  assert.match($('sheet').innerHTML,/연료 소진/);
  assert.match($('sheet').innerHTML,/84,094/);assert.match($('sheet').innerHTML,/2,784 m/);
  assert.ok(game.kartLines[id].includes(lines[n]))
 }
 game.start();
 assert.ok(!dlg.open&&!dlg.dataset.wreck&&!$('race').hidden);
 assert.equal(game.p.d,0);assert.equal(game.p.uses,0);assert.equal(game.state,'count')
}
for(const map of ['stadium','ironforge']){
 for(let id=0;id<7;id++)check(map,id,'연료 소진');
 check(map,0,'연료 소진',-40); // Even an edge crossing on empty must not trigger Skip Eye.
 check(map,0,'연료 소진',1,1);
 for(const dir of [-1,1])check(map,0,'코스 이탈',dir*40,1)
}
// Choose the last available line at the actual palace finish, then repeat the run.
env.Math=Object.create(Math);
env.Math.random=()=>0.99999;
check('ironforge',2,'완주');
assert.equal(lines.at(-1),game.jingExitLine);
assert.match($('sheet').innerHTML,/왕궁 도착!/);
assert.ok($('sheet').innerHTML.includes(game.jingExitLine));
check('ironforge',2,'완주');
assert.notEqual(lines.at(-1),game.jingExitLine);
check('ironforge',2,'연료 소진');
assert.notEqual(lines.at(-1),game.jingExitLine);
delete env.Math;
console.log('PASS Jingburger bread line at 5 km, result voice request, no repeat on next finish or fuel loss');
check('stadium',2,'코스 이탈',-40);
assert.equal(lines.at(-1),game.jingExitLine);
assert.equal(game.jingExitLine,'앙! 거기 너? 너? 가서 빵 사 와!');
assert.equal(game.resultCaption(2,game.jingExitLine),game.jingExitLine);
assert.ok($('sheet').innerHTML.includes(game.jingExitLine));
assert.equal(game.resultUrl(2,game.jingExitLine),'');
const expectedPosts=new Map([
 ['와우는 롤이나 배그 처럼 언제든 꺼내먹을 수 있는 하나의 컨텐츠',214122501],
 ['와우를 안 해 보셨으면 MMO RPG를 해보신게 아닙니다',211178831],
 ['와우는 처음 하시는 분들이 하기 좋은 라이트한 RPG 입니다.',211178831]
]);
let count=0,linked=0,posts=0;
for(const [id,group] of game.kartLines.entries()){
 const choices=[...group];
 if(id===2)choices.push(game.jingExitLine);
 if(id===5)choices.push(game.secondLine);
 for(const line of choices){
  count++;
  const url=game.resultUrl(id,line),caption=game.resultCaption(id,line);
  assert.ok(caption.includes(line));
  if(!url){assert.equal(caption,line);continue}
  linked++;
  if(id===0&&expectedPosts.has(line)){
   posts++;
   assert.equal(url,'https://www.sooplive.com/station/ecvhao/post/'+expectedPosts.get(line));
   assert.ok(caption.includes('<b>SOOP 원문 ↗</b>'));
   for(let other=1;other<7;other++)assert.equal(game.resultUrl(other,line),'')
  }else{
   assert.equal(new URL(url).hostname,'vod.sooplive.com');
   assert.ok(caption.includes('<b>SOOP ↗</b>'))
  }
  assert.ok(caption.includes('href="'+url+'"'));
  assert.ok(caption.includes('target="_blank" rel="noopener noreferrer"'));
  assert.equal(game.resultUrl((id+1)%7,line),'')
 }
}
assert.equal(count,51);assert.equal(posts,3);assert.equal(linked-posts,30);
assert.equal(new Set(game.songs.map(pair=>pair[1])).size,7);
console.log('PASS 51 captions, 30 SOOP clips, 3 WAK post links, 7 external music links');
console.log('PASS both maps: fuel and exit rolls, settled results, score, lines, counters, restart and upright arrival');
