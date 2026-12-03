import { Clock } from './Clock'

/** Timer wakes the planner. Native sources receive absolute AudioContext times. */
export class Scheduler {
  /** Automation also runs while the transport is stopped or visuals are suspended. */
  public static watchAutomation(update: () => void): () => void {
    const timer = window.setInterval(update, 25)
    return () => window.clearInterval(timer)
  }
  private timer: number | undefined
  private nextStep = 0
  public scheduledSteps = 0
  public missedSteps = 0
  public lastScheduledTime = 0
  public constructor(
    private readonly ctx: AudioContext,
    private readonly clock: Clock,
    private readonly scheduleStep: (absoluteStep: number, when: number) => void,
    private readonly observe: (absoluteStep: number) => void
  ) {}
  public start(): void {
    this.stop()
    this.nextStep = 0
    this.scheduledSteps = 0
    this.missedSteps = 0
    this.lastScheduledTime = 0
    this.tick()
    this.timer = window.setInterval(() => this.tick(), 25)
  }
  public replan(from: number): void {
    if (this.timer === undefined || this.ctx.state !== 'running') return
    this.nextStep = Math.min(this.nextStep, from)
    this.fill(this.ctx.currentTime)
  }
  public stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    this.timer = undefined
  }
  private tick(): void {
    if (this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    this.observe(this.clock.stepAt(now))
    this.fill(now)
  }
  private fill(now: number): void {
    if (this.clock.at(this.nextStep) < now - 0.018) {
      const first = Math.max(0, this.clock.stepAt(now) + 1)
      this.missedSteps += Math.max(0, first - this.nextStep)
      this.nextStep = first
    }
    // A textured SVG frame can occupy the main thread for 150–250 ms. Keep
    // native sources ahead of that frame; live edits still cancel and re-plan them.
    while (this.clock.at(this.nextStep) < now + 0.35) {
      const when = this.clock.at(this.nextStep)
      this.scheduleStep(this.nextStep, when)
      this.lastScheduledTime = when
      this.scheduledSteps++
      this.nextStep++
    }
  }
}
