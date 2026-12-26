import { useEffect, type ReactElement } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { StatusScreen } from '../StatusScreen.tsx';
import type { StartWalk } from '../useStartWalk.ts';

export interface DemoEntryProps {
  readonly t: Translator;
  readonly starter: StartWalk;
  readonly onBack: () => void;
}

/** /demo is a link people can open directly, so it starts its own demo walk. */
export function DemoEntry({ t, starter, onBack }: DemoEntryProps): ReactElement {
  const { start, busy, error, offer } = starter;
  const idle = !busy && !error && !offer;

  useEffect(() => {
    if (idle) start(true);
  }, [idle, start]);

  return (
    <StatusScreen t={t} error={error ? t(error.key, error.params) : null} onRetry={() => start(true)} onBack={onBack} />
  );
}
