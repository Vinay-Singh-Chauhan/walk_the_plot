import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import type { ClueIconKey, TaraMood } from './art/index.ts';
import { artUris, lampStateUris } from './artUris.ts';
import { ClueIcon } from './Icon.tsx';
import { useReducedMotion } from './useReducedMotion.ts';

export interface StreetProps {
  walking: boolean;
  cadenceSpm?: number;
  darkLamp?: boolean;
  clueType?: ClueIconKey;
  cluePillLabel?: string;
  taraMood?: TaraMood;
  reducedMotion?: boolean;
  dim?: boolean;
  height?: string;
  topHud?: ReactNode;
  bottomOverlay?: ReactNode;
  debugLabel?: string;
  ariaLabel?: string;
  className?: string;
}

type PropKind = 'shop' | 'lamp' | 'palm' | 'elder' | 'family';

interface StreetPropSpec {
  readonly id: string;
  readonly kind: PropKind;
  readonly side: -1 | 1;
  readonly initialZ: number;
  readonly laneX: number;
  readonly width: number;
  readonly yShift: number;
  readonly flip?: boolean;
  readonly slotIdx?: number;
}

const MAX_Z = 1.14;
const BAND_COUNT = 7;

// Balanced left and right composition so both edges of the street feel lush and alive.
const STREET_PROPS: readonly StreetPropSpec[] = [
  { id: 'shop-l-0', kind: 'shop', side: -1, initialZ: 0.08, laneX: 1.06, width: 228, yShift: 0.14 },
  { id: 'shop-r-0', kind: 'shop', side: 1, initialZ: 0.18, laneX: 1.06, width: 228, yShift: 0.14 },
  { id: 'palm-r-0', kind: 'palm', side: 1, initialZ: 0.28, laneX: 0.86, width: 172, yShift: 0.12 },
  { id: 'lamp-l-1', kind: 'lamp', side: -1, initialZ: 0.32, laneX: 0.58, width: 124, yShift: 0.16, slotIdx: 1 },
  { id: 'lamp-r-0', kind: 'lamp', side: 1, initialZ: 0.42, laneX: 0.58, width: 128, yShift: 0.16, slotIdx: 0 },
  { id: 'shop-l-1', kind: 'shop', side: -1, initialZ: 0.48, laneX: 1.04, width: 228, yShift: 0.14 },
  { id: 'elder-r-0', kind: 'elder', side: 1, initialZ: 0.54, laneX: 0.56, width: 92, yShift: 0.18, flip: true },
  { id: 'shop-r-1', kind: 'shop', side: 1, initialZ: 0.58, laneX: 1.04, width: 228, yShift: 0.14 },
  { id: 'palm-l-0', kind: 'palm', side: -1, initialZ: 0.62, laneX: 0.86, width: 172, yShift: 0.12 },
  { id: 'elder-l-0', kind: 'elder', side: -1, initialZ: 0.66, laneX: 0.55, width: 94, yShift: 0.18 },
  { id: 'family-r-0', kind: 'family', side: 1, initialZ: 0.72, laneX: 0.66, width: 112, yShift: 0.18, flip: true },
  { id: 'lamp-l-3', kind: 'lamp', side: -1, initialZ: 0.78, laneX: 0.6, width: 124, yShift: 0.16, slotIdx: 3 },
  { id: 'family-l-0', kind: 'family', side: -1, initialZ: 0.84, laneX: 0.68, width: 114, yShift: 0.18 },
  { id: 'palm-r-1', kind: 'palm', side: 1, initialZ: 0.88, laneX: 0.88, width: 172, yShift: 0.12, flip: true },
  { id: 'lamp-r-2', kind: 'lamp', side: 1, initialZ: 0.92, laneX: 0.6, width: 124, yShift: 0.16, slotIdx: 2 },
  { id: 'shop-l-2', kind: 'shop', side: -1, initialZ: 0.98, laneX: 1.08, width: 228, yShift: 0.14 },
];

const BAND_INDICES = Array.from({ length: BAND_COUNT }, (_, i) => i);

function propUriFor(spec: StreetPropSpec, darkLamp: boolean): string {
  switch (spec.kind) {
    case 'shop':
      return spec.side < 0 ? artUris.propShopLeft : artUris.propShopRight;
    case 'palm':
      return artUris.propPalm;
    case 'elder':
      return artUris.personElder;
    case 'family':
      return artUris.personFamily;
    case 'lamp': {
      const isDark = darkLamp && (spec.slotIdx ?? 0) % 2 === 0;
      return isDark ? lampStateUris.dark : lampStateUris.glow;
    }
  }
}

