import { CASE_IDS, currentCase, readSolved, type CaseId } from '../cases/index.ts';
import {
  formatKm,
  isWalkDay,
  localDate,
  planNudges,
  planReminders,
  readSettings,
  strideM,
  type ActivityChange,
  type ActivityLog,
  type DayBook,
  type Milestone,
  type NudgeKind,
} from '../activity/index.ts';
import type { Translator } from '../i18n/index.ts';
import {
  CHANNEL_ID_RANGE,
  type Notifier,
  type NotificationTarget,
  type PlannedNotification,
} from '../platform/notify/index.ts';

const NUDGE_TARGET: Readonly<Record<NudgeKind, NotificationTarget>> = {
  streak: 'freeWalk',
  newCase: 'home',
  weekly: 'profile',
};

export interface HabitsDeps {
  readonly notifier: Notifier;
  readonly log: ActivityLog;
  readonly storage: Storage | null;
  readonly now?: () => number;
  /** Adds what other devices of a signed-in walker recorded, so a streak kept there is not called at risk. */
  readonly view?: (book: DayBook) => DayBook;
}

/** The case the walker would play next, while it waits unplayed after a solve. */
function waitingCase(storage: Storage | null): CaseId | null {
  const solved = readSolved(storage);
  if (solved.length === 0 || solved.length === CASE_IDS.length) return null;
  return currentCase(solved);
}

/**
 * Keeps the phone's notifications in step with the walker's days and settings.
 * Planning is pure (activity/scheduler.ts); this only translates and hands over.
 */
export class Habits {
  private readonly notifier: Notifier;
  private readonly log: ActivityLog;
  private readonly storage: Storage | null;
  private readonly now: () => number;
  private readonly view: (book: DayBook) => DayBook;
  private queue: Promise<unknown> = Promise.resolve();

  constructor({ notifier, log, storage, now = Date.now, view = (book) => book }: HabitsDeps) {
    this.notifier = notifier;
    this.log = log;
    this.storage = storage;
    this.now = now;
    this.view = view;
  }

  /** Plans reminders and nudges again. Safe to call often: each run replaces the last. */
  reschedule(t: Translator): Promise<{ inexact: boolean }> {
    const run = this.queue.then(() => this.run(t));
    this.queue = run.catch(() => undefined);
    return run.catch(() => ({ inexact: false }));
  }

  /** Reschedules after a walk ends, a day turns into a walk day or a case is solved; not on every step save. */
  follow(t: () => Translator): () => void {
    let last: string | null = null;
    void this.log.read().then((book) => {
      last ??= this.keyOf(book);
    });
    return this.log.subscribe((change: ActivityChange) => {
      const key = this.keyOf(change.book);
      if (last !== null && key !== last) void this.reschedule(t());
      last = key;
      if (change.milestones.length > 0) void this.celebrate(change.milestones, t());
    });
  }

  private keyOf(book: DayBook): string {
    const date = localDate(this.now());
    const day = book[date];
    return `${date}|${day?.walks ?? 0}|${day?.casesSolved ?? 0}|${isWalkDay(day)}`;
  }

  private async run(t: Translator): Promise<{ inexact: boolean }> {
    if (!this.notifier.available) return { inexact: false };
    const settings = readSettings(this.storage);
    const startLabel = t('habits.notifyStartAction');
    const reminderItems: PlannedNotification[] = planReminders(settings).map((reminder, index) => ({
      id: CHANNEL_ID_RANGE.reminders[0] + index,
      channel: 'reminders',
      title: t('habits.notifyReminderTitle'),
      body: t('habits.notifyReminderBody'),
      target: 'freeWalk',
      weekly: { weekday: reminder.weekday, hour: reminder.hour, minute: reminder.minute },
      startAction: true,
    }));
    const reminders = await this.notifier.replace('reminders', reminderItems, startLabel);

    const book = this.view(await this.log.read());
    const waiting = waitingCase(this.storage);
    const nudges = planNudges({
      book,
      settings,
      now: this.now(),
      stride: strideM(settings.heightCm),
      newCaseWaiting: waiting !== null,
    });
    const bcp47 = t.meta.bcp47;
    const nudgeItems: PlannedNotification[] = nudges.map((nudge, index) => {
      const p = nudge.params;
      const text =
        nudge.kind === 'streak'
          ? { title: t('habits.notifyStreakTitle', { count: p.count ?? 0 }), body: t('habits.notifyStreakBody') }
          : nudge.kind === 'weekly'
            ? {
                title: t('habits.notifyWeeklyTitle', { km: formatKm((p.km ?? 0) * 1000, bcp47) }),
                body: t('habits.notifyWeeklyBody', { minutes: p.minutes ?? 0, days: p.days ?? 0 }),
              }
            : {
                title: t('habits.notifyCaseTitle'),
                body: t('habits.notifyCaseBody', { title: waiting ? t(`cases.${waiting}.title`) : '' }),
              };
      return {
        id: CHANNEL_ID_RANGE.nudges[0] + index,
        channel: 'nudges',
        ...text,
        target: NUDGE_TARGET[nudge.kind],
        at: nudge.at,
        startAction: nudge.kind === 'streak',
      };
    });
    const planned = await this.notifier.replace('nudges', nudgeItems, startLabel);
    return { inexact: reminders.inexact || planned.inexact };
  }

  /** A milestone reached while the screen is off still gets its moment. */
  private async celebrate(milestones: readonly Milestone[], t: Translator): Promise<void> {
    const settings = readSettings(this.storage);
    if (!this.notifier.available || !settings.nudges.milestones) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') return;
    const bcp47 = t.meta.bcp47;
    const items = milestones.map((milestone, index): PlannedNotification => ({
      id: CHANNEL_ID_RANGE.milestones[0] + index,
      channel: 'milestones',
      title:
        milestone.kind === 'distance'
          ? t('habits.milestoneKm', { km: formatKm(milestone.km * 1000, bcp47) })
          : t('habits.milestoneStreak', { count: milestone.days }),
      body: t('habits.profile'),
      target: 'profile',
      at: this.now() + 1000,
    }));
    await this.notifier.replace('milestones', items, t('habits.notifyStartAction')).catch(() => undefined);
  }
}
