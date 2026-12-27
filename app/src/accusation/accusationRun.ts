import { accusationAudioUrl, type AccusationPlan, type SuspectId } from './plan.ts';

export interface AccusationView {
  readonly suspects: readonly SuspectId[];
  /** The walker's pick, once made; Tara is answering it. */
  readonly choice: SuspectId | null;
}

export interface AccusationRunOptions {
  readonly plan: AccusationPlan;
  /** The story clip the accusation comes before. */
  readonly beforeUrl: string;
  /** Plays one of Tara's lines; `done` runs when it ends or fails. */
  readonly play: (url: string, done: () => void) => void;
  readonly onChange: () => void;
  readonly setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

/** Tara's reply never holds the story longer than this, even if its audio hangs. */
export const REPLY_LIMIT_MS = 12_000;

/** With no pick by then (phone in the pocket, screen off), the story goes on. Tara's question takes up to 14 s of it. */
export const PICK_LIMIT_MS = 30_000;

type Stage = 'waiting' | 'asking' | 'replying' | 'done';

/**
 * Holds the story clip after the accusation until the walker has named a suspect and Tara has
 * answered. Pausing or stopping drops the hold; the story asks for the clip again later and the
 * accusation carries on from where it was.
 */
export class AccusationRun {
  private stage: Stage = 'waiting';
  private choice: SuspectId | null = null;
  private release: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly options: Required<AccusationRunOptions>;

  constructor(options: AccusationRunOptions) {
    this.options = {
      setTimer: (callback, ms) => setTimeout(callback, ms),
      clearTimer: (handle) => {
        clearTimeout(handle);
      },
      ...options,
    };
  }

  /** True when the clip must wait; `release` plays it later. */
  hold(url: string, release: () => void): boolean {
    if (url !== this.options.beforeUrl || this.stage === 'done') return false;
    this.release = release;
    if (this.stage === 'waiting') {
      this.stage = 'asking';
      this.options.play(accusationAudioUrl(this.options.plan, 'ask'), () => undefined);
      this.options.onChange();
    }
    if (this.stage === 'asking') this.startTimer(this.finish, PICK_LIMIT_MS);
    return true;
  }

  accuse(suspect: SuspectId): void {
    if (this.stage !== 'asking' || !this.options.plan.suspects.includes(suspect)) return;
    this.choice = suspect;
    this.stage = 'replying';
    this.options.onChange();
    this.startTimer(this.finish, REPLY_LIMIT_MS);
    this.options.play(accusationAudioUrl(this.options.plan, suspect), this.finish);
  }

  private startTimer(callback: () => void, ms: number): void {
    if (this.timer !== null) this.options.clearTimer(this.timer);
    this.timer = this.options.setTimer(callback, ms);
  }

  private readonly finish = (): void => {
    if (this.stage === 'done') return;
    if (this.timer !== null) this.options.clearTimer(this.timer);
    this.timer = null;
    this.stage = 'done';
    const release = this.release;
    this.release = null;
    this.options.onChange();
    release?.();
  };

  /** The walker's pick, for the ending; null until they make one. */
  get pick(): SuspectId | null {
    return this.choice;
  }

  view(): AccusationView | null {
    if (this.stage !== 'asking' && this.stage !== 'replying') return null;
    return { suspects: this.options.plan.suspects, choice: this.choice };
  }

  dispose(): void {
    if (this.timer !== null) this.options.clearTimer(this.timer);
    this.timer = null;
    this.release = null;
  }
}