function clampCadence(cadenceSpm: number): number {
  if (!Number.isFinite(cadenceSpm)) return 0;
  return Math.max(0, Math.min(180, cadenceSpm));
}

export function Street({
  walking,
  cadenceSpm = 100,
  darkLamp = false,
  clueType,
  cluePillLabel,
  taraMood,
  reducedMotion,
  dim = false,
  height,
  topHud,
  bottomOverlay,
  debugLabel,
  ariaLabel,
  className,
}: StreetProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const effectiveCadence = clampCadence(cadenceSpm);
  const isMoving = walking && !isReduced && effectiveCadence > 0;
  const showDebug = Boolean(debugLabel && debugLabel.trim().length > 0);
  const showCluePill = Boolean(darkLamp && cluePillLabel && cluePillLabel.trim().length > 0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const propRefs = useRef<Array<HTMLDivElement | null>>([]);
  const bandRefs = useRef<Array<HTMLDivElement | null>>([]);
  const zStateRef = useRef<number[]>(STREET_PROPS.map((item) => item.initialZ));
  const bandZRef = useRef<number[]>(BAND_INDICES.map((i) => (i / BAND_COUNT) * MAX_Z));
  const bobPhaseRef = useRef<number>(0);

  useEffect(() => {
    const renderScene = () => {
      const stageW = stageRef.current?.clientWidth || 390;
      const stageH = stageRef.current?.clientHeight || 640;
      const spreadX = Math.max(stageW * 0.56, 220);
      const dropY = stageH * 0.45;

      // Project paving bands down the converging road with p = z^2.25.
      for (let i = 0; i < BAND_COUNT; i += 1) {
        const el = bandRefs.current[i];
        if (!el) continue;
        const z = bandZRef.current[i];
        const p = Math.pow(z, 2.25);
        const y = p * dropY;
        const scaleX = 0.42 + p * 5.2;
        const scaleY = 0.5 + p * 1.65;
        let opacity = 0.42;
        if (z < 0.14) opacity *= z / 0.14;
        else if (z > 0.94) opacity *= Math.max(0, 1 - (z - 0.94) / 0.2);

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      // Project shops, lamps, palms, elders, and families outward from the vanishing point.
      for (let i = 0; i < STREET_PROPS.length; i += 1) {
        const spec = STREET_PROPS[i];
        const el = propRefs.current[i];
        if (!el) continue;

        const z = zStateRef.current[i];
        const p = Math.pow(z, 2.25);
        const scale = 0.09 + p * 1.24;
        const x = spec.side * spec.laneX * spreadX * (0.14 + p * 1.08);
        const y = p * dropY + spec.yShift * stageH * p * 0.24;
        let opacity = 1;
        if (z < 0.14) opacity = z / 0.14;
        else if (z > 0.96) opacity = Math.max(0, 1 - (z - 0.96) / 0.18);

        el.style.zIndex = String(Math.round(z * 100));
        el.style.opacity = opacity.toFixed(3);
        el.dataset.propZ = z.toFixed(3);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -92%) scale(${scale.toFixed(3)})`;
      }
    };

    renderScene();

    if (!isMoving || typeof requestAnimationFrame !== 'function') {
      if (worldRef.current) {
        worldRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const speed = (effectiveCadence / 104) * 0.175;

      for (let i = 0; i < STREET_PROPS.length; i += 1) {
        let nextZ = zStateRef.current[i] + speed * dt;
        if (nextZ > MAX_Z) nextZ -= MAX_Z;
        zStateRef.current[i] = nextZ;
      }

      for (let i = 0; i < BAND_COUNT; i += 1) {
        let nextBandZ = bandZRef.current[i] + speed * dt;
        if (nextBandZ > MAX_Z) nextBandZ -= MAX_Z;
        bandZRef.current[i] = nextBandZ;
      }

      bobPhaseRef.current += dt * (effectiveCadence / 60) * Math.PI * 2;
      const bobY = Math.sin(bobPhaseRef.current) * 3.2;
      if (worldEl) {
        worldEl.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0)`;
      }

      renderScene();
      rafId = requestAnimationFrame(step);
    };

    const worldEl = worldRef.current;
    rafId = requestAnimationFrame(step);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (worldEl) {
        worldEl.style.transform = 'translate3d(0, 0, 0)';
      }
    };
  }, [isMoving, effectiveCadence]);

  const classes = [
    'wtp-street',
    isMoving ? 'wtp-street--walking' : 'wtp-street--still',
    dim ? 'wtp-street--dim' : '',
    darkLamp ? 'wtp-street--dark-lamp' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={stageRef}
      className={classes}
      style={height ? { height } : undefined}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      data-walking={isMoving ? 'true' : 'false'}
      data-dark-lamp={darkLamp ? 'true' : 'false'}
      data-reduced-motion={isReduced ? 'true' : 'false'}
      data-cadence={String(effectiveCadence)}
      data-clue-type={clueType}
      data-tara-mood={taraMood}
    >
      <div ref={worldRef} className="wtp-street-world" aria-hidden="true">
        <div className="wtp-street-horizon">
          <img src={artUris.horizonBackdrop} alt="" className="wtp-street-horizon-img" draggable={false} />
        </div>

        <div className="wtp-street-birds">
          <svg
            width="28"
            height="14"
            viewBox="0 0 28 14"
            fill="none"
            className="wtp-street-bird wtp-street-bird--a"
            aria-hidden="true"
          >
            <path d="M2 10Q8 3 14 9Q20 3 26 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <svg
            width="22"
            height="12"
            viewBox="0 0 28 14"
            fill="none"
            className="wtp-street-bird wtp-street-bird--b"
            aria-hidden="true"
          >
            <path d="M2 10Q8 4 14 9Q20 4 26 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>

        <div className="wtp-street-road">
          <svg className="wtp-street-road-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="462,542 538,542 960,1000 40,1000" className="wtp-road-surface" />
            <line x1="462" y1="542" x2="40" y2="1000" className="wtp-road-kerb" />
            <line x1="538" y1="542" x2="960" y2="1000" className="wtp-road-kerb" />
            <line x1="448" y1="542" x2="0" y2="1000" className="wtp-road-kerb-outer" />
            <line x1="552" y1="542" x2="1000" y2="1000" className="wtp-road-kerb-outer" />
            <polygon points="496,542 504,542 522,1000 478,1000" className="wtp-road-center" />
          </svg>
          <div className="wtp-road-bands">
            {BAND_INDICES.map((idx) => (
              <div
                key={idx}
                ref={(node) => {
                  bandRefs.current[idx] = node;
                }}
                className="wtp-road-band"
              />
            ))}
          </div>
        </div>

        <div className="wtp-street-props">
          {STREET_PROPS.map((spec, idx) => {
            const isDarkLamp = spec.kind === 'lamp' && darkLamp && (spec.slotIdx ?? 0) % 2 === 0;
            return (
              <div
                key={spec.id}
                ref={(node) => {
                  propRefs.current[idx] = node;
                }}
                className="wtp-street-prop"
                style={{ width: `${spec.width}px` }}
                data-prop-kind={spec.kind}
                data-prop-side={spec.side < 0 ? 'left' : 'right'}
                data-lamp-state={spec.kind === 'lamp' ? (isDarkLamp ? 'dark' : 'glow') : undefined}
              >
                {isDarkLamp ? <span className="wtp-street-dark-pool" /> : null}
                <img
                  src={propUriFor(spec, darkLamp)}
                  alt=""
                  className={spec.flip ? 'wtp-street-prop-img wtp-street-prop-img--flip' : 'wtp-street-prop-img'}
                  draggable={false}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="wtp-street-vignette" aria-hidden="true" />
      <div className="wtp-street-vignette-bottom" aria-hidden="true" />
      <div className="wtp-street-arch" aria-hidden="true">
        <img src={artUris.archFrame} alt="" className="wtp-street-arch-img" draggable={false} />
      </div>
      <div className="wtp-street-grain" aria-hidden="true" />

      {topHud ? <div className="wtp-street-hud">{topHud}</div> : null}

      {showCluePill ? (
        <div className="wtp-street-clue-pill" role="status">
          <ClueIcon type={clueType ?? 'STREETLIGHT'} size={22} />
          <span>{cluePillLabel}</span>
        </div>
      ) : null}

      {bottomOverlay ? <div className="wtp-street-bottom">{bottomOverlay}</div> : null}

      {showDebug ? <span className="wtp-street-debug">{debugLabel}</span> : null}
    </div>
  );
}
