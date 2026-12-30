import { useEffect, useState, type ReactElement } from 'react';
import type { CaseId } from '../../cases/index.ts';
import { ColdOpen, markOpeningSeen, openingSeen } from '../../cold-open/index.ts';
import type { LocaleMeta, Translator } from '../../i18n/index.ts';
import { markWalkEnded, type OfflineStore, type SavedWalkProgress } from '../../offline/index.ts';
import { WelcomeScreen } from '../../screens/welcome/index.ts';
import { loadResumeOffer } from '../session.ts';
import { CasePicker } from '../CasePicker.tsx';
import { LanguagePicker } from '../LanguagePicker.tsx';
import { ThemePicker } from '../ThemePicker.tsx';
import type { StartWalk } from '../useStartWalk.ts';

export interface WelcomePageProps {
  readonly t: Translator;
  readonly store: OfflineStore;
  readonly storage: Storage | null;
  readonly online: boolean;
  readonly starter: StartWalk;
  readonly onSelectLocale: (locale: LocaleMeta<string>) => void;
  /** The texts of a chosen language could not be fetched. */
  readonly localeFailed: boolean;
  readonly onDismissLocaleError: () => void;
  readonly caseId: CaseId;
  readonly solved: readonly CaseId[];
  readonly onSelectCase: (id: CaseId) => void;
  readonly onStartDemo: () => void;
  readonly onResume: (progress: SavedWalkProgress) => void;
  readonly onOpenDownload?: () => void;
  readonly onFreeWalk?: () => void;
  readonly onOpenProfile?: () => void;
}

export function WelcomePage({
  t,
  store,
  storage,
  online,
  starter,
  onSelectLocale,
  localeFailed,
  onDismissLocaleError,
  caseId,
  solved,
  onSelectCase,
  onStartDemo,
  onResume,
  onOpenDownload,
  onFreeWalk,
  onOpenProfile,
}: WelcomePageProps): ReactElement {
  const [saved, setSaved] = useState<SavedWalkProgress | null>(null);
  const [opening, setOpening] = useState(() => solved.length === 0 && !openingSeen(storage));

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
    starter.start(false, caseId);
  };
  if (opening && !saved) {
    return (
      <ColdOpen
        t={t}
        languageControl={<LanguagePicker t={t} onSelect={onSelectLocale} />}
        onDone={() => {
          markOpeningSeen(storage);
          setOpening(false);
        }}
      />
    );
  }

  const localeError = localeFailed ? t('errors.network') : null;

  return (
    <WelcomeScreen
      t={t}
      languageControl={<LanguagePicker t={t} onSelect={onSelectLocale} />}
      caseControl={<CasePicker t={t} selected={caseId} solved={solved} onSelect={onSelectCase} />}
      showPromise={solved.length === 0}
      onStartWalk={() => starter.start(false, caseId)}
      onStartDemo={onStartDemo}
      resumableWalk={saved ? { walkId: saved.walkId, steps: saved.steps } : null}
      onResumeWalk={saved ? () => onResume(saved) : undefined}
      onDiscardResume={startFresh}
      onOpenDownload={onOpenDownload}
      onFreeWalk={onFreeWalk}
      onOpenProfile={onOpenProfile}
      themeControl={<ThemePicker t={t} showLabel />}
      loading={starter.busy}
      loadingAction={starter.busy ? 'walk' : null}
      offline={!online}
      error={starter.error ? t(starter.error.key, starter.error.params) : localeError}
      onDismissError={starter.error ? starter.clear : onDismissLocaleError}
      onRetry={starter.error ? () => starter.start(false, caseId) : undefined}
    />
  );
}
