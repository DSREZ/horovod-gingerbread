import type {ReactNode} from 'react'
import {playableNotes} from '@synth/config/keymap'

// The rising scale follows the change of mood, from a grumble to a cheer.
const padNotes = [
  [48,'До','Фу'], [50,'Ре','Фыр'], [52,'Ми','Пф'], [53,'Фа','Хм'],
  [55,'Соль','Хе'], [57,'Ля','Хи'], [59,'Си','Ха'], [60,'До','Ура!']
] as const

function Casework() {
  return <div aria-hidden="true" className="console-case">
    <i className="console-cheek left"/><i className="console-cheek right"/>
    <i className="console-pin nw"/><i className="console-pin ne"/>
    <i className="console-pin sw"/><i className="console-pin se"/>
    <svg className="case-engraving" viewBox="0 0 116 12" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round">
        <path d="M2 6h32c7 0 12 0 18-1m-31 1q9 8 15 0-7-7-15 0Zm13 0q7 6 13-1-6-5-13 1Zm22 0 2-4 2 4-2 4-2-4Zm6-1c6 1 10 1 18 1h34M69 5q7-5 13 1-7 5-13-1Zm13 1q7-7 14 0-8 7-14 0Z"/>
      </g>
    </svg>
  </div>
}

export function PadBank({face}: {face?: (index: number) => ReactNode}) {
  return <div className="hv-pad-rail" role="group" aria-label="Восемь игровых пэдов">
    {padNotes.map(([midi,name,syllable],index)=>{
      const key = playableNotes.find(note=>note.midi === midi)!
      return <div className="hv-keyway" key={midi}>
        <button type="button" className="hv-pad" data-pad={midi} aria-pressed={false}
          aria-keyshortcuts={key.shortcut}
          title={name+' · '+key.pitch+' · '+key.shortcut}
          aria-label={syllable+', '+name+', '+key.pitch+', клавиша '+key.shortcut}>
          {face?.(index)}
          <span className="pad-pitch">{syllable}</span><span className="pad-shortcut" aria-hidden="true">{key.shortcut}</span>
        </button>
      </div>
    })}
  </div>
}

interface RotaryProps {
  id: 'rotation'|'dist'|'cutoff'|'echo'
  label: string
  max: number
  min?: number
  unit?: string
  hint: string
}
function Rotary({id,label,max,min=0,unit='',hint}: RotaryProps) {
  return <div className={'hv-rotary hv-'+id} title={hint}>
    <div className="hv-dial">
      <svg className="hv-scale" viewBox="0 0 80 80" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="1.3">
          {Array.from({length:13},(_,i)=><path key={i} d={i%3?'M40 5v2.6':'M40 3.5v4.8'}
            transform={'rotate('+(-120+i*20)+' 40 40)'}/>)}
        </g>
      </svg>
      <span className="hv-dial-cap" aria-hidden="true"><i/></span>
      <input type="range" id={id} min={min} max={max} step={id==='echo' ? 0.5 : 1} defaultValue={min} data-scale={id==='cutoff'?'log':undefined} aria-labelledby={'hv-'+id+'-label'}/>
    </div>
    <div className="knob-legend"><label id={'hv-'+id+'-label'} htmlFor={id}>{label}</label>
      <output id={id+'-value'} htmlFor={id}>0{unit}</output></div>
  </div>
}

