// Transparent, test-only parallel taps. Production HTML contains no test hooks.
module.exports = function instrumentAudio() {
  const q = (window.probe = {
    hz: new WeakMap(),
    sources: [],
    taps: {},
    packets: {},
    events: [],
    needle: [],
    nodes: [],
    tracks: ['bell', 'bass', 'kick'],
    rate: 0,
    attached: false,
    cold: [],
    coldPCM: []
  })
  const connect = AudioNode.prototype.connect
  const set = AudioParam.prototype.setValueAtTime
  const start = OscillatorNode.prototype.start
  AudioParam.prototype.setValueAtTime = function (v, t) {
    q.hz.set(this, v)
    return set.call(this, v, t)
  }
  OscillatorNode.prototype.start = function (t) {
    const hz = q.hz.get(this.frequency)
    if (hz > 20)
      q.sources.push({
        wave: this.type,
        hz,
        t,
        requested: this.context.currentTime
      })
    return start.call(this, t)
  }
  let inputs = 0,
    outputs = 0
  AudioNode.prototype.connect = function (to, ...args) {
    const result = connect.call(this, to, ...args)
    if (
      inputs < 3 &&
      this instanceof GainNode &&
      to instanceof BiquadFilterNode &&
      [0.68, 1.05].includes(q.hz.get(to.Q))
    ) {
      q.taps[q.tracks[inputs++]] = this
    }
    if (
      outputs < 3 &&
      this instanceof StereoPannerNode &&
      to instanceof GainNode
    )
      q.taps[q.tracks[outputs++] + 'Out'] = this
    if (this instanceof GainNode && to === this.context.destination && !q.ctx) {
      q.taps.master = this
      const ctx = (q.ctx = this.context)
      q.rate = ctx.sampleRate
      // Install synchronously at the first output connection. No delay in resume() or onset.
      const cold = ctx.createScriptProcessor(1024, 2, 2)
      cold.onaudioprocess = (e) => {
        if (q.cold.length >= 180) return
        q.coldPCM.push(
          [0, 1].map((i) => new Float32Array(e.inputBuffer.getChannelData(i)))
        )
        q.cold.push(
          [0, 1].map((i) => {
            const samples = e.inputBuffer.getChannelData(i)
            let peak = 0,
              squares = 0
            for (const v of samples) {
              peak = Math.max(peak, Math.abs(v))
              squares += v * v
            }
            return [peak, squares / samples.length]
          })
        )
      }
      connect.call(this, cold)
      connect.call(cold, ctx.destination)
      q.nodes.push(cold)
    }
    return result
  }
  q.wire = async (lanes = Object.keys(q.taps)) => {
    if (q.attached) return
    const ctx = q.ctx
    const sources = lanes.map((name) => [name, q.taps[name]])
    const code = `class Tap extends AudioWorkletProcessor {
      constructor(options) {
        super();
        this.lanes = options.numberOfInputs - 1;
        this.clock = options.processorOptions;
        this.buffers = [];
        this.fill = 0;
      }
      flush() {
        if (!this.fill) return;
        const channels = this.buffers.map(b=>this.fill===b.length?b:b.slice(0,this.fill));
        this.port.postMessage([this.frame,channels],channels.map(b=>b.buffer));
        this.fill=0;
      }
      process(inputs,outputs) {
        const size=outputs[0][0].length;
        const stamp=inputs[this.lanes][0];
        if(!stamp || !stamp[0]) return true;
        const {epoch, period}=this.clock;
        const offset=stamp[0]-1;
        const first=epoch+offset;
        const frame=first+Math.round((currentFrame-first)/period)*period;
        if(stamp[size-1]!==((offset+size-1)%period)+1)
          throw Error('Discontinuous audio timecode inside render quantum');
        if(this.fill && this.frame+this.fill!==frame)this.flush();
        if(!this.fill) {
          this.frame=frame;
          this.buffers=Array.from({length:2*this.lanes},()=>new Float32Array(1024));
        }
        for(let i=0;i<this.lanes;i++){
          const channels=inputs[i];
          if(channels.length) {
            this.buffers[i*2].set(channels[0],this.fill);
            this.buffers[i*2+1].set(channels[1] || channels[0],this.fill);
          }
        }
        this.fill+=size;
        if(this.fill===1024)this.flush();
        return true;
      }
    } registerProcessor('qa-stream',Tap);`
    await ctx.audioWorklet.addModule(
      'data:text/javascript;base64,' + btoa(code)
    )
    // Chrome can report the same worklet currentFrame for different rendered
    // quanta. Schedule a sample-accurate, looping frame counter on a private
    // input so all recorded voices share the AudioContext scheduling timeline.
    const period = 65536
    const clockBuffer = ctx.createBuffer(1, period, q.rate)
    const stamps = clockBuffer.getChannelData(0)
    for (let i = 0; i < period; i++) stamps[i] = i + 1
    const clock = ctx.createBufferSource()
    clock.buffer = clockBuffer
    clock.loop = true
    const epoch = Math.ceil((ctx.currentTime * q.rate + 2048) / 128) * 128
    const tap = new AudioWorkletNode(ctx, 'qa-stream', {
      numberOfInputs: sources.length + 1,
      numberOfOutputs: 1,
      channelCount: 2,
      channelCountMode: 'explicit',
      processorOptions: { epoch, period }
    })
    connect.call(clock, tap, 0, sources.length)
    clock.start(epoch / q.rate)
    sources.forEach(([name, source], i) => {
      q.packets[name] = []
      connect.call(source, tap, 0, i)
    })
    tap.port.onmessage = (e) => {
      const [frame, channels] = e.data
      sources.forEach(([name], i) =>
        q.packets[name].push([frame, channels[i * 2], channels[i * 2 + 1]])
      )
    }
    connect.call(tap, ctx.destination)
    q.nodes.push(tap, clock)
    q.attached = true
  }
  q.slice = (lane, t, seconds, side = 0) => {
    const lo = Math.round(t * q.rate),
      count = Math.round(seconds * q.rate)
    const result = new Float32Array(count)
    const hi = lo + count
    const packets = q.packets[lane]
      .filter(([frame, left, right]) =>
        frame < hi && frame + (side ? right : left).length > lo
      )
      .sort(([a], [b]) => a - b)
    let next = lo
    for (const [frame, left, right] of packets) {
      const pcm = side ? right : left
      const a = Math.max(lo, frame)
      const b = Math.min(hi, frame + pcm.length)
      if (a > next) break
      // Only identical overlapping samples can represent the same recorded signal.
      for (let i = a; i < Math.min(next, b); i++) {
        if (result[i - lo] !== pcm[i - frame])
          throw Error(`Conflicting PCM for ${lane} channel ${side} at frame ${i}`)
      }
      if (b > next) {
        result.set(pcm.subarray(next - frame, b - frame), next - lo)
        next = b
      }
    }
    if (next !== hi) {
      const ranges = packets.map(([f, l, r]) => [f, (side ? r : l).length])
      throw Error(
        `PCM coverage for ${lane} channel ${side}: first missing frame ${next} ` +
        `in [${lo}, ${hi}); packet ranges ${JSON.stringify(ranges)}`
      )
    }
    return result
  }
  q.stats = (lane, t, seconds) =>
    [0, 1].map((side) => {
      const a = q.slice(lane, t, seconds, side)
      let peak = 0,
        squares = 0
      for (const v of a) {
        peak = Math.max(peak, Math.abs(v))
        squares += v * v
      }
      return { peak, rms: Math.sqrt(squares / a.length) }
    })
  q.partial = (lane, t, seconds, hz) => {
    const x = q.slice(lane, t, seconds)
    let re = 0,
      im = 0
    for (let i = 0; i < x.length; i++) {
      const a =
        x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (x.length - 1)))
      re += a * Math.cos((i * 2 * Math.PI * hz) / q.rate)
      im += a * Math.sin((i * 2 * Math.PI * hz) / q.rate)
    }
    return (4 * Math.hypot(re, im)) / x.length
  }
  q.encode = (l, r) => {
    const buf = new Int16Array(l.length * 2)
    for (let i = 0; i < l.length; i++) {
      buf[i * 2] = Math.round(Math.max(-1, Math.min(1, l[i])) * 32767)
      buf[i * 2 + 1] = Math.round(Math.max(-1, Math.min(1, r[i])) * 32767)
    }
    const bytes = new Uint8Array(buf.buffer)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 16384)
      binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
    return { rate: q.rate, pcm: btoa(binary) }
  }
  q.wav = (lane, t, duration) =>
    q.encode(q.slice(lane, t, duration, 0), q.slice(lane, t, duration, 1))
  q.coldWav = () => {
    const blocks = q.coldPCM.slice()
    const stereo = [0, 1].map((side) => {
      const pcm = new Float32Array(blocks.length * 1024)
      blocks.forEach((pair, i) => pcm.set(pair[side], i * 1024))
      return pcm
    })
    return q.encode(...stereo)
  }
  window.addEventListener('horovod-event', (e) => {
    const detail = e.detail,
      el = document.querySelector(
        '.wr-step[data-track="' +
          detail.track +
          '"][data-index="' +
          detail.index +
          '"]'
      )
    q.events.push({
      ...detail,
      phase: document.querySelector('#horovod').dataset.orbPhase,
      marked: el?.dataset.event,
      shownStep: document.querySelector('#beat').textContent
    })
  })
  function meter() {
    const n = document.querySelector('#needle')
    if (q.ctx && n && q.needle.length < 12000)
      q.needle.push([
        q.ctx.currentTime,
        parseFloat(n.style.transform.substring(7)) || 0
      ])
    requestAnimationFrame(meter)
  }
  requestAnimationFrame(meter)
}
