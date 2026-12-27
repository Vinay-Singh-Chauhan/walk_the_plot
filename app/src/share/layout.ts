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
