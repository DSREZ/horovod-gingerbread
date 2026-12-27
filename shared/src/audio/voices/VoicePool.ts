import type { ChannelState, TrackId } from '../types'

type Lane = TrackId | 'percussion' | 'strings'
type Shape = Pick<ChannelState, 'attack' | 'decay' | 'sustain' | 'release'>

const silence = 0.0001
export type ManualRelease = (minimumGate?: number | 'cancel') => void
const noRelease: ManualRelease = () => {}
const percussionEnvelope: Shape = {
  attack: 0.002,
  decay: 0.085,
  sustain: 0.15,
  release: 0.09
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function frequency(midi: number): number {
  return 440 * 2 ** ((clamp(midi, 0, 127) - 69) / 12)
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  let seed = 0x7f4a7c15
  for (let index = 0; index < samples.length; index++) {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    samples[index] = (seed >>> 0) / 0x80000000 - 1
  }
  return buffer
}

/** One polyphonic slot, including its envelopes and every temporary node it owns. */
class SoundingVoice {
  readonly output: GainNode
  private readonly sources = new Set<AudioScheduledSourceNode>()
  private readonly nodes = new Set<AudioNode>()
  private readonly peak: number
  private readonly sustain: number
  private readonly attack: number
  private readonly decay: number
  private readonly tail: number
  private releaseTime = Infinity
  private endTime = Infinity
  private releaseLevel = silence
  private closed = false
  stolen = false

  constructor(
    ctx: AudioContext,
    readonly lane: Lane,
    readonly onset: number,
    readonly manual: boolean,
    destination: AudioNode,
    settings: Shape,
    velocity: number,
    private readonly onDispose: () => void
  ) {
    this.peak = clamp(velocity, silence, 1)
    this.attack = clamp(settings.attack, 0.002, 12)
    this.decay = clamp(settings.decay, 0.002, 12)
    this.sustain = Math.max(silence, clamp(settings.sustain, 0, 1) * this.peak)
    this.tail = clamp(settings.release, 0.006, 20)
    this.output = this.keep(ctx.createGain())
    this.output.connect(destination)
    const gain = this.output.gain
    gain.setValueAtTime(silence, onset)
    gain.linearRampToValueAtTime(this.peak, onset + this.attack)
    gain.exponentialRampToValueAtTime(
      this.sustain,
      onset + this.attack + this.decay
    )
  }

  private levelAt(time: number): number {
    if (time <= this.onset) return silence
    if (time >= this.releaseTime) {
      const phase = clamp(
        (time - this.releaseTime) / (this.endTime - this.releaseTime),
        0,
        1
      )
      return this.releaseLevel * (silence / this.releaseLevel) ** phase
    }
    const age = time - this.onset
    if (age <= this.attack)
      return silence + ((this.peak - silence) * age) / this.attack
    const phase = clamp((age - this.attack) / this.decay, 0, 1)
    return this.peak * (this.sustain / this.peak) ** phase
  }

  keep<NodeType extends AudioNode>(node: NodeType): NodeType {
    this.nodes.add(node)
    return node
  }

  source(node: AudioScheduledSourceNode): void {
    this.sources.add(node)
    node.onended = () => {
      node.disconnect()
      this.sources.delete(node)
      if (this.sources.size === 0) this.dispose()
    }
  }

  release(when: number, duration = this.tail): void {
    if (this.closed) return
    const at = Math.max(when, this.onset)
    const end = at + duration
    if (end >= this.endTime) return
    const held = Math.max(silence, this.levelAt(at))
    const gain = this.output.gain
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(at)
    } else {
      // Reconstruct the cut ramp on engines without cancelAndHoldAtTime().
      gain.cancelScheduledValues(at)
      if (at <= this.onset) gain.setValueAtTime(held, at)
      else if (at < this.onset + this.attack && at < this.releaseTime) {
        gain.linearRampToValueAtTime(held, at)
      } else {
        gain.exponentialRampToValueAtTime(held, at)
      }
    }
    // Anchor the held value even during the sustain plateau.
    gain.setValueAtTime(held, at)
    gain.exponentialRampToValueAtTime(silence, end)
    this.releaseTime = at
    this.releaseLevel = held
    this.endTime = end
    for (const source of this.sources) source.stop(end + 0.004)
  }

  dispose(): void {
    if (this.closed) return
    this.closed = true
    for (const source of this.sources) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.sources.clear()
    for (const node of this.nodes) node.disconnect()
    this.nodes.clear()
    this.onDispose()
  }
}

export class VoicePool {
  private readonly voices = new Set<SoundingVoice>()
  private readonly noise: AudioBuffer
  private closed = false

