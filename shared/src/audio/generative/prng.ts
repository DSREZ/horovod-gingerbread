/** Mulberry32. Indexed draws keep edits in one part from perturbing the other voices. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296
  }
}
export function musicalDraw(
  seed: number,
  position: number,
  lane: number
): number {
  return mulberry32(
    seed ^ Math.imul(position + 1, 0x9e3779b1) ^ Math.imul(lane + 7, 0x85ebca6b)
  )()
}
