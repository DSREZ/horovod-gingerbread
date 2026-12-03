const padNotes = [
  ['До', 48], ['Ре', 50], ['Ми', 52], ['Фа', 53],
  ['Соль', 55], ['Ля', 57], ['Си', 59], ['До', 60]
] as const

function caseDrawing() {
  return `<svg class="hv-case-art" viewBox="0 0 800 310" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="hv-case-paint" x1="0" y1="0" x2=".45" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#446a52"/><stop offset=".32" stop-color="#31513e"/><stop offset="1" stop-color="#213e32"/>
      </linearGradient>
      <pattern id="hv-front-braid" patternUnits="userSpaceOnUse" x="0" y="284" width="28" height="16">
        <rect width="28" height="16" fill="#712e36"/>
        <path d="M0 2h28m-28 12h28" fill="none" stroke="#c27e57" stroke-width="1.4"/>
        <path d="M0 8h3l2-2h3l2-2h4l2 2h3l2 2h3l2 2h2 M0 8h3l2 2h3l2 2h4l2-2h3l2-2h3l2-2h2" fill="none" stroke="#d69a70" stroke-width="1.5"/>
        <path d="M9 8h6m7 0h3" stroke="#a55749" stroke-width="2"/>
      </pattern>
      <symbol id="hv-pin" viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="5.2" fill="#192e24" stroke="#17251c"/>
        <circle cx="5.7" cy="5" r="4" fill="#b39860"/><path d="m3.8 6.2 3.8-2.5" stroke="#4f4933" stroke-width="1.5"/>
        <path d="M3 4.2q1-2 3.3-2" fill="none" stroke="#e6c78b"/>
      </symbol>
    </defs>
    <path d="M31 9 755 8Q768 8 779 21L798 46v213q0 10-10 17l-32 23q-7 6-20 6H57q-13 0-22-9L8 270 2 248V49L15 24Z" fill="#102720" stroke="#10231b" stroke-width="3"/>
    <path d="m5 241 34 31q8 8 20 8h676q11 0 22-6l38-26v17l-37 29q-10 7-23 7H58q-14 0-22-8L6 262Z" fill="#653136"/>
    <path d="M40 278q9 7 23 7h669q14 0 27-8l-2 14q-9 9-25 9H60q-11 0-20-7Z" fill="url(#hv-front-braid)"/>
    <path d="m8 257 26 24m729 5 27-21" fill="none" stroke="#ac684d" stroke-width="2"/>
    <path d="M34 3h716q14 0 24 12l20 26v203q0 11-10 19l-29 18q-8 5-21 5H61q-13 0-22-8l-30-29q-7-7-7-16V49q0-12 9-23l13-16q4-6 10-7Z" fill="url(#hv-case-paint)" stroke="#152a1f" stroke-width="4"/>
    <path d="m9 69 1-20q0-9 8-18L30 16q4-4 11-4l705-1q8 0 14 3" fill="none" stroke="#d3ac6c" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 233q0 8 5 12l26 25q5 6 13 6h666q12 0 18-3l29-17" fill="none" stroke="#557554" stroke-width="2.5"/>
    <path d="m24 174 1 62 26 24m726-214v57" fill="none" stroke="#74856b" stroke-width="1" opacity=".55"/>
    <use href="#hv-pin" x="30" y="23" width="10" height="10"/>
    <use href="#hv-pin" x="753" y="23" width="10" height="10"/>
    <use href="#hv-pin" x="46" y="258" width="9" height="9"/>
    <use href="#hv-pin" x="743" y="258" width="9" height="9"/>
  </svg>`
}

