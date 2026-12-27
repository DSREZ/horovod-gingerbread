// A missing relative line command once stretched the sleeve across the face.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require('playwright-core')
const [input, output] = process.argv.slice(2)
if (!input) throw Error('Usage: node tools/check-sleeve.cjs FILE_OR_URL [REPORT.json]')
const remote = /^https?:\/\//i.test(input)
const url = remote ? input : pathToFileURL(path.resolve(input)).href
const phases = ['idle', 'cast', 'outbound', 'landed', 'rebound', 'held', 'juggle', 'pocket']

async function check(browser, viewport) {
  const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' })
  try {
    const response = await page.goto(url)
    if (remote) assert.ok(response.ok(), 'Could not load deployed instrument')
    const sleeve = page.locator('.grinch-arm > path:first-child')
    const bounds = await sleeve.evaluate(el => {
      const { x, y, width, height } = el.getBBox()
      return { x, y, width, height }
    })
    const { x, y, width, height } = bounds
    assert.ok(x >= 25 && x <= 40 && y >= 123 && y <= 140 && x + width <= 125 &&
      y + height <= 190 && width > 70 && height > 40, 'Unexpected sleeve bounds ' + JSON.stringify(bounds))

    await page.evaluate(() => {
      const stage = document.querySelector('#horovod')
      const arm = stage.querySelector('.grinch-arm > path:first-child')
      const eyes = [...stage.querySelectorAll('.grinch-pupils ellipse')].slice(0, 2)
      if (eyes.length !== 2) throw Error('Both pupils must be present')
      const tip = stage.querySelector('.crook-tip')
      const ornament = stage.querySelector('.stolen-orb')
      const frames = {}
      const sample = window.sleeveCheck = { frames, overlap: null, alignedFrames: 0, maxHookError: 0, returned: false }
      function scan() {
        const phase = stage.dataset.orbPhase || 'idle'
        frames[phase] = (frames[phase] || 0) + 1
        // Both SVGs have independent viewports. Compare the brass tip with
        // the eyelet in screen pixels once the bauble is off the biscuit.
        if (['rebound', 'held', 'juggle', 'pocket'].includes(phase) && ornament.style.visibility === 'visible') {
          const a = new DOMPoint(0, 0).matrixTransform(tip.getScreenCTM())
          const b = new DOMPoint(0, -23).matrixTransform(ornament.getScreenCTM())
          sample.maxHookError = Math.max(sample.maxHookError, Math.hypot(a.x - b.x, a.y - b.y))
          sample.alignedFrames++
        }
        const local = arm.getScreenCTM().inverse()
        for (const [eye, pupil] of eyes.entries()) {
          // The head and arm rotate separately. Compare the pupil centre and rim
          // to the actual filled path and its outline, in sleeve coordinates.
          const toArm = local.multiply(pupil.getScreenCTM())
          const { cx, cy, rx, ry } = pupil
          for (let i = -1; i < 8; i++) {
            const angle = i * Math.PI / 4
            const point = new DOMPoint(cx.baseVal.value + (i < 0 ? 0 : rx.baseVal.value * Math.cos(angle)),
              cy.baseVal.value + (i < 0 ? 0 : ry.baseVal.value * Math.sin(angle))).matrixTransform(toArm)
            if (arm.isPointInFill(point) || arm.isPointInStroke(point)) {
              sample.overlap = { phase, eye, x: point.x, y: point.y }
              return
            }
          }
        }
        if (phase === 'idle' && frames.pocket) sample.returned = true
        else requestAnimationFrame(scan)
      }
      scan()
    })
    await page.locator('#steal').click()
    await page.waitForFunction(() => window.sleeveCheck.returned || window.sleeveCheck.overlap, null, { timeout: 12500 })
    const { frames, overlap, alignedFrames, maxHookError } = await page.evaluate(() => window.sleeveCheck)
    assert.equal(overlap, null, 'Sleeve covers pupil ' + JSON.stringify(overlap))
    for (const phase of phases) assert.ok(frames[phase], 'Missing sleeve sample at ' + phase)
    assert.ok(alignedFrames > 0 && maxHookError < 1, 'Hook drift: ' + maxHookError + 'px')
    return { viewport, bounds, frames, overlap, alignedFrames, maxHookError }
  } finally { await page.close() }
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const sha256 = remote ? undefined : createHash('sha256').update(await fs.readFile(input)).digest('hex')
    const results = []
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
      results.push(await check(browser, viewport))
    }
    const report = JSON.stringify({ input, sha256, results }, null, 2)
    if (output) {
      await fs.mkdir(path.dirname(output), { recursive: true })
      await fs.writeFile(output, report + '\n')
    }
    console.log(report)
  } finally { await browser.close() }
})().catch(err => { console.error(err); process.exitCode = 1 })
