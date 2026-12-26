import type { ThemeId } from './themes.ts';

type NightTheme = Exclude<ThemeId, 'morning'>;

const stops = (colours: readonly (readonly [number, string])[]): string =>
  colours.map(([at, colour]) => `<stop offset="${at}%" stop-color="${colour}"/>`).join('');

const sky = (colours: readonly (readonly [number, string])[]): string =>
  `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops(colours)}</linearGradient></defs>` +
  '<rect width="800" height="320" fill="url(#sky)"/>';

const STARS: readonly (readonly [number, number, number])[] = [
  [226, 40, 1.5], [262, 86, 1], [301, 28, 1.2], [338, 66, 1.7], [372, 22, 1], [404, 84, 1.1], [441, 38, 1.5],
  [476, 104, 1], [548, 30, 1.6], [580, 92, 1.1], [150, 60, 1.3], [92, 30, 1.1], [660, 54, 1.4], [718, 26, 1.1],
  [610, 128, 1], [186, 118, 1.1], [318, 122, 0.9], [520, 140, 0.9],
]; // prettier-ignore

const stars = (colour: string, share = 1): string =>
  STARS.filter(([, y]) => y < 150 * share)
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>`)
    .join('');

const crescent = (light: string): string =>
  `<path d="M506 58A34 34 0 1 0 536 116A28 28 0 1 1 506 58Z" fill="${light}"/>`;

function sunRays(): string {
  let rays = '';
  for (let i = 0; i < 14; i += 1) {
    const [a, b] = [i, i + 0.5].map((n) => Math.PI + (n / 14) * Math.PI);
    const at = (angle: number) =>
      `${(400 + Math.cos(angle) * 900).toFixed(0)} ${(250 + Math.sin(angle) * 900).toFixed(0)}`;
    rays += `<path d="M400 250L${at(a)}L${at(b)}Z" fill="#f0a02c"/>`;
  }
  return rays;
}

/** What replaces the morning sky. The far skyline of the original picture is drawn over it. */
export const SKIES: Readonly<Record<NightTheme, string>> = {
  dusk:
    sky([[0, '#2a1f50'], [38, '#6d3f72'], [72, '#d9705c'], [100, '#ffc583']]) + // prettier-ignore
    stars('#ffe9cf', 0.6) +
    crescent('#ffe3b3') +
    '<path d="M180 168Q270 148 360 162Q440 172 520 158Q440 184 340 178Q250 184 180 168Z" fill="#ffb98a" opacity=".5"/>' +
    '<path d="M430 204Q520 190 640 202Q560 216 430 204Z" fill="#ffd0a0" opacity=".45"/>',
  predawn:
    sky([[0, '#050914'], [45, '#0c1930'], [82, '#1d3a52'], [100, '#6d6577']]) + // prettier-ignore
    stars('#c9d8ea') +
    crescent('#dfe6ea'),
  comic:
    '<defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">' +
    '<circle cx="4.5" cy="4.5" r="2.3" fill="#e2602f"/></pattern></defs>' +
    `<rect width="800" height="320" fill="#f6c445"/>${sunRays()}` +
    '<rect width="800" height="320" fill="url(#dots)" opacity=".3"/>' +
    '<circle cx="400" cy="172" r="62" fill="#d23b2c" stroke="#17130f" stroke-width="5"/>',
};
