import { snapshot, type Scene } from './scenes'
import { Clock } from './core/Clock'
import { Scheduler } from './core/Scheduler'
import { Mixer } from './fx/Mixer'
import { VoicePool, type ManualRelease } from './voices/VoicePool'
import { arrange, frameAt } from './generative/Autopilot'
import { mulberry32, musicalDraw } from './generative/prng'
import { euclid, initialState } from './sequencer/Pattern'
import { inBar, songGate, harmonyAt } from './sequencer/WinterSong'
import {
  TRACKS,
  type ApplyMode,
  type ChannelState,
  type EngineDiagnostics,
  type EngineState,
  type Pattern,
  type Step,
  type TrackId
} from './types'
import { clamp } from './utils/math'

export type {
  ApplyMode,
  Channels,
  ChannelState,
  EngineDiagnostics,
  EngineState,
  Pattern,
  Step,
  TrackId
} from './types'
export { NOTE_KEYS, euclid } from './sequencer/Pattern'
export { TRACKS } from './types'

type Pending = {
  at: number
  pattern: Pattern
  manual: Set<string>
  scene: boolean
}
type VisualEvent = { kind: 'hole' | 'answer'; absolute: number; time: number; responseTime?: number; source: number; midi: number }
type Theft = { source: number; midi: number; velocity: number }
type ChannelParam = Exclude<keyof ChannelState, 'muted' | 'solo'>
const RANGES: Record<ChannelParam, [number, number]> = {
  volumeDb: [-72, 6],
  pan: [-1, 1],
  attack: [0.002, 2],
  decay: [0.01, 3],
  sustain: [0, 1],
  release: [0.012, 5],
  cutoff: [35, 19800],
  delay: [0, 1],
  reverb: [0, 1],
  chorus: [0, 1],
  distortion: [0, 1],
  lfo: [0, 1]
}
const laneKey = (track: TrackId, step: number): string => track + '/' + step

export class AudioEngine {
  private state = initialState()
  private readonly subscribers = new Set<() => void>()
  private readonly clock = new Clock()
  private context?: AudioContext
  private mixer?: Mixer
  private voices?: VoicePool
  private scheduler?: Scheduler
  private pending?: Pending
  private pattern = this.state.pattern
  private manualSteps = new Set<string>()
  private manualDrive = false
  private expressionHolds: Partial<Record<TrackId, number>> = {}
  private manualStolen = false
  private lastManualStolen = false
  private masterMuted = false
  private stoppedWithTails = false
  private firstHuntSlot = 15
  private huntHistory: number[] = []
  private draws = { bell: 0, bass: 0, kick: 0 }
  private held = new Map<string, ManualRelease>()
  private stolenReturns = new Map<number, Theft>()
  private events: VisualEvent[] = []
  private releaseAt = -Infinity
  public visualEvents() {
    const now = this.context?.currentTime ?? 0
    const absolute = this.getAbsoluteStep()
    const recent = this.events.filter(
      (e) => e.time <= now && e.absolute > absolute - 16
    )
    const upcomingHole = this.events.find(
      (e) => e.kind === 'hole' && e.time > now
    )
    return { now, recent, upcomingHole, releaseAt: this.releaseAt }
  }
  private unlockVersion = 0

