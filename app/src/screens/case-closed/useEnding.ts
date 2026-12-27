import { useEffect, useRef, useState } from 'react';
import { ringBell } from '../../cold-open/index.ts';

export const LAMP_COUNT = 6;
const LAMP_EVERY_MS = 380;
/** A breath after the last lamp, before the card comes in. */
const HOLD_MS = 500;

export interface Ending {
  readonly playing: boolean;
  /** Undefined means all of them. */
  readonly litLamps: number | undefined;
}

/** Lights the lamps one by one, about three seconds in all. `wanted` counts only on the first render. */
export function useEnding(wanted: boolean, withBell: boolean, onShown?: () => void): Ending {
  const [lit, setLit] = useState(wanted ? 0 : null);
  const shown = useRef(onShown);
  const [start] = useState({ wanted, withBell });

  useEffect(() => {
    shown.current?.();
    if (!start.wanted) return;
    const silence = start.withBell ? ringBell() : undefined;
    const timers = Array.from({ length: LAMP_COUNT }, (_, i) =>
      setTimeout(() => setLit(i + 1), (i + 1) * LAMP_EVERY_MS),
    );
    timers.push(setTimeout(() => setLit(null), LAMP_COUNT * LAMP_EVERY_MS + HOLD_MS));
    return () => {
      timers.forEach(clearTimeout);
      silence?.();
    };
  }, [start]);

  return { playing: lit !== null, litLamps: lit ?? undefined };
}
