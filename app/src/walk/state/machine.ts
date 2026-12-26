import {
  RECORD_MAX_MS,
  RECORD_SILENCE_MS,
  SPEECH_TIMEOUT_MS,
} from './types.ts';
import type {
  BeatId,
  BeatRef,
  ClueKey,
  CreateInitialStateInput,
  OpenReviewReason,
  RecordedFinding,
  RecordingStopReason,
  TapReason,
  WalkEffect,
  WalkEvent,
  WalkState,
  WalkTransition,
} from './types.ts';

function noop(state: WalkState): WalkTransition {
  return { state, effects: [] };
}

function appendUnique(list: readonly string[], item: string): readonly string[] {
  return list.includes(item) ? list : [...list, item];
}

function mergeFindings(
  existing: readonly RecordedFinding[],
  incoming: readonly RecordedFinding[],
): readonly RecordedFinding[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((f) => f.reportId));
  const added: RecordedFinding[] = [];
  for (const f of incoming) {
    if (!seen.has(f.reportId)) {
      seen.add(f.reportId);
      added.push(f);
    }
  }
  return added.length === 0 ? existing : [...existing, ...added];
}

function updateSteps(current: number, nextSteps?: number): number {
  return nextSteps !== undefined && nextSteps > current ? nextSteps : current;
}

function saveProgressEffect(
  state: WalkState,
  reason: 'BEAT_COMPLETED' | 'ANSWER_ACCEPTED' | 'PAUSED' | 'ENDED',
  ending: boolean,
): WalkEffect {
  return {
    type: 'SAVE_PROGRESS',
    beatId: state.currentBeatId,
    completedBeats: state.completedBeats,
    findings: state.findings,
    steps: state.steps,
    ending,
    reason,
  };
}

function enterBeat(
  state: WalkState,
  beat: BeatRef,
  completedBeats: readonly BeatId[],
  leadingEffects: readonly WalkEffect[],
  saveReason: 'BEAT_COMPLETED' | null,
): WalkTransition {
  const baseState: WalkState = {
    ...state,
    currentBeatId: beat.id,
    completedBeats,
    activeClueKey: null,
    tapReason: null,
  };

  const effects: WalkEffect[] = [...leadingEffects];
  if (saveReason !== null) {
    effects.push(saveProgressEffect(baseState, saveReason, false));
  }

  if (beat.type === 'QUESTION') {
    const nextState: WalkState = {
      ...baseState,
      status: 'ASKING',
      playingKind: null,
      askingStage: 'QUESTION',
      answerSeq: state.answerSeq + 1,
      retriesForBeat: 0,
    };
    effects.push({ type: 'PLAY_AUDIO', kind: 'BEAT', beatId: beat.id, resume: false });
    return { state: nextState, effects };
  }

  const nextState: WalkState = {
    ...baseState,
    status: 'PLAYING',
    playingKind: 'BEAT',
    askingStage: null,
  };
  effects.push({ type: 'PLAY_AUDIO', kind: 'BEAT', beatId: beat.id, resume: false });
  return { state: nextState, effects };
}

function enterEnding(
  state: WalkState,
  reason: OpenReviewReason,
  completedBeats: readonly BeatId[],
  leadingEffects: readonly WalkEffect[],
  steps: number,
): WalkTransition {
  const nextState: WalkState = {
    ...state,
    status: 'ENDING',
    done: true,
    completedBeats,
    steps,
    playingKind: null,
    askingStage: null,
    answerSeq: state.answerSeq + 1,
    resumeState: null,
    resumeAskingStage: null,
    pauseReason: null,
  };
  return {
    state: nextState,
    effects: [
      ...leadingEffects,
      saveProgressEffect(nextState, 'ENDED', true),
      { type: 'OPEN_REVIEW', reason },
    ],
  };
}

function openTaps(
  state: WalkState,
  reason: TapReason,
  leadingEffects: readonly WalkEffect[],
): WalkTransition {
  const seq = state.answerSeq + 1;
  const nextState: WalkState = {
    ...state,
    status: 'TAP_ANSWER',
    playingKind: null,
    askingStage: null,
    answerSeq: seq,
    tapReason: reason,
  };
  return {
    state: nextState,
    effects: [
      ...leadingEffects,
      { type: 'SHOW_TAPS', beatId: state.currentBeatId, seq, reason },
    ],
  };
}

