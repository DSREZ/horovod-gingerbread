export const TRACKS = ['bell', 'bass', 'kick'] as const
export type TrackId = (typeof TRACKS)[number]
export type ApplyMode = 'immediate' | 'bar'
export type Step = {
  phraseSlot?: number
  active: boolean
  midi: number
  velocity: number
  probability: number
}
export type Pattern = Record<TrackId, Step[]>
export type ChannelState = {
  volumeDb: number
  pan: number
  muted: boolean
  solo: boolean
  attack: number
  decay: number
  sustain: number
  release: number
  cutoff: number
  delay: number
  reverb: number
  chorus: number
  distortion: number
  lfo: number
}
export type Channels = Record<TrackId, ChannelState>
export type EngineState = {
  isPlaying: boolean
  bpm: number
  drive: number
  stolen: boolean
  autopilot: boolean
  seed: number
  scene: string
  applyMode: ApplyMode
  pattern: Pattern
  channels: Channels
  hasPending: boolean
}
export type EngineDiagnostics = {
  scheduledSteps: number
  missedSteps: number
  absoluteStep: number
  lastScheduledTime: number
  activeVoices: number
  audioState: AudioContextState | 'uninitialized'
  elapsedSeconds: number
}
