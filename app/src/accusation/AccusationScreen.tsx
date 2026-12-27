import type { ReactElement } from 'react';
import type { Translator } from '../i18n/index.ts';
import { Button, Icon, ScreenShell, Street, useReducedMotion } from '../ui/index.ts';
import type { AccusationView } from './accusationRun.ts';
import type { SuspectId } from './plan.ts';
import { accusationStrings } from './strings.ts';
import './accusation.css';

export interface AccusationScreenProps {
  readonly t: Translator;
  readonly accusation: AccusationView;
  readonly reducedMotion?: boolean;
  readonly onAccuse: (suspect: SuspectId) => void;
  readonly onPause?: () => void;
}

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2);

/** "Kisne kiya?": three suspects from the case, one tap. Tara answers the pick out loud. */
export function AccusationScreen({
  t,
  accusation,
  reducedMotion,
  onAccuse,
  onPause,
}: AccusationScreenProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const words = accusationStrings(t.locale);
  const { choice } = accusation;

  return (
    <ScreenShell
      variant="hero"
      stage={<Street walking={false} taraMood="thinking" dim reducedMotion={isReduced} ariaLabel={words.title} />}
      topBar={
        <div className="wtp-accuse-topbar">
          <div className="wtp-accuse-eyebrow" role="status">
            <Icon name="compass" size={16} />
            <span>{words.eyebrow}</span>
          </div>
          {onPause ? (
            <Button
              variant="secondary"
              className="wtp-accuse-pause"
              onClick={onPause}
              icon={<Icon name="pause" size={18} />}
              aria-label={t('walk.controls.pause')}
            >
              {t('walk.controls.pause')}
            </Button>
          ) : null}
        </div>
      }
      glassDock
    >
      <div className="wtp-accuse-dock" data-choice={choice ?? undefined}>
        <header className="wtp-accuse-header">
          <h1 className="wtp-accuse-title">{words.title}</h1>
          <p className="wtp-accuse-subtitle">{words.subtitle}</p>
        </header>

        <div className="wtp-accuse-list" role="group" aria-label={words.groupLabel}>
          {accusation.suspects.map((suspect, i) => {
            const person = words.suspects[suspect];
            const picked = choice === suspect;
            return (
              <button
                key={suspect}
                type="button"
                className={['wtp-accuse-card', picked ? 'wtp-accuse-card--picked' : ''].filter(Boolean).join(' ')}
                disabled={choice !== null}
                aria-pressed={picked}
                data-suspect={suspect}
                onClick={() => onAccuse(suspect)}
              >
                <span className="wtp-accuse-mono" aria-hidden="true" data-tone={i}>
                  {initials(person.name)}
                </span>
                <span className="wtp-accuse-text">
                  <span className="wtp-accuse-name">{person.name}</span>
                  {picked ? (
                    <span className="wtp-accuse-stamp">{words.stamp}</span>
                  ) : (
                    <span className="wtp-accuse-why">{person.why}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <p className="wtp-accuse-reply" aria-live="polite">
          {choice ? <q>{words.replies[choice]}</q> : null}
        </p>
      </div>
    </ScreenShell>
  );
}
