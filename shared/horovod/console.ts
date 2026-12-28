let dialListeners: AbortController | undefined

/** Keep native range semantics for keys and AT; make pointer gestures relative to the grip. */
export function bindConsoleDials(): void {
  dialListeners?.abort()
  dialListeners = new AbortController()
  const { signal } = dialListeners
  for (const dial of document.querySelectorAll<HTMLInputElement>('.hv-dial input[type="range"]')) {
    const home = dial.valueAsNumber
    const min = Number(dial.min)
    const max = Number(dial.max)
    const step = Number(dial.step)
    const logarithmic = dial.dataset.scale === 'log'
    const toPosition = (value: number) => logarithmic ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min)
    const fromPosition = (position: number) => logarithmic ? min * (max / min) ** position : min + position * (max - min)
    let grip: { id: number; y: number; position: number; initial: number } | null = null

    function setValue(value: number): void {
      const snapped = Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step))
      if (dial.valueAsNumber === snapped) return
      dial.valueAsNumber = snapped
      dial.dispatchEvent(new Event('input', { bubbles: true }))
    }
    dial.addEventListener('pointerdown', e => {
      if (grip || e.button !== 0) return
      e.preventDefault()
      dial.focus({ preventScroll: true })
      const initial = dial.valueAsNumber
      grip = { id: e.pointerId, y: e.clientY, position: toPosition(initial), initial }
      dial.setPointerCapture(e.pointerId)
    }, { signal })
    dial.addEventListener('pointermove', e => {
      if (!grip || grip.id !== e.pointerId) return
      const travel = Math.max(112, dial.clientHeight * 1.5)
      const delta = (grip.y - e.clientY) / travel
      grip.y = e.clientY
      grip.position = Math.max(0, Math.min(1, grip.position + delta * (e.shiftKey ? .15 : 1)))
      setValue(fromPosition(grip.position))
    }, { signal })
    dial.addEventListener('pointerup', e => {
      if (!grip || grip.id !== e.pointerId) return
      const changed = dial.valueAsNumber !== grip.initial
      grip = null
      if (dial.hasPointerCapture(e.pointerId)) dial.releasePointerCapture(e.pointerId)
      if (changed) dial.dispatchEvent(new Event('change', { bubbles: true }))
    }, { signal })
    function cancel(e: PointerEvent): void {
      if (!grip || grip.id !== e.pointerId) return
      const { initial } = grip
      grip = null
      setValue(initial)
    }
    dial.addEventListener('pointercancel', cancel, { signal })
    dial.addEventListener('lostpointercapture', cancel, { signal })
    if (logarithmic) {
      dial.addEventListener('keydown', e => {
        const semitones: Record<string, number> = {ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1, PageUp:12, PageDown:-12}
        const delta = semitones[e.key]
        if (!delta) return  // Home/End use the native hard stops.
        e.preventDefault()
        const current = dial.valueAsNumber
        const next = current * 2 ** (delta / (e.shiftKey ? 120 : 12))
        // At low frequencies a fine step can be less than half a hertz.
        setValue(current + Math.sign(delta) * Math.max(step, Math.abs(next - current)))
      }, { signal })
    }
    dial.addEventListener('dblclick', e => {
      e.preventDefault()
      // Per-channel controls restore their own factory setting, including fractional sends.
      const reset = new Event('dialreset', { cancelable: true })
      if (!dial.dispatchEvent(reset)) return
      if (dial.valueAsNumber === home) return
      setValue(home)
      dial.dispatchEvent(new Event('change', { bubbles: true }))
    }, { signal })
  }
}

export function unbindConsoleDials(): void {
  dialListeners?.abort()
  dialListeners = undefined
}
