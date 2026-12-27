import {Console} from './Console'
import {GingerbreadPadFace} from './GingerbreadPadFace'

// The cutter keeps a saddle between the key bed and the circular level control.
const shell = 'M23 85C31 49 62 35 110 33C195 30 275 35 367 20C414 12 449 13 476 29C492 39 502 57 524 57C549 57 560 27 594 17C642 3 688 26 704 69C720 108 704 155 672 176C635 202 595 181 565 189C541 196 533 212 544 232C560 260 551 287 524 305C494 324 450 320 405 321L112 333C44 338 9 313 10 268C11 225 8 135 23 85Z'
const inside = 'M31 91C40 58 67 47 111 45C208 41 282 45 372 30C417 22 451 25 471 40C493 56 503 71 525 69C553 68 568 38 596 29C639 16 679 35 693 73C707 111 691 147 666 164C637 184 599 172 567 177C532 182 514 209 531 238C544 261 538 280 518 293C493 309 450 308 404 309L113 320C53 324 22 307 22 267C22 224 17 142 31 91Z'

function BiscuitShell() {
  return <>
    <svg className="hv-case-art" viewBox="0 0 720 345" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <path id="ginger-outline" d={shell}/>
        <clipPath id="ginger-clip" clipPathUnits="objectBoundingBox">
          <use href="#ginger-outline" transform="scale(.001388889 .002898551)"/>
        </clipPath>
        <filter id="ginger-icing" x="-4%" y="-5%" width="108%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".095" numOctaves="2" result="random"/>
          <feDisplacementMap in="SourceGraphic" in2="random" scale="2.4" xChannelSelector="R" yChannelSelector="B"/>
        </filter>
        <linearGradient id="ginger-edge" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#914a2d"/><stop offset=".6" stopColor="#af6437"/><stop offset="1" stopColor="#824727"/>
        </linearGradient>
      </defs>
      <use href="#ginger-outline" transform="translate(0 5)" fill="url(#ginger-edge)" stroke="#754329" strokeWidth="2"/>
      <use href="#ginger-outline" fill="#bd793f"/>
    </svg>
    <div className="biscuit-surface" aria-hidden="true"/>
    <svg className="biscuit-icing" viewBox="0 0 720 345" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#ginger-icing)">
        <path d={inside} transform="translate(0 1.8)" stroke="#9b5b34" strokeWidth="4.2"/>
        <path d={inside} stroke="#f4dfb9" strokeWidth="4.7"/>
        <path d="M38 74C52 53 78 46 110 45M568 47C585 29 607 23 632 25M528 280C519 297 501 302 482 305" stroke="#fff0ce" strokeWidth="3.1"/>
      </g>
    </svg>
  </>
}

// The moving pointer and the peppermint key share the same centre (75, 70).
function GingerOutputScale() {
  const arc = 'M22.84 83.98A54 54 0 1 1 127.16 83.98'
  return <svg className="output-arc" viewBox="0 0 150 150" aria-hidden="true">
    <g fill="none" strokeLinecap="round">
      <path d={arc} stroke="#875638" strokeWidth="6.8" transform="translate(0 1.1)"/>
      <path d={arc} stroke="#f7e2b8" strokeWidth="5.8"/>
      <path d="M119.24 39.04A54 54 0 0 1 127.16 83.98" stroke="#ae4544" strokeWidth="3.2"/>
    </g>
    <g stroke="#69422e" strokeWidth="1.25" strokeLinecap="round">
      {Array.from({length:19},(_,i)=><path key={i}
        d={i%3 ? 'M75 14.8v2.3' : 'M75 13v5.5'}
        transform={'rotate('+(-105+i*210/18)+' 75 70)'}/>)}
    </g>
    <g className="vu-scale-labels" textAnchor="middle">
      <text x="21" y="99">−48</text><text x="75" y="9">−24</text><text x="129" y="99">0</text>
    </g>
    <g id="needle"><path transform="rotate(-105 75 70)" d="M75 16.5 72 26.2 78 26.2Z"
      fill="#982e39" stroke="#fff0ca" strokeWidth=".75" strokeLinejoin="round"/></g>
  </svg>
}

export function GingerConsole() {
  return <div className="ginger-controller">
    <BiscuitShell/>
    <Console outputScale={<GingerOutputScale/>} padFace={index=><GingerbreadPadFace index={index}/>}/>
  </div>
}
