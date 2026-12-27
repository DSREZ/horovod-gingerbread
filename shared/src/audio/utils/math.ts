export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
export function dbToGain(db: number): number {
  return 10 ** (db / 20)
}
export function smoothstep(value: number): number {
  const part = clamp(value, 0, 1)
  return part * part * (3 - 2 * part)
}