  private stopMorphClock?: () => void
  private morphHolds = new Set<string>()
  private cancelMorph() {
    this.stopMorphClock?.()
    this.stopMorphClock = undefined
    this.morphHolds.clear()
  }
  public loadScene(scene: Scene, duration = 0) {
    this.cancelMorph()
    const source = snapshot(this.state)
    const context = this.context
    const clockMs = context
      ? () => context.currentTime * 1000
      : () => performance.now()
    const start = clockMs()
    this.manualDrive = true
    this.expressionHolds = {}
    const manual = new Set<string>()
    for (const t of TRACKS)
      for (let i = 0; i < 16; i++) manual.add(laneKey(t, i))
    if (this.state.isPlaying) {
      const at = Math.ceil(this.nextPlayable() / 16) * 16
      this.pending = { at, pattern: scene.pattern, manual, scene: true }
      this.patch({ pattern: scene.pattern, hasPending: true }, at)
    } else {
      this.pattern = scene.pattern
      this.manualSteps = manual
      this.patch({ pattern: scene.pattern })
    }
    this.setSeed(scene.seed)
    const apply = () => {
      const progress =
        duration > 0 ? Math.min(1, (clockMs() - start) / duration) : 1
      const blend = (a: number, b: number) => a + (b - a) * progress
      const channels = { ...this.state.channels }
      for (const track of TRACKS) {
        const channel = { ...channels[track] }
        for (const k of Object.keys(RANGES) as ChannelParam[]) {
          if (!this.morphHolds.has(track + k)) {
            channel[k] = clamp(
              blend(source.channels[track][k], scene.channels[track][k]),
              ...RANGES[k]
            )
          }
        }
        if (progress === 1)
          for (const k of ['muted', 'solo'] as const) {
            if (!this.morphHolds.has(track + k))
              channel[k] = scene.channels[track][k]
          }
        channels[track] = channel
      }
      const drive = this.morphHolds.has('drive')
        ? this.state.drive
        : blend(source.drive, scene.drive)
      const bpm = this.morphHolds.has('bpm')
        ? this.state.bpm
        : Math.round(blend(source.bpm, scene.bpm))
      // Existing notes keep their envelopes. The scheduler samples the new envelope on each new attack.
      const from = this.state.isPlaying && bpm !== this.state.bpm ? this.nextPlayable() : undefined
      this.patch({ channels, drive, bpm }, from)
      if (progress === 1) this.cancelMorph()
    }
    if (duration > 0) this.stopMorphClock = Scheduler.watchAutomation(apply)
    apply()
  }
  public getSnapshot = (): EngineState => this.state
  public subscribe = (listener: () => void): (() => void) => {
    this.subscribers.add(listener)
    return () => {
      this.subscribers.delete(listener)
    }
  }

  public async unlock(): Promise<void> {
    const version = this.unlockVersion
    const ctx =
      this.context ??
      (this.context = new AudioContext({ latencyHint: 'interactive' }))
    if (ctx.state !== 'running') await ctx.resume()
    if (version !== this.unlockVersion || ctx !== this.context) return
    if (!this.mixer) {
      this.mixer = new Mixer(
        ctx,
        this.state.channels,
        this.state.drive,
        this.state.bpm
      )
      this.mixer.setMuted(this.masterMuted)
      this.voices = new VoicePool(ctx, this.mixer.inputs)
      this.scheduler = new Scheduler(
        ctx,
        this.clock,
        (step, t) => this.scheduleStep(step, t),
        (step) => this.observe(step)
      )
    }
  }

