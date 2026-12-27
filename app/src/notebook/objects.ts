/**
 * DR8: the clues as objects. Each case hides three things, one revealed after each question, in the order
 * Tara finds them in the story (B3, B4, B5). They drop into Tara's notebook instead of a bare count.
 */

export type NotebookObjectId =
  | 'wheel-mark'
  | 'brass-flake'
  | 'repair-receipt'
  | 'shining-key'
  | 'brass-gear'
  | 'folded-page'
  | 'swerve-marks'
  | 'chai-glass'
  | 'paper-tag'
  | 'four-bricks'
  | 'kamala-notebook'
  | 'hidden-water'
  | 'lantern'
  | 'kettle'
  | 'fifth-letter';

export type CaseObjects = readonly [NotebookObjectId, NotebookObjectId, NotebookObjectId];

const BY_CASE: Readonly<Record<string, CaseObjects>> = {
  // B3 the faint line of a heavy cart, B4 the cracked bell, B5 the brass shop's slip.
  'gayab-ghanti': ['wheel-mark', 'brass-flake', 'repair-receipt'],
  // B3 Shanta Tai's key that shines, B4 D'Souza Uncle's oiled brass wheel, B5 the school notebook page.
  'ulti-ghadi': ['shining-key', 'brass-gear', 'folded-page'],
  // B3 scooters turning away, B4 Mister Kapoor at the tea stall, B5 the note on the handle.
  'laal-chhatri': ['swerve-marks', 'chai-glass', 'paper-tag'],
  // B3 Farhan's four bricks, B4 Kamala Aunty's notebook, B5 water running below the stones.
  'sookha-fawwara': ['four-bricks', 'kamala-notebook', 'hidden-water'],
  // B3 the lantern that says thank you, B4 the tired man's kettle, B5 the fifth letter.
  'aakhri-chiraag': ['lantern', 'kettle', 'fifth-letter'],
};

/** The case a pack belongs to: gayab-ghanti for gayab-ghanti-ta and gayab-ghanti-demo-ta. */
export function caseOfPack(packId: string): string {
  return packId.replace(/(?:-demo)?-[a-z]{2}$/, '');
}

/** The three objects of the pack's case, or null for a case without objects. */
export function notebookFor(packId: string): CaseObjects | null {
  return BY_CASE[caseOfPack(packId)] ?? null;
}

/** Every object, for tests and translation. */
export const ALL_OBJECTS: readonly NotebookObjectId[] = Object.values(BY_CASE).flat();
