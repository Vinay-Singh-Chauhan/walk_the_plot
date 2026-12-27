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
import { getArchDataUri, getArtDataUri } from './artUris.ts';
import { ClueIcon } from './Icon.tsx';
import { DockHeightContext } from './shellViewport.ts';
import {
  CAP_WIDTH_M,
  GROUND_LENGTH_M,
  GROUND_TILE_M,
  GROUND_WIDTH_M,
  LOOP_M,
  POTHOLE_MARK,
  RECYCLE_Z_M,
  STREET_ITEMS,
  WHEEL_TRACK_MARK,
  archHeightFor,
  cameraLift,
  groundTransform,
  placeCap,
  placeUpright,
  placeWall,
  roadMarkFor,
  roadMarkTransform,
  speedFor,
  viewportFor,
  type Placement,
  type RoadMark,
  type StreetItem,
  type Viewport,
} from './streetScene.ts';
import { useTheme, type ThemeId } from './theme/index.ts';
import { useReducedMotion } from './useReducedMotion.ts';

export interface StreetProps {
  walking: boolean;
  cadenceSpm?: number;
  darkLamp?: boolean;
  /** How many lamps are lit, from the nearest one. All of them when left out. */
  litLamps?: number;
  clueType?: ClueIconKey;
  cluePillLabel?: string;
  /** The walker said there is a pothole: it opens on the road, with the thela's wheel track through it. */
  pothole?: boolean;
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

function artUriFor(item: StreetItem, dark: boolean, theme: ThemeId): string {
  if (item.kind !== 'lamp') return getArtDataUri(item.art, theme);
  return getArtDataUri(dark ? 'propLampDark' : 'propLampGlow', theme);
}

// Farther things sit lower in the stack. Everything approaches at the same speed, so the order
// only changes when an item goes back to the far end.
const TOP_LAYER = 1_000_000;
const INITIAL_LAYERS: readonly number[] = STREET_ITEMS.map(
  (item) => TOP_LAYER - STREET_ITEMS.filter((other) => other.z < item.z).length,
);

const lengthInUnits = (metres: number): string => `calc(var(--wtp-street-unit) * ${metres})`;

const markStyle = (mark: RoadMark, view: Viewport): CSSProperties => ({
  width: lengthInUnits(mark.widthM),
  height: lengthInUnits(mark.lengthM),
  transform: roadMarkTransform(roadMarkFor(mark, view), view),
});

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
  litLamps = Infinity,
  clueType,
  cluePillLabel,
  pothole = false,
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
      if (world) world.style.transform = 'none';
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
      data-pothole={pothole ? 'true' : undefined}
      data-tara-mood={taraMood}
    >
      <div
        className="wtp-street-camera"
        style={{ transform: `translateY(${-cameraLift(view, dockHeight)}px)` }}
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
          {pothole ? (
            <>
              <div
                className="wtp-street-mark wtp-street-mark--track"
                data-road-mark="wheel-track"
                style={markStyle(WHEEL_TRACK_MARK, view)}
              >
                <svg viewBox="0 0 100 1000" preserveAspectRatio="none" className="wtp-street-mark-svg">
                  <path className="wtp-street-track-line" d="M18 0 C 22 300, 14 620, 20 1000" pathLength={1} />
                  <path className="wtp-street-track-line" d="M82 0 C 86 300, 78 620, 84 1000" pathLength={1} />
                </svg>
              </div>
              <div
                className="wtp-street-mark wtp-street-mark--pothole"
                data-road-mark="pothole"
                style={markStyle(POTHOLE_MARK, view)}
              >
                <svg viewBox="0 0 170 220" preserveAspectRatio="none" className="wtp-street-mark-svg">
                  <path
                    className="wtp-street-pothole-rim"
                    d="M30 60 C 52 18, 128 14, 150 58 C 172 104, 160 170, 118 196 C 80 218, 26 200, 14 150 C 4 112, 12 88, 30 60 Z"
                  />
                  <path
                    className="wtp-street-pothole-hole"
                    d="M44 72 C 62 40, 118 36, 136 70 C 152 104, 144 158, 112 178 C 82 196, 42 182, 32 146 C 24 116, 30 92, 44 72 Z"
                  />
                  <path
                    className="wtp-street-pothole-wall"
                    d="M44 72 C 62 40, 118 36, 136 70 C 140 78, 142 86, 142 92 C 124 66, 62 62, 38 96 C 38 88, 40 80, 44 72 Z"
                  />
                  <path
                    className="wtp-street-pothole-crack"
                    d="M150 58 L 166 40 M14 150 L 2 170 M118 196 L 128 216 M30 60 L 18 36"
                  />
                </svg>
              </div>
            </>
          ) : null}
          <div className="wtp-street-haze" />

          <div className="wtp-street-props">
            {STREET_ITEMS.map((item, i) => {
              const dark = isDarkLamp(item, darkLamp);
              const off = !dark && item.kind === 'lamp' && (item.slotIdx ?? 0) >= litLamps;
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
                    data-lamp-state={item.kind === 'lamp' ? (dark ? 'dark' : off ? 'off' : 'glow') : undefined}
                  >
                    {dark ? <span className="wtp-street-dark-pool" /> : null}
                    <img
                      src={artUriFor(item, dark, theme)}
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
        <img
          src={getArchDataUri(theme, archHeightFor(view))}
          alt=""
          className="wtp-street-arch-img"
          draggable={false}
        />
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
