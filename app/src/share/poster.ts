import { glyphDataUri, type NotebookObjectId } from '../notebook/index.ts';
import { getArtDataUri } from '../ui/artUris.ts';
import { fitQuote, fitSize, formatCount } from './layout.ts';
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
  /** DR8: the objects the walker found, drawn in place of the clue count. */
  readonly objects?: readonly NotebookObjectId[];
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

export interface WalkStat {
  readonly kind: 'steps' | 'clues' | 'minutes';
  readonly value: string;
  readonly label: string;
}

/** The walk's numbers for the poster, leaving out any that would read 0. */
export function walkStats(
  input: Pick<PosterInput, 'steps' | 'cluesCount' | 'activeSeconds' | 'locale' | 'words'>,
): WalkStat[] {
  const all: Array<[WalkStat['kind'], number, string]> = [
    ['steps', input.steps, input.words.steps],
    ['clues', input.cluesCount, input.words.clues],
    ['minutes', input.activeSeconds / 60, input.words.minutes],
  ];
  return all
    .filter(([, amount]) => Math.round(amount) > 0)
    .map(([kind, amount, label]) => ({ kind, value: formatCount(amount, input.locale), label }));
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

  // The title stays clear of the bell: smaller type for long titles and long scripts.
  ctx.fillStyle = c.plum;
  const titleSize = fitSize([86, 76, 66, 58, 50], width - 150, (size) => {
    ctx.font = `800 ${size}px ${c.display}`;
    return ctx.measureText(input.caseTitle).width;
  });
  ctx.font = `800 ${titleSize}px ${c.display}`;
  ctx.fillText(input.caseTitle, left, 306);

  // The rubber stamp.
  ctx.save();
  ctx.font = `800 46px ${c.display}`;
  const stamp = words.closed.toUpperCase();
  const stampWidth = ctx.measureText(stamp).width + 48;
  ctx.translate(left + 6, 404);
  // Tilted like a rubber stamp, but a long one tilts less so its far corner stays clear of the title.
  ctx.rotate(-Math.min((5 * Math.PI) / 180, Math.asin(Math.min(1, 24 / stampWidth))));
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
  // The quote, the suspect and the twist share the space above the walk's numbers.
  const statY = card.y + card.h - 210;
  const bottom = statY - 72 - 36;
  const below = (input.suspectName ? 56 : 0) + (input.twist ? 56 : 0);
  const quoteTop = 660 - 52;
  const fit = fitQuote(
    input.quote ?? words.noQuote,
    width - 56,
    bottom - quoteTop - 40 - below,
    [60, 52, 46, 40],
    (line, size) => {
      ctx.font = `700 ${size}px ${c.display}`;
      return ctx.measureText(line).width;
    },
  );
  ctx.fillStyle = c.plum;
  ctx.font = `700 ${fit.size}px ${c.display}`;
  fit.lines.forEach((line, i) => {
    ctx.fillText(line, left + 56, 660 + i * fit.lineHeight);
  });

  let y = 660 + (fit.lines.length - 1) * fit.lineHeight + 40 + 56;
  if (input.suspectName) {
    const suspected = words.suspected(input.suspectName);
    const size = fitSize([40, 36, 32, 28], width, (s) => {
      ctx.font = `500 ${s}px ${c.body}`;
      return ctx.measureText(suspected).width;
    });
    ctx.fillStyle = c.plumSoft;
    ctx.font = `500 ${size}px ${c.body}`;
    ctx.fillText(suspected, left, y);
    y += 56;
  }
  if (input.twist) {
    const twist = input.twist;
    const size = fitSize([44, 40, 36, 32], width, (s) => {
      ctx.font = `700 ${s}px ${c.display}`;
      return ctx.measureText(twist).width;
    });
    ctx.fillStyle = c.coral;
    ctx.font = `700 ${size}px ${c.display}`;
    ctx.fillText(twist, left, y);
  }

  // The walk itself: only the numbers it has (no "0 steps" without a motion sensor).
  const stats = walkStats(input);
  ctx.strokeStyle = c.sand;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left, statY - 72);
  ctx.lineTo(left + width, statY - 72);
  ctx.stroke();
  const objectImages = await Promise.all(
    (input.objects ?? []).slice(0, 3).map((id) => {
      const uri = glyphDataUri(id, 70, doc);
      return uri ? loadImage(uri, doc) : Promise.resolve(null);
    }),
  );
  const drawnObjects = objectImages.filter((image): image is HTMLImageElement => image !== null);
  stats.forEach(({ kind, value, label }, i) => {
    const x = left + (width / 3) * i;
    if (kind === 'clues' && drawnObjects.length > 0) {
      drawnObjects.forEach((image, k) => ctx.drawImage(image, x - 4 + k * 76, statY - 62, 70, 70));
    } else {
      ctx.fillStyle = c.plum;
      ctx.font = `800 64px ${c.display}`;
      ctx.fillText(value, x, statY);
    }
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
