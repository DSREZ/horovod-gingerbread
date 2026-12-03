import {caneTip, crookPath} from './CandyCane'
import {cubicInOut, cubicOut} from './motionEasing'

interface TheftGesture {
  kind: 'hole' | 'answer'
  track: string
  index: number
  audioTime: number
  source: number
  audioNow: number
  responseTime?: number
}
interface Point {x: number; y: number}

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function arc(from: Point, to: Point, progress: number, lift: number): Point {
  return {x: mix(from.x, to.x, progress), y: mix(from.y, to.y, progress) - 4 * lift * progress * (1 - progress)}
}
function world(node: SVGGraphicsElement, x = 0, y = 0): DOMPoint {
  return new DOMPoint(x, y).matrixTransform(node.getScreenCTM()!)
}

export function bindThread(root: HTMLElement) {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
  const overlay = find<SVGSVGElement>('.thread-overlay')
  const trail = find<SVGPathElement>('.flying-stitch')
  const orb = find<SVGGElement>('.stolen-orb')
  const art = orb.querySelector('image')!
  const palmOrb = find<HTMLElement>('#hand-bauble')
  const cane = find<SVGSVGElement>('.candy-crook')
  const grip = find<SVGGElement>('.crook-grip')
  const curve = find<SVGPathElement>('#cane-shape')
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
  let releaseTimer = 0
  let lifted: SVGGraphicsElement | null = null
  let landed: SVGGraphicsElement | null = null
  let preparing = -1

  // The stage is fixed throughout a gesture. Cache its coordinate systems before changing the art.
  function measure() {
    const area = overlay.getBoundingClientRect()
    const mitt = palmOrb.getBoundingClientRect()
    const sockets = new Map<SVGGraphicsElement, Point>()
    const hangers = new Map<SVGGraphicsElement, Point>()
    for (const note of disk.querySelectorAll<SVGGraphicsElement>('.wr-step')) {
      sockets.set(note, world(note))
      hangers.set(note, world(note, 0, -15))
    }
    const diskMatrix = disk.getScreenCTM()!
    overlay.setAttribute('viewBox', `0 0 ${area.width} ${area.height}`)
    return {area, mitt, sockets, hangers, rest:world(cane,caneTip.x,caneTip.y),
      eye:world(actor,91,84), toCane:cane.getScreenCTM()!.inverse(), small:30*Math.hypot(diskMatrix.a,diskMatrix.b)}
  }
  let geometry = measure()
  // The selected ornament keeps its finish from the glass lane, through the mitten, into the bass.
  const finish = (slot: number) => ['0deg','-42deg','62deg','-24deg','95deg'][(slot * 7) % 5]
  for (const note of disk.querySelectorAll<SVGGraphicsElement>('[data-track="bell"]')) {
    note.style.setProperty('--ornament-hue', finish(Number(note.dataset.index)))
  }
  function aim(point: Point) {
    const eye = geometry.eye
    const dx = point.x - eye.x, dy = point.y - eye.y
    const length = Math.max(36, Math.hypot(dx, dy))
    eyes.style.setProperty('--gaze-x', (4.4 * dx / length).toFixed(2) + 'px')
    eyes.style.setProperty('--gaze-y', (5.1 * dy / length).toFixed(2) + 'px')
  }
  function restHook() {
    arm.style.removeProperty('transform')
    grip.style.removeProperty('transform')
    head.style.removeProperty('transform')
    scarf.style.removeProperty('transform')
    curve.setAttribute('d', crookPath())
  }
  function reach(point: Point, amount: number, recoil = 0) {
    const angle = amount * 12 + recoil * -8
    head.style.transform = `rotate(${(amount * -4.4 + recoil * 2.6).toFixed(2)}deg)`
    scarf.style.transform = `rotate(${(amount * -2 - recoil * 5.2).toFixed(2)}deg)`
    arm.style.transform = grip.style.transform = 'rotate(' + angle.toFixed(2) + 'deg)'
    const local = new DOMPoint(point.x, point.y).matrixTransform(geometry.toCane)
    const offset = new DOMMatrix().translate(210,276).rotate(-angle).translate(-210,-276)
    const tip = local.matrixTransform(offset)
    curve.setAttribute('d', crookPath(tip.x, tip.y, 1 - .42 * amount, amount + recoil * .4))
  }
  function hideTravel() {
    cancelAnimationFrame(frame)
    trail.removeAttribute('d')
    orb.style.visibility = 'hidden'
    palmOrb.style.visibility = 'hidden'
    restHook()
    preparing = -1
  }
  function clear() {
    hideTravel()
    window.clearTimeout(releaseTimer)
    lifted?.removeAttribute('data-filched')
    lifted = null
    landed?.removeAttribute('data-landed-orb')
    landed?.style.removeProperty('--ornament-hue')
    landed = null
    delete root.dataset.orbPhase
    delete root.dataset.orbArrival
    eyes.removeAttribute('style')
  }

  function prepare(note: SVGGraphicsElement, stepsAhead: number) {
    const index = Number(note.dataset.index)
    if (preparing === index || root.dataset.orbPhase || reduce.matches) return
    cancelAnimationFrame(frame)
    preparing = index
    const start = performance.now()
    const duration = (stepsAhead - .18) * 15000 / bpm.valueAsNumber
    const rest = geometry.rest
    const target = geometry.hangers.get(note)!
    function cast(now: number) {
      const time = clamp((now - start) / duration)
      // Eyes lead the throw. An abbreviated backswing gives the shoulder time to load.
      const t = cubicInOut(clamp((time - .23) / .77))
      const windup = time < .23 ? Math.sin(Math.PI * time / .23) : 0
      const point = arc(rest, target, t, 20)
      point.x += windup * 8
      point.y += windup * 7
      reach(point, t, windup * .75)
      aim(target)
      if (time < 1) frame = requestAnimationFrame(cast)
    }
    frame = requestAnimationFrame(cast)
  }
  function updateTarget() {
    if (root.dataset.playing !== 'true' || steal.getAttribute('aria-pressed') !== 'true' || document.hidden) {
      clear()
      return
    }
    if (root.dataset.orbPhase) return
    const step = Number(disk.dataset.playingStep)
    const next = disk.querySelector<SVGGraphicsElement>('[data-armed]')
    if (!next) {
      clear()
      return
    }
    const ahead = Number(disk.dataset.huntAhead)
    if (ahead === 1 || ahead === 2) prepare(next, ahead)
    else if (step !== preparing && preparing !== -1) hideTravel()
    aim(geometry.sockets.get(next)!)
  }
  function placeOrb(point: Point, width: number, area: DOMRect) {
    const height = width * 172 / 150
    art.setAttribute('width', String(width))
    art.setAttribute('height', String(height))
    art.setAttribute('x', String(-width / 2))
    art.setAttribute('y', String(-height / 2))
    orb.setAttribute('transform', 'translate(' + (point.x - area.left) + ' ' + (point.y - area.top) + ')')
    orb.style.visibility = 'visible'
  }
  function gesture(event: Event) {
    const {kind, track, index, audioNow, audioTime, responseTime, source} = (event as CustomEvent<TheftGesture>).detail
    if (root.dataset.playing !== 'true' || steal.getAttribute('aria-pressed') !== 'true' || document.hidden) return
    const note = disk.querySelector<SVGGraphicsElement>(`[data-track="${track}"][data-index="${index}"]`)
    if (!note) return
    const sourceSlot = source % 16
    const hue = finish(sourceSlot)
    if (kind === 'answer') {
      cancelAnimationFrame(frame)
      trail.removeAttribute('d')
      orb.style.visibility = palmOrb.style.visibility = 'hidden'
      landed = note
      note.style.setProperty('--ornament-hue', hue)
      note.setAttribute('data-landed-orb', '')
      root.dataset.orbPhase = 'landed'
      root.dataset.orbArrival = 'true'
      const {area, mitt, rest, small} = geometry
      const seat = geometry.sockets.get(note)!
      const palm = {x: mitt.x + mitt.width / 2, y: mitt.y + mitt.height / 2}
      const pocket = {x: palm.x + mitt.width * 1.26, y: palm.y + mitt.height * 1.45}
      aim(seat)
      const duration = 5.8 * 15000 / bpm.valueAsNumber
      if (reduce.matches) {
        releaseTimer = window.setTimeout(() => { clear(); updateTarget() }, duration)
        return
      }
      // Let the bass strike visibly land. The crook then flicks the bauble back:
      // it hops in the mitten and disappears behind the coat before the next hunt.
      const origin = event.timeStamp - (audioNow - audioTime) * 1000
      const direction = sourceSlot % 2 ? 1 : -1
      function collect(now: number) {
        const p = clamp((now - origin) / duration)
        if (p < .19) {
          reach(rest, 0, .38 * (1 - cubicOut(p / .19)))
        } else {
          landed?.removeAttribute('data-landed-orb')
          delete root.dataset.orbArrival
          const fetching = p < .51, juggling = !fetching && p < .84
          const t = clamp(fetching ? (p-.19)/.32 : juggling ? (p-.51)/.33 : (p-.84)/.16)
          let point: Point, width: number
          if (fetching) {
            const ease = cubicInOut(t)
            point = arc(seat, palm, ease, small * 1.8)
            width = mix(small, mitt.width, ease)
            reach(arc(rest, {x:palm.x,y:palm.y-.49*mitt.width}, ease, 12), 0, .32 * Math.sin(Math.PI*t))
          } else if (juggling) {
            point = {x:palm.x + direction * mitt.width * .37 * Math.sin(2*Math.PI*t),
              y:palm.y - mitt.height * 1.02 * Math.sin(Math.PI*t)}
            width = mitt.width
            reach({x:palm.x,y:palm.y-mitt.width*.49}, 0, .33 * Math.sin(2*Math.PI*t))
          } else {
            const ease = cubicInOut(t)
            point = arc(palm, pocket, ease, small * .27)
            width = mix(mitt.width, .78*mitt.width, ease)
            reach(arc({x:palm.x,y:palm.y-mitt.width*.49}, rest, ease, 4), 0)
          }
          const inPalm = Math.hypot(point.x-palm.x,point.y-palm.y) < 2 && (juggling || p>=.51)
          palmOrb.style.visibility = inPalm ? 'visible' : 'hidden'
          root.dataset.orbPhase = fetching ? 'rebound' : juggling ? 'juggle' : 'pocket'
          if (inPalm) orb.style.visibility = 'hidden'
          else placeOrb(point, width, area)
          art.setAttribute('transform', 'rotate(' + (juggling ? direction*30*Math.sin(2*Math.PI*t) : 0).toFixed(1) + ')')
          aim(point)
        }
        if (p < 1) frame = requestAnimationFrame(collect)
        else { clear(); updateTarget() }
      }
      collect(performance.now())
      return
    }
    clear()
    art.setAttribute('transform', 'rotate(0)')
    orb.style.setProperty('--ornament-hue', hue)
    palmOrb.style.setProperty('--ornament-hue', hue)
    lifted = note
    note.setAttribute('data-filched','')
    root.dataset.orbPhase = 'outbound'
    const mitt = geometry.mitt
    const large = mitt.width
    const held = {x: mitt.left + large / 2, y: mitt.top + mitt.height / 2}
    const tucked = {x: held.x, y: held.y - .49 * large}
    eyes.style.setProperty('--brow-y', '-2.5px')
    if (reduce.matches) {
      root.dataset.orbPhase = 'held'
      palmOrb.style.visibility = 'visible'
      aim(held)
      return
    }
    const bass = disk.querySelector<SVGGraphicsElement>(`[data-track="bass"][data-index="${(index + 2) % 16}"]`)!
    const target = geometry.sockets.get(bass)!
    const from = geometry.sockets.get(note)!
    const {area, rest, small} = geometry
    // responseTime comes from the same sample clock as the missing attack and the bass answer.
    const span = responseTime != null ? (responseTime - audioTime) * 1000 : 30000 / bpm.valueAsNumber
    const origin = event.timeStamp - (audioNow - audioTime) * 1000
    function draw(now: number) {
      const p = clamp((now - origin) / Math.max(1, span))
      const taking = p < .42, holding = p >= .42 && p < .60
      const t = cubicInOut(clamp(taking ? p / .42 : (p - .60) / .40))
      const start = taking ? from : held, end = taking ? held : target
      const point = holding ? held : arc(start, end, t, taking ? 12 : 56)
      const width = holding ? large : mix(taking ? small : large, taking ? large : small, t)
      if (taking) reach({x: point.x, y: point.y - width * .49}, 1 - t)
      else if (holding) reach(tucked, 0)
      else {
        // Release with the wrist. The scarf and shoulder soften the end of the throw.
        const recoil = Math.sin(Math.PI * t) * .82 + .38 * t
        reach(arc(tucked, rest, cubicOut(t), 7), 0, recoil)
      }
      // As the mitten turns, the eyes anticipate where the bass note will land.
      aim(holding ? arc(held, target, cubicInOut(clamp((p - .42) / .18)), 0) : taking ? point : target)
      if (holding) {
        root.dataset.orbPhase = 'held'
        orb.style.visibility = 'hidden'
        palmOrb.style.visibility = 'visible'
        trail.removeAttribute('d')
      } else {
        root.dataset.orbPhase = taking ? 'outbound' : 'return'
        palmOrb.style.visibility = 'hidden'
        placeOrb(point, width, area)
        if (!taking) {
          const tail = arc(start, end, Math.max(0, t - .10), 56)
          trail.setAttribute('d', `M${tail.x-area.left} ${tail.y-area.top}L${point.x-area.left} ${point.y-area.top}`)
        }
      }
      if (p < 1) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
  }
  const observer = new MutationObserver(updateTarget)
  observer.observe(disk, {subtree:true, attributes:true, attributeFilter:['data-armed','data-playing-step','data-hunt-ahead']})
  observer.observe(steal, {attributes:true, attributeFilter:['aria-pressed']})
  observer.observe(root, {attributes:true, attributeFilter:['data-playing']})
  window.addEventListener('horovod-event', gesture, {signal})
  function remeasure() { if (!signal.aborted) { clear(); geometry = measure(); updateTarget() } }
  void document.fonts.ready.then(remeasure)
  window.addEventListener('resize', remeasure, {signal})
  reduce.addEventListener('change', () => {clear(); updateTarget()}, {signal})
  document.addEventListener('visibilitychange', updateTarget, {signal})
  clear()
  return () => {clear(); observer.disconnect(); listeners.abort()}
}
