import {
  SPEECH_TIMEOUT_MS,
  STOP_LINE_DELAY_MS,
  createInitialState,
  next,
  type BeatRef,
  type ClueKey,
  type OpenReviewReason,
  type Outcome,
  type PauseReason,
  type RecordedFinding,
  type TapReason,
  type WalkEffect,
  type WalkEvent,
  type WalkState,
} from '../walk/state/index.ts';
import { StepDetector } from '../walk/steps/index.ts';
import { CluePicker, type RngFn } from './cluePicker.ts';
import type { ResolvedContentPack, ResolvedPackAudio } from './packLoader.ts';
import { Preloader } from './preloader.ts';
import { WakeLockManager, type WakeLockDocumentLike, type WakeLockNavigatorLike } from './wakeLock.ts';

export interface AudioPlayOptions {
  /** Playback start position in seconds. */
  readonly resumeFrom?: number;
  /** Fired once when the clip finishes naturally (never on pause/stop). */
  readonly onEnded?: () => void;
  /** Fired if playback fails. */
  readonly onError?: (error: unknown) => void;
}

export interface AudioPort {
  play(url: string, options?: AudioPlayOptions): Promise<void> | void;
  pause(): void;
  resume(): Promise<void> | void;
  stop(): void;
  preload(url: string): Promise<void>;
  getCurrentTime(): number;
}

export type RecorderEndReason = 'FINISHED' | 'SILENCE' | 'MAX_DURATION' | 'USER_TAP';

export interface RecordResult {
  readonly blob: Blob;
  readonly reason: RecorderEndReason;
}

export type RecordOutput = RecordResult | Blob;

export interface RecordOptions {
  readonly maxMs: number;
  readonly silenceMs: number;
  readonly onLevel?: (level: number) => void;
}

export interface RecorderPort {
  record(options: RecordOptions): Promise<RecordOutput>;
  stop(): void;
}

export type MotionUnsubscribe = () => void;

export interface MotionPort {
  start(onSample: (t: number, x: number, y: number, z: number) => void): MotionUnsubscribe;
}

export interface StepDetectorLike {
  push(t: number, x: number, y: number, z: number): boolean;
  isWalking(t: number): boolean;
  isStopped(t: number): boolean;
  getStepCount(): number;
}

export interface GeoFix {
  readonly lat: number;
  readonly lng: number;
  readonly accuracyM?: number;
}

export interface VoiceAnswerSubmission {
  readonly walkId: string;
  readonly audio: Blob;
  readonly clientAnswerId: string;
  readonly beatId: string;
  /** BCP 47 language tag sourced from pack.language. */
  readonly language: string;
  readonly location?: GeoFix;
  readonly signal?: AbortSignal;
}

export interface TapAnswerSubmission {
  readonly walkId: string;
  readonly clientAnswerId: string;
  readonly beatId: string;
  readonly choice: ClueKey;
  /** BCP 47 language tag sourced from pack.language. */
  readonly language: string;
  readonly location?: GeoFix;
  readonly signal?: AbortSignal;
}

export interface FinishWalkSubmission {
  readonly walkId: string;
  readonly steps: number;
  readonly activeSeconds: number;
  /** BCP 47 language tag sourced from pack.language. */
  readonly language: string;
}

export interface AnswerResponse {
  readonly outcome: Outcome;
  readonly clueKey: ClueKey | null;
  readonly findings: readonly RecordedFinding[];
  readonly transcript?: string | null;
  readonly echoAudioUrl?: string | null;
  readonly answerId?: string;
  readonly clientAnswerId?: string;
}

export interface ApiPort {
  submitVoiceAnswer(input: VoiceAnswerSubmission): Promise<AnswerResponse>;
  submitTapAnswer(input: TapAnswerSubmission): Promise<AnswerResponse>;
  finishWalk(input: FinishWalkSubmission): Promise<unknown>;
}

