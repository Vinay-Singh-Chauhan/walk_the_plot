import type { ClueKey, PackAudio, PackLines } from '../api/contentPack.ts';

export type LineKind = keyof PackLines;
export type RngFn = () => number;

/**
 * Picks clue and support-line variants while avoiding immediate repeats
 * whenever a list contains at least two items.
 */
export class CluePicker {
  private readonly rng: RngFn;
  private readonly lastIndices = new Map<string, number>();

  constructor(rng: RngFn = () => Math.random()) {
    this.rng = rng;
  }

  pickVariant<T>(bucketKey: string, items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error(`Cannot pick a variant from an empty list (${bucketKey})`);
    }
    if (items.length === 1) {
      this.lastIndices.set(bucketKey, 0);
      return items[0];
    }

    const lastIndex = this.lastIndices.get(bucketKey);
    const poolSize = lastIndex === undefined ? items.length : items.length - 1;
    const raw = this.rng();
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
    const offset = Math.floor(clamped * poolSize);

    let chosenIndex: number;
    if (lastIndex === undefined) {
      chosenIndex = offset;
    } else {
      chosenIndex = offset >= lastIndex ? offset + 1 : offset;
    }

    this.lastIndices.set(bucketKey, chosenIndex);
    return items[chosenIndex];
  }

  pickClue<T extends PackAudio>(
    beatId: string,
    clues: Partial<Record<ClueKey, readonly T[]>> | undefined,
    clueKey: ClueKey,
  ): T | null {
    const list = clues?.[clueKey];
    if (!list || list.length === 0) {
      return null;
    }
    return this.pickVariant(`clue:${beatId}:${clueKey}`, list);
  }

  pickLine<T extends PackAudio>(lines: Partial<Record<LineKind, readonly T[]>> | undefined, kind: LineKind): T | null {
    const list = lines?.[kind];
    if (!list || list.length === 0) {
      return null;
    }
    return this.pickVariant(`line:${kind}`, list);
  }

  reset(): void {
    this.lastIndices.clear();
  }
}
