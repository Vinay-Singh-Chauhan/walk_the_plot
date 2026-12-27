import { useEffect, useState, type ReactElement } from 'react';
import { AccusationScreen } from '../../accusation/index.ts';
import type { ApiClient } from '../../api/client.ts';
import { FIRST_CASE, nextCase } from '../../cases/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { SharePosterButton } from '../../share/index.ts';
import { CaseClosedScreen } from '../../screens/case-closed/index.ts';
import { ClueFoundScreen } from '../../screens/clue/index.ts';
import { ListeningScreen } from '../../screens/listening/index.ts';
import { TapAnswerScreen } from '../../screens/tap-answer/index.ts';
import { WalkScreen } from '../../screens/walk/index.ts';
import { useWalk, type WalkAccess, type WalkEndInfo } from '../../walk/controller/index.ts';
import type { LiveSession } from '../session.ts';
import { ThemePicker } from '../ThemePicker.tsx';
import { StatusScreen } from '../StatusScreen.tsx';
import { chooseWalkScreen, formatClock } from '../walkView.ts';

export interface WalkPageProps {
  readonly t: Translator;
  readonly api: ApiClient;
  readonly session: LiveSession;
  readonly access: WalkAccess;
  readonly online: boolean;
  readonly onEnded: (info: WalkEndInfo) => void;
  readonly onReview: () => void;
  readonly onOpenMap: () => void;
  readonly onRestart: () => void;
  readonly onNextCase: () => void;
  readonly onHome: () => void;
}

/** Walks whose ending has played, so coming back from the review does not play it again. */
const endingsShown = new Set<string>();

export function WalkPage(props: WalkPageProps): ReactElement {
  const { t, session, online, onReview, onOpenMap, onRestart, onNextCase } = props;
  const caseId = session.caseId ?? FIRST_CASE;
  const qr = usePhoneQr(session.walk.isDemo && session.ended !== null, t.meta.bcp47);

  if (!session.ended) return <LiveWalk key={session.walk.walkId} {...props} />;

  const { steps, cluesCount, draftsCount, activeSeconds, quote, suspect } = session.ended;
  const { walkId, isDemo } = session.walk;
  return (
    <CaseClosedScreen
      t={t}
      caseId={caseId}
      ending={!endingsShown.has(walkId)}
      onEndingShown={() => endingsShown.add(walkId)}
      shareControl={
        isDemo ? undefined : (
          <SharePosterButton
            locale={t.locale}
            caseId={caseId}
            caseTitle={t(`cases.${caseId}.title`)}
            steps={steps}
            cluesCount={cluesCount}
            activeSeconds={activeSeconds}
            quote={quote}
            suspect={suspect}
          />
        )
      }
      nextCaseId={nextCase(caseId)}
      onNextCase={isDemo ? undefined : onNextCase}
      steps={steps}
      cluesCount={cluesCount}
      draftsCount={draftsCount}
      activeSeconds={activeSeconds}
      qrDataUrl={qr}
      qrVariant="phone"
      isOffline={!online}
      onReview={onReview}
      onOpenMap={onOpenMap}
      onRestart={onRestart}
    />
  );
}

/** The laptop demo ends with a code for the phone's start screen. It never carries a walk or a token. */
function usePhoneQr(enabled: boolean, lang: string): string | undefined {
  const [dataUrl, setDataUrl] = useState<string>();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void import('../../demo/qrCode.ts')
      .then((qr) => qr.generateHandoffQrDataUrl(qr.buildPhoneWalkUrl(window.location.origin, { lang })))
      .then((url) => {
        if (live) setDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [enabled, lang]);
  return enabled ? dataUrl : undefined;
}

function LiveWalk({ t, api, session, access, onEnded, onHome }: WalkPageProps): ReactElement {
  const { isDemo } = session.walk;
  const { view, actions } = useWalk({
    session: session.walk,
    access,
    resumeFromSaved: session.resumed,
    api,
    onEnded,
    showsAccusation: true,
  });
  const controls = { onPause: actions.pause, onEnd: actions.end };
  const screen = chooseWalkScreen(view);

  if (view.accusation) {
    return <AccusationScreen t={t} accusation={view.accusation} onAccuse={actions.accuse} onPause={actions.pause} />;
  }

  switch (screen) {
    case 'loading':
      return <StatusScreen t={t} onBack={onHome} />;
    case 'pack-error':
      return <StatusScreen t={t} error={t('errors.packLoadFailed')} onRetry={actions.retry} onBack={onHome} />;
    case 'listening':
    case 'thinking':
      return (
        <ListeningScreen
          t={t}
          mode={screen}
          voiceLevel={view.voiceLevel}
          secondsRemaining={view.secondsRemaining ?? undefined}
          captionText={view.caption || undefined}
          isOffline={!view.online}
          sample={isDemo && screen === 'listening'}
          onDone={actions.finishSpeaking}
          onUseTap={actions.useTapInstead}
          {...controls}
        />
      );
    case 'tap-answer':
      return (
        <TapAnswerScreen
          t={t}
          reason={view.tapReason ?? undefined}
          isOffline={!view.online}
          onSelect={actions.submitTap}
          {...controls}
        />
      );
    case 'clue': {
      if (!view.clue) return <StatusScreen t={t} onBack={onHome} />;
      const { key, line, findings, transcript } = view.clue;
      return (
        <ClueFoundScreen
          t={t}
          clueKey={key}
          clueLine={line || undefined}
          findings={findings}
          draftsSavedCount={findings.length}
          notebook={{ packId: session.walk.packId, found: view.cluesCount, locale: t.locale }}
          sideBySide={
            isDemo
              ? {
                  transcript: transcript ?? t(`clues.label.${key}`),
                  clueKey: key,
                  reportTypes: findings,
                  isDemo: true,
                }
              : undefined
          }
          isOffline={!view.online}
          onContinue={actions.continueAfterClue}
          {...controls}
        />
      );
    }
    case 'walk':
      return (
        <WalkScreen
          t={t}
          caseTitle={t(`cases.${session.caseId ?? FIRST_CASE}.title`)}
          status={view.status}
          captionText={view.caption || t('walk.subtitle')}
          captionLine={view.captionLine}
          walking={view.walking}
          cadenceSpm={view.cadenceSpm || undefined}
          steps={view.steps}
          activeTimeFormatted={formatClock(view.activeSeconds)}
          beatCurrent={Math.min(view.beatIndex + 1, view.beatTotal)}
          beatTotal={view.beatTotal}
          cluesCount={view.cluesCount}
          draftsCount={view.draftsCount}
          deskMode={isDemo || view.manualSwitch}
          onToggleWalking={actions.setWalking}
          onStart={view.phase === 'ready' ? actions.start : undefined}
          onResume={actions.resume}
          confirmEnd
          themeControl={<ThemePicker t={t} />}
          wakeLockActive={view.phase === 'active' ? view.wakeLockActive : undefined}
          screenOffWorks={view.screenOffWorks}
          offline={!view.online}
          queuedCount={view.queuedCount}
          error={view.error === 'PLAYBACK' ? t('errors.audioLoadFailed') : null}
          onRetry={view.error === 'PLAYBACK' ? actions.retry : undefined}
          {...controls}
        />
      );
  }
}