export interface ProgressSnapshot {
  readonly packId: string;
  readonly packVersion: number;
  readonly beatId: string;
  readonly completedBeats: readonly string[];
  readonly findings: readonly RecordedFinding[];
  readonly steps: number;
  readonly ending: boolean;
  readonly reason: 'BEAT_COMPLETED' | 'ANSWER_ACCEPTED' | 'PAUSED' | 'ENDED';
  readonly positionSeconds: number;
}

export interface QueuedTapAnswer {
  readonly walkId: string;
  readonly clientAnswerId: string;
  readonly beatId: string;
  readonly choice: ClueKey;
  readonly language: string;
  readonly location?: GeoFix;
}

export interface PersistencePort {
  saveProgress(snapshot: ProgressSnapshot): Promise<void> | void;
  enqueueTapAnswer?(answer: QueuedTapAnswer): Promise<void> | void;
}

export interface ActiveTapPrompt {
  readonly beatId: string;
  readonly seq: number;
  readonly reason: TapReason;
}

export interface PlayerSnapshot {
  readonly state: WalkState;
  readonly caption: string;
  readonly voiceLevel: number;
  readonly activeAudioUrl: string | null;
  readonly activeClueClip: ResolvedPackAudio | null;
  readonly tapPrompt: ActiveTapPrompt | null;
}

export interface StoryPlayerOptions {
  readonly pack: ResolvedContentPack;
  readonly walkId: string;
  readonly audio: AudioPort;
  readonly recorder: RecorderPort;
  readonly api: ApiPort;
  readonly motion?: MotionPort;
  readonly stepDetector?: StepDetectorLike;
  readonly persistence?: PersistencePort;
  readonly getLocation?: () => GeoFix | undefined;
  readonly online?: boolean;
  readonly micDenied?: boolean;
  readonly walking?: boolean;
  readonly initialSteps?: number;
  readonly rng?: RngFn;
  readonly now?: () => number;
  readonly createId?: () => string;
  readonly document?: WakeLockDocumentLike;
  readonly navigator?: WakeLockNavigatorLike;
  readonly wakeLock?: WakeLockManager;
  readonly preloader?: Preloader;
  readonly cluePicker?: CluePicker;
  readonly onOpenReview?: (reason: OpenReviewReason) => void;
  readonly onError?: (error: unknown) => void;
}

function defaultCreateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.floor(Math.random() * 1_000_000_000)}`;
}

function isMicDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; message?: unknown };
  const name = typeof candidate.name === 'string' ? candidate.name : '';
  const message = typeof candidate.message === 'string' ? candidate.message.toLowerCase() : '';
  return (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'MicDeniedError' ||
    message.includes('permission denied') ||
    message.includes('not allowed')
  );
}

function normalizeRecordOutput(output: RecordOutput): RecordResult {
  if (typeof Blob !== 'undefined' && output instanceof Blob) {
    return { blob: output, reason: 'FINISHED' };
  }
  const result = output as RecordResult;
  return { blob: result.blob, reason: result.reason };
}

function toBeatRefs(pack: ResolvedContentPack): BeatRef[] {
  return pack.beats.map((beat) =>
    beat.type === 'ENDING' ? { id: beat.id, type: beat.type } : { id: beat.id, type: beat.type, next: beat.next },
  );
}

/**
 * Connects the pure WalkState machine to audio playback, recording, motion,
 * API calls, wake lock, preloading, and optional offline persistence.
 */
export class StoryPlayer {
  private readonly pack: ResolvedContentPack;
  private readonly walkId: string;
  private readonly audio: AudioPort;
  private readonly recorder: RecorderPort;
  private readonly api: ApiPort;
  private readonly motion?: MotionPort;
  private readonly stepDetector: StepDetectorLike;
  private readonly persistence?: PersistencePort;
  private readonly getLocation?: () => GeoFix | undefined;
  private readonly now: () => number;
  private readonly createId: () => string;
  private readonly doc?: WakeLockDocumentLike;
  private readonly wakeLock: WakeLockManager;
  private readonly preloader: Preloader;
  private readonly cluePicker: CluePicker;
  private readonly onOpenReview?: (reason: OpenReviewReason) => void;
  private readonly onError?: (error: unknown) => void;

  private state: WalkState;
  private caption = '';
  private voiceLevel = 0;
  private activeAudioUrl: string | null = null;
  private activeMainKey: string | null = null;
  private activeClueClip: ResolvedPackAudio | null = null;
  private tapPrompt: ActiveTapPrompt | null = null;

  private readonly savedPositions = new Map<string, number>();
  private readonly recordedBlobs = new Map<string, Blob>();
  private readonly subscribers = new Set<(snapshot: PlayerSnapshot) => void>();

  private playbackToken = 0;
  private recordingToken = 0;
  private stopLineTimer: ReturnType<typeof setTimeout> | null = null;
  private speechTimer: ReturnType<typeof setTimeout> | null = null;
  private speechTimerSeq: number | null = null;
  private activeAbortController: AbortController | null = null;
  private motionUnsubscribe: MotionUnsubscribe | null = null;
  private visibilityAttached = false;
  private disposed = false;

  private activeStartedAt: number | null = null;
  private activeElapsedMs = 0;
  private finishRequested = false;

  private readonly handleVisibilityEvent = (): void => {
    this.handleVisibilityChange();
  };

  constructor(options: StoryPlayerOptions) {
    this.pack = options.pack;
    this.walkId = options.walkId;
    this.audio = options.audio;
    this.recorder = options.recorder;
    this.api = options.api;
    this.motion = options.motion;
    this.stepDetector = options.stepDetector ?? new StepDetector();
    this.persistence = options.persistence;
    this.getLocation = options.getLocation;
    this.now = options.now ?? (() => Date.now());
    this.createId = options.createId ?? defaultCreateId;
    this.doc = options.document ?? (typeof document !== 'undefined' ? (document as WakeLockDocumentLike) : undefined);
    this.wakeLock =
      options.wakeLock ??
      new WakeLockManager({
        navigator: options.navigator,
        document: this.doc,
        onError: options.onError,
      });
    this.preloader =
      options.preloader ??
      new Preloader(options.pack, (url) => options.audio.preload(url), {
        onError: (_url, error) => options.onError?.(error),
      });
    this.cluePicker = options.cluePicker ?? new CluePicker(options.rng);
    this.onOpenReview = options.onOpenReview;
    this.onError = options.onError;

    this.state = createInitialState({
      beats: toBeatRefs(options.pack),
      firstBeat: options.pack.firstBeat,
      online: options.online,
      micDenied: options.micDenied,
      walking: options.walking,
      steps: options.initialSteps,
    });
  }

  async prepare(): Promise<void> {
    await this.preloader.preloadInitial();
    await this.preloader.preloadSupport();
  }

  async start(): Promise<void> {
    if (this.disposed) return;
    this.attachVisibilityListener();
    this.attachMotionListener();
    this.markActiveStart();
    await this.wakeLock.acquire();
    this.dispatch({ type: 'START' });
  }

  async pause(reason: PauseReason = 'USER'): Promise<void> {
    this.dispatch({ type: 'PAUSE', reason });
    await this.wakeLock.release();
  }

  async resume(): Promise<void> {
    if (this.disposed) return;
    await this.wakeLock.acquire();
    this.dispatch({ type: 'RESUME' });
  }

  async end(): Promise<void> {
    this.dispatch({ type: 'END', steps: this.stepDetector.getStepCount() });
    await this.wakeLock.release();
  }

  submitTap(choice: ClueKey, clientAnswerId: string = this.createId()): void {
    this.dispatch({
      type: 'TAP_CHOICE',
      beatId: this.state.currentBeatId,
      seq: this.state.answerSeq,
      choice,
      clientAnswerId,
    });
  }

  finishRecordingEarly(): void {
    if (this.state.status === 'LISTENING') {
      try {
        this.recorder.stop();
      } catch (error: unknown) {
        this.onError?.(error);
      }
    }
  }

  setOnline(online: boolean): void {
    this.dispatch({ type: 'NETWORK_CHANGED', online });
  }

  setMicDenied(): void {
    this.dispatch({ type: 'MIC_DENIED' });
  }

  handleMotionSample(t: number, x: number, y: number, z: number): void {
    if (this.disposed || this.state.done) return;
    const stepped = this.stepDetector.push(t, x, y, z);
    if (this.stepDetector.isWalking(t)) {
      if (this.state.status === 'STOPPED' || stepped) {
        this.dispatch({ type: 'STEPS_WALKING', steps: this.stepDetector.getStepCount() });
      }
      return;
    }
    if (this.stepDetector.isStopped(t) && this.state.status === 'PLAYING') {
      this.dispatch({ type: 'WALK_STOPPED' });
    }
  }

  handleVisibilityChange(): void {
    if (!this.doc || this.doc.visibilityState !== 'hidden') return;
    if (this.state.status === 'READY' || this.state.status === 'PAUSED' || this.state.status === 'ENDING') {
      return;
    }
    this.dispatch({ type: 'PAUSE', reason: 'BACKGROUND' });
    void this.wakeLock.release();
  }

  dispatch(event: WalkEvent): void {
    if (this.disposed) return;
    const prevState = this.state;
    const transition = next(prevState, event);
    this.state = transition.state;

    this.syncTimersAndActivity(prevState, this.state);

    if (transition.effects.length > 0) {
      for (const effect of transition.effects) {
        this.runEffect(effect, prevState, this.state);
      }
    }

    this.emitSnapshot();
  }

  getState(): WalkState {
    return this.state;
  }

  getSnapshot(): PlayerSnapshot {
    return {
      state: this.state,
      caption: this.caption,
      voiceLevel: this.voiceLevel,
      activeAudioUrl: this.activeAudioUrl,
      activeClueClip: this.activeClueClip,
      tapPrompt: this.tapPrompt,
    };
  }

  subscribe(listener: (snapshot: PlayerSnapshot) => void): () => void {
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.clearStopLineTimer();
    this.clearSpeechTimer();
    this.abortInFlightRequest();
    this.detachVisibilityListener();
    this.detachMotionListener();
    this.playbackToken += 1;
    this.recordingToken += 1;
    this.recordedBlobs.clear();
    try {
      this.audio.stop();
    } catch (error: unknown) {
      this.onError?.(error);
    }
    try {
      this.recorder.stop();
    } catch (error: unknown) {
      this.onError?.(error);
    }
    await this.wakeLock.dispose();
    this.subscribers.clear();
  }

  private runEffect(effect: WalkEffect, prevState: WalkState, nextState: WalkState): void {
    switch (effect.type) {
      case 'PLAY_AUDIO':
        this.runPlayAudio(effect, nextState);
        return;
      case 'PAUSE_AUDIO':
        this.runPauseAudio(effect.beatId, prevState);
        return;
      case 'PLAY_STOP_LINE':
        this.runPlayStopLine();
        return;
      case 'START_RECORDING':
        this.runStartRecording(effect.beatId, effect.seq, effect.maxMs, effect.silenceMs);
        return;
      case 'STOP_RECORDING':
        this.runStopRecording(effect.reason);
        return;
      case 'SEND_ANSWER':
        this.runSendAnswer(effect, nextState);
        return;
      case 'SHOW_TAPS':
        this.runShowTaps(effect.beatId, effect.seq, effect.reason);
        return;
      case 'SAVE_PROGRESS':
        this.runSaveProgress(effect, prevState);
        return;
      case 'OPEN_REVIEW':
        this.runOpenReview(effect.reason);
        return;
    }
  }

  private runPlayAudio(effect: Extract<WalkEffect, { type: 'PLAY_AUDIO' }>, state: WalkState): void {
    this.tapPrompt = null;

    if (effect.kind === 'BEAT') {
      const beat = this.pack.beatsById[effect.beatId];
      if (!beat) return;
      const key = `${beat.id}:BEAT`;
      const resumeFrom = effect.resume ? (this.savedPositions.get(key) ?? 0) : 0;
      if (!effect.resume) {
        this.savedPositions.set(key, 0);
      }
      this.activeClueClip = null;
      this.activeMainKey = key;
      this.caption = beat.audio.caption;
      this.activeAudioUrl = beat.audio.url;
      void this.preloader.preloadAhead(beat.id);
      this.playWithGuard(beat.audio.url, resumeFrom, () => {
        this.dispatch({ type: 'BEAT_FINISHED', beatId: beat.id, kind: 'BEAT' });
      });
      return;
    }

    if (effect.kind === 'CLUE') {
      const beat = this.pack.beatsById[effect.beatId];
      if (!beat || beat.type !== 'QUESTION' || !effect.clueKey) return;
      const key = `${beat.id}:CLUE`;
      const clip =
        effect.resume && this.activeClueClip
          ? this.activeClueClip
          : this.cluePicker.pickClue(beat.id, beat.clues, effect.clueKey);
      if (!clip) {
        this.dispatch({ type: 'BEAT_FINISHED', beatId: beat.id, kind: 'CLUE' });
        return;
      }
      const resumeFrom = effect.resume ? (this.savedPositions.get(key) ?? 0) : 0;
      if (!effect.resume) {
        this.savedPositions.set(key, 0);
      }
      // Never block clue playback waiting on echoAudioUrl.
      this.activeClueClip = clip;
      this.activeMainKey = key;
      this.caption = clip.caption;
      this.activeAudioUrl = clip.url;
      void this.preloader.preloadAhead(beat.id);
      this.playWithGuard(clip.url, resumeFrom, () => {
        this.dispatch({ type: 'BEAT_FINISHED', beatId: beat.id, kind: 'CLUE' });
      });
      return;
    }

    if (effect.kind === 'REASK') {
      const beat = this.pack.beatsById[effect.beatId];
      const retryClip = this.cluePicker.pickLine(this.pack.lines, 'retry') ?? beat?.audio;
      if (!retryClip) {
        this.dispatch({ type: 'BEAT_FINISHED', beatId: effect.beatId, kind: 'REASK' });
        return;
      }
      this.activeMainKey = null;
      this.caption = retryClip.caption;
      this.activeAudioUrl = retryClip.url;
      this.playWithGuard(retryClip.url, 0, () => {
        this.dispatch({ type: 'BEAT_FINISHED', beatId: effect.beatId, kind: 'REASK' });
      });
      return;
    }

    if (effect.kind === 'CHIME') {
      const chime = this.pack.sfx?.chime;
      const seq = state.answerSeq;
      if (!chime) {
        this.dispatch({ type: 'CHIME_FINISHED', beatId: effect.beatId, seq });
        return;
      }
      this.activeMainKey = null;
      this.activeAudioUrl = chime.url;
      this.playWithGuard(chime.url, 0, () => {
        this.dispatch({ type: 'CHIME_FINISHED', beatId: effect.beatId, seq });
      });
      return;
    }

    if (effect.kind === 'FILLER') {
      const filler = this.cluePicker.pickLine(this.pack.lines, 'thinking');
      if (!filler) return;
      this.activeMainKey = null;
      this.caption = filler.caption;
      this.activeAudioUrl = filler.url;
      this.playWithGuard(filler.url, 0, undefined);
    }
  }

  private runPauseAudio(beatId: string, prevState: WalkState): void {
    if (prevState.status === 'PLAYING') {
      const kind = prevState.playingKind ?? 'BEAT';
      const key = `${beatId}:${kind}`;
      if (this.activeMainKey === key) {
        const position = this.safeGetCurrentTime();
        this.savedPositions.set(key, position);
      }
    }
    this.playbackToken += 1;
    try {
      this.audio.pause();
    } catch (error: unknown) {
      this.onError?.(error);
    }
  }

  private runPlayStopLine(): void {
    const line = this.cluePicker.pickLine(this.pack.lines, 'stop');
    if (!line) return;
    // Preserve activeMainKey's saved position; do not overwrite it with the stop line time.
    this.activeMainKey = null;
    this.caption = line.caption;
    this.activeAudioUrl = line.url;
    this.playWithGuard(line.url, 0, undefined);
  }

  private runStartRecording(beatId: string, seq: number, maxMs: number, silenceMs: number): void {
    this.recordingToken += 1;
    const token = this.recordingToken;
    this.voiceLevel = 0;

    const handleRecordError = (error: unknown): void => {
      if (token !== this.recordingToken || this.disposed) return;
      this.voiceLevel = 0;
      if (isMicDeniedError(error)) {
        this.dispatch({ type: 'MIC_DENIED' });
        return;
      }
      this.onError?.(error);
    };

    let recordPromise: Promise<RecordOutput>;
    try {
      recordPromise = this.recorder.record({
        maxMs,
        silenceMs,
        onLevel: (level) => {
          if (token !== this.recordingToken || this.disposed) return;
          this.voiceLevel = level;
          this.emitSnapshot();
        },
      });
    } catch (error: unknown) {
      handleRecordError(error);
      return;
    }

    Promise.resolve(recordPromise)
      .then((output) => {
        if (token !== this.recordingToken || this.disposed) return;
        const { blob, reason } = normalizeRecordOutput(output);
        this.recordedBlobs.set(`${beatId}:${seq}`, blob);
        this.voiceLevel = 0;
        this.dispatch({
          type: 'RECORDING_ENDED',
          beatId,
          seq,
          reason,
          clientAnswerId: this.createId(),
        });
      })
      .catch(handleRecordError);
  }

  private runStopRecording(
    reason: 'FINISHED' | 'SILENCE' | 'MAX_DURATION' | 'USER_TAP' | 'PAUSED' | 'ENDED' | 'MIC_DENIED' | 'OFFLINE',
  ): void {
    if (reason === 'PAUSED' || reason === 'ENDED' || reason === 'MIC_DENIED' || reason === 'OFFLINE') {
      this.recordingToken += 1;
    }
    this.voiceLevel = 0;
    try {
      this.recorder.stop();
    } catch (error: unknown) {
      this.onError?.(error);
    }
  }

  private runSendAnswer(effect: Extract<WalkEffect, { type: 'SEND_ANSWER' }>, state: WalkState): void {
    if (effect.source === 'tap') {
      this.clearSpeechTimer();
      this.abortInFlightRequest();
      if (!effect.clueKey) return;

      const payload: QueuedTapAnswer = {
        walkId: this.walkId,
        clientAnswerId: effect.clientAnswerId,
        beatId: effect.beatId,
        choice: effect.clueKey,
        language: this.pack.language,
        location: this.getLocation?.(),
      };

      if (!state.online && this.persistence?.enqueueTapAnswer) {
        void Promise.resolve(this.persistence.enqueueTapAnswer(payload)).catch((error: unknown) => {
          this.onError?.(error);
        });
        return;
      }

      void this.api
        .submitTapAnswer({
          walkId: payload.walkId,
          clientAnswerId: payload.clientAnswerId,
          beatId: payload.beatId,
          choice: payload.choice,
          language: payload.language,
          location: payload.location,
        })
        .catch((error: unknown) => {
          this.onError?.(error);
          if (this.persistence?.enqueueTapAnswer) {
            void Promise.resolve(this.persistence.enqueueTapAnswer(payload)).catch((queueError: unknown) => {
              this.onError?.(queueError);
            });
          }
        });
      return;
    }

    const blobKey = `${effect.beatId}:${effect.seq}`;
    const blob = this.recordedBlobs.get(blobKey);
    this.recordedBlobs.delete(blobKey);
    if (!blob) {
      this.dispatch({
        type: 'ANSWER_RESULT',
        beatId: effect.beatId,
        seq: effect.seq,
        outcome: 'NEEDS_TAP',
        clueKey: null,
        findings: [],
        source: 'voice',
        clientAnswerId: effect.clientAnswerId,
      });
      return;
    }

    this.clearSpeechTimer();
    this.abortInFlightRequest();

    const controller = new AbortController();
    this.activeAbortController = controller;
    this.speechTimerSeq = effect.seq;
    const timeoutMs = effect.timeoutMs ?? SPEECH_TIMEOUT_MS;

    this.speechTimer = setTimeout(() => {
      if (this.speechTimerSeq !== effect.seq || this.disposed) return;
      this.speechTimer = null;
      this.speechTimerSeq = null;
      if (this.activeAbortController === controller) {
        controller.abort();
        this.activeAbortController = null;
      }
      this.dispatch({ type: 'SPEECH_TIMEOUT', beatId: effect.beatId, seq: effect.seq });
    }, timeoutMs);

    void this.api
      .submitVoiceAnswer({
        walkId: this.walkId,
        audio: blob,
        clientAnswerId: effect.clientAnswerId,
        beatId: effect.beatId,
        language: this.pack.language,
        location: this.getLocation?.(),
        signal: controller.signal,
      })
      .then((response) => {
        if (this.speechTimerSeq === effect.seq) {
          this.clearSpeechTimer();
        }
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
        if (this.disposed) return;
        this.dispatch({
          type: 'ANSWER_RESULT',
          beatId: effect.beatId,
          seq: effect.seq,
          outcome: response.outcome,
          clueKey: response.clueKey,
          findings: response.findings,
          source: 'voice',
          clientAnswerId: effect.clientAnswerId,
          echoAudioUrl: response.echoAudioUrl ?? null,
        });
      })
      .catch((error: unknown) => {
        if (this.speechTimerSeq === effect.seq) {
          this.clearSpeechTimer();
        }
        if (this.activeAbortController === controller) {
          this.activeAbortController = null;
        }
        if (controller.signal.aborted || this.disposed) {
          return;
        }
        this.onError?.(error);
        this.dispatch({
          type: 'ANSWER_RESULT',
          beatId: effect.beatId,
          seq: effect.seq,
          outcome: 'NEEDS_TAP',
          clueKey: null,
          findings: [],
          source: 'voice',
          clientAnswerId: effect.clientAnswerId,
        });
      });
  }

  private runShowTaps(beatId: string, seq: number, reason: TapReason): void {
    this.tapPrompt = { beatId, seq, reason };
    const line = this.cluePicker.pickLine(this.pack.lines, 'tapPrompt');
    if (line) {
      this.activeMainKey = null;
      this.caption = line.caption;
      this.activeAudioUrl = line.url;
      this.playWithGuard(line.url, 0, undefined);
    }
  }

  private runSaveProgress(effect: Extract<WalkEffect, { type: 'SAVE_PROGRESS' }>, prevState: WalkState): void {
    if (!this.persistence) return;
    const positionKey = `${effect.beatId}:${prevState.playingKind ?? 'BEAT'}`;
    const positionSeconds = this.savedPositions.get(positionKey) ?? 0;

    void Promise.resolve(
      this.persistence.saveProgress({
        packId: this.pack.packId,
        packVersion: this.pack.version,
        beatId: effect.beatId,
        completedBeats: effect.completedBeats,
        findings: effect.findings,
        steps: effect.steps,
        ending: effect.ending,
        reason: effect.reason,
        positionSeconds,
      }),
    ).catch((error: unknown) => {
      this.onError?.(error);
    });
  }

  private runOpenReview(reason: OpenReviewReason): void {
    this.clearStopLineTimer();
    this.clearSpeechTimer();
    this.abortInFlightRequest();
    this.detachMotionListener();
    this.detachVisibilityListener();
    this.playbackToken += 1;
    this.recordingToken += 1;
    this.markActiveStop();
    try {
      this.audio.stop();
    } catch (error: unknown) {
      this.onError?.(error);
    }
    void this.wakeLock.release();

    if (!this.finishRequested) {
      this.finishRequested = true;
      void this.api
        .finishWalk({
          walkId: this.walkId,
          steps: this.state.steps,
          activeSeconds: this.getActiveSeconds(),
          language: this.pack.language,
        })
        .catch((error: unknown) => {
          this.onError?.(error);
        });
    }

    this.onOpenReview?.(reason);
  }

  private playWithGuard(url: string, resumeFrom: number, onComplete: (() => void) | undefined): void {
    this.playbackToken += 1;
    const token = this.playbackToken;
    const options: AudioPlayOptions = {
      ...(resumeFrom > 0 ? { resumeFrom } : {}),
      onEnded: () => {
        if (token !== this.playbackToken || this.disposed) return;
        onComplete?.();
      },
      onError: (error) => {
        if (token !== this.playbackToken || this.disposed) return;
        this.onError?.(error);
      },
    };
    try {
      const result = this.audio.play(url, options);
      if (result && typeof result.catch === 'function') {
        void result.catch((error: unknown) => {
          if (token !== this.playbackToken || this.disposed) return;
          this.onError?.(error);
        });
      }
    } catch (error: unknown) {
      this.onError?.(error);
    }
  }

  private syncTimersAndActivity(prevState: WalkState, nextState: WalkState): void {
    if (nextState.status === 'STOPPED' && prevState.status !== 'STOPPED') {
      this.clearStopLineTimer();
      const cycle = nextState.stopCycle;
      this.stopLineTimer = setTimeout(() => {
        this.stopLineTimer = null;
        if (this.disposed) return;
        this.dispatch({ type: 'STOP_LINE_TIMER', stopCycle: cycle });
      }, STOP_LINE_DELAY_MS);
    } else if (nextState.status !== 'STOPPED' && prevState.status === 'STOPPED') {
      this.clearStopLineTimer();
    }

    if (nextState.status === 'THINKING' && prevState.status !== 'THINKING') {
      // Speech timer is managed in runSendAnswer.
    } else if (prevState.status === 'THINKING' && nextState.status !== 'THINKING') {
      this.clearSpeechTimer();
      this.abortInFlightRequest();
    }

    if (nextState.status === 'PAUSED' || nextState.status === 'STOPPED' || nextState.status === 'ENDING') {
      this.markActiveStop();
    } else if (nextState.status === 'PLAYING' || nextState.status === 'ASKING' || nextState.status === 'LISTENING') {
      this.markActiveStart();
    }
  }

  private markActiveStart(): void {
    if (this.activeStartedAt === null) {
      this.activeStartedAt = this.now();
    }
  }

  private markActiveStop(): void {
    if (this.activeStartedAt !== null) {
      this.activeElapsedMs += Math.max(0, this.now() - this.activeStartedAt);
      this.activeStartedAt = null;
    }
  }

  private getActiveSeconds(): number {
    const runningMs = this.activeStartedAt !== null ? Math.max(0, this.now() - this.activeStartedAt) : 0;
    return Math.floor((this.activeElapsedMs + runningMs) / 1000);
  }

  private safeGetCurrentTime(): number {
    try {
      const value = this.audio.getCurrentTime();
      return Number.isFinite(value) && value >= 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  private clearStopLineTimer(): void {
    if (this.stopLineTimer !== null) {
      clearTimeout(this.stopLineTimer);
      this.stopLineTimer = null;
    }
  }

  private clearSpeechTimer(): void {
    if (this.speechTimer !== null) {
      clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    this.speechTimerSeq = null;
  }

  private abortInFlightRequest(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
  }

  private attachMotionListener(): void {
    if (!this.motion || this.motionUnsubscribe) return;
    this.motionUnsubscribe = this.motion.start((t, x, y, z) => {
      this.handleMotionSample(t, x, y, z);
    });
  }

  private detachMotionListener(): void {
    if (!this.motionUnsubscribe) return;
    this.motionUnsubscribe();
    this.motionUnsubscribe = null;
  }

  private attachVisibilityListener(): void {
    if (this.visibilityAttached || !this.doc) return;
    this.doc.addEventListener('visibilitychange', this.handleVisibilityEvent);
    this.visibilityAttached = true;
  }

  private detachVisibilityListener(): void {
    if (!this.visibilityAttached || !this.doc) return;
    this.doc.removeEventListener('visibilitychange', this.handleVisibilityEvent);
    this.visibilityAttached = false;
  }

  private emitSnapshot(): void {
    if (this.subscribers.size === 0) return;
    const snapshot = this.getSnapshot();
    for (const listener of this.subscribers) {
      listener(snapshot);
    }
  }
}
