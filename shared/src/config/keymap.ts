export interface PlayableNote {
  midi: number
  pitch: string
  code: string
  shortcut: string
  accidental: boolean
}

const pitchClasses = [
  'C',
  'C♯',
  'D',
  'D♯',
  'E',
  'F',
  'F♯',
  'G',
  'G♯',
  'A',
  'A♯',
  'B'
] as const
const physicalKeys = [
  'KeyZ',
  'KeyS',
  'KeyX',
  'KeyD',
  'KeyC',
  'KeyV',
  'KeyG',
  'KeyB',
  'KeyH',
  'KeyN',
  'KeyJ',
  'KeyM',
  'KeyQ',
  'Digit2',
  'KeyW',
  'Digit3',
  'KeyE',
  'KeyR',
  'Digit5',
  'KeyT',
  'Digit6',
  'KeyY',
  'Digit7',
  'KeyU',
  'KeyI'
] as const

export const playableNotes: readonly PlayableNote[] = physicalKeys.map(
  (code, index) => {
    const midi = 48 + index
    const name = pitchClasses[midi % 12]!
    return {
      midi,
      code,
      shortcut: code.replace(/^(Key|Digit)/, ''),
      pitch: name + (Math.floor(midi / 12) - 1),
      accidental: name.includes('♯')
    }
  }
)

export const midiByCode: ReadonlyMap<string, number> = new Map(
  playableNotes.map((note) => [note.code, note.midi])
)
