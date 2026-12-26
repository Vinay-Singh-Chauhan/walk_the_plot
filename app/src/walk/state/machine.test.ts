import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RECORD_MAX_MS,
  RECORD_SILENCE_MS,
  SPEECH_TIMEOUT_MS,
  STOP_DETECT_MS,
  STOP_LINE_DELAY_MS,
  createInitialState,
  next,
} from './index.ts';
import type { BeatRef, WalkEvent, WalkState, WalkTransition } from './index.ts';

const SAMPLE_BEATS: readonly BeatRef[] = [
  { id: 'B1', type: 'NARRATION', next: 'Q1' },
  { id: 'Q1', type: 'QUESTION', next: 'Q2' },
  { id: 'Q2', type: 'QUESTION', next: 'B2' },
  { id: 'B2', type: 'NARRATION', next: 'END' },
  { id: 'END', type: 'ENDING' },
];

const SINGLE_QUESTION_BEATS: readonly BeatRef[] = [
  { id: 'Q1', type: 'QUESTION', next: 'END' },
  { id: 'END', type: 'ENDING' },
];

function apply(state: WalkState, event: WalkEvent): WalkTransition {
  return next(state, event);
}

function advanceToThinking(
  beats: readonly BeatRef[] = SAMPLE_BEATS,
  options: { online?: boolean; micDenied?: boolean } = {},
): WalkTransition {
  let step = apply(createInitialState({ beats, firstBeat: beats[0].id, ...options }), {
    type: 'START',
  });
  if (beats[0].type === 'NARRATION') {
    step = apply(step.state, { type: 'BEAT_FINISHED', beatId: beats[0].id });
  }
  const qId = step.state.currentBeatId;
  const seq = step.state.answerSeq;
  step = apply(step.state, { type: 'BEAT_FINISHED', beatId: qId });
  step = apply(step.state, { type: 'CHIME_FINISHED', beatId: qId, seq });
  step = apply(step.state, {
    type: 'RECORDING_ENDED',
    beatId: qId,
    seq,
    reason: 'SILENCE',
    clientAnswerId: `ans-${qId}-${seq}`,
  });
  return step;
}

