import type { Step, TrackId } from '../types'
import { smoothstep } from '../utils/math'
import { musicalDraw } from './prng'

type Scene = {
  name: string
  bars: number
  from: number
  to: number
  steal: boolean
  density: number
}
const SCENES: Scene[] = [
  {
    name: 'Перезвон',
    bars: 4,
    from: 0.06,
    to: 0.22,
    steal: false,
    density: 0.7
  },
  {
    name: 'Первая кража',
    bars: 16,
    from: 0.22,
    to: 0.4,
    steal: true,
    density: 0.87
  },
  {
    name: 'Хоровод',
    bars: 28,
    from: 0.4,
    to: 0.62,
    steal: true,
    density: 0.94
  },
  {
    name: 'Огоньки',
    bars: 24,
    from: 0.62,
    to: 0.78,
    steal: true,
    density: 1
  },
  {
    name: 'Возвращение',
    bars: 16,
    from: 0.78,
    to: 0.06,
    steal: false,
    density: 0.8
  }
]
export type AutoFrame = {
  name: string
  drive: number
  steal: boolean
  density: number
}
export function frameAt(absolute: number): AutoFrame {
  const count = 88 * 16
  let position = ((absolute % count) + count) % count
  for (const scene of SCENES) {
    const length = scene.bars * 16
    if (position < length) {
      return {
        name: scene.name,
        drive:
          scene.from +
          (scene.to - scene.from) * smoothstep(position / (length - 1)),
        steal: scene.steal,
        density: scene.density
      }
    }
    position -= length
  }
  return { name: SCENES[0].name, drive: 0.06, steal: false, density: 0.7 }
}

/** Decorate the score with dynamic variation, keeping the written harmony. */
export function arrange(
  step: Step,
  track: TrackId,
  absolute: number,
  seed: number,
  frame: AutoFrame
): Step {
  const beat = absolute % 16
  const bridge = Math.floor(absolute / 16) % 88
  const quiet = bridge < 4 || (bridge >= 40 && bridge < 48) || bridge >= 80
  if (track === 'kick') {
    const straight = frame.drive > .5 && (beat === 4 || beat === 12)
    return { ...step, active: !quiet && (step.active || straight),
      velocity: straight ? .55 * frame.drive : step.velocity }
  }
  const main = beat === 0 || (track === 'bell' && beat === 6)
  const chance = quiet ? .32 : frame.density
  return {
    ...step,
    active: step.active && (main || musicalDraw(seed, absolute, 14) < chance),
    velocity: step.velocity * (.88 + .12 * musicalDraw(seed, absolute, 15))
  }
}
