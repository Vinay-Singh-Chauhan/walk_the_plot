import { useCallback, useRef, useState } from 'react';
import { LOCALE_METADATA, type LocaleMeta } from '../i18n/index.ts';
import { isLanguageRefusal, toMessage, type AppMessage } from './errors.ts';
import type { AppServices } from './services.ts';
import { findStoryLanguage, startSession, type LiveSession } from './session.ts';

/** The story has no version in the user's language, so another published one is offered by name. */
export interface StoryLanguageOffer {
  readonly demo: boolean;
  readonly locale: LocaleMeta<string>;
}

interface StartState {
  readonly busy: boolean;
  readonly error: AppMessage | null;
  readonly offer: StoryLanguageOffer | null;
}

const IDLE: StartState = { busy: false, error: null, offer: null };

export interface StartWalk extends StartState {
  start(demo: boolean): void;
  acceptOffer(): void;
  /** Clears the error and the offer. */
  clear(): void;
  /** Also forgets the story language chosen earlier. */
  reset(): void;
}

export function useStartWalk(
  { api, storage }: AppServices,
  uiLanguage: string,
  onStarted: (session: LiveSession) => void,
): StartWalk {
  const [state, setState] = useState<StartState>(IDLE);
  const [storyLanguage, setStoryLanguage] = useState<string | null>(null);
  const inFlight = useRef(false);

  const begin = useCallback(
    async (demo: boolean, language: string) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setState({ ...IDLE, busy: true });
      try {
        const session = await startSession(api, { language, demo }, storage);
        setState(IDLE);
        onStarted(session);
      } catch (error) {
        if (!isLanguageRefusal(error)) {
          setState({ ...IDLE, error: toMessage(error) });
          return;
        }
        const locale = await findStoryLanguage(Object.values(LOCALE_METADATA), language);
        setState(locale ? { ...IDLE, offer: { demo, locale } } : { ...IDLE, error: { key: 'errors.packLoadFailed' } });
      } finally {
        inFlight.current = false;
      }
    },
    [api, storage, onStarted],
  );

  const { offer } = state;
  return {
    ...state,
    start: useCallback((demo) => void begin(demo, storyLanguage ?? uiLanguage), [begin, storyLanguage, uiLanguage]),
    acceptOffer: useCallback(() => {
      if (!offer) return;
      setStoryLanguage(offer.locale.bcp47);
      void begin(offer.demo, offer.locale.bcp47);
    }, [begin, offer]),
    clear: useCallback(() => setState(IDLE), []),
    reset: useCallback(() => {
      setState(IDLE);
      setStoryLanguage(null);
    }, []),
  };
}