function interruptEffects(
  state: WalkState,
  recordingReason: Extract<RecordingStopReason, 'PAUSED' | 'ENDED'>,
): WalkEffect[] {
  if (state.status === 'LISTENING') {
    return [
      {
        type: 'STOP_RECORDING',
        beatId: state.currentBeatId,
        seq: state.answerSeq,
        reason: recordingReason,
      },
    ];
  }
  if (state.status === 'PLAYING' || state.status === 'ASKING') {
    return [{ type: 'PAUSE_AUDIO', beatId: state.currentBeatId }];
  }
  return [];
}

function acceptClue(
  state: WalkState,
  clueKey: ClueKey,
  findings: readonly RecordedFinding[],
  echoAudioUrl: string | null,
  leadingEffects: readonly WalkEffect[],
): WalkTransition {
  const nextState: WalkState = {
    ...state,
    status: 'PLAYING',
    playingKind: 'CLUE',
    activeClueKey: clueKey,
    askingStage: null,
    tapReason: null,
    acceptedBeats: appendUnique(state.acceptedBeats, state.currentBeatId),
    findings: mergeFindings(state.findings, findings),
    answerSeq: state.answerSeq + 1,
  };
  return {
    state: nextState,
    effects: [
      ...leadingEffects,
      saveProgressEffect(nextState, 'ANSWER_ACCEPTED', false),
      {
        type: 'PLAY_AUDIO',
        kind: 'CLUE',
        beatId: state.currentBeatId,
        clueKey,
        echoAudioUrl,
      },
    ],
  };
}

function advanceAfterBeat(state: WalkState): WalkTransition {
  const currentBeat = state.beats[state.currentBeatId];
  const completedBeats = appendUnique(state.completedBeats, state.currentBeatId);
  if (currentBeat.type === 'ENDING' || currentBeat.next === undefined) {
    return enterEnding(state, 'COMPLETED', completedBeats, [], state.steps);
  }
  const nextBeat = state.beats[currentBeat.next];
  return enterBeat(state, nextBeat, completedBeats, [], 'BEAT_COMPLETED');
}

function handleStart(state: WalkState): WalkTransition {
  if (state.status !== 'READY') return noop(state);
  const firstBeat = state.beats[state.currentBeatId];
  return enterBeat(state, firstBeat, state.completedBeats, [], null);
}

function handlePause(
  state: WalkState,
  reason: 'USER' | 'CALL' | 'BACKGROUND',
): WalkTransition {
  if (state.status === 'PAUSED' || state.status === 'ENDING') return noop(state);
  const nextState: WalkState = {
    ...state,
    status: 'PAUSED',
    resumeState: state.status,
    resumeAskingStage: state.askingStage,
    pauseReason: reason,
  };
  return {
    state: nextState,
    effects: [
      ...interruptEffects(state, 'PAUSED'),
      saveProgressEffect(nextState, 'PAUSED', false),
    ],
  };
}

function handleResume(state: WalkState): WalkTransition {
  if (state.status !== 'PAUSED' || state.resumeState === null) return noop(state);
  const target = state.resumeState;
  const restoredAsking = state.resumeAskingStage;
  const baseState: WalkState = {
    ...state,
    status: target,
    resumeState: null,
    resumeAskingStage: null,
    pauseReason: null,
  };

  if (target === 'PLAYING') {
    const kind = baseState.playingKind === 'CLUE' ? 'CLUE' : 'BEAT';
    return {
      state: baseState,
      effects: [
        {
          type: 'PLAY_AUDIO',
          kind,
          beatId: baseState.currentBeatId,
          ...(kind === 'CLUE' && baseState.activeClueKey !== null
            ? { clueKey: baseState.activeClueKey }
            : {}),
          resume: true,
        },
      ],
    };
  }

  if (target === 'ASKING') {
    const stage = restoredAsking ?? 'QUESTION';
    const kind = stage === 'CHIME' ? 'CHIME' : stage === 'REASK' ? 'REASK' : 'BEAT';
    return {
      state: { ...baseState, askingStage: stage },
      effects: [{ type: 'PLAY_AUDIO', kind, beatId: baseState.currentBeatId }],
    };
  }

  if (target === 'LISTENING') {
    const seq = baseState.answerSeq + 1;
    return {
      state: { ...baseState, answerSeq: seq },
      effects: [
        {
          type: 'START_RECORDING',
          beatId: baseState.currentBeatId,
          seq,
          maxMs: RECORD_MAX_MS,
          silenceMs: RECORD_SILENCE_MS,
        },
      ],
    };
  }

  if (target === 'TAP_ANSWER') {
    const reason = baseState.tapReason ?? 'NEEDS_TAP';
    return {
      state: baseState,
      effects: [
        { type: 'SHOW_TAPS', beatId: baseState.currentBeatId, seq: baseState.answerSeq, reason },
      ],
    };
  }

  if (target === 'THINKING' && !baseState.online) {
    return openTaps(baseState, 'OFFLINE', []);
  }

  return noop(baseState);
}

