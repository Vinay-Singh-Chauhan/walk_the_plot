export interface AppConfig {
  /** Prefix for every API path. Empty string means same origin. Never holds a secret. */
  readonly apiBase: string;
  /** Serve the contract examples from MSW instead of calling the server. */
  readonly useMocks: boolean;
}

export function readConfig(env: ImportMetaEnv): AppConfig {
  return {
    apiBase: (env.VITE_API_BASE ?? '').trim().replace(/\/+$/, ''),
    useMocks: env.VITE_USE_MOCKS === 'true',
  };
}

export const config: AppConfig = readConfig(import.meta.env);

/** Builds a full API URL, for example `apiUrl('/api/v1/health')`. */
export function apiUrl(path: string, base: string = config.apiBase): string {
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
