/** The three people Tara names in B2 of "Gayab Ghanti". */
export type SuspectId = 'RAJU' | 'BHATIA' | 'RAMU';
export const SUSPECTS: readonly SuspectId[] = ['RAJU', 'BHATIA', 'RAMU'];

export type AccusationLine = 'ask' | SuspectId;

/**
 * One accusation in a case: just before `beforeBeat` (the receipt), the walker names a suspect.
 * Guessing wrong is the point: the next beat reveals nobody stole the bell.
 */
export interface AccusationPlan {
  readonly beforeBeat: string;
  readonly suspects: readonly SuspectId[];
  /** Language folder of the voice lines, such as "hi". */
  readonly voice: string;
}

const CASE_PACK = /^gayab-ghanti-(?!demo-)([a-z]{2})$/;

/** The accusation for a full "Gayab Ghanti" pack; none for the short desk demo or other cases. */
export function accusationFor(packId: string): AccusationPlan | null {
  const match = CASE_PACK.exec(packId);
  const voice = match?.[1];
  return voice ? { beforeBeat: 'B5', suspects: SUSPECTS, voice } : null;
}

/** Where Tara's accusation lines are served: app/public/drown/<voice>/accuse-<line>.mp3. */
export function accusationAudioUrl(plan: AccusationPlan, line: AccusationLine): string {
  return `/drown/${plan.voice}/accuse-${line.toLowerCase()}.mp3`;
}