  constructor(
    private readonly ctx: AudioContext,
    private readonly destinations: Record<TrackId, AudioNode>
  ) {
    this.noise = noiseBuffer(ctx)
  }

  get size(): number {
    return this.voices.size
  }

  private allocate(
    lane: Lane,
    when: number,
    settings: Shape,
    velocity: number,
    manual = false
  ): SoundingVoice {
    const slots = [...this.voices].filter(
      (voice) => voice.lane === lane && !voice.stolen
    )
    const limit = lane === 'bell' ? 24 : lane === 'percussion' ? 16 : 8
    if (slots.length >= limit) {
      const oldest = slots.reduce((first, voice) =>
        voice.onset < first.onset ? voice : first
      )
      oldest.stolen = true
      if (oldest.onset >= when) oldest.dispose()
      else oldest.release(when, 0.006)
    }
    const voice = new SoundingVoice(
      this.ctx,
      lane,
      when,
      manual,
      this.destinations[lane === 'percussion' ? 'kick' : lane === 'strings' ? 'bass' : lane],
      settings,
      velocity,
      () => this.voices.delete(voice)
    )
    this.voices.add(voice)
    return voice
  }

  private oscillator(
    voice: SoundingVoice,
    type: OscillatorType,
    hz: number,
    destination: AudioNode,
    bendHz?: number,
    bendLength = 0.08
  ): void {
    const oscillator = this.ctx.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(hz, voice.onset)
    if (bendHz !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(
        bendHz,
        voice.onset + bendLength
      )
    }
    oscillator.connect(destination)
    voice.source(oscillator)
    oscillator.start(voice.onset)
  }

  private layer(
    voice: SoundingVoice,
    peak: number,
    remaining: number,
    decay: number,
    destination: AudioNode = voice.output
  ): GainNode {
    const level = voice.keep(this.ctx.createGain())
    level.gain.setValueAtTime(peak, voice.onset)
    level.gain.exponentialRampToValueAtTime(
      Math.max(silence, remaining),
      voice.onset + decay
    )
    level.connect(destination)
    return level
  }

  private bell(voice: SoundingVoice, hz: number): void {
    // A soft felt strike. A stretched upper octave and a quiet, detuned
    // unison sustain the pitch after the much shorter metallic transient.
    const soft = hz < 360
    const partials = [
      [1, .43, .125, 1.14],
      [1.003, .095, .03, 1.42],
      [2.002, soft ? .23 : .105, .017, .46],
      [3.007, .063, .004, .29],
      [4.015, .068, .003, .34],
      [5.033, .027, .001, .24],
      [6.82, soft ? .06 : .039, .001, .13]
    ]
    for (const [ratio, peak, rest, decay] of partials)
      this.oscillator(voice,'sine',hz * ratio,this.layer(voice, peak, rest, decay))
    if (hz >= 360)
      this.oscillator(voice,'triangle',hz * .4998,this.layer(voice,.112,.02,.69))
    this.noiseBurst(voice,voice.onset,.035,.04,'bandpass',1180,.1)
  }

