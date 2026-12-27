/**
 * Spending guard for paid Sarvam calls made from the story tools (S1).
 * Every call is reserved before it is sent and written to story/spend.json. A call that would take the
 * total over the cap is refused. A failed call keeps its reservation, so the total can only be too high.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_LEDGER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "spend.json");
export const DEFAULT_CAP_INR = 600;

export class BudgetError extends Error {}

export function openLedger(file = DEFAULT_LEDGER, capInr = DEFAULT_CAP_INR) {
  const state = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : { note: "Rupees before GST. Written by story/tools/spend.mjs.", capInr, totalInr: 0, byKind: {} };
  const save = () => {
    writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
    renameSync(`${file}.tmp`, file);
  };
  return {
    get totalInr() {
      return state.totalInr;
    },
    get leftInr() {
      return state.capInr - state.totalInr;
    },
    /** Reserves the cost of one call, or throws before any money is spent. */
    spend(kind, inr) {
      if (!Number.isFinite(inr) || inr < 0) throw new Error("spend needs a cost of zero or more");
      if (state.totalInr + inr > state.capInr) {
        throw new BudgetError(
          `Refused: ${inr.toFixed(2)} more would pass the cap of ${state.capInr} (spent ${state.totalInr.toFixed(2)})`,
        );
      }
      state.totalInr = Number((state.totalInr + inr).toFixed(4));
      const entry = (state.byKind[kind] ??= { calls: 0, inr: 0 });
      entry.calls += 1;
      entry.inr = Number((entry.inr + inr).toFixed(4));
      save();
    },
    /** Gives back the unused part of a reservation once the real cost is known. */
    refund(kind, inr) {
      const back = Math.max(0, Math.min(inr, state.byKind[kind]?.inr ?? 0));
      state.totalInr = Number((state.totalInr - back).toFixed(4));
      if (state.byKind[kind]) state.byKind[kind].inr = Number((state.byKind[kind].inr - back).toFixed(4));
      save();
    },
  };
}
