import { useCallback, useEffect, type ReactElement } from 'react';
import type { Account } from '../../account/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { AccountSection, DeleteAccountScreen } from '../../screens/profile/index.ts';
import { useAccountState } from '../useAccount.ts';

export interface DeleteAccountPageProps {
  readonly t: Translator;
  readonly account: Account;
  readonly onHome: () => void;
}

export function DeleteAccountPage({ t, account, onHome }: DeleteAccountPageProps): ReactElement | null {
  const state = useAccountState(account);
  const onIdToken = useCallback((idToken: string) => void account.finishSignIn(idToken, { sync: false }), [account]);

  // Someone who signed in here and kept the account gets the backup they'd expect.
  useEffect(() => () => void account.sync(), [account]);

  if (!state) return null;
  return (
    <DeleteAccountScreen t={t} onHome={onHome}>
      <AccountSection
        t={t}
        state={state}
        google={account.google}
        deleteOnly
        onSignIn={() => void account.signIn({ sync: false })}
        onIdToken={onIdToken}
        onSignOut={() => void account.signOut()}
        onDelete={() => void account.deleteAccount()}
        onRetry={() => void account.sync()}
      />
    </DeleteAccountScreen>
  );
}
