import { useEffect, useState, type ReactElement } from 'react';
import { distanceM, localDate, readSettings, sharedActivityLog, strideM } from '../../activity/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { WebMotionSource } from '../../platform/motion/index.ts';
import { askForWalkNotification } from '../../platform/pocket/index.ts';
import { FreeWalkScreen } from '../../screens/free-walk/index.ts';
import { useReducedMotion } from '../../ui/useReducedMotion.ts';
import { useFreeAmbience, useFreeWalk, type FreeWalkPorts } from '../../walk/free/index.ts';
import { ThemePicker } from '../ThemePicker.tsx';

export interface FreeWalkPageProps {
  readonly t: Translator;
  readonly storage: Storage | null;
  readonly onHome: () => void;
  readonly onOpenProfile: () => void;
  /** Tests pass their own sensors and clock. */
  readonly createPorts?: () => FreeWalkPorts;
  readonly requestMotion?: () => Promise<'granted' | 'denied'>;
}

function hasMotionSensor(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
}

export function FreeWalkPage({
  t,
  storage,
  onHome,
  onOpenProfile,
  createPorts,
  requestMotion = () => new WebMotionSource().requestAccess(),
}: FreeWalkPageProps): ReactElement {
  const { view, walk } = useFreeWalk(createPorts);
  const unlockSound = useFreeAmbience(view);
  const reducedMotion = useReducedMotion();
  const [todayBefore, setTodayBefore] = useState(0);
  const [stride] = useState(() => strideM(readSettings(storage).heightCm));
  const [motionDenied] = useState(() => !hasMotionSensor());

  useEffect(() => {
    let live = true;
    void sharedActivityLog()
      .read()
      .then((book) => {
        if (live) setTodayBefore(book[localDate(Date.now())]?.activeSeconds ?? 0);
      });
    return () => {
      live = false;
    };
  }, []);

  const start = () => {
    unlockSound();
    void askForWalkNotification();
    void requestMotion()
      .catch(() => 'denied' as const)
      .then((motion) => walk.start(motion));
  };

  return (
    <FreeWalkScreen
      t={t}
      view={view}
      todayBefore={todayBefore}
      distanceM={distanceM(view.steps, stride)}
      motionDenied={motionDenied}
      onStart={start}
      onPause={walk.pause}
      onResume={() => {
        unlockSound();
        walk.resume();
      }}
      onEnd={() => walk.end()}
      onSetWalking={walk.setWalking}
      onHome={onHome}
      onOpenProfile={onOpenProfile}
      themeControl={<ThemePicker t={t} />}
      reducedMotion={reducedMotion}
    />
  );
}
