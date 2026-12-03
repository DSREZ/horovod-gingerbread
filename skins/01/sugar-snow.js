// The canvas-confetti snow example supplies the zero launch speed, drift and variable gravity.
import confetti from 'canvas-confetti';
import {mountGarland} from './sweet-lights.js';

const stage = document.getElementById('horovod');
const scenery = document.createElement('div');
scenery.className = 'festive-confections';
scenery.setAttribute('aria-hidden', 'true');
for (const name of ['holly', 'bells']) {
  const cluster = document.createElement('span');
  cluster.className = 'festive-' + name;
  scenery.append(cluster);
}

const canvas = document.createElement('canvas');
canvas.className = 'sugar-snowfall';
scenery.append(canvas);
stage.prepend(scenery);
mountGarland(stage);
const snow = confetti.create(canvas, {resize: true, useWorker: false});
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// An arm replicated six times gives a crisp, legible crystal even at a few CSS pixels.
const arm = [[-.9,0],[-.9,-3.2],[-3,-5.1],[-2.3,-5.9],[-.9,-4.8],[-.9,-7.5],[0,-8.4],[.9,-7.5],[.9,-4.8],[2.3,-5.9],[3,-5.1],[.9,-3.2],[.9,0]];
const path = Array.from({length:6},(_,i)=>{
  const angle=i*Math.PI/3, co=Math.cos(angle), si=Math.sin(angle);
  return 'M'+arm.map(([x,y])=>[(x*co-y*si).toFixed(2),(x*si+y*co).toFixed(2)].join(',')).join('L')+'Z';
}).join('');
const crystal = confetti.shapeFromPath({path});
const range = (min,max) => min + Math.random()*(max-min);
let timer;
let count = 0;

function drop(y) {
  const near = ++count % 5 === 0;
  snow({
    particleCount: 1, startVelocity: 0, ticks: near ? 260 : 365,
    gravity: near ? range(.95,1.3) : range(.55,.88), drift: range(-.28,.42),
    origin: {x: Math.random(), y}, flat: true,
    shapes: near ? [crystal] : ['circle'],
    colors: near ? ['#fffefa'] : ['#f9ffff','#ffffff','#deebeb'],
    scalar: near ? range(.8,1.2) : range(.33,.72)
  });
}
function refresh() {
  clearInterval(timer);
  snow.reset();
  if (stage.dataset.playing !== 'true' || reduced.matches || document.hidden) return;
  // Seed two depths at transport start instead of leaving the first musical bar empty.
  for (let i=0;i<42;i++) drop(range(.02,.94));
  timer = setInterval(()=>drop(-.015),70);
}
new MutationObserver(refresh).observe(stage,{attributes:true,attributeFilter:['data-playing']});
reduced.addEventListener('change',refresh);
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pagehide',()=>{clearInterval(timer);snow.reset();});
window.addEventListener('pageshow',refresh);
