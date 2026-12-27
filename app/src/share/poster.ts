import { getArtDataUri } from '../ui/artUris.ts';
import { formatCount, wrapLines } from './layout.ts';
import type { ShareStrings } from './strings.ts';

export interface PosterInput {
  readonly locale: string;
  readonly words: ShareStrings;
  /** The case's own title, in the walker's language. */
  readonly caseTitle: string;
  /** The case's twist, for Gayab Ghanti "Nobody stole the bell"; none for other cases. */
  readonly twist: string | null;
  readonly quote: string | null;
  /** The accused suspect's display name, if the walker made a pick. */
  readonly suspectName: string | null;
  readonly steps: number;
  readonly cluesCount: number;
  readonly activeSeconds: number;
}

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1350;

/** Colours come from the live theme's tokens; the fallbacks are the default theme's values. */
function palette(doc: Document) {
  const style = doc.defaultView?.getComputedStyle(doc.documentElement);
  const read = (name: string, fallback: string) => style?.getPropertyValue(name).trim() || fallback;
  return {
    cream: read('--wtp-cream', '#fbf5ee'),
    peach: read('--wtp-peach', '#f7cdb0'),
    paper: read('--wtp-paper', '#fffaf3'),
    plum: read('--wtp-plum', '#2b2138'),
    plumSoft: read('--wtp-plum-soft', '#594b6a'),
    lavender: read('--wtp-lavender-ink', '#4e3e8c'),
    coral: read('--wtp-coral-ink', '#b53017'),
    sand: read('--wtp-sandstone-deep', '#c9a57c'),
    display: read('--wtp-font-display', "'Baloo 2', 'Noto Sans Devanagari', sans-serif"),
    body: read('--wtp-font-body', "'Mukta', 'Noto Sans Devanagari', sans-serif"),
  };
}

function loadImage(src: string, doc: Document): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = doc.createElement('img');
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Draws the "Case closed" poster: the walker's own words, their suspect, the twist and their walk. */
export async function drawPoster(
  canvas: HTMLCanvasElement,
  input: PosterInput,
  doc: Document = document,
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const c = palette(doc);
  const { words } = input;
  // Canvas text only uses faces that are already loaded, so ask for each one first.
  const faces = [`700 40px ${c.display}`, `800 86px ${c.display}`, `500 40px ${c.body}`, `600 34px ${c.body}`];
  const sample = `${input.caseTitle} ${input.quote ?? ''}`;
  await Promise.all(faces.map((face) => doc.fonts?.load(face, sample).catch(() => undefined)));

  const sky = ctx.createLinearGradient(0, 0, 0, POSTER_HEIGHT);
  sky.addColorStop(0, c.cream);
  sky.addColorStop(0.62, c.cream);
  sky.addColorStop(1, c.peach);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  // A paper card with a stitched border, like a page from Tara's notebook.
  const card = { x: 64, y: 64, w: POSTER_WIDTH - 128, h: POSTER_HEIGHT - 128 };
  ctx.fillStyle = c.paper;
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.w, card.h, 44);
  ctx.fill();
  ctx.setLineDash([14, 12]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = c.sand;
  ctx.beginPath();
  ctx.roundRect(card.x + 22, card.y + 22, card.w - 44, card.h - 44, 30);
  ctx.stroke();
  ctx.setLineDash([]);

  const left = card.x + 84;
  const width = card.w - 168;
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = c.lavender;
  ctx.font = `700 40px ${c.display}`;
  ctx.fillText(words.brand, left, 214);

  const bell = await loadImage(getArtDataUri('brassBell'), doc);
  if (bell) ctx.drawImage(bell, card.x + card.w - 84 - 150, 128, 150, 150);

  ctx.fillStyle = c.plum;
  ctx.font = `800 86px ${c.display}`;
  ctx.fillText(input.caseTitle, left, 306);

  // The rubber stamp.
  ctx.save();
  ctx.translate(left + 6, 404);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.font = `800 46px ${c.display}`;
  const stamp = words.closed.toUpperCase();
  const stampWidth = ctx.measureText(stamp).width + 48;
  ctx.strokeStyle = c.coral;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(0, -50, stampWidth, 72, 12);
  ctx.stroke();
  ctx.fillStyle = c.coral;
  ctx.fillText(stamp, 24, 4);
  ctx.restore();

  // The walker's own words.
  ctx.fillStyle = c.plumSoft;
  ctx.font = `600 34px ${c.body}`;
  ctx.fillText(words.quoteLabel, left, 532);
  ctx.fillStyle = c.sand;
  ctx.font = `800 180px ${c.display}`;
  ctx.fillText('“', left - 14, 700);
  ctx.fillStyle = c.plum;
  ctx.font = `700 60px ${c.display}`;
  const quote = input.quote ?? words.noQuote;
  const quoteLines = wrapLines(quote, width - 56, (line) => ctx.measureText(line).width, 4);
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, left + 56, 660 + i * 76);
  });

  let y = 660 + quoteLines.length * 76 + 64;
  ctx.font = `500 40px ${c.body}`;
  if (input.suspectName) {
    ctx.fillStyle = c.plumSoft;
    ctx.fillText(words.suspected(input.suspectName), left, y);
    y += 56;
  }
  if (input.twist) {
    ctx.fillStyle = c.coral;
    ctx.font = `700 44px ${c.display}`;
    ctx.fillText(input.twist, left, y);
  }

  // The walk itself.
  const stats = [
    [formatCount(input.steps, input.locale), words.steps],
    [formatCount(input.cluesCount, input.locale), words.clues],
    [formatCount(input.activeSeconds / 60, input.locale), words.minutes],
  ] as const;
  const statY = card.y + card.h - 210;
  ctx.strokeStyle = c.sand;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left, statY - 72);
  ctx.lineTo(left + width, statY - 72);
  ctx.stroke();
  stats.forEach(([value, label], i) => {
    const x = left + (width / 3) * i;
    ctx.fillStyle = c.plum;
    ctx.font = `800 64px ${c.display}`;
    ctx.fillText(value, x, statY);
    ctx.fillStyle = c.plumSoft;
    ctx.font = `500 32px ${c.body}`;
    ctx.fillText(label, x, statY + 44);
  });

  ctx.fillStyle = c.lavender;
  ctx.font = `700 34px ${c.display}`;
  ctx.fillText(words.site, left, card.y + card.h - 64);
}

export async function renderPoster(input: PosterInput, doc: Document = document): Promise<Blob> {
  const canvas = doc.createElement('canvas');
  await drawPoster(canvas, input, doc);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Poster could not be encoded'))), 'image/png');
  });
}
