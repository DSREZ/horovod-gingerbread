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
    name: 'Рваный фанк',
    bars: 28,
    from: 0.4,
    to: 0.62,
    steal: true,
    density: 0.94
  },
  {
    name: 'Грязное техно',
    bars: 24,
    from: 0.62,
    to: 1,
    steal: true,
    density: 1
  },
  {
    name: 'Возвращение',
    bars: 16,
    from: 1,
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

/** Four-bar call/response. Stable downbeats frame probability-weighted approach notes. */
export function arrange(
  step: Step,
  track: TrackId,
  absolute: number,
  seed: number,
  frame: AutoFrame
): Step {
  const bar = Math.floor(absolute / 16),
    beat = absolute % 16
  const sceneStage = Math.floor(bar / 4) % 4
  const response = bar % 4 === 3
  const root = [0, 0, 5, 0][sceneStage]
  if (track === 'kick') {
    const straight = frame.drive > 0.46 && (beat === 4 || beat === 12)
    return {
      ...step,
      active:
        straight || (step.active && !(frame.drive > 0.79 && beat % 4 !== 0)),
      velocity: straight ? 0.7 + 0.29 * frame.drive : step.velocity
    }
  }
  if (track === 'bass') {
    const pickup = response && beat === 14 && musicalDraw(seed, bar, 7) < 0.58
    return {
      ...step,
      active: step.active || pickup,
      midi: step.midi + root - (pickup ? 5 : 0)
    }
  }
  const weights = musicalDraw(seed, bar * 4 + Math.floor(beat / 4), 11)
  const reply =
    response && beat >= 8 ? (weights < 0.53 ? 0 : weights < 0.85 ? 3 : 7) : 0
  const accent = step.active && (beat % 8 === 6 || (beat === 0 && !response))
  const extra =
    !step.active &&
    response &&
    (beat === 12 || beat === 15) &&
    musicalDraw(seed, absolute, 19) < 0.36
  return {
    ...step,
    active:
      accent ||
      extra ||
      (step.active && musicalDraw(seed, absolute, 14) < frame.density),
    midi: step.midi + root + reply,
    velocity: step.velocity * (0.83 + 0.17 * musicalDraw(seed, absolute, 15))
  }
}
