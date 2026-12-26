const SHORT_SENTENCE = 14;
/** The breath after a sentence, counted in letters. */
const PAUSE_WEIGHT = 6;

/** One line per spoken sentence. A very short one shares a line with its neighbour. */
export function splitCaption(caption: string): readonly string[] {
  const sentences = caption
    .trim()
    .split(/(?<=[.?!।])\s+/u)
    .filter(Boolean);
  const lines: string[] = [];
  let carried = '';
  for (const sentence of sentences) {
    const line = carried ? `${carried} ${sentence}` : sentence;
    if (line.length < SHORT_SENTENCE) {
      carried = line;
      continue;
    }
    lines.push(line);
    carried = '';
  }
  if (carried) lines.push(lines.length > 0 ? `${lines.pop()} ${carried}` : carried);
  return lines;
}

/** The line being spoken. The clips carry no word timings, so longer sentences are given more time. */
export function captionLineAt(lines: readonly string[], elapsedSeconds: number, durationSeconds: number): number {
  if (!(elapsedSeconds > 0) || !(durationSeconds > 0)) return 0;
  const weights = lines.map((line) => line.length + PAUSE_WEIGHT);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const spoken = (elapsedSeconds / durationSeconds) * total;
  let end = 0;
  for (const [index, weight] of weights.entries()) {
    end += weight;
    if (spoken < end) return index;
  }
  return Math.max(0, lines.length - 1);
}
