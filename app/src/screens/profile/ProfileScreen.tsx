import { useId, useState, type ReactElement, type ReactNode } from 'react';
import {
  MAX_HEIGHT_CM,
  MIN_HEIGHT_CM,
  WALK_DAY_SECONDS,
  formatCount,
  formatDay,
  formatKm,
  formatTime,
  weekdayName,
  wholeMinutes,
  type ActivitySummary,
  type DayDot,
  type NudgeSettings,
  type QuietHours,
} from '../../activity/index.ts';
import { isoWeekday } from '../../activity/dates.ts';
import type { Translator } from '../../i18n/index.ts';
import { Button, Icon, ScreenShell, Sheet } from '../../ui/index.ts';
import './profile.css';

export interface ProfileScreenProps {
  readonly t: Translator;
  /** Null while the record is being read. */
  readonly summary: ActivitySummary | null;
  readonly week: readonly DayDot[];
  readonly month: readonly DayDot[];
  readonly heightCm: number | null;
  readonly nudges: NudgeSettings;
  readonly quietHours: QuietHours;
  /** Nudges are Android notifications; the web shows them greyed out. */
  readonly nudgesAvailable: boolean;
  readonly onBack: () => void;
  readonly onFreeWalk: () => void;
  readonly onChangeHeight: (heightCm: number | null) => void;
  readonly onToggleNudge: (key: keyof NudgeSettings, on: boolean) => void;
  readonly onClearData: () => void;
  readonly remindersSection?: ReactNode;
  readonly accountSection?: ReactNode;
  /** The record then also has a copy in the account, and clearing the phone signs out. */
  readonly signedIn?: boolean;
}

function Stat({ value, label }: { readonly value: string; readonly label: string }): ReactElement {
  return (
    <div className="wtp-profile-stat">
      <span className="wtp-profile-stat-value">{value}</span>
      <span className="wtp-profile-stat-label">{label}</span>
    </div>
  );
}

export function Section({
  title,
  lead,
  children,
}: {
  readonly title: string;
  readonly lead?: string;
  readonly children: ReactNode;
}): ReactElement {
  const id = useId();
  return (
    <section className="wtp-profile-section" aria-labelledby={id}>
      <h2 id={id} className="wtp-profile-section-title">
        {title}
      </h2>
      {lead ? <p className="wtp-profile-section-lead">{lead}</p> : null}
      {children}
    </section>
  );
}

function minutesLabel(t: Translator, seconds: number, bcp47: string): string {
  return `${formatCount(wholeMinutes(seconds), bcp47)} ${t('habits.minutes').toLowerCase()}`;
}

