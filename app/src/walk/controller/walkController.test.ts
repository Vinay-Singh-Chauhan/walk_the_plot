import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client.ts';
import type { ContentPack } from '../../api/contentPack.ts';
import { WakeLockManager } from '../../story/index.ts';
import {
  DEMO_PACK,
  DENIED,
  GRANTED,
  clipName,
  createHarness,
  createWalk,
  finishClip,
  reachListening,
  reachQuestionEnd,
  settle,
  startWalk,
  voiceResult,
} from './testHarness.ts';

/** The demo story with a second question, for ordering and resume. */
function twoQuestionPack(): ContentPack {
  const pack = structuredClone(DEMO_PACK);
  const question = pack.beats.find((beat) => beat.type === 'QUESTION');
  if (question?.type !== 'QUESTION') throw new Error('The demo pack has no question');
  const second = { ...structuredClone(question), id: 'Q2', next: question.next };
  question.next = 'Q2';
  pack.beats.splice(pack.beats.indexOf(question) + 1, 0, second);
  return pack;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the real demo pack, start to ending', () => {
  it('plays every beat, turns the spoken answer into a clue and drafts, and finishes once', async () => {
    const h = createHarness();
    const { walk, onEnded, view } = createWalk(h, { session: { isDemo: true }, access: DENIED });
    expect(view().phase).toBe('loading');
    await walk.load();
    expect(view()).toMatchObject({ phase: 'ready', status: 'READY', manualSwitch: true, beatTotal: 4 });

    walk.start();
    expect(h.unlock).toHaveBeenCalledTimes(1);
    await settle();
    expect(view()).toMatchObject({ phase: 'active', status: 'PLAYING', beatIndex: 0, walking: true });
    expect(clipName(h)).toBe('demo_intro.mp3');
    await settle(5000);
    expect(view().steps).toBeGreaterThan(3);

    await finishClip(h);
    expect(view()).toMatchObject({ status: 'ASKING', beatIndex: 1 });
    await finishClip(h);
    h.chime.finishCurrent();
    await settle();
    expect(view().status).toBe('LISTENING');
    await settle(1000);
    expect(view().voiceLevel).toBeGreaterThan(0);
    await settle(1000);

    expect(view().clue).toEqual({
      key: 'POTHOLE',
      line: expect.stringContaining('Gadda!'),
      findings: ['POTHOLE', 'STREETLIGHT'],
      transcript: 'gadda hai, light bhi band',
    });
    expect(view()).toMatchObject({ cluesCount: 1, draftsCount: 2 });
    await finishClip(h);
    expect(clipName(h)).toBe('demo_reveal.mp3');
    expect(view().clue).toBeNull();
    await finishClip(h);
    expect(clipName(h)).toBe('demo_hook.mp3');
    await finishClip(h);

    expect(view()).toMatchObject({ phase: 'ended', status: 'ENDING' });
    expect(onEnded).toHaveBeenCalledTimes(1);
    const info = onEnded.mock.calls[0][0];
    expect(info).toMatchObject({
      reason: 'COMPLETED',
      cluesCount: 1,
      draftsCount: 2,
      quote: 'gadda hai, light bhi band',
      suspect: null,
    });
    expect(info.steps).toBeGreaterThan(3);
    expect(info.activeSeconds).toBeGreaterThanOrEqual(6);
    expect(h.calls.finish).toHaveBeenCalledTimes(1);
    expect(h.calls.finish).toHaveBeenCalledWith(
      'walk-1',
      'token-1',
      { steps: info.steps, activeSeconds: info.activeSeconds },
      expect.anything(),
    );
    expect(h.createRecorder).not.toHaveBeenCalled();
    expect(h.createSensorMotion).not.toHaveBeenCalled();
    expect(h.readFix).not.toHaveBeenCalled();
    walk.dispose();
  });
});

