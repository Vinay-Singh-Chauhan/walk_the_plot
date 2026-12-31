import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Account, createGoogleSignIn, type AccountState } from '../account/index.ts';
import { sharedActivityLog } from '../activity/index.ts';
import type { ApiClient } from '../api/client.ts';
import type { CaseId } from '../cases/index.ts';

/** The Android app can stay open for days; coming back to it counts as opening it, but not every minute. */
const REOPEN_MS = 10 * 60 * 1000;

/** The optional account, kept in step while the app is open. Null while accounts are switched off. */
export function useAccount(
  api: ApiClient,
  storage: Storage | null,
  onSolved: (solved: readonly CaseId[]) => void,
): Account | null {
  const [account] = useState(() => {
    const google = createGoogleSignIn();
    return google ? new Account({ api, google, log: sharedActivityLog(), storage, onSolved }) : null;
  });

  useEffect(() => {
    if (!account) return;
    let last = Date.now();
    const sync = () => {
      last = Date.now();
      void account.sync();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last >= REOPEN_MS) sync();
    };
    sync();
    const stop = account.follow();
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [account]);

  return account;
}

const NEVER = () => () => undefined;

export function useAccountState(account: Account | null): AccountState | null {
  const read = useCallback(() => account?.getState() ?? null, [account]);
  return useSyncExternalStore(account?.subscribe ?? NEVER, read, read);
}
