/* Exercise the standalone gingerbread instrument through its local file URL. */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const target = path.resolve(process.argv[2] || 'dist')
const output = process.argv[3] && path.resolve(process.argv[3])
const voices = ['bell', 'bass', 'kick']
const keys = ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'q']

async function screenshot(page, name) {
  if (output) await page.screenshot({ path: path.join(output, name + '.png') })
}

async function getPattern(page) {
  return page.locator('.wr-step').evaluateAll(cells => Object.fromEntries(
    ['bell', 'bass', 'kick'].map(voice => [voice, cells.filter(e => e.dataset.track === voice)
      .sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index))
      .map(e => e.getAttribute('aria-pressed') === 'true')])
  ))
}

async function checkSurface(page, file) {
  const errors = []
  const requests = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()) })
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(() => document.fonts.ready)
  const concept = await page.locator('html').getAttribute('data-concept')
  assert.equal(concept, 'ginger', 'Expected the gingerbread instrument')
  const report = { file: path.basename(file), concept, sha256: crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex') }
  const root = page.locator('#horovod')
  const cells = page.locator('.wr-step')
  const pads = page.locator('.hv-pad')

  assert.deepEqual(await page.locator('.sweet-name').allTextContents(), ['Дзынь','Гр-р','Бух'])
  assert.deepEqual(await page.locator('.pad-pitch').allTextContents(), ['Фу','Фыр','Пф','Хм','Хе','Хи','Ха','Ура!'])
  for (const [index,note] of ['До','Ре','Ми','Фа','Соль','Ля','Си','До'].entries()) {
    assert.ok((await pads.nth(index).getAttribute('title')).startsWith(note+' · '))
  }
  const snow = page.locator('.sugar-snowfall')
  assert.equal(await snow.isVisible(), false)
  assert.equal(await page.locator('.snow-window').isVisible(), false)
  assert.equal(await page.locator('.weft-lights').count(), 0)

  async function playing() { assert.equal(await root.getAttribute('data-playing'), 'true') }
  for (const [width, height] of [[1920, 1080], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const geometry = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('button:not([hidden]),input,.wr-step')]
      return {
        overflow: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
        clipped: nodes.filter(node => {
          const rect = node.getBoundingClientRect()
          return rect.width < 1 || rect.height < 1 || rect.top < 0 || rect.left < 0 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1
        }).map(node => node.id || node.classList.value)
      }
    })
    const lampHits = await page.locator('.string-lamp').evaluateAll(lamps => lamps.map(lamp => {
      const center = new DOMPoint().matrixTransform(lamp.getScreenCTM())
      return lamp.contains(document.elementFromPoint(center.x, center.y))
    }))
    assert.deepEqual(lampHits, Array(11).fill(true), 'Every lamp must receive pointer input through the header at ' + width)
    report[width] = geometry
    await screenshot(page, concept + '-' + width)
  }

  const initial = await getPattern(page)
  const points = await cells.evaluateAll(nodes => nodes.map(node => {
    const point = new DOMPoint().matrixTransform(node.getScreenCTM())
    return { x: point.x, y: point.y, track: node.dataset.track, i: +node.dataset.index, hit: node.contains(document.elementFromPoint(point.x, point.y)) }
  }))
  assert.equal(points.length, 48)
  assert.ok(points.every(p => p.hit))
  for (const p of points) await page.mouse.click(p.x, p.y)
  const inverse = await getPattern(page)
  for (const track of voices) assert.deepEqual(inverse[track], initial[track].map(bit => !bit))
  for (const p of points) await page.mouse.click(p.x, p.y)
  assert.deepEqual(await getPattern(page), initial)
  report.mouseCells = points.length

  const current = page.locator('.wr-step[tabindex="0"]')
  await current.focus()
  await page.keyboard.press('ArrowRight')
  assert.ok(await current.evaluate(e => e === document.activeElement && e.matches(':focus-visible')))
  await screenshot(page, concept + '-focus-step')
  const visited = new Set()
  for (let ring = 0; ring < 3; ring++) {
    for (let step = 0; step < 16; step++) {
      const id = await current.evaluate(e => e.dataset.track + '/' + e.dataset.index)
      const before = await current.getAttribute('aria-pressed')
      await page.keyboard.press('Enter')
      assert.notEqual(await current.getAttribute('aria-pressed'), before)
      await page.keyboard.press('Space')
      assert.equal(await current.getAttribute('aria-pressed'), before)
      visited.add(id)
      await page.keyboard.press('ArrowRight')
    }
    await page.keyboard.press('ArrowDown')
  }
  assert.equal(visited.size, 48)
  report.keyboardCells = visited.size

  for (let i = 0; i < 8; i++) {
    const pad = pads.nth(i)
    const rect = await pad.boundingBox()
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
    await page.mouse.down()
    assert.equal(await pad.getAttribute('aria-pressed'), 'true')
    await page.mouse.move(8, 10)
    await page.mouse.up()
    assert.equal(await pad.getAttribute('aria-pressed'), 'false')
    await page.keyboard.down(keys[i])
    assert.equal(await pad.getAttribute('aria-pressed'), 'true')
    await page.keyboard.up(keys[i])
    assert.equal(await pad.getAttribute('aria-pressed'), 'false')
  }
  const neighbor = await page.context().newPage()
  // Playwright emulates focus on all pages. Restore normal Chromium tab focus.
  for (const tab of [page, neighbor]) {
    const devtools = await page.context().newCDPSession(tab)
    await devtools.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  }
  await page.bringToFront()
  for (const key of ['z', 'c', 'b']) await page.keyboard.down(key)
  assert.equal(await page.locator('.hv-pad[aria-pressed="true"]').count(), 3)
  await neighbor.bringToFront()
  await page.waitForFunction(() => !document.hasFocus() && !document.querySelector('.hv-pad[aria-pressed="true"]'))
  await page.bringToFront()
  for (const key of ['z', 'c', 'b']) await page.keyboard.up(key)
  await neighbor.close()
  report.pads = { pointer: 8, outsideRelease: 8, keyboard: 8, chord: 3, browserFocusLost: true }

  await page.locator('#bpm').fill('120')
  await page.keyboard.press('Enter')
  await page.locator('#play').click()
  await page.waitForFunction(() => document.querySelector('#horovod').dataset.playing === 'true')
  assert.ok(await snow.isVisible())
  const sample = () => {
    const canvas = document.querySelector('.sugar-snowfall')
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0, position = 0
    for (let i = 3; i < data.length; i += 4) {
      if (data[i]) { count++; position += i * data[i] }
    }
    return count ? position : 0
  }
  await page.waitForFunction(sample)
  const first = await snow.evaluate(sample)
  await page.waitForFunction(expected => {
    const canvas = document.querySelector('.sugar-snowfall')
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let position = 0
    for (let i = 3; i < data.length; i += 4) position += i * data[i]
    return position > 0 && position !== expected
  }, first)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await snow.isVisible(), false)
  assert.equal(await snow.evaluate(sample), 0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.ok(await snow.isVisible())
  const liveCell = page.locator('.wr-step[data-track="bass"][data-index="7"]')
  const p = points.find(p => p.track === 'bass' && p.i === 7)
  const old = await liveCell.getAttribute('aria-pressed')
  await page.mouse.click(p.x, p.y)
  assert.notEqual(await liveCell.getAttribute('aria-pressed'), old)
  await page.mouse.click(p.x, p.y)
  await playing()
  for (const voice of voices) {
    await page.locator('[data-ring-voice="' + voice + '"]').click()
    const rotation = page.locator('#rotation')
    await rotation.focus()
    await page.keyboard.press('ArrowRight')
    const pattern = await getPattern(page)
    for (const v of voices) {
      const expected = v === voice ? [initial[v].at(-1), ...initial[v].slice(0, 15)] : initial[v]
      assert.deepEqual(pattern[v], expected)
    }
    await page.keyboard.press('Home')
    assert.deepEqual(await getPattern(page), initial)
    await playing()
  }
  for (const id of ['rotation', 'dist', 'cutoff', 'echo']) {
    const dial = page.locator('#' + id)
    await dial.focus()
    await page.keyboard.press('Home')
    if (id === 'cutoff') {
      assert.equal(await dial.inputValue(), '35')
      for (const [key, value] of [['Up','36'], ['Right','37'], ['Left','36'], ['Down','35'], ['Down','35']]) {
        await page.keyboard.press('Shift+Arrow' + key)
        assert.equal(await dial.inputValue(), value, 'Fine frequency adjustment ' + key)
      }
    }
    const box = await dial.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 70, { steps: 4 })
    await page.mouse.up()
    assert.ok(+await dial.inputValue() > +await dial.getAttribute('min'))
    await playing()
  }
  const drive = page.locator('#drive')
  for (const [key, value] of [['End', '100'], ['Home', '0']]) {
    await drive.focus()
    await page.keyboard.press(key)
    assert.equal(await drive.inputValue(), value)
    assert.ok((await page.locator('#drive-value').textContent()).includes(value))
  }
  await page.locator('#auto').click()
  assert.equal(await page.locator('#auto').getAttribute('aria-pressed'), 'true')
  await page.locator('#auto').click()
  assert.equal(await page.locator('#auto').getAttribute('aria-pressed'), 'false')
  await page.keyboard.press('Escape')
  assert.equal(await root.getAttribute('data-playing'), 'false')
  assert.equal(await snow.isVisible(), false)
  assert.equal(await snow.evaluate(e => e.getAnimations({ subtree: true }).length), 0)
  report.snow = { playing: true, stopsWithTransport: true, reducedMotion: true }
  report.liveEditing = { rotations: voices, rotaryDrags: 4, faderEnds: [0, 100], autoToggle: true }

  await page.reload()
  await page.locator('#bpm').fill('120')
  await page.keyboard.press('Enter')
  await page.evaluate(() => {
    window.phraseEvents = []
    window.slowFrames = []
    new PerformanceObserver(list => {
      for (const task of list.getEntries()) window.slowFrames.push({ at: task.startTime, ms: task.duration })
    }).observe({ type: 'longtask' })
    window.addEventListener('horovod-event', e => window.phraseEvents.push(e.detail))
  })
  await page.locator('#steal').click()
  await page.waitForSelector('#horovod[data-playing="true"]')
  assert.equal(await page.locator('#steal').getAttribute('aria-pressed'), 'true')
  await page.waitForFunction(() => window.phraseEvents.some(e => e.kind === 'answer'))
  assert.equal(await cells.locator('text').count(), 0, 'No floating step labels between the tracks')
  assert.deepEqual(await page.locator('.wr-quarter-seal text').allTextContents(), ['01','05','09','13'])
  assert.equal(await page.locator('.wr-step[aria-label]').count(), 48)
  const timing = await page.evaluate(() => ({ events: window.phraseEvents, slowTasks: window.slowFrames }))
  if (output) await fs.writeFile(path.join(output, concept + '-clock.json'), JSON.stringify(timing, null, 2))
  const [hole, answer] = timing.events
  assert.deepEqual([hole.kind, hole.index, answer.kind, answer.index], ['hole', 15, 'answer', 1])
  assert.ok(Math.abs(answer.audioTime - hole.audioTime - 0.25) < 0.001)
  await page.locator('#steal').click()
  await page.waitForFunction(() => !document.querySelector('#horovod').dataset.orbPhase)
  assert.equal(await page.locator('#steal').getAttribute('aria-pressed'), 'false')
  await page.keyboard.press('Escape')
  await page.locator('#play').click()
  await page.waitForFunction(() => document.querySelector('#horovod').dataset.playing === 'true')
  await page.locator('#play').click()
  assert.equal(await root.getAttribute('data-playing'), 'false')
  report.gesture = { hole, answer, deltaMs: Math.round(1000 * (answer.audioTime - hole.audioTime)), returnAndRestart: true }
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  return { ...report, requests, errors }
}

async function main() {
  if (output) await fs.mkdir(output, { recursive: true })
  const names = (await fs.readdir(target)).filter(name => name.endsWith('.html'))
  assert.equal(names.length, 1, 'Expected a directory with the single standalone HTML')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const report = await checkSurface(page, path.join(target, names[0]))
    for (const width of [1440, 1920]) {
      assert.deepEqual(report[width], { overflow: [0, 0], clipped: [] }, 'Desktop width ' + width)
    }
    if (output) await fs.writeFile(path.join(output, 'surface.json'), JSON.stringify(report, null, 2))
    console.log(names[0], '48×2 cells, 8×2 pads, live controls, theft, no external requests')
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
