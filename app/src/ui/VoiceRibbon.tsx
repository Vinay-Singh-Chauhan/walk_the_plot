import { useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from './useReducedMotion.ts';

export interface VoiceRibbonProps {
  level: number;
  listening: boolean;
  label: string;
  sublabel?: string;
  action?: ReactNode;
  glyphs?: readonly [string, string, string];
  reducedMotion?: boolean;
  ariaLabel?: string;
  className?: string;
}

const DEFAULT_GLYPHS: readonly [string, string, string] = ['अ', 'అ', 'A'];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function applyRibbonWave(
  nodes: {
    mainPath: SVGPathElement | null;
    softPath: SVGPathElement | null;
    leftGlyph: SVGGElement | null;
    midGlyph: SVGGElement | null;
    rightGlyph: SVGGElement | null;
  },
  energy: number,
): void {
  const amp = 12 + energy * 28;
  const c1y = 56 - amp;
  const c2y = 56 + amp;
  const c3y = 56 - amp * 0.85;
  const c4y = 56 + amp * 0.85;

  nodes.mainPath?.setAttribute(
    'd',
    `M8 56 C64 ${c1y.toFixed(1)}, 120 ${c2y.toFixed(1)}, 180 54 C240 ${c3y.toFixed(1)}, 296 ${c4y.toFixed(1)}, 352 54`,
  );
  nodes.softPath?.setAttribute(
    'd',
    `M6 56 C62 ${(c1y - 6).toFixed(1)}, 118 ${(c2y + 6).toFixed(1)}, 180 54 C242 ${(c3y - 6).toFixed(1)}, 298 ${(c4y + 6).toFixed(1)}, 354 54`,
  );

  const sLeft = 0.94 + energy * 0.14;
  const sMid = 0.96 + (1 - energy * 0.5) * 0.12;
  const sRight = 0.94 + energy * 0.12;

  nodes.leftGlyph?.setAttribute(
    'transform',
    `translate(88 ${(48 - energy * 8).toFixed(1)}) scale(${sLeft.toFixed(3)})`,
  );
  nodes.midGlyph?.setAttribute('transform', `translate(180 ${(52 + energy * 6).toFixed(1)}) scale(${sMid.toFixed(3)})`);
  nodes.rightGlyph?.setAttribute(
    'transform',
    `translate(272 ${(58 - energy * 7).toFixed(1)}) scale(${sRight.toFixed(3)})`,
  );
}

export function VoiceRibbon({
  level,
  listening,
  label,
  sublabel,
  action,
  glyphs = DEFAULT_GLYPHS,
  reducedMotion,
  ariaLabel,
  className,
}: VoiceRibbonProps): ReactElement {
  const uid = useId().replace(/:/g, '');
  const gradMainId = `wtp-vr-main-${uid}`;
  const gradSoftId = `wtp-vr-soft-${uid}`;

  const isReduced = useReducedMotion(reducedMotion);
  const clamped = clamp01(level);
  const percent = Math.round(clamped * 100);

  const mainPathRef = useRef<SVGPathElement | null>(null);
  const softPathRef = useRef<SVGPathElement | null>(null);
  const leftGlyphRef = useRef<SVGGElement | null>(null);
  const midGlyphRef = useRef<SVGGElement | null>(null);
  const rightGlyphRef = useRef<SVGGElement | null>(null);
  const levelRef = useRef(clamped);
  const phaseRef = useRef(0);

  useEffect(() => {
    levelRef.current = clamped;
    if (!listening || isReduced || typeof requestAnimationFrame !== 'function') {
      applyRibbonWave(
        {
          mainPath: mainPathRef.current,
          softPath: softPathRef.current,
          leftGlyph: leftGlyphRef.current,
          midGlyph: midGlyphRef.current,
          rightGlyph: rightGlyphRef.current,
        },
        listening ? Math.max(0.28, clamped) : clamped * 0.5,
      );
    }
  }, [clamped, listening, isReduced]);

  useEffect(() => {
    if (!listening || isReduced || typeof requestAnimationFrame !== 'function') {
      return;
    }

    let rafId = 0;
    let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      phaseRef.current += dt * 3.4;

      // Idle gentle pulse ensures the ribbon stays visibly alive even at level 0.
      const idleWave = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(phaseRef.current));
      const voiceLift = levelRef.current * (0.72 + 0.28 * Math.sin(phaseRef.current * 1.6));
      const energy = clamp01(Math.max(idleWave, voiceLift));
      applyRibbonWave(
        {
          mainPath: mainPathRef.current,
          softPath: softPathRef.current,
          leftGlyph: leftGlyphRef.current,
          midGlyph: midGlyphRef.current,
          rightGlyph: rightGlyphRef.current,
        },
        energy,
      );
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [listening, isReduced]);

  const classes = ['wtp-ribbon', listening ? 'wtp-ribbon--listening' : '', className ?? ''].filter(Boolean).join(' ');

  return (
    <div
      className={classes}
      role="meter"
      aria-label={ariaLabel ?? label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      data-listening={listening ? 'true' : 'false'}
      data-reduced-motion={isReduced ? 'true' : 'false'}
    >
      <div className="wtp-ribbon-visual" aria-hidden="true">
        <svg className="wtp-ribbon-svg" viewBox="0 0 360 110" focusable="false">
          <defs>
            <linearGradient id={gradMainId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--wtp-lavender-deep)" stopOpacity="0.18" />
              <stop offset="18%" stopColor="var(--wtp-lavender-deep)" stopOpacity="0.92" />
              <stop offset="48%" stopColor="var(--wtp-lavender)" stopOpacity="0.95" />
              <stop offset="72%" stopColor="var(--wtp-peach)" stopOpacity="0.95" />
              <stop offset="88%" stopColor="var(--wtp-orange)" stopOpacity="0.94" />
              <stop offset="100%" stopColor="var(--wtp-orange)" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id={gradSoftId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--wtp-lavender)" stopOpacity="0" />
              <stop offset="32%" stopColor="var(--wtp-lavender-deep)" stopOpacity="0.34" />
              <stop offset="68%" stopColor="var(--wtp-orange)" stopOpacity="0.38" />
              <stop offset="100%" stopColor="var(--wtp-peach)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            ref={softPathRef}
            d="M6 56 C62 18, 118 92, 180 54 C242 16, 298 92, 354 54"
            fill="none"
            stroke={`url(#${gradSoftId})`}
            strokeWidth="24"
            strokeLinecap="round"
          />
          <path
            ref={mainPathRef}
            d="M8 56 C64 26, 120 86, 180 54 C240 22, 296 86, 352 54"
            fill="none"
            stroke={`url(#${gradMainId})`}
            strokeWidth="11"
            strokeLinecap="round"
          />
          <g ref={leftGlyphRef} transform="translate(88 46)">
            <circle r="22" className="wtp-ribbon-glyph-circle wtp-ribbon-glyph-circle--left" />
            <circle r="18" className="wtp-ribbon-glyph-fill--left" />
            <text x="0" y="7" textAnchor="middle" className="wtp-ribbon-glyph-text wtp-ribbon-glyph-text--left">
              {glyphs[0]}
            </text>
          </g>
          <g ref={midGlyphRef} transform="translate(180 54)">
            <circle r="24" className="wtp-ribbon-glyph-circle wtp-ribbon-glyph-circle--mid" />
            <circle r="19.5" className="wtp-ribbon-glyph-fill--mid" />
            <text x="0" y="7" textAnchor="middle" className="wtp-ribbon-glyph-text wtp-ribbon-glyph-text--mid">
              {glyphs[1]}
            </text>
          </g>
          <g ref={rightGlyphRef} transform="translate(272 60)">
            <circle r="22" className="wtp-ribbon-glyph-circle wtp-ribbon-glyph-circle--right" />
            <circle r="18" className="wtp-ribbon-glyph-fill--right" />
            <text x="0" y="7" textAnchor="middle" className="wtp-ribbon-glyph-text wtp-ribbon-glyph-text--right">
              {glyphs[2]}
            </text>
          </g>
        </svg>
      </div>
      <div className="wtp-ribbon-track" aria-hidden="true">
        <div
          className="wtp-ribbon-fill"
          style={{ transform: `scaleX(${listening ? Math.max(0.18, clamped) : clamped})` }}
        />
      </div>
      <p className="wtp-ribbon-label">{label}</p>
      {sublabel ? <p className="wtp-ribbon-sublabel">{sublabel}</p> : null}
      {action ? <div className="wtp-ribbon-action">{action}</div> : null}
    </div>
  );
}
