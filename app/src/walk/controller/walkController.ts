import { WalkTracker } from '../../activity/index.ts';
import {
  AccusationRun,
  accusationAudioUrl,
  accusationFor,
  type AccusationView,
  type SuspectId,
} from '../../accusation/index.ts';
import type { ContentPack } from '../../api/contentPack.ts';
import { DEFAULT_DEMO_STREET } from '../../demo/index.ts';
import {
  WALK_EXPIRY_MS,
  makePackKey,
  clearFinishOwed,
  markWalkEnded,
  saveProgress,
  type SavedWalkProgress,
} from '../../offline/index.ts';
import {
  StoryPlayer,
  type ApiPort,
  type GeoFix,
  type PersistencePort,
  type PlayerSnapshot,
  type ProgressSnapshot,
  type QueuedTapAnswer,
  type ResolvedContentPack,
} from '../../story/index.ts';
import {
  RECORD_MAX_MS,
  type ClueKey,
  type OpenReviewReason,
  type ProblemType,
  type RecordedFinding,
  type WalkState,
  type WalkStatus,
} from '../state/index.ts';
import { AnswerLocator } from './answerLocator.ts';
import { AnswerRecorder } from './answerRecorder.ts';
import { AnswerSync } from './answerSync.ts';
import { EchoLines } from './echoLines.ts';
import type { SwitchMotion, WalkAudio, WalkPorts, WalkRecorder } from './ports.ts';
import { StoryAudio } from './storyAudio.ts';
import { storyOrder, toStoryPack } from './storyPack.ts';
import { settleWithin, withDeadline } from './timing.ts';
import type { UseWalkOptions, WalkAccess, WalkActions, WalkClue, WalkEndInfo, WalkView } from './types.ts';
import { WalkDetector } from './walkDetector.ts';

const PACK_TIMEOUT_MS = 15_000;
const PREPARE_LIMIT_MS = 12_000;
/** A spoken answer has 5 seconds in all, so it cannot wait long for a position. */
const VOICE_FIX_WAIT_MS = 1000;
const TAP_FIX_WAIT_MS = 3000;
/** Lets review open with every draft on the server, without holding the ending back. */
const ENDING_SYNC_LIMIT_MS = 2000;
const TICK_MS = 250;
const QUOTE_MAX = 120;

const NO_FINDINGS: readonly ProblemType[] = [];
const IDLE_STATUSES: ReadonlySet<WalkStatus> = new Set(['READY', 'PAUSED', 'STOPPED', 'ENDING']);

const DEMO_FIX: GeoFix = {
  lat: DEFAULT_DEMO_STREET.lat,
  lng: DEFAULT_DEMO_STREET.lng,
  accuracyM: DEFAULT_DEMO_STREET.accuracyM,
};

export const INITIAL_VIEW: WalkView = {
  phase: 'loading',
  status: 'READY',
  caption: '',
  captionLine: 0,
  voiceLevel: 0,
  secondsRemaining: null,
  walking: false,
  cadenceSpm: 0,
  steps: 0,
  activeSeconds: 0,
  beatIndex: 0,
  beatTotal: 0,
  cluesCount: 0,
  draftsCount: 0,
  clue: null,
  tapReason: null,
  accusation: null,
  manualSwitch: false,
  online: true,
  queuedCount: 0,
  wakeLockActive: false,
  screenOffWorks: false,
  error: null,
};

export type WalkControllerOptions = Omit<UseWalkOptions, 'api'>;

interface AnswerNote {
  readonly findings: readonly ProblemType[];
  readonly transcript: string | null;
}

/** What a saved walk already holds; empty for a new one. */
interface Restored {
  readonly startBeatId: string | null;
  readonly steps: number;
  readonly completedBeats: readonly string[];
  readonly acceptedBeats: readonly string[];
  readonly findings: readonly RecordedFinding[];
  readonly queuedDrafts: number;
}