describe('permissions', () => {
  it('finishes with everything denied, using taps and the switch, without claiming steps', async () => {
    const h = createHarness();
    const { walk, onEnded, view } = await startWalk(h, { access: DENIED });
    expect(view().manualSwitch).toBe(true);

    walk.setWalking(false);
    await settle(100);
    expect(view()).toMatchObject({ status: 'STOPPED', walking: false });
    walk.setWalking(true);
    await settle(100);
    expect(view()).toMatchObject({ status: 'PLAYING', walking: true });

    await reachQuestionEnd(h);
    expect(view()).toMatchObject({ status: 'TAP_ANSWER', tapReason: 'MIC_DENIED' });
    walk.submitTap('GARBAGE');
    walk.submitTap('CLEAR');
    await settle();
    expect(view().clue).toMatchObject({ key: 'GARBAGE', findings: ['GARBAGE'], transcript: null });
    expect(h.calls.tap).toHaveBeenCalledTimes(1);
    expect(h.calls.tap.mock.calls[0][2]).toEqual({
      clientAnswerId: expect.any(String),
      beatId: 'Q1',
      choice: 'GARBAGE',
    });

    walk.continueAfterClue();
    await settle();
    await finishClip(h);
    await finishClip(h);
    expect(onEnded).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'COMPLETED', steps: 0, cluesCount: 1, draftsCount: 1 }),
    );
    expect(h.createRecorder).not.toHaveBeenCalled();
    expect(h.readFix).not.toHaveBeenCalled();
    walk.dispose();
  });

  it('goes to taps when the microphone cannot open, whatever the reason', async () => {
    const h = createHarness();
    h.recorder.setNextError(new Error('Could not open microphone stream'));
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    expect(view().status).toBe('TAP_ANSWER');
    walk.dispose();
  });

  it('gives a walker who stands still after answering four seconds before stopping', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    const base = performance.now();
    const stand = (t: number): void => {
      h.sensor.emit(base + t, 0, 9.81, 0);
    };
    stand(0);
    expect(view().status).toBe('PLAYING');
    await reachListening(h);
    stand(20_000);
    h.recorder.finish();
    await settle();
    expect(view().clue).not.toBeNull();
    stand(20_100);
    expect(view().status).toBe('PLAYING');
    stand(24_100);
    expect(view()).toMatchObject({ status: 'STOPPED', walking: false, manualSwitch: false });
    walk.dispose();
  });
});

describe('recording', () => {
  it('opens the microphone only after the chime ends', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    await reachQuestionEnd(h);
    expect(h.chime.playCalls).toHaveLength(1);
    expect(h.recorder.calls).toHaveLength(0);
    h.chime.finishCurrent();
    await settle();
    expect(h.recorder.calls).toHaveLength(1);
    expect(view()).toMatchObject({ status: 'LISTENING', secondsRemaining: 12 });
    await settle(3000);
    expect(view().secondsRemaining).toBe(9);
    walk.dispose();
  });

  it('listens again only after a new chime when a paused answer resumes', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    walk.pause();
    await settle();
    expect(view().status).toBe('PAUSED');
    walk.resume();
    await settle();
    expect(h.recorder.calls).toHaveLength(1);
    h.chime.finishCurrent();
    await settle();
    expect(h.recorder.calls).toHaveLength(2);
    walk.dispose();
  });

  it('switches from listening to taps without sending the recording', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    walk.useTapInstead();
    await settle();
    expect(view()).toMatchObject({ status: 'TAP_ANSWER', tapReason: 'NEEDS_TAP' });
    expect(clipName(h)).toBe('needs_tap_1.mp3');
    expect(h.calls.voice).not.toHaveBeenCalled();
    walk.dispose();
  });

  it('sends what was said when the walker taps to finish', async () => {
    const h = createHarness();
    const { walk } = await startWalk(h);
    await reachListening(h);
    walk.finishSpeaking();
    await settle();
    expect(h.calls.voice).toHaveBeenCalledTimes(1);
    walk.dispose();
  });
});

