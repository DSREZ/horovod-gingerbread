// A factory reset restores the whole panel in place, even between a theft and its answer.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const [input, output] = process.argv.slice(2)
if (!input || !output) throw Error('Usage: node tools/check-reset.cjs FILE.html OUTPUT.json')

async function exercise(page, report) {
  await page.addInitScript(require('./audio-probe.cjs'))
  await page.goto(pathToFileURL(report.file).href)
  page.setDefaultTimeout(7500)
  const initialDocument = await page.evaluate(() => performance.timeOrigin)
  const reset = page.locator('#reset')
  const snapshot = () => page.evaluate(() => {
    const q = s => document.querySelector(s)
    const cells = [...document.querySelectorAll('.wr-step[data-track][data-index]')]
    const active = s => q(s).getAttribute('aria-pressed') === 'true'
    const track = q('#horovod').dataset.track
    const state = {
      track, step: q('#beat').textContent, title: q('#hub-caption').textContent,
      bpm: q('#bpm').valueAsNumber, drive: q('#drive').valueAsNumber,
      dist: q('#dist').valueAsNumber, playing: active('#play'),
      auto: active('#auto'), theft: active('#steal'), canSteal: !q('#steal').disabled,
      selected: cells.findIndex(c => c.hasAttribute('data-selected')),
      keys: cells.map(c => c.getAttribute('aria-pressed') === 'true'),
      marks: document.querySelectorAll('[data-held],[data-event],[data-armed],[data-filched],[data-landed-orb],[data-current],[data-orb-phase]').length,
      channels: {}
    }
    for (const id of ['bass','kick','bell']) {
      q('[data-ring-voice="' + id + '"]').click()
      state.channels[id] = ['rotation','cutoff','echo'].map(k => q('#' + k).valueAsNumber)
    }
    return state
  })
  const baseline = report.factory = await snapshot()
  assert.equal(baseline.keys.length, 48)
  assert.equal(baseline.marks, 0)
  assert.equal(baseline.track, 'bell')
  assert.equal(baseline.bpm, 120)
  const restored = async label => {
    assert.equal(await page.evaluate(() => performance.timeOrigin), initialDocument, 'Unexpected reload')
    assert.deepEqual(await snapshot(), baseline, label)
    assert.equal(await page.locator('#needle').evaluate(n => n.style.transform), 'rotate(0deg)')
    report.checks.push(label)
  }
  await reset.click()
  await restored('idle')
  assert.equal(await page.evaluate(() => !!window.probe.ctx), false, 'Idle reset unlocked audio')

  // Reset during the first asynchronous unlock, before startPlayback() resumes.
  await page.evaluate(() => {
    document.querySelector('#play').click()
    document.querySelector('#reset').click()
  })
  await page.waitForTimeout(150)
  await restored('pendingStart')
  await page.keyboard.down('z')
  await page.waitForFunction(() => window.probe.ctx?.currentTime > .1)
  await page.evaluate(() => window.probe.wire(['master','bass','bell']))
  await page.keyboard.up('z')
  await page.locator('#bpm').fill('151')
  await page.locator('#bpm').press('Enter')
  await page.evaluate(() => {
    function set(id, value) {
      const field = document.getElementById(id)
      field.valueAsNumber = value
      field.dispatchEvent(new Event('input',{bubbles:true}))
    }
    for (const [i,id] of ['bell','bass','kick'].entries()) {
      document.querySelector('.wr-step[data-track="' + id + '"][data-index="1"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))
      set('rotation', i + 2)
      set('cutoff', 800 + i * 40)
      set('echo', 90 - i * 10)
    }
    set('drive', 74)
    set('dist', 83)
  })
  const changed = await snapshot()
  assert.equal(changed.bpm, 151)
  assert.equal(changed.drive, 74)
  assert.equal(changed.dist, 83)
  assert.notDeepEqual(changed.keys, baseline.keys)
  assert.deepEqual(changed.channels, {bell:[2,800,90],bass:[3,840,80],kick:[4,880,70]})
  await page.locator('[data-ring-voice="bass"]').click()
  await page.locator('#auto').click()
  await page.locator('#play').click()
  await page.keyboard.down('n')
  await page.waitForFunction(() => document.querySelector('#horovod').dataset.playing === 'true' &&
    document.querySelector('[data-held]') && document.querySelector('[data-current]'))
  await reset.focus()
  await page.keyboard.press('Enter')
  await restored('playingAutoAndHeldKey')
  await page.keyboard.up('n')

  await page.evaluate(() => {
    const q = window.probe
    q.events.length = 0
    q.savedContext = q.ctx
    window.addEventListener('horovod-event', e => {
      if (e.detail.kind !== 'hole') return
      setTimeout(() => {
        q.resetTime = q.ctx.currentTime
        document.querySelector('#reset').click()
      }, 35)
    }, {once:true})
  })
  await page.locator('#steal').click()
  await page.waitForFunction(() => window.probe.ctx.currentTime > window.probe.resetTime + .67)
  const theft = report.theft = await page.evaluate(() => {
    const q = window.probe, [event] = q.events
    return {
      events: q.events.length, index: event.index, midi: event.midi,
      delay: q.resetTime - event.audioTime,
      residual: q.stats('master',q.resetTime + .11,.4),
      bassAt02: q.partial('bass', event.responseTime + .015,.085,174.61412)
    }
  })
  assert.equal(theft.index, 15)
  assert.equal(theft.midi, 77)
  assert.equal(theft.events, 1)
  assert.ok(theft.delay > 0 && theft.delay < .23)
  assert.ok(theft.residual.every(ch => ch.peak < .0001))
  assert.ok(theft.bassAt02 < .0001)
  await restored('cancelPendingBass')
  const epoch = await page.evaluate(() => window.probe.sources.length)
  await page.locator('#play').click()
  await page.waitForFunction(i => {
    const q = window.probe, kick = q.sources.slice(i).find(n => n.hz === 155)
    return kick && q.ctx.currentTime > kick.t + 2.31
  }, epoch)
  const restart = report.restart = await page.evaluate(i => {
    const q = window.probe, hits = q.sources.slice(i).filter(n => n.hz === 155)
    const first = hits[0].t
    return {
      contextReused: q.ctx === q.savedContext,
      kickTimes: hits.map(h => h.t - first),
      bell16: q.partial('bell', first + 1.91,.075,698.45646),
      stereo: q.stats('master',first+.1,2), events: q.events.length
    }
  }, epoch)
  assert.ok(restart.contextReused && restart.events === 1)
  assert.ok(restart.kickTimes.length === 3 && restart.kickTimes.every((n,i) => Math.abs(n-i) < .001))
  assert.ok(restart.bell16 > .05 && restart.stereo.every(s => s.rms > .01))
  await reset.click()
  await restored('restartAndPointerReset')
}

;(async () => {
  const file = path.resolve(input)
  const sha256 = createHash('sha256').update(await fs.readFile(file)).digest('hex')
  const report = {file, sha256, checks:[], errors:[], passed:false}
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--audio-buffer-size=1024']})
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}})
    page.on('pageerror', e => report.errors.push(e.message))
    await exercise(page,report)
    assert.deepEqual(report.errors,[])
    report.passed = true
    console.log(report.checks)
  } finally {
    await browser.close()
    await fs.mkdir(path.dirname(path.resolve(output)),{recursive:true})
    await fs.writeFile(output,JSON.stringify(report,null,2)+'\n')
  }
})().catch(err => {console.error(err);process.exitCode=1})