const NOTHING_RESTORED: Restored = {
  startBeatId: null,
  steps: 0,
  completedBeats: [],
  acceptedBeats: [],
  findings: [],
  queuedDrafts: 0,
};

interface Story {
  readonly player: StoryPlayer;
  readonly audio: StoryAudio;
  readonly recorder: AnswerRecorder;
  readonly detector: WalkDetector;
  readonly order: readonly string[];
}

function union<T>(first: readonly T[], second: readonly T[]): readonly T[] {
  return [...new Set([...first, ...second])];
}

function sameClue(a: WalkClue | null, b: WalkClue | null): boolean {
  if (a === null || b === null) return a === b;
  return a.key === b.key && a.line === b.line && a.findings === b.findings && a.transcript === b.transcript;
}

function sameAccusation(a: AccusationView | null, b: AccusationView | null): boolean {
  if (a === null || b === null) return a === b;
  return a.choice === b.choice && a.suspects === b.suspects;
}

function sameView(a: WalkView, b: WalkView): boolean {
  const keys = Object.keys(a) as (keyof WalkView)[];
  return keys.every((key) =>
    key === 'clue'
      ? sameClue(a.clue, b.clue)
      : key === 'accusation'
        ? sameAccusation(a.accusation, b.accusation)
        : Object.is(a[key], b[key]),
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'RecordingAbortedError');
}

/** Runs one walk from pack download to review: wires StoryPlayer to its ports and derives the view. */
export class WalkController implements WalkActions {
  private readonly options: WalkControllerOptions;
  private readonly ports: WalkPorts;
  private readonly walkAudio: WalkAudio;
  private readonly locator: AnswerLocator | null;
  private readonly sync: AnswerSync;
  private readonly wakeLock: ReturnType<WalkPorts['createWakeLock']>;
  private readonly unsubscribeNetwork: () => void;
  private readonly unsubscribeCalls: () => void;
  private readonly teardown = new AbortController();
  private readonly listeners = new Set<() => void>();
  private readonly notes = new Map<string, AnswerNote>();
  private readonly echo: EchoLines;
  private accusation: AccusationRun | null = null;
  private accusationBefore: string | null = null;
  private readonly tapDrafts = new Set<string>();

  private access: WalkAccess;
  private view: WalkView = INITIAL_VIEW;
  private phase: WalkView['phase'] = 'loading';
  private error: WalkView['error'] = null;
  private restored: Restored = NOTHING_RESTORED;
  private rawPack: ContentPack | null = null;
  private story: Story | null = null;
  private micRecorder: WalkRecorder | null = null;
  private motionSwitch: SwitchMotion | null = null;
  private startRequested = false;
  private begun = false;
  private lastStatus: WalkStatus = 'READY';
  private listeningUntil = 0;
  private queuedCount = 0;
  private tapFindings: readonly RecordedFinding[] = [];
  private activeMs = 0;
  private activeSince: number | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private tracker: WalkTracker | null = null;

  constructor(options: WalkControllerOptions, ports: WalkPorts) {
    this.options = options;
    this.ports = ports;
    this.access = options.access;
    this.walkAudio = ports.createAudio();
    this.wakeLock = ports.createWakeLock();
    this.locator = options.session.isDemo ? null : new AnswerLocator(ports.readFix);
    this.echo = new EchoLines({
      fetchEcho: (answerId, signal) =>
        typeof ports.api.getEchoAudio === 'function'
          ? ports.api.getEchoAudio(options.session.walkId, options.session.token, answerId, { signal })
          : Promise.resolve(null),
    });
    this.sync = new AnswerSync({
      api: ports.api,
      store: ports.store,
      network: ports.network,
      walkId: options.session.walkId,
      token: options.session.token,
      onError: this.report,
      onFinishSettled: () => {
        // After any save still running, which would otherwise mark the finish as owed again.
        this.saving = this.saving.then(() => clearFinishOwed(ports.store, options.session.walkId)).catch(this.report);
      },
      onQueueChange: (count) => {
        this.queuedCount = count;
        this.refresh();
      },
      onTapSaved: (result) => {
        this.tapFindings = [...this.tapFindings, ...result.findings];
      },
    });
    this.unsubscribeNetwork = ports.network.subscribe((online) => {
      this.story?.player.setOnline(online);
      if (online) this.story?.audio.retry();
      this.refresh();
    });
    this.unsubscribeCalls = ports.onPhoneCall?.(this.pauseForCall) ?? (() => undefined);
    this.view = this.buildView();
  }

