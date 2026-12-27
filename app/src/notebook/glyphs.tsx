import type { ReactElement } from 'react';
import type { NotebookObjectId } from './objects.ts';

/**
 * Hand-drawn objects on a 48 x 48 grid. Colours come from classes in notebook.css, which use theme tokens,
 * so every look (morning, evening, night, festival) recolours them.
 */

/** A gear's outline: teeth on a circle. */
function gearPath(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const points: string[] = [];
  for (let i = 0; i < teeth * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    for (const shift of [-0.22, 0.22]) {
      const a = ((i + shift + 0.5) / (teeth * 2)) * Math.PI * 2;
      points.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
    }
  }
  return `M${points.join(' L')} Z`;
}

const DRAWINGS: Readonly<Record<NotebookObjectId, ReactElement>> = {
  'wheel-mark': (
    <>
      <path className="nb-sand" d="M5 30 Q24 22 43 29 L44 41 Q24 36 4 42 Z" />
      <path className="nb-track" d="M8 39 C16 31 24 22 34 9" />
      <path className="nb-track" d="M17 41 C25 33 33 24 42 12" />
      <path className="nb-line nb-thin" d="M10 37 l3 1 M14 32 l3 1 M19 27 l3 1 M24 21 l3 1 M29 15 l3 1" />
    </>
  ),
  'brass-flake': (
    <>
      <path className="nb-brass nb-line" d="M10 30 L18 11 L27 17 L38 9 L36 24 L41 34 L25 38 L15 40 Z" />
      <path className="nb-shine" d="M19 17 L23 20 M31 15 L33 21" />
      <path className="nb-line nb-thin" d="M24 13 L22 22 L27 27 L25 36" />
      <circle className="nb-spark" cx="40" cy="12" r="2" />
    </>
  ),
  'repair-receipt': (
    <>
      <path
        className="nb-slip nb-line"
        d="M12 6 L37 8 L35 40 L32 37 L29 40 L26 37 L23 40 L20 37 L17 40 L14 37 L10 39 Z"
        transform="rotate(4 24 24)"
      />
      <path className="nb-line nb-thin" d="M15 13 L32 14 M15 18 L29 19 M15 23 L31 24" transform="rotate(4 24 24)" />
      <circle className="nb-stamp" cx="27" cy="31" r="5" transform="rotate(4 24 24)" />
    </>
  ),
  'shining-key': (
    <>
      <circle className="nb-brass nb-line" cx="15" cy="17" r="8" />
      <circle className="nb-paper nb-line" cx="15" cy="17" r="3" />
      <path className="nb-brass nb-line" d="M21 22 L38 37 L35 40 L32 37 L30 39 L27 36 L29 34 L18 24 Z" />
      <path className="nb-shine" d="M38 8 L38 16 M34 12 L42 12" />
    </>
  ),
  'brass-gear': (
    <>
      <path className="nb-brass nb-line" d={gearPath(24, 24, 17, 13, 10)} />
      <circle className="nb-paper nb-line" cx="24" cy="24" r="5" />
      <path className="nb-shine" d="M14 17 Q18 12 24 11" />
      <path className="nb-oil" d="M39 37 q2 3 0 5 q-2 -2 0 -5 Z" />
    </>
  ),
  'folded-page': (
    <>
      <path className="nb-paper nb-line" d="M8 9 L40 7 L41 40 L9 42 Z" />
      <path className="nb-fold" d="M24 8 L25 41 M8.5 25.5 L40.5 23.5" />
      <circle className="nb-line nb-none" cx="17" cy="16" r="5" />
      <path className="nb-line nb-thin" d="M17 16 L17 13 M17 16 L19 17" />
      <path className="nb-line nb-thin" d="M29 31 L36 31 M29 35 L36 35 M13 32 L20 32 M13 36 L20 36" />
    </>
  ),
  'swerve-marks': (
    <>
      <path className="nb-sand" d="M4 34 Q24 28 44 33 L44 44 L4 44 Z" />
      <path className="nb-track" d="M8 42 C14 30 16 22 30 16 C36 13 40 14 44 10" />
      <path className="nb-track" d="M15 43 C20 32 22 26 33 22 C38 20 41 21 45 18" />
      <path className="nb-umbrella nb-line" d="M6 18 Q12 8 18 18 Z" />
      <path className="nb-line" d="M12 18 L12 26" />
    </>
  ),
  'chai-glass': (
    <>
      <path className="nb-glass nb-line" d="M14 15 L34 15 L31 41 L17 41 Z" />
      <path className="nb-tea" d="M15.2 22 L32.8 22 L31 39.5 L17 39.5 Z" />
      <path className="nb-line nb-thin" d="M16 28 L32 28" />
      <path className="nb-steam" d="M19 11 q-2 -3 0 -6 M24 11 q-2 -3 0 -6 M29 11 q-2 -3 0 -6" />
    </>
  ),
  'paper-tag': (
    <>
      <path className="nb-line nb-none" d="M8 6 Q14 10 17 14" />
      <path className="nb-paper nb-line" d="M17 12 L38 17 L36 41 L13 37 L12 18 Z" />
      <circle className="nb-paper nb-line" cx="17.5" cy="17" r="2" />
      <path className="nb-ink" d="M17 25 L33 28 M16 30 L30 33" />
    </>
  ),
  'four-bricks': (
    <>
      <rect className="nb-brick nb-line" x="9" y="33" width="30" height="8" rx="1" />
      <rect className="nb-brick nb-line" x="11" y="25" width="28" height="8" rx="1" />
      <rect className="nb-brick nb-line" x="9" y="17" width="29" height="8" rx="1" />
      <rect className="nb-brick nb-line" x="12" y="9" width="26" height="8" rx="1" />
      <path className="nb-line nb-thin" d="M24 33 L24 41 M22 25 L22 33 M27 17 L27 25 M21 9 L21 17" />
    </>
  ),
  'kamala-notebook': (
    <>
      <rect className="nb-cover nb-line" x="11" y="7" width="27" height="34" rx="2" />
      <path className="nb-line nb-thin" d="M17 15 L33 15 M17 20 L33 20 M17 25 L29 25" />
      <path className="nb-ring" d="M9 12 L13 12 M9 19 L13 19 M9 26 L13 26 M9 33 L13 33" />
      <path className="nb-pen nb-line" d="M30 44 L42 24 L45 26 L33 46 Z" />
    </>
  ),
  'hidden-water': (
    <>
      <path
        className="nb-stone nb-line"
        d="M4 10 L17 9 L18 19 L5 20 Z M19 9 L31 8 L32 18 L19 19 Z M33 8 L44 9 L44 18 L33 18 Z"
      />
      <path className="nb-water" d="M4 30 Q10 26 16 30 T28 30 T40 30 Q42 29 44 29 L44 43 L4 43 Z" />
      <path className="nb-shine" d="M9 35 Q13 33 17 35 M25 37 Q29 35 33 37" />
      <path className="nb-drop nb-line" d="M24 21 q-3.5 5 0 7.5 q3.5 -2.5 0 -7.5 Z" />
    </>
  ),
  lantern: (
    <>
      <path className="nb-line nb-none" d="M19 9 Q24 3 29 9" />
      <rect className="nb-metal nb-line" x="16" y="9" width="16" height="4" rx="1" />
      <path className="nb-glow" d="M15 13 L33 13 L35 36 L13 36 Z" />
      <path className="nb-line nb-none" d="M15 13 L33 13 L35 36 L13 36 Z" />
      <path className="nb-flame" d="M24 21 q-4 6 0 10 q4 -4 0 -10 Z" />
      <rect className="nb-metal nb-line" x="12" y="36" width="24" height="5" rx="1" />
    </>
  ),
  kettle: (
    <>
      <path className="nb-metal nb-line" d="M12 40 Q8 24 18 18 L30 18 Q40 24 36 40 Z" />
      <path className="nb-line nb-none" d="M18 18 Q24 6 30 18" />
      <path className="nb-metal nb-line" d="M36 28 L44 20 L45 23 L38 33" />
      <circle className="nb-metal nb-line" cx="24" cy="16" r="2" />
      <path className="nb-steam" d="M43 15 q-2 -3 0 -6" />
    </>
  ),
  'fifth-letter': (
    <>
      <rect className="nb-paper nb-line" x="6" y="12" width="36" height="25" rx="2" />
      <path className="nb-line nb-none" d="M7 13 L24 27 L41 13" />
      <circle className="nb-stamp" cx="24" cy="27" r="4" />
      <path className="nb-ink" d="M10 33 L18 33" />
      <text className="nb-num" x="36" y="34" textAnchor="middle">
        5
      </text>
    </>
  ),
};

export function NotebookGlyph({
  id,
  size = 48,
}: {
  readonly id: NotebookObjectId;
  readonly size?: number;
}): ReactElement {
  return (
    <svg className="wtp-nb-glyph" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false">
      {DRAWINGS[id]}
    </svg>
  );
}
