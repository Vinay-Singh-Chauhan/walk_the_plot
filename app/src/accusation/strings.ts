import type { SuspectId } from './plan.ts';

export interface AccusationStrings {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly groupLabel: string;
  readonly stamp: string;
  readonly suspects: Readonly<Record<SuspectId, { readonly name: string; readonly why: string }>>;
  /** Tara's answer to each pick, as captions for her voice lines. */
  readonly replies: Readonly<Record<SuspectId, string>>;
}

const en: AccusationStrings = {
  eyebrow: 'Before the last clue',
  title: 'Who did it?',
  subtitle: 'Name your suspect. Tara wants your hunch before the evidence.',
  groupLabel: 'Suspects',
  stamp: 'Your pick',
  suspects: {
    RAJU: { name: 'Raju bhaiya', why: 'Pushes his thela past the gate every evening' },
    BHATIA: { name: 'Bhatia ji', why: 'Complained the bell ruined his sleep' },
    RAMU: { name: 'Ramu Kaka', why: 'Watchman for twenty years. His stool is empty today' },
  },
  replies: {
    RAJU: 'Raju bhaiya? His thela held only newspapers. Noted. Let us see what the evidence says.',
    BHATIA: 'Bhatia ji? Being annoyed is not the same as stealing. Noted. Let us see the evidence.',
    RAMU: 'Ramu Kaka? Sharp eyes. The handkerchief, the torch, the empty stool. But wait, the story is not over.',
  },
};

const hi: AccusationStrings = {
  eyebrow: 'Aakhiri saboot se pehle',
  title: 'Kisne kiya?',
  subtitle: 'Apna shak chuno. Tara saboot se pehle tumhari raaye sunna chahti hai.',
  groupLabel: 'Shak ke ghere mein',
  stamp: 'Tumhara shak',
  suspects: {
    RAJU: { name: 'Raju bhaiya', why: 'Har shaam thela lekar gate se guzarte hain' },
    BHATIA: { name: 'Bhatia ji', why: 'Ghanti se unki neend kharab hoti thi' },
    RAMU: { name: 'Ramu Kaka', why: 'Bees saal se watchman. Aaj unka stool khali hai' },
  },
  replies: {
    RAJU: 'Raju bhaiya? Unke thele mein toh sirf akhbaar nikle. Likh liya. Ab saboot dekhte hain.',
    BHATIA: 'Bhatia ji? Naraaz hona chori nahi hota. Likh liya. Ab saboot dekhte hain.',
    RAMU: 'Ramu Kaka? Tez nazar hai tumhari. Rumal, torch, khali stool. Par ruko, kahani abhi baaki hai.',
  },
};

const BY_LOCALE: Readonly<Record<string, AccusationStrings>> = { en, hi };

/** The accusation's words in the walker's interface language, English until a language has its own. */
export function accusationStrings(locale: string): AccusationStrings {
  return BY_LOCALE[locale.split('-')[0] ?? ''] ?? en;
}
