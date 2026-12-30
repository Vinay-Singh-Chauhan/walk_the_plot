import { useEffect, useRef, useState } from 'react';
import { sharedActivityLog } from '../activity/index.ts';
import type { Translator } from '../i18n/index.ts';
import { sharedNotifier, type Notifier } from '../platform/notify/index.ts';
import { Habits } from './habits.ts';
import type { Router } from './router.ts';

export interface HabitsHandle {
  readonly habits: Habits;
  readonly notifier: Notifier;
}

/**
 * Plans reminders and nudges when the app opens, the language changes, a case
 * is solved or a walk ends, and opens the right page from a tapped notification.
 */
export function useHabits(router: Router, storage: Storage | null, t: Translator, solvedCount: number): HabitsHandle {
  const [handle] = useState<HabitsHandle>(() => {
    const notifier = sharedNotifier();
    return { notifier, habits: new Habits({ notifier, log: sharedActivityLog(), storage }) };
  });
  const latest = useRef(t);

  useEffect(() => {
    latest.current = t;
    void handle.habits.reschedule(t);
  }, [handle, t, solvedCount]);

  useEffect(() => handle.habits.follow(() => latest.current), [handle]);

  useEffect(
    () =>
      handle.notifier.onOpen((target) =>
        router.navigate(target === 'home' ? { name: 'welcome' } : { name: target }, { replace: false }),
      ),
    [handle, router],
  );

  return handle;
}
