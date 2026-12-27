// Rebuild the room under deterministic main-thread load. A reset must finish
// before bar one is timestamped. Look for an early second beat or a skipped note.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')
const [file, out] = process.argv.slice(2)
;(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true})
  const results = []
  try {
    const p = await browser.newPage({viewport:{width:1440,height:900}})
    await p.addInitScript(require('./audio-probe.cjs'))
    await p.goto(pathToFileURL(path.resolve(file)).href)
    await p.keyboard.press('z')
    await p.waitForFunction(()=>window.probe.ctx?.currentTime>.25)
    await p.keyboard.press('Escape')
    await p.evaluate(()=>{
      const ctx = window.probe.ctx
      const create = ctx.createConvolver.bind(ctx)
      ctx.createConvolver = () => {
        if (window.probe.busy) {
          window.probe.busy = false
          const t = performance.now()
          while (performance.now()-t<65) {} // test only
        }
        return create()
      }
    })
    for (const load of [false,true,true]) {
      const row = await p.evaluate(async load=>{
        const q = window.probe
        q.busy = load
        const base = q.sources.length
        const play = document.querySelector('#play')
        const t = q.ctx.currentTime
        play.click()
        const startup = q.ctx.currentTime - t
        while(q.ctx.currentTime < t + 1.3) await new Promise(r=>setTimeout(r,25))
        const drums = q.sources.slice(base).filter(s=>s.wave==='sine' && s.hz===155)
        play.click()
        return {load, startup, first:drums[0]?.t-t, interval: drums.length===2 ? drums[1].t-drums[0].t : null}
      },load)
      results.push(row)
      await p.waitForTimeout(140)
    }
    fs.mkdirSync(path.dirname(out),{recursive:true})
    fs.writeFileSync(out,JSON.stringify({file,results},null,2))
    console.log(results)
    for (const r of results) {
      assert.ok(r.first>0 && r.first<.3, 'Downbeat skipped')
      assert.ok(Math.abs(r.interval-1)<.0001, 'First kick is off the grid')
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
