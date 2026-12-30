import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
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
import { ProfileScreen, RemindersSection } from '../../screens/profile/index.ts';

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
  readonly accountSection?: ReactNode;
  readonly log?: ActivityLog;
}

export function ProfilePage({
  t,
  storage,
  onBack,
  onFreeWalk,
  notifier = NO_NOTIFIER,
  onSettingsChanged,
  accountSection,
  log = sharedActivityLog(),
}: ProfilePageProps): ReactElement {
  const [book, setBook] = useState<DayBook | null>(null);
  const [settings, setSettings] = useState(() => readSettings(storage));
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
  const summary = useMemo(() => (book ? summarize(book, today, stride) : null), [book, today, stride]);
  const week = useMemo(() => recentDays(book ?? {}, today, 7), [book, today]);
  const month = useMemo(() => recentDays(book ?? {}, today, 30), [book, today]);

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
      onChangeHeight={(heightCm) => save({ ...settings, heightCm })}
      onToggleNudge={(key, on) => save({ ...settings, nudges: { ...settings.nudges, [key]: on } })}
      onClearData={() => void log.clear()}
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
      accountSection={accountSection}
    />
  );
}
