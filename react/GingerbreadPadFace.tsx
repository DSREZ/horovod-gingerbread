// The cutter leaves a shallow scallop where each neighbouring press touches it.
const cutter = 'M20 4Q26 1 33 3Q40 1 47 3Q54 1 61 3Q68 1 75 3Q82 1 89 3Q97 1 103 4Q108 4 110 9Q116 11 115 18Q119 23 116 29Q119 35 116 41Q119 48 115 53Q117 60 111 63Q109 69 102 69Q96 73 89 70Q82 73 75 70Q68 73 61 70Q54 73 47 70Q40 73 33 70Q26 73 20 69Q13 70 11 64Q5 62 6 55Q2 50 5 43Q2 36 5 30Q2 23 6 18Q4 11 11 9Q13 4 20 4Z'
const rim = 'M24 10Q60 8.5 97 10C105 10 109 15 109 22Q110 37 109 51C109 59 105 63 97 63Q60 65 24 63C16 63 11 59 11 51Q10 37 11 22C11 15 16 10 24 10Z'
const vanilla = '#fff0c8'

// Motifs sit on the rim's centre line. Their inward extent is at most four units.
const piping = [
  {name:'Арки', sugar: vanilla, motif:<path d="M-7 0Q0 8 7 0" fill="none" stroke="currentColor" strokeWidth="2.6"/>},
  {name:'Жемчуг', sugar:'#ffc1c0', motif:<><circle r="2.8" fill="currentColor"/><circle cx="7" r="1.55" fill={vanilla}/></>},
  {name:'Хвоя', sugar:'#c2dfaa', motif:<path d="M-6-.5Q-2-5 2-.6Q-2 1.9-6-.5ZM-3 .6Q2 0 5 4.2Q.4 5-3 .6Z" fill="currentColor"/>},
  {name:'Косичка', sugar:'#ffdb80', motif:<><path d="M-7 0Q-3-5 0 0T7 0" fill="none" stroke="currentColor" strokeWidth="2.55"/><path d="M-7 0Q-3 5 0 0" fill="none" stroke={vanilla} strokeWidth="1.75"/></>},
  {name:'Зубцы', sugar:'#bbdcc5', motif:<path d="M-7 .8-3.4-.7 0 3.5 4-1.8 7 .8" fill="none" stroke="currentColor" strokeWidth="2.6"/>},
  {name:'Розетки', sugar:'#ffb5ae', motif:<><path d="M0 .7C-5 .5-6-3.5-2.8-3.7Q-.8-3.4 0-.7Q1-3.6 3.2-3.7C6.6-3.6 5.8.4 0 .7Z" fill="currentColor"/><circle cy="2.4" r="1.45" fill={vanilla}/></>},
  {name:'Ромбы', sugar:'#ffce86', motif:<><path d="m0-3.5 4.7 3.5L0 3.3-4.7 0Z" fill="currentColor"/><circle cx="7" r="1.35" fill={vanilla}/></>},
  {name:'Витой шнур', sugar:vanilla, motif:<><path d="M-7 0H7" fill="none" stroke="currentColor" strokeWidth="3.55"/><path d="m-3 1.4 2.8-2.8m3.6 2.8 2.8-2.8" fill="none" stroke="#c86b65" strokeWidth="1.85"/></>},
]

const side = [30,45,60,75,90]
const turns = [
  ...side.map(x=>[x,9.75,0]), ...side.map(x=>[x,63.25,180]),
  [16,14,-46], [11,29,-90], [11,44,-90], [16,59,-134],
  [104,14,46], [109,29,90], [109,44,90], [104,59,134],
]

export function GingerbreadPadFace({index}: {index:number}) {
  const {name,sugar,motif} = piping[index]
  const id = 'pad-biscuit-'+index
  return <svg className="gingerbread-pad-face" viewBox="0 0 120 76" preserveAspectRatio="none"
    data-icing={name} focusable="false" aria-hidden="true">
    <defs>
      <path id={id+'-cutter'} d={cutter}/>
      <linearGradient id={id+'-bake'} x2=".34" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#edb575"/><stop offset=".43" stopColor="#e2a366"/><stop offset="1" stopColor="#c0854d"/>
      </linearGradient>
      <pattern id={id+'-meal'} width="18" height="15" patternUnits="userSpaceOnUse">
        <path d="M3 4l1.2-.3m9.1 6.4.75.4" fill="none" stroke="#643818" strokeWidth=".8" strokeLinecap="round"/>
        <circle cx="8" cy="12.5" r=".5" fill="#fff1cd"/>
      </pattern>
      <g id={id+'-piping'} strokeLinecap="round" strokeLinejoin="round">{motif}</g>
    </defs>
    <use className="biscuit-foot" href={'#'+id+'-cutter'} transform="translate(0 3)" fill="#884b2d" stroke="#704027" strokeWidth="1.85"/>
    <g className="biscuit-top">
      <use href={'#'+id+'-cutter'} fill={'url(#'+id+'-bake)'} stroke="#99582f" strokeWidth="1.5"/>
      <use className="biscuit-toast" href={'#'+id+'-cutter'} fill="#825031"/>
      <use href={'#'+id+'-cutter'} fill={'url(#'+id+'-meal)'} opacity=".36"/>
      <g className="biscuit-piping" color={sugar}>
        <path d={rim} fill="none" stroke="currentColor" strokeWidth="1.6"/>
        {turns.map(([x,y,angle])=><use key={x+'-'+y} href={'#'+id+'-piping'}
          transform={'translate('+x+' '+y+') rotate('+angle+')'}/>)}
      </g>
    </g>
  </svg>
}
