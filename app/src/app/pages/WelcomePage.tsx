import { useEffect, useState, type ReactElement } from 'react';
import type { LocaleMeta, Translator } from '../../i18n/index.ts';
import { markWalkEnded, type OfflineStore, type SavedWalkProgress } from '../../offline/index.ts';
import { WelcomeScreen } from '../../screens/welcome/index.ts';
import { loadResumeOffer } from '../session.ts';
import { ThemePicker } from '../ThemePicker.tsx';
import type { StartWalk } from '../useStartWalk.ts';

export interface WelcomePageProps {
  readonly t: Translator;
  readonly store: OfflineStore;
  readonly online: boolean;
  readonly starter: StartWalk;
  readonly onSelectLocale: (locale: LocaleMeta<string>) => void;
  readonly onStartDemo: () => void;
  readonly onResume: (progress: SavedWalkProgress) => void;
  readonly onOpenDownload?: () => void;
}

export function WelcomePage({
  t,
  store,
  online,
  starter,
  onSelectLocale,
  onStartDemo,
  onResume,
  onOpenDownload,
}: WelcomePageProps): ReactElement {
  const [saved, setSaved] = useState<SavedWalkProgress | null>(null);

  useEffect(() => {
    let live = true;
    void loadResumeOffer(store).then((progress) => {
      if (live) setSaved(progress);
    });
    return () => {
      live = false;
    };
  }, [store]);

  const startFresh = () => {
    if (saved) void markWalkEnded(store, saved.walkId).catch(() => undefined);
    setSaved(null);
    starter.start(false);
  };

  return (
    <WelcomeScreen
      t={t}
      onSelectLocale={onSelectLocale}
      onStartWalk={() => starter.start(false)}
      onStartDemo={onStartDemo}
      resumableWalk={saved ? { walkId: saved.walkId, steps: saved.steps } : null}
      onResumeWalk={saved ? () => onResume(saved) : undefined}
      onDiscardResume={startFresh}
      onOpenDownload={onOpenDownload}
      themeControl={<ThemePicker t={t} showLabel />}
      loading={starter.busy}
      loadingAction={starter.busy ? 'walk' : null}
      offline={!online}
      error={starter.error ? t(starter.error.key, starter.error.params) : null}
      onDismissError={starter.clear}
      onRetry={() => starter.start(false)}
    />
  );
}
