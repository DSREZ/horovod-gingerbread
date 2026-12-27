/** Fixed-exposure cartoon frames. The transport is clocked independently by AudioContext. */
export const visualFps = 20
const exposureMs = 1000 / visualFps
const listeners = new Set<(seconds: number) => void>()
let request = 0
let lastFrame = -1
function draw(now: number): void {
  const frame = Math.floor(now / exposureMs)
  if (frame !== lastFrame) {
    lastFrame = frame
    for (const listener of listeners) listener(frame / visualFps)
  }
  if (listeners.size) request = requestAnimationFrame(draw)
}
export function watchVisuals(listener: (seconds: number) => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    lastFrame = -1
    request = requestAnimationFrame(draw)
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) cancelAnimationFrame(request)
  }
}
export const exposedTime = (seconds: number) =>
  Math.floor(Math.max(0, seconds) * visualFps + 1e-8) / visualFps
