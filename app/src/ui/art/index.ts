/**
 * Walk the Plot first-person watercolour pastel street SVG art registry.
 * Pure TypeScript with zero framework dependencies; mirrors the standalone
 * .svg files in this directory so components can use either inline markup
 * or data URIs.
 */

export type TaraMood = 'curious' | 'listening' | 'thinking' | 'pleased';
export type ClueIconKey = 'POTHOLE' | 'GARBAGE' | 'STREETLIGHT' | 'CLEAR';
export type LampState = 'glow' | 'dark';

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
  archFrame: {
    file: 'arch-frame.svg',
    width: 800,
    height: 540,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540" width="800" height="540" preserveAspectRatio="none" role="img" aria-label="Scalloped Indian sandstone arch with hanging sage vines framing the street">
  <defs>
    <linearGradient id="arch-stone-l" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#D7BC9A"/>
      <stop offset="55%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#F5E7D4"/>
    </linearGradient>
    <linearGradient id="arch-stone-r" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0%" stop-color="#D7BC9A"/>
      <stop offset="55%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#F5E7D4"/>
    </linearGradient>
    <linearGradient id="arch-spandrel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E3C9A8"/>
      <stop offset="65%" stop-color="#EFE0CC"/>
      <stop offset="100%" stop-color="#F7EBDC"/>
    </linearGradient>
    <linearGradient id="arch-leaf-g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#9BBE84"/>
      <stop offset="100%" stop-color="#698B56"/>
    </linearGradient>
    <radialGradient id="arch-corner-wash-l" cx="0%" cy="0%" r="75%">
      <stop offset="0%" stop-color="#FBF5EE" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="arch-corner-wash-r" cx="100%" cy="0%" r="75%">
      <stop offset="0%" stop-color="#FBF5EE" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <path fill="url(#arch-spandrel)" stroke="#B79A76" stroke-width="2" stroke-linejoin="round" d="M0 0 L800 0 L800 540 L744 540 L744 206 Q740 162 710 156 Q698 118 660 112 Q638 78 594 78 Q560 44 510 50 Q472 22 430 34 Q400 10 370 34 Q328 22 290 50 Q240 44 206 78 Q162 78 140 112 Q102 118 90 156 Q60 162 56 206 L56 540 L0 540 Z"/>
  <path fill="none" stroke="#FFFDF9" stroke-width="3" stroke-linecap="round" opacity="0.72" d="M744 520 L744 206 Q740 162 710 156 Q698 118 660 112 Q638 78 594 78 Q560 44 510 50 Q472 22 430 34 Q400 10 370 34 Q328 22 290 50 Q240 44 206 78 Q162 78 140 112 Q102 118 90 156 Q60 162 56 206 L56 520"/>
  <path fill="none" stroke="#C9B4E5" stroke-width="2.5" opacity="0.52" stroke-dasharray="10 8" d="M762 204 Q756 146 716 140 Q702 98 660 94 Q636 60 588 60 Q552 28 504 34 Q468 8 426 18 Q400 -2 374 18 Q332 8 296 34 Q248 28 212 60 Q164 60 140 94 Q98 98 84 140 Q44 146 38 204"/>
  <rect x="0" y="206" width="56" height="334" fill="url(#arch-stone-l)"/>
  <line x1="20" y1="224" x2="20" y2="540" stroke="#C6A884" stroke-width="1.5" opacity="0.55"/>
  <line x1="38" y1="224" x2="38" y2="540" stroke="#FFFDF9" stroke-width="1.5" opacity="0.5"/>
  <rect x="0" y="202" width="64" height="14" rx="5" fill="#DFC3A0" stroke="#B79A76" stroke-width="1.4"/>
  <rect x="4" y="216" width="56" height="8" rx="3" fill="#F0DFC9"/>
  <path d="M8 228 Q28 242 48 228" fill="none" stroke="#C6A884" stroke-width="1.6"/>
  <rect x="744" y="206" width="56" height="334" fill="url(#arch-stone-r)"/>
  <line x1="780" y1="224" x2="780" y2="540" stroke="#C6A884" stroke-width="1.5" opacity="0.55"/>
  <line x1="762" y1="224" x2="762" y2="540" stroke="#FFFDF9" stroke-width="1.5" opacity="0.5"/>
  <rect x="736" y="202" width="64" height="14" rx="5" fill="#DFC3A0" stroke="#B79A76" stroke-width="1.4"/>
  <rect x="740" y="216" width="56" height="8" rx="3" fill="#F0DFC9"/>
  <path d="M752 228 Q772 242 792 228" fill="none" stroke="#C6A884" stroke-width="1.6"/>
  <rect x="0" y="0" width="220" height="170" fill="url(#arch-corner-wash-l)"/>
  <rect x="580" y="0" width="220" height="170" fill="url(#arch-corner-wash-r)"/>
  <g>
    <path d="M18 -4 Q32 62 56 122 Q74 166 78 214" fill="none" stroke="#5B7B49" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M62 -4 Q74 44 106 86 Q128 112 138 148" fill="none" stroke="#6E8F5B" stroke-width="2" stroke-linecap="round"/>
    <path d="M112 -4 Q130 28 166 56" fill="none" stroke="#7FA36B" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M28 42 Q12 46 16 62 Q34 58 28 42 Z" fill="url(#arch-leaf-g)"/>
    <path d="M38 68 Q56 64 56 80 Q40 84 38 68 Z" fill="#8FB17A"/>
    <path d="M46 98 Q26 106 32 122 Q50 116 46 98 Z" fill="url(#arch-leaf-g)"/>
    <path d="M60 128 Q78 122 80 138 Q62 144 60 128 Z" fill="#7FA36B"/>
    <path d="M72 162 Q54 170 60 186 Q76 178 72 162 Z" fill="#8FB17A"/>
    <path d="M78 196 Q92 204 82 222 Q68 212 78 196 Z" fill="url(#arch-leaf-g)"/>
    <path d="M78 36 Q96 28 96 46 Q80 50 78 36 Z" fill="#9BBE84"/>
    <path d="M104 72 Q90 82 98 98 Q112 88 104 72 Z" fill="url(#arch-leaf-g)"/>
    <path d="M124 102 Q144 96 144 112 Q126 116 124 102 Z" fill="#8FB17A"/>
    <path d="M136 132 Q124 146 136 156 Q146 144 136 132 Z" fill="#7FA36B"/>
    <path d="M140 28 Q154 38 144 52 Q132 42 140 28 Z" fill="#9BBE84"/>
    <circle cx="52" cy="84" r="4" fill="#F7CDB0" opacity="0.9"/>
    <circle cx="118" cy="86" r="3.5" fill="#EBE4F7" opacity="0.9"/>
    <circle cx="70" cy="148" r="3.2" fill="#F7CDB0" opacity="0.85"/>
  </g>
  <g>
    <path d="M782 -4 Q768 62 744 122 Q726 166 722 214" fill="none" stroke="#5B7B49" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M738 -4 Q726 44 694 86 Q672 112 662 148" fill="none" stroke="#6E8F5B" stroke-width="2" stroke-linecap="round"/>
    <path d="M688 -4 Q670 28 634 56" fill="none" stroke="#7FA36B" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M772 42 Q788 46 784 62 Q766 58 772 42 Z" fill="url(#arch-leaf-g)"/>
    <path d="M762 68 Q744 64 744 80 Q760 84 762 68 Z" fill="#8FB17A"/>
    <path d="M754 98 Q774 106 768 122 Q750 116 754 98 Z" fill="url(#arch-leaf-g)"/>
    <path d="M740 128 Q722 122 720 138 Q738 144 740 128 Z" fill="#7FA36B"/>
    <path d="M728 162 Q746 170 740 186 Q724 178 728 162 Z" fill="#8FB17A"/>
    <path d="M722 196 Q708 204 718 222 Q732 212 722 196 Z" fill="url(#arch-leaf-g)"/>
    <path d="M722 36 Q704 28 704 46 Q720 50 722 36 Z" fill="#9BBE84"/>
    <path d="M696 72 Q710 82 702 98 Q688 88 696 72 Z" fill="url(#arch-leaf-g)"/>
    <path d="M676 102 Q656 96 656 112 Q674 116 676 102 Z" fill="#8FB17A"/>
    <path d="M664 132 Q676 146 664 156 Q654 144 664 132 Z" fill="#7FA36B"/>
    <path d="M660 28 Q646 38 656 52 Q668 42 660 28 Z" fill="#9BBE84"/>
    <circle cx="748" cy="84" r="4" fill="#F7CDB0" opacity="0.9"/>
    <circle cx="682" cy="86" r="3.5" fill="#EBE4F7" opacity="0.9"/>
    <circle cx="730" cy="148" r="3.2" fill="#F7CDB0" opacity="0.85"/>
  </g>
</svg>`,
  },
  horizonBackdrop: {
    file: 'horizon-backdrop.svg',
    width: 800,
    height: 520,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Golden-hour pastel sky with temple gopuram, distant monument arch, and palms">
  <defs>
    <linearGradient id="hz-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#DCE4F2"/>
      <stop offset="34%" stop-color="#ECE7EC"/>
      <stop offset="56%" stop-color="#FBF5EE"/>
      <stop offset="76%" stop-color="#F7CDB0"/>
      <stop offset="100%" stop-color="#F2CFA8"/>
    </linearGradient>
    <radialGradient id="hz-sun-glow" cx="50%" cy="54%" r="40%">
      <stop offset="0%" stop-color="#FFFDF9" stop-opacity="0.92"/>
      <stop offset="38%" stop-color="#FDE2C4" stop-opacity="0.62"/>
      <stop offset="72%" stop-color="#F7CDB0" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#F7CDB0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="hz-cloud-wash" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B8A4E3" stop-opacity="0.16"/>
      <stop offset="50%" stop-color="#FFFDF9" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#F7CDB0" stop-opacity="0.28"/>
    </linearGradient>
    <linearGradient id="hz-road-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F4DEC8"/>
      <stop offset="28%" stop-color="#E8D2B5"/>
      <stop offset="75%" stop-color="#DEC3A2"/>
      <stop offset="100%" stop-color="#D2B38F"/>
    </linearGradient>
    <linearGradient id="hz-sidewalk" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F7E9D7"/>
      <stop offset="100%" stop-color="#EAD2B6"/>
    </linearGradient>
  </defs>
  <rect width="800" height="520" fill="url(#hz-sky)"/>
  <ellipse cx="400" cy="272" rx="280" ry="185" fill="url(#hz-sun-glow)"/>
  <circle cx="400" cy="264" r="38" fill="#FFFDF9" opacity="0.72"/>
  <path d="M88 126 Q155 100 238 120 Q296 132 344 118 Q390 106 420 124 Q330 142 230 136 Q142 144 88 126 Z" fill="url(#hz-cloud-wash)"/>
  <path d="M472 108 Q544 86 632 106 Q702 122 752 106 Q696 130 612 124 Q532 132 472 108 Z" fill="#FFFDF9" opacity="0.52"/>
  <path d="M168 176 Q256 158 340 174 Q420 186 488 172 Q408 194 316 188 Q232 194 168 176 Z" fill="#EBE4F7" opacity="0.46"/>
  <g fill="none" stroke="#6E5B7D" stroke-width="1.6" stroke-linecap="round" opacity="0.45">
    <path d="M294 132 Q300 126 306 132 Q312 126 318 132"/>
    <path d="M326 146 Q330 141 335 146 Q340 141 344 146"/>
    <path d="M486 152 Q491 147 496 152 Q501 147 506 152"/>
  </g>
  <path d="M0 282 Q130 250 260 270 Q395 260 530 270 Q670 248 800 278 L800 320 L0 320 Z" fill="#D4C7DF" opacity="0.42"/>
  <g fill="#C6B4D1" opacity="0.62">
    <path d="M236 284 L236 266 L248 264 L250 250 L258 248 L260 234 L268 232 L270 218 L276 216 L282 216 L284 218 L286 232 L294 234 L296 248 L304 250 L306 264 L318 266 L318 284 Z"/>
    <circle cx="272" cy="212" r="2.2"/>
    <circle cx="279" cy="211" r="2.4"/>
    <circle cx="286" cy="212" r="2.2"/>
    <path d="M248 265 L306 265 M256 250 L298 250 M264 234 L290 234" stroke="#FBF5EE" stroke-width="1.2" opacity="0.5"/>
  </g>
  <g opacity="0.72">
    <path d="M366 288 L366 226 L360 226 L360 216 L368 214 L370 206 L430 206 L432 214 L440 216 L440 226 L434 226 L434 288 L416 288 L416 258 Q416 240 400 240 Q384 240 384 258 L384 288 Z" fill="#D5B99C"/>
    <rect x="372" y="210" width="56" height="4" rx="2" fill="#FBF5EE" opacity="0.65"/>
    <rect x="364" y="220" width="72" height="3" rx="1.5" fill="#F2DEC5" opacity="0.7"/>
  </g>
  <g fill="#D8C2BC" opacity="0.6">
    <path d="M474 286 L474 260 L498 260 L498 248 Q514 230 530 248 L530 262 L552 262 L552 246 L590 246 L590 264 L622 264 L622 286 Z"/>
    <circle cx="514" cy="237" r="2.2" fill="#D8C2BC"/>
  </g>
  <g fill="#9BB196" opacity="0.58">
    <path d="M188 286 Q192 254 184 224 L190 224 Q198 254 195 286 Z"/>
    <path d="M186 226 Q164 216 146 226 Q166 224 186 230 Z"/>
    <path d="M186 225 Q168 202 156 200 Q174 208 188 228 Z"/>
    <path d="M188 225 Q208 204 224 208 Q206 214 190 228 Z"/>
    <path d="M188 227 Q214 222 228 232 Q208 230 189 231 Z"/>
    <path d="M608 286 Q604 252 612 220 L618 220 Q610 252 614 286 Z"/>
    <path d="M614 222 Q638 212 658 224 Q636 222 614 226 Z"/>
    <path d="M614 221 Q634 198 648 196 Q628 206 613 224 Z"/>
    <path d="M612 221 Q592 200 576 206 Q594 212 611 224 Z"/>
    <path d="M612 223 Q586 218 570 228 Q592 226 611 227 Z"/>
  </g>
  <rect x="0" y="256" width="800" height="44" fill="#FBF5EE" opacity="0.34"/>
  <polygon points="0,336 400,282 0,520" fill="url(#hz-sidewalk)"/>
  <polygon points="800,336 400,282 800,520" fill="url(#hz-sidewalk)"/>
  <polygon points="366,282 434,282 760,520 40,520" fill="url(#hz-road-grad)"/>
  <line x1="366" y1="282" x2="40" y2="520" stroke="#FFFDF9" stroke-width="3" opacity="0.68"/>
  <line x1="434" y1="282" x2="760" y2="520" stroke="#FFFDF9" stroke-width="3" opacity="0.68"/>
  <g stroke="#B99F8C" stroke-width="1.5" opacity="0.28" fill="none">
    <path d="M290 340 Q400 348 510 340"/>
    <path d="M210 400 Q400 412 590 400"/>
    <path d="M122 466 Q400 482 678 466"/>
  </g>
  <polygon points="395,282 405,282 426,520 374,520" fill="#FFFDF9" opacity="0.26"/>
</svg>`,
  },
  propShopLeft: {
    file: 'prop-shop-left.svg',
    width: 220,
    height: 280,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 280" width="220" height="280" role="img" aria-label="Warm pastel Indian shop front with arched balcony and potted plants">
  <defs>
    <linearGradient id="sl-wall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FCE8DA"/>
      <stop offset="100%" stop-color="#F2CBAF"/>
    </linearGradient>
    <linearGradient id="sl-side" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#E7BFA3"/>
      <stop offset="100%" stop-color="#DCAC8C"/>
    </linearGradient>
    <linearGradient id="sl-awning" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#B8A4E3"/>
      <stop offset="100%" stop-color="#9A85CB"/>
    </linearGradient>
  </defs>
  <ellipse cx="110" cy="264" rx="92" ry="12" fill="#8C746B" opacity="0.16"/>
  <rect x="24" y="42" width="144" height="222" rx="6" fill="url(#sl-wall)" stroke="#C8A28A" stroke-width="1.8"/>
  <polygon points="168,42 204,64 204,252 168,264" fill="url(#sl-side)" stroke="#BE967C" stroke-width="1.6"/>
  <rect x="18" y="34" width="156" height="14" rx="4" fill="#E8D2B5" stroke="#BFA07E" stroke-width="1.6"/>
  <path d="M24 34 Q40 22 56 34 Q72 22 88 34 Q104 22 120 34 Q136 22 152 34 Q162 24 168 34" fill="#F0DFCA" stroke="#BFA07E" stroke-width="1.4"/>
  <path d="M58 118 L58 76 Q58 58 96 58 Q134 58 134 76 L134 118 Z" fill="#DCE4F2" stroke="#C8A28A" stroke-width="1.8"/>
  <path d="M64 116 L64 78 Q64 65 96 65 Q128 65 128 78 L128 116 Z" fill="#EBE4F7" opacity="0.7"/>
  <rect x="66" y="78" width="14" height="36" rx="2" fill="#B8A4E3" opacity="0.75"/>
  <rect x="112" y="78" width="14" height="36" rx="2" fill="#B8A4E3" opacity="0.75"/>
  <rect x="50" y="116" width="92" height="18" rx="4" fill="#E8D2B5" stroke="#BFA07E" stroke-width="1.6"/>
  <g stroke="#BFA07E" stroke-width="1.8">
    <line x1="66" y1="118" x2="66" y2="132"/>
    <line x1="82" y1="118" x2="82" y2="132"/>
    <line x1="98" y1="118" x2="98" y2="132"/>
    <line x1="114" y1="118" x2="114" y2="132"/>
    <line x1="130" y1="118" x2="130" y2="132"/>
  </g>
  <path d="M18 148 L174 148 L184 176 Q172 184 160 176 Q146 184 134 176 Q120 184 108 176 Q94 184 82 176 Q68 184 56 176 Q42 184 30 176 Q18 184 10 176 Z" fill="url(#sl-awning)" stroke="#7C6BC4" stroke-width="1.4"/>
  <g stroke="#FFFDF9" stroke-width="5" opacity="0.45">
    <line x1="42" y1="150" x2="36" y2="174"/>
    <line x1="76" y1="150" x2="72" y2="174"/>
    <line x1="110" y1="150" x2="110" y2="174"/>
    <line x1="144" y1="150" x2="148" y2="174"/>
  </g>
  <path d="M56 264 L56 196 Q56 182 96 182 Q136 182 136 196 L136 264 Z" fill="#FDE7CF" stroke="#C8A28A" stroke-width="1.8"/>
  <rect x="66" y="198" width="60" height="66" rx="4" fill="#F2994A" opacity="0.28"/>
  <line x1="68" y1="220" x2="124" y2="220" stroke="#BA7D4B" stroke-width="2" opacity="0.55"/>
  <circle cx="82" cy="214" r="4" fill="#E8D2B5"/>
  <circle cx="96" cy="213" r="4.5" fill="#F2994A" opacity="0.7"/>
  <circle cx="110" cy="214" r="3.8" fill="#E8D2B5"/>
  <path d="M178 256 L178 198 Q186 190 196 198 L196 250 Z" fill="#FBE5CE" opacity="0.75"/>
  <g>
    <path d="M26 238 L52 238 L47 264 L31 264 Z" fill="#DE8F67" stroke="#A65E3F" stroke-width="1.4"/>
    <ellipse cx="39" cy="238" rx="14" ry="4" fill="#EA9F78"/>
    <path d="M39 236 Q26 218 22 206 Q36 214 39 234 Z" fill="#7FA36B"/>
    <path d="M39 234 Q38 206 42 194 Q48 210 42 234 Z" fill="#9BBE84"/>
    <path d="M41 236 Q54 218 58 206 Q46 216 42 236 Z" fill="#6D9059"/>
  </g>
</svg>`,
  },
  propShopRight: {
    file: 'prop-shop-right.svg',
    width: 220,
    height: 280,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 280" width="220" height="280" role="img" aria-label="Warm lavender and sandstone Indian shop front with scalloped awning and potted plant">
  <defs>
    <linearGradient id="sr-wall" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F6EFEA"/>
      <stop offset="100%" stop-color="#E6DCF0"/>
    </linearGradient>
    <linearGradient id="sr-side" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#D4C5E2"/>
      <stop offset="100%" stop-color="#E3D7EE"/>
    </linearGradient>
    <linearGradient id="sr-awning" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F7CDB0"/>
      <stop offset="100%" stop-color="#EA9F6C"/>
    </linearGradient>
  </defs>
  <ellipse cx="110" cy="264" rx="92" ry="12" fill="#8C746B" opacity="0.16"/>
  <polygon points="52,44 16,66 16,252 52,264" fill="url(#sr-side)" stroke="#AB9BBC" stroke-width="1.6"/>
  <rect x="52" y="44" width="144" height="220" rx="6" fill="url(#sr-wall)" stroke="#AB9BBC" stroke-width="1.8"/>
  <rect x="46" y="34" width="156" height="14" rx="4" fill="#E8D2B5" stroke="#BFA07E" stroke-width="1.6"/>
  <path d="M52 34 Q68 22 84 34 Q100 22 116 34 Q132 22 148 34 Q164 22 180 34 Q190 24 196 34" fill="#F0DFCA" stroke="#BFA07E" stroke-width="1.4"/>
  <g>
    <path d="M74 114 L74 78 Q74 62 96 62 Q118 62 118 78 L118 114 Z" fill="#FDE8D4" stroke="#BFA07E" stroke-width="1.6"/>
    <path d="M130 114 L130 78 Q130 62 152 62 Q174 62 174 78 L174 114 Z" fill="#FDE8D4" stroke="#BFA07E" stroke-width="1.6"/>
    <rect x="70" y="114" width="108" height="10" rx="4" fill="#E8D2B5" stroke="#BFA07E" stroke-width="1.4"/>
    <g fill="#F2994A" opacity="0.72">
      <circle cx="82" cy="126" r="2.8"/>
      <circle cx="96" cy="128" r="3"/>
      <circle cx="110" cy="126" r="2.8"/>
      <circle cx="124" cy="128" r="3"/>
      <circle cx="138" cy="126" r="2.8"/>
      <circle cx="152" cy="128" r="3"/>
      <circle cx="166" cy="126" r="2.8"/>
    </g>
  </g>
  <path d="M46 150 L202 150 L210 176 Q198 184 186 176 Q172 184 160 176 Q146 184 134 176 Q120 184 108 176 Q94 184 82 176 Q68 184 56 176 Q44 184 36 176 Z" fill="url(#sr-awning)" stroke="#C98350" stroke-width="1.4"/>
  <g stroke="#FFFDF9" stroke-width="5" opacity="0.48">
    <line x1="72" y1="152" x2="66" y2="174"/>
    <line x1="106" y1="152" x2="104" y2="174"/>
    <line x1="140" y1="152" x2="142" y2="174"/>
    <line x1="174" y1="152" x2="178" y2="174"/>
  </g>
  <path d="M84 264 L84 198 Q84 182 124 182 Q164 182 164 198 L164 264 Z" fill="#E6EFE0" stroke="#7FA36B" stroke-width="2"/>
  <rect x="94" y="200" width="60" height="64" rx="4" fill="#FDE7CF" opacity="0.88"/>
  <line x1="124" y1="184" x2="124" y2="206" stroke="#A67438" stroke-width="1.8"/>
  <circle cx="124" cy="212" r="7" fill="#F2994A" opacity="0.55"/>
  <circle cx="124" cy="212" r="3.6" fill="#FFFDF9"/>
  <path d="M24 196 Q34 188 44 196 L44 248 L24 252 Z" fill="#DCE4F2" opacity="0.72"/>
  <g>
    <path d="M168 238 L194 238 L189 264 L173 264 Z" fill="#D99874" stroke="#A65E3F" stroke-width="1.4"/>
    <ellipse cx="181" cy="238" rx="14" ry="4" fill="#E7AD8B"/>
    <path d="M180 236 Q168 218 164 206 Q178 214 180 234 Z" fill="#7FA36B"/>
    <path d="M181 234 Q180 206 184 194 Q190 210 183 234 Z" fill="#9BBE84"/>
    <path d="M183 236 Q196 218 200 206 Q188 216 184 236 Z" fill="#6D9059"/>
    <circle cx="172" cy="212" r="3.6" fill="#B8A4E3"/>
    <circle cx="192" cy="214" r="3.2" fill="#F7CDB0"/>
  </g>
</svg>`,
  },
  propLampGlow: {
    file: 'prop-lamp-glow.svg',
    width: 140,
    height: 280,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 280" width="140" height="280" role="img" aria-label="Glowing warm orange street lamp">
  <defs>
    <radialGradient id="lg-halo-outer" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF4DA" stop-opacity="0.92"/>
      <stop offset="30%" stop-color="#F7C27D" stop-opacity="0.54"/>
      <stop offset="68%" stop-color="#F2994A" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#F2994A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="lg-post" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3B2F4A"/>
      <stop offset="50%" stop-color="#5B4D6C"/>
      <stop offset="100%" stop-color="#3B2F4A"/>
    </linearGradient>
    <radialGradient id="lg-pool" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#F2994A" stop-opacity="0.34"/>
      <stop offset="65%" stop-color="#F7CDB0" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#F7CDB0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="70" cy="264" rx="54" ry="11" fill="url(#lg-pool)"/>
  <circle cx="70" cy="64" r="56" fill="url(#lg-halo-outer)"/>
  <path d="M56 264 L58 242 Q64 236 70 236 Q76 236 82 242 L84 264 Z" fill="url(#lg-post)"/>
  <rect x="52" y="258" width="36" height="8" rx="4" fill="#3B2F4A"/>
  <rect x="65" y="92" width="10" height="150" rx="5" fill="url(#lg-post)"/>
  <path d="M70 112 Q46 112 46 96 Q46 86 58 88" fill="none" stroke="#4D3F5E" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M70 112 Q94 112 94 96 Q94 86 82 88" fill="none" stroke="#4D3F5E" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="60" y="90" width="20" height="7" rx="3" fill="#4D3F5E"/>
  <path d="M52 50 L88 50 L83 84 L57 84 Z" fill="#FFFDF9" stroke="#4D3F5E" stroke-width="2.6" stroke-linejoin="round"/>
  <ellipse cx="70" cy="67" rx="11" ry="14" fill="#F2994A" opacity="0.65"/>
  <ellipse cx="70" cy="66" rx="6.5" ry="9" fill="#FFF6DE"/>
  <path d="M46 50 L70 30 L94 50 Z" fill="#3B2F4A" stroke="#3B2F4A" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="70" cy="27" r="4" fill="#F2994A"/>
  <line x1="70" y1="50" x2="70" y2="84" stroke="#4D3F5E" stroke-width="1.6" opacity="0.5"/>
</svg>`,
  },
  propLampDark: {
    file: 'prop-lamp-dark.svg',
    width: 140,
    height: 280,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 280" width="140" height="280" role="img" aria-label="Broken dark street lamp with subtle clue glow underneath">
  <defs>
    <radialGradient id="ld-clue-pool" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FF6B4A" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#FF6B4A" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#FF6B4A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ld-post" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3B2F4A"/>
      <stop offset="50%" stop-color="#5B4D6C"/>
      <stop offset="100%" stop-color="#3B2F4A"/>
    </linearGradient>
    <radialGradient id="ld-ring-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FF6B4A" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#FF6B4A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="70" cy="262" rx="58" ry="13" fill="url(#ld-clue-pool)"/>
  <ellipse cx="70" cy="262" rx="34" ry="7" fill="none" stroke="#FF6B4A" stroke-width="2" stroke-dasharray="6 5" opacity="0.82"/>
  <circle cx="70" cy="66" r="46" fill="url(#ld-ring-halo)"/>
  <circle cx="70" cy="66" r="32" fill="none" stroke="#FF6B4A" stroke-width="2" stroke-dasharray="6 6" opacity="0.82"/>
  <path d="M56 264 L58 242 Q64 236 70 236 Q76 236 82 242 L84 264 Z" fill="url(#ld-post)"/>
  <rect x="52" y="258" width="36" height="8" rx="4" fill="#3B2F4A"/>
  <rect x="65" y="92" width="10" height="150" rx="5" fill="url(#ld-post)"/>
  <path d="M70 112 Q46 112 46 96 Q46 86 58 88" fill="none" stroke="#4D3F5E" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M70 112 Q94 112 94 96 Q94 86 82 88" fill="none" stroke="#4D3F5E" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="60" y="90" width="20" height="7" rx="3" fill="#4D3F5E"/>
  <path d="M52 50 L88 50 L83 84 L57 84 Z" fill="#C6BECC" stroke="#3B2F4A" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M62 52 L72 64 L66 72 L75 83" fill="none" stroke="#B53017" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46 50 L70 30 L94 50 Z" fill="#3B2F4A" stroke="#3B2F4A" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="70" cy="27" r="3.6" fill="#7D6E8D"/>
  <g>
    <circle cx="70" cy="252" r="5" fill="#FF6B4A"/>
    <circle cx="70" cy="252" r="2.2" fill="#FFFDF9"/>
  </g>
</svg>`,
  },
  propPalm: {
    file: 'prop-palm.svg',
    width: 180,
    height: 280,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 280" width="180" height="280" role="img" aria-label="Soft watercolour palm tree">
  <defs>
    <linearGradient id="pm-trunk" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B99679"/>
      <stop offset="55%" stop-color="#D7B799"/>
      <stop offset="100%" stop-color="#A68265"/>
    </linearGradient>
    <linearGradient id="pm-frond-a" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#9BBE84"/>
      <stop offset="100%" stop-color="#6B8E58"/>
    </linearGradient>
    <linearGradient id="pm-frond-b" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#87AC72"/>
      <stop offset="100%" stop-color="#587A47"/>
    </linearGradient>
  </defs>
  <ellipse cx="90" cy="266" rx="46" ry="9" fill="#8C746B" opacity="0.16"/>
  <path d="M80 266 Q84 202 82 146 Q81 112 88 84 L100 84 Q95 114 96 148 Q98 202 104 266 Z" fill="url(#pm-trunk)"/>
  <g stroke="#947055" stroke-width="1.6" fill="none" opacity="0.45">
    <path d="M82 240 Q92 236 102 240"/>
    <path d="M83 214 Q92 210 101 214"/>
    <path d="M83 188 Q91 184 99 188"/>
    <path d="M83 162 Q90 158 97 162"/>
    <path d="M84 136 Q90 132 97 136"/>
    <path d="M86 110 Q91 106 98 110"/>
  </g>
  <g>
    <path d="M92 84 Q56 64 16 92 Q42 84 64 90 Q46 98 30 112 Q62 98 92 92 Z" fill="url(#pm-frond-b)"/>
    <path d="M92 80 Q62 40 28 46 Q58 54 78 68 Q62 66 48 70 Q72 74 92 84 Z" fill="url(#pm-frond-a)"/>
    <path d="M94 78 Q88 32 106 16 Q104 42 102 60 Q114 40 124 28 Q112 58 98 82 Z" fill="#9BBE84"/>
    <path d="M96 80 Q130 42 162 52 Q132 58 114 70 Q130 70 144 74 Q118 76 96 84 Z" fill="url(#pm-frond-a)"/>
    <path d="M96 84 Q134 68 170 98 Q144 88 122 92 Q140 104 152 118 Q124 100 96 92 Z" fill="url(#pm-frond-b)"/>
    <path d="M94 86 Q74 108 66 136 Q82 118 92 98 Q106 118 118 134 Q112 108 94 86 Z" fill="#7FA36B" opacity="0.88"/>
  </g>
  <circle cx="88" cy="88" r="5" fill="#8C6B4F"/>
  <circle cx="97" cy="90" r="4.8" fill="#9E7B5C"/>
  <circle cx="92" cy="94" r="4.4" fill="#7A5A40"/>
</svg>`,
  },
  personElder: {
    file: 'person-elder.svg',
    width: 120,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 200" width="120" height="200" role="img" aria-label="Friendly elder walking in a warm peach and sage saree">
  <defs>
    <linearGradient id="pe-saree" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7CDB0"/>
      <stop offset="100%" stop-color="#E5A989"/>
    </linearGradient>
    <linearGradient id="pe-pallu" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9BBE84"/>
      <stop offset="100%" stop-color="#7FA36B"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="188" rx="28" ry="6.5" fill="#8C746B" opacity="0.18"/>
  <ellipse cx="48" cy="185" rx="9" ry="4.5" fill="#6E5042"/>
  <ellipse cx="70" cy="183" rx="9" ry="4.5" fill="#6E5042"/>
  <path d="M40 94 Q34 140 36 182 L82 182 Q84 140 78 94 Z" fill="url(#pe-saree)" stroke="#B77E64" stroke-width="1.4"/>
  <path d="M36 170 L82 170 L82 182 L36 182 Z" fill="#7FA36B" opacity="0.82"/>
  <path d="M48 104 Q56 142 52 178 M66 104 Q70 142 66 178" fill="none" stroke="#D19576" stroke-width="1.4" opacity="0.55"/>
  <path d="M40 96 Q36 74 58 72 Q80 74 78 96 Z" fill="#B8A4E3"/>
  <path d="M38 96 Q44 74 68 74 Q82 92 78 134 Q62 126 38 96 Z" fill="url(#pe-pallu)" stroke="#5E7E4C" stroke-width="1.3"/>
  <line x1="42" y1="98" x2="76" y2="128" stroke="#FBF5EE" stroke-width="2" opacity="0.55"/>
  <path d="M76 88 Q88 104 84 122" fill="none" stroke="#C89373" stroke-width="7" stroke-linecap="round"/>
  <path d="M76 122 Q86 116 94 122 L92 152 Q84 156 76 152 Z" fill="#E8D2B5" stroke="#B79A76" stroke-width="1.4"/>
  <path d="M79 122 Q85 112 91 122" fill="none" stroke="#A67E5A" stroke-width="1.8"/>
  <circle cx="48" cy="48" r="9.5" fill="#CFC6D0"/>
  <circle cx="60" cy="52" r="18" fill="#D5A07D"/>
  <path d="M42 50 Q44 32 62 34 Q78 36 78 52 Q68 42 56 44 Q46 44 42 50 Z" fill="#E4DDE6"/>
  <circle cx="60" cy="47" r="1.6" fill="#B53017"/>
  <circle cx="55" cy="53" r="1.9" fill="#3B2F4A"/>
  <circle cx="67" cy="53" r="1.9" fill="#3B2F4A"/>
  <circle cx="52" cy="58" r="3" fill="#F2A490" opacity="0.45"/>
  <circle cx="70" cy="58" r="3" fill="#F2A490" opacity="0.45"/>
  <path d="M57 60 Q61 64 66 60" fill="none" stroke="#3B2F4A" stroke-width="1.8" stroke-linecap="round"/>
</svg>`,
  },
  personFamily: {
    file: 'person-family.svg',
    width: 150,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 200" width="150" height="200" role="img" aria-label="Warm friendly parent and child walking happily along the street">
  <defs>
    <linearGradient id="pf-kurta" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#DCE4F2"/>
      <stop offset="100%" stop-color="#B8A4E3"/>
    </linearGradient>
    <linearGradient id="pf-kid-top" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F7CDB0"/>
      <stop offset="100%" stop-color="#F2994A"/>
    </linearGradient>
  </defs>
  <ellipse cx="76" cy="188" rx="52" ry="7" fill="#8C746B" opacity="0.18"/>
  <path d="M40 132 L40 182 M62 132 L62 180" stroke="#594B6A" stroke-width="11" stroke-linecap="round"/>
  <ellipse cx="40" cy="185" rx="8" ry="4" fill="#3B2F4A"/>
  <ellipse cx="64" cy="183" rx="8" ry="4" fill="#3B2F4A"/>
  <path d="M30 144 Q30 88 38 74 Q51 70 64 74 Q74 88 74 144 Z" fill="url(#pf-kurta)" stroke="#7C6BC4" stroke-width="1.3"/>
  <line x1="51" y1="74" x2="51" y2="100" stroke="#FFFDF9" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
  <circle cx="51" cy="50" r="17" fill="#C9926E"/>
  <path d="M34 49 Q34 31 52 31 Q69 31 68 50 Q62 39 50 40 Q39 40 34 49 Z" fill="#3B2F4A"/>
  <circle cx="46" cy="51" r="1.9" fill="#3B2F4A"/>
  <circle cx="57" cy="51" r="1.9" fill="#3B2F4A"/>
  <path d="M47 58 Q51.5 62 56 58" fill="none" stroke="#3B2F4A" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M70 86 Q82 106 86 122" fill="none" stroke="#C9926E" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M100 154 L97 182 M116 154 L120 180" stroke="#7FA36B" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="97" cy="184" rx="6.5" ry="3.6" fill="#5B4B9E"/>
  <ellipse cx="121" cy="182" rx="6.5" ry="3.6" fill="#5B4B9E"/>
  <path d="M92 158 Q92 118 108 116 Q124 118 124 158 Z" fill="url(#pf-kid-top)" stroke="#C87B3A" stroke-width="1.3"/>
  <path d="M95 126 Q90 124 86 122" fill="none" stroke="#D5A07D" stroke-width="5.5" stroke-linecap="round"/>
  <circle cx="86" cy="122" r="4" fill="#D5A07D"/>
  <circle cx="108" cy="96" r="15" fill="#D5A07D"/>
  <path d="M93 95 Q94 78 109 79 Q124 80 123 96 Q116 86 106 87 Q97 88 93 95 Z" fill="#3B2F4A"/>
  <circle cx="123" cy="91" r="4.5" fill="#3B2F4A"/>
  <circle cx="103" cy="97" r="1.8" fill="#3B2F4A"/>
  <circle cx="113" cy="97" r="1.8" fill="#3B2F4A"/>
  <circle cx="100" cy="102" r="2.6" fill="#F29E8A" opacity="0.5"/>
  <circle cx="116" cy="102" r="2.6" fill="#F29E8A" opacity="0.5"/>
  <path d="M104 103 Q108 107 112 103" fill="none" stroke="#3B2F4A" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M122 126 Q131 134 134 142" fill="none" stroke="#D5A07D" stroke-width="5.2" stroke-linecap="round"/>
</svg>`,
  },
  taraCurious: {
    file: 'tara-curious.svg',
    width: 160,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200" role="img" aria-label="Inspector Tara looking curious with her magnifying glass and notebook">
  <defs>
    <radialGradient id="tc-aura" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#FCE8DA" stop-opacity="0.92"/>
      <stop offset="68%" stop-color="#EBE4F7" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tc-coat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#D4B894"/>
    </linearGradient>
    <linearGradient id="tc-scarf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#B8A4E3"/>
      <stop offset="100%" stop-color="#7C6BC4"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="96" r="72" fill="url(#tc-aura)"/>
  <path d="M32 184 Q34 128 60 116 L100 116 Q126 128 128 184 Z" fill="url(#tc-coat)" stroke="#9C7F5D" stroke-width="2" stroke-linejoin="round"/>
  <path d="M62 118 L76 146 L52 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <path d="M98 118 L84 146 L108 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <polygon points="70,118 90,118 80,148" fill="#FFFDF9"/>
  <path d="M52 112 Q80 128 108 112 Q112 126 100 132 Q80 140 58 132 Q48 126 52 112 Z" fill="url(#tc-scarf)" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M96 128 Q112 146 110 174 L96 172 Q96 150 88 132 Z" fill="#9E8AD4" stroke="#5B4B9E" stroke-width="1.3"/>
  <rect x="40" y="142" width="32" height="40" rx="5" transform="rotate(-8 56 162)" fill="#FFFDF9" stroke="#C9AD88" stroke-width="2"/>
  <line x1="48" y1="154" x2="66" y2="152" stroke="#B8A4E3" stroke-width="2" stroke-linecap="round"/>
  <line x1="49" y1="162" x2="67" y2="160" stroke="#DEC8AE" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="55" cy="171" r="2.6" fill="#F2994A"/>
  <g transform="translate(106 106)">
    <line x1="11" y1="11" x2="22" y2="26" stroke="#7A5A3A" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="0" cy="0" r="14" fill="#DCE4F2" fill-opacity="0.55" stroke="#D99B3D" stroke-width="3.4"/>
    <path d="M-7 -5 Q-3 -9 3 -7" fill="none" stroke="#FFFDF9" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  <rect x="72" y="96" width="16" height="22" rx="6" fill="#C9926E"/>
  <circle cx="80" cy="72" r="29" fill="#D5A07D"/>
  <ellipse cx="62" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.45"/>
  <ellipse cx="98" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.45"/>
  <path d="M48 74 Q46 38 80 34 Q114 38 112 74 Q109 92 104 94 Q106 72 99 56 Q80 54 62 56 Q54 72 56 94 Q51 92 48 74 Z" fill="#3B2F4A"/>
  <path d="M58 48 Q74 42 94 48" fill="none" stroke="#625175" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
  <circle cx="52" cy="80" r="3" fill="#F2994A"/>
  <circle cx="108" cy="80" r="3" fill="#F2994A"/>
  <path d="M54 46 Q78 28 106 42 Q88 38 54 46 Z" fill="#7C6BC4" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M62 64 Q69 60 74 65" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M86 62 Q92 56 99 61" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="69" cy="72" r="3.2" fill="#3B2F4A"/>
  <circle cx="91" cy="72" r="3.2" fill="#3B2F4A"/>
  <circle cx="70.2" cy="70.6" r="1.1" fill="#FFFDF9"/>
  <circle cx="92.2" cy="70.6" r="1.1" fill="#FFFDF9"/>
  <path d="M74 86 Q82 90 88 84" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
</svg>`,
  },
  taraListening: {
    file: 'tara-listening.svg',
    width: 160,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200" role="img" aria-label="Inspector Tara listening intently with soft lavender sound arcs">
  <defs>
    <radialGradient id="tl-aura" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#EBE4F7" stop-opacity="0.95"/>
      <stop offset="68%" stop-color="#FCE8DA" stop-opacity="0.58"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tl-coat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#D4B894"/>
    </linearGradient>
    <linearGradient id="tl-scarf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#B8A4E3"/>
      <stop offset="100%" stop-color="#7C6BC4"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="96" r="72" fill="url(#tl-aura)"/>
  <g fill="none" stroke-linecap="round">
    <path d="M122 60 Q130 72 122 84" stroke="#7C6BC4" stroke-width="3" opacity="0.82"/>
    <path d="M131 52 Q142 72 131 92" stroke="#F2994A" stroke-width="2.6" opacity="0.72"/>
    <path d="M38 62 Q30 72 38 82" stroke="#B8A4E3" stroke-width="2.6" opacity="0.65"/>
  </g>
  <path d="M32 184 Q34 128 60 116 L100 116 Q126 128 128 184 Z" fill="url(#tl-coat)" stroke="#9C7F5D" stroke-width="2" stroke-linejoin="round"/>
  <path d="M62 118 L76 146 L52 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <path d="M98 118 L84 146 L108 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <polygon points="70,118 90,118 80,148" fill="#FFFDF9"/>
  <path d="M52 112 Q80 128 108 112 Q112 126 100 132 Q80 140 58 132 Q48 126 52 112 Z" fill="url(#tl-scarf)" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M96 128 Q112 146 110 174 L96 172 Q96 150 88 132 Z" fill="#9E8AD4" stroke="#5B4B9E" stroke-width="1.3"/>
  <rect x="44" y="146" width="54" height="36" rx="5" fill="#FFFDF9" stroke="#C9AD88" stroke-width="2"/>
  <line x1="71" y1="146" x2="71" y2="182" stroke="#DEC8AE" stroke-width="1.6"/>
  <line x1="51" y1="158" x2="65" y2="158" stroke="#7C6BC4" stroke-width="2" stroke-linecap="round"/>
  <line x1="77" y1="158" x2="91" y2="158" stroke="#F2994A" stroke-width="2" stroke-linecap="round"/>
  <g transform="rotate(4 80 78)">
    <rect x="72" y="96" width="16" height="22" rx="6" fill="#C9926E"/>
    <circle cx="80" cy="72" r="29" fill="#D5A07D"/>
    <ellipse cx="62" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.45"/>
    <ellipse cx="98" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.45"/>
    <path d="M48 74 Q46 38 80 34 Q114 38 112 74 Q109 92 104 94 Q106 72 99 56 Q80 54 62 56 Q54 72 56 94 Q51 92 48 74 Z" fill="#3B2F4A"/>
    <path d="M58 48 Q74 42 94 48" fill="none" stroke="#625175" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
    <circle cx="52" cy="80" r="3" fill="#F2994A"/>
    <circle cx="108" cy="80" r="3" fill="#F2994A"/>
    <path d="M54 46 Q78 28 106 42 Q88 38 54 46 Z" fill="#7C6BC4" stroke="#5B4B9E" stroke-width="1.4"/>
    <path d="M62 63 Q69 58 75 63" fill="none" stroke="#3B2F4A" stroke-width="2" stroke-linecap="round"/>
    <path d="M85 63 Q91 58 98 63" fill="none" stroke="#3B2F4A" stroke-width="2" stroke-linecap="round"/>
    <circle cx="69" cy="72" r="3.4" fill="#3B2F4A"/>
    <circle cx="91" cy="72" r="3.4" fill="#3B2F4A"/>
    <circle cx="70.2" cy="70.6" r="1.2" fill="#FFFDF9"/>
    <circle cx="92.2" cy="70.6" r="1.2" fill="#FFFDF9"/>
    <path d="M74 85 Q80 90 86 85" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  </g>
</svg>`,
  },
  taraThinking: {
    file: 'tara-thinking.svg',
    width: 160,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200" role="img" aria-label="Inspector Tara thinking carefully over a clue">
  <defs>
    <radialGradient id="tt-aura" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#DCE4F2" stop-opacity="0.9"/>
      <stop offset="68%" stop-color="#EBE4F7" stop-opacity="0.52"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tt-coat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#D4B894"/>
    </linearGradient>
    <linearGradient id="tt-scarf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#B8A4E3"/>
      <stop offset="100%" stop-color="#7C6BC4"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="96" r="72" fill="url(#tt-aura)"/>
  <circle cx="118" cy="48" r="3.4" fill="#B8A4E3" opacity="0.8"/>
  <circle cx="128" cy="36" r="5" fill="#EBE4F7" stroke="#7C6BC4" stroke-width="1.6"/>
  <circle cx="136" cy="24" r="3.5" fill="#F7CDB0" opacity="0.85"/>
  <path d="M32 184 Q34 128 60 116 L100 116 Q126 128 128 184 Z" fill="url(#tt-coat)" stroke="#9C7F5D" stroke-width="2" stroke-linejoin="round"/>
  <path d="M62 118 L76 146 L52 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <path d="M98 118 L84 146 L108 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <polygon points="70,118 90,118 80,148" fill="#FFFDF9"/>
  <path d="M52 112 Q80 128 108 112 Q112 126 100 132 Q80 140 58 132 Q48 126 52 112 Z" fill="url(#tt-scarf)" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M96 128 Q112 146 110 174 L96 172 Q96 150 88 132 Z" fill="#9E8AD4" stroke="#5B4B9E" stroke-width="1.3"/>
  <rect x="72" y="96" width="16" height="22" rx="6" fill="#C9926E"/>
  <circle cx="80" cy="72" r="29" fill="#D5A07D"/>
  <ellipse cx="62" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.4"/>
  <ellipse cx="98" cy="79" rx="5" ry="3.2" fill="#F29B84" opacity="0.4"/>
  <path d="M48 74 Q46 38 80 34 Q114 38 112 74 Q109 92 104 94 Q106 72 99 56 Q80 54 62 56 Q54 72 56 94 Q51 92 48 74 Z" fill="#3B2F4A"/>
  <path d="M58 48 Q74 42 94 48" fill="none" stroke="#625175" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
  <circle cx="52" cy="80" r="3" fill="#F2994A"/>
  <circle cx="108" cy="80" r="3" fill="#F2994A"/>
  <path d="M54 46 Q78 28 106 42 Q88 38 54 46 Z" fill="#7C6BC4" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M62 64 Q69 62 74 64" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M86 62 Q92 58 98 62" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="71" cy="70" r="3" fill="#3B2F4A"/>
  <circle cx="93" cy="70" r="3" fill="#3B2F4A"/>
  <circle cx="72" cy="68.8" r="1.1" fill="#FFFDF9"/>
  <circle cx="94" cy="68.8" r="1.1" fill="#FFFDF9"/>
  <path d="M76 86 Q81 84 85 86" fill="none" stroke="#3B2F4A" stroke-width="2.2" stroke-linecap="round"/>
  <g>
    <line x1="94" y1="104" x2="112" y2="90" stroke="#F2994A" stroke-width="4.2" stroke-linecap="round"/>
    <circle cx="90" cy="100" r="7.5" fill="#D5A07D" stroke="#B6805E" stroke-width="1.2"/>
  </g>
</svg>`,
  },
  taraPleased: {
    file: 'tara-pleased.svg',
    width: 160,
    height: 200,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200" role="img" aria-label="Inspector Tara pleased and smiling after logging a clue">
  <defs>
    <radialGradient id="tp-aura" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#E6EFE0" stop-opacity="0.95"/>
      <stop offset="68%" stop-color="#FDE7CF" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#FBF5EE" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tp-coat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E8D2B5"/>
      <stop offset="100%" stop-color="#D4B894"/>
    </linearGradient>
    <linearGradient id="tp-scarf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#B8A4E3"/>
      <stop offset="100%" stop-color="#7C6BC4"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="96" r="72" fill="url(#tp-aura)"/>
  <path d="M126 42 L128.5 48 L135 50.5 L128.5 53 L126 59 L123.5 53 L117 50.5 L123.5 48 Z" fill="#F2994A"/>
  <path d="M36 52 L37.8 56.5 L42.5 58 L37.8 59.5 L36 64 L34.2 59.5 L29.5 58 L34.2 56.5 Z" fill="#7FA36B"/>
  <path d="M32 184 Q34 128 60 116 L100 116 Q126 128 128 184 Z" fill="url(#tp-coat)" stroke="#9C7F5D" stroke-width="2" stroke-linejoin="round"/>
  <path d="M62 118 L76 146 L52 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <path d="M98 118 L84 146 L108 138 Z" fill="#F3E2CB" stroke="#9C7F5D" stroke-width="1.4"/>
  <polygon points="70,118 90,118 80,148" fill="#FFFDF9"/>
  <path d="M52 112 Q80 128 108 112 Q112 126 100 132 Q80 140 58 132 Q48 126 52 112 Z" fill="url(#tp-scarf)" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M96 128 Q112 146 110 174 L96 172 Q96 150 88 132 Z" fill="#9E8AD4" stroke="#5B4B9E" stroke-width="1.3"/>
  <g transform="translate(80 160)">
    <rect x="-24" y="-18" width="48" height="36" rx="8" fill="#FFFDF9" stroke="#7FA36B" stroke-width="2.2"/>
    <circle cx="0" cy="0" r="10" fill="#E6EFE0"/>
    <path d="M-5 0 L-1 4 L6 -4" fill="none" stroke="#3E5C2E" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <rect x="72" y="96" width="16" height="22" rx="6" fill="#C9926E"/>
  <circle cx="80" cy="72" r="29" fill="#D5A07D"/>
  <ellipse cx="62" cy="79" rx="5.5" ry="3.5" fill="#F29B84" opacity="0.55"/>
  <ellipse cx="98" cy="79" rx="5.5" ry="3.5" fill="#F29B84" opacity="0.55"/>
  <path d="M48 74 Q46 38 80 34 Q114 38 112 74 Q109 92 104 94 Q106 72 99 56 Q80 54 62 56 Q54 72 56 94 Q51 92 48 74 Z" fill="#3B2F4A"/>
  <path d="M58 48 Q74 42 94 48" fill="none" stroke="#625175" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
  <circle cx="52" cy="80" r="3" fill="#F2994A"/>
  <circle cx="108" cy="80" r="3" fill="#F2994A"/>
  <path d="M54 46 Q78 28 106 42 Q88 38 54 46 Z" fill="#7C6BC4" stroke="#5B4B9E" stroke-width="1.4"/>
  <path d="M63 72 Q69 65 75 72" fill="none" stroke="#3B2F4A" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M85 72 Q91 65 97 72" fill="none" stroke="#3B2F4A" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M71 84 Q80 93 89 84" fill="none" stroke="#3B2F4A" stroke-width="2.4" stroke-linecap="round"/>
</svg>`,
  },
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
  voiceRibbon: {
    file: 'voice-ribbon.svg',
    width: 360,
    height: 110,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 110" width="360" height="110" role="img" aria-label="Flowing lavender to warm orange voice ribbon with Hindi, Telugu and English script glyphs">
  <defs>
    <linearGradient id="vr-ribbon-main" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7C6BC4" stop-opacity="0.18"/>
      <stop offset="18%" stop-color="#7C6BC4" stop-opacity="0.9"/>
      <stop offset="46%" stop-color="#B8A4E3" stop-opacity="0.95"/>
      <stop offset="72%" stop-color="#F7CDB0" stop-opacity="0.95"/>
      <stop offset="88%" stop-color="#F2994A" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#F2994A" stop-opacity="0.16"/>
    </linearGradient>
    <linearGradient id="vr-ribbon-soft" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B8A4E3" stop-opacity="0"/>
      <stop offset="30%" stop-color="#7C6BC4" stop-opacity="0.38"/>
      <stop offset="68%" stop-color="#F2994A" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#F7CDB0" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="vr-ribbon-top" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#DCE4F2" stop-opacity="0.1"/>
      <stop offset="38%" stop-color="#B8A4E3" stop-opacity="0.72"/>
      <stop offset="75%" stop-color="#F2994A" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#FDE7CF" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <path d="M6 56 C62 12, 118 98, 180 54 C242 10, 298 98, 354 54" fill="none" stroke="url(#vr-ribbon-soft)" stroke-width="26" stroke-linecap="round"/>
  <path d="M12 64 C74 96, 130 16, 182 58 C236 98, 292 18, 348 50" fill="none" stroke="url(#vr-ribbon-top)" stroke-width="8" stroke-linecap="round"/>
  <path d="M8 56 C64 20, 120 92, 180 54 C240 16, 296 90, 352 54" fill="none" stroke="url(#vr-ribbon-main)" stroke-width="11" stroke-linecap="round"/>
  <path d="M18 55 C72 23, 122 88, 180 53 C238 19, 292 85, 344 53" fill="none" stroke="#FFFDF9" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
  <g transform="translate(88 46)">
    <circle r="22" fill="#FFFDF9" fill-opacity="0.94" stroke="#7C6BC4" stroke-width="2.2"/>
    <circle r="18" fill="#EBE4F7" fill-opacity="0.55"/>
    <text x="0" y="7" text-anchor="middle" font-family="'Mukta', 'Noto Sans Devanagari', sans-serif" font-size="21" font-weight="700" fill="#4E3E8C">अ</text>
  </g>
  <g transform="translate(180 54)">
    <circle r="24" fill="#FFFDF9" fill-opacity="0.96" stroke="#B8A4E3" stroke-width="2.4"/>
    <circle r="19.5" fill="#FCE8DA" fill-opacity="0.65"/>
    <text x="0" y="7" text-anchor="middle" font-family="'Noto Sans Telugu', 'Mukta', sans-serif" font-size="21" font-weight="700" fill="#3B2F4A">అ</text>
  </g>
  <g transform="translate(272 60)">
    <circle r="22" fill="#FFFDF9" fill-opacity="0.94" stroke="#F2994A" stroke-width="2.2"/>
    <circle r="18" fill="#FDE7CF" fill-opacity="0.58"/>
    <text x="0" y="7" text-anchor="middle" font-family="'Baloo 2', 'Mukta', sans-serif" font-size="21" font-weight="700" fill="#A64D0A">A</text>
  </g>
</svg>`,
  },
} as const satisfies Record<string, ArtAsset>;

export const streetProps = {
  archFrame: artAssets.archFrame,
  horizonBackdrop: artAssets.horizonBackdrop,
  shopLeft: artAssets.propShopLeft,
  shopRight: artAssets.propShopRight,
  lampGlow: artAssets.propLampGlow,
  lampDark: artAssets.propLampDark,
  palm: artAssets.propPalm,
  personElder: artAssets.personElder,
  personFamily: artAssets.personFamily,
} as const;

export const taraMoods: Record<TaraMood, ArtAsset> = {
  curious: artAssets.taraCurious,
  listening: artAssets.taraListening,
  thinking: artAssets.taraThinking,
  pleased: artAssets.taraPleased,
};

export const clueIcons: Record<ClueIconKey, ArtAsset> = {
  POTHOLE: artAssets.cluePothole,
  GARBAGE: artAssets.clueGarbage,
  STREETLIGHT: artAssets.clueStreetlight,
  CLEAR: artAssets.clueClear,
};

export const lampStates: Record<LampState, ArtAsset> = {
  glow: artAssets.propLampGlow,
  dark: artAssets.propLampDark,
};
