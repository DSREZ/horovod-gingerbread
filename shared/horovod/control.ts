import {voiceNames as voices} from './voices'
import { audioEngine, TRACKS, type TrackId } from '../src/audio/AudioEngine'
import { initialState } from '../src/audio/sequencer/Pattern'
import { midiByCode } from '../src/config/keymap'

type RingCell = { element: SVGGElement; track: TrackId; index: number }
type HeldNote = { track: TrackId; midi: number; pressedAt: number; sounding: boolean; cancelled: boolean; gate?: number }
let unmount: (() => void) | undefined

/** Bind the performance surface after its HTML and SVG have been mounted. */
export function mountControls(): void {
  unmount?.()
  const root = document.querySelector<HTMLElement>('#horovod')
  if (!root) throw new Error('Не найден экран #horovod')

  function byId<T extends Element>(id: string): T {
    const element = root!.querySelector<T>('#' + id)
    if (!element) throw new Error('В Хороводе отсутствует #' + id)
    return element
  }
  const play = byId<HTMLButtonElement>('play')
  const auto = byId<HTMLButtonElement>('auto')
  const reset = byId<HTMLButtonElement>('reset')
  const steal = byId<HTMLButtonElement>('steal')
  const bpm = byId<HTMLInputElement>('bpm')
  const rotation = byId<HTMLInputElement>('rotation')
  const drive = byId<HTMLInputElement>('drive')
  const dist = byId<HTMLInputElement>('dist')
  const cutoff = byId<HTMLInputElement>('cutoff')
  const echo = byId<HTMLInputElement>('echo')
  const cutoffValue = byId<HTMLElement>('cutoff-value')
  const echoValue = byId<HTMLElement>('echo-value')
  const factoryChannels = initialState().channels
  const rotationValue = byId<HTMLElement>('rotation-value')
  const driveValue = byId<HTMLElement>('drive-value')
  const distValue = byId<HTMLElement>('dist-value')
  const wreath = byId<SVGSVGElement>('instrument-wreath')
  const beat = byId<Element>('beat')
  const hubCaption = byId<Element>('hub-caption')
  const needle = byId<SVGGraphicsElement>('needle')
  const span = parseFloat(getComputedStyle(needle).getPropertyValue('--needle-span')) || 54
  const cells: RingCell[] = [...wreath.querySelectorAll<SVGGElement>('g[data-track][data-index]')].map(element => ({
    element, track: element.dataset.track as TrackId, index: Number(element.dataset.index)
  }))
  const voiceButtons = [...root.querySelectorAll<HTMLButtonElement>('button[data-ring-voice]')]
  const pads = [...root.querySelectorAll<HTMLButtonElement>('button[data-pad]')]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const { signal } = events
  const rotationOf: Record<TrackId, number> = { bell: 0, bass: 0, kick: 0 }
  let track: TrackId = 'bell'
  let selected = 15
  let rotating = false
  let startToken = 0
  let starting = false
  let previousStep = -2
  let seenTime = -Infinity
  const seenKinds = new Set<string>()
  const marked = new Map<RingCell, number>()
  let smoothLevel = 0
  let samples = new Float32Array(1024)
  const held = new Map<string, HeldNote>()
  let inputEpoch = 0
  let meterTailUntil = 0

  function findCell(voice: TrackId, index: number): RingCell | undefined {
    return cells.find(c => c.track === voice && c.index === index)
  }

  function setLabel(button: HTMLButtonElement, text: string): void {
    const label = button.querySelector<HTMLElement>('[data-label]')
    if (label) {
      if (label.textContent !== text) label.textContent = text
    } else {
      const node = [...button.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
      if (node && node.textContent !== text) node.textContent = text
      else if (!node && !button.children.length) button.textContent = text
    }
    button.setAttribute('aria-label', text)
  }
  function showDrive() {
    const amount = Math.round(audioEngine.getEffectiveDrive() * 100)
    if (drive.value !== String(amount)) drive.value = String(amount)
    const display = amount + ' %'
    if (driveValue.textContent !== display) {
      driveValue.textContent = display
      drive.parentElement?.style.setProperty('--drive-level', String(amount / 100))
    }
  }
  function refresh(): void {
    if (rotating) return
    const state = audioEngine.getSnapshot()
    root!.dataset.playing = String(state.isPlaying)
    root!.dataset.track = track
    for (const button of voiceButtons) button.setAttribute('aria-pressed', String(button.dataset.ringVoice === track))
    if (!state.isPlaying) {
      beat.textContent = String(selected + 1).padStart(2, '0')
      hubCaption.textContent = voices[track]
    }
    if (document.activeElement !== bpm) bpm.value = String(state.bpm)
    setLabel(play, state.isPlaying ? 'Стоп' : 'Играть')
    play.setAttribute('aria-pressed', String(state.isPlaying))
    auto.setAttribute('aria-pressed', String(state.autopilot))
    setLabel(steal, state.stolen ? 'Вернуть' : 'Стащить')
    steal.setAttribute('aria-pressed', String(state.stolen))
    steal.title = state.stolen
      ? 'Вернуть шарики и прекратить кражи'
      : 'Гринч утащит шарик, а бас подхватит пропавшую ноту'
    steal.disabled = !state.stolen && !state.pattern.bell.some(step => step.active)
    for (const cell of cells) {
      const active = state.pattern[cell.track][cell.index].active
      const focused = cell.track === track && cell.index === selected
      cell.element.setAttribute('aria-pressed', String(active))
      cell.element.setAttribute('tabindex', focused ? '0' : '-1')
      cell.element.toggleAttribute('data-selected', focused)
    }
    markHuntTarget()
    rotation.value = String(rotationOf[track])
    rotationValue.textContent = rotation.value
    rotation.parentElement?.style.setProperty('--dial', (-120 + rotationOf[track] * 240 / 15) + 'deg')
    const distortion = Math.round(state.channels.bass.distortion * 100)
    dist.value = String(distortion)
    distValue.textContent = distortion + ' %'
    dist.parentElement?.style.setProperty('--dial', (-120 + distortion * 2.4) + 'deg')
    const {cutoff: hz, delay} = state.channels[track]
    const hertz = Math.round(hz)
    cutoff.value = String(hertz)
    const frequency = hertz >= 1000 ? Number((hertz / 1000).toFixed(2)).toLocaleString('ru-RU') + ' кГц' : hertz + ' Гц'
    cutoffValue.textContent = frequency
    cutoff.setAttribute('aria-valuetext', hertz + ' Гц, ' + voices[track])
    const cutoffPosition = Math.log(hertz / Number(cutoff.min)) / Math.log(Number(cutoff.max) / Number(cutoff.min))
    cutoff.parentElement?.style.setProperty('--dial', (-120 + cutoffPosition * 240) + 'deg')
    const send = Math.round(delay * 1000) / 10
    echo.value = String(send)
    echoValue.textContent = send.toLocaleString('ru-RU') + ' %'
    echo.setAttribute('aria-valuetext', echoValue.textContent + ', ' + voices[track])
    echo.parentElement?.style.setProperty('--dial', (-120 + send * 2.4) + 'deg')
    showDrive()
    if (!marked.size) root!.dataset.theft = state.stolen ? 'armed' : 'idle'
  }
  function markHuntTarget() {
    const state = audioEngine.getSnapshot()
    const {index: target, ahead} = audioEngine.getHuntCue()
    wreath.dataset.huntAhead = String(ahead)
    for (const cell of cells) {
      cell.element.toggleAttribute('data-response-slot', state.stolen && cell.track === 'bass' && target === (cell.index + 14) % 16)
      cell.element.toggleAttribute('data-armed', state.stolen && cell.track === 'bell' && target === cell.index)
    }
  }
  function setTarget() {
    const bell = audioEngine.getSnapshot().pattern.bell
    for (let offset = 0; offset < 16; offset++) {
      const distance = Math.ceil(offset / 2) * (offset % 2 ? 1 : -1)
      const index = (selected + distance + 16) % 16
      if (bell[index].active) {
        audioEngine.setStealStep(index)
        return true
      }
    }
    return false
  }
  function selectCell(cell: RingCell, toggle: boolean) {
    track = cell.track
    selected = cell.index
    if (toggle) audioEngine.setStep(track, selected, { active: !audioEngine.getSnapshot().pattern[track][selected].active })
    if (track === 'bell' && audioEngine.getSnapshot().stolen) {
      if (!audioEngine.getSnapshot().pattern.bell.some(note => note.active)) audioEngine.setStolen(false)
      else if (!toggle) setTarget()
    }
    refresh()
  }
  for (const button of voiceButtons) {
    button.addEventListener('click', () => {
      const cell = findCell(button.dataset.ringVoice as TrackId, selected)
      if (cell) selectCell(cell, false)
    }, { signal })
  }
  for (const cell of cells) {
    cell.element.addEventListener('click', e => selectCell(cell, !e.shiftKey), { signal })
    cell.element.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) selectCell(cell, true)
        return
      }
      const direction = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key)
      if (direction < 0) return
      e.preventDefault()
      const voice = direction < 2 ? cell.track : TRACKS[(TRACKS.indexOf(cell.track) + (direction === 2 ? 2 : 1)) % 3]
      const index = direction > 1 ? cell.index : (cell.index + (direction === 0 ? 15 : 1)) % 16
      const next = findCell(voice, index)
      if (next) { selectCell(next, false); next.element.focus() }
    }, { signal })
  }
  rotation.addEventListener('input', () => {
    const value = rotation.valueAsNumber
    const delta = value - rotationOf[track]
    if (!Number.isInteger(value) || !delta) return
    rotating = true
    try {
      audioEngine.rotateTrack(track, delta)
      rotationOf[track] = value
      selected = (selected + delta + 16) % 16
      if (track === 'bell' && audioEngine.getSnapshot().stolen) setTarget()
    } finally { rotating = false }
    refresh()
  }, { signal })
  dist.addEventListener('input', () => audioEngine.setChannel('bass', { distortion: dist.valueAsNumber / 100 }), { signal })
  cutoff.addEventListener('input', () => audioEngine.setChannel(track, {cutoff: cutoff.valueAsNumber}), { signal })
  echo.addEventListener('input', () => audioEngine.setChannel(track, {delay: echo.valueAsNumber / 100}), { signal })
  cutoff.addEventListener('dialreset', e => {
    e.preventDefault()
    audioEngine.setChannel(track, {cutoff: factoryChannels[track].cutoff})
  }, { signal })
  echo.addEventListener('dialreset', e => {
    e.preventDefault()
    audioEngine.setChannel(track, {delay: factoryChannels[track].delay})
  }, { signal })
  drive.addEventListener('input', () => audioEngine.setDrive(drive.valueAsNumber / 100), { signal })
  function commitBpm() {
    if (Number.isFinite(bpm.valueAsNumber)) audioEngine.setBpm(Math.round(bpm.valueAsNumber))
    bpm.value = String(audioEngine.getSnapshot().bpm)
  }
  bpm.addEventListener('change', commitBpm, { signal })
  bpm.addEventListener('keydown', e => {
    if (e.key === 'Enter') { commitBpm(); bpm.blur() }
  }, { signal })
  auto.addEventListener('click', () => audioEngine.setAutopilot(!audioEngine.getSnapshot().autopilot), { signal })
  steal.addEventListener('click', () => {
    if (audioEngine.getSnapshot().stolen) audioEngine.setStolen(false)
    else if (setTarget()) {
      audioEngine.setStolen(true)
      // This gesture also unlocks Web Audio on a fresh page.
      if (!starting && !audioEngine.getSnapshot().isPlaying) void startPlayback()
    }
  }, { signal })

  // A pointer and a physical key may own the same voice at once.
  function showPads() {
    for (const pad of pads) {
      const down = [...held.values()].some(v => v.midi === Number(pad.dataset.pad))
      pad.setAttribute('aria-pressed', String(down))
      pad.toggleAttribute('data-held', down)
    }
  }
  function release(source: string, at = performance.now(), cancelled = false) {
    const note = held.get(source)
    if (!note) return
    held.delete(source)
    if (![...held.values()].includes(note)) {
      note.cancelled = cancelled
      // DOM input timestamps retain the real press length even if audio startup stalls the main thread.
      note.gate = Math.min(0.12, Math.max(0.025, (at - note.pressedAt) / 1000))
      if (note.sounding) audioEngine.noteOff(note.track, note.midi, cancelled ? 'cancel' : note.gate)
      if (!cancelled) meterTailUntil = performance.now() + 2000
    }
    showPads()
  }
  async function press(source: string, midi: number, pressedAt = performance.now()) {
    if (held.has(source)) return
    const owner = [...held.values()].find(note => note.track === track && note.midi === midi)
    const note: HeldNote = owner ?? { track, midi, pressedAt, sounding: false, cancelled: false }
    held.set(source, note)
    showPads()
    if (owner) return
    const epoch = inputEpoch
    try {
      await audioEngine.unlock()
      if (epoch !== inputEpoch || note.cancelled) return
      audioEngine.noteOn(note.track, note.midi)
      note.sounding = true
      if (note.gate !== undefined) {
        // A normal tap can end while resume() is pending; play its finite gate once.
        audioEngine.noteOff(note.track, note.midi, note.gate)
        meterTailUntil = performance.now() + 2000
      }
    } catch (err) {
      for (const [id, owned] of held) if (owned === note) held.delete(id)
      showPads()
      console.error('Не удалось включить звук', err)
    }
  }
  function cancelInputs() {
    inputEpoch++
    held.clear()
    meterTailUntil = 0
    showPads()
  }
  function cancelManual() {
    cancelInputs()
    audioEngine.cancelManualNotes()
  }
  function clearEvent() {
    for (const cell of marked.keys()) cell.element.removeAttribute('data-event')
    marked.clear()
    root!.dataset.theft = audioEngine.getSnapshot().stolen ? 'armed' : 'idle'
  }
  function stop(resetToFactory = false) {
    startToken++
    starting = false
    cancelInputs()
    if (resetToFactory) {
      track = 'bell'
      selected = 15
      for (const voice of TRACKS) rotationOf[voice] = 0
      audioEngine.reset()
      bpm.value = String(audioEngine.getSnapshot().bpm)
    } else audioEngine.stop()
    clearEvent()
    seenTime = -Infinity
    seenKinds.clear()
    smoothLevel = 0
    needle.style.transform = 'rotate(0deg)'
    draw()
  }
  async function startPlayback() {
    starting = true
    const token = ++startToken
    try {
      await audioEngine.unlock()
      if (token === startToken) audioEngine.start()
    } catch (err) { console.error('Не удалось запустить транспорт', err) }
    finally { if (token === startToken) starting = false }
  }
  play.addEventListener('click', () => {
    if (starting || audioEngine.getSnapshot().isPlaying) stop()
    else void startPlayback()
  }, { signal })
  reset.addEventListener('click', () => stop(true), { signal })

  for (const pad of pads) {
    const midi = Number(pad.dataset.pad)
    pad.addEventListener('pointerdown', e => {
      if (e.button !== 0) return
      pad.setPointerCapture(e.pointerId)
      void press('p' + e.pointerId, midi, e.timeStamp)
    }, { signal })
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      pad.addEventListener(ev, e => release('p' + e.pointerId, e.timeStamp, ev !== 'pointerup'), { signal })
    }
    pad.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) void press('pad:' + e.code, midi, e.timeStamp)
      }
    }, { signal })
    // Screen readers can activate a button without issuing pointer or key events.
    pad.addEventListener('click', e => {
      if (e.detail !== 0 || [...held.keys()].some(k => k.startsWith('pad:'))) return
      const source = 'at:' + midi
      void press(source, midi).then(() => setTimeout(() => release(source), 130))
    }, { signal })
  }
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); stop(); return }
    const midi = midiByCode.get(e.code)
    const typing = e.composedPath().some(node => node instanceof HTMLElement && (node.isContentEditable || node.matches('input:not([type="range"]), textarea, select')))
    if (midi === undefined || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || typing) return
    e.preventDefault()
    void press('k' + e.code, midi, e.timeStamp)
  }, { signal })
  window.addEventListener('keyup', e => {
    release('k' + e.code, e.timeStamp)
    release('pad:' + e.code, e.timeStamp)
  }, { signal })
  window.addEventListener('blur', cancelManual, { signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelManual() }, { signal })

  function draw() {
    const state = audioEngine.getSnapshot()
    const step = audioEngine.getStep()
    if (step !== previousStep) {
      previousStep = step
      wreath.dataset.playingStep = String(step)
      wreath.style.setProperty('--angle', Math.max(0, step) * 22.5 + 'deg')
      beat.textContent = String(1 + (step >= 0 ? step : selected)).padStart(2, '0')
      hubCaption.textContent = step >= 0 ? 'Шаг' : voices[track]
      for (const cell of cells) cell.element.toggleAttribute('data-current', cell.index === step)
      markHuntTarget()
      if (state.autopilot) showDrive()
    }
    if (state.isPlaying) {
      const { now, recent } = audioEngine.visualEvents()
      for (const [cell, until] of marked) {
        if (now <= until) continue
        cell.element.removeAttribute('data-event')
        marked.delete(cell)
      }
      const resting = state.stolen ? 'armed' : 'idle'
      if (!marked.size && root!.dataset.theft !== resting) root!.dataset.theft = resting
      for (const event of recent) {
        if (event.time < seenTime) continue
        if (event.time > seenTime) seenKinds.clear()
        if (seenKinds.has(event.kind)) continue
        seenTime = event.time
        seenKinds.add(event.kind)
        // Avoid replaying missed gestures in a burst after the browser resumes.
        if (now - event.time > 0.28) continue
        const voice = event.kind === 'hole' ? 'bell' : 'bass'
        const index = event.absolute % 16
        const cell = findCell(voice, index)
        if (cell) {
          cell.element.setAttribute('data-event', event.kind)
          marked.set(cell, event.time + (motion.matches ? 0.4 : 0.24))
        }
        root!.dataset.theft = event.kind
        window.dispatchEvent(new CustomEvent('horovod-event', { detail: { kind: event.kind, track: voice, index, audioTime: event.time, audioNow: now, responseTime: event.responseTime, source: event.source, midi: event.midi } }))
      }
    }
    const analyser = audioEngine.getAnalyser()
    if (analyser && (state.isPlaying || held.size || performance.now() < meterTailUntil || smoothLevel > 0)) {
      if (samples.length !== analyser.fftSize) samples = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (const v of samples) sum += v * v
      const rms = Math.sqrt(sum / samples.length)
      const level = Math.min(1, Math.max(0, (20 * Math.log10(Math.max(0.00001, rms)) + 48) / 48))
      smoothLevel += (level - smoothLevel) * (level > smoothLevel ? 0.7 : 0.25)
      if (smoothLevel < 0.001) smoothLevel = 0
      needle.style.transform = 'rotate(' + (span * smoothLevel).toFixed(2) + 'deg)'
    }
  }
  const unsubscribe = audioEngine.subscribe(refresh)
  // Transport and gestures follow the audio clock on the next display frame.
  let frame = 0
  function repaint() {
    draw()
    frame = requestAnimationFrame(repaint)
  }
  frame = requestAnimationFrame(repaint)
  refresh()
  showPads()
  draw()
  unmount = () => {
    events.abort()
    cancelAnimationFrame(frame)
    unsubscribe()
    stop()
  }
}

export function unmountControls(): void {
  const dispose = unmount
  unmount = undefined
  dispose?.()
}
