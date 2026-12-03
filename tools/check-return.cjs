// Turn off theft while the bauble is in the mitten. Compare the actual bass signal at 02.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const probe = require('./audio-probe.cjs')
const [fileArg, output] = process.argv.slice(2)
if (!fileArg || !output) throw Error('Usage: node tools/check-return.cjs FILE.html OUTPUT.json')

async function pass(browser, file, mode, baselineHz) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    await page.addInitScript(probe)
    await page.goto(pathToFileURL(file).href)
    await page.locator('[data-pad="48"]').first().click()
    await page.evaluate(() => window.probe.wire(['bass']))
    // Put a regular bass note under the reply. Toggle bell 16 twice to restore
    // its original state and select it as the source for the theft.
    await page.locator('.wr-step[data-track="bass"][data-index="1"]').click()
    const bell = page.locator('.wr-step[data-track="bell"][data-index="15"]')
    await bell.click()
    await bell.click()
    if (mode !== 'control') await page.locator('#steal').click()
    await page.evaluate(mode => {
      const q = window.probe
      q.firstSource = q.sources.length
      if (mode === 'returned') {
        window.addEventListener('horovod-event', function undo(e) {
          if (e.detail.kind !== 'hole') return
          window.removeEventListener('horovod-event', undo)
          // Leave enough time for the scheduled F3 to exist, then return it before 02.
          setTimeout(() => {
            q.returnedAt = q.ctx.currentTime
            document.querySelector('#steal').click()
          }, 50)
        })
      }
    }, mode)
    await page.locator('#play').click()
    await page.waitForFunction(() => {
      const q = window.probe
      const firstKick = q.sources.slice(q.firstSource).find(s => s.wave === 'sine' && s.hz === 155)
      return firstKick && q.ctx.currentTime > firstKick.t + 2.65
    })
    return await page.evaluate(({mode,baselineHz}) => {
      const q = window.probe, sources = q.sources.slice(q.firstSource)
      const firstKick = sources.find(s => s.wave === 'sine' && s.hz === 155)
      const lastGlass = sources.find(s => s.wave === 'sine' && Math.abs(s.hz-698.45646)<.01 && s.t>firstKick.t+1.8 && s.t<firstKick.t+2)
      const hole = q.events.find(e => e.kind === 'hole')
      const secondSlot = mode === 'control' ? lastGlass.t + .25 : hole.responseTime
      const scheduled = sources.filter(s => s.wave === 'triangle' && Math.abs(s.t-secondSlot)<.005)
      const normalHz = baselineHz ?? scheduled.at(-1).hz
      const read = hz => q.partial('bass', secondSlot+.018, .085, hz)
      return {
        normalHz, regularBass:read(normalHz), stolenF3:read(174.61412),
        scheduled, returnAfterHole:mode==='returned' ? q.returnedAt-hole.audioTime : null,
        answers:q.events.filter(e=>e.kind==='answer').length
      }
    }, {mode,baselineHz})
  } finally { await page.close() }
}
;(async()=>{
  const file = path.resolve(fileArg)
  const browser = await chromium.launch({ channel:'chrome', args:['--audio-buffer-size=1024'] })
  try {
    const control = await pass(browser,file,'control')
    const stolen = await pass(browser,file,'stolen',control.normalHz)
    const returned = await pass(browser,file,'returned',control.normalHz)
    assert.ok(control.normalHz<150 && control.regularBass>.08)
    assert.equal(stolen.answers,1)
    assert.ok(stolen.stolenF3>.08)
    assert.equal(returned.answers,0)
    assert.ok(returned.returnAfterHole>0 && returned.returnAfterHole<.22)
    assert.ok(Math.abs(returned.regularBass-control.regularBass)<.025)
    assert.ok(Math.abs(returned.stolenF3-control.stolenF3)<.025)
    const sha256=createHash('sha256').update(await fs.readFile(file)).digest('hex')
    await fs.mkdir(path.dirname(path.resolve(output)),{recursive:true})
    await fs.writeFile(output,JSON.stringify({file,sha256,control,stolen,returned},null,2))
    console.log('Return restored the ordinary bass at 02:', control.normalHz.toFixed(2),'Hz')
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
