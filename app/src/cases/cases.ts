/** The order of the cases. Solving one opens the next. Texts are in the catalogs under `cases.<id>`. */
export const CASE_IDS = ['gayab-ghanti', 'ulti-ghadi', 'sookha-fawwara', 'laal-chhatri', 'aakhri-chiraag'] as const;

export type CaseId = (typeof CASE_IDS)[number];

export const FIRST_CASE: CaseId = CASE_IDS[0];

export function caseNumber(id: CaseId): number {
  return CASE_IDS.indexOf(id) + 1;
}

/** Pack IDs are `<case>-<language>`, or `<case>-demo-<language>`. */
export function caseOfPack(packId: string): CaseId | null {
  return CASE_IDS.find((id) => packId.startsWith(`${id}-`)) ?? null;
}

export function nextCase(id: CaseId): CaseId | null {
  return CASE_IDS[caseNumber(id)] ?? null;
}