  public start(leadInSeconds = 0): void {
    if (
      !this.context ||
      this.context.state !== 'running' ||
      !this.scheduler ||
      this.state.isPlaying
    )
      return
    this.events = []
    this.releaseAt = -Infinity
    this.stolenReturns.clear()
    this.huntHistory = []
    const lead = Number.isFinite(leadInSeconds)
      ? clamp(leadInSeconds, 0.035, 30)
      : 0.035
    // Clearing the previous take may rebuild several convolution buffers.
    // Timestamp the downbeat only once the mixer is ready to receive it.
    this.openOutput()
    this.clock.start(this.context.currentTime + lead, this.state.bpm)
    this.patch({
      isPlaying: true,
      stolen:
        this.state.autopilot && !this.manualStolen
          ? frameAt(0).steal
          : this.state.stolen,
      scene: this.state.autopilot ? frameAt(0).name : 'Ручная игра'
    })
    this.scheduler.start()
  }
  private silenceTransport(): void {
    this.cancelMorph()
    this.scheduler?.stop()
    this.voices?.releaseAll()
    this.held.clear()
    this.mixer?.setMuted(true)
    this.stoppedWithTails = Boolean(this.mixer)
    this.events = []
    this.releaseAt = -Infinity
    this.stolenReturns.clear()
    this.huntHistory = []
  }
  public stop(): void {
    this.silenceTransport()
    this.commitPending()
    if (this.state.isPlaying)
      this.patch({
        isPlaying: false,
        stolen:
          this.state.autopilot && !this.manualStolen
            ? frameAt(0).steal
            : this.state.stolen,
        scene: this.state.autopilot ? frameAt(0).name : 'Ручная игра'
      })
  }
  /** Clear both editable and audible patterns, including edits queued for the next bar. */
  public reset(): void {
    this.unlockVersion++
    this.silenceTransport()
    const defaults = initialState()
    this.pending = undefined
    this.pattern = defaults.pattern
    this.manualSteps.clear()
    this.manualDrive = false
    this.expressionHolds = {}
    this.manualStolen = false
    this.lastManualStolen = false
    this.masterMuted = false
    this.firstHuntSlot = 15
    this.draws = { bell: 0, bass: 0, kick: 0 }
    this.patch(defaults)
  }
  public dispose(): void {
    this.unlockVersion++
    this.stop()
    this.voices?.dispose()
    this.mixer?.dispose()
    const ctx = this.context
    this.context = undefined
    this.mixer = undefined
    this.voices = undefined
    this.scheduler = undefined
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined)
  }

  public getTime(): number {
    return this.state.isPlaying && this.context
      ? Math.max(0, this.context.currentTime - this.clock.origin)
      : 0
  }
  public getLeadInRemaining(): number {
    return this.state.isPlaying && this.context
      ? Math.max(0, this.clock.origin - this.context.currentTime)
      : 0
  }
  public getAbsoluteStep(): number {
    return this.state.isPlaying && this.context
      ? this.clock.stepAt(this.context.currentTime)
      : -1
  }
  public getStep(): number {
    if (!this.state.isPlaying || !this.context) return -1
    const now = this.context.currentTime
    const step = this.clock.stepAt(now)
    if (step < 0) return -1
    // The displayed spoke follows the same delayed offbeat as the native sources.
    const drive = this.state.autopilot && !this.manualDrive ? frameAt(step).drive : this.state.drive
    return (now < this.swungTime(step, this.clock.at(step), drive) ? step - 1 : step) % 16
  }
  public getAnalyser(): AnalyserNode | null {
    return this.mixer?.analyser ?? null
  }
  public getRecordingStream(): MediaStream | null {
    return this.mixer?.recordingStream() ?? null
  }
  public getDiagnostics(): EngineDiagnostics {
    const now = this.context?.currentTime ?? 0
    const running = this.state.isPlaying && this.context !== undefined
    const absoluteStep = running ? this.clock.stepAt(now) : -1
    return {
      scheduledSteps: this.scheduler?.scheduledSteps ?? 0,
      missedSteps: this.scheduler?.missedSteps ?? 0,
      lastScheduledTime: this.scheduler?.lastScheduledTime ?? 0,
      absoluteStep,
      audioState: this.context?.state ?? 'uninitialized',
      elapsedSeconds: running ? Math.max(0, now - this.clock.origin) : 0,
      activeVoices: this.voices?.size ?? 0
    }
  }
  public getEffectiveDrive(): number {
    if (!this.state.autopilot || this.manualDrive || !this.state.isPlaying)
      return this.state.drive
    return frameAt(Math.max(0, this.getDiagnostics().absoluteStep)).drive
  }
  public setMuted(value: boolean): void {
    this.masterMuted = value
    this.mixer?.setMuted(value)
  }
  public setBpm(value: number): void {
    if (this.stopMorphClock) this.morphHolds.add('bpm')
    if (!Number.isFinite(value)) return
    const bpm = clamp(value, 45, 220)
    if (bpm === this.state.bpm) return
    this.patch({ bpm }, this.nextPlayable())
  }
  public setDrive(value: number): void {
    if (this.stopMorphClock) this.morphHolds.add('drive')
    if (!Number.isFinite(value)) return
    this.manualDrive = true
    this.expressionHolds = {}
    this.patch({ drive: clamp(value, 0, 1) }, this.nextPlayable())
  }
  public setStolen(value: boolean): void {
    this.manualStolen = true
    this.lastManualStolen = value
    if (!value) {
      this.releaseAt = this.context?.currentTime ?? 0
      // Returning a bauble also withdraws the reply for a hole already heard.
      this.stolenReturns.clear()
      this.huntHistory = []
    }
    this.patch({ stolen: value }, this.nextPlayable())
  }
  private huntTarget(bell: Step[], before: number): {index: number; earliest: number} {
    const lastAt = new Map<number, number>()
    let previous = -Infinity
    for (const source of this.huntHistory) {
      if (source >= before) break
      previous = source
      lastAt.set(source % 16, source)
    }
    // Leave room for the bass accent, the pull behind the desk and the next wind-up. Among playable notes,
    // take the least recently stolen; break ties in the order they reach the beat.
    const earliest = previous + 24
    const origin = Number.isFinite(previous) ? earliest % 16 : this.firstHuntSlot
    let index = -1, oldest = Infinity
    for (let offset = 0; offset < 16; offset++) {
      const slot = (origin + offset) % 16, step = bell[slot]
      if (!step.active || step.velocity <= 0 || step.probability <= 0) continue
      const last = lastAt.get(slot) ?? -Infinity
      if (last < oldest) { index = slot; oldest = last }
    }
    return { index, earliest }
  }
  public getHuntCue() {
    const step = this.getAbsoluteStep()
    const {index, earliest} = this.huntTarget(this.state.pattern.bell, step + 1)
    const from = Math.max(0, step, earliest)
    const absolute = from + (index - from % 16 + 16) % 16
    return {index, ahead: absolute - step}
  }
  public getStealSteps(): readonly number[] {
    const {index} = this.getHuntCue()
    return index < 0 ? [] : [index]
  }
  public setStealStep(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index > 15) return
    this.firstHuntSlot = index
    this.huntHistory = []
    if (this.state.stolen || this.state.autopilot) this.replan(this.nextPlayable())
  }
  public setSeed(value: number): void {
    if (!Number.isFinite(value)) return
    this.draws = { bell: 0, bass: 0, kick: 0 }
    this.patch({ seed: value >>> 0 }, this.nextPlayable())
  }
  public setApplyMode(mode: ApplyMode): void {
    if (mode === this.state.applyMode) return
    this.patch({ applyMode: mode })
    if (mode === 'immediate' && this.pending && !this.pending.scene) {
      this.commitPending(this.nextPlayable())
    }
  }
  public setAutopilot(value: boolean): void {
    if (value === this.state.autopilot) return
    this.manualDrive = false
    this.expressionHolds = {}
    this.manualStolen = false
    const frame = frameAt(Math.max(0, this.getAbsoluteStep()))
    this.patch({
      autopilot: value,
      scene: value ? frame.name : 'Ручная игра',
      stolen: value ? frame.steal : this.lastManualStolen
    }, this.nextPlayable())
  }
  public setStep(track: TrackId, index: number, edit: Partial<Step>): void {
    if (!Number.isInteger(index) || index < 0 || index >= 16) return
    const step: Partial<Step> = {}
    if (typeof edit.active === 'boolean') step.active = edit.active
    if (Number.isFinite(edit.midi)) {
      step.midi = Math.round(clamp(edit.midi!, 12, 108))
      step.phraseSlot = undefined
    }
    if (Number.isFinite(edit.velocity))
      step.velocity = clamp(edit.velocity!, 0, 1)
    if (Number.isFinite(edit.probability))
      step.probability = clamp(edit.probability!, 0, 1)
    this.editTrack(
      track,
      (current) =>
        current.map((item, position) =>
          position === index ? { ...item, ...step } : item
        ),
      [index]
    )
  }
  public rotateTrack(track: TrackId, delta: number): void {
    if (!Number.isInteger(delta) || delta % 16 === 0) return
    const distance = ((delta % 16) + 16) % 16
    this.editTrack(track, row => row.map((_, index) => row[(index - distance + 16) % 16]))
  }
  public setEuclid(track: TrackId, pulses: number, rotation = 0): void {
    if (!Number.isFinite(pulses) || !Number.isFinite(rotation)) return
    const rhythm = euclid(pulses, rotation)
    this.editTrack(track, (current) =>
      current.map((step, index) => ({
        ...step,
        active: rhythm[index]
      }))
    )
  }
  public randomize(track: TrackId): void {
    const random = mulberry32(
      this.state.seed ^
        Math.imul(++this.draws[track], 0x6d2b79f5) ^
        TRACKS.indexOf(track)
    )
    const notes =
      track === 'bass' ? [36, 36, 43, 46, 48, 41] : [72, 74, 76, 79, 81, 84]
    const pattern = this.state.pattern[track].map((step, index): Step => ({
      ...step,
      active: index === 0 || random() < (track === 'kick' ? 0.29 : 0.43),
      midi: track === 'kick' ? 36 : notes[Math.floor(random() * notes.length)],
      phraseSlot: undefined,
      velocity: 0.62 + 0.37 * random(),
      probability: 1
    }))
    this.editTrack(track, () => pattern)
  }
  public setChannel(track: TrackId, edit: Partial<ChannelState>): void {
    if (this.stopMorphClock)
      for (const k of Object.keys(edit)) this.morphHolds.add(track + k)
    if (
      this.state.autopilot &&
      !this.manualDrive &&
      (Number.isFinite(edit.cutoff) || Number.isFinite(edit.distortion))
    ) {
      this.expressionHolds[track] ??= this.getEffectiveDrive()
    }
    const updated = { ...this.state.channels[track] }
    for (const key of Object.keys(RANGES) as ChannelParam[]) {
      const value = edit[key]
      if (value !== undefined && Number.isFinite(value))
        updated[key] = clamp(value, ...RANGES[key])
    }
    if (typeof edit.muted === 'boolean') updated.muted = edit.muted
    if (typeof edit.solo === 'boolean') updated.solo = edit.solo
    this.patch({ channels: { ...this.state.channels, [track]: updated } }, this.nextPlayable())
  }
  private openOutput(): void {
    if (this.stoppedWithTails) {
      this.stoppedWithTails = false
      this.voices?.clear()
      this.mixer?.clearTails()
      this.updateMixer()
    }
    this.mixer?.setMuted(this.masterMuted)
  }
  public noteOn(track: TrackId, midi: number, velocity = 1): void {
    if (
      !this.voices ||
      this.context?.state !== 'running' ||
      !Number.isFinite(midi) ||
      !Number.isFinite(velocity)
    )
      return
    const key = laneKey(track, midi)
    this.held.get(key)?.('cancel')
    if (!this.state.isPlaying) this.openOutput()
    const release = this.voices.play(
      track,
      Math.round(clamp(midi, 12, 108)),
      clamp(velocity, 0, 1),
      this.context.currentTime + 0.004,
      null,
      this.state.channels[track],
      this.getEffectiveDrive()
    )
    this.held.set(key, release)
  }
  public noteOff(track: TrackId, midi: number, minimumGate: number | 'cancel' = 0.025): void {
    const key = laneKey(track, midi)
    this.held.get(key)?.(minimumGate)
    this.held.delete(key)
  }
  public cancelManualNotes(): void {
    this.held.clear()
    this.voices?.releaseAll(true)
  }
  private patch(update: Partial<EngineState>, replanFrom?: number): void {
    const tempoChanged = update.bpm !== undefined && update.bpm !== this.state.bpm
    this.state = { ...this.state, ...update }
    if (update.channels || update.bpm !== undefined || update.drive !== undefined || update.autopilot !== undefined)
      this.updateMixer()
    // Install the audible edit before rebuilding native sources, before subscribers can paint.
    if (replanFrom !== undefined) this.replan(replanFrom, tempoChanged)
    this.subscribers.forEach((notify) => notify())
  }
  private updateMixer(): void {
    this.mixer?.update(
      this.state.channels,
      this.getEffectiveDrive(),
      this.state.bpm,
      this.expressionHolds
    )
  }
  private nextPlayable(): number {
    if (!this.state.isPlaying || !this.context) return 0
    return Math.max(0, this.clock.stepAt(this.context.currentTime + 0.004) + 1)
  }
  private replan(requested: number, tempoChanged = false): void {
    if (!this.state.isPlaying || !this.context) return
    // Keep any onset that became imminent while the edit was being computed.
    const from = Math.max(requested, this.nextPlayable())
    const when = this.clock.at(from)
    if (tempoChanged) this.clock.tempo(this.state.bpm, from)
    this.events = this.events.filter((e) => e.absolute < from)
    this.huntHistory = this.huntHistory.filter(source => source < from)
    this.voices?.cancelFrom(when)
    this.mixer?.cancelExpression(when)
    for (const [due, value] of this.stolenReturns)
      if (value.source >= from) this.stolenReturns.delete(due)
    this.scheduler?.replan(from)
  }
  private editTrack(
    track: TrackId,
    change: (row: Step[]) => Step[],
    positions?: number[]
  ): void {
    this.observe(this.getDiagnostics().absoluteStep)
    const update = (base: Pattern): Pattern => ({
      ...base,
      [track]: change(base[track])
    })
    const pattern = update(this.state.pattern)
    const touched = positions ?? pattern[track].map((_, i) => i)
    const mark = (manual: Set<string>) => {
      for (const i of touched) manual.add(laneKey(track, i))
    }
    let from = this.nextPlayable()
    if (this.state.isPlaying && this.state.applyMode === 'bar') {
      from = this.pending?.at ?? Math.ceil(from / 16) * 16
      const manual = new Set(this.pending?.manual ?? this.manualSteps)
      mark(manual)
      this.pending = {
        at: from,
        pattern,
        manual,
        scene: this.pending?.scene ?? false
      }
    } else {
      // The editor previews the queued scene. Apply only the performer's edit to the audible row.
      this.pattern = this.pending ? update(this.pattern) : pattern
      mark(this.manualSteps)
      if (this.pending) {
        this.pending.pattern = pattern
        mark(this.pending.manual)
      }
    }
    this.patch({ pattern, hasPending: Boolean(this.pending) }, from)
  }
  private commitPending(replanFrom?: number): void {
    if (!this.pending) return
    this.pattern = this.pending.pattern
    this.manualSteps = this.pending.manual
    this.pending = undefined
    this.patch({ hasPending: false }, replanFrom)
  }
  private observe(step: number): void {
    if (this.pending && step >= this.pending.at) this.commitPending()
    if (this.state.autopilot && step >= 0) {
      const frame = frameAt(step)
      const stolen = this.manualStolen ? this.state.stolen : frame.steal
      if (this.state.scene !== frame.name || this.state.stolen !== stolen) {
        if (!stolen && this.state.stolen)
          this.releaseAt = this.context?.currentTime ?? 0
        this.patch({ scene: frame.name, stolen })
      }
    }
  }
  private swungTime(absolute: number, when: number, drive: number): number {
    const dt = this.clock.at(absolute + 1) - when
    return when + (absolute % 2 ? Math.min(0.022, dt * 0.15) * (1 - drive) : 0)
  }
  private scheduleStep(absolute: number, when: number): void {
    const pool = this.voices
    if (!pool) return
    const index = absolute % 16
    const pending =
      this.pending && absolute >= this.pending.at ? this.pending : undefined
    const pattern = pending?.pattern ?? this.pattern
    const manual = pending?.manual ?? this.manualSteps
    const auto = this.state.autopilot ? frameAt(absolute) : undefined
    const drive = auto && !this.manualDrive ? auto.drive : this.state.drive
    const steals = auto && !this.manualStolen ? auto.steal : this.state.stolen
    if (auto && !this.manualDrive && absolute % 4 === 0)
      this.mixer?.express(
        this.state.channels,
        drive,
        when,
        this.expressionHolds
      )
    const dt = this.clock.at(absolute + 1) - when
    const time = this.swungTime(absolute, when, drive)
    this.events = this.events.filter((e) => e.absolute >= absolute - 34)
    const due = this.stolenReturns.get(absolute)
    const beatEnabled = pattern.kick.some(k => k.active && k.velocity > 0 && k.probability > 0)
    const hunt = steals ? this.huntTarget(pattern.bell, absolute) : undefined
    for (const track of TRACKS) {
      const locked = manual.has(laneKey(track, index))
      let step = inBar(track, pattern[track][index], absolute)
      if (track === 'kick' && !beatEnabled) continue
      if (auto && !locked)
        step = arrange(step, track, absolute, this.state.seed, auto)
      if (
        !auto &&
        track === 'kick' &&
        !locked &&
        drive > 0.3 &&
        (index === 4 || index === 12)
      ) {
        step = {
          ...step,
          active: true,
          velocity: clamp((drive - 0.24) / 0.58, 0.12, 1)
        }
      }
      if (track === 'bass' && due) {
        this.events.push({ kind: 'answer', absolute, time, source: due.source, midi: due.midi })
        pool.play(
          track,
          due.midi,
          due.velocity,
          time,
          dt * 1.9,
          this.state.channels.bass,
          drive
        )
        continue
      }
      if (
        !step.active ||
        step.velocity <= 0 ||
        musicalDraw(this.state.seed, absolute, TRACKS.indexOf(track)) >=
          step.probability
      )
        continue
      if (track === 'bell' && hunt?.index === index && absolute >= hunt.earliest &&
          ![absolute, absolute + 1].some(due => this.stolenReturns.has(due))) {
        const reply = absolute + 2
        const replyDrive = auto && !this.manualDrive ? frameAt(reply).drive : drive
        const responseTime = this.swungTime(reply, this.clock.at(reply), replyDrive)
        this.events.push({ kind: 'hole', absolute, time, responseTime, source: absolute, midi: step.midi })
        this.huntHistory.push(absolute)
        if (this.huntHistory.length > 64) this.huntHistory.shift()
        this.stolenReturns.set(absolute + 2, {
          midi: step.midi - 24,
          velocity: step.velocity,
          source: absolute
        })
        continue
      }
      if (track === 'bass' && step.phraseSlot === 0)
        pool.harmony(time, dt * 16, harmonyAt(Math.floor(absolute/16)), step.velocity)
      pool.play(
        track,
        step.midi,
        step.velocity,
        time,
        dt * songGate(track, step),
        this.state.channels[track],
        drive
      )
    }
    // At 220 BPM the planner is five steps ahead. Keep a debt until the bass
    // has actually sounded, so editing another lane can still reschedule it.
    const soundingStep = this.getAbsoluteStep()
    for (const key of this.stolenReturns.keys())
      if (key < soundingStep) this.stolenReturns.delete(key)
    const bar = Math.floor(absolute / 16) % 88
    if (!beatEnabled || (auto && (bar < 4 || (bar >= 40 && bar < 48) || bar >= 80))) return
    // A soft half-time backbeat leaves the intervening eighths free.
    if (index === 8) pool.snare(time, .31 + drive * .24)
    if ((index === 4 || index === 12) && drive > .36) pool.snare(time, drive * .39)
    if (index % 8 === 6) pool.hat(time, index, .29 + drive * .35)
    else if (index % 4 === 2 && drive > .18) pool.hat(time, index, drive * .36)
    else if (index % 2 === 0 && drive > .68) pool.hat(time, index, drive * .2)
  }
}
export const audioEngine = new AudioEngine()
