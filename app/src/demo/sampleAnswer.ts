import type { Recorder } from '../platform/audio/types.ts';
import { DemoRecorder, createSyntheticWavBlob } from './demoRecorder.ts';

export const SAMPLE_ANSWER_URL = '/samples/sample-answer.mp3';
/** The clip runs 3.58 s. */
const SAMPLE_ANSWER_MS = 3700;

interface SamplePlayer {
  play(): Promise<void>;
  pause(): void;
  currentTime: number;
}

export interface SampleAnswerOptions {
  readonly load?: () => Promise<Blob>;
  readonly createPlayer?: () => SamplePlayer;
}

async function loadSample(): Promise<Blob> {
  const res = await fetch(SAMPLE_ANSWER_URL);
  const blob = await res.blob();
  // A missing file can come back as index.html with status 200.
  if (!res.ok || !blob.type.startsWith('audio/')) throw new Error('Sample answer is missing');
  return blob;
}

function createSamplePlayer(): SamplePlayer {
  const audio = new Audio(SAMPLE_ANSWER_URL);
  audio.preload = 'auto';
  return audio;
}

/** Desk demo: a recorded sentence answers Tara out loud, with no microphone. */
export class SampleAnswerRecorder implements Recorder {
  private clip: Blob | null = null;
  private readonly player: SamplePlayer;
  private readonly recorder = new DemoRecorder({
    durationMs: SAMPLE_ANSWER_MS,
    createBlob: () => this.clip ?? createSyntheticWavBlob(),
  });

  constructor({ load = loadSample, createPlayer = createSamplePlayer }: SampleAnswerOptions = {}) {
    this.player = createPlayer();
    load().then(
      (clip) => {
        this.clip = clip;
      },
      // Without the clip the server cannot hear an answer, and the walk moves on to the taps.
      () => undefined,
    );
  }

  record(options: Parameters<Recorder['record']>[0]): Promise<Blob> {
    this.player.currentTime = 0;
    void this.player.play().catch(() => undefined);
    return this.recorder.record(options).finally(() => this.player.pause());
  }

  stop(): void {
    this.recorder.stop();
  }
}
