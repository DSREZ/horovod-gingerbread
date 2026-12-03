// Compare the real pointer angle with stereo PCM recorded at the physical outlet.
const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
;(async () => {
  const [, , file, out] = process.argv
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await p.addInitScript(require('./audio-probe.cjs'))
    await p.goto(pathToFileURL(path.resolve(file)).href)
    await p.keyboard.press('z')
    await p.waitForFunction(() => window.probe.ctx?.currentTime > 0.2)
    await p.evaluate(() => window.probe.wire(['master']))
    const rest = (ms) => p.waitForTimeout(ms)
    await rest(1350)
    const start = await p.evaluate(() => window.probe.ctx.currentTime)
    for (const cutoff of [35, 11500, 90, 6400]) {
      await p.locator('#cutoff').evaluate((n, v) => {
        n.value = v
        n.dispatchEvent(new Event('input', { bubbles: true }))
      }, String(cutoff))
      await p.keyboard.down('q')
      await rest(240)
      await p.keyboard.up('q')
      await rest(750)
    }
    const result = await p.evaluate((start) => {
      const q = window.probe,
        span = parseFloat(
          getComputedStyle(document.querySelector('#needle')).getPropertyValue(
            '--needle-span'
          )
        )
      const end = q.ctx.currentTime - 0.08,
        duration = end - start
      const l = q.slice('master', start, duration, 0),
        r = q.slice('master', start, duration, 1)
      const rows = []
      for (const [t, actual] of q.needle) {
        const at = Math.round((t - start - 0.018) * q.rate) // one preceding display frame
        if (at < 1024 || at >= l.length) continue
        let s = 0
        for (let i = at - 1024; i < at; i++) s += ((l[i] + r[i]) * 0.5) ** 2
        const db = 10 * Math.log10(Math.max(s / 1024, 1e-10))
        rows.push({
          t: t - start,
          db,
          angle: actual,
          target: span * Math.min(1, Math.max(0, (db + 48) / 48))
        })
      }
      const mean = (k) => rows.reduce((s, v) => s + v[k], 0) / rows.length,
        a = mean('angle'),
        b = mean('target')
      let ab = 0,
        aa = 0,
        bb = 0
      for (const r of rows) {
        ab += (r.angle - a) * (r.target - b)
        aa += (r.angle - a) ** 2
        bb += (r.target - b) ** 2
      }
      return {
        samples: rows.length,
        span,
        correlation: ab / Math.sqrt(aa * bb),
        restDegrees: Math.min(...rows.map((r) => r.angle)),
        loudDegrees: Math.max(...rows.map((r) => r.angle)),
        rows
      }
    }, start)
    const data = {
      file: path.resolve(file),
      pass:
        result.correlation > 0.85 &&
        result.loudDegrees > 40 &&
        result.restDegrees < 2,
      ...result
    }
    fs.mkdirSync(out, { recursive: true })
    fs.writeFileSync(
      path.join(out, 'meter.json'),
      JSON.stringify(data, null, 2) + '\n'
    )
    console.log(data.pass, data.samples, data.correlation)
    if (!data.pass) process.exitCode = 1
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