  // ---------- Reading ----------

  getView = (): WalkView => this.view;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  // ---------- Lifecycle ----------

  async load(): Promise<void> {
    if (this.disposed || this.story) return;
    this.phase = 'loading';
    this.error = null;
    this.refresh();
    try {
      const saved = this.options.resumeFromSaved ? await this.readSaved() : null;
      this.rawPack = await this.readPack(saved);
      if (this.isOver()) return;
      const pack = toStoryPack(this.rawPack, this.options.session.packUrl);
      if (saved) this.restored = await this.restore(saved, pack);
      if (this.isOver()) return;
      this.story = this.buildStory(pack);
      await settleWithin(this.story.player.prepare(), PREPARE_LIMIT_MS);
      if (this.isOver()) return;
      this.phase = 'ready';
      if (this.startRequested) this.begin();
    } catch (error: unknown) {
      if (this.isOver()) return;
      this.report(error);
      this.phase = 'error';
      this.error = 'PACK';
      this.startRequested = false;
    }
    this.refresh();
  }

  /** Permissions count until the walk starts; losing the microphone counts at any time. */
  setAccess(access: WalkAccess): void {
    this.access = access;
    if (this.begun && this.micDenied) this.story?.player.setMicDenied();
    this.refresh();
  }

  dispose(): void {
    if (this.disposed) return;
    this.teardown.abort();
    this.stopTicker();
    this.listeners.clear();
    this.unsubscribeNetwork();
    this.unsubscribeCalls();
    this.sync.close();
    this.story?.recorder.cancel();
    void this.story?.player.dispose();
    void this.wakeLock.dispose();
    this.micRecorder?.dispose?.();
    this.motionSwitch?.dispose();
    this.walkAudio.dispose();
    this.echo.dispose();
    this.accusation?.dispose();
  }

  // ---------- Actions ----------

  start = (): void => {
    if (this.disposed || this.begun || (this.phase !== 'ready' && this.phase !== 'loading')) return;
    this.unlockAudio();
    if (this.phase === 'ready') this.begin();
    else this.startRequested = true;
  };

  pause = (): void => {
    if (this.phase !== 'active' || !this.story || this.story.player.getState().status === 'READY') return;
    void this.story.player.pause('USER').then(this.refresh);
  };

  resume = (): void => {
    const { story } = this;
    if (this.phase !== 'active' || !story) return;
    const state = story.player.getState();
    if (state.status !== 'PAUSED') return;
    this.unlockAudio();
    if (state.resumeState === 'LISTENING') story.recorder.playCueBeforeNext();
    void story.player.resume().then(() => {
      // Pausing dropped the request this state was waiting for.
      if (story.player.getState().status === 'THINKING') this.openTaps(story);
      this.refresh();
    });
  };

  end = (): void => {
    if (this.disposed || this.phase === 'ended') return;
    if (this.story && this.phase !== 'loading') {
      void this.story.player.end();
      return;
    }
    void this.sync.finish(this.finishBody());
    this.finishWalk('ENDED_EARLY');
  };

  setWalking = (walking: boolean): void => {
    this.motionSwitch?.setWalking(walking);
    this.refresh();
  };

