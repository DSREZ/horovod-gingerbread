import goldBauble from './assets/hand-bauble.png'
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
const lanes: Lane[] = [
  { voice: 'bell', name: 'Стекло', radius: 207 },
  { voice: 'bass', name: 'Бас', radius: 159 },
  { voice: 'kick', name: 'Бочка', radius: 111 }
]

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
  <image id="wr-stolen-glass" href="${goldBauble}" x="-15" y="-17.2" width="30" height="34.4"/>
  <linearGradient id="wr-sugar-label" x1=".1" x2=".5" y2="1"><stop stop-color="#fff0ca"/><stop offset=".62" stop-color="#f2daaa"/><stop offset="1" stop-color="#dcb683"/></linearGradient>
  <radialGradient id="wr-berry-caramel" cx=".32" cy=".22" r=".86">
    <stop stop-color="#fa6870"/><stop offset=".48" stop-color="#d52b46"/><stop offset=".84" stop-color="#ae183a"/><stop offset="1" stop-color="#701e35"/>
  </radialGradient>
  <radialGradient id="wr-milk-caramel" cx=".35" cy=".24" r=".86">
    <stop stop-color="#fffcdf"/><stop offset=".65" stop-color="#fff1c9"/><stop offset="1" stop-color="#ddb98f"/>
  </radialGradient>
  <linearGradient id="wr-mint-paper" x1=".2" y1="0" x2=".38" y2="1">
    <stop stop-color="#97caaa"/><stop offset=".25" stop-color="#5eaa88"/><stop offset=".64" stop-color="#287060"/><stop offset="1" stop-color="#174d43"/>
  </linearGradient>
  <linearGradient id="wr-foil-fold" x1="0" y1="0" x2=".08" y2="1">
    <stop stop-color="#9fc9a9"/><stop offset=".32" stop-color="#44856e"/><stop offset=".55" stop-color="#82bc99"/><stop offset="1" stop-color="#336956"/>
  </linearGradient>
  <linearGradient id="wr-stamp-depth" x2=".32" y2="1">
    <stop stop-color="#643622"/><stop offset=".48" stop-color="#95562f"/><stop offset="1" stop-color="#bb8249"/>
  </linearGradient>
  <path id="wr-peppermint-ribbon" d="M0 0C-3.6-4.8-3.4-10.4.5-14A14 14 0 0 1 6.8-12.2C1.1-9.6-2.1-4.4 0 0Z"/>
  <g id="wr-candy-bell">
    <ellipse cy="1.8" rx="15.7" ry="15.2" fill="#683526"/>
    <circle r="15.1" fill="url(#wr-berry-caramel)" stroke="#67263a" stroke-width="1.1"/>
    <g fill="url(#wr-milk-caramel)">${Array.from({length: 7}, (_, i) => `<use href="#wr-peppermint-ribbon" transform="rotate(${(i * 360 / 7).toFixed(3)})"/>`).join('')}</g>
    <path d="M-11.3-6.6q2.3-4.5 7.2-5.8" fill="none" stroke="#fff8de" opacity=".8" stroke-width="1.25" stroke-linecap="round"/>
  </g>
  <g id="wr-wrapped-end" stroke-linejoin="round">
    <path d="M-8-.2-19-7.8l1.3 4.3-2 2 1.5 2.2-1.4 3.2.9 3.7L-8 2.5Z" fill="url(#wr-foil-fold)" stroke="#375440" stroke-width="1.1"/>
    <path d="m-17.5-4.3 6.5 4m-7 1.6 6.8-.4m-6.4 4.3 5.9-3" fill="none" stroke="#c3d5a6" stroke-linecap="round" stroke-width=".95"/>
  </g>
  <g id="wr-candy-bass" transform="rotate(-9)">
    <use href="#wr-wrapped-end"/><use href="#wr-wrapped-end" transform="scale(-1 1)"/>
    <rect x="-10.7" y="-8.3" width="21.4" height="19.4" rx="6.1" fill="#58432c"/>
    <rect x="-10.8" y="-10.2" width="21.6" height="19.2" rx="6.4" fill="url(#wr-mint-paper)" stroke="#264e40" stroke-width="1.2"/>
    <path d="M-2.9-9.5h5.7v17.8h-5.7Z" fill="url(#wr-milk-caramel)"/>
    <path d="M-7.9-5.3q.4-2.1 2.5-2.7m9.8.1 2 .7" fill="none" stroke="#d4edc9" stroke-linecap="round" stroke-width="1.35"/>
  </g>
  <path id="wr-biscuit-star" d="M-1-14.1q1-2 2.1.1l3.7 7.6 8.5 1.3q2.1.3.6 1.9l-6.2 6 1.5 8.6q.4 1.9-1.3 1L0 8.3l-7.7 4.1q-1.7.8-1.4-1l1.5-8.6-6.3-6.1q-1.5-1.6.7-1.9l8.5-1.2Z"/>
  <g id="wr-candy-kick" stroke-linejoin="round">
    <use href="#wr-biscuit-star" transform="translate(.5 2)" fill="#764027" stroke="#75412b" stroke-width="1.4"/>
    <use href="#wr-biscuit-star" fill="#db9b55" stroke="#77452e" stroke-width="1.4"/>
    <use href="#wr-biscuit-star" transform="scale(.85)" fill="#fff0c6" stroke="#faf2d6" stroke-width=".8"/>
    <path d="m0-8.4 2.4 5 5.6.8L4 1.3l1 5.5L0 4.3l-5 2.5 1-5.5-4-3.9 5.6-.8Z" fill="#dda249"/>
    <path d="M0-8.4v8.2l-2.4-3.6ZM8-2.6 0-.2l4 1.5ZM0-.2v4.5l-5 2.5Z" fill="#f8d67e"/>
    <circle r="1.4" cy="-.35" fill="#fff0b9"/>
  </g>
  <ellipse id="wr-imprint-bell" rx="4.5" ry="3.9"/>
  <rect id="wr-imprint-bass" x="-5.4" y="-2.8" width="10.8" height="5.6" rx="2.5" transform="rotate(-9)"/>
  <path id="wr-imprint-kick" d="m0-4.1 4.6 3.8L.5 3.8l-4.8-3.5Z"/>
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
    const [x,y] = polar(231,angle)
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
  const arrowX = lane.voice === 'bass' ? 21 : 17
  return `<g class="wr-step wr-${lane.voice}" role="button" tabindex="-1" aria-pressed="false" data-track="${lane.voice}" data-index="${index}" aria-label="${lane.name}, шаг ${index+1}" transform="translate(${coords(p)})">
    <title>${lane.name} · ${String(index+1).padStart(2,'0')}</title>
    <g class="wr-socket" aria-hidden="true" stroke="none">
      <use href="#wr-imprint-${lane.voice}" transform="translate(0 .75)" fill="#d9a66b" stroke="#e3b77a" stroke-width="1.3"/>
      <use href="#wr-imprint-${lane.voice}" fill="url(#wr-stamp-depth)" stroke="#714226" stroke-width=".95"/>
    </g>
    <path class="wr-current" d="M${-arrowX} 0l-5.2-4.3v8.6Zm${2 * arrowX} 0 5.2-4.3v8.6Z" stroke-linejoin="round"/>
    <g class="wr-bauble"><use href="#wr-candy-${lane.voice}"/></g>
    <g transform="rotate(${angle})">
      <path class="wr-pick" d="M-15-18H-20v6m35 30h5v-6"/>
      <g class="wr-tie"><path d="M-12-14q-8-9-13-7 0 7 13 10l-7 4 11-3" fill="none" stroke="#a24c58" stroke-width="2" stroke-linejoin="round"/></g>
      <g class="wr-hole"><path d="M-12-8Q-1 2 9-11M0-4q-3 12 5 17l4 4" fill="none" stroke="#fff0cb" stroke-width="3" stroke-linecap="round"/></g>
      <path class="wr-answer" d="M-16-11q12-9 25-3m-17 27q13 5 23-4"/>
    </g>
    
    ${lane.voice !== 'kick' ? '<use class="wr-gold-orb" href="#wr-stolen-glass"/>' : ''}
    ${lane.voice==='kick'?'':`<text class="wr-transfer-number" x="17" y="-12" aria-hidden="true">${String(index+1).padStart(2,'0')}</text>`}
    <path d="${hit}" fill="transparent" pointer-events="all"/>
  </g>`
}

