import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { ApiError } from '../../api/client';
import type { MessageKey, Translator } from '../../i18n';

/** Google's own page for joining a closed test. It works only once the email is on the tester list. */
export const PLAY_TEST_URL = 'https://play.google.com/apps/testing/in.stubdevs.wtp';

const EMAIL = /^[^\s@,<>]+@[^\s@,<>]+\.[a-z]{2,}$/i;

export interface TesterSignupProps {
  readonly t: Translator;
  readonly signUp: (email: string) => Promise<unknown>;
}

function errorKey(error: unknown): MessageKey {
  if (error instanceof ApiError && error.status === 429) return 'testers.tooMany';
  if (error instanceof ApiError && error.status === 400) return 'testers.invalid';
  return 'testers.failed';
}

/** The email stays in this form: it is never saved on the device or logged. */
export function TesterSignup({ t, signUp }: TesterSignupProps): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<'ready' | 'sending' | 'done'>('ready');
  const [error, setError] = useState<MessageKey | null>(null);

  // The form has gone, so take keyboard and screen reader users to what replaced it.
  useEffect(() => {
    if (state === 'done') done.current?.focus();
  }, [state]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state === 'sending') return;
    const email = input.current?.value.trim() ?? '';
    if (!EMAIL.test(email)) {
      setError('testers.invalid');
      input.current?.focus();
      return;
    }
    setError(null);
    setState('sending');
    try {
      await signUp(email);
      setState('done');
    } catch (cause) {
      setError(errorKey(cause));
      setState('ready');
    }
  };

  if (state === 'done') {
    return (
      <section className="dl__testers" id="testers">
        <h2 ref={done} tabIndex={-1}>
          {t('testers.doneTitle')}
        </h2>
        <p>{t('testers.doneBody')}</p>
        <a className="dl__cta" href={PLAY_TEST_URL} target="_blank" rel="noreferrer">
          {t('testers.doneLink')}
        </a>
      </section>
    );
  }

  return (
    <section className="dl__testers" id="testers" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t('testers.heading')}</h2>
      <p>{t('testers.body')}</p>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <label htmlFor={`${id}-email`}>{t('testers.emailLabel')}</label>
        <input
          ref={input}
          id={`${id}-email`}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          required
          aria-invalid={error === 'testers.invalid'}
          aria-describedby={`${id}-hint ${id}-error`}
        />
        <p id={`${id}-hint`} className="dl__testers-small">
          {t('testers.emailHint')}
        </p>
        <p id={`${id}-error`} className="dl__testers-error" role="alert" hidden={!error}>
          {error && t(error)}
        </p>
        <button type="submit" className="dl__cta" disabled={state === 'sending'}>
          {t(state === 'sending' ? 'testers.sending' : 'testers.submit')}
        </button>
        <p className="dl__testers-small">
          {t('testers.note')} <a href="/privacy.html">{t('testers.privacyLink')}</a>
        </p>
      </form>
    </section>
  );
}
