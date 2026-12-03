import {createElement, useLayoutEffect, useRef} from 'react'
import {renderWreath, symbolPrefix, diskName, confectionery} from '@instrument'

import {VoiceConfection} from './Confectionery'

const parser = new DOMParser()

function readSvg(markup: string): SVGSVGElement {
  // The source is packaged instrument artwork.
  const node = parser.parseFromString(markup, 'text/html').querySelector('svg')
  if (!node) throw new Error('В музыкальном инструменте отсутствует векторный рисунок.')
  return node
}

function geometry(node: Element) {
  return {__html: node.innerHTML}
}

const rings = [...readSvg(renderWreath()).children]

function StaticLayer({node}: {node: Element}) {
  return createElement(node.localName, {
    className: node.getAttribute('class') ?? undefined,
    transform: node.getAttribute('transform') ?? undefined,
    fill: node.getAttribute('fill') ?? undefined,
    strokeWidth: node.getAttribute('stroke-width') ?? undefined,
    'aria-hidden': true,
    dangerouslySetInnerHTML: geometry(node)
  })
}

function Ornament({drawing}: {drawing: Element}) {
  const track = drawing.getAttribute('data-track')!
  const index = drawing.getAttribute('data-index')!
  return <g className={drawing.getAttribute('class')!} data-track={track} data-index={index}
    role="button" tabIndex={-1} aria-pressed={false} aria-label={drawing.getAttribute('aria-label')!}
    transform={drawing.getAttribute('transform')!} dangerouslySetInnerHTML={geometry(drawing)}/>
}

function Ring({drawing}: {drawing: Element}) {
  return <g className={drawing.getAttribute('class')!}>
    {Array.from(drawing.children, (node,i) => node.hasAttribute('data-index')
      ? <Ornament key={node.getAttribute('data-index')!} drawing={node}/>
      : <StaticLayer key={'wire-'+i} node={node}/>)}
  </g>
}

const voices = [
  { id: 'bell', name: 'Стекло' },
  { id: 'bass', name: 'Бас' },
  { id: 'kick', name: 'Бочка' }
] as const

type VoiceId = typeof voices[number]['id']

// Each biscuit uses the same voice colour as its groove.
function Sweet({voice}: {voice: VoiceId}) {
  return <svg className="voice-sweet" viewBox="-22 -22 44 44" aria-hidden="true">
    <use href={symbolPrefix+voice}/>
  </svg>
}

function LabelsCord() {
  return <svg className="voice-cord" viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 2Q48 14 80 8T154 10T233 9Q271 9 298 2" fill="none" stroke="#523f2e" strokeWidth="3.8" strokeLinecap="round"/>
    <path d="M2 1Q48 13 80 7T154 9T233 8Q271 8 298 1" fill="none" stroke="#659163" strokeWidth="2.8" strokeLinecap="round"/>
    <path d="M2 1Q48 13 80 7T154 9T233 8Q271 8 298 1" fill="none" stroke="#f0d3a1" strokeWidth="1.9" strokeDasharray="2.1 4.6"/>
  </svg>
}

function IcingTag({voice}: {voice: VoiceId}) {
  const edge = 'M12 4Q15 2 20 3H103Q109 3 110 7Q110 10 114 11Q120 13 117 18Q115 21 118 23Q120 26 117 30Q114 32 115 35Q115 39 110 40Q108 44 102 43H18Q10 45 8 40Q2 39 4 34Q5 31 2 29Q-1 25 2 22Q4 19 2 17Q0 12 5 10Q9 9 9 7Z'
  return <svg className="voice-tag" viewBox="0 0 120 47" preserveAspectRatio="none" focusable="false" aria-hidden="true">
    <path d={edge} transform="translate(0 2.1)" fill="#704026" stroke="#78472f" strokeWidth="1"/>
    <path d={edge} fill="#c68d59" stroke="#895331" strokeWidth="1.2"/>
    <path d="M13 8Q18 5 24 6h76q7-.6 8 4.1c0 2.8 6.1 2.7 5 6.1-.8 2.6-2.4 4.5.2 6.7q3.7 3-1 6.2c-2.6 1.8 1.8 6.1-4.4 8.4q-3.8 3.1-9 2.1h-74q-9.2 1.9-11.9-2.4-1.8-2.8-5-3.4c2.3-6.2-2.2-6.4-2.1-10.3 0-4.2 4-4.6 2.1-8.4q-1.5-3.3 3-4.4Z"
      className={'voice-icing icing-'+voice} stroke="#e5c495" strokeWidth=".85"/>
    <path d="M15 10q1.6-1.7 5.2-1.4h74M18 37.7h76" stroke="#fff3d5" fill="none" strokeWidth="1.1" strokeLinecap="round" opacity=".82"/>
    <g fill="#ae774b"><circle cx="7" cy="24" r=".8"/><circle cx="111.6" cy="25" r="1"/><circle cx="107.4" cy="34.2" r=".7"/></g>
  </svg>
}

export function Wreath() {
  const platter = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const disk = platter.current
    if (!disk) return
    // A stopped transport resets its read-head. The icing snowflake holds its last position.
    const matchReelToStep = () => {
      const step = Number(disk.dataset.playingStep)
      if (step >= 0) disk.style.setProperty('--reel-angle', (step * 22.5) + 'deg')
    }
    const clock = new MutationObserver(matchReelToStep)
    clock.observe(disk, {attributes: true, attributeFilter: ['data-playing-step']})
    matchReelToStep()
    return () => clock.disconnect()
  }, [])
  return <section className="wreath-stage" aria-label="Круговой секвенсор на три голоса">
    <svg ref={platter} id="instrument-wreath" viewBox="20 20 600 600" role="group"
      aria-label={diskName} data-playing-step="-1">
      {rings.map((node,i)=>node.classList.contains('wr-lane')
        ? <Ring key={i} drawing={node}/>
        : <StaticLayer key={i} node={node}/>)}
    </svg>
    <div className="voice-legend" role="group" aria-label="Голос для игры и настройки">
      {!confectionery && <LabelsCord/>}
      {voices.map(({id, name}) =>
        <button key={id} type="button" data-ring-voice={id} aria-pressed={id === 'bell'}>
          <span className="sweet-tag">
            {confectionery ? <VoiceConfection voice={id}/> : <IcingTag voice={id}/>}
            {!confectionery && <Sweet voice={id}/>}
            <span className="sweet-name">{name}</span>
            <svg className="sweet-check" viewBox="0 0 14 14" focusable="false" aria-hidden="true">
              <circle cx="7" cy="7" r="6.35" fill="#365e42"/>
              <path d="m3.8 7.3 2.1 2.1 4.5-5" fill="none" stroke="#fff3d9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </span>
        </button>)}
    </div>
  </section>
}
