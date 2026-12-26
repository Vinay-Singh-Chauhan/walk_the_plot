import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../ui/Button.tsx';
import '../../ui/tokens/tokens.css';
import './debug.css';
import { MotionMeter, formatNumber, gradeAccuracy, micLevel, motionHealth, type MotionReading } from './debugModel.ts';
import { BROWSER_SENSORS, MicUnsupportedError, isPermissionError, type DebugSensors, type MicTap } from './sensors.ts';

type PanelState = 'idle' | 'starting' | 'live' | 'denied' | 'unsupported' | 'error';

const REFRESH_MS = 250;

/** While `on`, calls `sample` every REFRESH_MS and keeps the result in state (sensors live in refs). */
function useSampled<T>(on: boolean, sample: () => T, initial: T): T {
  const [value, setValue] = useState(initial);
  const sampleRef = useRef(sample);
  useEffect(() => {
    sampleRef.current = sample;
  });
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setValue(sampleRef.current()), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [on]);
  return value;
}

const STATUS_TEXT: Record<PanelState, string> = {
  idle: 'Not started',
  starting: 'Asking…',
  live: 'Live',
  denied: 'Permission denied',
  unsupported: 'Not available here',
  error: 'Stopped with an error',
};

interface PanelProps {
  readonly id: string;
  readonly title: string;
  readonly state: PanelState;
  readonly help: string;
  readonly onStart: () => void;
  readonly onStop: () => void;
  readonly children?: ReactNode;
}

function Panel({ id, title, state, help, onStart, onStop, children }: PanelProps) {
  const live = state === 'live';
  return (
    <section className={`dbg__panel dbg__panel--${state}`} aria-labelledby={`${id}-title`}>
      <header className="dbg__panel-head">
        <h2 id={`${id}-title`} className="dbg__panel-title">
          {title}
        </h2>
        <span className="dbg__status" role="status">
          {STATUS_TEXT[state]}
        </span>
      </header>
      {live ? children : <p className="dbg__help">{help}</p>}
      <div className="dbg__actions">
        {live ? (
          <Button variant="secondary" fullWidth onClick={onStop}>
            Stop {title.toLowerCase()}
          </Button>
        ) : (
          <Button fullWidth onClick={onStart} loading={state === 'starting'} loadingLabel="Asking…">
            {state === 'idle' ? `Start ${title.toLowerCase()}` : 'Try again'}
          </Button>
        )}
      </div>
    </section>
  );
}

function Readout({ label, value, unit }: { readonly label: string; readonly value: string; readonly unit?: string }) {
  return (
    <div className="dbg__readout">
      <dt>{label}</dt>
      <dd>
        {value}
        {unit && <span className="dbg__unit"> {unit}</span>}
      </dd>
    </div>
  );
}

function MotionPanel({ sensors }: { readonly sensors: DebugSensors }) {
  const [state, setState] = useState<PanelState>('idle');
  const meter = useRef<MotionMeter | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const reading = useSampled<MotionReading | null>(state === 'live', () => meter.current?.read() ?? null, null);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setState('idle');
  };
  useEffect(() => () => stopRef.current?.(), []);

  // Called straight from the tap: iOS shows the motion prompt only inside a user gesture.
  const start = async () => {
    if (!sensors.motionAvailable()) {
      setState('unsupported');
      return;
    }
    setState('starting');
    try {
      const source = sensors.motion();
      if ((await source.requestAccess()) !== 'granted') {
        setState('denied');
        return;
      }
      const fresh = new MotionMeter();
      meter.current = fresh;
      stopRef.current = source.start((t, x, y, z) => fresh.push(t, x, y, z));
      setState('live');
    } catch {
      setState('error');
    }
  };

  const health = reading ? motionHealth(reading) : 'waiting';
  return (
    <Panel
      id="dbg-motion"
      title="Motion"
      state={state}
      help="Counts your steps with the same detector the walk uses. Walk a few steps with the phone in your hand or pocket."
      onStart={() => void start()}
      onStop={stop}
    >
      <dl className="dbg__readouts">
        <Readout label="Steps" value={String(reading?.step.steps ?? 0)} />
        <Readout label="Sample rate" value={formatNumber(reading?.sampleRateHz ?? 0)} unit="Hz" />
        <Readout label="Acceleration" value={formatNumber(reading?.magnitude ?? 0, 1)} unit="m/s²" />
        <Readout
          label="You are"
          value={reading?.step.walking ? 'walking' : reading?.step.stopped ? 'stopped' : 'starting'}
        />
      </dl>
      <p className={`dbg__verdict dbg__verdict--${health}`}>
        {health === 'good' && 'Motion works.'}
        {health === 'slow' && 'Readings are too slow for step counting (needs 20 Hz or more).'}
        {health === 'waiting' && 'No readings yet. Move the phone.'}
      </p>
    </Panel>
  );
}

interface MicReading {
  readonly level: number;
  readonly dbfs: number;
  readonly peak: number;
}

const SILENT: MicReading = { level: 0, dbfs: -90, peak: -90 };

