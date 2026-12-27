/** The poster's words in one language. Drafted by story/drown/translate.mjs; Beta until a native speaker approves. */
interface ShareText {
  readonly closed: string;
  readonly quoteLabel: string;
  readonly noQuote: string;
  /** Contains {name}. */
  readonly suspected: string;
  readonly twist: string;
  readonly steps: string;
  readonly clues: string;
  readonly minutes: string;
  readonly shareAction: string;
  readonly working: string;
  readonly shared: string;
  readonly saved: string;
  readonly failed: string;
  readonly shareTitle: string;
  readonly shareText: string;
}

export interface ShareStrings extends Omit<ShareText, 'suspected' | 'shareText'> {
  readonly brand: string;
  readonly site: string;
  readonly suspected: (name: string) => string;
  /** The message that goes with the poster, ending with the site's link. */
  readonly shareText: string;
}

const SITE = 'walktheplot.stubdevs.in';
const TEXTS = import.meta.glob<ShareText>('./text/*.json', { eager: true, import: 'default' });
const BY_LOCALE: Readonly<Record<string, ShareText>> = Object.fromEntries(
  Object.entries(TEXTS).map(([file, text]) => [file.replace(/^.*\/(\w+)\.json$/, '$1'), text]),
);

/** The poster's words in the walker's language; English where a language has none yet. */
export function shareStrings(locale: string): ShareStrings {
  const text = BY_LOCALE[locale.split('-')[0] ?? ''] ?? BY_LOCALE.en;
  if (!text) throw new Error('Missing English poster text');
  return {
    ...text,
    brand: 'Walk the Plot',
    site: SITE,
    suspected: (name) => text.suspected.replace('{name}', name),
    shareText: `${text.shareText} https://${SITE}`,
  };
}

/** Every language that has poster text. */
export const SHARE_LOCALES: readonly string[] = Object.keys(BY_LOCALE).sort();
