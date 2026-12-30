import type { ReactElement, ReactNode } from 'react';
import { WALK_DAY_SECONDS, formatCount, formatKm, wholeMinutes } from '../../activity/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { Button, Icon, ScreenShell, Street } from '../../ui/index.ts';
import type { FreeWalkView } from '../../walk/free/index.ts';
import '../walk/walk.css';
import './free-walk.css';

export interface FreeWalkScreenProps {
  readonly t: Translator;
  readonly view: FreeWalkView;
  /** Active seconds already on today's record before this walk. */
  readonly todayBefore: number;
  readonly distanceM: number;
  /** Motion is unavailable, so the walk starts with the Walk/Stop switch. */
  readonly motionDenied?: boolean;
  readonly onStart: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onEnd: () => void;
  readonly onSetWalking: (walking: boolean) => void;
  readonly onHome: () => void;
  readonly onOpenProfile: () => void;
  readonly themeControl?: ReactNode;
  readonly reducedMotion?: boolean;
}

function Stat({ value, label }: { readonly value: string; readonly label: string }): ReactElement {
  return (
    <div className="wtp-free-stat">
      <span className="wtp-free-stat-value">{value}</span>
      <span className="wtp-free-stat-label">{label}</span>
    </div>
  );
}

export function FreeWalkScreen({
  t,
  view,
  todayBefore,
  distanceM,
  motionDenied = false,
  onStart,
  onPause,
  onResume,
  onEnd,
  onSetWalking,
  onHome,
  onOpenProfile,
  themeControl,
  reducedMotion,
}: FreeWalkScreenProps): ReactElement {
  const bcp47 = t.meta.bcp47;
  const todaySeconds = todayBefore + view.activeSeconds;
  const goal = wholeMinutes(WALK_DAY_SECONDS);
  const progress = Math.min(1, todaySeconds / WALK_DAY_SECONDS);
  const goalReached = todaySeconds >= WALK_DAY_SECONDS;
  const km = formatKm(distanceM, bcp47);
  const paused = view.phase === 'paused';

  const topHud = (
    <div className="wtp-free-hud">
      <p className="wtp-free-hud-title">{t('habits.freeWalk')}</p>
      {themeControl}
    </div>
  );

  const goalBar = (
    <div className="wtp-free-goal">
      <div
        className="wtp-free-goal-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(goal, wholeMinutes(todaySeconds))}
        aria-label={t('habits.todayGoal', { minutes: wholeMinutes(todaySeconds), goal })}
      >
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <p className="wtp-free-goal-text">
        {goalReached ? t('habits.goalReached') : t('habits.todayGoal', { minutes: wholeMinutes(todaySeconds), goal })}
      </p>
    </div>
  );

  let body: ReactElement;
  if (view.phase === 'ready') {
    body = (
      <>
        <div className="wtp-free-copy">
          <h1 className="wtp-free-title">{t('habits.freeWalk')}</h1>
          <p className="wtp-free-lead">{t('habits.freeWalkLead')}</p>
          {motionDenied ? <p className="wtp-free-note">{t('habits.freeWalkSwitchNote')}</p> : null}
        </div>
        {goalBar}
        <div className="wtp-free-actions">
          <Button variant="primary" fullWidth icon={<Icon name="footsteps" />} onClick={onStart}>
            {t('habits.freeWalkStart')}
          </Button>
          <Button variant="secondary" fullWidth icon={<Icon name="arrow-left" />} onClick={onHome}>
            {t('habits.backHome')}
          </Button>
        </div>
      </>
    );
  } else if (view.phase === 'ended') {
    body = (
      <>
        <div className="wtp-free-copy" role="status">
          <h1 className="wtp-free-title">{t('habits.walkSaved')}</h1>
          <p className="wtp-free-lead">
            {t('habits.walkSavedBody', { minutes: wholeMinutes(view.activeSeconds), km })}
          </p>
        </div>
        {goalBar}
        <div className="wtp-free-actions">
          <Button variant="primary" fullWidth icon={<Icon name="chevron-right" />} onClick={onOpenProfile}>
            {t('habits.profile')}
          </Button>
          <Button variant="secondary" fullWidth icon={<Icon name="arrow-left" />} onClick={onHome}>
            {t('habits.backHome')}
          </Button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <p className="wtp-free-state" role="status">
          {paused ? t('habits.freeWalkPaused') : view.walking ? t('walk.statusPlaying') : t('habits.freeWalkStill')}
        </p>
        <div className="wtp-free-stats">
          <Stat value={formatCount(wholeMinutes(view.activeSeconds), bcp47)} label={t('habits.minutes')} />
          <Stat value={view.manualSwitch ? '–' : formatCount(view.steps, bcp47)} label={t('habits.steps')} />
          <Stat value={view.manualSwitch ? '–' : km} label={t('habits.km')} />
        </div>
        {goalBar}
        {view.manualSwitch && !paused ? (
          <div className="wtp-walk-switch" role="group" aria-label={t('walk.switchHint')}>
            <button
              type="button"
              aria-pressed={view.walking}
              className={['wtp-walk-switch-btn', view.walking ? 'wtp-walk-switch-btn--active-walk' : '']
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSetWalking(true)}
            >
              <Icon name="footsteps" size={18} />
              <span>{t('walk.controls.walkSwitch')}</span>
            </button>
            <button
              type="button"
              aria-pressed={!view.walking}
              className={['wtp-walk-switch-btn', !view.walking ? 'wtp-walk-switch-btn--active-stop' : '']
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSetWalking(false)}
            >
              <Icon name="pause" size={18} />
              <span>{t('walk.controls.stopSwitch')}</span>
            </button>
          </div>
        ) : null}
        <div className="wtp-free-actions wtp-free-actions--row">
          {paused ? (
            <Button variant="primary" fullWidth icon={<Icon name="play" />} onClick={onResume}>
              {t('habits.resume')}
            </Button>
          ) : (
            <Button variant="secondary" fullWidth icon={<Icon name="pause" />} onClick={onPause}>
              {t('habits.pause')}
            </Button>
          )}
          <Button variant="danger" fullWidth onClick={onEnd}>
            {t('habits.endWalk')}
          </Button>
        </div>
      </>
    );
  }

  const footer =
    view.phase === 'active' || view.phase === 'paused' ? (
      <div className="wtp-walk-safety-footer">
        <p className="wtp-walk-safety-line">{t('safety.stopReminder')}</p>
        <p className="wtp-walk-safety-line">
          {t(
            view.screenOffWorks
              ? 'habits.freeScreenOffWorks'
              : view.wakeLockActive
                ? 'walk.wakeLockActive'
                : 'habits.freeKeepUnlocked',
          )}
        </p>
      </div>
    ) : undefined;

  return (
    <ScreenShell
      variant="hero"
      className="wtp-free-shell"
      stage={
        <Street
          walking={view.phase === 'active' && view.walking}
          cadenceSpm={view.cadenceSpm || 104}
          reducedMotion={reducedMotion}
          dim={paused}
          topHud={topHud}
          ariaLabel={t('habits.freeWalkLead')}
        />
      }
      footer={footer}
      glassDock
    >
      {body}
    </ScreenShell>
  );
}
