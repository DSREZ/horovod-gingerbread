import type { Step, TrackId } from '../types'

/** «След на снегу». One editable rhythmic ring carries a four-bar pitched phrase.
 * Every slot has a chord tone or passing note ready for a newly enabled cell. */
const glass = [
  // 01    03    05    07    09    11    13    15
  [81, 77, 76, 79, 81, 84, 84, 81, 79, 81, 84, 79, 77, 74, 76, 77], // F6/9
  [81, 77, 76, 79, 81, 84, 86, 84, 81, 84, 83, 81, 79, 74, 76, 77], // Dm7
  [74, 77, 79, 72, 74, 77, 82, 81, 79, 79, 77, 74, 72, 74, 76, 77], // B♭maj9
  [79, 76, 79, 82, 79, 77, 76, 74, 72, 72, 74, 76, 79, 77, 81, 77]  // C7 → F
] as const

const bass = [
  [41, 45, 48, 48, 41, 45, 48, 43, 45, 48, 45, 50, 48, 45, 41, 40],
  [38, 41, 45, 45, 38, 48, 45, 43, 41, 41, 45, 48, 45, 41, 38, 36],
  [34, 38, 41, 41, 34, 38, 41, 45, 46, 46, 41, 45, 41, 38, 34, 35],
  [36, 40, 43, 43, 36, 46, 43, 40, 43, 40, 43, 43, 41, 45, 48, 41]
] as const

const glassGate = [2.25,1,1,1.35,1,1,2.25,1,1,1.2,1,1.65,1,1,.6,.78]
const bassGate  = [2.15,1,1,.8,1,1.5,1,1,1,.85,1,1.55,1,1,1,.7]

export function songPitch(track: TrackId, bar: number, slot: number): number {
  if (track === 'kick') return 36
  return (track === 'bell' ? glass : bass)[bar % 4][slot]
}

export function songGate(track: TrackId, step: Step): number {
  if (track === 'kick') return .76
  if (step.phraseSlot === undefined) return track === 'bell' ? 1.7 : 1.15
  return (track === 'bell' ? glassGate : bassGate)[step.phraseSlot]
}

export function inBar(track: TrackId, step: Step, absolute: number): Step {
  const slot = step.phraseSlot
  if (slot === undefined || track === 'kick') return step
  return { ...step, midi: songPitch(track, Math.floor(absolute / 16), slot) }
}