  submitTap = (choice: ClueKey): void => {
    const player = this.story?.player;
    if (!player || this.phase !== 'active') return;
    const { currentBeatId, acceptedBeats } = player.getState();
    if (acceptedBeats.includes(currentBeatId)) return;
    const earlier = this.notes.get(currentBeatId);
    this.notes.set(currentBeatId, { findings: choice === 'CLEAR' ? NO_FINDINGS : [choice], transcript: null });
    if (choice !== 'CLEAR') this.tapDrafts.add(currentBeatId);
    player.submitTap(choice);
    if (!player.getState().acceptedBeats.includes(currentBeatId)) {
      this.tapDrafts.delete(currentBeatId);
      if (earlier) this.notes.set(currentBeatId, earlier);
      else this.notes.delete(currentBeatId);
    }
    this.refresh();
  };

  finishSpeaking = (): void => {
    this.story?.player.finishRecordingEarly();
  };

  useTapInstead = (): void => {
    if (this.story) this.openTaps(this.story);
  };

  accuse = (suspect: SuspectId): void => {
    const player = this.story?.player;
    const run = this.accusation;
    if (!player || !run?.view() || run.view()?.choice) return;
    run.accuse(suspect);
    // Standing still to choose is natural: Tara answers, and the story goes on from here.
    if (player.getState().status === 'STOPPED') {
      this.motionSwitch?.setWalking(true);
      player.dispatch({ type: 'STEPS_WALKING' });
    }
  };

  continueAfterClue = (): void => {
    const player = this.story?.player;
    if (!player) return;
    const { status, playingKind, currentBeatId } = player.getState();
    if (playingKind !== 'CLUE' || (status !== 'PLAYING' && status !== 'STOPPED')) return;
    if (status === 'STOPPED') {
      this.motionSwitch?.setWalking(true);
      player.dispatch({ type: 'STEPS_WALKING' });
    }
    player.dispatch({ type: 'BEAT_FINISHED', beatId: currentBeatId, kind: 'CLUE' });
  };

  retry = (): void => {
    if (this.error === 'PACK') {
      void this.load();
      return;
    }
    this.unlockAudio();
    this.story?.audio.retry();
  };

  // ---------- Setup ----------

  private get disposed(): boolean {
    return this.teardown.signal.aborted;
  }

  /** Read after an await: the walk may have been closed or ended meanwhile. */
  private isOver(): boolean {
    return this.disposed || this.phase === 'ended';
  }

  private get isDemo(): boolean {
    return this.options.session.isDemo;
  }

  private get micDenied(): boolean {
    return !this.isDemo && this.access.microphone === 'denied';
  }

  private get manualSwitch(): boolean {
    return this.begun ? this.motionSwitch !== null : this.isDemo || this.access.motion !== 'granted';
  }

  private async readSaved(): Promise<SavedWalkProgress | null> {
    try {
      const saved = await this.ports.store.getWalk(this.options.session.walkId);
      if (!saved || saved.ended || this.ports.now() - saved.savedAt > WALK_EXPIRY_MS) return null;
      return saved;
    } catch (error: unknown) {
      this.report(error);
      return null;
    }
  }

  private async readPinnedPack(packId: string, version: number): Promise<ContentPack | null> {
    try {
      return (await this.ports.store.getPack(makePackKey(packId, version)))?.pack ?? null;
    } catch (error: unknown) {
      this.report(error);
      return null;
    }
  }

  private async readPack(saved: SavedWalkProgress | null): Promise<ContentPack> {
    const { packUrl, packId, packVersion } = this.options.session;
    if (saved) {
      const pinned = await this.readPinnedPack(saved.packId, saved.packVersion);
      if (pinned) return pinned;
    }
    try {
      return await withDeadline(
        PACK_TIMEOUT_MS,
        (signal) => this.ports.fetchPack(packUrl, signal),
        this.teardown.signal,
      );
    } catch (error: unknown) {
      const pinned = await this.readPinnedPack(packId, packVersion);
      if (pinned) return pinned;
      throw error;
    }
  }

