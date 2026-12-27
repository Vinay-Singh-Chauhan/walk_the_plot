/** Signs with a fixed meaning: the four things a walker can report, and the bell on the share poster. */

export type ClueIconKey = 'POTHOLE' | 'GARBAGE' | 'STREETLIGHT' | 'CLEAR';

export interface ArtAsset {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  readonly svg: string;
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const artAssets = {
  cluePothole: {
    file: 'clue-pothole.svg',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Pothole clue icon">
  <defs>
    <linearGradient id="cp-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2EE"/>
      <stop offset="100%" stop-color="#FFE0D8"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#cp-bg)" stroke="#FF6B4A" stroke-width="2.2"/>
  <path d="M12 34 L52 34 L54 47 L10 47 Z" fill="#E8D2B5" stroke="#9E7E5F" stroke-width="1.8" stroke-linejoin="round"/>
  <ellipse cx="32" cy="37" rx="13" ry="6" fill="#3B2F4A" stroke="#FF6B4A" stroke-width="2"/>
  <path d="M22 37 Q32 43 42 37" fill="none" stroke="#B53017" stroke-width="2" stroke-linecap="round"/>
  <path d="M18 40 L14 44 M46 39 L50 44" stroke="#B53017" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M32 13 L41 27 L23 27 Z" fill="#FF6B4A" stroke="#FFFDF9" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M32 18.5 L32 22.4" stroke="#FFFDF9" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="32" cy="24.8" r="1.2" fill="#FFFDF9"/>
</svg>`,
  },
  clueGarbage: {
    file: 'clue-garbage.svg',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Garbage clue icon">
  <defs>
    <linearGradient id="cg-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF4E6"/>
      <stop offset="100%" stop-color="#FCE0C2"/>
    </linearGradient>
    <linearGradient id="cg-sack" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F7C27D"/>
      <stop offset="100%" stop-color="#E39045"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#cg-bg)" stroke="#F2994A" stroke-width="2.2"/>
  <line x1="12" y1="47" x2="52" y2="47" stroke="#A64D0A" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>
  <path d="M16 46 Q15 32 25 28 L24 21 L32 24 L38 20 L37 28 Q47 32 48 46 Z" fill="url(#cg-sack)" stroke="#A64D0A" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M24 29 Q31 33 38 29" fill="none" stroke="#3B2F4A" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M25 38 Q32 42 40 37" fill="none" stroke="#7A451C" stroke-width="1.8" stroke-linecap="round"/>
  <rect x="13" y="41" width="7" height="5" rx="2" fill="#FFFDF9" stroke="#C9AD88" stroke-width="1"/>
  <circle cx="48" cy="43" r="3" fill="#FF6B4A"/>
  <path d="M26 17 Q28 13 30 16 M35 16 Q37 12 40 15" fill="none" stroke="#A64D0A" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
</svg>`,
  },
  clueStreetlight: {
    file: 'clue-streetlight.svg',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Broken streetlight clue icon">
  <defs>
    <linearGradient id="cs-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F2ECF9"/>
      <stop offset="100%" stop-color="#FFE4DD"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#cs-bg)" stroke="#FF6B4A" stroke-width="2.2"/>
  <path d="M24 50 L24 20 Q24 14 31 14 L38 14" fill="none" stroke="#3B2F4A" stroke-width="3" stroke-linecap="round"/>
  <line x1="18" y1="50" x2="30" y2="50" stroke="#3B2F4A" stroke-width="3" stroke-linecap="round"/>
  <path d="M31 19 L45 19 L43 15 L33 15 Z" fill="#3B2F4A"/>
  <polygon points="32,19 44,19 42,32 34,32" fill="#DCE4F2" stroke="#3B2F4A" stroke-width="2"/>
  <path d="M36 20 L39 25 L36 28 L39 31" fill="none" stroke="#B53017" stroke-width="1.8" stroke-linecap="round"/>
  <line x1="29" y1="39" x2="49" y2="19" stroke="#FF6B4A" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M47 36 L51 39 M44 42 L47 46" stroke="#B53017" stroke-width="1.8" stroke-linecap="round"/>
</svg>`,
  },
  clueClear: {
    file: 'clue-clear.svg',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="All clear clue icon">
  <defs>
    <linearGradient id="cc-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F1F6ED"/>
      <stop offset="100%" stop-color="#DCE8D4"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#cc-bg)" stroke="#7FA36B" stroke-width="2.2"/>
  <circle cx="32" cy="32" r="19" fill="#7FA36B" opacity="0.22"/>
  <circle cx="32" cy="32" r="15" fill="#3E5C2E" stroke="#FFFDF9" stroke-width="2"/>
  <path d="M24 32.5 L29.5 38 L41 26" fill="none" stroke="#FFFDF9" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  },
  brassBell: {
    file: 'brass-bell.svg',
    width: 64,
    height: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Warm golden brass community hall bell for Case 1 Gayab Ghanti">
  <defs>
    <linearGradient id="bb-brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFE6AE"/>
      <stop offset="48%" stop-color="#F2994A"/>
      <stop offset="100%" stop-color="#BA6A19"/>
    </linearGradient>
    <radialGradient id="bb-glow" cx="50%" cy="52%" r="48%">
      <stop offset="0%" stop-color="#FDE7CF" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#FDE7CF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="32" cy="34" r="28" fill="url(#bb-glow)"/>
  <path d="M32 6 C28 6 26 9 26 12 C26 14 29 15 32 15 C35 15 38 14 38 12" fill="none" stroke="#A64D0A" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="32" cy="18" r="3.5" fill="none" stroke="#BA6A19" stroke-width="2.4"/>
  <path d="M20 40 C20 27 24 20 32 20 C40 20 44 27 44 40 L50 48 L14 48 Z" fill="url(#bb-brass)" stroke="#3B2F4A" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M18 42 L46 42" stroke="#8F4B0C" stroke-width="2" stroke-linecap="round"/>
  <path d="M23 30 Q32 33 41 30" fill="none" stroke="#FFFDF9" stroke-width="1.8" opacity="0.72" stroke-linecap="round"/>
  <path d="M26 24 C23 29 22 35 22 39" fill="none" stroke="#FFFDF9" stroke-width="2.2" stroke-linecap="round" opacity="0.76"/>
  <circle cx="32" cy="52" r="4.8" fill="#F2994A" stroke="#3B2F4A" stroke-width="2"/>
  <path d="M10 32 Q7 36 10 40 M54 32 Q57 36 54 40" fill="none" stroke="#A64D0A" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
</svg>`,
  },
  pinOpen: {
    file: 'inline',
    width: 40,
    height: 48,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48" width="40" height="48" fill="none"><path d="M20 46C12 35 5 28 5 18a15 15 0 0 1 30 0c0 10-7 17-15 28Z" fill="#b86e14" stroke="#ffffff" stroke-width="2.5"/><path d="M16 27V13q0-4 4-4h3" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/><path d="M20 15q4-6 8 0Z" fill="#ffffff"/></svg>',
  },
  pinFixed: {
    file: 'inline',
    width: 40,
    height: 48,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 48" width="40" height="48" fill="none"><path d="M20 46C12 35 5 28 5 18a15 15 0 0 1 30 0c0 10-7 17-15 28Z" fill="#2f6d52" stroke="#ffffff" stroke-width="2.5"/><path d="M13.5 18.5l4.5 4.5 8.5-9" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
} as const satisfies Record<string, ArtAsset>;

export const clueIcons: Record<ClueIconKey, ArtAsset> = {
  POTHOLE: artAssets.cluePothole,
  GARBAGE: artAssets.clueGarbage,
  STREETLIGHT: artAssets.clueStreetlight,
  CLEAR: artAssets.clueClear,
};