function RecordOutputScale() {
  return <svg className="output-arc" viewBox="0 0 150 150" aria-hidden="true">
      <defs>
        <linearGradient id="level-band"><stop stopColor="#634631"/><stop offset=".72" stopColor="#76503c"/>
          <stop offset="1" stopColor="#9b4137"/></linearGradient>
      </defs>
      <path d="M17.8 59.7A59.3 59.3 0 0 1 132.2 59.7" fill="none" stroke="#ebc893" strokeWidth="8.4" strokeLinecap="round"/>
      <path d="M17.8 59.7A59.3 59.3 0 0 1 132.2 59.7" fill="none" stroke="url(#level-band)" strokeWidth="1.3"/>
      <path d="M124.8 42.8Q130.2 51.4 132.2 59.7" fill="none" stroke="#b6383d" strokeWidth="3.1"/>
      <g stroke="#67442e" strokeWidth="1.5">
        {Array.from({length:19},(_,i)=><path key={i} transform={'rotate('+(-74+i*148/18)+' 75 75)'} d={i%3?'M75 14v3':'M75 12v6'}/>)}
      </g>
      <g className="vu-scale-labels" fill="#67442e" textAnchor="middle">
        <text x="12" y="46">−48</text><text x="75" y="9.5">−24</text><text x="137" y="46">0</text>
      </g>
      <g id="needle"><path d="m15.8 63.1 13.8 1.5-10.6-7.2Z" fill="#91323b" stroke="#f8d5a1" strokeWidth=".7"/></g>
    </svg>
}

function LevelDial({scale}: {scale: ReactNode}) {
  return <div className="level-and-trigger">
    {scale}
    <span className="level-label">Выход · дБ</span>
    <button type="button" id="steal" className="hv-steal" aria-pressed={false}>
      <svg className="steal-mark" viewBox="0 0 50 31" aria-hidden="true">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 8H29a7 7 0 1 1-7 7" fill="none" stroke="#632d23" strokeWidth="6"/>
          <path d="M5 8H29a7 7 0 1 1-7 7" fill="none" stroke="#fff1d2" strokeWidth="3.5"/>
          <path d="M5 8H29a7 7 0 1 1-7 7" fill="none" stroke="#c52d3f" strokeWidth="3.5" strokeDasharray="3.5 4.5" strokeLinecap="butt"/>
          <circle cx="23" cy="16" r="3.5" fill="none" stroke="#753f1d" strokeWidth="2"/>
          <circle cx="23" cy="24" r="6.8" fill="#b92337" stroke="#7f2521" strokeWidth="1.5"/>
          <path d="m19.4 23 3.6-2 3.6 2-3.6 2Z" fill="#ffeac8"/>
          <path d="m13 19-4 3m6 3-3 3" stroke="#943c2e" strokeWidth="1.8"/>
        </g>
      </svg>
      <span data-label="">Стащить</span>
    </button>
  </div>
}

function DriveFader() {
  return <div className="hv-slide">
    <div className="hv-slide-top"><label htmlFor="drive">Фанк <span aria-hidden="true">→</span> техно</label>
      <output id="drive-value" htmlFor="drive">0 %</output></div>
    <div className="hv-slide-channel"><div className="hv-fader-grain" aria-hidden="true"/>
      <input id="drive" type="range" min={0} max={100} step={1} defaultValue={0} aria-label="Фанк → техно"/></div>
    <div className="hv-slide-marks" aria-hidden="true">{Array.from({length:7},(_,i)=><i key={i}/>)}</div>
  </div>
}

export function Console({outputScale = <RecordOutputScale/>, padFace}: {outputScale?: ReactNode, padFace?: (index: number) => ReactNode}) {
  return <section className="hv-console biscuit-console" aria-label="Игровой пульт">
    <Casework/>
    <div className="hv-desk">
      <PadBank face={padFace}/><LevelDial scale={outputScale}/>
      <div className="hv-fittings">
        <div className="rotary-bank" role="group" aria-label="Регуляторы">
          <Rotary id="rotation" label="Сдвиг" max={15} hint="Сдвиг рисунка выбранного голоса в шагах"/>
          <Rotary id="dist" label="Рык" max={100} unit=" %" hint="Перегруз баса «Гр-р»"/>
          <Rotary id="cutoff" label="Фильтр" min={35} max={19800} unit=" Гц" hint="Частота среза выбранного голоса"/>
          <Rotary id="echo" label="Эхо" max={100} unit=" %" hint="Посыл выбранного голоса на эхо в темпе"/>
        </div>
        <DriveFader/>
      </div>
    </div>
  </section>
}
