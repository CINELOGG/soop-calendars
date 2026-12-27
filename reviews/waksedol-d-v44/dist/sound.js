'use strict';
// All sound follows game events. Audio never advances the simulation.
const raceSound=(()=>{
 const omitClips=true; // Review only. Keep procedural sounds, skip packaged audio.
 // Only a registered kart can play a voice. Crowd and boost are shared.
 const feverVoices={0:'wak-fever',1:'ine-fever',2:'jing-fever',3:'lilpa-fever',4:'juru-fever',5:'segu-fever',6:'chan-fever'};
 const clips=new Map(),playing=new Set();
 let ac,bus,motor,gridBed,launch,loading,generation=0;
 let exhaust,wind,gear=0,shiftAt=-Infinity,launchAt=-Infinity,voiceUntil=0;
 const upshift=[30,37,45,54];
 const channels={};
 function level(key){
  const value=db.mix?.[key];
  return Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):100
 }
 function sync(){
  if(!bus)return;
  bus.gain.setTargetAtTime(.8*level('master')/100,ac.currentTime,.015);
  for(const [key,node] of Object.entries(channels))
   node.gain.setTargetAtTime(level(key)/100,ac.currentTime,.015)
 }
 function unlock(){
  if(!db.audio)return;
  try{
   if(!ac){
    ac=new (window.AudioContext||window.webkitAudioContext)();
    bus=ac.createGain();bus.gain.value=.8*level('master')/100;
    for(const key of ['engine','effects','voice']){
     const node=channels[key]=ac.createGain();
     node.gain.value=level(key)/100;node.connect(bus)
    }
    const limiter=ac.createDynamicsCompressor();
    limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=8;
    limiter.attack.value=.003;limiter.release.value=.15;
    bus.connect(limiter);limiter.connect(ac.destination)
   }
   if(ac.state!=='running')ac.resume().catch(()=>{});
   if(!omitClips&&!loading)loading=Promise.all(['paddock-ready','paddock-rev','paddock-launch',...Object.values(feverVoices),'engine','hit','crowd','turbo','race-exhaust','race-wind'].map(async name=>{
    try{
     const response=await fetch('audio/'+name+'.mp3');
     if(response.ok)clips.set(name,await ac.decodeAudioData(await response.arrayBuffer()))
    }catch{}
   }));
   return ac
  }catch{return null}
 }
 function attach(node,volume,channel='effects'){
  const g=ac.createGain();g.gain.value=volume;node.connect(g);g.connect(channels[channel]);
  playing.add(node);node.onended=()=>{node.disconnect();g.disconnect();playing.delete(node)};
  return g.gain
 }
 function play(buffer,volume,rate=1,delay=0,loop=false,offset=0,channel='effects',loopEnd=0){
  if(!ac||!db.audio||!buffer)return;
  const src=ac.createBufferSource();
  src.buffer=buffer;src.loop=loop;src.playbackRate.value=rate;
  if(loopEnd){src.loopStart=offset;src.loopEnd=loopEnd}
  const gain=attach(src,volume,channel);
  src.start(ac.currentTime+delay,offset);
  return {src,gain}
 }
 function tone(freq,duration=.07,level=.05,shape='sine',end=freq,delay=0){
  if(!ac||!db.audio)return;
  const t=ac.currentTime+delay,osc=ac.createOscillator(),gain=attach(osc,0);
  osc.type=shape;osc.frequency.setValueAtTime(freq,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+duration);
  gain.setValueAtTime(0,t);gain.linearRampToValueAtTime(level,t+.004);
  gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.start(t);osc.stop(t+duration+.008)
 }
 function stop(){
  generation++;lastCoin=-1;
  for(const src of playing){try{src.stop()}catch{}}
  playing.clear();motor=gridBed=launch=exhaust=wind=null;
  gear=voiceUntil=0;shiftAt=launchAt=-Infinity
 }
 function fadeGrid(part){
  if(!part||!playing.has(part.src))return;
  part.gain.setTargetAtTime(0,ac.currentTime,.032);
  part.src.stop(ac.currentTime+.16)
 }
 // Each driving sample has a quarter-second of extra material on either
 // side of its seamless region, so the MP3 edges never enter the loop.
 function rolling(name,seconds,rate){
  return play(clips.get(name),0,rate,0,true,.25,'engine',.25+seconds)
 }
 function roadSound(p){
  const t=ac.currentTime,age=t-launchAt,speed=p.speed;
  const fast=Math.min(1,Math.max(0,(speed-22)/34));
  // Use the straight-line speed for gear selection, so a corner or a
  // temporary boost cannot trigger repeated shifts across a threshold.
  const cruise=speed/(p.boost?1.15:1);
  if(!p.drift&&gear<upshift.length&&cruise>=upshift[gear]){
   while(gear<upshift.length&&cruise>=upshift[gear])gear++;
   if(exhaust&&age>1)shiftAt=t
  }
  const shift=Math.max(0,1-(t-shiftAt)/.17);
  const lift=Math.min(1,Math.max(0,(p.drift-.40)/.26));
  const kick=p.tight?Math.sin(Math.PI*Math.min(1,p.drift/.44)):0;
  const load=(p.slow>0 ? .8 : 1)*(1-.23*lift+.09*kick);
  const rate=Math.max(.68,Math.min(1.88,
   1.14+(speed-26)*.037-gear*.162-.21*Math.max(0,1-age/2.25)
   -.065*lift+.045*kick+(p.rush>0 ? .065 : 0)-(p.slow>0 ? .15 : 0)));
  // Bring the driving exhaust up under the launch tail. Leave space for
  // dialogue only while its actual clip plays, then bring the revs back.
  const opening=.18+.82*Math.min(1,Math.max(0,(age-.55)/.86));
  const voice=t<voiceUntil;
  const body=opening*load*(1-.39*shift)*(voice ? .39 : 1);
  if(!exhaust)exhaust=rolling('race-exhaust',3,rate);
  if(!wind)wind=rolling('race-wind',4,.77+.44*fast);
  if(exhaust){
   exhaust.src.playbackRate.setTargetAtTime(rate,t,shift>0 ? .034 : .066);
   exhaust.gain.setTargetAtTime((.47+.077*fast)*body,t,voice ? .018 : .045)
  }
  if(wind){
   wind.src.playbackRate.setTargetAtTime(.77+.44*fast,t,.14);
   wind.gain.setTargetAtTime((.051+.184*fast**1.5+(p.rush>0 ? .055 : 0))*(voice ? .36 : 1),t,voice ? .023 : .12)
  }
  if(motor){
   motor.src.playbackRate.setTargetAtTime(Math.min(1.96,.89+(speed-24)*.036),t,.068);
   motor.gain.setTargetAtTime((exhaust ? .22 : .50)*load*(voice ? .53 : 1),t,.048)
  }
 }
 function engine(p,idling=false,lights=0,gridAge=null){
  if(!db.audio||!ac)return;
  // Join the revs in sync even on the first run over a slow connection.
  if(idling&&!gridBed&&gridAge!=null&&gridAge<6.75&&clips.has('paddock-rev')){
   gridBed=play(clips.get('paddock-rev'),0,1,0,false,Math.max(0,gridAge),'engine');
   gridBed.gain.setTargetAtTime(.56,ac.currentTime,.015)
  }
  if(!motor)motor=play(clips.get('engine'),0,.74,0,true,0,'engine');
  if(!idling&&db.driveSound==='f1'){roadSound(p);return}
  if(!motor)return;
  const rpm=idling?.65+lights*.074:Math.max(.78,Math.min(1.96,.84+(p.speed-24)*.038+(p.rush>0?.12:0)));
  const gain=idling?(gridBed?.077:.24+lights*.025):p.rush>0?.13:p.drift>.45?.155:.226;
  motor.src.playbackRate.setTargetAtTime(rpm,ac.currentTime,.068);
  motor.gain.setTargetAtTime(gain,ac.currentTime,.048)
 }
 function impact(){
  lastCoin=-1;
  if(!db.audio||!ac)return;
  fadeGrid(launch);launch=null;
  for(const part of [motor,exhaust,wind]){
   if(!part)continue;
   part.gain.setTargetAtTime(0,ac.currentTime,.015);
   part.src.stop(ac.currentTime+.09)
  }
  motor=exhaust=wind=null;shiftAt=launchAt=-Infinity;
  play(clips.get('hit'),.62,.92);
  tone(150,.32,.245,'sine',35);tone(109,.21,.13,'sine',48,.46)
 }
 // A short band-pass sweep follows the tyres. Clean drifts end with a throttle blip.
 function skid(clean){
  const t=ac.currentTime,src=ac.createBufferSource(),filter=ac.createBiquadFilter();
  const noise=ac.createBuffer(1,Math.floor(ac.sampleRate*.32),ac.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  src.buffer=noise;filter.type='bandpass';filter.Q.value=3;
  filter.frequency.setValueAtTime(1860,t);filter.frequency.exponentialRampToValueAtTime(480,t+.29);
  const g=ac.createGain();
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.29,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.31);
  src.connect(filter);filter.connect(g);g.connect(channels.effects);playing.add(src);
  src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();playing.delete(src)};
  src.start();
  if(clean)tone(103,.48,.14,'triangle',405,.10)
 }
 // Original isolated lamp cues and launch mix. Use tones only during a download
 // or a decode failure, and never replay a cue after its lamp has changed.
 function signal(go,resume=false){
  if(go){
   fadeGrid(gridBed);gridBed=null;
   launchAt=resume?-Infinity:ac.currentTime;
   launch=play(clips.get('paddock-launch'),resume?.5:.78,1,0,false,0,'engine');
   if(!launch)launchAt=-Infinity;
   if(launch){
    // Leave room for the first coin and the ongoing engine loop.
    launch.gain.setTargetAtTime(0,ac.currentTime+(resume?.44:1.2),.24);
    return
   }
   tone(402,.68,.19,'triangle',400);
   tone(1805,.56,.145,'sine',1802);
   tone(3212,.32,.046,'sine',3204);
   return
  }
  if(!play(clips.get('paddock-ready'),.77)){
   tone(315,.4,.185,'triangle',314);
   tone(944,.38,.118,'sine',942);
   tone(2515,.32,.057,'sine',2512)
  }
 }
 function fever(kart){
  // Called exactly once on the meter transition, never by the HUD repaint.
  const voice=clips.get(feverVoices[kart]);
  play(clips.get('crowd'),voice?.125:.42,1,voice?.11:0);
  play(clips.get('turbo'),voice?.19:.34,1.28);
  tone(170,.38,voice?.07:.15,'triangle',1320);
  if(voice&&level('voice')>0)voiceUntil=ac.currentTime+.065+voice.duration;
  play(voice,.88,1,.065,false,0,'voice')
 }
 // A short attack, then a brighter ring. Increase the pitch and sheen
 // together for quick pickups without stacking sounds for a magnet sweep.
 let lastCoin=-1;
 function coinStrike(count,bonus,delay=0){
  const lift=1+Math.min(5,count-1)*.044;
  tone(960*lift,.079,.142,'triangle',1056*lift,delay);
  tone(2220*lift,.048,.037,'sine',2330*lift,delay);
  tone(1520*lift,.186,.147,'sine',1564*lift,delay+.036);
  tone(3110*lift,.092,.024+(lift-1)*.060,'sine',3090*lift,delay+.037);
  if(bonus){
   tone(1960*lift,.171,.087,'sine',1994*lift,delay+.095);
   tone(2870*lift,.093,.03,'sine',2842*lift,delay+.104)
  }
 }
 function chime({count=1,bonus=false}={}){
  if(!bonus&&ac.currentTime-lastCoin<.046)return;
  lastCoin=ac.currentTime;
  coinStrike(count,bonus)
 }
 function event(kind,kart,detail){
  if(!db.audio||!ac)return;
  switch(kind){
   case 'fever':fever(kart);break;
   case 'bank':tone(840,.34,.08,'triangle',330);break;
   case 'drift':case 'clean':skid(kind==='clean');break;
   case 'coin':chime(detail);break;
   case 'mob':lastCoin=-1;play(clips.get('hit'),.28,1.48);tone(218,.23,.16,'triangle',58);tone(134,.17,.1,'sine',42,.05);break;
   case 'trophy':tone(800,.17,.11,'triangle',1760);tone(2300,.28,.05,'sine',2730,.065);break;
   case 'perfect':tone(680,.17,.073,'triangle',1230);break;
   case 'heart':tone(237,.24,.14,'sine',825);tone(420,.16,.10,'sine',974,.075);break;
   case 'low':tone(357,.22,.095,'triangle',200);tone(357,.22,.095,'triangle',200,.23);break;
   case 'bonus':tone(440,.38,.12,'triangle',1730);break;
   case 'skill':tone(230,.34,.15,'triangle',890);break;
   case 'skip':play(clips.get('turbo'),.5,1.35);break;
   case 'light':signal(false);break;
   case 'start':signal(true);break;
   case 'resume':signal(true,true);break;
   case 'finish':play(clips.get('crowd'),.66);play(clips.get('turbo'),.19,1.34);break;
   case 'empty':tone(245,.48,.13,'triangle',54);break
  }
 }
 // Result clips are requested on demand, without delaying the results or the next run.
 async function result(kart,line,anchor,delay=0){
  if(omitClips)return false;
  const file=resultVoices[kart]?.get(line);
  if(!file||!db.audio||!ac||document.hidden||!level('voice')||!level('master'))return;
  const current=generation,key='results/'+file;
  try{
   if(!clips.has(key)){
    const response=await fetch('audio/'+key+'.mp3');
    if(!response.ok)return false;
    clips.set(key,await ac.decodeAudioData(await response.arrayBuffer()))
   }
   if(current!==generation||!db.audio||!anchor.isConnected||!dlg.open||document.hidden)return;
   play(clips.get(key),.94,1,delay,false,0,'voice');
   return true
  }catch{return false}
 }
 function panel(){
  return '<div class="soundChecks"><button class="soft" id="testFever"></button><button class="soft" id="testCoins"></button></div>'
 }
 function samples(){
  return '<h3>'+Karts[selected()][0]+' · 종료 대사</h3><p>방송 원음이 있는 대사만 미리 들을 수 있어요.</p>'+
   '<div class="voiceSample"><select id="sampleLine" aria-label="종료 대사 선택"></select><button id="testLine" class="soft"></button></div>'+
   '<p id="sampleCaption" aria-live="polite"></p>'
 }
 function bindSamples(kart){
  const list=$('sampleLine'),sample=$('testLine'),caption=$('sampleCaption');
  const voices=resultVoices[kart];
  for(const text of voices.keys())list.add(new Option('대사 '+(list.length+1)+' / '+voices.size,text));
  function labels(){sample.textContent=db.audio?'미리 듣기':'소리 켜고 듣기'}
  labels();
  caption.textContent=list.value;
  list.onchange=()=>{stop();caption.textContent=list.value};
  sample.onclick=async()=>{
   stop();
   if(!db.audio)toggleSound();
   labels();
   const current=generation,line=list.value;
   caption.textContent=line;
   if(!unlock()){caption.textContent='이 브라우저에서 소리를 재생할 수 없어요';return}
   if(!level('voice')||!level('master')){caption.textContent='음향 설정에서 전체와 캐릭터 음량을 높여 주세요.';return}
   if(await result(kart,line,sample)===false&&current===generation)
    caption.textContent='음성을 불러오지 못했어요. 다시 시도해 주세요.'
  }
 }
 function bindPanel(kart){
  const test=$('testFever'),coins=$('testCoins');
  function labels(){
   test.textContent=db.audio?'피버 미리 듣기':'소리 켜고 피버 듣기';
   coins.textContent=db.audio?'동전 소리 듣기':'소리 켜고 동전 듣기'
  }
  labels();
  coins.onclick=()=>{
   if(!db.audio)toggleSound();
   if(!unlock()){coins.textContent='이 브라우저에서 소리를 재생할 수 없어요';return}
   stop();labels();
   for(let n=1;n<=5;n++)coinStrike(n,n===5,(n-1)*.25)
  };
  test.onclick=async()=>{
   if(!db.audio)toggleSound();
   if(!unlock()){test.textContent='이 브라우저에서 소리를 재생할 수 없어요';return}
   stop();const current=generation;
   labels();
   await loading;
   if(test.isConnected&&dlg.open&&current===generation)fever(kart)
  }
 }
 return {unlock,tone,event,engine,stop,impact,panel,bindPanel,samples,bindSamples,result,level,sync}
})();
