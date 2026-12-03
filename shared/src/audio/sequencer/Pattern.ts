import {
  TRACKS,
  type Channels,
  type EngineState,
  type Pattern,
  type Step,
  type TrackId
} from '../types'
import { clamp } from '../utils/math'
import { songPitch } from './WinterSong'

export const NOTE_KEYS = [72, 74, 76, 77, 79, 81, 83, 84] as const
export function euclid(pulses: number, rotation = 0, length = 16): boolean[] {
  const hits = clamp(Math.round(pulses), 0, length)
  return Array.from({ length }, (_, index) => {
    const position =
      (((index - Math.round(rotation)) % length) + length) % length
    return (position * hits) % length < hits
  })
}
export function initialPattern(): Pattern {
  const enabled: Record<TrackId, number[]> = {
    bell: [0, 3, 6, 9, 11, 14, 15],
    bass: [0, 3, 5, 9, 11, 15],
    kick: [0, 7, 8]
  }
  const pattern = {} as Pattern
  for (const track of TRACKS) {
    pattern[track] = Array.from({length: 16}, (_, index): Step => ({
      phraseSlot: index,
      active: enabled[track].includes(index),
      midi: songPitch(track, 0, index),
      probability: 1,
      velocity:
        track === 'kick'
          ? index === 7
            ? 0.58
            : 1
          : index % 4 === 3
            ? 0.71
            : 0.94
    }))
  }
  return pattern
}
export function initialState(): EngineState {
  const base = {
    volumeDb: -3,
    pan: 0,
    muted: false,
    solo: false,
    attack: 0.006,
    decay: 0.19,
    sustain: 0.38,
    release: 0.42,
    cutoff: 8000,
    delay: 0.1,
    reverb: 0.12,
    chorus: 0,
    distortion: 0,
    lfo: 0
  }
  const channels: Channels = {
    bell: {
      ...base,
      volumeDb: -1.5,
      pan: -0.15,
      release: 0.85,
      sustain: 0.32,
      cutoff: 11500,
      delay: 0.18,
      reverb: 0.16,
      chorus: 0.06,
      lfo: 0.12
    },
    bass: {
      ...base,
      pan: 0.02,
      sustain: 0.64,
      release: 0.16,
      decay: 0.16,
      cutoff: 3200,
      delay: 0.025,
      reverb: 0.025,
      distortion: 0.18,
      lfo: 0.075
    },
    kick: {
      ...base,
      volumeDb: -2,
      pan: 0,
      attack: 0.003,
      release: 0.1,
      sustain: 0.45,
      cutoff: 15500,
      delay: 0,
      reverb: 0.016
    }
  }
  return {
    isPlaying: false,
    bpm: 120,
    drive: 0.12,
    stolen: false,
    autopilot: false,
    seed: 2027,
    scene: 'Ручная игра',
    applyMode: 'immediate',
    pattern: initialPattern(),
    channels,
    hasPending: false
  }
}
