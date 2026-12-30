'use strict';
// Seed only the last simulation tick. The release engine handles every outcome.
(() => {
  const opts = new URLSearchParams(location.search);
  const scene = opts.get('scene');
  $('sound').disabled = true;
  if (!['fuel','left','right','rescue','win','dry-line','exit-line','shield-line'].includes(scene)) return;
  const line = scene === 'win' || scene.endsWith('-line');
  const off = ['left','right','rescue','exit-line','shield-line'].includes(scene);
  const side = scene === 'left' || (scene !== 'right' && opts.get('side') === 'left') ? -1 : 1;
  const dry = scene === 'fuel' || scene === 'dry-line';
  const kart = Number(opts.get('kart'));
  changeTrack(line || opts.get('map') === '2' ? 'ironforge' : 'stadium');
  pick(scene !== 'rescue' && scene !== 'shield-line' && Number.isInteger(kart) && Karts[kart] ? kart : 0);
  start();
  state = 'run';
  clock = 0;
  $('count').hidden = true;
  const d = line ? 4999.95 : 2704.05;
  Object.assign(p, {
    d, elapsed:61.59, paceTime:65, x:road(d)+side*(off ? widthAt(d)+3 : line ? 0 : 1),
    v:0, pts:73000, hp:dry ? 1e-7 : 45, uses:scene === 'rescue' ? 0 : 1,
    timer:scene === 'shield-line' ? 1 : 0,
    coinBest:20, comboPoints:400, turns:60, precision:31, peak:180/3.6,
    hearts:10, clean:25, drifts:40, best:6, fires:5, bonusPts:12000, outSign:-side
  });
  last = performance.now()-11;
})();