describe('late and failed answers', () => {
  it('opens taps after five seconds and ignores the late result', async () => {
    const h = createHarness();
    let reply: () => void = () => undefined;
    h.calls.voice.mockImplementation(
      (_walk, _token, input) =>
        new Promise((resolve) => {
          reply = () => {
            resolve(voiceResult(input));
          };
        }),
    );
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    h.recorder.finish();
    await settle(4900);
    expect(view().status).toBe('THINKING');
    await settle(200);
    expect(view()).toMatchObject({ status: 'TAP_ANSWER', tapReason: 'TIMEOUT' });
    walk.submitTap('CLEAR');
    reply();
    await settle();
    expect(view().clue).toMatchObject({ key: 'CLEAR', findings: [], transcript: null });
    expect(view().draftsCount).toBe(0);
    walk.dispose();
  });

  it('opens taps when the answer call fails', async () => {
    const h = createHarness();
    h.calls.voice.mockRejectedValue(new ApiError(500, null));
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    h.recorder.finish();
    await settle();
    expect(view().status).toBe('TAP_ANSWER');
    walk.dispose();
  });

  it('opens taps after a pause while thinking, because the request was dropped', async () => {
    const h = createHarness();
    h.calls.voice.mockImplementation(() => new Promise(() => undefined));
    const { walk, view } = await startWalk(h);
    await reachListening(h);
    h.recorder.finish();
    await settle();
    walk.pause();
    await settle();
    walk.resume();
    await settle();
    expect(view().status).toBe('TAP_ANSWER');
    walk.dispose();
  });

  it('does not queue a tap the server has already decided about', async () => {
    const h = createHarness();
    h.calls.tap.mockRejectedValue(new ApiError(409, null));
    const { walk, view } = await startWalk(h, { access: DENIED });
    await reachQuestionEnd(h);
    walk.submitTap('POTHOLE');
    await settle();
    expect(view()).toMatchObject({ status: 'PLAYING', queuedCount: 0 });
    walk.dispose();
  });
});

describe('location', () => {
  it('reads one fix when the walker answers and sends it with the answer', async () => {
    const h = createHarness();
    const { walk } = await startWalk(h);
    await reachQuestionEnd(h);
    expect(h.readFix).not.toHaveBeenCalled();
    h.chime.finishCurrent();
    await settle();
    h.recorder.finish();
    await settle();
    expect(h.readFix).toHaveBeenCalledTimes(1);
    expect(h.calls.voice.mock.calls[0][2]).toMatchObject({ lat: 12.9, lng: 77.6, accuracyM: 9 });
    walk.dispose();
  });

  it('sends the answer without a position when the fix is slow', async () => {
    const h = createHarness();
    h.readFix.mockImplementation(() => new Promise(() => undefined));
    const { walk } = await startWalk(h);
    await reachListening(h);
    h.recorder.finish();
    await settle(1100);
    expect(h.calls.voice).toHaveBeenCalledTimes(1);
    expect(h.calls.voice.mock.calls[0][2]).not.toHaveProperty('lat');
    walk.dispose();
  });
});

describe('offline', () => {
  it('queues taps with their IDs and sends them in order, before finishing', async () => {
    const h = createHarness(twoQuestionPack());
    const { walk, onEnded, view } = await startWalk(h);
    h.network.set(false);
    for (const choice of ['POTHOLE', 'CLEAR'] as const) {
      if (choice === 'POTHOLE') await finishClip(h);
      await finishClip(h);
      expect(view()).toMatchObject({ status: 'TAP_ANSWER', tapReason: 'OFFLINE', online: false });
      walk.submitTap(choice);
      await settle();
      await finishClip(h);
    }
    expect(view().queuedCount).toBe(2);
    const queued = await h.store.listPendingTaps('walk-1');
    await finishClip(h);
    await finishClip(h);
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(h.log).toEqual([]);

    walk.dispose();
    h.network.set(true);
    await settle();
    expect(h.log).toEqual(['tap:Q1', 'tap:Q2', 'finish']);
    expect(h.calls.tap.mock.calls.map(([, , tap]) => tap.clientAnswerId)).toEqual(
      queued.map((tap) => tap.clientAnswerId),
    );
    h.network.set(true);
    await settle(200_000);
    expect(h.calls.finish).toHaveBeenCalledTimes(1);
    expect(h.network.listeners.size).toBe(0);
  });

  it('keeps an online tap that failed and sends it again with the same ID', async () => {
    const h = createHarness();
    h.calls.tap.mockRejectedValueOnce(new ApiError(503, null));
    const { walk, view } = await startWalk(h, { access: DENIED });
    await reachQuestionEnd(h);
    walk.submitTap('POTHOLE');
    await settle();
    expect(view()).toMatchObject({ status: 'PLAYING', queuedCount: 1 });
    await settle(2000);
    expect(view().queuedCount).toBe(0);
    const ids = h.calls.tap.mock.calls.map(([, , tap]) => tap.clientAnswerId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    walk.dispose();
  });
});

describe('a clip that is not on the phone', () => {
  it('shows its caption for as long as it would play when offline, then goes on', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    h.network.set(false);
    h.audio.failCurrent(new Error('not downloaded'));
    expect(view()).toMatchObject({ status: 'PLAYING', error: null, caption: DEMO_PACK.beats[0].audio.caption });
    await settle(DEMO_PACK.beats[0].audio.durationMs - 100);
    expect(view().status).toBe('PLAYING');
    walk.pause();
    await settle(1000);
    expect(view().status).toBe('PAUSED');
    walk.resume();
    await settle();
    h.audio.failCurrent(new Error('not downloaded'));
    await settle(DEMO_PACK.beats[0].audio.durationMs);
    expect(view().status).toBe('ASKING');
    walk.dispose();
  });
});

