/** Major scale; triads are stacked on successive degrees as a streak grows. */
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const ROOT_HZ = 196; // G3
const TOP_STEP = 16;

/** Frequencies of the triad for a streak (1-based). Climbs two octaves, then holds. */
export function chordFor(streak: number): number[] {
  const step = Math.min(streak - 1, TOP_STEP);
  return [0, 2, 4].map((offset) => {
    const degree = step + offset;
    const semitones = SCALE[degree % 7]! + 12 * Math.floor(degree / 7);
    return ROOT_HZ * 2 ** (semitones / 12);
  });
}

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private echo: DelayNode | null = null;

  private muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Must be called from a user gesture; browsers block audio until then. */
  unlock(): void {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.5;
      const limiter = ctx.createDynamicsCompressor();
      master.connect(limiter).connect(ctx.destination);

      const echo = ctx.createDelay(1);
      echo.delayTime.value = 0.23;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.3;
      const wet = ctx.createGain();
      wet.gain.value = 0.28;
      echo.connect(feedback).connect(echo);
      echo.connect(wet).connect(master);

      this.ctx = ctx;
      this.master = master;
      this.echo = echo;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx) this.master?.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.015);
  }

  perfect(streak: number): void {
    chordFor(streak).forEach((hz, i) => {
      this.tone(hz, { type: 'triangle', peak: 0.2, decay: 0.9, delay: i * 0.035, echo: true });
      this.tone(hz * 2, { type: 'sine', peak: 0.05, decay: 0.5, delay: i * 0.035, echo: true });
    });
  }

  trim(): void {
    this.tone(150, { type: 'sine', peak: 0.5, decay: 0.16, glideTo: 70 });
    this.tone(620, { type: 'triangle', peak: 0.07, decay: 0.07, glideTo: 300 });
  }

  miss(): void {
    this.tone(196, { type: 'triangle', peak: 0.28, decay: 1, glideTo: 73, echo: true });
    this.tone(233, { type: 'sine', peak: 0.18, decay: 1.1, glideTo: 87, delay: 0.06, echo: true });
  }

  private tone(
    hz: number,
    o: { type: OscillatorType; peak: number; decay: number; delay?: number; glideTo?: number; echo?: boolean },
  ): void {
    // Skip while suspended: queued notes would all sound at once on resume.
    if (!this.ctx || !this.master || !this.echo || this.ctx.state !== 'running' || this.muted) return;
    const at = this.ctx.currentTime + (o.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = o.type;
    osc.frequency.setValueAtTime(hz, at);
    if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, at + o.decay);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(o.peak, at + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, at + o.decay);
    osc.connect(env);
    env.connect(this.master);
    if (o.echo) env.connect(this.echo);
    osc.start(at);
    osc.stop(at + o.decay + 0.02);
  }
}
