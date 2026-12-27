// Display names, ordered from the outer lane towards the tree.
export const voices = [
  { id: 'bell', name: 'Дзынь', hint: 'Звон ёлочных шариков' },
  { id: 'bass', name: 'Гр-р', hint: 'Ворчливый бас' },
  { id: 'kick', name: 'Бух', hint: 'Удар барабана' }
] as const

export const voiceNames = Object.fromEntries(voices.map(({id,name}) => [id, name])) as
  Record<typeof voices[number]['id'], string>