function handleStepsWalking(state: WalkState, steps?: number): WalkTransition {
  const nextSteps = updateSteps(state.steps, steps);
  if (state.status !== 'STOPPED') {
    if (state.walking && nextSteps === state.steps) return noop(state);
    return noop({ ...state, walking: true, steps: nextSteps });
  }
  const kind = state.playingKind === 'CLUE' ? 'CLUE' : 'BEAT';
  const nextState: WalkState = {
    ...state,
    status: 'PLAYING',
    walking: true,
    steps: nextSteps,
  };
  return {
    state: nextState,
    effects: [
      {
        type: 'PLAY_AUDIO',
        kind,
        beatId: state.currentBeatId,
        ...(kind === 'CLUE' && state.activeClueKey !== null
          ? { clueKey: state.activeClueKey }
          : {}),
        resume: true,
      },
    ],
  };
}

function handleWalkStopped(state: WalkState): WalkTransition {
  if (state.status !== 'PLAYING') {
    return state.walking ? noop({ ...state, walking: false }) : noop(state);
  }
  const nextState: WalkState = {
    ...state,
    status: 'STOPPED',
    walking: false,
    stopCycle: state.stopCycle + 1,
    stopLinePlayed: false,
  };
  return {
    state: nextState,
    effects: [{ type: 'PAUSE_AUDIO', beatId: state.currentBeatId }],
  };
}

function handleStopLineTimer(state: WalkState, stopCycle?: number): WalkTransition {
  if (state.status !== 'STOPPED' || state.stopLinePlayed) return noop(state);
  if (stopCycle !== undefined && stopCycle !== state.stopCycle) return noop(state);
  const stopLinesSpoken = state.stopLinesSpoken + 1;
  return {
    state: { ...state, stopLinePlayed: true, stopLinesSpoken },
    effects: [
      {
        type: 'PLAY_STOP_LINE',
        beatId: state.currentBeatId,
        stopCount: stopLinesSpoken,
      },
    ],
  };
}

function handleBeatFinished(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'BEAT_FINISHED' }>,
): WalkTransition {
  if (event.beatId !== state.currentBeatId) return noop(state);

  if (state.status === 'PLAYING') {
    if (event.kind !== undefined && event.kind !== state.playingKind) return noop(state);
    return advanceAfterBeat(state);
  }

  if (state.status === 'ASKING') {
    if (state.askingStage === 'CHIME' || event.kind === 'CLUE') return noop(state);
    if (state.micDenied) return openTaps(state, 'MIC_DENIED', []);
    if (!state.online) return openTaps(state, 'OFFLINE', []);
    return {
      state: { ...state, askingStage: 'CHIME' },
      effects: [{ type: 'PLAY_AUDIO', kind: 'CHIME', beatId: state.currentBeatId }],
    };
  }

  return noop(state);
}

