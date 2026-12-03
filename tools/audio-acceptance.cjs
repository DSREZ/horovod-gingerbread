// Usage: PLAYWRIGHT_CORE=/path/to/playwright-core node tools/audio-acceptance.cjs FILE.html OUTPUT
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const probe = require('./audio-probe.cjs')
const [, , fileArg, outArg] = process.argv
if (!fileArg || !outArg)
  throw Error('Expected an HTML file and an output folder.')
const file = path.resolve(fileArg),
  out = path.resolve(outArg)
fs.mkdirSync(out, { recursive: true })
const report = {
  file,
  sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  checks: {},
  errors: []
}
const persist = () =>
  fs.writeFileSync(
    path.join(out, 'audio.json'),
    JSON.stringify(report, null, 2) + '\n'
  )
function check(name, value) {
  report.checks[name] = Boolean(value)
  persist()
}
function wav(name, take) {
  const data = Buffer.from(take.pcm, 'base64'),
    header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(2, 22)
  header.writeUInt32LE(take.rate, 24)
  header.writeUInt32LE(take.rate * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  fs.writeFileSync(path.join(out, name + '.wav'), Buffer.concat([header, data]))
}
async function waitAudio(p, until) {
  await p.waitForFunction((t) => window.probe.ctx?.currentTime > t, until, {
    polling: 20,
    timeout: 12000
  })
}
async function cold(p, transport) {
  const pad = p.locator('[data-pad="48"]')
  if (transport) await p.locator('#play').click()
  else {
    const box = await pad.boundingBox()
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, {
      delay: 18
    })
  }
  await waitAudio(p, 1.55)
  const data = await p.evaluate(() => {
    const q = window.probe
    return {
      state: q.ctx.state,
      rate: q.rate,
      channels: [0, 1].map((i) => ({
        peak: Math.max(...q.cold.map((b) => b[i][0])),
        rms: Math.sqrt(q.cold.reduce((s, b) => s + b[i][1], 0) / q.cold.length)
      })),
      firstAttacks: q.sources.filter(
        (s) => s.wave === 'sine' && Math.abs(s.hz - 130.8128) < 0.01
      ).length,
      held: document.querySelectorAll('[data-held]').length,
      visualPeak: Math.max(...q.needle.map((n) => n[1]))
    }
  })
  wav(
    transport ? 'first-play' : 'first-short-pad',
    await p.evaluate(() => window.probe.coldWav())
  )
  check(
    transport ? 'firstPlayStereo' : 'shortFirstPadStereo',
    data.channels.every((s) => s.rms > 0.0004 && s.peak > 0.01)
  )
  if (!transport)
    check('oneAttackAndRelease', data.firstAttacks === 1 && !data.held)
  return data
}
async function factory(p) {
  // The controls below leave all 48 factory cells as supplied.
  await p.locator('#play').click()
  await p.evaluate(() => window.probe.wire())
  await p.locator('#bpm').fill('120')
  await p.locator('#bpm').press('Enter')
  await p.evaluate(() => {
    const q = window.probe
    q.factoryRows = Object.fromEntries(
      ['bell', 'bass', 'kick'].map((track) => [
        track,
        [
          ...document.querySelectorAll(
            '.wr-step[data-track="' + track + '"][aria-pressed=true]'
          )
        ].map((n) => +n.dataset.index + 1)
      ])
    )
    q.epoch = q.sources.length
    const loop = setInterval(() => {
      const note = q.sources
        .slice(q.epoch)
        .find((s) => s.wave === 'sine' && Math.abs(s.hz - 698.45646) < 0.01)
      if (note && q.ctx.currentTime > note.t + 0.15) {
        clearInterval(loop)
        q.controlF5 = note.t
        document.querySelector('#steal').click()
      }
    }, 15)
    addEventListener('horovod-event', function done(e) {
      if (e.detail.kind === 'answer') {
        removeEventListener('horovod-event', done)
        setTimeout(() => document.querySelector('#steal').click(), 50)
      }
    })
  })
  await p.locator('#play').click()
  await p.waitForFunction(
    () => window.probe.events.some((e) => e.kind === 'answer'),
    null,
    { timeout: 12000 }
  )
  const ep = await p.evaluate(() => {
    const q = window.probe,
      events = q.events.slice(),
      hole = events.find((e) => e.kind === 'hole'),
      reply = events.find((e) => e.kind === 'answer')
    return {
      hole,
      reply,
      control: q.controlF5,
      t0: q.sources
        .slice(q.epoch)
        .find((s) => s.hz === 155 && s.wave === 'sine').t
    }
  })
  await waitAudio(p, ep.hole.audioTime + 2.48)
  await p.locator('#play').click()
  const result = await p.evaluate(({ hole, reply, t0, control }) => {
    const q = window.probe,
      h = hole.audioTime,
      a = reply.audioTime,
      hz = 698.45646
    const at = (t, wave, frequency) =>
      q.sources
        .slice(q.epoch)
        .filter(
          (s) =>
            Math.abs(s.t - t) < 0.008 &&
            s.wave === wave &&
            Math.abs(frequency - s.hz) < 0.03
        )
    const read = (t) => ({
      glassF5: q.partial('bell', t + 0.018, 0.085, hz),
      bassF3: q.partial('bass', t + 0.018, 0.085, hz / 4)
    })
    return {
      factory: q.factoryRows,
      t0,
      hole,
      reply,
      control,
      deltaMs: (a - h) * 1000,
      attacks: {
        controlF5: at(control, 'sine', hz),
        missingF5: at(h, 'sine', hz),
        restoredF5: at(h + 2, 'sine', hz),
        normalBassAt02: q.sources
          .slice(q.epoch)
          .filter(
            (s) =>
              s.wave === 'triangle' &&
              s.hz < 200 &&
              Math.abs(s.t - (control + 0.25)) < 0.008
          ),
        replyF3: at(a, 'triangle', hz / 4)
      },
      spectral: {
        control16: read(control),
        stolen16: read(h),
        restored16: read(h + 2),
        control02: read(control + 0.25),
        reply02: read(a)
      },
      mix: q.stats('master', t0 + 0.05, 5.8),
      meterMaxDegrees: Math.max(
        ...q.needle.filter(([t]) => t > t0 && t < t0 + 5.8).map(([, d]) => d)
      )
    }
  }, ep)
  for (const [name, lane, t, duration] of [
    ['factory-master', 'master', ep.t0 + 0.05, 5.8],
    ['glass-control-16', 'bell', ep.control - 0.1, 0.35],
    ['glass-stolen-16', 'bell', ep.hole.audioTime - 0.1, 0.35],
    ['glass-restored-16', 'bell', ep.hole.audioTime + 2 - 0.1, 0.35],
    ['bass-control-02', 'bass', ep.control + 0.25 - 0.1, 0.34],
    ['bass-answer-02', 'bass', ep.reply.audioTime - 0.1, 0.34]
  ]) {
    wav(
      name,
      await p.evaluate(
        ([lane, t, d]) => window.probe.wav(lane, t, d),
        [lane, t, duration]
      )
    )
  }
  const s = result.spectral,
    o = result.attacks
  check(
    'factory16to02',
    o.controlF5.length === 1 &&
      !o.missingF5.length &&
      o.restoredF5.length === 1 &&
      o.replyF3.length === 1 &&
      !o.normalBassAt02.length &&
      Math.abs(result.deltaMs - 250) < 0.5
  )
  check(
    'spectralProof',
    s.stolen16.glassF5 < s.control16.glassF5 * 0.14 &&
      s.restored16.glassF5 > s.control16.glassF5 * 0.7 &&
      s.reply02.bassF3 > s.control02.bassF3 * 4
  )
  check(
    'measuredVUAndHeadroom',
    result.meterMaxDegrees > 20 &&
      result.mix.every((x) => x.rms > 0.01 && x.peak < 0.98)
  )
  check(
    'visual16to02',
    [ep.hole, ep.reply].every(
      (e) => +e.shownStep === e.index + 1 && e.kind === e.marked
    ) &&
      ep.hole.index === 15 &&
      ep.reply.index === 1
  )
  return result
}
async function stalledFrame(p) {
  // Reproduce an expensive artwork frame immediately before the last eighth-note subdivision.
  // Native AudioContext time must continue through this simulated main-thread paint stall.
  const result = await p.evaluate(async () => {
    const q = window.probe,
      epoch = q.sources.length,
      bpm = 120,
      step = 60 / bpm / 4
    document.querySelector('#play').click()
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    let first
    while (
      !(first = q.sources
        .slice(epoch)
        .find((s) => s.wave === 'sine' && s.hz === 155))
    )
      await sleep(4)
    const nominal = first.t + 15 * step,
      scheduled = nominal + step * 0.15 * 0.88
    while (q.ctx.currentTime < nominal - 0.19) await sleep(2)
    const from = q.ctx.currentTime
    const deadline = performance.now() + 240
    while (performance.now() < deadline) {} // Test injection, never bundled in the instrument.
    const to = q.ctx.currentTime
    while (q.ctx.currentTime < scheduled + 0.27) await sleep(8)
    document.querySelector('#play').click()
    const attack = q.sources
      .slice(epoch)
      .filter(
        (s) =>
          s.wave === 'sine' &&
          Math.abs(s.hz - 698.45646) < 0.02 &&
          Math.abs(s.t - scheduled) < 0.006
      )
    return {
      nominal,
      scheduled,
      from,
      to,
      attack,
      spectral: q.partial('bell', scheduled + 0.018, 0.085, 698.45646)
    }
  })
  check(
    'noLostStepAcross240msStall',
    result.from < result.scheduled &&
      result.to > result.scheduled &&
      result.attack.length === 1 &&
      result.spectral > 0.05
  )
  return result
}
async function cancellation(p) {
  await p.locator('#steal').click()
  await p.evaluate(() => {
    const q = window.probe
    q.epoch = q.events.length
    window.addEventListener('horovod-event', function cancel(e) {
      if (e.detail.kind === 'hole') {
        removeEventListener('horovod-event', cancel)
        // An actual Stop click occurs on the first rendered hole frame. Waiting in a
        // second DOM timer can move the test action past 02 when painting is expensive.
        q.stopped = q.ctx.currentTime
        document.querySelector('#play').click()
      }
    })
  })
  await p.locator('#play').click()
  await p.waitForFunction(() => Number.isFinite(window.probe.stopped), null, {
    timeout: 7500
  })
  const stop = await p.evaluate(() => window.probe.stopped)
  await waitAudio(p, stop + 0.8)
  const result = await p.evaluate(() => {
    const q = window.probe
    return {
      stop: q.stopped,
      events: q.events.slice(q.epoch),
      plannedBass: q.sources.filter(
        (n) =>
          n.wave === 'triangle' &&
          Math.abs(n.hz - 174.61412) < 0.01 &&
          n.requested <= q.stopped &&
          n.t > q.stopped
      ),
      level: q.stats('master', q.stopped + 0.1, 0.43),
      playing: document.querySelector('#horovod').dataset.playing
    }
  })
  check(
    'stopBetween16and02',
    result.events.length === 1 &&
      result.playing === 'false' &&
      stop - result.events[0].audioTime < 0.23 &&
      result.level.every((v) => v.peak < 0.0005)
  )
  return result
}
async function effects(p) {
  await p.locator('#steal[aria-pressed="true"]').click()
  const set = async (id, num) =>
    p.locator('#' + id).evaluate((el, val) => {
      el.value = val
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, String(num))
  const select = (voice) =>
    p.locator('[data-ring-voice="' + voice + '"]').click()
  const takes = {}
  async function play(name, voice, hz, duration = 0.13) {
    await select(voice)
    const epoch = await p.evaluate(() => window.probe.sources.length)
    await p.keyboard.down('q')
    await p.waitForFunction(
      ({ epoch, hz }) =>
        window.probe.sources
          .slice(epoch)
          .some((s) => Math.abs(s.hz - hz) < 0.04),
      { epoch, hz },
      { polling: 10, timeout: 5000 }
    )
    const t = await p.evaluate(
      ({ epoch, hz }) =>
        window.probe.sources
          .slice(epoch)
          .find((s) => Math.abs(s.hz - hz) < 0.04).t,
      { epoch, hz }
    )
    await waitAudio(p, t + duration)
    await p.keyboard.up('q')
    await waitAudio(p, t + 1.09)
    takes[name] = await p.evaluate(
      ({ voice, t, hz }) => {
        const q = window.probe
        return {
          t,
          stereo: q.stats('master', t + 0.01, 0.1),
          post: q.stats(voice + 'Out', t + 0.01, 0.1),
          raw: q.stats(voice, t + 0.01, 0.1),
          tail: q.stats('master', t + 0.38, 0.1),
          harmonic: q.partial('master', t + 0.025, 0.075, hz * 3),
          fundamental: q.partial('master', t + 0.025, 0.075, hz)
        }
      },
      { voice, t, hz }
    )
    if (['glass-open', 'bass-clean', 'kick'].includes(name))
      wav(name, await p.evaluate((t) => window.probe.wav('master', t, 1), t))
  }
  await select('bell')
  await set('echo', 0)
  await set('cutoff', 19800)
  await play('glass-open', 'bell', 261.6256)
  await set('cutoff', 35)
  await play('glass-closed', 'bell', 261.6256)
  await set('cutoff', 19800)
  await set('echo', 100)
  await play('glass-echo', 'bell', 261.6256)
  await select('bass')
  const bassEcho = await p.locator('#echo').inputValue()
  const bassCutoff = await p.locator('#cutoff').inputValue()
  await set('drive', 0)
  await set('dist', 0)
  await play('bass-clean', 'bass', 261.6256)
  await set('dist', 100)
  await play('bass-drive', 'bass', 261.6256)
  await play('kick', 'kick', 263)
  await select('bell')
  const bellEcho = await p.locator('#echo').inputValue()
  check(
    'isolatedVoices',
    Object.values(takes).every((t) => t.stereo.every((c) => c.rms > 0.00001)) &&
      takes.kick.raw[0].peak > 0.05
  )
  check(
    'channelRouting',
    takes['glass-open'].post[0].rms > takes['glass-open'].post[1].rms &&
      takes['bass-clean'].post[0].rms < takes['bass-clean'].post[1].rms
  )
  check(
    'filterAndEcho',
    takes['glass-open'].fundamental > takes['glass-closed'].fundamental * 4 &&
      takes['glass-echo'].tail[0].rms > takes['glass-open'].tail[0].rms * 1.5 &&
      bassEcho === '2.5' &&
      bassCutoff === '3200' &&
      bellEcho === '100'
  )
  check(
    'bassDistortion',
    takes['bass-drive'].harmonic > takes['bass-clean'].harmonic * 1.25
  )
  return { takes, bassEcho, bassCutoff, bellEcho }
}
async function fader(p) {
  const results = []
  for (const amount of [0, 100]) {
    await p.locator('#drive').evaluate((el, v) => {
      el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, String(amount))
    const epoch = await p.evaluate(() => window.probe.sources.length)
    await p.locator('#play').click()
    await p.waitForFunction(
      (i) => window.probe.sources.slice(i).some((s) => s.hz === 155),
      epoch
    )
    const t = await p.evaluate(
      (i) => window.probe.sources.slice(i).find((s) => s.hz === 155).t,
      epoch
    )
    await waitAudio(p, t + 2.02)
    await p.locator('#play').click()
    results.push(
      await p.evaluate(
        ({ epoch, t, amount }) => {
          const q = window.probe
          return {
            amount,
            kicks: q.sources
              .slice(epoch)
              .filter((n) => n.hz === 155 && n.t < t + 1.99)
              .map((n) => Math.round((n.t - t) * 1000)),
            levels: q.stats('master', t + 0.12, 1.7)
          }
        },
        { epoch, t, amount }
      )
    )
  }
  check(
    'funkTechno',
    results[1].kicks.length > results[0].kicks.length &&
      results.every((a) => a.levels.every((c) => c.peak < 1))
  )
  return results
}
async function echoRestart(p) {
  // Send a single glass note into the echo. Release it completely, then restart
  // silent glass sequencer while the old delayed note would otherwise return.
  const el = p.locator('[data-ring-voice="bell"]')
  await el.click()
  await p.locator('#echo').evaluate((n) => {
    n.value = '100'
    n.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await p.evaluate(() => {
    for (const n of document.querySelectorAll(
      '.wr-step[data-track="bell"][aria-pressed="true"]'
    ))
      n.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  await p.keyboard.down('q')
  await p.waitForTimeout(65)
  await p.keyboard.up('q')
  await p.keyboard.press('Escape')
  const stop = await p.evaluate(() => window.probe.ctx.currentTime)
  await p.waitForTimeout(75)
  await p.locator('#play').click()
  await waitAudio(p, stop + 0.81)
  const data = await p.evaluate((stop) => {
    const q = window.probe
    return {
      residual: q.stats('bellOut', stop + 0.2, 0.45),
      newGlassAttacks: q.sources.filter(
        (n) =>
          n.wave === 'sine' && Math.abs(n.hz - 261.6256) < 0.05 && n.t > stop
      ).length
    }
  }, stop)
  await p.locator('#play').click()
  check(
    'noEchoFromPreviousPerformance',
    !data.newGlassAttacks && data.residual.every((c) => c.peak < 0.0005)
  )
  return data
}
;(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--audio-buffer-size=1024',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling'
    ]
  })
  report.browser = browser.version()
  let activePage
  const make = async () => {
    const p = (activePage = await browser.newPage({
      viewport: { width: 1440, height: 900 }
    }))
    p.on('pageerror', (e) => report.errors.push(e.message))
    await p.addInitScript(probe)
    await p.goto(pathToFileURL(file).href)
    return p
  }
  try {
    let p = await make()
    report.coldPad = await cold(p, false)
    await p.close()
    persist()
    p = await make()
    report.coldPlay = await cold(p, true)
    persist()
    report.factory = await factory(p)
    persist()
    report.stall = await stalledFrame(p)
    persist()
    report.stop = await cancellation(p)
    persist()
    report.effects = await effects(p)
    persist()
    report.fader = await fader(p)
    persist()
    report.restart = await echoRestart(p)
    persist()
    check('browserErrors', !report.errors.length)
    console.log(JSON.stringify(report.checks))
    if (Object.values(report.checks).includes(false)) process.exitCode = 1
  } catch (err) {
    if (activePage && !activePage.isClosed())
      report.debug = await activePage.evaluate(() => {
        const q = window.probe
        return {
          time: q?.ctx?.currentTime,
          controlF5: q?.controlF5,
          events: q?.events,
          sources: q?.sources?.slice(-45),
          state: document.querySelector('#horovod')?.dataset
        }
      })
    throw err
  } finally {
    await browser.close()
  }
})().catch((e) => {
  report.exception = e.stack
  persist()
  console.error(e)
  process.exitCode = 1
})
