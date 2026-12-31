import { expect, it } from 'vitest';
import { parseRoute } from './routes.ts';

it('has no public folder named like a page, because the web server would answer with the folder', () => {
  const folders = new Set(
    Object.keys(import.meta.glob('../../public/*/**')).map((file) => file.replace(/^.*?public(\/[^/]+)\/.*$/, '$1')),
  );
  expect(folders).toContain('/packs');
  expect([...folders].filter((folder) => parseRoute(folder))).toEqual([]);
});

it('opens the free walk and the walker’s record from their own addresses', async () => {
  const { routePath } = await import('./routes.ts');
  expect(parseRoute('/walk/free')).toEqual({ name: 'freeWalk' });
  expect(parseRoute('/profile')).toEqual({ name: 'profile' });
  expect(parseRoute('/delete-account/')).toEqual({ name: 'deleteAccount' });
  expect(routePath({ name: 'freeWalk' })).toBe('/walk/free');
  expect(routePath({ name: 'profile' })).toBe('/profile');
});
