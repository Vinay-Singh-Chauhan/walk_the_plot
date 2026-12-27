import { useEffect, useState, useSyncExternalStore } from 'react';
import { createBrowserPorts, type WalkPorts } from './ports.ts';
import type { UseWalkOptions, WalkActions, WalkView } from './types.ts';
import { WalkHost } from './walkHost.ts';
import { useAmbience } from '../ambience/useAmbience.ts';

export function useWalkWithPorts(
  options: UseWalkOptions,
  createPorts: () => WalkPorts,
): { readonly view: WalkView; readonly actions: WalkActions } {
  const { session, access, onEnded } = options;
  const [host, setHost] = useState(() => new WalkHost(options, createPorts));
  if (host.walkId !== session.walkId) setHost(new WalkHost(options, createPorts));

  const view = useSyncExternalStore(host.subscribe, host.getView);

  useEffect(() => {
    host.update(access, onEnded);
  }, [host, access, onEnded]);

  return { view, actions: host.actions };
}

/** Runs the walk for `session` while the component is mounted. */
export function useWalk(options: UseWalkOptions): { readonly view: WalkView; readonly actions: WalkActions } {
  const { view, actions } = useWalkWithPorts(options, () => createBrowserPorts(options.api));
  return { view, actions: useAmbience(view, actions) };
}
