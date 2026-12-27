import type { AccusationView, SuspectId } from '../../accusation/index.ts';
import type { ApiClient } from '../../api/client.ts';
import type { ClueKey, OpenReviewReason, ProblemType, TapReason, WalkStatus } from '../state/index.ts';

export interface WalkSession {
  readonly walkId: string;
  readonly token: string;
  readonly packUrl: string;
  readonly packId: string;
  readonly packVersion: number;
  /** BCP 47 tag. */
  readonly language: string;
  readonly isDemo: boolean;
}

export type AccessState = 'pending' | 'granted' | 'denied';

export interface WalkAccess {
  readonly motion: AccessState;
  readonly microphone: AccessState;
  readonly location: AccessState;
}

export interface WalkEndInfo {
  readonly reason: OpenReviewReason;
  readonly steps: number;
  readonly activeSeconds: number;
  readonly cluesCount: number;
  readonly draftsCount: number;
  /** The walker's own first heard words, for the share poster. Kept in memory only, never saved. */
  readonly quote?: string | null;
  /** Who the walker accused, if the case asked. */
  readonly suspect?: SuspectId | null;
}

export interface UseWalkOptions {
  readonly session: WalkSession;
  readonly access: WalkAccess;
  readonly resumeFromSaved?: boolean;
  /** Defaults to the shared client. */
  readonly api?: ApiClient;
  readonly onEnded: (info: WalkEndInfo) => void;
  /**
   * The page shows the accusation screen (view.accusation). Off by default: without that screen the
   * story must never wait for a pick.
   */
  readonly showsAccusation?: boolean;
}

export interface WalkClue {
  readonly key: ClueKey;
  readonly line: string;
  readonly findings: readonly ProblemType[];
  readonly transcript: string | null;
}

export interface WalkView {
  readonly phase: 'loading' | 'ready' | 'active' | 'ended' | 'error';
  readonly status: WalkStatus;
  readonly caption: string;
  /** The caption line being spoken, from 0. */
  readonly captionLine: number;
  /** 0..1 */
  readonly voiceLevel: number;
  /** Set while LISTENING. */
  readonly secondsRemaining: number | null;
  readonly walking: boolean;
  readonly cadenceSpm: number;
  readonly steps: number;
  readonly activeSeconds: number;
  /** Zero-based position in the story. */
  readonly beatIndex: number;
  readonly beatTotal: number;
  readonly cluesCount: number;
  readonly draftsCount: number;
  /** Set while a clue clip plays. */
  readonly clue: WalkClue | null;
  readonly tapReason: TapReason | null;
  /** "Kisne kiya?": the walker names a suspect before the receipt. Null outside that moment. */
  readonly accusation: AccusationView | null;
  /** Show the Walk/Stop switch. */
  readonly manualSwitch: boolean;
  readonly online: boolean;
  readonly queuedCount: number;
  readonly wakeLockActive: boolean;
  /** The Android app keeps the walk going with the screen off. */
  readonly screenOffWorks: boolean;
  readonly error: 'PACK' | 'PLAYBACK' | null;
}

export interface WalkActions {
  start(): void;
  pause(): void;
  resume(): void;
  end(): void;
  setWalking(walking: boolean): void;
  submitTap(choice: ClueKey): void;
  finishSpeaking(): void;
  useTapInstead(): void;
  continueAfterClue(): void;
  accuse(suspect: SuspectId): void;
  retry(): void;
}
