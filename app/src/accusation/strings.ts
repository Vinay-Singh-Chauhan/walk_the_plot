import type { SuspectId } from './plan.ts';

/** The accusation's words in one language. Drafted by story/drown/translate.mjs; Beta until a native speaker approves. */
export interface AccusationStrings {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly groupLabel: string;
  readonly stamp: string;
  readonly suspects: Readonly<Record<SuspectId, { readonly name: string; readonly why: string }>>;
  /** Tara's answer to each pick: the captions of her voice lines. */
  readonly replies: Readonly<Record<SuspectId, string>>;
  /** Tara's question, spoken before the screen asks. */
  readonly ask: string;
}

const TEXTS = import.meta.glob<AccusationStrings>('./text/*.json', { eager: true, import: 'default' });

/** The language code of a text file path such as ./text/ta.json. */
const codeOf = (file: string): string => file.replace(/^.*\/(\w+)\.json$/, '$1');

const BY_LOCALE: Readonly<Record<string, AccusationStrings>> = Object.fromEntries(
  Object.entries(TEXTS).map(([file, text]) => [codeOf(file), text]),
);

/** The accusation's words in the walker's interface language; English where a language has none yet. */
export function accusationStrings(locale: string): AccusationStrings {
  const english = BY_LOCALE.en;
  if (!english) throw new Error('Missing English accusation text');
  return BY_LOCALE[locale.split('-')[0] ?? ''] ?? english;
}

/** Every language that has accusation text. */
export const ACCUSATION_LOCALES: readonly string[] = Object.keys(BY_LOCALE).sort();
