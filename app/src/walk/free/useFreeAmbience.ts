import { useEffect, useState } from 'react';
import { AmbienceEngine } from '../ambience/index.ts';
import { createBrowserVoices } from '../ambience/synth.ts';
import type { FreeWalkView } from './freeWalk.ts';

function ambienceAllowed(): boolean {
  try {
    return globalThis.localStorage?.getItem('wtp.ambience') !== 'off';
  } catch {
    return true;
  }
}

/** The street's own sounds for a free walk. Returns the unlock to call from the walker's tap. */
export function useFreeAmbience(view: FreeWalkView): () => void {
  const [engine] = useState(() => {
    if (!ambienceAllowed()) return null;
    const voices = createBrowserVoices();
    return voices ? new AmbienceEngine(voices) : null;
  });

  useEffect(() => () => engine?.dispose(), [engine]);

  useEffect(() => {
    engine?.update({
      phase: view.phase === 'paused' ? 'active' : view.phase,
      status: view.phase === 'paused' ? 'PAUSED' : view.walking ? 'PLAYING' : 'STOPPED',
      walking: view.walking,
      cadenceSpm: view.cadenceSpm,
    });
  }, [engine, view.phase, view.walking, view.cadenceSpm]);

  return () => engine?.unlock();
}
