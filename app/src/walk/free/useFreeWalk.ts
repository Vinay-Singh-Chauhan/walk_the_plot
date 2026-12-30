import { useEffect, useState, useSyncExternalStore } from 'react';
import { sharedActivityLog } from '../../activity/index.ts';
import { DemoMotionSource } from '../../demo/index.ts';
import { WebMotionSource } from '../../platform/motion/index.ts';
import { createWalkWakeLock, onPhoneCall } from '../../platform/pocket/index.ts';
import { FreeWalkController, type FreeWalkPorts, type FreeWalkView } from './freeWalk.ts';

export function createBrowserFreeWalkPorts(): FreeWalkPorts {
  return {
    createSensorMotion: () => new WebMotionSource(),
    createSwitchMotion: () => new DemoMotionSource(),
    createWakeLock: createWalkWakeLock,
    onPhoneCall,
    activity: sharedActivityLog(),
    now: () => Date.now(),
  };
}

/** One free walk for the life of the page that shows it. */
export function useFreeWalk(createPorts: () => FreeWalkPorts = createBrowserFreeWalkPorts): {
  readonly view: FreeWalkView;
  readonly walk: FreeWalkController;
} {
  const [walk] = useState(() => new FreeWalkController(createPorts()));
  useEffect(() => () => walk.dispose(), [walk]);
  const view = useSyncExternalStore(walk.subscribe, walk.getView, walk.getView);
  return { view, walk };
}
