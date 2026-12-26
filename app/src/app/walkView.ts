import type { WalkView } from '../walk/controller/index.ts';

export type WalkScreenKind = 'loading' | 'pack-error' | 'walk' | 'listening' | 'thinking' | 'tap-answer' | 'clue';

export function chooseWalkScreen(view: Pick<WalkView, 'phase' | 'status' | 'clue' | 'error'>): WalkScreenKind {
  if (view.error === 'PACK') return 'pack-error';
  if (view.error === 'PLAYBACK') return 'walk'; // the only screen with a retry button
  if (view.phase === 'loading') return 'loading';
  // Pause and stop need their own controls, so they cover a clue that is still open.
  if (view.status === 'PAUSED' || view.status === 'STOPPED' || view.status === 'ENDING') return 'walk';
  if (view.clue) return 'clue';
  if (view.status === 'LISTENING') return 'listening';
  if (view.status === 'THINKING') return 'thinking';
  if (view.status === 'TAP_ANSWER') return 'tap-answer';
  return 'walk';
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}
