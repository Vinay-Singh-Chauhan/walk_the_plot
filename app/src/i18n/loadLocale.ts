import { LOCALE_METADATA, SUPPORTED_LOCALES, defaultLocaleRegistry } from './registry.ts';
import type { MessageCatalog } from './types.ts';

type FlatCatalog = Readonly<Record<string, string>>;

/** One small file per language, keyed `section.name`. English and Hindi are part of the first bundle. */
const files = import.meta.glob<FlatCatalog>('./locales/*.json', { import: 'default' });

export function unflatten(flat: FlatCatalog): MessageCatalog {
  const root: Record<string, unknown> = {};
  for (const [key, text] of Object.entries(flat)) {
    const path = key.split('.');
    const last = path.pop() as string;
    let node = root;
    for (const part of path) node = (node[part] ??= {}) as Record<string, unknown>;
    node[last] = text;
  }
  return root as unknown as MessageCatalog;
}

/** Makes a language ready to show. False means its file could not be fetched, for example offline. */
export async function loadLocale(code: string): Promise<boolean> {
  if (defaultLocaleRegistry.hasLocale(code)) return true;
  const supported = SUPPORTED_LOCALES.find((item) => item === code);
  const load = files[`./locales/${code}.json`];
  if (!supported || !load) return false;
  try {
    const catalog = unflatten(await load());
    defaultLocaleRegistry.registerLocale({ meta: LOCALE_METADATA[supported], catalog });
    return true;
  } catch {
    return false;
  }
}