  private async restore(saved: SavedWalkProgress, pack: ResolvedContentPack): Promise<Restored> {
    if (saved.packId !== pack.packId || saved.packVersion !== pack.version) return NOTHING_RESTORED;
    const beat = pack.beatsById[saved.currentBeatId];
    if (!beat) return NOTHING_RESTORED;
    // The server keeps the first answer, so an answered question is not asked again.
    const answered = beat.type === 'QUESTION' && saved.acceptedBeats.includes(beat.id);
    let queuedDrafts = 0;
    try {
      const taps = await this.ports.store.listPendingTaps(saved.walkId);
      queuedDrafts = taps.filter((tap) => tap.clueKey !== 'CLEAR').length;
      this.queuedCount = taps.length;
      if (taps.length > 0) void this.sync.flush();
    } catch (error: unknown) {
      this.report(error);
    }
    this.activeMs = (saved.activeSeconds ?? 0) * 1000;
    return {
      startBeatId: answered ? beat.next : beat.id,
      steps: saved.steps,
      completedBeats: answered ? union(saved.completedBeats, [beat.id]) : saved.completedBeats,
      acceptedBeats: saved.acceptedBeats,
      findings: saved.findings,
      queuedDrafts,
    };
  }

  private buildStory(pack: ResolvedContentPack): Story {
    const { ports } = this;
    const { walkId } = this.options.session;
    this.accusation = this.createAccusation(pack);
    const audio = new StoryAudio({
      hold: (url, release) => this.accusation?.hold(url, release) ?? false,
      player: this.walkAudio.player,
      chime: this.walkAudio.chime,
      pack,
      isOnline: () => ports.network.isOnline(),
      onBlocked: (blocked) => {
        this.error = blocked ? 'PLAYBACK' : null;
        this.refresh();
      },
      takeEcho: () => this.echo.take(this.story?.player.getState().currentBeatId ?? ''),
      releaseEcho: (url) => {
        this.echo.release(url);
      },
    });
    const recorder = new AnswerRecorder({
      getRecorder: () => this.getRecorder(),
      isListening: () => player.getState().status === 'LISTENING',
      cue: (signal) => audio.cue(signal),
    });
    const detector = new WalkDetector({ initialSteps: this.restored.steps });
    const player: StoryPlayer = new StoryPlayer({
      pack: { ...pack, firstBeat: this.restored.startBeatId ?? pack.firstBeat },
      walkId,
      audio,
      recorder,
      api: this.createApiPort(),
      persistence: this.createPersistence(pack),
      motion: { start: (onSample) => this.startMotion(detector, onSample) },
      stepDetector: detector,
      online: ports.network.isOnline(),
      initialSteps: this.restored.steps,
      wakeLock: this.wakeLock,
      now: ports.now,
      createId: ports.createId,
      document: ports.document,
      rng: ports.rng,
      onOpenReview: (reason) => {
        this.finishWalk(reason);
      },
      onError: this.report,
    });
    player.subscribe(this.onSnapshot);
    return { player, audio, recorder, detector, order: storyOrder(pack) };
  }

  private getRecorder(): WalkRecorder {
    this.micRecorder ??= this.isDemo ? this.ports.createDemoRecorder() : this.ports.createRecorder();
    return this.micRecorder;
  }

  private startMotion(
    detector: WalkDetector,
    onSample: (t: number, x: number, y: number, z: number) => void,
  ): () => void {
    let source: { start(listener: typeof onSample): () => void };
    if (this.manualSwitch) {
      const motion = this.ports.createSwitchMotion();
      motion.setWalking(true);
      this.motionSwitch = motion;
      // Without a sensor a real walk has no step count to report; the switch only moves the story.
      detector.followSwitch(() => motion.isWalking(), this.isDemo);
      source = motion;
    } else {
      source = this.ports.createSensorMotion();
    }
    return source.start((t, x, y, z) => {
      onSample(t, x, y, z);
      this.refresh();
    });
  }

  private unlockAudio(): void {
    this.walkAudio.unlock();
    if (!this.micDenied) void this.getRecorder().unlockAudio?.();
  }