  private bass(voice: SoundingVoice, hz: number, drive: number): void {
    const filter = voice.keep(this.ctx.createBiquadFilter())
    filter.type = 'lowpass'
    filter.Q.setValueAtTime(0.9 + drive * 1.8, voice.onset)
    filter.frequency.setValueAtTime(1200 + drive * 1900, voice.onset)
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(145, hz * 2.8),
      voice.onset + 0.29
    )
    filter.connect(voice.output)
    this.oscillator(
      voice,
      'triangle',
      hz,
      this.layer(voice, 0.49, 0.32, 0.43, filter)
    )
    this.oscillator(
      voice,
      'sawtooth',
      hz,
      this.layer(voice, 0.038 + 0.13 * drive, 0.016, 0.22, filter)
    )
  }

  // The downbeat of the bass pattern also bows three soft upper strings.
  // They share its mixer strip, mute, filter and transport lifecycle.
  harmony(when: number, duration: number, notes: readonly number[], level: number): void {
    if (this.closed || !level) return
    const at = Math.max(this.ctx.currentTime, when)
    const voice = this.allocate('strings', at, {
      attack: Math.min(.25, duration * .2), decay: 1.35, sustain: .73, release: 1.94
    }, level)
    const lowpass = voice.keep(this.ctx.createBiquadFilter())
    lowpass.frequency.setValueAtTime(930, at)
    lowpass.Q.setValueAtTime(.32, at)
    lowpass.connect(voice.output)
    for (const note of notes) {
      const hz = frequency(note)
      this.oscillator(voice, 'triangle', hz * .997, this.layer(voice,.12,.082,1.8,lowpass))
      this.oscillator(voice, 'sawtooth', hz * 1.004, this.layer(voice,.056,.046,1.5,lowpass))
    }
    voice.release(at + duration * .88)
  }

  private kick(voice: SoundingVoice): void {
    this.oscillator(
      voice,
      'sine',
      155,
      this.layer(voice, 0.77, 0.001, 0.53),
      46,
      0.083
    )
    this.oscillator(
      voice,
      'triangle',
      263,
      this.layer(voice, 0.045, silence, 0.037),
      80,
      0.043
    )
  }

  play(
    track: TrackId,
    midi: number,
    velocity: number,
    when: number,
    duration: number | null,
    settings: ChannelState,
    drive: number
  ): ManualRelease {
    if (this.closed || !Number.isFinite(midi) || velocity <= 0) return noRelease
    const at = Math.max(this.ctx.currentTime, when)
    // Give keyboard chords a longer bloom and reserve headroom for several keys.
    const keys = track === 'bell' && duration === null
    const voice = this.allocate(
      track, at,
      keys ? { ...settings, attack: .012, decay: .68, release: 2.45 } : settings,
      keys ? velocity * .65 : velocity,
      duration === null
    )
    if (track === 'bell') this.bell(voice, frequency(midi))
    else if (track === 'bass')
      this.bass(voice, frequency(midi), clamp(drive, 0, 1))
    else this.kick(voice)
    if (duration !== null) voice.release(at + Math.max(0.004, duration))
    if (track === 'kick') voice.release(at + 0.46, 0.012)
    return (minimumGate = 0) => {
      const now = this.ctx.currentTime
      if (minimumGate === 'cancel') {
        if (now <= at) voice.dispose()
        else voice.release(now, 0.012)
        return
      }
      // A cold output device may report running while its audio clock is still at zero.
      voice.release(Math.max(now, at + minimumGate))
    }
  }

  private noiseBurst(
    voice: SoundingVoice,
    start: number,
    length: number,
    volume: number,
    kind: BiquadFilterType,
    hz: number,
    offset: number
  ): void {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = voice.keep(this.ctx.createBiquadFilter())
    filter.type = kind
    filter.frequency.setValueAtTime(hz, start)
    filter.Q.setValueAtTime(0.72, start)
    const amp = voice.keep(this.ctx.createGain())
    amp.gain.setValueAtTime(silence, start)
    amp.gain.linearRampToValueAtTime(volume, start + 0.002)
    amp.gain.exponentialRampToValueAtTime(silence, start + length)
    source.connect(filter).connect(amp).connect(voice.output)
    voice.source(source)
    source.start(start, offset)
    source.stop(start + length + 0.003)
  }

  hat(when: number, step: number, velocity: number): void {
    if (this.closed || velocity <= 0) return
    const at = Math.max(this.ctx.currentTime, when)
    const voice = this.allocate('percussion', at, percussionEnvelope, velocity)
    this.noiseBurst(
      voice,
      at,
      step % 8 === 6 ? 0.24 : 0.12,
      0.17,
      'highpass',
      6200,
      (step * 0.071) % 0.47
    )
    if (step % 8 === 6) {
      // Tiny resonances of sleigh bells, under the brushed stroke.
      for (const hz of [2810, 3722, 4395, 5507, 6320])
        this.oscillator(voice, 'sine', hz + step * 2, this.layer(voice, .034, silence, .26))
      voice.release(at + .28, .01)
    }
  }

  snare(when: number, velocity: number): void {
    if (this.closed || velocity <= 0) return
    const at = Math.max(this.ctx.currentTime, when)
    const voice = this.allocate('percussion', at, percussionEnvelope, velocity)
    this.oscillator(
      voice,
      'triangle',
      210,
      this.layer(voice, 0.24, silence, 0.13),
      135,
      0.065
    )
    this.noiseBurst(voice, at, 0.23, 0.63, 'bandpass', 1880, 0.12)
    this.noiseBurst(voice, at + 0.017, 0.14, 0.27, 'highpass', 4100, 0.36)
    voice.release(at + 0.23, 0.01)
  }

  cancelFrom(time: number): void {
    for (const voice of this.voices) {
      if (!voice.manual && voice.onset >= time) voice.dispose()
    }
  }

  releaseAll(manualOnly = false): void {
    const now = this.ctx.currentTime
    for (const voice of this.voices) {
      if (manualOnly && !voice.manual) continue
      if (voice.onset >= now) voice.dispose()
      else voice.release(now, 0.012)
    }
  }

  clear(): void {
    for (const voice of this.voices) voice.dispose()
  }

  dispose(): void {
    if (this.closed) return
    this.closed = true
    this.clear()
  }
}
