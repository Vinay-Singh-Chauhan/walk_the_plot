export interface AppConfig {
  /** Prefix for every API path. Empty string means same origin. Never holds a secret. */
  readonly apiBase: string;
  /**
   * Pack IDs that are inside this build. Null means all of them. The Android app carries only a few,
   * and takes the rest from the server.
   */
  readonly bundledPacks: readonly string[] | null;
  /** Serve the contract examples from MSW instead of calling the server. */
  readonly useMocks: boolean;
  /** Public web client ID for Google sign-in. Empty hides everything about accounts. */
  readonly googleClientId: string;
}

export function readConfig(env: ImportMetaEnv): AppConfig {
  return {
    apiBase: (env.VITE_API_BASE ?? '').trim().replace(/\/+$/, ''),
    bundledPacks: env.VITE_BUNDLED_PACKS ? env.VITE_BUNDLED_PACKS.split(',') : null,
    useMocks: env.VITE_USE_MOCKS === 'true',
    googleClientId: (env.VITE_GOOGLE_CLIENT_ID ?? '').trim(),
  };
}

export const config: AppConfig = readConfig(import.meta.env);

/** Builds a full API URL, for example `apiUrl('/api/v1/health')`. */
export function apiUrl(path: string, base: string = config.apiBase): string {
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Where a pack really is: inside this build, or on the server. Full URLs are left alone. */
export function packAddress(packUrl: string, { apiBase, bundledPacks }: AppConfig = config): string {
  const packId = /^\/packs\/([^/]+)\//.exec(packUrl)?.[1];
  if (!packId || !bundledPacks || bundledPacks.includes(decodeURIComponent(packId))) return packUrl;
  return apiUrl(packUrl, apiBase);
}