function handleChimeFinished(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'CHIME_FINISHED' }>,
): WalkTransition {
  if (
    state.status !== 'ASKING' ||
    state.askingStage !== 'CHIME' ||
    event.beatId !== state.currentBeatId ||
    event.seq !== state.answerSeq
  ) {
    return noop(state);
  }
  if (state.micDenied) return openTaps(state, 'MIC_DENIED', []);
  if (!state.online) return openTaps(state, 'OFFLINE', []);
  return {
    state: { ...state, status: 'LISTENING', askingStage: null },
    effects: [
      {
        type: 'START_RECORDING',
        beatId: state.currentBeatId,
        seq: state.answerSeq,
        maxMs: RECORD_MAX_MS,
        silenceMs: RECORD_SILENCE_MS,
      },
    ],
  };
}

function handleRecordingEnded(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'RECORDING_ENDED' }>,
): WalkTransition {
  if (
    state.status !== 'LISTENING' ||
    event.beatId !== state.currentBeatId ||
    event.seq !== state.answerSeq
  ) {
    return noop(state);
  }
  const stopEffect: WalkEffect = {
    type: 'STOP_RECORDING',
    beatId: state.currentBeatId,
    seq: state.answerSeq,
    reason: event.reason,
  };
  if (!state.online) {
    return openTaps(state, 'OFFLINE', [stopEffect]);
  }
  return {
    state: { ...state, status: 'THINKING' },
    effects: [
      stopEffect,
      { type: 'PLAY_AUDIO', kind: 'FILLER', beatId: state.currentBeatId },
      {
        type: 'SEND_ANSWER',
        beatId: state.currentBeatId,
        seq: state.answerSeq,
        source: 'voice',
        clientAnswerId: event.clientAnswerId,
        timeoutMs: SPEECH_TIMEOUT_MS,
      },
    ],
  };
}

function handleMicDenied(state: WalkState): WalkTransition {
  const deniedState: WalkState = state.micDenied ? state : { ...state, micDenied: true };
  if (state.status === 'LISTENING') {
    return openTaps(deniedState, 'MIC_DENIED', [
      {
        type: 'STOP_RECORDING',
        beatId: state.currentBeatId,
        seq: state.answerSeq,
        reason: 'MIC_DENIED',
      },
    ]);
  }
  if (state.status === 'ASKING') {
    return openTaps(deniedState, 'MIC_DENIED', [
      { type: 'PAUSE_AUDIO', beatId: state.currentBeatId },
    ]);
  }
  return noop(deniedState);
}

function handleSpeechTimeout(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'SPEECH_TIMEOUT' }>,
): WalkTransition {
  if (
    state.status !== 'THINKING' ||
    event.beatId !== state.currentBeatId ||
    event.seq !== state.answerSeq
  ) {
    return noop(state);
  }
  return openTaps(state, 'TIMEOUT', []);
}

function handleAnswerResult(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'ANSWER_RESULT' }>,
): WalkTransition {
  if (
    state.status !== 'THINKING' ||
    event.beatId !== state.currentBeatId ||
    event.seq !== state.answerSeq ||
    state.acceptedBeats.includes(event.beatId)
  ) {
    return noop(state);
  }

  if (event.outcome === 'STOP') {
    return enterEnding(state, 'STOP_COMMAND', state.completedBeats, [], state.steps);
  }

  if (event.outcome === 'NEEDS_TAP') {
    return openTaps(state, 'NEEDS_TAP', []);
  }

  if (event.outcome === 'UNCLEAR') {
    if (state.retriesForBeat < 1) {
      return {
        state: {
          ...state,
          status: 'ASKING',
          askingStage: 'REASK',
          retriesForBeat: state.retriesForBeat + 1,
          answerSeq: state.answerSeq + 1,
        },
        effects: [{ type: 'PLAY_AUDIO', kind: 'REASK', beatId: state.currentBeatId }],
      };
    }
    return openTaps(state, 'UNCLEAR', []);
  }

  const clueKey: ClueKey | null =
    event.clueKey ??
    (event.outcome === 'CLEAR'
      ? 'CLEAR'
      : event.findings.length > 0
        ? event.findings[0].type
        : null);

  if (clueKey === null) {
    return openTaps(state, 'NEEDS_TAP', []);
  }

  return acceptClue(state, clueKey, event.findings, event.echoAudioUrl ?? null, []);
}

