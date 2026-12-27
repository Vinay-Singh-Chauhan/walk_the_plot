/** Splits text into lines no wider than `maxWidth`, at most `maxLines`, ending with "…" when cut. */
export function wrapLines(
  text: string,
  maxWidth: number,
  measure: (line: string) => number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1] ?? '';
  while (last && measure(`${last}…`) > maxWidth) last = last.split(' ').slice(0, -1).join(' ');
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

/** "1,234" style numbers in the walker's locale; plain digits if the locale is unknown. */
export function formatCount(value: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale).format(Math.max(0, Math.round(value)));
  } catch {
    return String(Math.max(0, Math.round(value)));
  }
}

/** The largest size from `sizes` at which one line of text fits `maxWidth`; the smallest if none does. */
export function fitSize(sizes: readonly number[], maxWidth: number, measureAt: (size: number) => number): number {
  for (const size of sizes) if (measureAt(size) <= maxWidth) return size;
  return sizes[sizes.length - 1] ?? 0;
}

export interface QuoteFit {
  readonly size: number;
  readonly lineHeight: number;
  readonly lines: string[];
}

/**
 * The quote's size and lines so that it and the lines below it fit the space given: the largest size
 * whose wrapped lines fit, else the smallest size cut to the lines that fit (ending with "…").
 */
export function fitQuote(
  text: string,
  maxWidth: number,
  maxHeight: number,
  sizes: readonly number[],
  measureAt: (line: string, size: number) => number,
): QuoteFit {
  const lineHeightOf = (size: number) => Math.round(size * 1.27);
  for (const size of sizes) {
    const lineHeight = lineHeightOf(size);
    const lines = wrapLines(text, maxWidth, (line) => measureAt(line, size), 99);
    if (lines.length * lineHeight <= maxHeight) return { size, lineHeight, lines };
  }
  const size = sizes[sizes.length - 1] ?? 46;
  const lineHeight = lineHeightOf(size);
  const most = Math.max(1, Math.floor(maxHeight / lineHeight));
  return { size, lineHeight, lines: wrapLines(text, maxWidth, (line) => measureAt(line, size), most) };
}
