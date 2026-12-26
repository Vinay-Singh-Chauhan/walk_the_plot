import type { Recorder } from '../../platform/audio/index.ts';
import type { RecordOptions, RecorderPort } from '../../story/index.ts';

class MicUnavailableError extends Error {
  /** The name StoryPlayer reads as "go to taps". */
  override readonly name = 'MicDeniedError';
}

export interface AnswerRecorderOptions {
  readonly getRecorder: () => Recorder;
  /** True while the walk still wants the recording. */
  readonly isListening: () => boolean;
  /** Plays the chime; used when a paused answer starts again. */
  readonly cue: (signal: AbortSignal) => Promise<void>;
}

/**
 * StoryPlayer's RecorderPort. A stop while LISTENING keeps the audio; any other
 * stop aborts, which also closes a microphone that is still opening.
 */
export class AnswerRecorder implements RecorderPort {
  private readonly options: AnswerRecorderOptions;
  private abort: AbortController | null = null;
  private stopRequested = false;
  private cueNext = false;

  constructor(options: AnswerRecorderOptions) {
    this.options = options;
  }

  playCueBeforeNext(): void {
    this.cueNext = true;
  }

  async record(options: RecordOptions): Promise<Blob> {
    this.cancel();
    const abort = new AbortController();
    this.abort = abort;
    this.stopRequested = false;
    const { signal } = abort;
    try {
      if (this.cueNext) {
        this.cueNext = false;
        await this.options.cue(signal);
        signal.throwIfAborted();
      }
      const recorder = this.options.getRecorder();
      return await recorder.record({
        maxMs: options.maxMs,
        silenceMs: options.silenceMs,
        signal,
        onLevel: (level) => {
          options.onLevel?.(level);
          // A stop asked for while the microphone was still opening.
          if (this.stopRequested && !signal.aborted) {
            this.stopRequested = false;
            recorder.stop();
          }
        },
      });
    } catch (error: unknown) {
      if (signal.aborted) throw error;
      throw new MicUnavailableError('Recording is not available', { cause: error });
    } finally {
      if (this.abort === abort) this.abort = null;
    }
  }

  stop(): void {
    if (!this.abort) return;
    if (!this.options.isListening()) {
      this.cancel();
      return;
    }
    this.stopRequested = true;
    this.options.getRecorder().stop();
  }

  cancel(): void {
    this.abort?.abort();
    this.abort = null;
  }
}
