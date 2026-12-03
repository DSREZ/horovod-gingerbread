type SweetVoice = 'bell'|'bass'|'kick'

/** The two shallow confectionery tins share a rolled rim and four small brass pins. */
export function SweetTray({transport = false}: {transport?: boolean}) {
  const id = transport ? 'transport' : 'voices'
  const rim='M24 5Q30 1 45 3H323Q341 2 348 10L355 18Q360 26 357 44L353 52Q348 62 331 63L35 64Q17 63 10 55L6 48Q1 36 4 23Q8 9 24 5Z'
  return <svg className={transport?'pastry-transport-tray':'voice-cord pastry-voice-tray'} viewBox="0 0 362 69" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id+'-tin'} x2=".16" y2="1"><stop stopColor={transport ? "#a16757" : "#647d61"}/><stop offset=".17" stopColor={transport ? "#83454a" : "#365949"}/><stop offset=".78" stopColor={transport ? "#663741" : "#254d40"}/><stop offset="1" stopColor={transport ? "#743e43" : "#315141"}/></linearGradient></defs>
    <path d={rim} transform="translate(0 2)" fill="#674329" stroke="#694731" strokeWidth="1.4"/>
    <path d={rim} fill={'url(#'+id+'-tin)'} stroke="#97714a" strokeWidth="2.4"/>
    <path d="M19 11q8-4.5 18-4h287q17-1 23 8m-3 40q-5 4-17 4H35q-12 0-18-5" fill="none" stroke="#d8bb80" strokeWidth="1.4" strokeLinecap="round"/>
    {[15,347].flatMap(x=>[24,44].map(y=><g key={x+'-'+y}><path d={`M${x-2.1} ${y}l2-3 2 3-2 3Z`} fill="#dbbc79"/><circle cx={x-.3} cy={y-.8} r=".75" fill="#ffdfa1"/></g>))}
  </svg>
}

// The spiral is built from eight swept sugar ribbons. The folded paper on the
// right stays optically quiet under the separate, selectable voice name.
const recipes = {
  bell: {ink:'#621c32', edge:'#401125', bright:'#e64e55', sugar:'#b61636', deep:'#801126'},
  bass: {ink:'#1c473d', edge:'#13352d', bright:'#55a88a', sugar:'#248068', deep:'#175743'},
  kick: {ink:'#573021', edge:'#3c211c', bright:'#f1a151', sugar:'#c86a24', deep:'#9a471c'}
} as const

export function VoiceConfection({voice}: {voice: SweetVoice}) {
  const recipe = recipes[voice]
  const id = 'bonbon-' + voice
  const seam = 'M22 17Q26 8 38 8H149Q161 8 166 17Q170 26 167 43Q165 53 153 54H36Q24 53 21 44Q17 30 22 17Z'
  const foil = 'M23 24L5 13L6 18L2 20L5 24L2 28L5 32L2 36L5 40L3 44L7 48L5 51L24 40Z'
  return <svg className="voice-tag wrapped-mint" viewBox="0 0 188 64" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id+'-foil'} x1="0" y1="0" x2=".15" y2="1">
        <stop stopColor="#a97038"/><stop offset=".2" stopColor="#f6d696"/><stop offset=".41" stopColor="#d0a053"/>
        <stop offset=".54" stopColor="#f9dea3"/><stop offset=".73" stopColor="#c7954e"/><stop offset="1" stopColor="#90632f"/>
      </linearGradient>
      <radialGradient id={id+'-sugar'} cx=".37" cy=".24" r=".78">
        <stop stopColor={recipe.bright}/><stop offset=".68" stopColor={recipe.sugar}/><stop offset="1" stopColor={recipe.deep}/>
      </radialGradient>
      <radialGradient id={id+'-cream'} cx=".33" cy=".2" r=".9">
        <stop stopColor="#fffbe6"/><stop offset=".7" stopColor="#fff1d4"/><stop offset="1" stopColor="#d5ae82"/>
      </radialGradient>
      <g id={id+'-fold'}>
        <path d={foil} fill={'url(#'+id+'-foil)'} stroke="#80502f" strokeWidth="1.15" strokeLinejoin="round"/>
        <path d="M6 20l15 8M5 29l16 2M6 44l15-8" fill="none" stroke="#9d703e" strokeWidth="1.2"/>
        <path d="M6 23l13 6M6 39l14-5" fill="none" stroke="#fff0c2" strokeWidth="1.4"/>
      </g>
    </defs>
    <use href={'#'+id+'-fold'}/><use href={'#'+id+'-fold'} transform="translate(188) scale(-1 1)"/>
    <path d={seam} transform="translate(0 2)" fill={recipe.edge} stroke="#805235" strokeWidth="1.4"/>
    <path d={seam} fill={recipe.ink} stroke="#e6c993" strokeWidth="1.6"/>
    <g transform="translate(47 30.5)">
      <circle cy="1.6" r="17.7" fill={recipe.deep}/>
      <circle r="17" fill={'url(#'+id+'-sugar)'}/>
      {Array.from({length:8},(_,i)=><path key={i} d="M0 0C.5-5.4 4.8-12.4 5.9-16A17 17 0 0 1 11.8-12.2C7.8-9.5 2-5.4 0 0Z" fill={'url(#'+id+'-cream)'} transform={'rotate('+i*45+')'}/>)}
      <path d="M-12.5-8.5q3-5 9-6.1" fill="none" stroke="#fff9e6" strokeOpacity=".75" strokeWidth="1.4" strokeLinecap="round"/>
    </g>
  </svg>
}

