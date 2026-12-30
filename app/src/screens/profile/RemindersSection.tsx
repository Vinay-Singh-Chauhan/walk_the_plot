import { useId, type ReactElement } from 'react';
import { MAX_REMINDERS, formatTime, weekdayName, type Reminder } from '../../activity/index.ts';
import type { Translator } from '../../i18n/index.ts';
import type { NotifyPermission } from '../../platform/notify/index.ts';
import { Button } from '../../ui/index.ts';
import { Section, Toggle } from './ProfileScreen.tsx';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export interface RemindersSectionProps {
  readonly t: Translator;
  readonly reminders: readonly Reminder[];
  /** Only the Android app can ring at a set time. */
  readonly available: boolean;
  readonly permission: NotifyPermission;
  /** Android refused exact alarms, so a reminder may come a few minutes late. */
  readonly inexact: boolean;
  readonly onChange: (reminders: readonly Reminder[]) => void;
  /** Asks for notifications; resolves true when they are allowed. */
  readonly onNeedPermission: () => Promise<boolean>;
  readonly newId?: () => string;
}

const pad = (value: number) => String(value).padStart(2, '0');

function ReminderRow({
  t,
  reminder,
  onChange,
  onRemove,
}: {
  readonly t: Translator;
  readonly reminder: Reminder;
  readonly onChange: (next: Reminder) => void;
  readonly onRemove: () => void;
}): ReactElement {
  const id = useId();
  const bcp47 = t.meta.bcp47;
  const time = formatTime(reminder.hour, reminder.minute, bcp47);
  return (
    <li className="wtp-profile-reminder">
      <div className="wtp-profile-reminder-head">
        <div className="wtp-profile-field wtp-profile-field--inline">
          <label htmlFor={id} className="wtp-profile-label">
            {t('habits.reminderTime')}
          </label>
          <input
            id={id}
            className="wtp-profile-input wtp-profile-time"
            type="time"
            value={`${pad(reminder.hour)}:${pad(reminder.minute)}`}
            onChange={(event) => {
              const [hour, minute] = event.target.value.split(':').map(Number);
              if (Number.isInteger(hour) && Number.isInteger(minute)) {
                onChange({ ...reminder, hour: hour as number, minute: minute as number });
              }
            }}
          />
        </div>
        <Toggle label={time} checked={reminder.enabled} onChange={(enabled) => onChange({ ...reminder, enabled })} />
      </div>
      <div className="wtp-profile-days" role="group" aria-label={t('habits.reminders')}>
        {WEEKDAYS.map((weekday) => {
          const on = reminder.weekdays.includes(weekday);
          return (
            <button
              key={weekday}
              type="button"
              className="wtp-profile-day"
              aria-pressed={on}
              aria-label={weekdayName(weekday, bcp47, 'short')}
              onClick={() => {
                const weekdays = on
                  ? reminder.weekdays.filter((day) => day !== weekday)
                  : [...reminder.weekdays, weekday].sort((a, b) => a - b);
                if (weekdays.length > 0) onChange({ ...reminder, weekdays });
              }}
            >
              {weekdayName(weekday, bcp47, 'narrow')}
            </button>
          );
        })}
      </div>
      <button type="button" className="wtp-profile-link" onClick={onRemove}>
        {t('habits.removeReminder')}
      </button>
    </li>
  );
}

export function RemindersSection({
  t,
  reminders,
  available,
  permission,
  inexact,
  onChange,
  onNeedPermission,
  newId = () => `r${Date.now().toString(36)}`,
}: RemindersSectionProps): ReactElement {
  if (!available) {
    return (
      <Section title={t('habits.reminders')} lead={t('habits.remindersAppOnly')}>
        {null}
      </Section>
    );
  }

  // Asking happens only when a reminder is about to ring, never on opening the page.
  const withPermission = async (next: readonly Reminder[]) => {
    const ringing = next.some((reminder) => reminder.enabled);
    if (ringing && permission !== 'granted' && !(await onNeedPermission())) {
      onChange(next.map((reminder) => ({ ...reminder, enabled: false })));
      return;
    }
    onChange(next);
  };

  const replace = (index: number, next: Reminder) =>
    void withPermission(reminders.map((reminder, at) => (at === index ? next : reminder)));

  return (
    <Section title={t('habits.reminders')} lead={t('habits.remindersLead')}>
      {permission === 'denied' ? (
        <p className="wtp-profile-note" role="status">
          {t('habits.notificationsDenied')}
        </p>
      ) : null}
      {reminders.length > 0 ? (
        <ul className="wtp-profile-reminders">
          {reminders.map((reminder, index) => (
            <ReminderRow
              key={reminder.id}
              t={t}
              reminder={reminder}
              onChange={(next) => replace(index, next)}
              onRemove={() => onChange(reminders.filter((_, at) => at !== index))}
            />
          ))}
        </ul>
      ) : null}
      {reminders.length < MAX_REMINDERS ? (
        <Button
          variant="secondary"
          onClick={() =>
            void withPermission([
              ...reminders,
              { id: newId(), weekdays: [...WEEKDAYS], hour: 7, minute: 0, enabled: true },
            ])
          }
        >
          {t('habits.addReminder')}
        </Button>
      ) : null}
      {inexact && reminders.some((reminder) => reminder.enabled) ? (
        <p className="wtp-profile-hint">{t('habits.inexactNote')}</p>
      ) : null}
    </Section>
  );
}
