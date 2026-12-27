import type { NotebookObjectId } from './objects.ts';

/** The notebook's words in one language. Drafted by story/drown/translate-notebook.mjs; Beta until a native speaker approves. */
export interface NotebookStrings {
  readonly title: string;
  readonly stillHidden: string;
  readonly newLabel: string;
  readonly objects: Readonly<Record<NotebookObjectId, string>>;
}

const TEXTS = import.meta.glob<NotebookStrings>('./text/*.json', { eager: true, import: 'default' });
const BY_LOCALE: Readonly<Record<string, NotebookStrings>> = Object.fromEntries(
  Object.entries(TEXTS).map(([file, text]) => [file.replace(/^.*\/(\w+)\.json$/, '$1'), text]),
);

/** The notebook's words in the walker's language; English where a language has none yet. */
export function notebookStrings(locale: string): NotebookStrings {
  const text = BY_LOCALE[locale.split('-')[0] ?? ''] ?? BY_LOCALE.en;
  if (!text) throw new Error('Missing English notebook text');
  return text;
}

export const NOTEBOOK_LOCALES: readonly string[] = Object.keys(BY_LOCALE).sort();
