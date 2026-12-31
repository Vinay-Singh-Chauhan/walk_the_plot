import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { withOthers, type Account } from '../../account/index.ts';
import {
  localDate,
  readSettings,
  recentDays,
  sharedActivityLog,
  strideM,
  summarize,
  writeSettings,
  type ActivityLog,
  type ActivitySettings,
  type DayBook,
} from '../../activity/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { FakeNotifier, type Notifier, type NotifyPermission } from '../../platform/notify/index.ts';
import { AccountSection, ProfileScreen, RemindersSection } from '../../screens/profile/index.ts';
import { useAccountState } from '../useAccount.ts';

const NO_NOTIFIER = new FakeNotifier(false, 'denied');

export interface ProfilePageProps {
  readonly t: Translator;
  readonly storage: Storage | null;
  readonly onBack: () => void;
  readonly onFreeWalk: () => void;
  /** Schedules notifications; only the Android app has one that works. */
  readonly notifier?: Notifier;
  /** Called after any change, so reminders and nudges are planned again. Resolves whether timing is inexact. */
  readonly onSettingsChanged?: (settings: ActivitySettings) => Promise<{ inexact: boolean }> | undefined;
  /** Null while accounts are switched off: then nothing about them is shown. */
  readonly account?: Account | null;
  readonly log?: ActivityLog;
}

export function ProfilePage({
  t,
  storage,
  onBack,
  onFreeWalk,
  notifier = NO_NOTIFIER,
  onSettingsChanged,
  account = null,
  log = sharedActivityLog(),
}: ProfilePageProps): ReactElement {
  const [book, setBook] = useState<DayBook | null>(null);
  const [settings, setSettings] = useState(() => readSettings(storage));
  const accountState = useAccountState(account);
  const others = accountState?.others;
  const heightRevision = accountState?.heightRevision ?? 0;
  const [seenRevision, setSeenRevision] = useState(heightRevision);
  if (seenRevision !== heightRevision) {
    setSeenRevision(heightRevision);
    setSettings(readSettings(storage));
  }
  const [permission, setPermission] = useState<NotifyPermission>('prompt');
  const [inexact, setInexact] = useState(false);
  // The day is read when the book is, so a page left open past midnight moves on with it.
  const [today, setToday] = useState(() => localDate(Date.now()));

  useEffect(() => {
    let live = true;
    if (notifier.available) {
      void notifier
        .permission()
        .then((state) => live && setPermission(state))
        .catch(() => undefined);
    }
    return () => {
      live = false;
    };
  }, [notifier]);

  useEffect(() => {
    let live = true;
    void log.read().then((days) => {
      if (!live) return;
      setToday(localDate(Date.now()));
      setBook(days);
    });
    const unsubscribe = log.subscribe((change) => {
      setToday(localDate(Date.now()));
      setBook(change.book);
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [log]);

  const stride = strideM(settings.heightCm);
  const shown = useMemo(() => (book && others ? withOthers(book, others) : book), [book, others]);
  const summary = useMemo(() => (shown ? summarize(shown, today, stride) : null), [shown, today, stride]);
  const week = useMemo(() => recentDays(shown ?? {}, today, 7), [shown, today]);
  const month = useMemo(() => recentDays(shown ?? {}, today, 30), [shown, today]);

  const save = (next: ActivitySettings) => {
    const clean = writeSettings(storage, next);
    setSettings(clean);
    void Promise.resolve(onSettingsChanged?.(clean)).then((result) => {
      if (result) setInexact(result.inexact);
    });
  };

  const askPermission = async () => {
    const state = await notifier.requestPermission().catch((): NotifyPermission => 'denied');
    setPermission(state);
    return state === 'granted';
  };

  const onIdToken = useCallback((idToken: string) => void account?.finishSignIn(idToken), [account]);

  const clear = async () => {
    // Signed in, the account would bring the days straight back.
    if (accountState?.signedIn) await account?.signOut();
    await log.clear();
  };

  return (
    <ProfileScreen
      t={t}
      summary={summary}
      week={week}
      month={month}
      heightCm={settings.heightCm}
      nudges={settings.nudges}
      quietHours={settings.quietHours}
      nudgesAvailable={notifier.available}
      onBack={onBack}
      onFreeWalk={onFreeWalk}
      onChangeHeight={(heightCm) => {
        if (heightCm === settings.heightCm) return;
        save({ ...settings, heightCm });
        account?.heightChanged();
      }}
      onToggleNudge={(key, on) => save({ ...settings, nudges: { ...settings.nudges, [key]: on } })}
      onClearData={() => void clear()}
      remindersSection={
        <RemindersSection
          t={t}
          reminders={settings.reminders}
          available={notifier.available}
          permission={permission}
          inexact={inexact}
          onChange={(reminders) => save({ ...settings, reminders })}
          onNeedPermission={askPermission}
        />
      }
      signedIn={accountState?.signedIn}
      accountSection={
        account && accountState ? (
          <AccountSection
            t={t}
            state={accountState}
            google={account.google}
            onSignIn={() => void account.signIn()}
            onIdToken={onIdToken}
            onSignOut={() => void account.signOut()}
            onDelete={() => void account.deleteAccount()}
            onRetry={() => void account.sync()}
          />
        ) : undefined
      }
    />
  );
}