function voltmeter() {
  const marks = Array.from({length: 11}, (_, i) =>
    `<path d="M56 10v${i % 2 ? 2.2 : 4.2}" transform="rotate(${-42+i*8.4} 56 52)"/>`
  ).join('')
  return `<div class="hv-meter-window" aria-hidden="true"><svg viewBox="0 0 112 59">
    <defs><linearGradient id="hv-meter-stock" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#b6a477"/><stop offset=".36" stop-color="#dfcca0"/><stop offset="1" stop-color="#f2dfad"/></linearGradient></defs>
    <path d="M6 4 106 3l3 3v44l-4 4H7l-4-3V8Z" fill="url(#hv-meter-stock)" stroke="#413d2c" stroke-width="2"/>
    <path d="M24.1 16.5Q56-6 87.9 16.5" fill="none" stroke="#85795d" stroke-width=".8"/>
    <path d="M27.9 20.8A42 42 0 0 1 84.1 20.8" fill="none" stroke="#6e6950" stroke-width="1.2"/>
    <path d="M76.9 15.6A42 42 0 0 1 84.1 20.8" fill="none" stroke="#a64639" stroke-width="2.1"/>
    <g fill="none" stroke="#434635" stroke-width="1.2">${marks}</g>
    <g fill="none" stroke="#69674d" stroke-width="1.2"><path d="M17 33h4m69 0h4m-2-2v4"/></g>
    <g id="needle"><path d="M56 52 27.2 20.1 54.8 53.1Z" fill="#8f302f"/></g>
    <path d="M39 53q1-13 17-14 15 0 18 14Z" fill="#797353"/><path d="M42 52q3-10 14-10 11 0 14 10" fill="#48503a"/>
    <path d="M8 8h40L31 15H8Z" fill="#fff5cc" opacity=".26"/>
  </svg></div>`
}

function rotary(id: 'rotation' | 'dist' | 'cutoff' | 'echo', label: string, value: number, max: number, unit: string, min = 0) {
  const ticks = Array.from({length: 13}, (_, i) =>
    `<path d="M40 ${i % 3 ? 5 : 2.6}v${i % 3 ? 3.6 : 6}" transform="rotate(${-120+i*20} 40 41)"/>`
  ).join('')
  return `<div class="hv-rotary hv-${id}">
    <div class="hv-dial" style="--dial:${-120 + 240 * value / max}deg">
      <svg class="hv-scale" viewBox="0 0 80 80" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5">${ticks}</g></svg>
      <span class="hv-dial-cap" aria-hidden="true"><i></i></span>
      <input type="range" id="${id}" min="${min}" max="${max}" ${id === 'cutoff' ? 'data-scale="log"' : ''} step="${id === 'echo' ? 0.5 : 1}" value="${value}" aria-labelledby="hv-${id}-label">
    </div>
    <label id="hv-${id}-label" for="${id}">${label}</label>
    <output id="${id}-value" for="${id}">${value}${unit}</output>
  </div>`
}

export function renderConsole(): string {
  const pads = padNotes.map(([name, midi]) =>
    `<div class="hv-keyway"><button type="button" class="hv-pad" data-pad="${midi}" aria-label="${name}, ${midi === 60 ? 'четвёртая' : 'третья'} октава" aria-pressed="false"><span>${name}</span></button></div>`
  ).join('')
  return `<section class="hv-console" aria-label="Игровой пульт">
    ${caseDrawing()}
    <div class="hv-desk">
      <div class="hv-pad-rail" role="group" aria-label="Ноты">${pads}</div>
      <div class="hv-fittings">
        <div class="hv-trigger">${voltmeter()}<button type="button" id="steal" class="hv-steal" aria-pressed="false"><span data-label>Стащить</span></button></div>
        ${rotary('rotation','Сдвиг',0,15,'')}${rotary('dist','Перегруз баса',0,100,' %')}${rotary('cutoff','Фильтр',11500,19800,' Гц',35)}${rotary('echo','Эхо',18,100,' %')}
        <div class="hv-slide">
          <div class="hv-slide-top"><label for="drive">Фанк <span aria-hidden="true">→</span> техно</label><output id="drive-value" for="drive">0 %</output></div>
          <div class="hv-slide-channel"><div class="hv-fader-grain" aria-hidden="true"></div><input id="drive" type="range" min="0" max="100" step="1" value="0" aria-label="Фанк → техно"></div>
          <div class="hv-slide-marks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
    </div>
  </section>`
}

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
        setValue(dial.valueAsNumber * 2 ** (delta / (e.shiftKey ? 120 : 12)))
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

export { caseDrawing, voltmeter }

export function unbindConsoleDials(): void {
  dialListeners?.abort()
  dialListeners = undefined
}
