/** The brass bell of Case 1. It is part of every build, the Android app included. */
export const BELL_URL = '/packs/gayab-ghanti-en/v1/sfx/bell.wav';
/** The bell rings for 1.2 s; the opening cuts it here. */
export const BELL_CUT_MS = 550;
const HUSH_MS = 650;

export interface OpeningSound {
  /** Rejects when the browser wants a tap first. `onDone` runs once Tara has spoken, or could not. */
  play(onDone: () => void): Promise<void>;
  stop(): void;
}

/** One bell that is cut off, a moment of silence, then Tara. One element, so a single tap unlocks both. */
export function createOpeningSound(locale: string, audio: HTMLAudioElement = new Audio()): OpeningSound {
  const timers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;
  const stop = (): void => {
    stopped = true;
    timers.forEach(clearTimeout);
    audio.pause();
  };
  return {
    async play(onDone) {
      stopped = false;
      audio.src = BELL_URL;
      await audio.play();
      if (stopped) return;
      timers.push(
        setTimeout(() => audio.pause(), BELL_CUT_MS),
        setTimeout(() => {
          audio.src = `/opening/${locale}.mp3`;
          audio.onended = onDone;
          audio.onerror = onDone;
          audio.play().catch(onDone);
        }, BELL_CUT_MS + HUSH_MS),
      );
    },
    stop,
  };
}

/** The whole bell, once, for the ending of Case 1. Silence is fine if the browser refuses. */
export function ringBell(): () => void {
  try {
    const audio = new Audio(BELL_URL);
    void audio.play()?.catch(() => undefined);
    return () => audio.pause();
  } catch {
    return () => undefined;
  }
}
