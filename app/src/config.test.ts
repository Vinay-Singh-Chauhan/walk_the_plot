import { describe, expect, it } from 'vitest';
import { apiUrl, readConfig } from './config';

describe('readConfig', () => {
  it('defaults to same origin with mocks off', () => {
    expect(readConfig({} as ImportMetaEnv)).toEqual({ apiBase: '', useMocks: false });
  });

  it('reads the API base without a trailing slash and the mock switch', () => {
    const env = { VITE_API_BASE: 'https://api.example.test/', VITE_USE_MOCKS: 'true' };
    expect(readConfig(env as ImportMetaEnv)).toEqual({
      apiBase: 'https://api.example.test',
      useMocks: true,
    });
  });

  it('treats anything other than "true" as mocks off', () => {
    expect(readConfig({ VITE_USE_MOCKS: '1' } as ImportMetaEnv).useMocks).toBe(false);
  });
});

describe('apiUrl', () => {
  it('joins the base and the path', () => {
    expect(apiUrl('/api/v1/health', '')).toBe('/api/v1/health');
    expect(apiUrl('api/v1/health', 'https://api.example.test')).toBe('https://api.example.test/api/v1/health');
  });
});
