'use strict';
// Review environment only. Use the built-in helmet and a silent event sink.
// Shadow the production store in this classic script's global lexical scope.
const localStorage = new Map();
localStorage.getItem = key => localStorage.get(key) ?? null;
localStorage.setItem = (key, value) => localStorage.set(key, value);
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hoodArt = [], driverArt = [];
const hoodReady = Promise.resolve(), expressionsReady = hoodReady, reactionReady = hoodReady;
const noop = () => {};
const resultFace = noop, trackFans = noop, setupFans = noop, fanSection = () => '';
const raceSound = {
  tone: noop, unlock: noop, stop: noop, event: noop, engine: noop, impact: noop,
  result: noop, panel: () => '', bindPanel: noop
};
function sparkle(g,x,y,r,tint){
 g.save();g.translate(x,y);g.scale(r*.74,r);
 g.beginPath();g.moveTo(0,-1);
 for(let i=0;i<4;i++){g.quadraticCurveTo(.1,-.1,1,0);g.rotate(Math.PI/2)}
 g.closePath();g.lineWidth=.24;g.strokeStyle='#ffaf16bd';g.stroke();g.fillStyle=tint;g.fill();g.restore()
}
