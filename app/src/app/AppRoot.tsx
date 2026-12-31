import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { sharedActivityLog } from '../activity/index.ts';
import { currentCase, markSolved, readSolved, type CaseId } from '../cases/index.ts';
import {
  LOCALE_STORAGE_KEY,
  createTranslator,
  htmlLang,
  loadLocale,
  pickInitialLocale,
  type LocaleMeta,
} from '../i18n/index.ts';
import type { PermissionKind } from '../screens/permissions/index.ts';
import type { AccessState, WalkAccess, WalkEndInfo } from '../walk/controller/index.ts';
import { NO_ACCESS_ASKED } from './access.ts';
import { DemoEntry } from './pages/DemoEntry.tsx';
import { PageBoundary } from './PageBoundary.tsx';
import { PermissionsPage } from './pages/PermissionsPage.tsx';
import { WalkPage } from './pages/WalkPage.tsx';
import { WelcomePage } from './pages/WelcomePage.tsx';
import { matchSystemBars } from '../platform/bars/index.ts';
import { isAndroidApp } from '../platform/pocket/index.ts';
import type { Router } from './router.ts';
import type { Route } from './routes.ts';
import { createServices, type AppServices } from './services.ts';
import { resumeSession, type LiveSession } from './session.ts';
import { StatusScreen } from './StatusScreen.tsx';
import { StoryLanguageSheet } from './StoryLanguageSheet.tsx';
import { useOnline } from './useOnline.ts';
import { useOwedWalks } from './useOwedWalks.ts';
import { useAccount } from './useAccount.ts';
import { useHabits } from './useHabits.ts';
import { useStartWalk } from './useStartWalk.ts';
import { THEMES, useTheme } from '../ui/index.ts';
import './app.css';

