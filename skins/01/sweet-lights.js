// Scott Schiller's XLSF sprite sheet has three columns: on, off, broken; rows are glass colours.
// Only its unbroken states are used. The synth supplies the clock and plays the eight pitches.
import bough from './spruce-tinsel.webp';
// A palette-only derivative of the bundled original. On/off contours, glass highlights
// and the green sockets are Schiller's two unbroken sprite states.
import glass from './schiller-candy-bulbs.png';

const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,String(value));
  parent?.append(el);
  return el;
}

// Centre of each glass envelope in the original photograph, rotation, sprite row and pad.
const lamps = [
  [52,551,25,1,0], [110,414,-31,2,1], [110,129,17,0,2],
  [357,84,-27,3,3], [536,132,-12,1,4], [716,199,19,2,5],
  [927,145,-30,0,6], [1128,99,-3,3,7], [1380,122,14,2,0],
  [1487,418,17,1,3], [1529,616,-22,0,7]
];
const shades = ['#ffc480','#c4f1bf','#ffadbe','#ffeca2'];

export function mountGarland(stage) {
  const container = svg('svg',{class:'live-garland',viewBox:'0 0 1586 992',role:'group','aria-label':'Музыкальная гирлянда. Стрелки выбирают лампочку, Enter играет ноту.'});
  const defs = svg('defs',{},container);
  // The photographed greenery supplies the branches and tinsel. Cut its still glass out
  // so all visible lamps on the instrument really switch between the author's two frames.
  const mask = svg('mask',{id:'spruce-glass-cut',maskUnits:'userSpaceOnUse',x:0,y:0,width:1586,height:992},defs);
  svg('rect',{width:1586,height:992,fill:'white'},mask);
  for(const [x,y,angle] of lamps) {
    const seat=svg('g',{transform:`translate(${x} ${y}) rotate(${angle})`},mask);
    svg('path',{d:'M-10 -52 Q0 -58 13 -51 L13 -32 Q28 -23 24 -3 Q22 18 4 40 Q0 45 -4 40 Q-23 21 -24 -3 Q-26 -23 -13 -32Z',fill:'black'},seat);
  }
  svg('image',{id:'spruce-and-tinsel',href:bough,width:1586,height:992},defs);
  svg('use',{href:'#spruce-and-tinsel',class:'bulb-seat-shade'},container);
  svg('use',{href:'#spruce-and-tinsel',mask:'url(#spruce-glass-cut)'},container);
  svg('image',{id:'schiller-glass',href:glass,width:288,height:384},defs);
  const pads=[...stage.querySelectorAll('.hv-pad')];
  const targets=lamps.map(([x,y,angle,row,pad],index)=>{
    const note=pads[pad].querySelector('.pad-pitch')?.textContent || pads[pad].getAttribute('aria-label');
    const lamp=svg('g',{class:'string-lamp',role:'button',tabindex:index===1?'0':'-1','aria-label':`Лампочка ${index+1}, ${note}`,transform:`translate(${x} ${y}) rotate(${angle})`},container);
    const title=svg('title',{},lamp);
    title.textContent='Сыграть · '+note;
    const gradient=svg('radialGradient',{id:'bulb-pool-'+index},defs);
    svg('stop',{offset:0,'stop-color':shades[row],'stop-opacity':.63},gradient);
    svg('stop',{offset:.48,'stop-color':shades[row],'stop-opacity':.25},gradient);
    svg('stop',{offset:1,'stop-color':shades[row],'stop-opacity':0},gradient);
    svg('ellipse',{class:'lamp-pool',cx:0,cy:2,rx:63,ry:65,fill:`url(#bulb-pool-${index})`},lamp);
    // XLSF Light.setState translates horizontally by one sprite width; the row stays fixed.
    for(const [column,name] of [[1,'cold-glass'],[0,'lit-glass']]) {
      const tile=svg('svg',{class:name,x:-61,y:-64,width:122,height:122,viewBox:`${column*96} ${row*96} 96 96`,overflow:'hidden'},lamp);
      svg('use',{href:'#schiller-glass'},tile);
    }
    svg('ellipse',{class:'bulb-touch',cx:0,cy:0,rx:29,ry:45,fill:'transparent'},lamp);
    lamp.addEventListener('click',()=>{ pads[pad].click(); });
    lamp.addEventListener('focus',()=>targets.forEach((node,i)=>node.setAttribute('tabindex',i===index?'0':'-1')));
    lamp.addEventListener('keydown',e=>{
      const direction={'ArrowRight':1,'ArrowDown':1,'ArrowLeft':-1,'ArrowUp':-1}[e.key];
      if(direction){e.preventDefault();targets[(index+direction+targets.length)%targets.length].focus();}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)pads[pad].click();}
    });
    return lamp;
  });
  stage.prepend(container);
  const reel=stage.querySelector('#instrument-wreath');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let idle=0, resetTimer, signal='';
  const paint=()=>{
    const playing=stage.dataset.playing==='true',step=Number(reel.dataset.playingStep);
    const lead=playing?Math.max(0,Math.floor(step/2)):idle;
    targets.forEach((lamp,i)=>{
      const held=pads[lamps[i][4]].hasAttribute('data-held');
      const wave=reduced.matches ? i%4===1 : playing ? (i-lead+16)%8<2 : (i-idle+22)%11<3;
      const accent=signal==='hole' ? i===2||i===3 : signal==='answer' ? i===8||i===9 : false;
      lamp.toggleAttribute('data-on', held||accent||wave);
      lamp.toggleAttribute('data-note',held);
      lamp.toggleAttribute('data-accent',accent);
    });
    container.dataset.mode=playing?'transport':reduced.matches?'steady':'idle';
  };
  const observer=new MutationObserver(paint);
  observer.observe(stage,{attributes:true,attributeFilter:['data-playing']});
  observer.observe(reel,{attributes:true,attributeFilter:['data-playing-step']});
  for(const pad of pads)observer.observe(pad,{attributes:true,attributeFilter:['data-held']});
  const rope=setInterval(()=>{if(!document.hidden&&!reduced.matches&&stage.dataset.playing!=='true'){idle=(idle+1)%lamps.length;paint();}},720);
  const accent=e=>{
    signal=e.detail.kind;
    clearTimeout(resetTimer);
    paint();
    resetTimer=setTimeout(()=>{signal='';paint();},200);
  };
  window.addEventListener('horovod-event',accent);
  reduced.addEventListener('change',paint);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    observer.disconnect();clearInterval(rope);clearTimeout(resetTimer);
    reduced.removeEventListener('change',paint);window.removeEventListener('horovod-event',accent);
  });
  paint();
}
