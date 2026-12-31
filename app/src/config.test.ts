import { describe, expect, it } from 'vitest';
import { apiUrl, packAddress, readConfig } from './config.ts';

describe('readConfig', () => {
  it('defaults to same origin with mocks off', () => {
    expect(readConfig({} as ImportMetaEnv)).toEqual({
      apiBase: '',
      bundledPacks: null,
      useMocks: false,
      googleClientId: '',
    });
  });

  it('reads the API base without a trailing slash and the mock switch', () => {
    const env = { VITE_API_BASE: 'https://api.example.test/', VITE_USE_MOCKS: 'true' };
    expect(readConfig(env as ImportMetaEnv)).toEqual({
      apiBase: 'https://api.example.test',
      bundledPacks: null,
      useMocks: true,
      googleClientId: '',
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

describe('packAddress', () => {
  const pack = (id: string) => `/packs/${id}/v1/pack.json`;

  it('leaves packs alone on the web, where all of them are published', () => {
    const web = readConfig({} as ImportMetaEnv);
    expect(packAddress(pack('ulti-ghadi-ta'), web)).toBe(pack('ulti-ghadi-ta'));
  });

  it('takes a pack from the server when the Android app does not carry it', () => {
    const android = readConfig({
      VITE_API_BASE: 'https://walk.example.org/',
      VITE_BUNDLED_PACKS: 'gayab-ghanti-hi,gayab-ghanti-en',
    } as ImportMetaEnv);
    expect(packAddress(pack('gayab-ghanti-en'), android)).toBe(pack('gayab-ghanti-en'));
    expect(packAddress(pack('ulti-ghadi-ta'), android)).toBe(
      'https://walk.example.org/packs/ulti-ghadi-ta/v1/pack.json',
    );
    const full = 'https://cdn.example.org/packs/x/v1/pack.json';
    expect(packAddress(full, android)).toBe(full);
  });
});
