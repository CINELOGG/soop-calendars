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
 ;({loop,start,mine,emptyRuns,kartLines,
   get state(){return state},get p(){return p},get deadline(){return resultsAt},
   setup(track,id,offset,fuel,used,win){
    menu();changeTrack(track);pick(id);start();state='run';clock=0;
    const d=win?4999.95:2704;
    Object.assign(p,{d,x:road(d)+offset,hp:fuel,uses:used,outSign:used?-Math.sign(offset):0,pts:73000,elapsed:61.6})
   }
 })`,env);
const dlg=$('dialog');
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
  assert.equal(game.p.hp,0);assert.equal(game.p.pts,73000);
  assert.match($('sheet').innerHTML,/연료 소진/);
  assert.match($('sheet').innerHTML,/73,000/);assert.match($('sheet').innerHTML,/2,704 m/);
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
check('ironforge',2,'완주');
console.log('PASS both maps: fuel and exit rolls, settled results, score, lines, counters, restart and upright arrival');
