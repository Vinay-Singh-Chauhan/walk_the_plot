// Dev-only preview of every E2-E4 screen state, for screenshots and design review:
//   pnpm dev, then open /src/screens/preview.html?screen=walk-playing&lang=hi
// Not part of the production build (only index.html is built).
import { ColdOpen } from '../cold-open/index.ts';
import { AccusationScreen, SUSPECTS } from '../accusation/index.ts';
import { Notebook } from '../notebook/index.ts';
import { PosterPreview } from '../share/PosterPreview.tsx';
import { restoreTheme } from '../ui/index.ts';
import { StrictMode, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { CasePicker } from '../app/CasePicker.tsx';
import { LanguagePicker } from '../app/LanguagePicker.tsx';
import { ThemePicker } from '../app/ThemePicker.tsx';
import { createTranslator, loadLocale } from '../i18n/index.ts';
import { CaseClosedScreen } from './case-closed/index.ts';
import { ClueFoundScreen } from './clue/index.ts';
import { ComplaintScreen } from './complaint/index.ts';
import { ListeningScreen } from './listening/index.ts';
import { MapScreen, type PublicReport } from './map/index.ts';
import { PermissionsScreen } from './permissions/index.ts';
import { ReviewScreen, type Report } from './review/index.ts';
import { TapAnswerScreen } from './tap-answer/index.ts';
import { WalkScreen } from './walk/index.ts';
import { WelcomeScreen } from './welcome/index.ts';

restoreTheme();
const params = new URLSearchParams(window.location.search);
const lang = params.get('lang') ?? 'en';
await loadLocale(lang);
const t = createTranslator(lang);
const noop = () => undefined;

const report: Report = {
  id: '5b0f3c1e-6f0a-4c39-9d2b-0f7c5a1e2d30',
  type: 'POTHOLE',
  lat: 28.6139,
  lng: 77.209,
  accuracyM: 18,
  note: null,
  status: 'DRAFT',
  isDemo: false,
  createdAt: '2026-12-26T10:00:00Z',
  version: 1,
};
const reports: Report[] = [
  report,
  { ...report, id: '5b0f3c1e-6f0a-4c39-9d2b-0f7c5a1e2d31', type: 'STREETLIGHT', lat: null, lng: null, accuracyM: null },
];
const publicReports: PublicReport[] = [
  {
    id: 'p1',
    type: 'POTHOLE',
    lat: 28.6139,
    lng: 77.209,
    status: 'CONFIRMED',
    reportedDate: '2026-12-26',
    label: 'reported by a walker',
  },
  {
    id: 'p2',
    type: 'STREETLIGHT',
    lat: 28.618,
    lng: 77.214,
    status: 'FIXED',
    reportedDate: '2026-12-24',
    label: 'reported by a walker',
  },
];

const welcome = {
  t,
  onStartWalk: noop,
  onStartDemo: noop,
  themeControl: <ThemePicker t={t} showLabel />,
  languageControl: <LanguagePicker t={t} onSelect={noop} />,
  caseControl: <CasePicker t={t} selected="ulti-ghadi" solved={['gayab-ghanti']} onSelect={noop} />,
};
const permissions = { t, onRequestPermission: noop, onConfirmWalk: noop, onBack: noop };
const asked = { motion: 'pending', microphone: 'pending', location: 'pending' } as const;
const blocked = { motion: 'denied', microphone: 'denied', location: 'denied' } as const;
const walk = {
  t,
  caseTitle: t('cases.gayab-ghanti.title'),
  captionText: t('stopped.subtitle'),
  steps: 420,
  beatCurrent: 2,
  beatTotal: 7,
  onPause: noop,
  onResume: noop,
  onEnd: noop,
};
const answer = { t, onUseTap: noop, onDone: noop, onPause: noop, onEnd: noop };
const closed = {
  t,
  caseId: 'gayab-ghanti',
  nextCaseId: 'ulti-ghadi',
  onNextCase: noop,
  steps: 1240,
  cluesCount: 3,
  draftsCount: 2,
  activeSeconds: 612,
  onReview: noop,
  onOpenMap: noop,
} as const;
const review = { t, onPatchReport: noop, onOpenComplaint: noop, onOpenMap: noop, onBack: noop };
const map = { t, onBack: noop, onShareReport: noop };
const complaint = { t, onBack: noop, onGenerate: () => undefined };

const SCREENS: Record<string, () => ReactElement> = {
  'welcome-ready': () => <WelcomeScreen {...welcome} onOpenDownload={noop} />,
  'welcome-resume': () => (
    <WelcomeScreen {...welcome} resumableWalk={{ steps: 420 }} onResumeWalk={noop} onDiscardResume={noop} />
  ),
  'welcome-loading': () => <WelcomeScreen {...welcome} loading loadingAction="walk" />,
  'welcome-error': () => <WelcomeScreen {...welcome} error={t('map.errorBody')} onRetry={noop} />,
  'permissions-pending': () => <PermissionsScreen {...permissions} permissions={asked} />,
  'permissions-denied': () => <PermissionsScreen {...permissions} permissions={blocked} />,
  'permissions-safety': () => <PermissionsScreen {...permissions} permissions={asked} step="safety" />,
  'walk-playing': () => <WalkScreen {...walk} status="PLAYING" />,
  'walk-stopped': () => <WalkScreen {...walk} status="STOPPED" />,
  'walk-paused': () => <WalkScreen {...walk} status="PAUSED" />,
  'walk-desk': () => <WalkScreen {...walk} status="PLAYING" deskMode onToggleWalking={noop} />,
  'walk-offline': () => <WalkScreen {...walk} status="PLAYING" offline queuedCount={2} />,
  'listening-ready': () => <ListeningScreen {...answer} mode="listening" voiceLevel={0.6} secondsRemaining={9} />,
  'listening-sample': () => (
    <ListeningScreen {...answer} mode="listening" sample voiceLevel={0.6} secondsRemaining={9} />
  ),
  'listening-thinking': () => <ListeningScreen {...answer} mode="thinking" />,
  'tap-answer-ready': () => <TapAnswerScreen t={t} onSelect={noop} onPause={noop} onEnd={noop} />,
  'tap-answer-denied': () => <TapAnswerScreen t={t} reason="MIC_DENIED" onSelect={noop} />,
  'clue-streetlight': () => (
    <ClueFoundScreen t={t} clueKey="STREETLIGHT" findings={['STREETLIGHT']} draftsSavedCount={1} onContinue={noop} />
  ),
  'clue-pothole': () => (
    <ClueFoundScreen t={t} clueKey="POTHOLE" findings={['POTHOLE']} draftsSavedCount={1} onContinue={noop} />
  ),
  'clue-notebook': () => (
    <ClueFoundScreen
      t={t}
      clueKey="POTHOLE"
      findings={['POTHOLE']}
      draftsSavedCount={1}
      onContinue={noop}
      notebook={{
        packId: `${params.get('case') ?? 'gayab-ghanti'}-${lang}`,
        found: Number(params.get('found') ?? '2'),
        locale: lang,
      }}
    />
  ),
  'notebook-all': () => (
    <div style={{ display: 'grid', gap: 16, padding: 16, maxWidth: 520 }}>
      {['gayab-ghanti', 'ulti-ghadi', 'laal-chhatri', 'sookha-fawwara', 'aakhri-chiraag'].map((id) => (
        <Notebook key={id} packId={`${id}-${lang}`} found={3} locale={lang} />
      ))}
      <Notebook packId={`gayab-ghanti-${lang}`} found={0} locale={lang} />
    </div>
  ),
  'accusation-asking': () => (
    <AccusationScreen t={t} accusation={{ suspects: SUSPECTS, choice: null }} onAccuse={noop} onPause={noop} />
  ),
  'accusation-picked': () => (
    <AccusationScreen t={t} accusation={{ suspects: SUSPECTS, choice: 'RAMU' }} onAccuse={noop} onPause={noop} />
  ),
  'cold-open': () => <ColdOpen t={t} languageControl={<LanguagePicker t={t} onSelect={noop} />} onDone={noop} />,
  'case-closed-ending': () => <CaseClosedScreen {...closed} ending />,
  'share-poster': () => <PosterPreview />,
  'clue-clear': () => <ClueFoundScreen t={t} clueKey="CLEAR" onContinue={noop} />,
  'case-closed-ready': () => <CaseClosedScreen {...closed} />,
  'case-closed-offline': () => <CaseClosedScreen {...closed} isOffline />,
  'review-ready': () => <ReviewScreen {...review} reports={reports} />,
  'review-empty': () => <ReviewScreen {...review} reports={[]} />,
  'review-loading': () => <ReviewScreen {...review} reports={[]} state="loading" />,
  'review-error': () => <ReviewScreen {...review} reports={[]} state="error" onRetry={noop} />,
  'map-ready': () => <MapScreen {...map} reports={publicReports} />,
  'map-empty': () => <MapScreen {...map} reports={[]} />,
  'map-offline': () => <MapScreen {...map} reports={[]} state="offline" />,
  'complaint-empty': () => <ComplaintScreen {...complaint} report={report} />,
  'complaint-ready': () => <ComplaintScreen {...complaint} report={report} text={t('complaint.subtitle')} />,
};

const root = document.getElementById('root');
const screen = SCREENS[params.get('screen') ?? 'welcome-ready'];
if (root) {
  createRoot(root).render(
    <StrictMode>
      {screen ? (
        screen()
      ) : (
        <ul>
          {Object.keys(SCREENS).map((name) => (
            <li key={name}>
              <a href={`?screen=${name}`}>{name}</a>
            </li>
          ))}
        </ul>
      )}
    </StrictMode>,
  );
}
