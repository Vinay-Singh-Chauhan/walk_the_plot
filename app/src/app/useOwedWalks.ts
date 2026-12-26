import { useEffect, useState } from 'react';
import type { ApiClient } from '../api/client.ts';
import { deliverOwedWalks, type OfflineStore } from '../offline/index.ts';

const RETRY_MS: readonly number[] = [5000, 30_000];

/**
 * On app start, delivers walks an earlier visit could not. Walks ended during this visit
 * belong to their controller, so it stops once the old ones are in. Returns how many were delivered.
 */
export function useOwedWalks(store: OfflineStore, api: ApiClient, online: boolean): number {
  const [settled, setSettled] = useState(false);
  const [delivered, setDelivered] = useState(0);

  useEffect(() => {
    if (!online || settled) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async (count: number): Promise<void> => {
      const result = await deliverOwedWalks(store, api).catch(() => null);
      if (!live) return;
      if (result && result.delivered.length > 0) setDelivered((n) => n + result.delivered.length);
      if (!result || result.remaining === 0) setSettled(true);
      else if (count < RETRY_MS.length) timer = setTimeout(() => void attempt(count + 1), RETRY_MS[count]);
    };
    void attempt(0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [store, api, online, settled]);

  return delivered;
}