function laneRing(lane: Lane): string {
  return `<g class="wr-lane wr-wire-${lane.voice}">${groove(lane)}${Array.from({length:16},(_,i)=>note(lane,i)).join('')}</g>`
}

function spindle() {
  return `<g class="wr-hub wr-illustration" transform="translate(${cx} ${cy})">
    <image class="fir-biscuit" href="${firBiscuit}" x="-65" y="-85" width="130" height="130"/>
    <g class="wr-nameplate">
      <path class="wr-filigree" d="M-50 57q6-.8 10-6m-8 5q3 2 7 1m91 0q-6-.8-10-6m8 5q-3 2-7 1" fill="none" stroke="#ffefd0" stroke-width="1.6" stroke-linecap="round"/>
      <text id="hub-caption" class="wr-unit" x="0" y="49" text-anchor="middle">Стекло</text>
      <text id="beat" x="-2.5" y="74.5" text-anchor="end">16</text>
      <text class="wr-total" x="1.5" y="73.5">/ 16</text>
    </g>
  </g>`
}

export function renderWreath(): string {
  return `<svg id="instrument-wreath" viewBox="0 0 640 640" role="group" aria-label="Пряничная пластинка. Три дорожки по шестнадцать шагов" data-playing-step="-1">
    ${definitions}
    ${dialMarkings()}
    <g class="wr-illustration wr-runner"><path d="M320 94v129" stroke="#6d3728" stroke-width="3.7"/><path d="M320 94v129" stroke="#fff1d2" stroke-width="2.1"/><path d="M320 94v129" stroke="#b64b40" stroke-width="2.1" stroke-dasharray="5 9"/><path d="M316 93l4 8 4-8Z" fill="#fff1ce" stroke="#713b2a" stroke-width="1.2"/></g>
    ${lanes.map(laneRing).join('')}
    ${spindle()}
  </svg>`
}
