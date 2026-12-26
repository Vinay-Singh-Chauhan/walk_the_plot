// TypeScript view of contracts/content-pack.schema.json. Keep the two in step:
// a schema change updates this file in the same K2 commit.
import type { components } from './schema';

export type ClueKey = components['schemas']['ClueKey'];
export type BeatType = components['schemas']['BeatType'];
export type EvaluatorType = components['schemas']['EvaluatorType'];

export interface PackAudio {
  /** Path relative to the pack URL, for example audio/sample/b1.mp3. */
  file: string;
  caption: string;
  durationMs: number;
  /** Lowercase hex SHA-256 of the file. */
  sha256: string;
}

interface BeatBase {
  id: string;
  audio: PackAudio;
}

export interface NarrationBeat extends BeatBase {
  type: 'NARRATION';
  next: string;
}

export interface QuestionBeat extends BeatBase {
  type: 'QUESTION';
  next: string;
  /** Question text sent to the evaluator. */
  question?: string;
  /** Required in STREET packs, with all four keys and at least one clip each. */
  clues?: Partial<Record<ClueKey, PackAudio[]>>;
}

export interface EndingBeat extends BeatBase {
  type: 'ENDING';
}

export type Beat = NarrationBeat | QuestionBeat | EndingBeat;

/** A sound effect without speech. */
export interface PackSound {
  file: string;
  durationMs: number;
  sha256: string;
}

/** Clips used outside the beat graph; each list holds variants. */
export interface PackLines {
  stop?: PackAudio[];
  thinking?: PackAudio[];
  safety?: PackAudio[];
  retry?: PackAudio[];
  tapPrompt?: PackAudio[];
}

export interface PackSfx {
  chime?: PackSound;
  bell?: PackSound;
  footsteps?: PackSound;
}

export interface ContentPack {
  packId: string;
  version: number;
  title?: string;
  /** BCP 47 tag, for example hi-IN. */
  language: string;
  mode: 'STREET_STORY';
  evaluator: EvaluatorType;
  firstBeat: string;
  beats: Beat[];
  lines?: PackLines;
  sfx?: PackSfx;
}