describe('finishing', () => {
  it('shows the ending when finish fails, and tries again until it works', async () => {
    const h = createHarness();
    h.calls.finish.mockRejectedValueOnce(new Error('network'));
    const { walk, onEnded, view } = await startWalk(h);
    walk.end();
    await settle();
    expect(view().phase).toBe('ended');
    expect(onEnded).toHaveBeenCalledWith(expect.objectContaining({ reason: 'ENDED_EARLY' }));
    await settle(2000);
    expect(h.calls.finish).toHaveBeenCalledTimes(2);
    await settle(300_000);
    expect(h.calls.finish).toHaveBeenCalledTimes(2);
    walk.dispose();
  });

  it('does not hold the ending back when finish hangs', async () => {
    const h = createHarness();
    h.calls.finish.mockImplementation(() => new Promise(() => undefined));
    const { walk, onEnded } = await startWalk(h);
    walk.end();
    await settle(2000);
    expect(onEnded).toHaveBeenCalledTimes(1);
    walk.dispose();
  });

  it('ends when the walker asks to stop', async () => {
    const h = createHarness();
    h.calls.voice.mockImplementation(async (_walk, _token, input) =>
      voiceResult(input, { outcome: 'STOP', findings: [], clueKey: null }),
    );
    const { walk, onEnded } = await startWalk(h);
    await reachListening(h);
    h.recorder.finish();
    await settle();
    expect(onEnded).toHaveBeenCalledWith(expect.objectContaining({ reason: 'STOP_COMMAND' }));
    walk.dispose();
  });
});

describe('a finish the server has not confirmed', () => {
  it('stays owed after the app closes offline, with its numbers', async () => {
    const h = createHarness();
    const { walk } = await startWalk(h, { access: DENIED });
    await settle(5000);
    h.network.set(false);
    walk.end();
    await settle(3000);
    walk.dispose();
    const saved = await h.store.getWalk('walk-1');
    expect(saved).toMatchObject({ ended: true, finishOwed: true });
    expect(saved?.activeSeconds).toBeGreaterThanOrEqual(5);
  });

  it('is settled once the server has it', async () => {
    const h = createHarness();
    const { walk } = await startWalk(h, { access: DENIED });
    walk.end();
    await settle(100);
    expect(await h.store.getWalk('walk-1')).toMatchObject({ ended: true, finishOwed: false });
    walk.dispose();
  });
});

