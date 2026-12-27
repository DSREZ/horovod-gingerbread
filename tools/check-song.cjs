// Verify the performed pitch, not only the data that describes the song.
const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const assert = require('node:assert/strict')
const [, , file, out] = process.argv
const score = {
  glass: [
    [69, 72, 74, 72, 77],
    [76, 72, 69, 74, 77],
    [74, 70, 69, 72, 77],
    [76, 74, 72, 67, 65]
  ],
  bass: [
    [41, 48, 45],
    [38, 45, 48],
    [34, 41, 46],
    [36, 43, 46]
  ],
  glassSlots: [0, 3, 6, 10, 15],
  addedGlass: [65, 65, 65, 64],
  bassSlots: [0, 6, 10],
  kickSlots: [0, 8]
}
function writeWav(take) {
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
  fs.writeFileSync(
    path.join(out, 'След на снегу.wav'),
    Buffer.concat([header, data])
  )
}
;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--audio-buffer-size=1024'
    ]
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await p.addInitScript(require('./audio-probe.cjs'))
    await p.goto(pathToFileURL(path.resolve(file)).href)
    assert.equal(await p.locator('#bpm').inputValue(), '120')
    // Open the device once before placing the worklet. Escape clears the test note and all FX.
    await p.keyboard.press('z')
    await p.waitForFunction(() => window.probe.ctx?.currentTime > 0.2)
    await p.evaluate(() => window.probe.wire(['master', 'bell', 'bass', 'kick']))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(170)
    const run = async () => {
      const epoch = await p.evaluate(() => window.probe.sources.length)
      await p.locator('#play').click()
      await p.waitForFunction(
        (i) => window.probe.sources.slice(i).some((n) => n.hz === 155),
        epoch
      )
      return p.evaluate(
        (i) => window.probe.sources.slice(i).find((n) => n.hz === 155).t,
        epoch
      )
    }
    const wait = (t) =>
      p.waitForFunction((t) => window.probe.ctx.currentTime > t, t, {
        polling: 20,
        timeout: 14000
      })
    const t0 = await run()
    await p.evaluate((t0) => {
      const q = window.probe
      // Finish the last F4 with the transport's own declick. Preserve its rendered
      // fade in the file rather than cutting a nonzero waveform at the loop boundary.
      const end = setInterval(() => {
        if (q.ctx.currentTime < t0 + 7.945) return
        clearInterval(end)
        q.songStop = q.ctx.currentTime
        document.querySelector('#play').click()
      }, 4)
    }, t0)
    await wait(t0 + 8.35)
    const result = await p.evaluate(
      ({ score, t0 }) => {
        const q = window.probe,
          hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
        const find = (track, bar, slot, midi) => {
          const t = t0 + 2 * bar + slot * 0.125 + (slot % 2 ? 0.0165 : 0),
            wave = track === 'glass' ? 'sine' : 'triangle'
          const sources = q.sources.filter(
            (n) =>
              Math.abs(n.t - t) < 0.004 &&
              n.wave === wave &&
              Math.abs(n.hz - hz(midi)) < 0.02
          )
          const amplitude = q.partial(
            track === 'glass' ? 'bell' : 'bass',
            t + 0.012,
            0.075,
            hz(midi)
          )
          return { step: slot + 1, midi, count: sources.length, amplitude }
        }
        return {
          duration: 8.25,
          stopAt: q.songStop - t0,
          tail: q.stats('master', t0 + 8.17, 0.06),
          bpm: 120,
          barSeconds: 2,
          levels: q.stats('master', t0, 8),
          bars: score.glass.map((row, bar) => ({
            bar: bar + 1,
            glass: row.map((n, i) =>
              find('glass', bar, score.glassSlots[i], n)
            ),
            bass: score.bass[bar].map((n, i) =>
              find('bass', bar, score.bassSlots[i], n)
            ),
            kick: score.kickSlots.map((slot) => {
              const t = t0 + 2 * bar + slot * 0.125
              // The kick sweeps down from 155 Hz. Measure its transient on the isolated lane.
              return {
                step: slot + 1,
                count: q.sources.filter((n) =>
                  n.wave === 'sine' && n.hz === 155 && Math.abs(n.t - t) < 0.004
                ).length,
                levels: q.stats('kick', t, 0.085)
              }
            })
          })),
          thefts: q.events.length,
          track: q.wav('master', t0, 8.25)
        }
      },
      { score, t0 }
    )
    writeWav(result.track)
    delete result.track
    // Keep the scored take if a later, independently played live-edit run is interrupted.
    fs.writeFileSync(
      path.join(out, 'song-score.json'),
      JSON.stringify(result, null, 2) + '\n'
    )
    await p.evaluate(() => {
      for (const blocks of Object.values(window.probe.packets))
        blocks.length = 0
      window.probe.coldPCM.length = 0
    })
    const t1 = await run()
    // Change two cells and rotate only glass while the first bar is already running.
    await p.evaluate(() => {
      const grid = document.querySelector('#instrument-wreath')
      for (const i of [1, 3])
        grid
          .querySelector('[data-track="bell"][data-index="' + i + '"]')
          .dispatchEvent(new MouseEvent('click', { bubbles: true }))
      const rotation = document.querySelector('#rotation')
      rotation.value = '1'
      rotation.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await wait(t1 + 8.4)
    await p.locator('#play').click()
    result.live = await p.evaluate(
      ({ t1, score }) => {
        const q = window.probe
        const check = (bar, slot, wave, midi) => {
          const t = t1 + bar * 2 + slot * 0.125 + (slot % 2 ? 0.0165 : 0),
            freq = 440 * 2 ** ((midi - 69) / 12)
          // Edits cancel notes already queued by the planner. Measure rendered PCM at the target pitch.
          return {
            slot: slot + 1,
            midi,
            amplitude: q.partial(wave, t + 0.016, 0.075, freq)
          }
        }
        return score.glass.map((row, bar) => ({
          bar: bar + 1,
          moved: check(bar, 1, 'bell', row[0]),
          added: check(bar, 2, 'bell', score.addedGlass[bar]),
          removed: check(bar, 4, 'bell', row[1]),
          bassUnchanged: check(bar, 0, 'bass', score.bass[bar][0])
        }))
      },
      { t1, score }
    )
    result.checks = {
      score: result.bars.every((b) =>
        [...b.glass, ...b.bass].every(
          (n) => n.count === 1 && n.amplitude > 0.03
        ) && b.kick.every((n) =>
          n.count === 1 && n.levels.every((channel) => channel.peak > 0.03)
        )
      ),
      control: result.thefts === 0,
      ending:
        result.stopAt > 7.9 &&
        result.stopAt < 8 &&
        result.tail.every((c) => c.peak < 0.0001),
      stereo: result.levels.every((v) => v.peak > 0.1 && v.peak < 1),
      live: result.live.every(
        (b) =>
          b.moved.amplitude > 0.08 &&
          b.added.amplitude > 0.08 &&
          b.removed.amplitude < 0.07 &&
          b.bassUnchanged.amplitude > 0.065
      )
    }
    result.file = path.resolve(file)
    result.sha256 = createHash('sha256')
      .update(fs.readFileSync(file))
      .digest('hex')
    fs.writeFileSync(
      path.join(out, 'song.json'),
      JSON.stringify(result, null, 2) + '\n'
    )
    console.log(result.checks)
    for (const ok of Object.values(result.checks)) assert.equal(ok, true)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
