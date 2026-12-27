import type {CSSProperties} from 'react'

type SnowField = {
  name: string
  seconds: number
  offset: number
  wind: number
  flakes: ReadonlyArray<readonly [number, number, number]>
}

const fields: SnowField[] = [
  {name:'far',seconds:15,offset:6.4,wind:13,flakes:[
    [24,48,1.25],[71,127,.9],[103,39,1.35],[149,165,1.3],[211,92,1.05],
    [279,169,1.4],[326,56,.95],[360,134,1.1],[413,30,1.2],[486,108,1.1],
    [531,23,.9],[596,166,1.2],[636,80,.9]
  ]},
  {name:'middle',seconds:10.2,offset:7.5,wind:25,flakes:[
    [-6,137,1.6],[53,51,1.9],[116,156,2.2],[173,72,1.8],[259,185,2.1],
    [321,36,2.1],[379,139,1.8],[455,70,2.05],[551,156,1.75],[618,28,1.9]
  ]},
  {name:'near',seconds:7.9,offset:3.6,wind:32,flakes:[
    [14,128,2.6],[102,48,2.55],[188,154,2.8],[304,100,2.4],[412,31,2.85],
    [484,150,2.45],[607,80,2.65]
  ]}
]

// Adjacent copies meet at the same coordinates at the loop boundary.
export function SnowWindow() {
  return <div className="snow-window" aria-hidden="true">
    <div className="snow-window-bank"/>
    <svg className="street-snowfall" viewBox="0 0 640 200" preserveAspectRatio="none" focusable="false">
      <defs>{fields.map(field=>
        <g key={field.name} id={'hv-snow-'+field.name}>{field.flakes.map(([x,y,r])=>
          <circle key={x} cx={x} cy={y} r={r}/>)}</g>)}</defs>
      {fields.map(({name,wind,seconds,offset})=>
        <g key={name} className={'snow-window-flakes snow-'+name} style={{
          '--wind':wind+'px',animationDuration:seconds+'s',animationDelay:'-'+offset+'s'
        } as CSSProperties}>
          <use href={'#hv-snow-'+name} x={-wind} y="-200"/>
          <use href={'#hv-snow-'+name}/>
        </g>)}
    </svg>
  </div>
}
