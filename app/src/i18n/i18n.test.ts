import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CASE_IDS } from '../cases/index.ts';
import { unflatten } from './loadLocale.ts';
import {
  LOCALE_METADATA,
  SUPPORTED_LOCALES,
  createLocaleRegistry,
  createTranslator,
  enCatalog,
  enLocalePack,
  getCatalog,
  getLocaleMeta,
  hiCatalog,
  hiLocalePack,
  htmlLang,
  loadLocale,
  pickInitialLocale,
  resolveLocale,
  wantedLocale,
} from './index.ts';
import type { ClueKey, LocalePack, MessageCatalog, Outcome, ProblemType, ReportStatus } from './index.ts';

function flattenCatalog(obj: Record<string, unknown>, prefix = ''): Map<string, unknown> {
  const result = new Map<string, unknown>();
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const nested = flattenCatalog(value as Record<string, unknown>, path);
      for (const [nestedKey, nestedValue] of nested.entries()) {
        result.set(nestedKey, nestedValue);
      }
    } else {
      result.set(path, value);
    }
  }
  return result;
}

function extractPlaceholders(text: string): string[] {
  const matches = text.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return Array.from(new Set(matches)).sort();
}

describe('i18n catalogs', () => {
  const enEntries = flattenCatalog(enCatalog as unknown as Record<string, unknown>);
  const hiEntries = flattenCatalog(hiCatalog as unknown as Record<string, unknown>);

  it('has 100% key parity between en and hi with non-empty strings', () => {
    const enKeys = Array.from(enEntries.keys()).sort();
    const hiKeys = Array.from(hiEntries.keys()).sort();

    expect(hiKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(200);

    for (const [key, value] of enEntries.entries()) {
      expect(typeof value, `en:${key}`).toBe('string');
      expect((value as string).trim().length, `en:${key} is empty`).toBeGreaterThan(0);
    }

    for (const [key, value] of hiEntries.entries()) {
      expect(typeof value, `hi:${key}`).toBe('string');
      expect((value as string).trim().length, `hi:${key} is empty`).toBeGreaterThan(0);
    }
  });

  it('keeps identical interpolation placeholders across en and hi', () => {
    for (const [key, enValue] of enEntries.entries()) {
      const hiValue = hiEntries.get(key) as string;
      expect(extractPlaceholders(hiValue), `placeholder mismatch at ${key}`).toEqual(
        extractPlaceholders(enValue as string),
      );
    }
  });

  it('covers every contract enum value in schema.d.ts', () => {
    const clueKeys: ClueKey[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];
    const problemTypes: ProblemType[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT'];
    const outcomes: Outcome[] = ['PROBLEM', 'CLEAR', 'UNCLEAR', 'NEEDS_TAP', 'STOP'];
    const statuses: ReportStatus[] = ['DRAFT', 'CONFIRMED', 'FIXED', 'DELETED'];

    for (const catalog of [enCatalog, hiCatalog]) {
      expect(Object.keys(catalog.tapAnswer.choices).sort()).toEqual([...clueKeys].sort());
      expect(Object.keys(catalog.clues.label).sort()).toEqual([...clueKeys].sort());
      expect(Object.keys(catalog.clues.lines).sort()).toEqual([...clueKeys].sort());
      expect(Object.keys(catalog.clues.problemTypeLabel).sort()).toEqual([...problemTypes].sort());
      expect(Object.keys(catalog.clues.outcomeLabel).sort()).toEqual([...outcomes].sort());
      expect(Object.keys(catalog.reportStatus).sort()).toEqual([...statuses].sort());
    }
  });

  it('includes key Hinglish signature phrases from the BRD', () => {
    expect(hiCatalog.safety.motto).toBe('Traffic pehle, Tara baad mein.');
    expect(hiCatalog.stopped.prompt).toBe('Ruk kyun gaye?');
    expect(hiCatalog.tapAnswer.choices.POTHOLE.label).toBe('Gadda');
    expect(hiCatalog.tapAnswer.choices.GARBAGE.label).toBe('Kachra');
    expect(hiCatalog.tapAnswer.choices.STREETLIGHT.label).toBe('Light band');
    expect(hiCatalog.tapAnswer.choices.CLEAR.label).toBe('Raasta saaf');
    expect(hiCatalog.cases['gayab-ghanti'].closing).toBe(
      'Cheezein ek din mein nahi toot-ti. Hum dekhna band kar dete hain.',
    );
  });

  it('offers the 11 languages that Tara can speak, with a Beta tag until a native speaker approves', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'od', 'pa', 'ta', 'te']);
    for (const code of SUPPORTED_LOCALES) {
      const meta = LOCALE_METADATA[code];
      expect(meta.bcp47).toBe(`${code}-IN`);
      expect(meta.nativeName.trim().length).toBeGreaterThan(0);
      expect(meta.beta).toBe(code !== 'en' && code !== 'hi');
    }
    expect(htmlLang('od-IN')).toBe('or-IN');
    expect(htmlLang('ta-IN')).toBe('ta-IN');
  });

  it.each(SUPPORTED_LOCALES.filter((code) => code !== 'en' && code !== 'hi'))(
    '%s has every text, with the same placeholders, in its own script',
    (code) => {
      const flat = JSON.parse(readFileSync(resolve(`src/i18n/locales/${code}.json`), 'utf8')) as Record<string, string>;
      expect(Object.keys(flat).sort()).toEqual([...enEntries.keys()].sort());
      for (const [key, text] of Object.entries(flat)) {
        expect(text.trim(), key).not.toBe('');
        expect(extractPlaceholders(text), `${code}:${key}`).toEqual(extractPlaceholders(enEntries.get(key) as string));
      }
      const catalog = unflatten(flat);
      const titles = CASE_IDS.map((id) => catalog.cases[id].title);
      expect(new Set(titles).size).toBe(CASE_IDS.length);
      expect(titles.join(''), 'no Latin letters in case titles').not.toMatch(/[A-Za-z]/);
    },
  );

  it('loads a language only when it is wanted', async () => {
    expect(getCatalog('ta-IN')).toBe(enCatalog);
    expect(await loadLocale('ta')).toBe(true);
    expect(createTranslator('ta-IN').meta).toMatchObject({ code: 'ta', bcp47: 'ta-IN', beta: true });
    expect(await loadLocale('xx')).toBe(false);
  });

  it('knows the wanted language before its texts are loaded', () => {
    expect(wantedLocale({ query: '?lang=te', storage: 'hi', navigator: ['en-IN'] })).toBe('te');
    expect(wantedLocale({ query: null, storage: null, navigator: ['or-IN', 'en'] })).toBe('od');
    expect(wantedLocale({ query: null, storage: null, navigator: ['fr-FR'] })).toBe('en');
  });
});

