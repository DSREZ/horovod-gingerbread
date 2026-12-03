import {
  TRACKS,
  type Channels,
  type ChannelState,
  type TrackId
} from '../types'
import { mulberry32 } from '../generative/prng'
import { clamp, dbToGain } from '../utils/math'

function target(
  param: AudioParam,
  value: number,
  when: number,
  smooth = 0.018
): void {
  param.setTargetAtTime(value, when, smooth)
}

function impulse(ctx: AudioContext): AudioBuffer {
  const size = Math.round(ctx.sampleRate * 1.15)
  const buffer = ctx.createBuffer(2, size, ctx.sampleRate)
  const random = mulberry32(0x71d6b7)
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let index = 0; index < size; index++) {
      const t = index / size
      samples[index] = (2 * random() - 1) * (1 - t) ** 3.2
    }
  }
  return buffer
}

/** Independent series FX and parallel returns on each strip. Mute also silences its returns. */
class ChannelStrip {
  public readonly input: GainNode
  private readonly nodes: AudioNode[] = []
  private readonly filter: BiquadFilterNode
  private readonly pre: GainNode
  private readonly dry: GainNode
  private readonly wet: GainNode
  private readonly lfo: OscillatorNode
  private readonly lfoDepth: GainNode
  private readonly chorusOsc: OscillatorNode
  private readonly chorusMix: GainNode
  private readonly echo: DelayNode
  private readonly echoSend: GainNode
  private readonly roomSend: GainNode
  private readonly pan: StereoPannerNode
  private readonly fader: GainNode

  public constructor(
    ctx: AudioContext,
    private readonly track: TrackId,
    room: AudioBuffer,
    input: GainNode,
    pan: StereoPannerNode
  ) {
    const now = ctx.currentTime
    const keep = <N extends AudioNode>(node: N): N => {
      this.nodes.push(node)
      return node
    }
    const gain = (v: number): GainNode => {
      const node = keep(ctx.createGain())
      node.gain.setValueAtTime(v, now)
      return node
    }
    this.input = input
    this.filter = keep(ctx.createBiquadFilter())
    this.filter.type = 'lowpass'
    this.filter.Q.setValueAtTime(track === 'bass' ? 1.05 : 0.68, now)
    this.input.connect(this.filter)
    this.pre = gain(1)
    const shaper = keep(ctx.createWaveShaper())
    const curve = new Float32Array(2049)
    for (let i = 0; i < curve.length; i++)
      curve[i] =
        Math.tanh(2.5 * ((2 * i) / (curve.length - 1) - 1)) / Math.tanh(2.5)
    shaper.curve = curve
    shaper.oversample = '2x'
    this.dry = gain(1)
    this.wet = gain(0)
    const series = gain(1)
    this.filter.connect(this.dry).connect(series)
    this.filter
      .connect(this.pre)
      .connect(shaper)
      .connect(this.wet)
      .connect(series)

    const chorus = keep(ctx.createDelay(0.06))
    chorus.delayTime.setValueAtTime(0.013 + (track === 'bell' ? 0.005 : 0), now)
    this.chorusOsc = keep(ctx.createOscillator())
    this.chorusOsc.frequency.setValueAtTime(track === 'bell' ? 0.83 : 0.47, now)
    this.chorusOsc.connect(gain(0.0025)).connect(chorus.delayTime)
    this.chorusOsc.start(now)
    this.chorusMix = gain(0)
    const post = gain(1)
    series.connect(post)
    series.connect(chorus).connect(this.chorusMix).connect(post)
    this.lfo = keep(ctx.createOscillator())
    this.lfo.frequency.setValueAtTime(track === 'bass' ? 0.47 : 0.31, now)
    this.lfoDepth = gain(0)
    this.lfo.connect(this.lfoDepth).connect(this.filter.detune)
    this.lfo.start(now)

    this.echoSend = gain(0)
    this.echo = keep(ctx.createDelay(2))
    this.echo.delayTime.setValueAtTime(0.27, now)
    const damp = keep(ctx.createBiquadFilter())
    damp.type = 'lowpass'
    damp.frequency.setValueAtTime(2700, now)
    damp.Q.setValueAtTime(0.7, now)
    const feedback = gain(0.23)
    const roomNode = keep(ctx.createConvolver())
    roomNode.buffer = room
    this.roomSend = gain(0)
    const strip = gain(1)
    post.connect(strip)
    post.connect(this.echoSend).connect(this.echo).connect(damp).connect(strip)
    damp.connect(feedback).connect(this.echo)
    post.connect(this.roomSend).connect(roomNode).connect(strip)
    this.fader = gain(0)
    this.pan = pan
    strip.connect(this.fader).connect(this.pan)
  }

  public update(
    settings: ChannelState,
    drive: number,
    bpm: number,
    audible: boolean,
    t: number
  ): void {
    target(this.fader.gain, audible ? dbToGain(settings.volumeDb) : 0, t, 0.008)
    target(this.pan.pan, settings.pan, t)
    target(
      this.echo.delayTime,
      (60 / bpm) * (this.track === 'bell' ? 0.75 : 0.5),
      t,
      0.045
    )
    target(this.echoSend.gain, settings.delay * 0.7, t)
    target(this.roomSend.gain, settings.reverb * 0.75, t)
    target(this.chorusMix.gain, settings.chorus * 0.53, t)
    target(this.lfoDepth.gain, settings.lfo * 720, t, 0.035)
    this.expression(settings, drive, t)
  }

