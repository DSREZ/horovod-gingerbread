// Exercise the real sequencer, verify the missing glass attack and sample each answering bass note.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {createHash} = require('node:crypto')
const {chromium} = require('playwright-core')
const probe = require('./audio-probe.cjs')
const [file, out] = process.argv.slice(2)
if (!file || !out) throw Error('Usage: node tools/check-hunt.cjs FILE.html EVIDENCE_FOLDER')

async function check(page) {
  await page.addInitScript(probe)
  await page.goto(pathToFileURL(path.resolve(file)).href)
  await page.locator('[data-pad="48"]').first().click()
  await page.evaluate(()=>window.probe.wire(['bell','bass']))
  await page.evaluate(()=>{
    const q=window.probe
    q.phases=[]; q.receipts=[]
    let previous=''
    function look() {
      const stage=document.querySelector('#horovod'), phase=stage.dataset.orbPhase || 'idle'
      if (previous!==phase) {
        q.phases.push({phase,time:q.ctx.currentTime,gaze:document.querySelector('.grinch-eyes').style.cssText})
        previous=phase
      }
      requestAnimationFrame(look)
    }
    look()
    window.addEventListener('horovod-event', e=>{
      const d=e.detail
      q.receipts.push({ ...d, active:document.querySelector('.wr-step[data-track="bell"][data-index="'+d.source%16+'"]').getAttribute('aria-pressed')==='true',
        sourceHole:document.querySelector('.wr-step[data-filched]')?.dataset.index,
        landed:document.querySelector('.wr-step[data-landed-orb]')?.dataset.index,
        phase:document.querySelector('#horovod').dataset.orbPhase })
    })
  })
  const play=page.locator('#play'), steal=page.locator('#steal')
  await steal.click()
  await page.waitForSelector('#horovod[data-playing="true"]')
  async function capture(phase,label) {
    await page.waitForFunction(name=>document.querySelector('#horovod').dataset.orbPhase===name,phase,{polling:'raf',timeout:13500})
    await page.screenshot({path:path.join(out,label+'.png')})
  }
  await capture('held','01-варежка')
  await capture('juggle','02-подброс')
  await capture('pocket','03-за-полу')
  await capture('outbound','04-другая-нота')
  await page.waitForFunction(()=>window.probe.receipts.filter(e=>e.kind==='answer').length>=4)
  await page.waitForTimeout(240)
  const first=await page.evaluate(()=>{
    const q=window.probe
    const holes=q.receipts.filter(e=>e.kind==='hole').slice(0,4)
    return {phases:q.phases,notes:holes.map(h=>{
      const a=q.receipts.find(e=>e.kind==='answer'&&e.source===h.source)
      const hz=n=>440*2**((n-69)/12)
      const oscillators=(wave,t,midi)=>q.sources.filter(s=>s.wave===wave&&Math.abs(s.t-t)<.001&&Math.abs(s.hz-hz(midi))<.02).length
      return {hole:h,answer:a,interval:a.audioTime-h.audioTime,glassAttacks:oscillators('sine',h.audioTime,h.midi),
        bassAttacks:oscillators('triangle',a.audioTime,a.midi),bassFundamental:q.partial('bass',a.audioTime+.017,.09,hz(a.midi))}
    })}
  })
  assert.deepEqual([first.notes[0].hole.index,first.notes[0].hole.midi,first.notes[0].answer.index,first.notes[0].answer.midi],[15,77,1,53])
  assert.equal(new Set(first.notes.map(n=>n.hole.index)).size,4)
  for (const {hole,answer,interval,glassAttacks,bassAttacks,bassFundamental} of first.notes) {
    assert.equal(hole.active,true); assert.equal(Number(hole.sourceHole),hole.index)
    assert.equal(Number(answer.landed),answer.index);assert.equal(answer.index,(hole.index+2)%16)
    assert.equal(answer.midi,hole.midi-24);assert.ok(Math.abs(interval-.25)<.001)
    assert.equal(glassAttacks,0);assert.equal(bassAttacks,1);assert.ok(bassFundamental>.02)
  }
  for(const phase of ['held','landed','rebound','juggle','pocket'])assert.ok(first.phases.some(p=>p.phase===phase))
  const scheduled=page.locator('.wr-step[data-track="bell"][data-armed]')
  const removed=Number(await scheduled.getAttribute('data-index'))
  const editsFrom=await page.evaluate(()=>window.probe.receipts.length)
  await scheduled.click()
  await page.waitForFunction(n=>window.probe.receipts.slice(n).some(e=>e.kind==='answer'),editsFrom)
  const edited=await page.evaluate(({n,removed})=>{
    const events=window.probe.receipts.slice(n)
    return {removed, hole:events.find(e=>e.kind==='hole'), answer:events.find(e=>e.kind==='answer'),
      playing:document.querySelector('#play').getAttribute('aria-pressed')==='true',
      enabled:document.querySelector('.wr-step[data-track="bell"][data-index="'+removed+'"]').getAttribute('aria-pressed')==='true'}
  },{n:editsFrom,removed})
  assert.ok(edited.playing&&!edited.enabled&&edited.hole.active)
  assert.notEqual(edited.hole.index,removed)
  assert.equal(edited.hole.source,edited.answer.source)
  await steal.click()
  assert.equal(await play.getAttribute('aria-pressed'),'true')
  const chosen=page.locator('.wr-step[data-track="bell"][data-index="3"]')
  if (await chosen.getAttribute('aria-pressed')!=='true') await chosen.click()
  await chosen.click({modifiers:['Shift']})
  await steal.click()
  // Stop during the new, explicitly selected theft, before its pending reply.
  await page.evaluate(()=>{
    window.addEventListener('horovod-event',function stop(e) {
      if (e.detail.kind!=='hole')return
      window.removeEventListener('horovod-event',stop)
      setTimeout(()=>document.querySelector('#play').click(),25)
    })
  })
  await page.waitForFunction(()=>document.querySelector('#play').getAttribute('aria-pressed')==='false')
  await page.waitForTimeout(300)
  const stopped=await page.evaluate(()=>{
    const q=window.probe,h=q.receipts.filter(e=>e.kind==='hole').at(-1)
    return {source:h.index,answers:q.receipts.filter(e=>e.source===h.source&&e.kind==='answer').length,
      phase:document.querySelector('#horovod').dataset.orbPhase??null, lifted:document.querySelectorAll('[data-filched],[data-landed-orb]').length,
      residualBass:q.stats('bass',h.responseTime+.01,.045)[0].rms}
  })
  assert.deepEqual([stopped.source,stopped.answers,stopped.phase,stopped.lifted],[3,0,null,0])
  assert.ok(stopped.residualBass<.001)
  return {first,edited,stopped}
}
;(async()=>{
  await fs.mkdir(out,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',args:['--audio-buffer-size=1024']})
  try {
    const result=await check(await browser.newPage({viewport:{width:1440,height:900}}))
    const digest=createHash('sha256').update(await fs.readFile(file)).digest('hex')
    await fs.writeFile(path.join(out,'hunt.json'),JSON.stringify({file,sha256:digest,...result},null,2))
    console.log(result.first.notes.map(n=>[n.hole.index+1,n.hole.midi,n.answer.index+1,n.answer.midi,Math.round(n.interval*1000),n.bassFundamental]))
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
