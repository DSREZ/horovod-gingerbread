import {caneTip, crookPath} from './CandyCane'
import {cubicOut} from './motionEasing'

interface TheftGesture {
  kind: 'hole' | 'answer'
  track: string
  index: number
  source: number
  audioTime: number
  audioNow: number
  responseTime?: number
}
interface Point { x: number; y: number }

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t*t*(3-2*t)
function arc(from: Point, to: Point, t: number, lift: number): Point {
  return {x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) - 4 * lift * t * (1 - t)}
}
function world(node: SVGGraphicsElement, x = 0, y = 0): DOMPoint {
  return new DOMPoint(x, y).matrixTransform(node.getScreenCTM()!)
}

export function bindThread(root: HTMLElement) {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
  const overlay = find<SVGSVGElement>('.thread-overlay')
  const orb = find<SVGGElement>('.stolen-orb')
  const cane = find<SVGSVGElement>('.candy-crook')
  const grip = find<SVGGElement>('.crook-grip')
  const curve = find<SVGPathElement>('#cane-shape')
  const tip = find<SVGGElement>('.crook-tip')
  const glint = find<SVGGElement>('.crook-glint')
  const mitten = find<SVGGElement>('.grinch-mitten')
  const actor = find<SVGSVGElement>('.actor')
  const arm = find<SVGGElement>('.grinch-arm')
  const head = find<SVGGElement>('.grinch-head')
  const scarf = find<SVGGElement>('.grinch-scarf')
  const eyes = find<SVGGElement>('.grinch-eyes')
  const disk = find<SVGSVGElement>('#instrument-wreath')
  const steal = find<HTMLButtonElement>('#steal')
  const bpm = find<HTMLInputElement>('#bpm')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const {signal} = listeners
  let frame = 0
  let lifted: SVGGraphicsElement | null = null
  let landed: SVGGraphicsElement | null = null
  let preparing: SVGGraphicsElement | null = null
  let pulling = false
  let answerUntil = 0

  function measure() {
    const area = overlay.getBoundingClientRect()
    const hangers = new Map<SVGGraphicsElement, Point>()
    for (const note of disk.querySelectorAll<SVGGraphicsElement>('.wr-step[data-track="bell"]')) {
      hangers.set(note, world(note, 0, -23))
    }
    const diskMatrix = disk.getScreenCTM()!
    overlay.setAttribute('viewBox', `0 0 ${area.width} ${area.height}`)
    return {
      area, hangers, rest:world(cane,caneTip.x,caneTip.y), eye:world(actor,94,84),
      palm:world(actor,-23,91), pocket:world(actor,37,240),
      toCane:cane.getScreenCTM()!.inverse(), unit:Math.hypot(diskMatrix.a,diskMatrix.b)
    }
  }
  let geometry = measure()
  let hook: Point = geometry.rest
  let extension = 0
  function aim(point: Point) {
    const dx = point.x - geometry.eye.x, dy = point.y - geometry.eye.y
    const length = Math.max(40, Math.hypot(dx, dy))
    eyes.style.setProperty('--gaze-x', (5.7 * dx / length).toFixed(2) + 'px')
    eyes.style.setProperty('--gaze-y', (6 * dy / length).toFixed(2) + 'px')
  }
  // Arm and cane use the same shoulder pivot in two SVGs with a 2:1 viewBox ratio.
  // Counter-transform the point so the hook physically stays in the eyelet.
  function reach(point: Point, amount: number, recoil = 0, dip = 0) {
    hook = point
    extension = amount
    const slope = Math.atan2(geometry.rest.y - point.y, Math.max(120, geometry.rest.x - point.x))
    const angle = amount * Math.min(3.2, 1 + slope * 13) - recoil * 5 - dip * 22
    const stretch = 1 + .26 * amount
    const pose = (x: number,y: number) => new DOMMatrix().translate(x,y)
      .rotate(angle).scale(stretch,1).translate(-x,-y)
    const canePose = pose(210,276)
    arm.setAttribute('transform', pose(105,138).toString())
    grip.setAttribute('transform', canePose.toString())
    mitten.setAttribute('transform', `translate(32 136) scale(${1/stretch} 1) translate(-32 -136)`)
    head.style.transform = `translateX(${-4*amount}px) rotate(${Math.min(1, -1 + slope * 6)*amount + 2.5*recoil - 4*dip}deg)`
    scarf.style.transform = `rotate(${-4*amount - 8*recoil + 4*dip}deg)`
    eyes.style.setProperty('--brow-y', `${2.5*amount - 3*recoil}px`)
    eyes.style.setProperty('--arch', `${-10 * amount - 8*recoil}deg`)
    head.style.setProperty('--smirk', String(1 + .15*recoil + .09*dip))
    const local = new DOMPoint(point.x,point.y).matrixTransform(geometry.toCane).matrixTransform(canePose.inverse())
    const size = 1 + .08 * amount
    curve.setAttribute('d', crookPath(local.x, local.y, size, amount + recoil * .4))
    tip.setAttribute('transform', `translate(${local.x} ${local.y}) scale(${size})`)
  }

  function hideTravel() {
    cancelAnimationFrame(frame)
    orb.style.visibility = 'hidden'
    glint.setAttribute('opacity','0')
    if (pulling || preparing) reach(geometry.rest, 0)
    preparing = null
    pulling = false
    delete root.dataset.orbPhase
  }
  function unmarkBass() {
    landed?.removeAttribute('data-landed-orb')
    landed = null
    delete root.dataset.orbArrival
    answerUntil = 0
  }
  function restoreSlot() {
    lifted?.removeAttribute('data-filched')
    lifted = null
  }
  function clear() {
    hideTravel()
    unmarkBass()
    restoreSlot()
    eyes.removeAttribute('style')
  }

  function prepare(note: SVGGraphicsElement, stepsAhead: number) {
    if (preparing === note) return
    cancelAnimationFrame(frame)
    preparing = note
    root.dataset.orbPhase = 'cast'
    const start = performance.now()
    const duration = Math.max(40, (stepsAhead - .25) * 15000 / bpm.valueAsNumber)
    const from = hook, initial = extension
    const target = geometry.hangers.get(note)!
    const unit = geometry.unit
    function cast(now: number) {
      const t = clamp((now - start) / duration)
      // Let the gaze arrive first, then curl the point up through the ring.
      const windup = t < .17 ? Math.sin(Math.PI * t / .17) : 0
      const u = smooth(clamp((t-.12)/.77))
      const point = arc(from, target, u, 43*unit)
      point.x += unit * (windup*16 - 8*u*(1-smooth(clamp((t-.87)/.13))))
      point.y += unit * (windup*9 + 7*u*(1-smooth(clamp((t-.89)/.11))))
      reach(point, mix(initial, 1, u), windup * .82)
      if (t < 1) frame = requestAnimationFrame(cast)
    }
    frame = requestAnimationFrame(cast)
  }
  function updateTarget() {
    if (root.dataset.playing !== 'true' || steal.getAttribute('aria-pressed') !== 'true' || document.hidden) {
      clear()
      return
    }
    if (pulling) return
    // A stolen note becomes available on its next sounding beat.
    if (lifted && lifted.dataset.index === disk.dataset.playingStep) restoreSlot()
    const next = disk.querySelector<SVGGraphicsElement>('.wr-step[data-armed]')
    if (!next) { clear(); return }
    const ahead = Number(disk.dataset.huntAhead)
    if (ahead > 0 && ahead <= 7 && !reduce.matches) prepare(next, ahead)
    else if (preparing && (preparing !== next || ahead > 7)) hideTravel()
    aim(geometry.hangers.get(next)!)
  }
  function hang(point: Point, zoom: number, angle: number) {
    const {area, unit} = geometry
    orb.setAttribute('transform', `translate(${point.x-area.left} ${point.y-area.top}) rotate(${angle}) scale(${unit*zoom}) translate(0 23)`)
    orb.style.visibility = 'visible'
  }

  function gesture(event: Event) {
    const {kind,track,index,audioNow,audioTime,responseTime,source} = (event as CustomEvent<TheftGesture>).detail
    if (root.dataset.playing !== 'true' || steal.getAttribute('aria-pressed') !== 'true' || document.hidden) return
    const note = disk.querySelector<SVGGraphicsElement>(`[data-track="${track}"][data-index="${index}"]`)
    if (!note) return
    const origin = event.timeStamp - (audioNow - audioTime) * 1000
    if (kind === 'answer') {
      // The bass lights up on the audio clock. The physical ornament stays on the hook.
      if (!pulling || Number(lifted?.dataset.index) !== source % 16) return
      landed = note
      note.setAttribute('data-landed-orb', '')
      root.dataset.orbArrival = 'true'
      root.dataset.orbPhase = 'landed'
      answerUntil = origin + 160
      return
    }

    cancelAnimationFrame(frame)
    unmarkBass()
    restoreSlot()
    preparing = null
    pulling = true
    lifted = note
    note.setAttribute('data-filched','')
    root.dataset.orbPhase = 'outbound'
    const {rest,palm,pocket,unit} = geometry
    const from = geometry.hangers.get(note)!
    const startHook = hook, initial = extension
    const stepMs = responseTime != null ? (responseTime-audioTime)*500 : 15000/bpm.valueAsNumber
    const duration = Math.min(2450, stepMs * 15)
    // Late taps need a short catch-up. Keep the bauble in its socket until contact.
    const late = Math.min(.13, Math.hypot(startHook.x-from.x,startHook.y-from.y)/(3400*unit))
    function draw(now: number) {
      const p = clamp((now-origin) / duration)
      const u = clamp((p-late)/(1-late))
      if (landed && now >= answerUntil) unmarkBass()
      if (p < late && !reduce.matches) {
        const t = smooth(p/late)
        reach(arc(startHook,from,t,22*unit),mix(initial,1,t))
        hang(from,1,0)
        aim(from)
      } else if (u < .60) {
        const sparkle = reduce.matches ? 0 : Math.sin(Math.PI * clamp(u/.17))
        glint.setAttribute('opacity', String(sparkle))
        glint.setAttribute('transform', `scale(${.78 + sparkle*.28})`)
        const lift = smooth(clamp(u/.19))
        const drift = smooth(clamp((u-.09)/.51))
        const point = arc(from, palm, drift, unit * 44)
        point.y -= (1-drift) * lift * unit * 48
        if (!landed) root.dataset.orbPhase = u < .15 ? 'outbound' : 'rebound'
        if (reduce.matches) {
          reach(from,1)
          hang(from,1,0)
          aim(from)
        } else {
          reach(point,1-drift, -.38*lift + drift*.63)
          hang(point,1+.47*lift + .35*drift, 25*Math.sin(Math.PI*drift) - 16*drift)
          aim({x:point.x,y:point.y+unit*(23+18*lift)})
        }
      } else if (u < .79) {
        const t = (u-.60)/.19
        const wave = reduce.matches ? 0 : Math.sin(t*Math.PI)
        const point = {x:palm.x, y:palm.y-9*unit*wave}
        root.dataset.orbPhase = t < .5 ? 'held' : 'juggle'
        reach(point,0, .25 + .67*wave)
        hang(point,1.82,reduce.matches ? 0 : -16*Math.cos(1.7*Math.PI*t)*(1-t))
        aim({x:point.x,y:point.y+unit*42})
      } else {
        root.dataset.orbPhase = 'pocket'
        const t = clamp((u-.79)/.21)
        const down = smooth(clamp(t/.73))
        const up = cubicOut(clamp((t-.73)/.27))
        const point = t < .73 ? arc(palm,pocket,down,8*unit) : arc(pocket,rest,up,0)
        if (t < .73 && !reduce.matches) hang(point,1.82-.3*down,-14*Math.sin(Math.PI*down))
        else orb.style.visibility = 'hidden'
        if (!reduce.matches) {
          reach(point,0,.25*(1-down),down*(1-up))
          aim(point)
        }
      }
      if (p < 1) frame = requestAnimationFrame(draw)
      else {
        hideTravel()
        unmarkBass()
        updateTarget()
      }
    }
    draw(performance.now())
  }

  const observer = new MutationObserver(updateTarget)
  observer.observe(disk, {subtree:true, attributes:true, attributeFilter:['data-armed','data-playing-step','data-hunt-ahead']})
  observer.observe(steal, {attributes:true, attributeFilter:['aria-pressed']})
  observer.observe(root, {attributes:true, attributeFilter:['data-playing']})
  window.addEventListener('horovod-event', gesture, {signal})
  function remeasure() { if (!signal.aborted) { clear(); geometry = measure(); hook = geometry.rest; updateTarget() } }
  void document.fonts.ready.then(remeasure)
  window.addEventListener('resize', remeasure, {signal})
  reduce.addEventListener('change', () => {clear(); updateTarget()}, {signal})
  document.addEventListener('visibilitychange', updateTarget, {signal})
  clear()
  return () => {clear(); observer.disconnect(); listeners.abort()}
}
