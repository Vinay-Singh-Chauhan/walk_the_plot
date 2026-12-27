import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { ClueIconKey } from './art/index.ts';
import { ClueIcon } from './Icon.tsx';
import { LANE_PALETTES } from './lanePalettes.ts';
import { paintMoving, paintStill } from './paintLane.ts';
import { DockHeightContext } from './shellViewport.ts';
import { cameraLift, lampsAt, potholeZ, speedFor, viewportFor, type Viewport } from './streetScene.ts';
import { useTheme } from './theme/index.ts';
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
  reducedMotion?: boolean;
  dim?: boolean;
  height?: string;
  topHud?: ReactNode;
  bottomOverlay?: ReactNode;
  debugLabel?: string;
  ariaLabel?: string;
  className?: string;
}

/** Sharper than this costs battery and is not seen while walking. */
const STILL_PIXEL_RATIO = 2;
const MOVING_PIXEL_RATIO = 1.5;
/** 30 pictures a second look smooth at walking pace and spare the battery. */
const FRAME_MS = 1000 / 30;

/** Fits the canvas to the stage and returns its brush. jsdom has none. */
function brushFor(canvas: HTMLCanvasElement, view: Viewport, maxRatio: number): CanvasRenderingContext2D | null {
  const ratio = Math.min(maxRatio, window.devicePixelRatio || 1);
  canvas.width = Math.round(view.width * ratio);
  canvas.height = Math.round(view.height * ratio);
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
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
  const stillRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pictureRef = useRef<HTMLDivElement | null>(null);
  const travelledRef = useRef(0);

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

  const holeZ = pothole ? potholeZ(view, dockHeight) : null;

  useLayoutEffect(() => {
    const ctx = stillRef.current && brushFor(stillRef.current, view, STILL_PIXEL_RATIO);
    if (ctx) paintStill(ctx, view, LANE_PALETTES[theme]);
  }, [view, theme]);

  // Layout effect: the first painted frame already shows the street. A standing street is drawn once.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = brushFor(canvas, view, isMoving ? MOVING_PIXEL_RATIO : STILL_PIXEL_RATIO);
    const draw = () => {
      canvas.dataset.travelled = travelledRef.current.toFixed(3);
      if (ctx)
        paintMoving(ctx, view, LANE_PALETTES[theme], {
          travelled: travelledRef.current,
          litLamps,
          darkLamp,
          potholeZ: holeZ,
        });
    };
    draw();
    if (!isMoving || typeof requestAnimationFrame !== 'function') return;

    const picture = pictureRef.current;
    const speed = speedFor(effectiveCadence);
    let rafId = 0;
    let lastTs: number | null = null;
    let steps = 0;
    const step = (ts: number) => {
      rafId = requestAnimationFrame(step);
      if (lastTs === null) {
        lastTs = ts;
        return;
      }
      const passed = ts - lastTs;
      // A little slack, so a 60 Hz screen shows every second frame and not every third.
      if (passed < FRAME_MS - 4) return;
      lastTs = ts;
      const dt = Math.min(0.1, passed / 1000);
      travelledRef.current += speed * dt;
      steps += dt * (effectiveCadence / 60);
      draw();
      // One dip per step.
      if (picture)
        picture.style.transform = `translateY(${(Math.sin(steps * Math.PI * 2) * 2).toFixed(2)}px) scale(1.01)`;
    };
    rafId = requestAnimationFrame(step);
    return () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      if (picture) picture.style.transform = '';
    };
  }, [isMoving, effectiveCadence, view, theme, litLamps, darkLamp, holeZ]);

  const classes = [
    'wtp-street',
    isMoving ? 'wtp-street--walking' : 'wtp-street--still',
    dim ? 'wtp-street--dim' : '',
    darkLamp ? 'wtp-street--dark-lamp' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const nearestLamp = lampsAt(0, litLamps, darkLamp).at(-1);
  // Shows below the picture when the camera is raised.
  const stageStyle: CSSProperties = { height, backgroundColor: LANE_PALETTES[theme].road[2] };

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
      data-nearest-lamp={nearestLamp?.state}
    >
      <div
        className="wtp-street-camera"
        style={{ transform: `translateY(${-cameraLift(view, dockHeight)}px)` }}
        aria-hidden="true"
      >
        <div ref={pictureRef} className="wtp-street-picture">
          <canvas ref={stillRef} className="wtp-street-canvas" />
          <canvas ref={canvasRef} className="wtp-street-canvas" />
        </div>
      </div>
      <div className="wtp-street-scrim" aria-hidden="true" />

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
