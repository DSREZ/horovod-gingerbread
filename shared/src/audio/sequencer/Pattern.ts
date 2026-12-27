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
    bell: [0, 3, 6, 10, 15],
    bass: [0, 6, 10],
    kick: [0, 8]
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
            ? 0.83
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
      attack: 0.005,
      decay: 0.39,
      release: 2.25,
      sustain: 0.32,
      cutoff: 11500,
      delay: 0.18,
      reverb: 0.53,
      chorus: 0.13,
      lfo: 0.12
    },
    bass: {
      ...base,
      pan: 0.02,
      sustain: 0.64,
      attack: 0.015,
      release: 0.49,
      decay: 0.16,
      cutoff: 3200,
      delay: 0.025,
      reverb: 0.12,
      distortion: 0.06,
      lfo: 0.075
    },
    kick: {
      ...base,
      volumeDb: -5,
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