describe('resume', () => {
  it('carries on counting active time', async () => {
    const first = createHarness();
    const before = await startWalk(first, { access: DENIED });
    await settle(7000);
    before.walk.pause();
    await settle();
    const counted = before.view().activeSeconds;
    expect(counted).toBeGreaterThanOrEqual(7);
    before.walk.dispose();
    const again = createHarness(DEMO_PACK, first.store);
    const { walk, view } = await startWalk(again, { access: DENIED, resumeFromSaved: true });
    await settle(2000);
    expect(view().activeSeconds).toBeGreaterThanOrEqual(counted + 2);
    walk.dispose();
  });

  it('starts again after the last completed beat, with its counts, from the pinned pack', async () => {
    const first = createHarness(twoQuestionPack());
    const before = await startWalk(first, { access: DENIED });
    await reachQuestionEnd(first);
    before.walk.submitTap('POTHOLE');
    await settle();
    await finishClip(first);
    before.walk.dispose();
    await settle();

    const h = createHarness(DEMO_PACK, first.store);
    const { walk, view } = await startWalk(h, { access: DENIED, resumeFromSaved: true });
    expect(h.fetchPack).not.toHaveBeenCalled();
    expect(clipName(h)).toBe('Q1.mp3');
    expect(view()).toMatchObject({ status: 'ASKING', beatIndex: 2, beatTotal: 5, cluesCount: 1, draftsCount: 1 });
    walk.end();
    await settle();
    const saved = await h.store.getWalk('walk-1');
    expect(saved).toMatchObject({ ended: true, acceptedBeats: ['Q1'], language: 'hi-IN' });
    expect(saved?.completedBeats).toEqual(['demo_intro', 'Q1']);
    walk.dispose();
  });

  it('does not ask an answered question again', async () => {
    const first = createHarness();
    const before = await startWalk(first, { access: DENIED });
    await reachQuestionEnd(first);
    before.walk.submitTap('CLEAR');
    await settle();
    before.walk.dispose();

    const h = createHarness(DEMO_PACK, first.store);
    const { walk } = await startWalk(h, { access: DENIED, resumeFromSaved: true });
    expect(clipName(h)).toBe('demo_reveal.mp3');
    walk.dispose();
  });

  it('adds new steps to the saved ones', async () => {
    const h = createHarness();
    const first = await startWalk(h, { session: { isDemo: true } });
    await settle(10_000);
    await finishClip(h);
    const saved = first.view().steps;
    first.walk.dispose();
    const { walk, view } = await startWalk(createHarness(DEMO_PACK, h.store), {
      session: { isDemo: true },
      resumeFromSaved: true,
    });
    expect(saved).toBeGreaterThan(5);
    expect(view().steps).toBe(saved);
    await settle(3000);
    expect(view().steps).toBeGreaterThan(saved);
    walk.dispose();
  });
});

describe('errors', () => {
  it('reports a pack that cannot load and recovers on retry', async () => {
    const h = createHarness();
    h.fetchPack.mockRejectedValueOnce(new Error('offline'));
    const { walk, view } = createWalk(h);
    await walk.load();
    expect(view()).toMatchObject({ phase: 'error', error: 'PACK' });
    walk.retry();
    await settle();
    expect(view()).toMatchObject({ phase: 'ready', error: null });
    walk.dispose();
  });

  it('holds on a story clip that cannot play and plays it on retry', async () => {
    const h = createHarness();
    const { walk, view } = await startWalk(h);
    h.audio.failCurrent(new Error('decode'));
    expect(view()).toMatchObject({ phase: 'active', error: 'PLAYBACK' });
    walk.retry();
    await settle();
    expect(view().error).toBeNull();
    expect(clipName(h)).toBe('demo_intro.mp3');
    await finishClip(h);
    expect(view().status).toBe('ASKING');
    walk.dispose();
  });

  it('starts as soon as the pack is ready when Start was tapped early', async () => {
    const h = createHarness();
    const { walk, view } = createWalk(h);
    const loading = walk.load();
    walk.start();
    expect(h.unlock).toHaveBeenCalledTimes(1);
    await loading;
    await settle();
    expect(view()).toMatchObject({ phase: 'active', status: 'PLAYING' });
    walk.dispose();
  });
});

