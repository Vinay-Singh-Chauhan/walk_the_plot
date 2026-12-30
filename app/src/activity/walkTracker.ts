import type { ActivityLog } from './store.ts';

/** The part of the log a walk writes to. */
export type ActivitySink = Pick<ActivityLog, 'addActivity' | 'endWalk'>;

/** A walk's running totals at one moment. */
export interface WalkTotals {
  readonly steps: number;
  readonly activeSeconds: number;
  readonly at: number;
}

/**
 * Turns a walk's running totals into day-by-day additions.
 *
 * Starts from what is already counted (a resumed walk's saved totals), passes on only what
 * is new, and never goes backwards, so saves arriving late or twice add nothing.
 */
export class WalkTracker {
  private steps: number;
  private activeSeconds: number;
  private at: number;
  private ended = false;
  private readonly sink: ActivitySink;

  constructor(sink: ActivitySink, counted: WalkTotals) {
    this.sink = sink;
    this.steps = Math.max(0, counted.steps);
    this.activeSeconds = Math.max(0, counted.activeSeconds);
    this.at = counted.at;
  }

  /** Adds the walking since the last call. Safe to call with the same totals again. */
  record(totals: WalkTotals): Promise<void> {
    if (this.ended) return Promise.resolve();
    const steps = Math.max(0, totals.steps - this.steps);
    const activeSeconds = Math.max(0, totals.activeSeconds - this.activeSeconds);
    const from = this.at;
    this.steps = Math.max(this.steps, totals.steps);
    this.activeSeconds = Math.max(this.activeSeconds, totals.activeSeconds);
    this.at = Math.max(this.at, totals.at);
    if (steps === 0 && activeSeconds === 0) return Promise.resolve();
    return this.sink.addActivity({ from, to: this.at, steps, activeSeconds }).then(
      () => undefined,
      () => undefined,
    );
  }

  /** Adds the last stretch and counts the walk once. Later calls do nothing. */
  finish(totals: WalkTotals): Promise<void> {
    if (this.ended) return Promise.resolve();
    const recorded = this.record(totals);
    this.ended = true;
    return recorded
      .then(() => this.sink.endWalk(this.activeSeconds, this.at))
      .then(
        () => undefined,
        () => undefined,
      );
  }
}