// Leaflet and the QR code library stay out of the first bundle.
const importReview = () => import('./pages/ReviewPage.tsx');
const importComplaint = () => import('./pages/ComplaintPage.tsx');
const importMap = () => import('./pages/MapPage.tsx');
const ReviewPage = lazy(() => importReview().then((m) => ({ default: m.ReviewPage })));
const ComplaintPage = lazy(() => importComplaint().then((m) => ({ default: m.ComplaintPage })));
const MapPage = lazy(() => importMap().then((m) => ({ default: m.MapPage })));
const DownloadScreen = lazy(() =>
  import('../screens/download/DownloadScreen.tsx').then((m) => ({ default: m.DownloadScreen })),
);
const TesterSteps = lazy(() => import('../screens/download/TesterSteps.tsx').then((m) => ({ default: m.TesterSteps })));
const FreeWalkPage = lazy(() => import('./pages/FreeWalkPage.tsx').then((m) => ({ default: m.FreeWalkPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage.tsx').then((m) => ({ default: m.ProfilePage })));
const DeleteAccountPage = lazy(() =>
  import('./pages/DeleteAccountPage.tsx').then((m) => ({ default: m.DeleteAccountPage })),
);
const DebugScreen = lazy(() => import('../screens/debug/DebugScreen.tsx').then((m) => ({ default: m.DebugScreen })));

const HOME: Route = { name: 'welcome' };

function useRoute(router: Router): Route {
  // Plain state rather than useSyncExternalStore: a route and its session must land in the same render.
  const [route, setRoute] = useState(router.current);
  useEffect(
    () =>
      router.subscribe(() => {
        setRoute(router.current());
        document.documentElement.scrollTop = 0;
      }),
    [router],
  );
  return route;
}

function Redirect({ router, to }: { readonly router: Router; readonly to: Route }): null {
  // Child effects run first: wait until useRoute has subscribed.
  useEffect(() => queueMicrotask(() => router.navigate(to, { replace: true })), [router, to]);
  return null;
}

export interface AppRootProps {
  readonly services?: AppServices;
}

export function AppRoot({ services: given }: AppRootProps): ReactElement {
  const [services] = useState(() => given ?? createServices());
  const { api, store, router, storage } = services;
  const route = useRoute(router);
  const online = useOnline();
  const lateDeliveries = useOwedWalks(store, api, online);
  const [locale, setLocale] = useState(() => pickInitialLocale());
  const t = useMemo(() => createTranslator(locale), [locale]);
  const [localeFailed, setLocaleFailed] = useState(false);
  const [solved, setSolved] = useState(() => readSolved(storage));
  /** Null means the next unsolved case. */
  const [chosenCase, setChosenCase] = useState<CaseId | null>(null);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [access, setAccess] = useState<WalkAccess>(NO_ACCESS_ASKED);

  // Leaving a walk unmounts it. Forgetting the session makes "forward" behave like a refresh: resume from saved.
  if (route.name === 'welcome' && session && !session.ended) setSession(null);

  useEffect(() => {
    document.documentElement.lang = htmlLang(t.meta.bcp47);
  }, [t]);

  const account = useAccount(api, storage, setSolved);
  const { habits, notifier } = useHabits(router, storage, t, solved.length, account);

  const theme = useTheme();
  useEffect(() => matchSystemBars(THEMES.some(({ id, dark }) => id === theme && dark)), [theme]);

  // The network may be gone when the walk ends, so fetch the pages that follow it while it starts.
  const walkId = session?.walk.walkId;
  useEffect(() => {
    if (walkId) void Promise.allSettled([importReview(), importComplaint(), importMap()]);
  }, [walkId]);

  const go = useCallback((name: Exclude<Route['name'], 'complaint'>) => router.navigate({ name }), [router]);
  const goHome = useCallback(() => router.navigate(HOME, { replace: true }), [router]);

  const onStarted = useCallback(
    (started: LiveSession) => {
      const here = router.current().name;
      // The user may have moved on while the request was running.
      if (here !== (started.walk.isDemo ? 'demo' : 'welcome')) return;
      setSession(started);
      if (!started.walk.isDemo) go('permissions');
    },
    [router, go],
  );
  const starter = useStartWalk(services, t.meta.bcp47, onStarted);

  const selectLocale = async (next: LocaleMeta<string>) => {
    const ready = await loadLocale(next.code);
    setLocaleFailed(!ready);
    if (!ready) return;
    try {
      storage?.setItem(LOCALE_STORAGE_KEY, next.code);
    } catch {
      // The choice still holds until the page closes.
    }
    router.dropQuery('lang', 'locale');
    starter.reset();
    setLocale(next.code);
  };

  const onEnded = useCallback(
    (info: WalkEndInfo) => {
      setSession((current) => (current ? { ...current, ended: info } : current));
      // "The mystery is solved" is only true for a finished story.
      if (info.reason !== 'COMPLETED') {
        router.navigate({ name: 'review' }, { replace: true });
        return;
      }
      if (session && !session.walk.isDemo && session.caseId) {
        const { caseId } = session;
        if (!solved.includes(caseId)) void sharedActivityLog().solveCase();
        setSolved((current) => markSolved(storage, current, caseId));
        setChosenCase(null);
      }
    },
    [router, session, solved, storage],
  );

  const leaveDemo = () => {
    starter.clear();
    goHome();
  };

  const page = (): ReactElement => {
    switch (route.name) {
      case 'welcome':
        return (
          <WelcomePage
            t={t}
            store={store}
            storage={storage}
            online={online}
            starter={starter}
            onSelectLocale={(next) => void selectLocale(next)}
            localeFailed={localeFailed}
            onDismissLocaleError={() => setLocaleFailed(false)}
            caseId={chosenCase ?? currentCase(solved)}
            solved={solved}
            onSelectCase={setChosenCase}
            onStartDemo={() => {
              setSession(null);
              starter.clear();
              go('demo');
            }}
            onResume={(progress) => {
              const resumed = resumeSession(progress, storage);
              setSession(resumed);
              go(resumed.walk.isDemo ? 'demo' : 'permissions');
            }}
            onOpenDownload={isAndroidApp() ? undefined : () => go('download')}
            onFreeWalk={() => go('freeWalk')}
            onOpenProfile={() => go('profile')}
          />
        );
      case 'permissions':
        if (!session || session.ended) return <Redirect router={router} to={HOME} />;
        return (
          <PermissionsPage
            t={t}
            access={access}
            storage={storage}
            online={online}
            onAccess={(kind: PermissionKind, state: AccessState) =>
              setAccess((current) => ({ ...current, [kind]: state }))
            }
            onConfirm={() => router.navigate({ name: 'walk' }, { replace: true })}
            onBack={() => router.back(HOME)}
          />
        );
      case 'walk':
      case 'demo': {
        const demo = route.name === 'demo';
        if (!session || session.walk.isDemo !== demo) {
          return demo ? (
            <DemoEntry t={t} starter={starter} onBack={leaveDemo} />
          ) : (
            <Redirect router={router} to={HOME} />
          );
        }
        return (
          <WalkPage
            t={t}
            api={api}
            session={session}
            access={access}
            online={online}
            onEnded={onEnded}
            onReview={() => go('review')}
            onOpenMap={() => go('map')}
            onNextCase={goHome}
            onRestart={() => {
              setChosenCase(demo ? null : session.caseId);
              setSession(null);
              if (!demo) goHome();
            }}
            onHome={goHome}
          />
        );
      }
      case 'review':
        return (
          <ReviewPage
            key={lateDeliveries}
            t={t}
            api={api}
            store={store}
            session={session}
            storage={storage}
            online={online}
            onOpenComplaint={(reportId) => router.navigate({ name: 'complaint', reportId })}
            onOpenMap={() => go('map')}
            onBack={() => router.back(HOME)}
          />
        );
      case 'complaint':
        return (
          <ComplaintPage
            key={route.reportId}
            t={t}
            api={api}
            store={store}
            session={session}
            reportId={route.reportId}
            online={online}
            onBack={() => router.back({ name: 'review' })}
          />
        );
      case 'map':
        return <MapPage t={t} api={api} storage={storage} online={online} onBack={() => router.back(HOME)} />;
      case 'download':
        return <DownloadScreen testerSteps={<TesterSteps t={t} />} />;
      case 'debug':
        return <DebugScreen />;
      case 'freeWalk':
        return (
          <FreeWalkPage
            t={t}
            storage={storage}
            onHome={goHome}
            onOpenProfile={() => router.navigate({ name: 'profile' }, { replace: true })}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            t={t}
            storage={storage}
            notifier={notifier}
            account={account}
            onBack={() => router.back(HOME)}
            onFreeWalk={() => go('freeWalk')}
            onSettingsChanged={async () => habits.reschedule(t)}
          />
        );
      case 'deleteAccount':
        return account ? (
          <DeleteAccountPage t={t} account={account} onHome={goHome} />
        ) : (
          <Redirect router={router} to={HOME} />
        );
    }
  };

  return (
    <>
      <PageBoundary
        resetKey={route.name}
        fallback={
          <StatusScreen
            t={t}
            error={t(online ? 'errors.generic' : 'errors.network')}
            onRetry={online ? () => window.location.reload() : undefined}
            onBack={goHome}
          />
        }
      >
        <Suspense fallback={<StatusScreen t={t} />}>{page()}</Suspense>
      </PageBoundary>
      {starter.offer && route.name === (starter.offer.demo ? 'demo' : 'welcome') ? (
        <StoryLanguageSheet
          t={t}
          locale={starter.offer.locale}
          onAccept={starter.acceptOffer}
          onClose={starter.offer.demo ? leaveDemo : starter.clear}
        />
      ) : null}
    </>
  );
}
