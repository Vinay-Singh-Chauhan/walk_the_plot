export interface ShareStrings {
  readonly brand: string;
  readonly closed: string;
  readonly caseTitle: string;
  readonly quoteLabel: string;
  readonly noQuote: string;
  readonly suspected: (name: string) => string;
  readonly twist: string;
  readonly steps: string;
  readonly clues: string;
  readonly minutes: string;
  readonly site: string;
  readonly shareAction: string;
  readonly working: string;
  readonly shared: string;
  readonly saved: string;
  readonly failed: string;
  readonly shareTitle: string;
  readonly shareText: string;
}

const site = 'walktheplot.stubdevs.in';

const en: ShareStrings = {
  brand: 'Walk the Plot',
  closed: 'Case closed',
  caseTitle: 'The Missing Bell',
  quoteLabel: 'My clue for Inspector Tara',
  noQuote: 'I walked the whole case and found every clue.',
  suspected: (name) => `I suspected ${name}.`,
  twist: 'Nobody stole the bell.',
  steps: 'steps',
  clues: 'clues',
  minutes: 'min',
  site,
  shareAction: 'Share my case poster',
  working: 'Making your poster…',
  shared: 'Poster shared',
  saved: 'Poster saved to your device',
  failed: 'Could not make the poster. Try again.',
  shareTitle: 'Walk the Plot: case closed',
  shareText: `I solved a street mystery on my walk. Your turn: https://${site}`,
};

const hi: ShareStrings = {
  ...en,
  closed: 'Case closed',
  caseTitle: 'Gayab Ghanti',
  quoteLabel: 'Inspector Tara ko mera saboot',
  noQuote: 'Poora case chal kar suljhaya, har saboot dhoondha.',
  suspected: (name) => `Mera shak tha ${name} par.`,
  twist: 'Ghanti kisi ne nahi churayi thi.',
  steps: 'kadam',
  clues: 'saboot',
  minutes: 'min',
  shareAction: 'Apna case poster share karo',
  working: 'Poster ban raha hai…',
  shared: 'Poster share ho gaya',
  saved: 'Poster phone mein save ho gaya',
  failed: 'Poster nahi ban paya. Phir se try karo.',
  shareText: `Maine walk karte karte ek gali ka case suljhaya. Ab tumhari baari: https://${site}`,
};

const BY_LOCALE: Readonly<Record<string, ShareStrings>> = { en, hi };

export function shareStrings(locale: string): ShareStrings {
  return BY_LOCALE[locale.split('-')[0] ?? ''] ?? en;
}