describe('walk state machine', () => {
  it('exports the exact BRD/PRD timing constants', () => {
    assert.equal(STOP_DETECT_MS, 4000);
    assert.equal(STOP_LINE_DELAY_MS, 6000);
    assert.equal(RECORD_MAX_MS, 12000);
    assert.equal(RECORD_SILENCE_MS, 1500);
    assert.equal(SPEECH_TIMEOUT_MS, 5000);
  });

  it('rejects empty packs and unknown firstBeat in createInitialState', () => {
    assert.throws(() => createInitialState({ beats: [], firstBeat: 'B1' }));
    assert.throws(() => createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'MISSING' }));
  });

  it('a late answer for Q1 cannot affect Q2', () => {
    const q1Thinking = advanceToThinking();
    const q1Seq = q1Thinking.state.answerSeq;
    assert.equal(q1Thinking.state.status, 'THINKING');
    assert.equal(q1Thinking.state.currentBeatId, 'Q1');

    // User taps Q1 before Q1 voice result returns.
    const tappedQ1 = apply(q1Thinking.state, {
      type: 'TAP_CHOICE',
      beatId: 'Q1',
      seq: q1Seq,
      choice: 'CLEAR',
      clientAnswerId: 'tap-q1',
    });
    assert.equal(tappedQ1.state.status, 'PLAYING');
    assert.equal(tappedQ1.state.playingKind, 'CLUE');
    assert.equal(tappedQ1.state.activeClueKey, 'CLEAR');

    // Move through Q1 clue into Q2 and open thinking.
    let s = apply(tappedQ1.state, { type: 'BEAT_FINISHED', beatId: 'Q1', kind: 'CLUE' });
    assert.equal(s.state.status, 'ASKING');
    assert.equal(s.state.currentBeatId, 'Q2');
    const q2Seq = s.state.answerSeq;
    assert.ok(q2Seq > q1Seq);

    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q2' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q2', seq: q2Seq });
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q2',
      seq: q2Seq,
      reason: 'FINISHED',
      clientAnswerId: 'voice-q2',
    });
    assert.equal(s.state.status, 'THINKING');

    // Late voice result for Q1 (old beatId and old seq) arrives during Q2.
    const afterLateBeat = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: q1Seq,
      outcome: 'PROBLEM',
      clueKey: 'POTHOLE',
      findings: [{ type: 'POTHOLE', confidence: 0.95, reportId: 'r-late' }],
      source: 'voice',
    });
    assert.equal(afterLateBeat.state, s.state);
    assert.deepEqual(afterLateBeat.effects, []);

    // Late voice result claiming Q2 beatId but carrying stale Q1 seq is also ignored.
    const afterStaleSeq = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q2',
      seq: q1Seq,
      outcome: 'STOP',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(afterStaleSeq.state, s.state);
    assert.deepEqual(afterStaleSeq.effects, []);
  });

  it('plays a full walk from READY through narration, questions, clues, ending to done', () => {
    let s = apply(createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'B1' }), { type: 'START' });
    assert.equal(s.state.status, 'PLAYING');
    assert.deepEqual(s.effects, [
      { type: 'PLAY_AUDIO', kind: 'BEAT', beatId: 'B1', resume: false },
    ]);

    // Duplicate START is ignored.
    assert.deepEqual(apply(s.state, { type: 'START' }), { state: s.state, effects: [] });

    // B1 finishes -> Q1 asks.
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'B1' });
    assert.equal(s.state.status, 'ASKING');
    assert.equal(s.state.currentBeatId, 'Q1');
    const q1Seq = s.state.answerSeq;

    // Early chime before question finishes is blocked.
    assert.deepEqual(apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: q1Seq }), {
      state: s.state,
      effects: [],
    });

    // Q1 question audio finishes -> chime plays.
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    assert.equal(s.state.askingStage, 'CHIME');
    assert.deepEqual(s.effects, [{ type: 'PLAY_AUDIO', kind: 'CHIME', beatId: 'Q1' }]);

    // Duplicate BEAT_FINISHED while on chime is ignored.
    assert.deepEqual(apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' }), {
      state: s.state,
      effects: [],
    });

    // Chime finishes -> LISTENING and START_RECORDING with limits.
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: q1Seq });
    assert.equal(s.state.status, 'LISTENING');
    assert.deepEqual(s.effects, [
      {
        type: 'START_RECORDING',
        beatId: 'Q1',
        seq: q1Seq,
        maxMs: RECORD_MAX_MS,
        silenceMs: RECORD_SILENCE_MS,
      },
    ]);

    // Recording ends at max duration -> THINKING with filler and SEND_ANSWER.
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q1',
      seq: q1Seq,
      reason: 'MAX_DURATION',
      clientAnswerId: 'cid-1',
    });
    assert.equal(s.state.status, 'THINKING');
    assert.equal(s.effects[0].type, 'STOP_RECORDING');
    assert.deepEqual(s.effects[1], { type: 'PLAY_AUDIO', kind: 'FILLER', beatId: 'Q1' });
    assert.deepEqual(s.effects[2], {
      type: 'SEND_ANSWER',
      beatId: 'Q1',
      seq: q1Seq,
      source: 'voice',
      clientAnswerId: 'cid-1',
      timeoutMs: SPEECH_TIMEOUT_MS,
    });

    // Voice result with two findings saves both (deduping repeated reportId) and plays first clue.
    s = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: q1Seq,
      outcome: 'PROBLEM',
      clueKey: 'POTHOLE',
      findings: [
        { type: 'POTHOLE', confidence: 0.94, reportId: 'r-1' },
        { type: 'STREETLIGHT', confidence: 0.91, reportId: 'r-2' },
        { type: 'POTHOLE', confidence: 0.94, reportId: 'r-1' },
      ],
      source: 'voice',
      echoAudioUrl: '/api/v1/walks/w1/answers/a1/echo',
    });
    assert.equal(s.state.status, 'PLAYING');
    assert.equal(s.state.playingKind, 'CLUE');
    assert.equal(s.state.findings.length, 2);
    assert.deepEqual(s.effects[0].type, 'SAVE_PROGRESS');
    assert.deepEqual(s.effects[1], {
      type: 'PLAY_AUDIO',
      kind: 'CLUE',
      beatId: 'Q1',
      clueKey: 'POTHOLE',
      echoAudioUrl: '/api/v1/walks/w1/answers/a1/echo',
    });

    // Stale BEAT finish during CLUE is ignored.
    assert.deepEqual(apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1', kind: 'BEAT' }), {
      state: s.state,
      effects: [],
    });

    // Clue finishes -> Q2 -> answer CLEAR (null clueKey fallback) -> B2 -> END -> ENDING.
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1', kind: 'CLUE' });
    const q2Seq = s.state.answerSeq;
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q2' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q2', seq: q2Seq });
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q2',
      seq: q2Seq,
      reason: 'USER_TAP',
      clientAnswerId: 'cid-2',
    });
    s = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q2',
      seq: q2Seq,
      outcome: 'CLEAR',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(s.state.activeClueKey, 'CLEAR');

    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q2', kind: 'CLUE' });
    assert.equal(s.state.currentBeatId, 'B2');
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'B2' });
    assert.equal(s.state.currentBeatId, 'END');
    assert.equal(s.state.status, 'PLAYING');

    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'END' });
    assert.equal(s.state.status, 'ENDING');
    assert.equal(s.state.done, true);
    assert.deepEqual(s.effects.map((e) => e.type), ['SAVE_PROGRESS', 'OPEN_REVIEW']);
    assert.deepEqual(s.effects[1], { type: 'OPEN_REVIEW', reason: 'COMPLETED' });

    // Any event after ENDING is ignored.
    assert.deepEqual(apply(s.state, { type: 'END' }), { state: s.state, effects: [] });
    assert.deepEqual(apply(s.state, { type: 'PAUSE', reason: 'USER' }), {
      state: s.state,
      effects: [],
    });
  });

  it('starts straight in ASKING when the first beat is a QUESTION and supports fallback clueKey', () => {
    const start = apply(
      createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }),
      { type: 'START' },
    );
    assert.equal(start.state.status, 'ASKING');
    const q1Seq = start.state.answerSeq;
    let s = apply(start.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: q1Seq });
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q1',
      seq: q1Seq,
      reason: 'FINISHED',
      clientAnswerId: 'cid-single',
    });

    // PROBLEM with null clueKey falls back to findings[0].type.
    s = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: q1Seq,
      outcome: 'PROBLEM',
      clueKey: null,
      findings: [{ type: 'GARBAGE', confidence: 0.9, reportId: 'r-g1' }],
      source: 'voice',
    });
    assert.equal(s.state.activeClueKey, 'GARBAGE');
    // Clue finishes into END beat.
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1', kind: 'CLUE' });
    assert.equal(s.state.currentBeatId, 'END');
    assert.equal(s.state.status, 'PLAYING');
  });

  it('handles STOPPED: pauses audio, speaks stop line ONCE per stop, resets on walking', () => {
    let s = apply(createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'B1' }), { type: 'START' });

    // Duplicate STEPS_WALKING while walking & playing is a no-op.
    assert.deepEqual(apply(s.state, { type: 'STEPS_WALKING' }), { state: s.state, effects: [] });

    // Step count updates monotonically even while already walking.
    const stepped = apply(s.state, { type: 'STEPS_WALKING', steps: 12 });
    assert.equal(stepped.state.steps, 12);
    assert.deepEqual(stepped.effects, []);

    // Stop while playing.
    s = apply(stepped.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.status, 'STOPPED');
    assert.equal(s.state.stopCycle, 1);
    assert.deepEqual(s.effects, [{ type: 'PAUSE_AUDIO', beatId: 'B1' }]);

    // Duplicate WALK_STOPPED is ignored.
    assert.deepEqual(apply(s.state, { type: 'WALK_STOPPED' }), { state: s.state, effects: [] });

    // Stale stopCycle timer is ignored.
    assert.deepEqual(apply(s.state, { type: 'STOP_LINE_TIMER', stopCycle: 99 }), {
      state: s.state,
      effects: [],
    });

    // First 6 s timer plays stop line once.
    s = apply(s.state, { type: 'STOP_LINE_TIMER', stopCycle: 1 });
    assert.equal(s.state.stopLinePlayed, true);
    assert.deepEqual(s.effects, [{ type: 'PLAY_STOP_LINE', beatId: 'B1', stopCount: 1 }]);

    // Second 6 s timer in the same stop is ignored.
    assert.deepEqual(apply(s.state, { type: 'STOP_LINE_TIMER', stopCycle: 1 }), {
      state: s.state,
      effects: [],
    });
    assert.deepEqual(apply(s.state, { type: 'STOP_LINE_TIMER' }), {
      state: s.state,
      effects: [],
    });

    // Walking resumes playback.
    s = apply(s.state, { type: 'STEPS_WALKING', steps: 20 });
    assert.equal(s.state.status, 'PLAYING');
    assert.equal(s.state.steps, 20);
    assert.deepEqual(s.effects, [
      { type: 'PLAY_AUDIO', kind: 'BEAT', beatId: 'B1', resume: true },
    ]);

    // Second stop can play the stop line once again (count 2).
    s = apply(s.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.stopCycle, 2);
    s = apply(s.state, { type: 'STOP_LINE_TIMER' });
    assert.deepEqual(s.effects, [{ type: 'PLAY_STOP_LINE', beatId: 'B1', stopCount: 2 }]);
  });

  it('allows standing during ASKING, LISTENING, THINKING and TAP_ANSWER', () => {
    let s = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    const seq = s.state.answerSeq;

    // ASKING
    s = apply(s.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.status, 'ASKING');
    assert.deepEqual(s.effects, []);
    // Another stop while already marked standing is a complete no-op.
    assert.deepEqual(apply(s.state, { type: 'WALK_STOPPED' }), { state: s.state, effects: [] });

    // LISTENING
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq });
    s = apply(s.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.status, 'LISTENING');
    assert.deepEqual(s.effects, []);

    // THINKING
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q1',
      seq,
      reason: 'SILENCE',
      clientAnswerId: 'cid-stand',
    });
    s = apply(s.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.status, 'THINKING');
    assert.deepEqual(s.effects, []);

    // STOP_LINE_TIMER outside STOPPED is ignored.
    assert.deepEqual(apply(s.state, { type: 'STOP_LINE_TIMER' }), {
      state: s.state,
      effects: [],
    });

    // TAP_ANSWER
    s = apply(s.state, { type: 'SPEECH_TIMEOUT', beatId: 'Q1', seq });
    assert.equal(s.state.status, 'TAP_ANSWER');
    s = apply(s.state, { type: 'WALK_STOPPED' });
    assert.equal(s.state.status, 'TAP_ANSWER');
    assert.deepEqual(s.effects, []);
  });

  it('retries once on UNCLEAR, then opens TAP_ANSWER on second UNCLEAR', () => {
    const firstThinking = advanceToThinking();
    const seq1 = firstThinking.state.answerSeq;

    let s = apply(firstThinking.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: seq1,
      outcome: 'UNCLEAR',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(s.state.status, 'ASKING');
    assert.equal(s.state.askingStage, 'REASK');
    assert.equal(s.state.retriesForBeat, 1);
    const seq2 = s.state.answerSeq;
    assert.ok(seq2 > seq1);
    assert.deepEqual(s.effects, [{ type: 'PLAY_AUDIO', kind: 'REASK', beatId: 'Q1' }]);

    // Re-ask finishes -> chime -> recording -> second UNCLEAR -> TAP_ANSWER.
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: seq2 });
    s = apply(s.state, {
      type: 'RECORDING_ENDED',
      beatId: 'Q1',
      seq: seq2,
      reason: 'SILENCE',
      clientAnswerId: 'cid-retry',
    });
    s = apply(s.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: seq2,
      outcome: 'UNCLEAR',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(s.state.status, 'TAP_ANSWER');
    assert.equal(s.state.tapReason, 'UNCLEAR');
    assert.deepEqual(s.effects[0].type, 'SHOW_TAPS');
  });

  it('opens TAP_ANSWER for NEEDS_TAP, malformed PROBLEM, and 5 s speech timeout', () => {
    const thinking = advanceToThinking();
    const seq = thinking.state.answerSeq;

    const needsTap = apply(thinking.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq,
      outcome: 'NEEDS_TAP',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(needsTap.state.status, 'TAP_ANSWER');
    assert.equal(needsTap.state.tapReason, 'NEEDS_TAP');

    const emptyProblem = apply(thinking.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq,
      outcome: 'PROBLEM',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(emptyProblem.state.status, 'TAP_ANSWER');
    assert.equal(emptyProblem.state.tapReason, 'NEEDS_TAP');

    // Stale timeout ignored.
    assert.deepEqual(apply(thinking.state, { type: 'SPEECH_TIMEOUT', beatId: 'Q1', seq: seq - 1 }), {
      state: thinking.state,
      effects: [],
    });

    const timedOut = apply(thinking.state, { type: 'SPEECH_TIMEOUT', beatId: 'Q1', seq });
    assert.equal(timedOut.state.status, 'TAP_ANSWER');
    assert.equal(timedOut.state.tapReason, 'TIMEOUT');
  });

  it('handles STOP outcome by saving progress and opening review immediately', () => {
    const thinking = advanceToThinking();
    const stopped = apply(thinking.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: thinking.state.answerSeq,
      outcome: 'STOP',
      clueKey: null,
      findings: [],
      source: 'voice',
    });
    assert.equal(stopped.state.status, 'ENDING');
    assert.equal(stopped.state.done, true);
    assert.deepEqual(stopped.effects.map((e) => e.type), ['SAVE_PROGRESS', 'OPEN_REVIEW']);
    assert.deepEqual(stopped.effects[1], { type: 'OPEN_REVIEW', reason: 'STOP_COMMAND' });
  });

  it('handles tap while LISTENING (stops recording) and duplicate tap rejection', () => {
    let s = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    const seq = s.state.answerSeq;
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    s = apply(s.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq });
    assert.equal(s.state.status, 'LISTENING');

    const tapped = apply(s.state, {
      type: 'TAP_CHOICE',
      beatId: 'Q1',
      seq,
      choice: 'STREETLIGHT',
      clientAnswerId: 'tap-light',
    });
    assert.equal(tapped.state.status, 'PLAYING');
    assert.equal(tapped.state.activeClueKey, 'STREETLIGHT');
    assert.deepEqual(tapped.effects.map((e) => e.type), [
      'STOP_RECORDING',
      'SEND_ANSWER',
      'SAVE_PROGRESS',
      'PLAY_AUDIO',
    ]);

    // Duplicate tap is ignored.
    assert.deepEqual(
      apply(tapped.state, {
        type: 'TAP_CHOICE',
        beatId: 'Q1',
        seq: tapped.state.answerSeq,
        choice: 'POTHOLE',
        clientAnswerId: 'tap-dup',
      }),
      { state: tapped.state, effects: [] },
    );
  });

  it('handles mic denied during READY, ASKING, chime and LISTENING', () => {
    // Mic denied from READY skips recording after Q1 finishes.
    let s = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'MIC_DENIED',
    });
    assert.equal(s.state.micDenied, true);
    // Duplicate MIC_DENIED is ignored.
    assert.deepEqual(apply(s.state, { type: 'MIC_DENIED' }), { state: s.state, effects: [] });

    s = apply(s.state, { type: 'START' });
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    assert.equal(s.state.status, 'TAP_ANSWER');
    assert.equal(s.state.tapReason, 'MIC_DENIED');

    // Mic denied mid-ASKING.
    let asking = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    asking = apply(asking.state, { type: 'MIC_DENIED' });
    assert.equal(asking.state.status, 'TAP_ANSWER');
    assert.equal(asking.state.tapReason, 'MIC_DENIED');
    assert.equal(asking.effects[0].type, 'PAUSE_AUDIO');

    // Mic denied mid-LISTENING.
    let listening = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    const seq = listening.state.answerSeq;
    listening = apply(listening.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    listening = apply(listening.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq });
    listening = apply(listening.state, { type: 'MIC_DENIED' });
    assert.equal(listening.state.status, 'TAP_ANSWER');
    assert.equal(listening.state.tapReason, 'MIC_DENIED');
    assert.equal(listening.effects[0].type, 'STOP_RECORDING');

    // Guard if micDenied flips while state is still on chime.
    const forcedChime: WalkState = {
      ...createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1', micDenied: true }),
      status: 'ASKING',
      askingStage: 'CHIME',
      answerSeq: 1,
    };
    const blocked = apply(forcedChime, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: 1 });
    assert.equal(blocked.state.status, 'TAP_ANSWER');
    assert.equal(blocked.state.tapReason, 'MIC_DENIED');
  });

  it('handles offline/online across question, listening, thinking and resume', () => {
    // Offline before question finishes opens taps instead of chime.
    let s = apply(
      createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1', online: false }),
      { type: 'START' },
    );
    // Duplicate offline event ignored.
    assert.deepEqual(apply(s.state, { type: 'NETWORK_CHANGED', online: false }), {
      state: s.state,
      effects: [],
    });
    s = apply(s.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    assert.equal(s.state.status, 'TAP_ANSWER');
    assert.equal(s.state.tapReason, 'OFFLINE');

    // Going online from offline is a state-only update.
    s = apply(s.state, { type: 'NETWORK_CHANGED', online: true });
    assert.equal(s.state.online, true);
    assert.deepEqual(s.effects, []);

    // Going offline during LISTENING stops recording and opens taps.
    let listening = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    const seq = listening.state.answerSeq;
    listening = apply(listening.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    listening = apply(listening.state, { type: 'CHIME_FINISHED', beatId: 'Q1', seq });
    listening = apply(listening.state, { type: 'NETWORK_CHANGED', online: false });
    assert.equal(listening.state.status, 'TAP_ANSWER');
    assert.equal(listening.state.tapReason, 'OFFLINE');
    assert.equal(listening.effects[0].type, 'STOP_RECORDING');

    // Going offline during THINKING opens taps and invalidates late voice reply.
    const thinking = advanceToThinking();
    const offThinking = apply(thinking.state, { type: 'NETWORK_CHANGED', online: false });
    assert.equal(offThinking.state.status, 'TAP_ANSWER');
    assert.equal(offThinking.state.tapReason, 'OFFLINE');

    // Going offline during CHIME opens taps.
    let chime = apply(createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' }), {
      type: 'START',
    });
    chime = apply(chime.state, { type: 'BEAT_FINISHED', beatId: 'Q1' });
    chime = apply(chime.state, { type: 'NETWORK_CHANGED', online: false });
    assert.equal(chime.state.status, 'TAP_ANSWER');
    assert.equal(chime.state.tapReason, 'OFFLINE');

    // Going offline during PLAYING keeps playing downloaded audio.
    const playing = apply(createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'B1' }), {
      type: 'START',
    });
    const offPlaying = apply(playing.state, { type: 'NETWORK_CHANGED', online: false });
    assert.equal(offPlaying.state.status, 'PLAYING');
    assert.equal(offPlaying.state.online, false);
    assert.deepEqual(offPlaying.effects, []);

    // Guard: RECORDING_ENDED while offline opens taps.
    const forcedListeningOffline: WalkState = {
      ...createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1', online: false }),
      status: 'LISTENING',
      answerSeq: 1,
    };
    const recOff = apply(forcedListeningOffline, {
      type: 'RECORDING_ENDED',
      beatId: 'Q1',
      seq: 1,
      reason: 'FINISHED',
      clientAnswerId: 'cid-off',
    });
    assert.equal(recOff.state.status, 'TAP_ANSWER');
    assert.equal(recOff.state.tapReason, 'OFFLINE');

    // Guard: CHIME_FINISHED while offline opens taps.
    const forcedChimeOffline: WalkState = {
      ...createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1', online: false }),
      status: 'ASKING',
      askingStage: 'CHIME',
      answerSeq: 1,
    };
    const chimeOff = apply(forcedChimeOffline, { type: 'CHIME_FINISHED', beatId: 'Q1', seq: 1 });
    assert.equal(chimeOff.state.status, 'TAP_ANSWER');
    assert.equal(chimeOff.state.tapReason, 'OFFLINE');
  });

  it('pauses and resumes cleanly from every non-terminal state', () => {
    const ready = createInitialState({ beats: SINGLE_QUESTION_BEATS, firstBeat: 'Q1' });
    const pausedReady = apply(ready, { type: 'PAUSE', reason: 'BACKGROUND' });
    assert.equal(pausedReady.state.status, 'PAUSED');
    assert.deepEqual(apply(pausedReady.state, { type: 'PAUSE', reason: 'USER' }), {
      state: pausedReady.state,
      effects: [],
    });
    assert.equal(apply(pausedReady.state, { type: 'RESUME' }).state.status, 'READY');
    // RESUME outside PAUSED is ignored.
    assert.deepEqual(apply(ready, { type: 'RESUME' }), { state: ready, effects: [] });

    // PLAYING (BEAT)
    const playingBeat = apply(createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'B1' }), {
      type: 'START',
    }).state;
    const pausedBeat = apply(playingBeat, { type: 'PAUSE', reason: 'CALL' });
    assert.deepEqual(pausedBeat.effects.map((e) => e.type), ['PAUSE_AUDIO', 'SAVE_PROGRESS']);
    const resumedBeat = apply(pausedBeat.state, { type: 'RESUME' });
    assert.equal(resumedBeat.state.status, 'PLAYING');
    assert.deepEqual(resumedBeat.effects, [
      { type: 'PLAY_AUDIO', kind: 'BEAT', beatId: 'B1', resume: true },
    ]);

    // PLAYING (CLUE) and STOPPED -> resume
    const thinking = advanceToThinking();
    const playingClue = apply(thinking.state, {
      type: 'ANSWER_RESULT',
      beatId: 'Q1',
      seq: thinking.state.answerSeq,
      outcome: 'PROBLEM',
      clueKey: 'POTHOLE',
      findings: [{ type: 'POTHOLE', confidence: 0.9, reportId: 'r-p' }],
      source: 'voice',
    }).state;
    const stoppedClue = apply(playingClue, { type: 'WALK_STOPPED' }).state;
    const resumedFromStopClue = apply(stoppedClue, { type: 'STEPS_WALKING' });
    assert.deepEqual(resumedFromStopClue.effects, [
      { type: 'PLAY_AUDIO', kind: 'CLUE', beatId: 'Q1', clueKey: 'POTHOLE', resume: true },
    ]);

    const pausedClue = apply(playingClue, { type: 'PAUSE', reason: 'USER' }).state;
    const resumedClue = apply(pausedClue, { type: 'RESUME' });
    assert.deepEqual(resumedClue.effects, [
      { type: 'PLAY_AUDIO', kind: 'CLUE', beatId: 'Q1', clueKey: 'POTHOLE', resume: true },
    ]);

    // STOPPED
    const pausedStopped = apply(stoppedClue, { type: 'PAUSE', reason: 'USER' }).state;
    assert.equal(apply(pausedStopped, { type: 'RESUME' }).state.status, 'STOPPED');

    // ASKING (QUESTION, REASK, CHIME)
    const askingQ = apply(ready, { type: 'START' }).state;
    const resumedQ = apply(apply(askingQ, { type: 'PAUSE', reason: 'USER' }).state, {
      type: 'RESUME',
    });
    assert.deepEqual(resumedQ.effects, [{ type: 'PLAY_AUDIO', kind: 'BEAT', beatId: 'Q1' }]);

    const askingReask: WalkState = { ...askingQ, askingStage: 'REASK' };
    const resumedReask = apply(apply(askingReask, { type: 'PAUSE', reason: 'USER' }).state, {
      type: 'RESUME',
    });
    assert.deepEqual(resumedReask.effects, [{ type: 'PLAY_AUDIO', kind: 'REASK', beatId: 'Q1' }]);

    const askingChime: WalkState = { ...askingQ, askingStage: 'CHIME' };
    const resumedChime = apply(apply(askingChime, { type: 'PAUSE', reason: 'USER' }).state, {
      type: 'RESUME',
    });
    assert.deepEqual(resumedChime.effects, [{ type: 'PLAY_AUDIO', kind: 'CHIME', beatId: 'Q1' }]);

    const askingNullStage: WalkState = { ...askingQ, askingStage: null };
    const resumedNullStage = apply(
      apply(askingNullStage, { type: 'PAUSE', reason: 'USER' }).state,
      { type: 'RESUME' },
    );
    assert.equal(resumedNullStage.state.askingStage, 'QUESTION');

    // LISTENING
    const listening = apply(askingChime, {
      type: 'CHIME_FINISHED',
      beatId: 'Q1',
      seq: askingChime.answerSeq,
    }).state;
    const pausedListening = apply(listening, { type: 'PAUSE', reason: 'CALL' });
    assert.equal(pausedListening.effects[0].type, 'STOP_RECORDING');
    const resumedListening = apply(pausedListening.state, { type: 'RESUME' });
    assert.equal(resumedListening.state.status, 'LISTENING');
    assert.ok(resumedListening.state.answerSeq > listening.answerSeq);
    assert.equal(resumedListening.effects[0].type, 'START_RECORDING');

    // THINKING (online & offline on resume)
    const pausedThinking = apply(thinking.state, { type: 'PAUSE', reason: 'BACKGROUND' }).state;
    assert.equal(apply(pausedThinking, { type: 'RESUME' }).state.status, 'THINKING');
    const pausedThinkingOffline = apply(pausedThinking, {
      type: 'NETWORK_CHANGED',
      online: false,
    }).state;
    const resumedThinkingOffline = apply(pausedThinkingOffline, { type: 'RESUME' });
    assert.equal(resumedThinkingOffline.state.status, 'TAP_ANSWER');
    assert.equal(resumedThinkingOffline.state.tapReason, 'OFFLINE');

    // TAP_ANSWER (with explicit and fallback tapReason)
    const tapState = apply(thinking.state, {
      type: 'SPEECH_TIMEOUT',
      beatId: 'Q1',
      seq: thinking.state.answerSeq,
    }).state;
    const resumedTap = apply(apply(tapState, { type: 'PAUSE', reason: 'USER' }).state, {
      type: 'RESUME',
    });
    assert.equal(resumedTap.state.status, 'TAP_ANSWER');
    assert.equal(resumedTap.effects[0].type, 'SHOW_TAPS');

    const tapNullReason: WalkState = { ...tapState, tapReason: null };
    const resumedTapDefault = apply(apply(tapNullReason, { type: 'PAUSE', reason: 'USER' }).state, {
      type: 'RESUME',
    });
    assert.deepEqual(resumedTapDefault.effects[0], {
      type: 'SHOW_TAPS',
      beatId: 'Q1',
      seq: tapNullReason.answerSeq,
      reason: 'NEEDS_TAP',
    });
  });

  it('ends early from every non-terminal state and ignores mismatched events', () => {
    const base = createInitialState({ beats: SAMPLE_BEATS, firstBeat: 'B1' });
    const playing = apply(base, { type: 'START' }).state;
    const stopped = apply(playing, { type: 'WALK_STOPPED' }).state;
    const paused = apply(playing, { type: 'PAUSE', reason: 'USER' }).state;
    const asking = apply(playing, { type: 'BEAT_FINISHED', beatId: 'B1' }).state;
    const chime = apply(asking, { type: 'BEAT_FINISHED', beatId: 'Q1' }).state;
    const listening = apply(chime, {
      type: 'CHIME_FINISHED',
      beatId: 'Q1',
      seq: chime.answerSeq,
    }).state;
    const thinking = advanceToThinking().state;
    const tap = apply(thinking, {
      type: 'SPEECH_TIMEOUT',
      beatId: 'Q1',
      seq: thinking.answerSeq,
    }).state;

    for (const st of [base, playing, stopped, paused, asking, listening, thinking, tap]) {
      const ended = apply(st, { type: 'END', steps: 42 });
      assert.equal(ended.state.status, 'ENDING');
      assert.equal(ended.state.done, true);
      assert.equal(ended.state.steps, 42);
      assert.ok(ended.effects.some((e) => e.type === 'SAVE_PROGRESS'));
      assert.ok(ended.effects.some((e) => e.type === 'OPEN_REVIEW' && e.reason === 'ENDED_EARLY'));
    }

    // Mismatched beat/seq guards produce no-ops.
    assert.deepEqual(apply(playing, { type: 'BEAT_FINISHED', beatId: 'WRONG' }), {
      state: playing,
      effects: [],
    });
    assert.deepEqual(apply(stopped, { type: 'BEAT_FINISHED', beatId: 'B1' }), {
      state: stopped,
      effects: [],
    });
    assert.deepEqual(
      apply(listening, {
        type: 'RECORDING_ENDED',
        beatId: 'WRONG',
        seq: listening.answerSeq,
        reason: 'SILENCE',
        clientAnswerId: 'bad',
      }),
      { state: listening, effects: [] },
    );
  });
});
