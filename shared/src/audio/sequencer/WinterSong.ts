import type { Step, TrackId } from '../types'

// «След на снегу». MIDI voices move independently. Each chord contains a bass
// line (1, 7, 11), three close inner voices and a spare key for step 2.
const chords = {
  F:  [[41,48,45], [57,60,67], 65],
  Dm: [[38,45,48], [57,60,65], 65],
  Bb: [[34,41,46], [57,62,65], 65],
  C:  [[36,43,46], [55,58,64], 64],
  Fa: [[33,41,48], [53,60,65], 65],
  Gm: [[31,38,41], [58,62,65], 67],
  Am: [[33,40,43], [57,60,64], 64],
  Ce: [[40,43,48], [55,60,64], 67],
  A:  [[33,40,45], [55,61,64], 69],
  G:  [[31,38,43], [55,59,65], 67],
  Bm: [[34,41,46], [58,61,65], 65],
  Cs: [[36,43,48], [55,60,65], 65],
  F9: [[41,48,53], [57,60,65], 65]
} as const
type Bar = readonly [key: keyof typeof chords, ...notes: [number,number,number,number,number]]
// The five melody columns follow pads 1, 4, 7, 11, 16. The last note is a
// pickup into the next bar. It is also the first note the crook can reach.
const opening: Bar[] = [
  ['F',69,72,74,72,77], ['Dm',76,72,69,74,77],
  ['Bb',74,70,69,72,77], ['C',76,74,72,67,65],
  ['Fa',69,72,74,72,69], ['Dm',65,69,72,69,65],
  ['Gm',67,69,70,74,72], ['C',70,67,64,67,65]
]
const reply: Bar[] = [
  ['F',69,72,74,77,76], ['Ce',72,67,64,67,69],
  ['Dm',65,69,72,74,72], ['Am',69,67,64,60,62],
  ['Bb',65,70,74,72,69], ['Fa',65,69,72,67,65],
  ['Gm',62,65,67,70,69], ['Cs',67,65,60,72,77]
]
const refrain: Bar[] = [
  ['Bb',74,77,79,77,74], ['C',76,72,67,72,76],
  ['Am',72,76,77,76,72], ['Dm',74,69,65,69,72],
  ['Gm',70,74,77,74,70], ['Fa',72,69,65,69,72],
  ['Bb',74,72,70,65,67], ['C',64,67,70,72,67]
]
const turn: Bar[] = [
  ['Dm',69,74,76,77,74], ['Am',72,69,67,64,60],
  ['Bb',62,65,69,70,72], ['F',69,65,60,65,67],
  ['Gm',70,74,72,70,67], ['Dm',69,65,62,65,69],
  ['G',71,74,77,74,71], ['C',72,67,64,67,64]
]
const quiet: Bar[] = [
  ['Dm',65,69,62,64,65], ['Am',64,60,57,60,64],
  ['Bb',62,65,69,65,62], ['Fa',60,65,69,67,65],
  ['Gm',62,65,58,62,65], ['Dm',64,65,69,65,62],
  ['Bb',65,69,70,74,70], ['A',69,64,61,64,69]
]
const climb: Bar[] = [
  ['Dm',74,69,65,69,72], ['Ce',67,72,76,72,67],
  ['F',69,72,77,72,69], ['Gm',70,74,79,74,70],
  ['Am',72,76,81,76,72], ['Bb',74,77,81,77,74],
  ['Cs',77,74,72,67,72], ['C',76,72,70,67,65]
]
const high: Bar[] = [
  ['Bb',74,77,79,81,77], ['C',79,76,72,76,79],
  ['Am',81,79,76,72,76], ['Dm',77,74,69,74,77],
  ['Gm',79,77,74,70,74], ['Fa',77,72,69,72,77],
  ['Bb',74,72,70,74,77], ['C',76,74,72,67,65]
]
const ending: Bar[] = [
  ['Bb',70,74,77,74,72], ['Bm',70,65,61,65,67],
  ['Cs',69,65,60,65,67], ['F9',65,69,72,69,65],
  ['Dm',65,69,72,69,65], ['Gm',62,65,70,69,65],
  ['C',64,67,72,67,64], ['F9',65,60,57,60,65]
]
// 88 bars, the same span as the automatic performance. Reprise, middle
// eight, two-stage crescendo, then the cadence with a borrowed minor iv.
const form = [opening,reply,refrain,turn,opening,quiet,climb,refrain,high,reply,ending]
const strength = [.83,.89,.97,.92,.79,.64,.85,.96,1,.85,.67]
function measure(bar:number) {
  return form[Math.floor(bar/8) % form.length][bar % 8]
}
export function harmonyAt(bar: number) {
  return chords[measure(bar)[0]][1]
}
export function songPitch(track: TrackId, bar: number, slot: number): number {
  if (track === 'kick') return 36
  const [chord,a,b,c,d,e] = measure(bar)
  const [[root,fifth,turn],[low,mid,top],pick] = chords[chord]
  if (track === 'bass')
    return [root,fifth,root,turn,fifth,root,fifth,turn,root,fifth,turn,root,fifth,turn,fifth,root][slot]
  return [a,pick,mid+12,b,top,low+12,c,mid+12,top,low+12,d,top,mid+12,low+12,top,e][slot]
}
export function songGate(track: TrackId, step: Step): number {
  if (track === 'kick') return .76
  const slot = step.phraseSlot
  if (track === 'bass') return slot === 0 ? 5.65 : slot === 10 ? 4.8 : 2.45
  return slot === 10 ? 4.2 : slot === 15 ? 1.08 : slot === 6 ? 3.25 : 2.3
}
export function inBar(track: TrackId, step: Step, absolute: number): Step {
  const slot = step.phraseSlot
  if (slot === undefined) return step
  const bar = Math.floor(absolute/16)
  const level = strength[Math.floor(bar/8) % form.length]
  // Shape the breath at the end of each line without erasing any editable hit.
  const taper = bar % 4 === 3 && slot >= 10 ? .73 : 1
  const touch = track === 'bell'
    ? (slot === 3 ? .78 : slot === 6 ? .87 : slot === 15 ? .8 : 1)
    : (slot === 0 ? 1 : slot === 6 ? .5 : .7)
  const shade = track !== 'bell' ? 1 :
    slot === 15 && bar % 4 === 3 ? .45 :
    slot === 3 && bar % 2 === 1 ? .55 :
    slot === 6 && bar % 4 === 2 ? .74 : 1
  return { ...step, midi: songPitch(track,bar,slot),
    velocity: step.velocity * level * touch * taper * shade }
}
