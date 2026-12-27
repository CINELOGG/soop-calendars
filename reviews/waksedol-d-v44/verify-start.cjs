'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=n=>fs.readFileSync('dist/'+n,'utf8');
const markup=read('index.html').match(/<div id="startLights".*?<\/div>/)[0];
const mockNode=()=>({style:{},setAttribute(k,v){this[k]=v},classList:{toggle(k,v){this[k]=v}}});
const nodes={startLights:{children:[...markup.matchAll(/<i>/g)].map(mockNode)}};
assert.equal(nodes.startLights.children.length,5);
const $=id=>nodes[id]??=mockNode();
let ms=0;
const sounds=[],noop=()=>{};
const env=vm.createContext({$,performance:{now:()=>ms},requestAnimationFrame:noop,
 clearImpact:noop,hide:noop,resetInput:noop,selected:()=>2,unlock:noop,hud:noop,draw:noop,
 raceSound:{event(type){
  const lamps=nodes.startLights.children.map(e=>+!!e.classList.lit).join('');
  sounds.push([type,ms,$('signal').textContent,lamps])
 }}});
const view=read('play.js');
const game=vm.runInContext(read('engine.js')+
 '\nlet p=initial(2),contact=null,state="menu",clock=0,acc=0,flash=0,last=0,space=false,down=false;const tell=()=>{};\n'+
 view.slice(view.indexOf('const gridCues='),view.indexOf('function menu()'))+
 view.slice(view.indexOf('let lastHud='))+
 '\n;({selectTrack,start,loop,get p(){return p},get state(){return state}})',env);
for(const id of ['stadium','ironforge']){
 game.selectTrack(id);
 for(const resume of [false,true,false]){
  const duration=resume?1250:6900,at=resume?game.p.d:0;
  const expected=resume?[['light',0,'READY','11111'],['resume',1250,'GO!','00000']]:[
   ['light',850,'READY','00001'],['light',1850,'READY','00011'],
   ['light',2850,'READY','00111'],['light',3850,'READY','01111'],
   ['light',4850,'READY','11111'],['start',6900,'GO!','00000']
  ];
  sounds.length=0;ms=0;game.start(resume);
  const startSeconds=game.p.elapsed,hp=game.p.hp;
  assert.equal(game.state,'count');assert.equal($('count').hidden,false);
  for(ms=1;ms<duration;ms++){
   game.loop(ms);assert.equal(game.state,'count');assert.equal(game.p.d,at);
   assert.equal(game.p.elapsed,startSeconds);assert.equal(game.p.hp,hp);
   assert.equal($('count').classList.launch,false);
   const lights=expected.filter(e=>e[1]<=ms).at(-1)?.[3]||'00000';
   assert.equal(nodes.startLights.children.map(e=>+!!e.classList.lit).join(''),lights)
  }
  game.loop(ms);
  assert.equal(game.state,'run');assert.equal($('count').classList.launch,true);
  assert.deepEqual(sounds,expected);
  for(let i=0;i<35;i++){ms+=16;game.loop(ms)}
  assert.ok(game.p.d>at);assert.equal(sounds.length,expected.length);assert.equal($('count').hidden,true)
 }
 // Uneven frames must never skip, duplicate or reorder signals.
 ms=0;sounds.length=0;game.start();
 for(let frame=0;game.state==='count'&&ms<7300;frame++){
  ms+=[16,35,83,29,120][frame%5];
  game.loop(ms)
 }
 assert.ok(ms>=6900&&ms<7021);assert.equal(game.state,'run');
 assert.deepEqual(sounds.map(s=>s[3]),['00001','00011','00111','01111','11111','00000'])
}
console.log('PASS both maps: right-to-left lights, 2.05s hold, simultaneous GO, frozen fuel and time, variable frames, resume and restart');
