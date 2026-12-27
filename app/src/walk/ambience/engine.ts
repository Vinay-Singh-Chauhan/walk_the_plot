import { ambienceMix, stepInterval, type AmbienceInput, type AmbienceMix } from './mix.ts';

export type StreetEvent = 'scooter' | 'chai' | 'cooker';
export const STREET_EVENTS: readonly StreetEvent[] = ['scooter', 'chai', 'cooker'];

/** The sounds themselves. Times are on the audio clock, in seconds. */
export interface AmbienceVoices {
  now(): number;
  resume(): void;
  setBed(level: number): void;
  step(at: number, pan: number): void;
  event(kind: StreetEvent, at: number): void;
  odd(at: number): void;
  close(): void;
}

export interface AmbienceTimers {
  setInterval(callback: () => void, ms: number): ReturnType<typeof setInterval>;
  clearInterval(handle: ReturnType<typeof setInterval>): void;
}

export interface AmbienceState extends AmbienceInput {
  readonly cadenceSpm: number;
}

const TICK_MS = 50;
const LOOKAHEAD_S = 0.12;
const ODD_DELAY_S = 2.5;

/** Drives the street sound from the walk's state: footsteps on the beat, events now and then, one odd sound on a stop. */
export class AmbienceEngine {
  private mix: AmbienceMix = ambienceMix({ phase: 'ready', status: 'READY', walking: false });
  private cadenceSpm = 0;
  private nextStepAt: number | null = null;
  private nextEventAt: number | null = null;
  private oddAt: number | null = null;
  private oddPlayed = false;
  private stepCount = 0;
  private lastEvent: StreetEvent | null = null;
  private readonly timer: ReturnType<typeof setInterval>;
  private closed = false;
  private readonly voices: AmbienceVoices;
  private readonly random: () => number;
  private readonly timers: AmbienceTimers;

  constructor(voices: AmbienceVoices, random: () => number = Math.random, timers: AmbienceTimers = globalThis) {
    this.voices = voices;
    this.random = random;
    this.timers = timers;
    this.timer = timers.setInterval(() => {
      this.tick();
    }, TICK_MS);
  }

  /** Call from a user gesture (Start, Walk) so browsers let the sound start. */
  unlock(): void {
    if (!this.closed) this.voices.resume();
  }

  update(state: AmbienceState): void {
    if (this.closed) return;
    const next = ambienceMix(state);
    const now = this.voices.now();
    this.cadenceSpm = state.cadenceSpm;
    if (next.bed !== this.mix.bed) this.voices.setBed(next.bed);
    if (next.footsteps && this.nextStepAt === null) this.nextStepAt = now + 0.05;
    if (!next.footsteps) this.nextStepAt = null;
    if (next.events && this.nextEventAt === null) this.nextEventAt = now + this.eventGap();
    if (!next.events) this.nextEventAt = null;
    if (next.oddOnStop && !this.mix.oddOnStop) {
      this.oddAt = now + ODD_DELAY_S;
      this.oddPlayed = false;
    }
    if (!next.oddOnStop) this.oddAt = null;
    this.mix = next;
  }

  tick(): void {
    if (this.closed) return;
    const horizon = this.voices.now() + LOOKAHEAD_S;
    while (this.nextStepAt !== null && this.nextStepAt <= horizon) {
      this.voices.step(this.nextStepAt, this.stepCount % 2 === 0 ? -0.15 : 0.15);
      this.stepCount += 1;
      this.nextStepAt += stepInterval(this.cadenceSpm);
    }
    if (this.nextEventAt !== null && this.nextEventAt <= horizon) {
      const kind = this.pickEvent();
      this.voices.event(kind, this.nextEventAt);
      this.lastEvent = kind;
      this.nextEventAt += this.eventGap();
    }
    if (this.oddAt !== null && !this.oddPlayed && this.oddAt <= horizon) {
      this.voices.odd(this.oddAt);
      this.oddPlayed = true;
    }
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    this.timers.clearInterval(this.timer);
    this.voices.close();
  }

  private eventGap(): number {
    return 8 + this.random() * 9;
  }

  private pickEvent(): StreetEvent {
    const choices = STREET_EVENTS.filter((kind) => kind !== this.lastEvent);
    return choices[Math.min(choices.length - 1, Math.floor(this.random() * choices.length))] ?? 'scooter';
  }
}