describe('dispose', () => {
  it('aborts an open recording, releases everything and tells nobody', async () => {
    const h = createHarness();
    const { walk, onEnded } = await startWalk(h, { access: GRANTED });
    await reachListening(h);
    const listener = vi.fn();
    walk.subscribe(listener);
    walk.dispose();
    walk.dispose();
    await settle(60_000);
    expect(listener).not.toHaveBeenCalled();
    expect(onEnded).not.toHaveBeenCalled();
    expect(h.calls.voice).not.toHaveBeenCalled();
    expect(h.calls.finish).not.toHaveBeenCalled();
    expect(h.disposeAudio).toHaveBeenCalledTimes(1);
    expect(h.network.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('walking with the screen off', () => {
  it('says so only while something keeps the walk going', async () => {
    const h = createHarness();
    let held = false;
    class ScreenOffLock extends WakeLockManager {
      override acquire(): Promise<boolean> {
        held = true;
        return Promise.resolve(true);
      }
      override release(): Promise<void> {
        held = false;
        return Promise.resolve();
      }
      override worksScreenOff(): boolean {
        return held;
      }
    }
    const ports = { ...h, ports: { ...h.ports, createWakeLock: () => new ScreenOffLock() } };
    const { walk, view } = await startWalk(ports);
    expect(view().screenOffWorks).toBe(true);
    walk.pause();
    await settle();
    expect(view().screenOffWorks).toBe(false);
    walk.resume();
    await settle();
    expect(view()).toMatchObject({ status: 'PLAYING', screenOffWorks: true });
    walk.end();
    await settle();
    expect(held).toBe(false);
  });

  it('pauses for a phone call, once, and lets the walker resume', async () => {
    const h = createHarness();
    let call = (): void => undefined;
    const stopListening = vi.fn();
    const onPhoneCall = (listener: () => void) => {
      call = listener;
      return stopListening;
    };
    const { walk, view } = await startWalk({ ...h, ports: { ...h.ports, onPhoneCall } });
    call();
    call();
    await settle();
    expect(view().status).toBe('PAUSED');
    walk.resume();
    await settle();
    expect(view().status).toBe('PLAYING');
    walk.dispose();
    expect(stopListening).toHaveBeenCalledTimes(1);
  });
});

describe('the caption line', () => {
  it('follows the audio and starts again with the next clip', async () => {
    const h = createHarness();
    const { view } = await startWalk(h);
    const intro = DEMO_PACK.beats[0].audio;
    expect(view()).toMatchObject({ caption: intro.caption, captionLine: 0 });
    h.audio.seek(intro.durationMs / 1000 - 0.1);
    await settle(300);
    expect(view().captionLine).toBeGreaterThan(1);
    await finishClip(h);
    expect(view().captionLine).toBe(0);
  });
});

/** The demo story under the full case's name, with its reveal as B5, so the accusation comes before it. */
function accusationPack(): ContentPack {
  const pack = structuredClone(DEMO_PACK);
  pack.packId = 'gayab-ghanti-hi';
  for (const beat of pack.beats) {
    if (beat.id === 'demo_reveal') beat.id = 'B5';
    if (beat.type !== 'ENDING' && beat.next === 'demo_reveal') beat.next = 'B5';
  }
  return pack;
}

describe('the accusation before the receipt', () => {
  it('holds B5 until the walker names a suspect and Tara answers, then plays it', async () => {
    const h = createHarness(accusationPack());
    const { walk, view } = createWalk(h, {
      session: { isDemo: true, packId: 'gayab-ghanti-hi' },
      access: DENIED,
      showsAccusation: true,
    });
    await walk.load();
    walk.start();
    await settle();
    await reachListening(h);
    await settle(2000);
    expect(view().clue?.key).toBe('POTHOLE');
    await finishClip(h);

    expect(view().accusation).toEqual({ suspects: ['RAJU', 'BHATIA', 'RAMU'], choice: null });
    expect(h.audio.currentUrl).toBe('/drown/hi/accuse-ask.mp3');
    await finishClip(h);
    expect(view().accusation?.choice).toBeNull();

    walk.accuse('RAMU');
    await settle();
    expect(view().accusation?.choice).toBe('RAMU');
    expect(h.audio.currentUrl).toBe('/drown/hi/accuse-ramu.mp3');
    await finishClip(h);

    expect(view().accusation).toBeNull();
    // The reveal beat, renamed B5 here, keeps its own audio file.
    expect(clipName(h)).toBe('demo_reveal.mp3');
    walk.dispose();
  });

  it('never holds the story when the page cannot show the question', async () => {
    const h = createHarness(accusationPack());
    const { walk, view } = createWalk(h, { session: { isDemo: true, packId: 'gayab-ghanti-hi' }, access: DENIED });
    await walk.load();
    walk.start();
    await settle();
    await reachListening(h);
    await settle(2000);
    await finishClip(h);
    expect(view().accusation).toBeNull();
    expect(clipName(h)).toBe('demo_reveal.mp3');
    walk.dispose();
  });

  it('never asks in the short desk demo', async () => {
    const h = createHarness();
    const { walk, view } = createWalk(h, { session: { isDemo: true }, access: DENIED });
    await walk.load();
    walk.start();
    await settle();
    await reachListening(h);
    await settle(2000);
    await finishClip(h);
    expect(view().accusation).toBeNull();
    expect(clipName(h)).toBe('demo_reveal.mp3');
    walk.dispose();
  });
});
