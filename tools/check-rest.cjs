// Clearing the drum ring must also silence the extra hits from drive and Auto.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const probe = require('./audio-probe.cjs')
const [input, output] = process.argv.slice(2)
if (!input || !output) throw Error('Usage: node tools/check-rest.cjs FILE.html OUTPUT.json')

async function exercise(page, report) {
  await page.addInitScript(probe)
  await page.goto(pathToFileURL(report.file).href)
  const steps = page.locator('.wr-step[data-track="kick"]')
  const active = steps.and(page.locator('[aria-pressed="true"]'))
  assert.equal(await steps.count(), 16)
  assert.equal(await active.count(), 2)
  for (let i = 0; i < 2; i++) await active.first().click()
  assert.equal(await active.count(), 0)
  await page.locator('#play').click()
  await page.waitForFunction(() => window.probe.ctx?.state === 'running')
  report.rate = await page.evaluate(async () => {
    const q = window.probe
    await q.wire(['kick', 'kickOut', 'bellOut', 'bassOut', 'master'])
    // Keep only recent PCM while the arrangement advances to its full groove.
    setInterval(() => {
      const cutoff = (q.ctx.currentTime - 6) * q.rate
      for (const lane in q.packets)
        q.packets[lane] = q.packets[lane].filter(([frame]) => frame >= cutoff)
    }, 1000)
    return q.rate
  })
  const maxDrive = () => page.locator('#drive').evaluate((slider) => {
    slider.value = '100'
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const take = async (name, auto, drive, restored = false) => {
    const bpm = Number(await page.locator('#bpm').inputValue())
    const duration = 240 / bpm
    const start = await page.evaluate(() => window.probe.ctx.currentTime + 0.45)
    await page.waitForFunction((end) => window.probe.ctx.currentTime > end,
      start + duration + 0.2, { timeout: 8000, polling: 50 })
    const data = await page.evaluate(({ start, duration }) => {
      const q = window.probe
      return {
        start, duration,
        auto: document.querySelector('#auto').getAttribute('aria-pressed') === 'true',
        drive: document.querySelector('#drive').valueAsNumber,
        active: [...document.querySelectorAll('.wr-step[data-track="kick"][aria-pressed="true"]')]
          .map(node => Number(node.dataset.index) + 1),
        kickAttacks: q.sources.filter(n => n.wave === 'sine' && n.hz === 155 &&
          n.t >= start && n.t < start + duration).map(n => n.t),
        levels: Object.fromEntries(Object.keys(q.packets).map(lane =>
          [lane, q.stats(lane, start, duration)]))
      }
    }, { start, duration })
    report.takes[name] = { bpm, ...data }
    assert.equal(data.auto, auto, name)
    if (drive === 'automatic') assert.ok(data.drive > 50 && data.drive < 100, name)
    else assert.equal(data.drive, drive, name)
    assert.deepEqual(data.active, restored ? [1] : [], name)
    for (const lane of ['bellOut', 'bassOut', 'master'])
      assert.ok(data.levels[lane].every(c => c.rms > 0.0001), name + ' silent ' + lane)
    assert.equal(data.kickAttacks.length > 0, restored, name + ' drum attacks')
    for (const lane of ['kick', 'kickOut']) {
      for (const c of data.levels[lane]) {
        if (restored) assert.ok(c.peak > 0.01 && c.rms > 0.0001, name + ' silent ' + lane)
        else assert.equal(c.peak, 0, name + ' leaking ' + lane)
      }
    }
  }
  await take('manual', false, 12)
  await maxDrive()
  await take('manualMax', false, 100)
  // Reach the part where Auto adds off-pattern kicks even when 01 and 09 were
  // manually switched off. Testing the naturally quiet introduction would miss it.
  await page.locator('#bpm').fill('220')
  await page.locator('#bpm').press('Enter')
  await page.locator('#auto').click()
  await page.waitForFunction(() => document.querySelector('#drive').valueAsNumber < 50)
  await page.waitForFunction(() => document.querySelector('#drive').valueAsNumber >= 52,
    null, { polling: 200, timeout: 55000 })
  await take('auto', true, 'automatic')
  await maxDrive()
  await take('autoMax', true, 100)
  await steps.and(page.locator('[data-index="0"]')).click()
  await take('restored', true, 100, true)
  await page.locator('#play').click()
}

;(async () => {
  const file = path.resolve(input)
  const sha256 = createHash('sha256').update(await fs.readFile(file)).digest('hex')
  const report = { file, sha256, takes: {}, passed: false }
  const browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--audio-buffer-size=1024']
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
    await exercise(page, report)
    report.passed = true
    console.log('Drum rest and recovery passed in manual and automatic playback.')
  } catch (error) {
    report.error = error.message
    throw error
  } finally {
    await browser.close()
    await fs.mkdir(path.dirname(path.resolve(output)), { recursive: true })
    await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n')
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