  private begin(): void {
    const { story } = this;
    if (!story || this.begun) return;
    if (this.micDenied) story.player.setMicDenied();
    const { activity, now } = this.ports;
    if (activity && !this.options.session.isDemo) {
      // A resumed walk starts from what it already counted.
      this.tracker = new WalkTracker(activity, {
        steps: this.restored.steps,
        activeSeconds: Math.floor(this.activeMs / 1000),
        at: now(),
      });
    }
    this.phase = 'active';
    this.ticker = setInterval(this.refresh, TICK_MS);
    // start() attaches motion synchronously, while manualSwitch still follows the permissions.
    void story.player.start().then(this.refresh);
    this.begun = true;
    this.refresh();
  }

  // ---------- StoryPlayer ports ----------

  private createApiPort(): ApiPort {
    const { walkId, token } = this.options.session;
    return {
      submitVoiceAnswer: async (input) => {
        const fix = await this.answerFix(input.beatId, VOICE_FIX_WAIT_MS);
        input.signal?.throwIfAborted();
        const result = await this.ports.api.submitVoiceAnswer(
          walkId,
          token,
          { audio: input.audio, clientAnswerId: input.clientAnswerId, beatId: input.beatId, ...fix },
          { signal: input.signal },
        );
        if (!input.signal?.aborted) {
          this.notes.set(input.beatId, {
            findings: result.findings.map((finding) => finding.type),
            transcript: result.transcript,
          });
          if (result.echoAudioUrl) this.echo.request(input.beatId, result.answerId);
        }
        return result;
      },
      submitTapAnswer: async (input) => {
        await this.queueTap(input);
        return { outcome: 'NEEDS_TAP', clueKey: null, findings: [] };
      },
      finishWalk: () => this.sync.finish(this.finishBody()),
    };
  }

  private createPersistence(pack: ResolvedContentPack): PersistencePort {
    return {
      saveProgress: (snapshot) => this.save(snapshot, pack),
      enqueueTapAnswer: (tap) => this.queueTap(tap),
    };
  }

  private queueTap(tap: Pick<QueuedTapAnswer, 'beatId' | 'choice' | 'clientAnswerId'>): Promise<void> {
    const { beatId, choice, clientAnswerId } = tap;
    return this.sync.submitTap(
      { clientAnswerId, beatId, clueKey: choice, walkId: this.options.session.walkId, createdAt: this.ports.now() },
      this.answerFix(beatId, TAP_FIX_WAIT_MS),
    );
  }

  private answerFix(beatId: string, maxWaitMs: number): Promise<GeoFix | undefined> {
    return this.locator ? this.locator.get(beatId, maxWaitMs) : Promise.resolve(DEMO_FIX);
  }

  private save(snapshot: ProgressSnapshot, pack: ResolvedContentPack): Promise<void> {
    const { store } = this.ports;
    const { session } = this.options;
    const accepted = this.story?.player.getState().acceptedBeats ?? [];
    const completedBeats = union(this.restored.completedBeats, snapshot.completedBeats);
    const record: SavedWalkProgress = {
      walkId: session.walkId,
      walkToken: session.token,
      packId: pack.packId,
      packVersion: pack.version,
      language: pack.language,
      isDemo: session.isDemo,
      lastCompletedBeatId: completedBeats.at(-1) ?? null,
      currentBeatId: snapshot.beatId,
      steps: snapshot.steps,
      acceptedBeats: union(this.restored.acceptedBeats, accepted),
      completedBeats,
      findings: [...this.restored.findings, ...snapshot.findings, ...this.tapFindings],
      savedAt: this.ports.now(),
      ended: snapshot.ending,
      activeSeconds: this.activeSeconds(),
      finishOwed: snapshot.ending,
    };
    const pinned = snapshot.ending ? undefined : (this.rawPack ?? undefined);
    this.saving = this.saving
      .then(async () => {
        await saveProgress(store, record, pinned);
        if (snapshot.ending) await markWalkEnded(store, session.walkId, record.savedAt);
        // Counted only once the walk itself is saved, so a crash can lose a little but never count twice.
        await this.tracker?.record({
          steps: record.steps,
          activeSeconds: record.activeSeconds ?? 0,
          at: record.savedAt,
        });
      })
      .catch(this.report);
    return this.saving;
  }

