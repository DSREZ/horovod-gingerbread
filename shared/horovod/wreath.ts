import {voices} from './voices'
import bakedRound from '../../skins/01/lace-piernik.webp'
import firBiscuit from '../../skins/01/marzipan-fir.webp'

type Voice = 'bell' | 'bass' | 'kick'
type Point = readonly [number, number]

interface Lane {
  voice: Voice
  name: string
  radius: number
}

const cx = 320
const cy = 316
const increment = 360 / 16
const spacing = 48
const lanes: Lane[] = voices.map(({id, name}, i) => ({
  voice: id, name, radius: 207 - spacing * i
}))

function polar(radius: number, degrees: number): Point {
  const radians = degrees * Math.PI / 180
  return [cx + radius * Math.sin(radians), cy - radius * Math.cos(radians)]
}

function coords([x,y]: Point, origin: Point = [0, 0]): string {
  return (x - origin[0]).toFixed(2) + ' ' + (y - origin[1]).toFixed(2)
}

function band(inner: number, outer: number, left: number, right: number, origin: Point): string {
  const at = (radius: number, angle: number) => coords(polar(radius, angle), origin)
  return `M${at(outer,left)} A${outer} ${outer} 0 0 1 ${at(outer,right)} L${at(inner,right)} A${inner} ${inner} 0 0 0 ${at(inner,left)} Z`
}

