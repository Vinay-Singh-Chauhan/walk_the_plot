import type { GeoFix } from '../../story/index.ts';
import { settleWithin } from './timing.ts';

export type ReadFix = () => Promise<GeoFix | undefined>;

/** Reads one position per question, when the walker answers. Only the current one is kept. */
export class AnswerLocator {
  private readonly readFix: ReadFix;
  private current: { readonly beatId: string; readonly fix: Promise<GeoFix | undefined> } | null = null;

  constructor(readFix: ReadFix) {
    this.readFix = readFix;
  }

  begin(beatId: string): void {
    if (this.current?.beatId === beatId) return;
    this.current = { beatId, fix: this.readFix().catch(() => undefined) };
  }

  /** The fix, or undefined when there is none in time; the pin is then placed in review. */
  get(beatId: string, maxWaitMs: number): Promise<GeoFix | undefined> {
    if (this.current?.beatId !== beatId) return Promise.resolve(undefined);
    return settleWithin(this.current.fix, maxWaitMs);
  }
}
