import {
  Fragment,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { ClueIconKey, TaraMood } from './art/index.ts';
import { getArtDataUri } from './artUris.ts';
import { ClueIcon } from './Icon.tsx';
import { DockHeightContext } from './shellViewport.ts';
import {
  CAP_WIDTH_M,
  GROUND_LENGTH_M,
  GROUND_TILE_M,
  GROUND_WIDTH_M,
  LOOP_M,
  RECYCLE_Z_M,
  STREET_ITEMS,
  cameraLift,
  groundTransform,
  placeCap,
  placeUpright,
  placeWall,
  speedFor,
  viewportFor,
  type Placement,
  type StreetItem,
  type Viewport,
} from './streetScene.ts';
import { useTheme, type ThemeId } from './theme/index.ts';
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

const isDarkLamp = (item: StreetItem, darkLamp: boolean): boolean =>
  item.kind === 'lamp' && darkLamp && (item.slotIdx ?? 0) % 2 === 0;

function artUriFor(item: StreetItem, darkLamp: boolean, theme: ThemeId): string {
  if (item.kind !== 'lamp') return getArtDataUri(item.art, theme);
  return getArtDataUri(isDarkLamp(item, darkLamp) ? 'propLampDark' : 'propLampGlow', theme);
}

// Farther things sit lower in the stack. Everything approaches at the same speed, so the order
// only changes when an item goes back to the far end.
const TOP_LAYER = 1_000_000;
const INITIAL_LAYERS: readonly number[] = STREET_ITEMS.map(
  (item) => TOP_LAYER - STREET_ITEMS.filter((other) => other.z < item.z).length,
);

const lengthInUnits = (metres: number): string => `calc(var(--wtp-street-unit) * ${metres})`;

function applyPlacement(el: HTMLElement | null, placement: Placement): void {
  if (!el) return;
  const visibility = placement.visible ? 'visible' : 'hidden';
  if (el.style.visibility !== visibility) el.style.visibility = visibility;
  if (!placement.visible) return;
  el.style.transform = placement.transform;
  const opacity = placement.opacity.toFixed(2);
  if (el.dataset.o !== opacity) {
    el.dataset.o = opacity;
    el.style.opacity = opacity;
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
  const theme = useTheme();
  const isReduced = useReducedMotion(reducedMotion);
  const effectiveCadence = clampCadence(cadenceSpm);
  const isMoving = walking && !isReduced && effectiveCadence > 0;
  const showDebug = Boolean(debugLabel && debugLabel.trim().length > 0);
  const showCluePill = Boolean(darkLamp && cluePillLabel && cluePillLabel.trim().length > 0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const groundRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const capRefs = useRef<Array<HTMLDivElement | null>>([]);
  const zRef = useRef<number[]>(STREET_ITEMS.map((item) => item.z));
  const lowestLayerRef = useRef(TOP_LAYER - STREET_ITEMS.length);
  const travelledRef = useRef(0);
  const bobPhaseRef = useRef(0);

  const dockHeight = useContext(DockHeightContext);
  const [view, setView] = useState<Viewport>(() => viewportFor(390, 740));

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const width = stage.clientWidth || 390;
      const height = stage.clientHeight || 740;
      setView((prev) => (prev.width === width && prev.height === height ? prev : viewportFor(width, height)));
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Layout effect: the first painted frame already shows the full street.
  useLayoutEffect(() => {
    const renderScene = () => {
      if (groundRef.current) groundRef.current.style.transform = groundTransform(travelledRef.current, view);
      STREET_ITEMS.forEach((item, i) => {
        const z = zRef.current[i];
        if (item.kind === 'building') {
          applyPlacement(itemRefs.current[i], placeWall(item, z, view));
          applyPlacement(capRefs.current[i], placeCap(item, z, view));
        } else {
          applyPlacement(itemRefs.current[i], placeUpright(item, z, view));
        }
      });
    };

    renderScene();
    if (!isMoving || typeof requestAnimationFrame !== 'function') return;

    const world = worldRef.current;
    const speed = speedFor(effectiveCadence);
    let rafId = 0;
    let lastTs: number | null = null;

    const step = (ts: number) => {
      const dt = lastTs === null ? 0 : Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      const advance = speed * dt;
      travelledRef.current += advance;

      for (let i = 0; i < STREET_ITEMS.length; i += 1) {
        const z = zRef.current[i] - advance;
        if (z >= RECYCLE_Z_M) {
          zRef.current[i] = z;
          continue;
        }
        zRef.current[i] = z + LOOP_M;
        lowestLayerRef.current -= 1;
        const layer = String(lowestLayerRef.current);
        const el = itemRefs.current[i];
        const cap = capRefs.current[i];
        if (el) el.style.zIndex = layer;
        if (cap) cap.style.zIndex = layer;
      }

      // One dip per step, and a slower sway from the left foot to the right.
      bobPhaseRef.current += dt * (effectiveCadence / 60) * Math.PI * 2;
      if (world) {
        const bobY = Math.sin(bobPhaseRef.current) * 2.6;
        const swayX = Math.sin(bobPhaseRef.current / 2) * 1.8;
        world.style.transform = `translate3d(${swayX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0)`;
      }

      renderScene();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      if (world) world.style.transform = 'translate3d(0, 0, 0)';
    };
  }, [isMoving, effectiveCadence, view]);

  // The layer is written by the walk loop from here on, so React only sets the starting value.
  useLayoutEffect(() => {
    STREET_ITEMS.forEach((_, i) => {
      const layer = String(INITIAL_LAYERS[i]);
      const el = itemRefs.current[i];
      const cap = capRefs.current[i];
      if (el) el.style.zIndex = layer;
      if (cap) cap.style.zIndex = layer;
    });
  }, []);

  const classes = [
    'wtp-street',
    isMoving ? 'wtp-street--walking' : 'wtp-street--still',
    dim ? 'wtp-street--dim' : '',
    darkLamp ? 'wtp-street--dark-lamp' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const stageStyle = {
    ...(height ? { height } : {}),
    '--wtp-street-unit': `${view.unit}px`,
    '--wtp-street-horizon': `${view.horizonY}px`,
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={classes}
      style={stageStyle}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      data-walking={isMoving ? 'true' : 'false'}
      data-dark-lamp={darkLamp ? 'true' : 'false'}
      data-reduced-motion={isReduced ? 'true' : 'false'}
      data-cadence={String(effectiveCadence)}
      data-clue-type={clueType}
      data-tara-mood={taraMood}
    >
      <div
        className="wtp-street-camera"
        style={{ transform: `translate3d(0, ${-cameraLift(view, dockHeight)}px, 0)` }}
        aria-hidden="true"
      >
        <div ref={worldRef} className="wtp-street-world">
          <img
            src={getArtDataUri('horizonBackdrop', theme)}
            alt=""
            className="wtp-street-horizon-img"
            draggable={false}
          />

          <div className="wtp-street-birds">
            {(['a', 'b', 'c'] as const).map((bird) => (
              <svg key={bird} viewBox="0 0 28 14" fill="none" className={`wtp-street-bird wtp-street-bird--${bird}`}>
                <path d="M2 10Q8 3 14 9Q20 3 26 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ))}
          </div>

          <div className="wtp-street-earth" />
          <div
            ref={groundRef}
            className="wtp-street-ground"
            style={{
              backgroundImage: `url("${getArtDataUri('groundPaving', theme)}")`,
              width: lengthInUnits(GROUND_WIDTH_M),
              height: lengthInUnits(GROUND_LENGTH_M),
              backgroundSize: `100% ${lengthInUnits(GROUND_TILE_M)}`,
            }}
          />
          <div className="wtp-street-haze" />

          <div className="wtp-street-props">
            {STREET_ITEMS.map((item, i) => {
              const dark = isDarkLamp(item, darkLamp);
              return (
                <Fragment key={item.id}>
                  {item.cap ? (
                    <div
                      ref={(node) => {
                        capRefs.current[i] = node;
                      }}
                      className={`wtp-street-item wtp-street-cap wtp-street-cap--${item.cap}`}
                      style={{ width: lengthInUnits(CAP_WIDTH_M), height: lengthInUnits(item.heightM) }}
                    />
                  ) : null}
                  <div
                    ref={(node) => {
                      itemRefs.current[i] = node;
                    }}
                    className="wtp-street-item"
                    style={{
                      width: lengthInUnits(item.widthM * item.detail),
                      height: lengthInUnits(item.heightM * item.detail),
                    }}
                    data-prop-id={item.id}
                    data-prop-kind={item.kind}
                    data-prop-side={item.side < 0 ? 'left' : item.side > 0 ? 'right' : 'across'}
                    data-lamp-state={item.kind === 'lamp' ? (dark ? 'dark' : 'glow') : undefined}
                  >
                    {dark ? <span className="wtp-street-dark-pool" /> : null}
                    <img
                      src={artUriFor(item, darkLamp, theme)}
                      alt=""
                      className={item.flip ? 'wtp-street-item-img wtp-street-item-img--flip' : 'wtp-street-item-img'}
                      draggable={false}
                    />
                  </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      </div>

      <div className="wtp-street-light" aria-hidden="true" />
      <div className="wtp-street-vignette" aria-hidden="true" />
      <div className="wtp-street-vignette-bottom" aria-hidden="true" />
      <div className="wtp-street-arch" aria-hidden="true">
        <img src={getArtDataUri('archFrame', theme)} alt="" className="wtp-street-arch-img" draggable={false} />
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
