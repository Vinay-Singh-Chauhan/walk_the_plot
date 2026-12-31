import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { AccountNotice, AccountState, GoogleSignIn, GoogleWidget } from '../../account/index.ts';
import type { MessageKey, Translator } from '../../i18n/index.ts';
import { Button, Sheet } from '../../ui/index.ts';
import { Section } from './ProfileScreen.tsx';

export interface AccountSectionProps {
  readonly t: Translator;
  readonly state: AccountState;
  readonly google: GoogleSignIn;
  /** For our own button. */
  readonly onSignIn: () => void;
  /** For the button Google draws. Must not change on every render. */
  readonly onIdToken: (idToken: string) => void;
  readonly onSignOut: () => void;
  readonly onDelete: () => void;
  readonly onRetry: () => void;
  /** On the page for deleting an account: no backup status, and nothing to sign in to once it is gone. */
  readonly deleteOnly?: boolean;
}

const NOTICE: Readonly<Record<AccountNotice, MessageKey>> = {
  failed: 'habits.signInFailed',
  unavailable: 'habits.signInUnavailable',
  expired: 'habits.signInAgain',
  deleted: 'habits.deleted',
  deleteFailed: 'habits.deleteFailed',
};

const SYNC: Readonly<Record<AccountState['sync'], MessageKey | null>> = {
  idle: null,
  syncing: 'habits.syncing',
  synced: 'habits.synced',
  failed: 'habits.syncFailed',
};

/** Google's mark in its own colours, as its branding rules ask. */
function GoogleMark(): ReactElement {
  return (
    <svg className="wtp-google-mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path
        className="wtp-google-mark-red"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        className="wtp-google-mark-blue"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        className="wtp-google-mark-yellow"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        className="wtp-google-mark-green"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function GoogleDrawnButton({
  t,
  google,
  onIdToken,
}: {
  readonly t: Translator;
  readonly google: GoogleWidget;
  readonly onIdToken: (idToken: string) => void;
}): ReactElement {
  const place = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const locale = t.meta.bcp47;

  useEffect(() => {
    let live = true;
    if (!place.current) return;
    google
      .draw(place.current, { locale, onIdToken })
      .then(() => live && setStatus('ready'))
      .catch(() => live && setStatus('failed'));
    return () => {
      live = false;
    };
  }, [google, locale, onIdToken, attempt]);

  return (
    <>
      <div ref={place} className="wtp-profile-google" hidden={status === 'failed'} />
      {status === 'loading' ? (
        <p className="wtp-profile-hint" role="status">
          {t('common.loading')}
        </p>
      ) : null}
      {status === 'failed' ? (
        <>
          <p className="wtp-profile-warn" role="alert">
            {t('errors.network')}
          </p>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              setStatus('loading');
              setAttempt((n) => n + 1);
            }}
          >
            {t('common.retry')}
          </Button>
        </>
      ) : null}
    </>
  );
}

export function AccountSection({
  t,
  state,
  google,
  onSignIn,
  onIdToken,
  onSignOut,
  onDelete,
  onRetry,
  deleteOnly = false,
}: AccountSectionProps): ReactElement {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { signedIn, email, busy, sync, notice } = state;
  const syncText = deleteOnly ? null : SYNC[sync];

  return (
    <Section title={t('habits.account')} lead={signedIn || deleteOnly ? undefined : t('habits.accountLead')}>
      {notice ? (
        <p
          className={notice === 'deleted' ? 'wtp-profile-hint' : 'wtp-profile-warn'}
          role={notice === 'deleted' ? 'status' : 'alert'}
        >
          {t(NOTICE[notice])}
        </p>
      ) : null}

      {signedIn ? (
        <>
          {email ? <p className="wtp-profile-email">{t('habits.signedInAs', { email })}</p> : null}
          {syncText ? (
            <p className={sync === 'failed' ? 'wtp-profile-warn' : 'wtp-profile-hint'} role="status">
              {t(syncText)}
            </p>
          ) : null}
          {sync === 'failed' && !deleteOnly ? (
            <Button variant="secondary" fullWidth onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : null}
          <Button variant="secondary" fullWidth disabled={busy} onClick={onSignOut}>
            {t('habits.signOut')}
          </Button>
          <Button variant="danger" fullWidth loading={busy} onClick={() => setConfirmDelete(true)}>
            {t('habits.deleteAccount')}
          </Button>
        </>
      ) : deleteOnly && notice === 'deleted' ? null : google.kind === 'widget' ? (
        <GoogleDrawnButton t={t} google={google} onIdToken={onIdToken} />
      ) : (
        <button type="button" className="wtp-google-button" disabled={busy} aria-busy={busy} onClick={onSignIn}>
          <GoogleMark />
          <span>{t('habits.signIn')}</span>
        </button>
      )}

      <Sheet
        open={confirmDelete && signedIn}
        title={t('habits.deleteAccount')}
        description={t('habits.deleteConfirm')}
        closeLabel={t('common.close')}
        onClose={() => setConfirmDelete(false)}
      >
        <div className="wtp-profile-sheet-actions">
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setConfirmDelete(false);
              onDelete();
            }}
          >
            {t('habits.deleteAccount')}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setConfirmDelete(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Section>
  );
}