const definitions = `<defs>
  <linearGradient id="wr-sugar-label" x1=".1" x2=".5" y2="1"><stop stop-color="#fff0ca"/><stop offset=".62" stop-color="#f2daaa"/><stop offset="1" stop-color="#dcb683"/></linearGradient>
  <linearGradient id="wr-brass" x1="0" x2="1" y2=".1">
    <stop stop-color="#9f632f"/><stop offset=".22" stop-color="#ffd581"/><stop offset=".4" stop-color="#fff1b7"/>
    <stop offset=".66" stop-color="#db912d"/><stop offset=".82" stop-color="#ffe29a"/><stop offset="1" stop-color="#ae6528"/>
  </linearGradient>
  <radialGradient id="wr-berry" cx=".32" cy=".24" r=".79">
    <stop stop-color="#ff8980"/><stop offset=".29" stop-color="#f43942"/><stop offset=".59" stop-color="#cc1434"/>
    <stop offset=".86" stop-color="#8f0f2d"/><stop offset="1" stop-color="#5a1525"/>
  </radialGradient>
  <linearGradient id="wr-mint" x1=".2" y1="0" x2=".27" y2="1">
    <stop stop-color="#33725d"/><stop offset=".16" stop-color="#79d3ac"/><stop offset=".4" stop-color="#2aa388"/>
    <stop offset=".64" stop-color="#137061"/><stop offset=".89" stop-color="#0e423b"/><stop offset="1" stop-color="#387863"/>
  </linearGradient>
  <linearGradient id="wr-foil" x1=".23" y1="0" x2=".08" y2="1">
    <stop stop-color="#9ecaa7"/><stop offset=".32" stop-color="#206455"/><stop offset=".55" stop-color="#72c19f"/><stop offset="1" stop-color="#0a463a"/>
  </linearGradient>
  <linearGradient id="wr-honey" x1=".38" x2=".6" y2="1">
    <stop stop-color="#fff2b0"/><stop offset=".44" stop-color="#f9b536"/><stop offset="1" stop-color="#c05118"/>
  </linearGradient>
  <linearGradient id="wr-stamp-depth" x2=".32" y2="1">
    <stop stop-color="#5a2a19"/><stop offset=".6" stop-color="#894624"/><stop offset="1" stop-color="#b7733d"/>
  </linearGradient>

  <!-- Both the sleeve and this eyelet are drawn to the scale of the cane.
       There is one and only one painted ball, reused by the overlay and tag. -->
  <path id="wr-snow-arm" d="M0-1V-8.6M-2.1-6.6 0-4.65l2.1-1.95"/>
  <g id="wr-candy-bell" stroke-linecap="round" stroke-linejoin="round">
    <circle cy="-23" r="4.25" fill="none" stroke="#6b3820" stroke-width="2.85"/>
    <circle cy="-23" r="4.25" fill="none" stroke="#ffd484" stroke-width="1.7"/>
    <path d="M-3.85-24.8q1-2.5 4-2.45" stroke="#fff4cc" stroke-width="1.2" fill="none"/>
    <circle cy="1.8" cx=".6" r="16.1" fill="#572018" opacity=".8"/>
    <circle r="16" fill="url(#wr-berry)" stroke="#67182b" stroke-width="1.05"/>
    <path d="M-6-14.4l1-4.3q5-1.6 10 0l1 4.3-2.4 1.1L2-14l-2 1.2L-2-14l-1.6.7Z" fill="url(#wr-brass)" stroke="#793f21" stroke-width="1"/>
    <path d="M-4.3-17.8Q0-19 4-17.8" stroke="#fff3c1" fill="none"/>
    <path d="M-15.35 2.8q2.2 1.5 5.3 2.1M15.35 2.8q-2.2 1.5-5.3 2.1M-15.25-3.8q2 1.5 5.1 2.05M15.25-3.8q-2 1.5-5.1 2.05" fill="none" stroke="#ffdc97" stroke-width="1.4"/>
    <g fill="#fff1ca"><circle cx="-12.45" cy=".98" r="1.38"/><circle cx="12.45" cy=".98" r="1.38"/></g>
    <g transform="translate(0 1.7)" fill="none" stroke="#fff4da" stroke-width="1.55">
      ${Array.from({length:6},(_,i)=>`<use href="#wr-snow-arm" transform="rotate(${i*60})"/>`).join('')}
      <circle r="1.8" fill="#ffe59a" stroke-width="1.15"/>
    </g>
    <path d="M-12.65-6.7Q-10.7-11-6.3-12.4" stroke="#ffefe1" fill="none" stroke-width="2.2"/>
    <circle cx="-9.1" cy="-6.9" r="1.1" fill="#fff4da"/>
    <path d="M5.2 13.45Q10.6 12 13 6.9" stroke="#ef6870" fill="none" stroke-width="1.3"/>
  </g>

  <g id="wr-wrapped-end" stroke-linejoin="round">
    <path d="M-10-.2-21-9l.9 5-2 2.6 2 2.6-1.45 3.2 1.15 4.45L-9 3Z" fill="url(#wr-foil)" stroke="#203e32" stroke-width="1.25"/>
    <path d="M-19.35-5.2l7 5m-6.8 1.8 6.1-.6m-6.7 5.2 6.1-3.3" fill="none" stroke="#bbe2b0" stroke-linecap="round" stroke-width="1.05"/>
    <ellipse cx="-12.7" cy=".1" rx="1.8" ry="3.8" fill="url(#wr-brass)" stroke="#755028" stroke-width=".8"/>
  </g>
  <g id="wr-candy-bass" transform="rotate(-10)" stroke-linejoin="round">
    <use href="#wr-wrapped-end"/><use href="#wr-wrapped-end" transform="scale(-1 1)"/>
    <rect x="-11.55" y="-8.9" width="23.1" height="22" rx="7.5" fill="#583523"/>
    <rect x="-11.8" y="-11" width="23.6" height="22" rx="7.5" fill="url(#wr-mint)" stroke="#153c35" stroke-width="1.4"/>
    <path d="M-8.4-9q-3 9 .15 18.3M8.4-9q3 9-.15 18.3" fill="none" stroke="#ffdfa1" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M-5.8-.2Q-1.55-1.4 0-7.5 1.4-1.7 5.8-.2 1.6 1.1 0 7.4-1.6 1.1-5.8-.2Z" fill="#fff2c2" stroke="#fff3c7" stroke-width=".65"/>
    <path d="M-5.7-7.1q1.6-1.4 4.6-1" fill="none" stroke="#e9fff0" stroke-linecap="round" stroke-width="1.55"/>
  </g>

  <path id="wr-biscuit-star" d="M-1.4-16.2Q0-18.7 1.4-16L5.6-7l10 1.4q2.5.4.7 2.25l-7.1 7 1.75 9.9q.3 2.5-2 1.4L0 10.1l-9.05 4.7q-2.4 1.1-1.9-1.35l1.8-9.8-7.15-7q-1.9-1.8.65-2.25l10.1-1.5Z"/>
  <g id="wr-candy-kick" stroke-linejoin="round">
    <use href="#wr-biscuit-star" transform="translate(.5 2)" fill="#713620" stroke="#67331f" stroke-width="1.6"/>
    <use href="#wr-biscuit-star" fill="url(#wr-honey)" stroke="#87441b" stroke-width="1.4"/>
    <use href="#wr-biscuit-star" transform="scale(.82)" stroke="#fff5ce" stroke-width="3.3" fill="none"/>
    <path d="M0-10.4V1l-3.65-5.3ZM10.1-3.6 0 1l5.5 1ZM0 1v5.2l-6.2 3.1Z" fill="#ffdd77"/>
    <path d="M0-10.4V1L3.5-4.3ZM0 1l5.45 1.1L6.2 9Z" fill="#cb6d20"/>
    <circle cy=".15" r="2.55" fill="#fff9cd" stroke="#ec9a31" stroke-width=".85"/>
  </g>
  <circle id="wr-imprint-bell" r="5.6"/>
  <rect id="wr-imprint-bass" x="-6.3" y="-4.2" width="12.6" height="8.4" rx="3" transform="rotate(-10)"/>
  <use id="wr-imprint-kick" href="#wr-biscuit-star" transform="scale(.41)"/>
</defs>`