function HeightField({
  t,
  heightCm,
  onChange,
}: {
  readonly t: Translator;
  readonly heightCm: number | null;
  readonly onChange: (heightCm: number | null) => void;
}): ReactElement {
  const id = useId();
  const [draft, setDraft] = useState(heightCm === null ? '' : String(heightCm));
  // The account can bring a height while the page is open.
  const [shown, setShown] = useState(heightCm);
  if (shown !== heightCm) {
    setShown(heightCm);
    setDraft(heightCm === null ? '' : String(heightCm));
  }
  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      onChange(null);
      return;
    }
    const value = Number(trimmed);
    if (Number.isFinite(value) && value >= MIN_HEIGHT_CM && value <= MAX_HEIGHT_CM) onChange(Math.round(value));
    else setDraft(heightCm === null ? '' : String(heightCm));
  };
  return (
    <div className="wtp-profile-field">
      <label htmlFor={id} className="wtp-profile-label">
        {t('habits.height')}
      </label>
      <input
        id={id}
        className="wtp-profile-input"
        type="number"
        inputMode="numeric"
        min={MIN_HEIGHT_CM}
        max={MAX_HEIGHT_CM}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
        }}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="wtp-profile-hint">
        {t('habits.heightHint')}
      </p>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (on: boolean) => void;
}): ReactElement {
  return (
    <label className={['wtp-profile-toggle', disabled ? 'wtp-profile-toggle--disabled' : ''].join(' ')}>
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function ProfileScreen({
  t,
  summary,
  week,
  month,
  heightCm,
  nudges,
  quietHours,
  nudgesAvailable,
  onBack,
  onFreeWalk,
  onChangeHeight,
  onToggleNudge,
  onClearData,
  remindersSection,
  accountSection,
  signedIn = false,
}: ProfileScreenProps): ReactElement {
  const bcp47 = t.meta.bcp47;
  const [confirmClear, setConfirmClear] = useState(false);
  const todaySeconds = summary?.today?.activeSeconds ?? 0;
  const goal = wholeMinutes(WALK_DAY_SECONDS);
  const empty = summary !== null && summary.totals.walks === 0 && summary.totals.activeSeconds === 0;
  const atRisk = summary !== null && summary.currentStreak > 0 && todaySeconds < WALK_DAY_SECONDS;

  const stage = (
    <header className="wtp-profile-stage">
      <div className="wtp-profile-stage-top">
        <Button variant="secondary" icon={<Icon name="arrow-left" size={20} />} onClick={onBack}>
          {t('common.back')}
        </Button>
        <Button variant="primary" icon={<Icon name="footsteps" size={20} />} onClick={onFreeWalk}>
          {t('habits.freeWalk')}
        </Button>
      </div>
      <div className="wtp-profile-hero">
        <h1 className="wtp-profile-title">{t('habits.profile')}</h1>
        <p className="wtp-profile-lead">{t(signedIn ? 'habits.profileLeadSignedIn' : 'habits.profileLead')}</p>
      </div>
      {summary === null ? (
        <p className="wtp-profile-loading" role="status">
          {t('habits.loading')}
        </p>
      ) : (
        <div className="wtp-profile-today" aria-label={t('habits.today')}>
          <p className="wtp-profile-eyebrow">{t('habits.today')}</p>
          <div className="wtp-profile-stats">
            <Stat value={formatCount(wholeMinutes(todaySeconds), bcp47)} label={t('habits.minutes')} />
            <Stat value={formatCount(summary.today?.steps ?? 0, bcp47)} label={t('habits.steps')} />
            <Stat value={formatKm(summary.todayDistanceM, bcp47)} label={t('habits.km')} />
          </div>
          <div
            className="wtp-profile-goal"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(goal, wholeMinutes(todaySeconds))}
            aria-label={t('habits.todayGoal', { minutes: wholeMinutes(todaySeconds), goal })}
          >
            <span style={{ width: `${Math.min(100, Math.round((100 * todaySeconds) / WALK_DAY_SECONDS))}%` }} />
          </div>
          <p className="wtp-profile-hint">
            {todaySeconds >= WALK_DAY_SECONDS
              ? t('habits.goalReached')
              : t('habits.todayGoal', { minutes: wholeMinutes(todaySeconds), goal })}
          </p>
        </div>
      )}
    </header>
  );

  return (
    <ScreenShell variant="split" stage={stage} glassDock={false} className="wtp-profile-shell">
      {empty ? (
        <div className="wtp-profile-empty">
          <p>{t('habits.noWalksYet')}</p>
          <Button variant="primary" fullWidth icon={<Icon name="footsteps" />} onClick={onFreeWalk}>
            {t('habits.freeWalkStart')}
          </Button>
        </div>
      ) : null}

      {summary !== null && !empty ? (
        <>
          <Section title={t('habits.streak')}>
            <div className="wtp-profile-streak">
              <p className="wtp-profile-streak-count">{t('habits.streakDays', { count: summary.currentStreak })}</p>
              <p className="wtp-profile-hint">{t('habits.bestStreak', { count: summary.bests.bestStreak })}</p>
              {atRisk ? <p className="wtp-profile-warn">{t('habits.streakAtRisk')}</p> : null}
            </div>
            <ol className="wtp-profile-week" aria-label={t('habits.lastSevenDays')}>
              {week.map((day) => (
                <li
                  key={day.date}
                  className={day.walked ? 'wtp-profile-day wtp-profile-day--walked' : 'wtp-profile-day'}
                  aria-label={`${formatDay(day.date, bcp47)}: ${minutesLabel(t, day.activeSeconds, bcp47)}`}
                >
                  <span className="wtp-profile-day-dot" aria-hidden="true">
                    {day.walked ? <Icon name="check" size={16} /> : null}
                  </span>
                  <span className="wtp-profile-day-name" aria-hidden="true">
                    {weekdayName(isoWeekday(day.date), bcp47, 'narrow')}
                  </span>
                </li>
              ))}
            </ol>
          </Section>

          <Section title={t('habits.thisWeek')}>
            <div className="wtp-profile-stats">
              <Stat value={formatCount(wholeMinutes(summary.week.activeSeconds), bcp47)} label={t('habits.minutes')} />
              <Stat value={formatCount(summary.week.steps, bcp47)} label={t('habits.steps')} />
              <Stat value={formatKm(summary.week.distanceM, bcp47)} label={t('habits.km')} />
            </div>
          </Section>

          <Section title={t('habits.allTime')}>
            <div className="wtp-profile-stats wtp-profile-stats--wide">
              <Stat value={formatKm(summary.totals.distanceM, bcp47)} label={t('habits.km')} />
              <Stat value={formatCount(summary.totals.steps, bcp47)} label={t('habits.steps')} />
              <Stat value={formatCount(summary.totals.walks, bcp47)} label={t('habits.walks')} />
              <Stat value={formatCount(summary.totals.casesSolved, bcp47)} label={t('habits.casesSolved')} />
            </div>
            <dl className="wtp-profile-bests">
              <div>
                <dt>{t('habits.bestDay')}</dt>
                <dd>
                  {summary.bests.bestDay
                    ? `${formatDay(summary.bests.bestDay.date, bcp47)} · ${formatKm(summary.bests.bestDay.distanceM, bcp47)} ${t('habits.km')}`
                    : '–'}
                </dd>
              </div>
              <div>
                <dt>{t('habits.longestWalk')}</dt>
                <dd>{minutesLabel(t, summary.bests.longestWalkSeconds, bcp47)}</dd>
              </div>
            </dl>
          </Section>

          <Section title={t('habits.history')}>
            <ol className="wtp-profile-month">
              {month.map((day) => {
                const level =
                  day.activeSeconds === 0 ? 0 : day.walked ? (day.activeSeconds >= 2 * WALK_DAY_SECONDS ? 3 : 2) : 1;
                return (
                  <li
                    key={day.date}
                    className={`wtp-profile-cell wtp-profile-cell--${level}`}
                    title={`${formatDay(day.date, bcp47)}: ${minutesLabel(t, day.activeSeconds, bcp47)}`}
                    aria-label={`${formatDay(day.date, bcp47)}: ${minutesLabel(t, day.activeSeconds, bcp47)}`}
                  />
                );
              })}
            </ol>
          </Section>
        </>
      ) : null}

      {remindersSection}

      <Section title={t('habits.nudges')} lead={nudgesAvailable ? undefined : t('habits.remindersAppOnly')}>
        <div className="wtp-profile-toggles">
          <Toggle
            label={t('habits.nudgeStreak')}
            checked={nudges.streak}
            disabled={!nudgesAvailable}
            onChange={(on) => onToggleNudge('streak', on)}
          />
          <Toggle
            label={t('habits.nudgeWeekly')}
            checked={nudges.weekly}
            disabled={!nudgesAvailable}
            onChange={(on) => onToggleNudge('weekly', on)}
          />
          <Toggle
            label={t('habits.nudgeNewCase')}
            checked={nudges.newCase}
            disabled={!nudgesAvailable}
            onChange={(on) => onToggleNudge('newCase', on)}
          />
          <Toggle
            label={t('habits.nudgeMilestones')}
            checked={nudges.milestones}
            disabled={!nudgesAvailable}
            onChange={(on) => onToggleNudge('milestones', on)}
          />
        </div>
        <p className="wtp-profile-hint">
          {t('habits.quietHours', {
            start: formatTime(quietHours.start, 0, bcp47),
            end: formatTime(quietHours.end, 0, bcp47),
          })}
        </p>
      </Section>

      <Section title={t('habits.settings')}>
        <HeightField t={t} heightCm={heightCm} onChange={onChangeHeight} />
      </Section>

      {accountSection}

      <div className="wtp-profile-danger">
        <Button variant="danger" fullWidth onClick={() => setConfirmClear(true)}>
          {t('habits.clearData')}
        </Button>
      </div>

      <Sheet
        open={confirmClear}
        title={t('habits.clearData')}
        description={t(signedIn ? 'habits.clearConfirmSignedIn' : 'habits.clearConfirm')}
        closeLabel={t('common.close')}
        onClose={() => setConfirmClear(false)}
      >
        <div className="wtp-profile-sheet-actions">
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setConfirmClear(false);
              onClearData();
            }}
          >
            {t('common.delete')}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setConfirmClear(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </ScreenShell>
  );
}
