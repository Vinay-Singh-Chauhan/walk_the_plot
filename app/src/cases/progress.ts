import { CASE_IDS, FIRST_CASE, type CaseId } from './cases.ts';

export const CASES_STORAGE_KEY = 'wtp.cases';

/** Solved cases on this device. They leave it only when the walker signs in (src/account). */
export function readSolved(storage: Pick<Storage, 'getItem'> | null): readonly CaseId[] {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(CASES_STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? CASE_IDS.filter((id) => saved.includes(id)) : [];
  } catch {
    return [];
  }
}

/** Returns the new list even when the browser refuses to store it. */
export function markSolved(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  solved: readonly CaseId[],
  id: CaseId,
): readonly CaseId[] {
  if (solved.includes(id)) return solved;
  const next = CASE_IDS.filter((item) => item === id || solved.includes(item));
  try {
    storage?.setItem(CASES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The case stays open until the page closes.
  }
  return next;
}

/** A case is open when it, or the one before it, is solved. The first is always open. */
export function isOpen(id: CaseId, solved: readonly CaseId[]): boolean {
  const index = CASE_IDS.indexOf(id);
  return index === 0 || solved.includes(id) || solved.includes(CASE_IDS[index - 1] as CaseId);
}

/** The first open case that is not solved yet; the first case once all are solved. */
export function currentCase(solved: readonly CaseId[]): CaseId {
  return CASE_IDS.find((id) => !solved.includes(id) && isOpen(id, solved)) ?? FIRST_CASE;
}