describe('locale registry and resolution', () => {
  it('resolves BCP-47 tags and falls back cleanly to en', () => {
    expect(resolveLocale('hi-IN')).toBe('hi');
    expect(resolveLocale('hi_IN')).toBe('hi');
    expect(resolveLocale('HI')).toBe('hi');
    expect(resolveLocale('en-IN')).toBe('en');
    expect(resolveLocale('en-US')).toBe('en');
    expect(resolveLocale('ur-IN')).toBe('en');
    expect(resolveLocale('')).toBe('en');
    expect(resolveLocale(undefined)).toBe('en');
    expect(resolveLocale(null)).toBe('en');
  });

  it('returns the right catalog and metadata with fallback', () => {
    expect(getCatalog('hi-IN')).toBe(hiCatalog);
    expect(getCatalog('en-IN')).toBe(enCatalog);
    expect(getCatalog('ur-IN')).toBe(enCatalog);
    expect(getLocaleMeta('hi-IN').bcp47).toBe('hi-IN');
    expect(getLocaleMeta('ur-IN').code).toBe('en');
  });

  it('interpolates count, meters, date, and type parameters', () => {
    const tEn = createTranslator('en-IN');
    const tHi = createTranslator('hi-IN');

    expect(tEn('common.stepCount', { count: 420 })).toBe('420 steps');
    expect(tEn('common.stepCount', { count: 0 })).toBe('0 steps');
    expect(tEn('review.accuracyValue', { meters: 18 })).toBe('Accuracy ±18 m');
    expect(tEn('map.reportedDate', { date: '26 Dec 2026' })).toBe('Reported 26 Dec 2026');
    expect(tEn('map.reportType', { type: 'Pothole' })).toBe('Issue: Pothole');

    expect(tHi('common.stepCount', { count: 420 })).toBe('420 kadam');
    expect(tHi('review.accuracyValue', { meters: 55 })).toBe('Accuracy ±55 m');
    expect(tHi('map.reportedDate', { date: '26 Dec 2026' })).toBe('Report: 26 Dec 2026');
    expect(tHi('map.reportType', { type: 'Gadda' })).toBe('Problem: Gadda');

    // Missing params stay intact instead of rendering "undefined".
    expect(tEn('map.reportedDate')).toBe('Reported {date}');
  });

  it('picks initial locale in query -> storage -> navigator -> default order', () => {
    expect(
      pickInitialLocale({
        query: '?lang=hi-IN',
        storage: 'en',
        navigator: ['en-US'],
      }),
    ).toBe('hi');

    expect(
      pickInitialLocale({
        query: new URLSearchParams('locale=en-IN'),
        storage: 'hi',
        navigator: ['hi-IN'],
      }),
    ).toBe('en');

    expect(
      pickInitialLocale({
        query: '',
        storage: 'hi-IN',
        navigator: ['en-IN'],
      }),
    ).toBe('hi');

    expect(
      pickInitialLocale({
        query: '?lang=ur-IN',
        storage: null,
        navigator: ['fr-FR', 'hi-IN'],
      }),
    ).toBe('hi');

    expect(
      pickInitialLocale({
        query: null,
        storage: null,
        navigator: ['ur-IN', 'bn-IN'],
      }),
    ).toBe('en');

    expect(pickInitialLocale('hi-IN')).toBe('hi');
    expect(pickInitialLocale('?lang=ur-IN')).toBe('en');
  });

  it('accepts adding a new locale pack without changing component code', () => {
    const registry = createLocaleRegistry([enLocalePack, hiLocalePack]);
    expect(registry.resolveLocale('ta-IN')).toBe('en');
    expect(registry.hasLocale('ta')).toBe(false);

    const taCatalog: MessageCatalog = {
      ...enCatalog,
      welcome: {
        ...enCatalog.welcome,
        startWalking: 'நடக்கத் தொடங்கு',
      },
    };
    const taPack: LocalePack<'ta'> = {
      meta: LOCALE_METADATA.ta,
      catalog: taCatalog,
    };

    registry.registerLocale(taPack);

    expect(registry.hasLocale('ta')).toBe(true);
    expect(registry.getSupportedLocales()).toEqual(['en', 'hi', 'ta']);
    expect(registry.resolveLocale('ta-IN')).toBe('ta');
    expect(registry.getLocaleMeta('ta-IN').nativeName).toBe('தமிழ்');
    expect(registry.pickInitialLocale({ navigator: ['ta-IN', 'en-IN'] })).toBe('ta');

    const tTa = registry.createTranslator('ta-IN');
    expect(tTa('welcome.startWalking')).toBe('நடக்கத் தொடங்கு');
    expect(tTa('map.reportType', { type: 'குழி' })).toBe('Issue: குழி');
  });
});
