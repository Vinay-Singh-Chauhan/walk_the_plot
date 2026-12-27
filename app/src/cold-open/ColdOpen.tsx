import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type { Translator } from '../i18n/index.ts';
import { Button, ScreenShell, Street } from '../ui/index.ts';
import { createOpeningSound, type OpeningSound } from './sound.ts';
import texts from './texts.json';
import './cold-open.css';

/** The story moves on even if the sound hangs. */
export const LEAVE_AFTER_MS = 7000;

export interface ColdOpenProps {
  readonly t: Translator;
  readonly languageControl?: ReactNode;
  readonly onDone: () => void;
  /** For tests. */
  readonly createSound?: (locale: string) => OpeningSound;
}

/**
 * The first thing a new visitor sees: a dark lane, one bell that stops too soon, and one button.
 * Browsers keep a page silent until a tap, so there the button itself starts the bell and Tara.
 */
export function ColdOpen({
  t,
  languageControl,
  onDone,
  createSound = createOpeningSound,
}: ColdOpenProps): ReactElement {
  const words = texts[t.locale as keyof typeof texts] ?? texts.en;
  const [heard, setHeard] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sound = useRef<OpeningSound | null>(null);

  useEffect(() => {
    const next = createSound(t.locale);
    let live = true;
    sound.current = next;
    next
      .play(() => undefined)
      .then(
        () => {
          if (live) setHeard(true);
        },
        () => undefined,
      );
    return () => {
      live = false;
      next.stop();
    };
  }, [createSound, t.locale]);

  useEffect(
    () => () => {
      if (leaving.current) clearTimeout(leaving.current);
    },
    [],
  );

  const take = () => {
    if (heard || !sound.current) {
      onDone();
      return;
    }
    setHeard(true);
    leaving.current = setTimeout(onDone, LEAVE_AFTER_MS);
    sound.current.play(onDone).catch(onDone);
  };

  return (
    <ScreenShell
      variant="hero"
      className="wtp-cold-open"
      stage={
        <>
          <Street walking={false} litLamps={0} ariaLabel={words.lead} />
          <div className="wtp-cold-open-night" aria-hidden="true" />
        </>
      }
      topBar={<div className="wtp-cold-open-top">{languageControl}</div>}
      glassDock
    >
      <div className="wtp-cold-open-copy" aria-live="polite">
        {heard ? (
          <h1 key="whisper" className="wtp-cold-open-line">
            <q>{words.whisper}</q>
          </h1>
        ) : (
          <h1 key="lead" className="wtp-cold-open-line">
            {words.lead}
          </h1>
        )}
      </div>
      <Button variant="primary" fullWidth onClick={take}>
        {words.action}
      </Button>
      {heard ? null : (
        <button type="button" className="wtp-cold-open-skip" onClick={onDone}>
          {words.skip}
        </button>
      )}
    </ScreenShell>
  );
}