function handleTapChoice(
  state: WalkState,
  event: Extract<WalkEvent, { type: 'TAP_CHOICE' }>,
): WalkTransition {
  if (
    (state.status !== 'TAP_ANSWER' &&
      state.status !== 'THINKING' &&
      state.status !== 'LISTENING') ||
    event.beatId !== state.currentBeatId ||
    event.seq !== state.answerSeq ||
    state.acceptedBeats.includes(event.beatId)
  ) {
    return noop(state);
  }

  const leading: WalkEffect[] = [];
  if (state.status === 'LISTENING') {
    leading.push({
      type: 'STOP_RECORDING',
      beatId: state.currentBeatId,
      seq: state.answerSeq,
      reason: 'USER_TAP',
    });
  }
  leading.push({
    type: 'SEND_ANSWER',
    beatId: state.currentBeatId,
    seq: state.answerSeq,
    source: 'tap',
    clientAnswerId: event.clientAnswerId,
    clueKey: event.choice,
  });

  return acceptClue(state, event.choice, [], null, leading);
}

function handleNetworkChanged(state: WalkState, online: boolean): WalkTransition {
  if (state.online === online) return noop(state);
  const nextBase: WalkState = { ...state, online };
  if (online) return noop(nextBase);

  if (state.status === 'LISTENING') {
    return openTaps(nextBase, 'OFFLINE', [
      {
        type: 'STOP_RECORDING',
        beatId: state.currentBeatId,
        seq: state.answerSeq,
        reason: 'OFFLINE',
      },
    ]);
  }
  if (state.status === 'THINKING' || (state.status === 'ASKING' && state.askingStage === 'CHIME')) {
    return openTaps(nextBase, 'OFFLINE', []);
  }
  return noop(nextBase);
}

export function createInitialState(input: CreateInitialStateInput): WalkState {
  if (input.beats.length === 0) {
    throw new Error('Walk pack must contain at least one beat');
  }
  const beats: Record<BeatId, BeatRef> = {};
  for (const beat of input.beats) {
    beats[beat.id] = beat;
  }
  if (!(input.firstBeat in beats)) {
    throw new Error(`Unknown firstBeat: ${input.firstBeat}`);
  }
  return {
    status: 'READY',
    done: false,
    beats,
    currentBeatId: input.firstBeat,
    completedBeats: [],
    acceptedBeats: [],
    findings: [],
    steps: input.steps ?? 0,
    walking: input.walking ?? true,
    online: input.online ?? true,
    micDenied: input.micDenied ?? false,
    playingKind: null,
    activeClueKey: null,
    askingStage: null,
    answerSeq: 0,
    retriesForBeat: 0,
    tapReason: null,
    stopCycle: 0,
    stopLinePlayed: false,
    stopLinesSpoken: 0,
    resumeState: null,
    resumeAskingStage: null,
    pauseReason: null,
  };
}

export function next(state: WalkState, event: WalkEvent): WalkTransition {
  if (state.done || state.status === 'ENDING') return noop(state);

  switch (event.type) {
    case 'START':
      return handleStart(state);
    case 'RESUME':
      return handleResume(state);
    case 'BEAT_FINISHED':
      return handleBeatFinished(state, event);
    case 'STEPS_WALKING':
      return handleStepsWalking(state, event.steps);
    case 'WALK_STOPPED':
      return handleWalkStopped(state);
    case 'STOP_LINE_TIMER':
      return handleStopLineTimer(state, event.stopCycle);
    case 'CHIME_FINISHED':
      return handleChimeFinished(state, event);
    case 'RECORDING_ENDED':
      return handleRecordingEnded(state, event);
    case 'MIC_DENIED':
      return handleMicDenied(state);
    case 'SPEECH_TIMEOUT':
      return handleSpeechTimeout(state, event);
    case 'ANSWER_RESULT':
      return handleAnswerResult(state, event);
    case 'TAP_CHOICE':
      return handleTapChoice(state, event);
    case 'PAUSE':
      return handlePause(state, event.reason);
    case 'END':
      return enterEnding(
        state,
        'ENDED_EARLY',
        state.completedBeats,
        interruptEffects(state, 'ENDED'),
        updateSteps(state.steps, event.steps),
      );
    case 'NETWORK_CHANGED':
      return handleNetworkChanged(state, event.online);
  }
}
