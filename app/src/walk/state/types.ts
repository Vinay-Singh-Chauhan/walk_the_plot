import type { components } from '../../api/schema';

export type BeatId = components['schemas']['BeatId'];
export type BeatType = components['schemas']['BeatType'];
export type ClueKey = components['schemas']['ClueKey'];
export type Outcome = components['schemas']['Outcome'];
export type ProblemType = components['schemas']['ProblemType'];

export type WalkStatus =
  | 'READY'
  | 'PLAYING'
  | 'STOPPED'
  | 'ASKING'
  | 'LISTENING'
  | 'THINKING'
  | 'TAP_ANSWER'
  | 'PAUSED'
  | 'ENDING';

export type AnswerSource = 'voice' | 'tap';

export type AskingStage = 'QUESTION' | 'REASK' | 'CHIME';

export type PlayingKind = 'BEAT' | 'CLUE';

export type PauseReason = 'USER' | 'CALL' | 'BACKGROUND';

export type TapReason =
  | 'UNCLEAR'
  | 'NEEDS_TAP'
  | 'TIMEOUT'
  | 'MIC_DENIED'
  | 'OFFLINE';

export type RecordingStopReason =
  | 'FINISHED'
  | 'SILENCE'
  | 'MAX_DURATION'
  | 'USER_TAP'
  | 'PAUSED'
  | 'ENDED'
  | 'MIC_DENIED'
  | 'OFFLINE';

export type OpenReviewReason = 'COMPLETED' | 'STOP_COMMAND' | 'ENDED_EARLY';

export const STOP_DETECT_MS = 4000;
export const STOP_LINE_DELAY_MS = 6000;
export const RECORD_MAX_MS = 12000;
export const RECORD_SILENCE_MS = 1500;
export const SPEECH_TIMEOUT_MS = 5000;

export interface BeatRef {
  readonly id: BeatId;
  readonly type: BeatType;
  readonly next?: BeatId;
}

export interface RecordedFinding {
  readonly type: ProblemType;
  readonly confidence: number;
  readonly reportId: string;
}

export interface WalkState {
  readonly status: WalkStatus;
  readonly done: boolean;
  readonly beats: Readonly<Record<BeatId, BeatRef>>;
  readonly currentBeatId: BeatId;
  readonly completedBeats: readonly BeatId[];
  readonly acceptedBeats: readonly BeatId[];
  readonly findings: readonly RecordedFinding[];
  readonly steps: number;
  readonly walking: boolean;
  readonly online: boolean;
  readonly micDenied: boolean;
  readonly playingKind: PlayingKind | null;
  readonly activeClueKey: ClueKey | null;
  readonly askingStage: AskingStage | null;
  readonly answerSeq: number;
  readonly retriesForBeat: number;
  readonly tapReason: TapReason | null;
  readonly stopCycle: number;
  readonly stopLinePlayed: boolean;
  readonly stopLinesSpoken: number;
  readonly resumeState: Exclude<WalkStatus, 'PAUSED' | 'ENDING'> | null;
  readonly resumeAskingStage: AskingStage | null;
  readonly pauseReason: PauseReason | null;
}

export type WalkEvent =
  | { readonly type: 'START' }
  | { readonly type: 'RESUME' }
  | {
      readonly type: 'BEAT_FINISHED';
      readonly beatId: BeatId;
      readonly kind?: PlayingKind | 'REASK';
    }
  | { readonly type: 'STEPS_WALKING'; readonly steps?: number }
  | { readonly type: 'WALK_STOPPED' }
  | { readonly type: 'STOP_LINE_TIMER'; readonly stopCycle?: number }
  | { readonly type: 'CHIME_FINISHED'; readonly beatId: BeatId; readonly seq: number }
  | {
      readonly type: 'RECORDING_ENDED';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly reason: 'FINISHED' | 'SILENCE' | 'MAX_DURATION' | 'USER_TAP';
      readonly clientAnswerId: string;
    }
  | { readonly type: 'MIC_DENIED' }
  | { readonly type: 'SPEECH_TIMEOUT'; readonly beatId: BeatId; readonly seq: number }
  | {
      readonly type: 'ANSWER_RESULT';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly outcome: Outcome;
      readonly clueKey: ClueKey | null;
      readonly findings: readonly RecordedFinding[];
      readonly source: AnswerSource;
      readonly clientAnswerId?: string;
      readonly echoAudioUrl?: string | null;
    }
  | {
      readonly type: 'TAP_CHOICE';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly choice: ClueKey;
      readonly clientAnswerId: string;
    }
  | { readonly type: 'PAUSE'; readonly reason: PauseReason }
  | { readonly type: 'END'; readonly steps?: number }
  | { readonly type: 'NETWORK_CHANGED'; readonly online: boolean };

export type WalkEffect =
  | {
      readonly type: 'PLAY_AUDIO';
      readonly kind: 'BEAT' | 'CLUE' | 'FILLER' | 'REASK' | 'CHIME';
      readonly beatId: BeatId;
      readonly clueKey?: ClueKey;
      readonly echoAudioUrl?: string | null;
      readonly resume?: boolean;
    }
  | { readonly type: 'PAUSE_AUDIO'; readonly beatId: BeatId }
  | { readonly type: 'PLAY_STOP_LINE'; readonly beatId: BeatId; readonly stopCount: number }
  | {
      readonly type: 'START_RECORDING';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly maxMs: number;
      readonly silenceMs: number;
    }
  | {
      readonly type: 'STOP_RECORDING';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly reason: RecordingStopReason;
    }
  | {
      readonly type: 'SEND_ANSWER';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly source: AnswerSource;
      readonly clientAnswerId: string;
      readonly clueKey?: ClueKey;
      readonly timeoutMs?: number;
    }
  | {
      readonly type: 'SHOW_TAPS';
      readonly beatId: BeatId;
      readonly seq: number;
      readonly reason: TapReason;
    }
  | {
      readonly type: 'SAVE_PROGRESS';
      readonly beatId: BeatId;
      readonly completedBeats: readonly BeatId[];
      readonly findings: readonly RecordedFinding[];
      readonly steps: number;
      readonly ending: boolean;
      readonly reason: 'BEAT_COMPLETED' | 'ANSWER_ACCEPTED' | 'PAUSED' | 'ENDED';
    }
  | { readonly type: 'OPEN_REVIEW'; readonly reason: OpenReviewReason };

export interface WalkTransition {
  readonly state: WalkState;
  readonly effects: readonly WalkEffect[];
}

export interface CreateInitialStateInput {
  readonly beats: readonly BeatRef[];
  readonly firstBeat: BeatId;
  readonly online?: boolean;
  readonly micDenied?: boolean;
  readonly walking?: boolean;
  readonly steps?: number;
}