  public expression(settings: ChannelState, drive: number, when: number): void {
    const dirt = clamp(
      settings.distortion + (this.track === 'bass' ? drive * 0.68 : 0),
      0,
      1
    )
    const cutoff = clamp(
      settings.cutoff * (this.track === 'bass' ? 0.73 + drive * 0.68 : 1),
      35,
      19800
    )
    // A silent strip can stop rendering. A finite ramp gives its next attack the
    // selected cutoff even when the knob moved well before a new voice started.
    const frequency = this.filter.frequency
    if (typeof frequency.cancelAndHoldAtTime === 'function') frequency.cancelAndHoldAtTime(when)
    else frequency.cancelScheduledValues(when)
    frequency.setTargetAtTime(cutoff, when, 0.008)
    frequency.setValueAtTime(cutoff, when + 0.04)
    target(this.pre.gain, 1 + dirt * 2.8, when, 0.04)
    target(this.dry.gain, 1 - dirt * 0.75, when, 0.04)
    target(this.wet.gain, dirt * 0.59, when, 0.04)
  }

  public cancelExpression(when: number): void {
    for (const param of [
      this.filter.frequency,
      this.pre.gain,
      this.dry.gain,
      this.wet.gain
    ]) {
      if (typeof param.cancelAndHoldAtTime === 'function')
        param.cancelAndHoldAtTime(when)
      else param.cancelScheduledValues(when)
    }
  }

  public dispose(): void {
    this.input.disconnect(this.filter)
    this.chorusOsc.stop()
    this.lfo.stop()
    this.nodes.forEach((node) => node.disconnect())
  }
}

export class Mixer {
  public readonly inputs: Record<TrackId, GainNode>
  public readonly analyser: AnalyserNode
  private readonly ctx: AudioContext
  private readonly master: GainNode
  private readonly limiter: DynamicsCompressorNode
  private readonly outlet: GainNode
  private readonly strips: Record<TrackId, ChannelStrip>
  private readonly room: AudioBuffer
  private readonly pans: Record<TrackId, StereoPannerNode>
  private recording?: MediaStreamAudioDestinationNode
  public constructor(
    ctx: AudioContext,
    channels: Channels,
    drive: number,
    bpm: number
  ) {
    this.ctx = ctx
    const t = ctx.currentTime
    this.master = ctx.createGain()
    this.master.gain.setValueAtTime(0.81, t)
    this.limiter = ctx.createDynamicsCompressor()
    this.limiter.threshold.setValueAtTime(-7, t)
    this.limiter.knee.setValueAtTime(2, t)
    this.limiter.ratio.setValueAtTime(19, t)
    this.limiter.attack.setValueAtTime(0.003, t)
    this.limiter.release.setValueAtTime(0.11, t)
    this.outlet = ctx.createGain()
    this.outlet.gain.setValueAtTime(0.87, t)
    this.master
      .connect(this.limiter)
      .connect(this.outlet)
      .connect(ctx.destination)
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 1024
    this.analyser.smoothingTimeConstant = 0.73
    this.outlet.connect(this.analyser)
    this.room = impulse(ctx)
    this.inputs = {bell: ctx.createGain(), bass: ctx.createGain(), kick: ctx.createGain()}
    this.pans = {bell: ctx.createStereoPanner(), bass: ctx.createStereoPanner(), kick: ctx.createStereoPanner()}
    for (const track of TRACKS) this.pans[track].connect(this.master)
    this.strips = {
      bell: this.createStrip('bell'),
      bass: this.createStrip('bass'),
      kick: this.createStrip('kick')
    }
    this.update(channels, drive, bpm)
  }
  private createStrip(track: TrackId): ChannelStrip {
    return new ChannelStrip(this.ctx, track, this.room, this.inputs[track], this.pans[track])
  }
  /** Discard delay, convolution and chorus buffers at the next performance boundary.
   * Reuse the room impulse, the recording/meter outlet and each channel's input and pan. */
  public clearTails(): void {
    for (const track of TRACKS) {
      this.strips[track].dispose()
      this.strips[track] = this.createStrip(track)
    }
  }
  public update(
    channels: Channels,
    drive: number,
    bpm: number,
    holds: Partial<Record<TrackId, number>> = {}
  ): void {
    const isSoloed = TRACKS.some((t) => channels[t].solo)
    for (const track of TRACKS) {
      const state = channels[track]
      this.strips[track].update(
        state,
        holds[track] ?? drive,
        bpm,
        !state.muted && (!isSoloed || state.solo),
        this.ctx.currentTime
      )
    }
  }
  public express(
    channels: Channels,
    drive: number,
    when: number,
    holds: Partial<Record<TrackId, number>>
  ): void {
    for (const track of TRACKS) {
      if (holds[track] === undefined)
        this.strips[track].expression(channels[track], drive, when)
    }
  }
  public cancelExpression(when: number): void {
    for (const track of TRACKS) this.strips[track].cancelExpression(when)
  }
  public setMuted(value: boolean): void {
    const now = this.ctx.currentTime
    this.outlet.gain.cancelScheduledValues(now)
    target(this.outlet.gain, value ? 0 : 0.87, now, 0.006)
  }
  public recordingStream(): MediaStream {
    if (!this.recording) {
      this.recording = this.ctx.createMediaStreamDestination()
      this.outlet.connect(this.recording)
    }
    return this.recording.stream
  }
  public dispose(): void {
    for (const track of TRACKS) {
      this.strips[track].dispose()
      this.pans[track].disconnect()
    }
    for (const node of [this.master, this.limiter, this.outlet, this.analyser])
      node.disconnect()
    if (this.recording) {
      for (const track of this.recording.stream.getTracks()) track.stop()
      this.recording.disconnect()
    }
  }
}
