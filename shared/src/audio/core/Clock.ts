type Segment = { step: number; time: number; duration: number }

/** Piecewise-linear mapping preserves the phase of a running set when tempo changes. */
export class Clock {
  private segments: Segment[] = []
  public origin = 0

  public start(time: number, bpm: number): void {
    this.origin = time
    this.segments = [{ step: 0, time, duration: 60 / bpm / 4 }]
  }
  public at(step: number): number {
    const current = this.segmentFor((s) => s.step <= step)
    return current.time + (step - current.step) * current.duration
  }
  public stepAt(time: number): number {
    if (!this.segments.length || time < this.origin) return -1
    const current = this.segmentFor((s) => s.time <= time)
    return (
      current.step + Math.floor((time - current.time) / current.duration + 1e-8)
    )
  }
  public tempo(bpm: number, fromStep: number): void {
    const time = this.at(fromStep)
    this.segments = this.segments.filter((segment) => segment.step < fromStep)
    this.segments.push({ step: fromStep, time, duration: 60 / bpm / 4 })
  }
  private segmentFor(match: (item: Segment) => boolean): Segment {
    for (let index = this.segments.length - 1; index > 0; index--) {
      if (match(this.segments[index])) return this.segments[index]
    }
    return this.segments[0]
  }
}
