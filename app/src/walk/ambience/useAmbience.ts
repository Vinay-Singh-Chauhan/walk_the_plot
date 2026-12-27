import { useEffect, useMemo, useState } from 'react';
import type { WalkActions, WalkView } from '../controller/types.ts';
import { AmbienceEngine, type AmbienceVoices } from './engine.ts';
import { createBrowserVoices } from './synth.ts';

/** Turned off with localStorage `wtp.ambience = "off"` (for screen readers or recording clean audio). */
function ambienceAllowed(): boolean {
  try {
    return globalThis.localStorage?.getItem('wtp.ambience') !== 'off';
  } catch {
    return true;
  }
}

/**
 * The street's own sound under Tara: it follows the walk view and starts on the walker's own tap
 * (browsers allow sound only after a gesture). Returns the actions with that unlock folded in.
 */
export function useAmbience(
  view: WalkView,
  actions: WalkActions,
  createVoices: () => AmbienceVoices | null = createBrowserVoices,
): WalkActions {
  const [engine] = useState(() => {
    if (!ambienceAllowed()) return null;
    const voices = createVoices();
    return voices ? new AmbienceEngine(voices) : null;
  });

  useEffect(() => () => engine?.dispose(), [engine]);

  useEffect(() => {
    engine?.update({ phase: view.phase, status: view.status, walking: view.walking, cadenceSpm: view.cadenceSpm });
  }, [engine, view.phase, view.status, view.walking, view.cadenceSpm]);

  return useMemo(() => {
    if (!engine) return actions;
    const unlock = () => {
      engine.unlock();
    };
    return {
      ...actions,
      start: () => {
        unlock();
        actions.start();
      },
      resume: () => {
        unlock();
        actions.resume();
      },
      setWalking: (walking: boolean) => {
        unlock();
        actions.setWalking(walking);
      },
      retry: () => {
        unlock();
        actions.retry();
      },
    };
  }, [engine, actions]);
}
