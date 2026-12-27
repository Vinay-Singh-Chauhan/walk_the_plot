import type { WalkStatus } from '../state/types.ts';

/** What the street sounds like for one moment of the walk. Levels are 0..1 of the street's full volume. */
export interface AmbienceMix {
  /** Street bed: distant traffic and murmur. */
  readonly bed: number;
  /** Footsteps matched to the walker's cadence. */
  readonly footsteps: boolean;
  /** Occasional street events: a scooter, chai glasses, a pressure cooker. */
  readonly events: boolean;
  /** One odd sound, once, a moment after the walker stops. */
  readonly oddOnStop: boolean;
}

export interface AmbienceInput {
  readonly phase: 'loading' | 'ready' | 'active' | 'ended' | 'error';
  readonly status: WalkStatus;
  readonly walking: boolean;
}

const SILENT: AmbienceMix = { bed: 0, footsteps: false, events: false, oddOnStop: false };

/**
 * The street lowers itself whenever Tara speaks, goes quiet when the walker stops, and is fully silent
 * while the microphone listens, so the street never ends up in the walker's answer.
 */
export function ambienceMix({ phase, status, walking }: AmbienceInput): AmbienceMix {
  if (phase !== 'active') return SILENT;
  switch (status) {
    case 'PLAYING':
      return walking
        ? { bed: 0.45, footsteps: true, events: true, oddOnStop: false }
        : { bed: 0.15, footsteps: false, events: false, oddOnStop: true };
    case 'STOPPED':
      return { bed: 0.15, footsteps: false, events: false, oddOnStop: true };
    case 'ASKING':
      return { bed: 0.25, footsteps: false, events: false, oddOnStop: false };
    case 'THINKING':
    case 'TAP_ANSWER':
      return { bed: 0.3, footsteps: walking, events: false, oddOnStop: false };
    case 'LISTENING':
    case 'READY':
    case 'PAUSED':
    case 'ENDING':
      return SILENT;
  }
}

/** Seconds between footsteps for a cadence in steps per minute; a steady default when the cadence is unknown. */
export function stepInterval(cadenceSpm: number): number {
  const spm = cadenceSpm > 0 ? Math.min(140, Math.max(70, cadenceSpm)) : 105;
  return 60 / spm;
}