  // ---------- Following the story ----------

  private readonly pauseForCall = (): void => {
    const status = this.story?.player.getState().status;
    if (this.phase !== 'active' || !status || status === 'READY' || status === 'PAUSED' || status === 'ENDING') return;
    void this.story?.player.pause('CALL').then(this.refresh);
  };

  private openTaps(story: Story): void {
    const { player } = story;
    const { status, currentBeatId, answerSeq } = player.getState();
    const clientAnswerId = this.ports.createId();
    if (status === 'LISTENING') {
      // Ending the recording without audio is the state machine's own way to the taps.
      player.dispatch({
        type: 'RECORDING_ENDED',
        beatId: currentBeatId,
        seq: answerSeq,
        reason: 'USER_TAP',
        clientAnswerId,
      });
    } else if (status === 'THINKING') {
      player.dispatch({
        type: 'ANSWER_RESULT',
        beatId: currentBeatId,
        seq: answerSeq,
        outcome: 'NEEDS_TAP',
        clueKey: null,
        findings: [],
        source: 'voice',
        clientAnswerId,
      });
    }
  }

  private createAccusation(pack: ResolvedContentPack): AccusationRun | null {
    const plan = this.options.showsAccusation ? accusationFor(pack.packId) : null;
    const before = plan ? pack.beatsById[plan.beforeBeat] : undefined;
    if (!plan || !before) return null;
    this.accusationBefore = plan.beforeBeat;
    const { player } = this.walkAudio;
    void player.preload(accusationAudioUrl(plan, 'ask')).catch(() => undefined);
    return new AccusationRun({
      plan,
      beforeUrl: before.audio.url,
      play: (url, done) => {
        player.play(url, { onEnded: done, onError: done }).catch(done);
      },
      onChange: this.refresh,
    });
  }

  private accusationBeat(): string | null {
    return this.accusation ? this.accusationBefore : null;
  }

  private readonly onSnapshot = ({ state }: PlayerSnapshot): void => {
    const from = this.lastStatus;
    this.lastStatus = state.status;
    if (this.story && from !== state.status) this.onStatusChange(this.story, from, state);
    this.trackActiveTime(state.status);
    this.refresh();
  };

  private onStatusChange(story: Story, from: WalkStatus, state: WalkState): void {
    switch (state.status) {
      case 'PLAYING':
        // Standing was allowed until now, so the four seconds start here.
        if (from !== 'STOPPED') story.detector.restartStopWindow();
        return;
      case 'PAUSED':
        story.audio.stop();
        return;
      case 'LISTENING':
        this.listeningUntil = this.ports.now() + RECORD_MAX_MS;
        this.readPosition(state.currentBeatId);
        return;
      case 'TAP_ANSWER':
        this.readPosition(state.currentBeatId);
        return;
      default:
        return;
    }
  }

  private readPosition(beatId: string): void {
    if (this.access.location === 'granted') this.locator?.begin(beatId);
  }

  private trackActiveTime(status: WalkStatus): void {
    const now = this.ports.now();
    if (!IDLE_STATUSES.has(status)) {
      this.activeSince ??= now;
    } else if (this.activeSince !== null) {
      this.activeMs += Math.max(0, now - this.activeSince);
      this.activeSince = null;
    }
  }

  private activeSeconds(): number {
    const running = this.activeSince === null ? 0 : Math.max(0, this.ports.now() - this.activeSince);
    return Math.floor((this.activeMs + running) / 1000);
  }

  private finishBody(): { steps: number; activeSeconds: number } {
    return { steps: this.story?.player.getState().steps ?? 0, activeSeconds: this.activeSeconds() };
  }

