import type { ReactElement } from 'react';
import type { Translator } from '../i18n/index.ts';
import { Button, CaptionBar, ScreenShell, Street, Toast } from '../ui/index.ts';

export interface StatusScreenProps {
  readonly t: Translator;
  /** Shown instead of the loading state. */
  readonly error?: string | null;
  readonly onRetry?: () => void;
  readonly onBack?: () => void;
}

/** Full-page wait or failure, always with a way out. */
export function StatusScreen({ t, error = null, onRetry, onBack }: StatusScreenProps): ReactElement {
  return (
    <ScreenShell
      stage={<Street walking={false} dim ariaLabel={t('common.brandSubtitle')} />}
      footer={
        <>
          {error && onRetry ? (
            <Button variant="primary" fullWidth onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : null}
          {onBack ? (
            <Button variant="secondary" fullWidth onClick={onBack}>
              {t('common.back')}
            </Button>
          ) : null}
        </>
      }
    >
      {error ? (
        <Toast tone="error" message={error} />
      ) : (
        <div role="status" aria-label={t('common.loading')}>
          <CaptionBar speaker={t('walk.taraLabel')} text={t('common.loading')} loading />
        </div>
      )}
    </ScreenShell>
  );
}