function MicPanel({ sensors }: { readonly sensors: DebugSensors }) {
  const [state, setState] = useState<PanelState>('idle');
  const tap = useRef<MicTap | null>(null);
  const peak = useRef(-90);
  const reading = useSampled<MicReading>(
    state === 'live',
    () => {
      if (!tap.current) return SILENT;
      const { level, dbfs } = micLevel(tap.current.read());
      peak.current = Math.max(peak.current, dbfs);
      return { level, dbfs, peak: peak.current };
    },
    SILENT,
  );

  const stop = () => {
    tap.current?.stop();
    tap.current = null;
    setState('idle');
  };
  useEffect(() => () => tap.current?.stop(), []);

  const start = async () => {
    setState('starting');
    try {
      tap.current = await sensors.openMic();
      peak.current = -90;
      setState('live');
    } catch (error) {
      if (error instanceof MicUnsupportedError) setState('unsupported');
      else setState(isPermissionError(error) ? 'denied' : 'error');
    }
  };

  const heard = reading.peak > -40;
  return (
    <Panel
      id="dbg-mic"
      title="Microphone"
      state={state}
      help="Shows how loud the microphone hears you. Nothing is recorded or sent."
      onStart={() => void start()}
      onStop={stop}
    >
      <div
        className="dbg__meter"
        role="meter"
        aria-label="Microphone level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(reading.level * 100)}
      >
        <div className="dbg__meter-fill" style={{ transform: `scaleX(${reading.level})` }} />
      </div>
      <dl className="dbg__readouts">
        <Readout label="Level" value={formatNumber(reading.dbfs)} unit="dBFS" />
        <Readout label="Loudest" value={formatNumber(reading.peak)} unit="dBFS" />
      </dl>
      <p className={`dbg__verdict dbg__verdict--${heard ? 'good' : 'waiting'}`}>
        {heard ? 'The microphone hears you.' : 'Say “gadda hai” out loud.'}
      </p>
    </Panel>
  );
}

interface Fix {
  readonly accuracyM: number;
  readonly at: number;
  readonly count: number;
}

function LocationPanel({ sensors }: { readonly sensors: DebugSensors }) {
  const [state, setState] = useState<PanelState>('idle');
  const [fix, setFix] = useState<Fix | null>(null);
  const watchId = useRef<number | null>(null);
  const now = useSampled(state === 'live', () => Date.now(), 0);
  const geolocation = sensors.geolocation;

  const clear = () => {
    if (watchId.current !== null) geolocation?.clearWatch(watchId.current);
    watchId.current = null;
  };
  const stop = () => {
    clear();
    setState('idle');
  };
  useEffect(
    () => () => {
      if (watchId.current !== null) geolocation?.clearWatch(watchId.current);
    },
    [geolocation],
  );

  const start = () => {
    if (!geolocation) {
      setState('unsupported');
      return;
    }
    setState('starting');
    setFix(null);
    // Only the accuracy is kept; the position itself is never shown, stored or sent.
    watchId.current = geolocation.watchPosition(
      (position) => {
        const at = Date.now();
        setFix((previous) => ({ accuracyM: position.coords.accuracy, at, count: (previous?.count ?? 0) + 1 }));
        setState('live');
      },
      (error) => {
        clear();
        setState(error.code === error.PERMISSION_DENIED ? 'denied' : 'error');
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  };

  const grade = fix ? gradeAccuracy(fix.accuracyM) : null;
  const ageSeconds = fix ? Math.max(0, Math.round((Math.max(now, fix.at) - fix.at) / 1000)) : 0;
  return (
    <Panel
      id="dbg-gps"
      title="Location"
      state={state}
      help="Shows how precise your GPS is. Reports need 50 m or better. Your position is not shown or saved."
      onStart={start}
      onStop={stop}
    >
      <dl className="dbg__readouts">
        <Readout label="Accuracy" value={fix ? formatNumber(fix.accuracyM) : '–'} unit="m" />
        <Readout label="Fixes" value={String(fix?.count ?? 0)} />
        <Readout label="Last fix" value={String(ageSeconds)} unit="s ago" />
      </dl>
      <p className={`dbg__verdict dbg__verdict--${grade === 'precise' ? 'good' : 'slow'}`}>
        {grade === 'precise' ? 'Precise enough to place a report.' : 'Too rough for a report yet. Step outside.'}
      </p>
    </Panel>
  );
}

export interface DebugScreenProps {
  readonly sensors?: DebugSensors;
}

/** Sensor check for testers and judges' phones (card A1). Nothing on this page is stored or sent. */
export function DebugScreen({ sensors = BROWSER_SENSORS }: DebugScreenProps) {
  const secure = typeof window === 'undefined' || window.isSecureContext !== false;
  return (
    <main className="dbg">
      <header className="dbg__intro">
        <h1 className="dbg__title">Sensor check</h1>
        <p className="dbg__lede">
          Start each sensor and watch it work before you walk. Nothing on this page is recorded, saved or sent.
        </p>
        {!secure && (
          <p className="dbg__warning" role="alert">
            This page is not on HTTPS, so the phone will refuse motion, microphone and location. Open the https link.
          </p>
        )}
      </header>
      <div className="dbg__grid">
        <MotionPanel sensors={sensors} />
        <MicPanel sensors={sensors} />
        <LocationPanel sensors={sensors} />
      </div>
      <p className="dbg__back">
        <a href="/">Back to the case</a>
      </p>
    </main>
  );
}