  private finishWalk(reason: OpenReviewReason): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.error = null;
    this.stopTicker();
    this.motionSwitch?.dispose();
    const body = this.finishBody();
    void this.tracker?.finish({ ...body, at: this.ports.now() });
    const info: WalkEndInfo = {
      reason,
      ...body,
      cluesCount: this.cluesCount(),
      draftsCount: this.draftsCount(),
      quote: this.firstQuote(),
      suspect: this.accusation?.pick ?? null,
    };
    this.refresh();
    void settleWithin(this.sync.finish(body), ENDING_SYNC_LIMIT_MS).then(() => {
      if (!this.disposed) this.options.onEnded(info);
    });
  }

  /** The first thing the walker said that was heard, in story order. */
  private firstQuote(): string | null {
    const order = this.story?.order ?? [];
    for (const beatId of order) {
      const text = this.notes.get(beatId)?.transcript?.trim();
      if (text) return text.length > QUOTE_MAX ? `${text.slice(0, QUOTE_MAX - 1).trimEnd()}…` : text;
    }
    return null;
  }

  // ---------- View ----------

  private cluesCount(): number {
    return union(this.restored.acceptedBeats, this.story?.player.getState().acceptedBeats ?? []).length;
  }

  private draftsCount(): number {
    const spoken = this.story?.player.getState().findings.length ?? 0;
    return this.restored.findings.length + this.restored.queuedDrafts + spoken + this.tapDrafts.size;
  }

  private buildView(): WalkView {
    const { story, ports } = this;
    const base = {
      ...INITIAL_VIEW,
      phase: this.phase,
      error: this.error,
      manualSwitch: this.manualSwitch,
      online: ports.network.isOnline(),
      queuedCount: this.queuedCount,
      cluesCount: this.cluesCount(),
      draftsCount: this.draftsCount(),
    };
    if (!story) return base;
    const { state, caption, voiceLevel, activeClueClip } = story.player.getSnapshot();
    const note = this.notes.get(state.currentBeatId);
    const walking = this.phase === 'active' && state.status !== 'PAUSED' && story.detector.walking;
    return {
      ...base,
      status: state.status,
      caption,
      captionLine: story.audio.captionLine(caption),
      voiceLevel: Math.min(1, Math.max(0, voiceLevel)),
      secondsRemaining:
        state.status === 'LISTENING' ? Math.max(0, Math.ceil((this.listeningUntil - ports.now()) / 1000)) : null,
      walking,
      cadenceSpm: walking ? (this.motionSwitch?.getCadenceSpm() ?? story.detector.cadenceSpm) : 0,
      steps: state.steps,
      activeSeconds: this.activeSeconds(),
      beatIndex: Math.max(0, story.order.indexOf(state.currentBeatId)),
      beatTotal: story.order.length,
      clue:
        state.status === 'PLAYING' && state.playingKind === 'CLUE' && state.activeClueKey && activeClueClip
          ? {
              key: state.activeClueKey,
              line: activeClueClip.caption,
              findings: note?.findings ?? NO_FINDINGS,
              transcript: note?.transcript ?? null,
            }
          : null,
      tapReason: state.status === 'TAP_ANSWER' ? state.tapReason : null,
      accusation:
        (state.status === 'PLAYING' || state.status === 'STOPPED') &&
        state.currentBeatId === this.accusationBeat() &&
        this.accusation
          ? this.accusation.view()
          : null,
      wakeLockActive: this.wakeLock.isActive(),
      screenOffWorks: this.wakeLock.worksScreenOff(),
    };
  }

  private readonly refresh = (): void => {
    if (this.disposed) return;
    const view = this.buildView();
    if (sameView(this.view, view)) return;
    this.view = view;
    for (const listener of [...this.listeners]) listener();
  };

  private stopTicker(): void {
    if (this.ticker !== null) clearInterval(this.ticker);
    this.ticker = null;
  }

  private readonly report = (error: unknown): void => {
    if (!isAbort(error)) this.ports.onError?.(error);
  };
}