// Three short caramel pours sit between the icing garland and the glass voice.
function caramelGlaze() {
  return `<g class="wr-caramel-glaze" aria-hidden="true" pointer-events="none">
    <defs>
      <linearGradient id="wr-caramel-pour" x1=".45" y1="0" x2=".52" y2="1">
        <stop stop-color="#935015"/><stop offset=".20" stop-color="#db8d2e"/>
        <stop offset=".46" stop-color="#e9a241"/><stop offset=".80" stop-color="#bd6d1d"/>
        <stop offset="1" stop-color="#88430e"/>
      </linearGradient>
    </defs>
    <g transform="translate(${coords(polar(227,28))}) rotate(28) scale(.92 1)">
      <path d="M-31 2C-23-1-13-2-4-2C6-2 17-.5 26 1Q31 2 30 4Q28 6 22 4C16 3 13 4 12 8C11 13 9 15 6 13C4 12 5 7 3 5C0 2-4 2-7 4C-11 5-12 9-15 8C-17 7-15 4-19 4Q-26 3-31 4Z" fill="url(#wr-caramel-pour)" fill-opacity=".92" stroke="#8c4d22" stroke-width=".75"/>
      <path d="M-26 2Q-14-1-4-.5M2-.6Q12-.4 18 1M7 6q1 2 .3 4.5" fill="none" stroke="#ffe1a1" stroke-width="1.35" stroke-linecap="round" opacity=".84"/>
    </g>
    <g transform="translate(${coords(polar(227,119))}) rotate(119)">
      <path d="M-22 1Q-11-2-3-2Q5-2 14 0Q22 2 21 4Q20 6 15 4Q10 2 6 4C3 6 4 12 0 12C-3 12-2 7-4 5C-6 2-10 3-13 3Q-20 4-22 3Z" fill="url(#wr-caramel-pour)" fill-opacity=".91" stroke="#8c4d22" stroke-width=".65"/>
      <path d="M-18 1.5Q-10-.5-3-.4M0 6q.9 1 .1 3M11 .8l4 .9" fill="none" stroke="#ffe5aa" stroke-width="1.25" stroke-linecap="round"/>
    </g>
    <g transform="translate(${coords(polar(228,247))}) rotate(247)">
      <path d="M-15 0Q-7-1.8 1-1Q11-.2 15 2Q17 4 14 5Q11 5 8 3Q4 2 1 4Q-1 7-4 6Q-6 5-6 3Q-9 1-15 2Z" fill="url(#wr-caramel-pour)" fill-opacity=".89" stroke="#8c4d22" stroke-width=".7"/>
      <path d="M-9 .4q6-1 10 0M5 1l5 1" fill="none" stroke="#ffdda1" stroke-width="1.25" stroke-linecap="round"/>
    </g></g>`
}

// The editable seals sit inside the piped border, leaving the baked rim alone.
function dialMarkings() {
  const divisions = Array.from({length:16}, (_,i) => {
    const angle = i * increment
    if (i % 4 !== 0) {
      return `<path d="M${coords(polar(225,angle))}L${coords(polar(229,angle))}" stroke="#f7d9a5" stroke-width="2.1" stroke-linecap="round"/>`
    }
    const [x,y] = polar(247,angle)
    return `<g class="wr-quarter-seal" transform="translate(${x} ${y})">
      <rect x="-13" y="-7.4" width="26" height="17" rx="8.2" fill="#a06a3c"/>
      <rect x="-13" y="-9.1" width="26" height="17" rx="8.2" fill="url(#wr-sugar-label)" stroke="#af8152" stroke-width=".9"/>
      <text class="wr-number" y="-.6" dominant-baseline="central" text-anchor="middle">${String(i+1).padStart(2,'0')}</text></g>`
  }).join('')
  return `<g class="wr-plate wr-illustration"><image class="baked-round" href="${bakedRound}" x="40" y="36" width="560" height="560"/>${caramelGlaze()}${divisions}</g>`
}

