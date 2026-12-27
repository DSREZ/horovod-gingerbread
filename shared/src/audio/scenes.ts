import { TRACKS, type EngineState, type Step, type ChannelState } from './types'
import { initialState } from './sequencer/Pattern'

export type Scene = Pick<
  EngineState,
  'bpm' | 'seed' | 'drive' | 'pattern' | 'channels'
> & { version: 1 }
export type Slot = 'A' | 'B'
const key = (slot: Slot) => 'dropped-stitch.scene.' + slot
export function snapshot({
  bpm,
  seed,
  drive,
  pattern,
  channels
}: EngineState): Scene {
  return structuredClone({ version: 1, bpm, seed, drive, pattern, channels })
}
export function saveScene(slot: Slot, state: EngineState) {
  localStorage.setItem(key(slot), JSON.stringify(snapshot(state)))
}
export function readScene(slot: Slot): Scene | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(key(slot)) ?? 'null')
    const within = (n: unknown, min: number, max: number) =>
      typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
    if (
      s?.version !== 1 ||
      !within(s.bpm, 45, 220) ||
      !Number.isInteger(s.seed) ||
      !within(s.seed, 0, 0xffffffff) ||
      !within(s.drive, 0, 1)
    )
      return
    const defaults = initialState().channels.bell
    for (const track of TRACKS) {
      const row = s.pattern[track]
      if (
        !Array.isArray(row) ||
        row.length !== 16 ||
        !row.every(
          (v: Step) =>
            typeof v.active === 'boolean' &&
            (v.phraseSlot === undefined || (Number.isInteger(v.phraseSlot) && within(v.phraseSlot, 0, 15))) &&
            Number.isInteger(v.midi) &&
            within(v.midi, 12, 108) &&
            within(v.velocity, 0, 1) &&
            within(v.probability, 0, 1)
        )
      )
        return
      for (const k of Object.keys(defaults) as (keyof ChannelState)[]) {
        const val = s.channels[track][k]
        if (
          typeof defaults[k] === 'boolean'
            ? typeof val !== 'boolean'
            : !Number.isFinite(val)
        )
          return
      }
    }
    return s
  } catch {
    return
  }
}