/** The play wafer has fluted ends. Auto is cast in a peppermint-striped mould. */
export function TransportConfection({kind}: {kind:'play'|'auto'}) {
  const play = kind === 'play'
  const id = 'pastry-cap-'+kind
  const edge = play
    ? 'M13 8q9-6 19-5h39q9 0 14 5l9 2-1 7 4 5-4 6 1 6-9 2q-6 6-16 6H28q-10 0-16-6l-8-.3 1-7-3-5 4-6-1-6Z'
    : 'M13 6Q24 1 42 3q13 .5 17 6l2 6q6 8 0 15l-3 7q-7 6-24 6-15 0-23-5l-4-7Q0 24 6 16l2-6Z'
  return <svg className={'pastry-keyface pastry-'+kind} viewBox={play?'0 0 100 47':'0 0 66 47'} preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1="0" x2=".22" y2="1"><stop className="pastry-gloss"/><stop offset=".38" className="pastry-fill"/><stop offset="1" className="pastry-base"/></linearGradient>
      <clipPath id={id+'-clip'}><path d={edge}/></clipPath>
    </defs>
    <path d={edge} transform="translate(0 2.8)" fill="#57382e"/>
    <path d={edge} fill={'url(#'+id+')'} stroke="#74452e" strokeWidth="1.6"/>
    {play ? <g fill="none" strokeLinecap="round">
      <path d={edge} transform="translate(4.4 2.5) scale(.91 .86)" stroke="#fff0cd" strokeWidth="1.4"/>
      <path d="M9 14l4 3m-5 7 4 .6M87 16l4-2m-3 11 3-.8" stroke="#a75358" strokeWidth="1.8"/>
      <path d="M25 8q17-3 29-1.7" stroke="#fff5d9" strokeWidth="2.1" opacity=".8"/>
    </g> : <g clipPath={'url(#'+id+'-clip)'}>
      <g stroke="#e8edd0" strokeWidth="5" opacity=".82">{[0,1,2,3,4,5,6,7].map(i=><path key={i} d={`M${i*14-32} 52l37-58`}/>)}</g>
      <path className="pastry-glaze" d="M13 16q3-7 13-8h15q12 .5 15 9 3 10-3 16-4.8 5-16 5H26q-10 0-14-7-3-8 1-15Z" stroke="#777e51" strokeWidth="1.1"/>
      <path d="M18 15q5-5 13-4h7" fill="none" stroke="#fff4cf" strokeWidth="1.6" strokeLinecap="round"/>
    </g>}
  </svg>
}