function groove(lane: Lane) {
  // Four runs of the piping bag leave a fine joint between quarter notes.
  const thickness = lane.voice === 'bell' ? 5.4 : lane.voice === 'bass' ? 4.8 : 4.4
  const quarters = Array.from({length:4}, (_, q) => {
    const points: string[] = []
    for (let j=0; j<=64; j++) {
      const angle = q * 90 - 11.25 + 0.9 + j * (88.2 / 64)
      const t = angle * Math.PI / 180
      const drift = .95 * Math.sin(t*5+lane.radius) + .45 * Math.cos(t*11-lane.radius)
      points.push(coords(polar(lane.radius + drift, angle)))
    }
    const piping = 'M' + points.join(' L')
    return `<path d="${piping}" transform="translate(1.1 1.8)" stroke="#854b2d" stroke-width="${thickness+1.2}" opacity=".7"/>
      <path d="${piping}" stroke="#d9ae79" stroke-width="${thickness+.8}"/>
      <path d="${piping}" transform="translate(-.2 -.5)" stroke="#f5dcab" stroke-width="${thickness-.7}"/>
      <path d="${piping}" transform="translate(-.5 -.95)" stroke="#fff0ca" stroke-width="${thickness*.33}"/>`
  }).join('')
  return `<g class="wr-icing wr-illustration"><g fill="none" stroke-linejoin="round" stroke-linecap="round">${quarters}</g></g>`
}

function note(lane: Lane,index: number): string {
  const angle=index*increment
  const p=polar(lane.radius, angle)
  const hit=band(lane.radius-spacing/2,lane.radius+spacing/2,angle-increment/2,angle+increment/2,p)
  const arrowX = lane.voice === 'bass' ? 23.5 : 18.5
  return `<g class="wr-step wr-${lane.voice}" role="button" tabindex="-1" aria-pressed="false" data-track="${lane.voice}" data-index="${index}" aria-label="${lane.name}, шаг ${index+1}" transform="translate(${coords(p)})">
    <title>${lane.name} · ${String(index+1).padStart(2,'0')}</title>
    <g class="wr-socket" aria-hidden="true" stroke="none">
      <use href="#wr-imprint-${lane.voice}" transform="translate(0 .8)" fill="#ddb275" stroke="#ffd798" stroke-width="2.1"/>
      <use href="#wr-imprint-${lane.voice}" fill="url(#wr-stamp-depth)" stroke="#6f3a20" stroke-width="1.15"/>
    </g>
    <path class="wr-current" d="M${-arrowX} 0l-5.8-4.9v9.8Zm${2 * arrowX} 0 5.8-4.9v9.8Z" stroke-linejoin="round"/>
    <g class="wr-bauble"><use href="#wr-candy-${lane.voice}"/></g>
    <g transform="rotate(${angle})">
      <path class="wr-pick" d="M-13-18H-20v7m33 29h7v-7"/>
      <g class="wr-hole">
        <circle cy=".6" r="14.8" fill="url(#wr-stamp-depth)" stroke="#63321c" stroke-width="1.7"/>
        <circle r="14.8" fill="none" stroke="#ffe2a5" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="1 5.65"/>
      </g>
      <path class="wr-answer" d="M-15-13q12-9 27-3m-23 31q13 6 25-4"/>
    </g>
    <path d="${hit}" fill="transparent" pointer-events="all"/>
  </g>`
}

function laneRing(lane: Lane): string {
  return `<g class="wr-lane wr-wire-${lane.voice}">${groove(lane)}${Array.from({length:16},(_,i)=>note(lane,i)).join('')}</g>`
}

function spindle() {
  return `<g class="wr-hub wr-illustration" transform="translate(${cx} ${cy})">
    <image class="fir-biscuit" href="${firBiscuit}" x="-62" y="-87" width="124" height="124"/>
    <g class="wr-nameplate">
      <path class="wr-filigree" d="M-50 57q6-.8 10-6m-8 5q3 2 7 1m91 0q-6-.8-10-6m8 5q-3 2-7 1" fill="none" stroke="#ffefd0" stroke-width="1.6" stroke-linecap="round"/>
      <text id="hub-caption" class="wr-unit" x="0" y="51" text-anchor="middle">Дзынь</text>
      <text id="beat" x="-2.5" y="74.5" text-anchor="end">16</text>
      <text class="wr-total" x="1.5" y="73.5">/ 16</text>
    </g>
  </g>`
}

export function renderWreath(): string {
  return `<svg id="instrument-wreath" viewBox="0 0 640 640" role="group" aria-label="Пряничная пластинка. Три дорожки по шестнадцать шагов" data-playing-step="-1">
    ${definitions}
    ${dialMarkings()}
    <g class="wr-illustration wr-runner" stroke-linecap="round">
      <path d="M320 89v133" stroke="#673022" stroke-width="6.2"/>
      <path d="M320 89v133" stroke="#fff1d2" stroke-width="4.3"/>
      <path d="M320 91v129" stroke="#bf2e3b" stroke-width="4.3" stroke-dasharray="4.2 11"/>
      <path d="M313.3 86.8l6.7 10.4 6.7-10.4Z" fill="#fed879" stroke="#713b2a" stroke-width="1.6" stroke-linejoin="round"/>
    </g>
    ${lanes.map(laneRing).join('')}
    ${spindle()}
  </svg>`
}
