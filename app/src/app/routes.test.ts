import { expect, it } from 'vitest';
import { parseRoute } from './routes.ts';

it('has no public folder named like a page, because the web server would answer with the folder', () => {
  const folders = new Set(
    Object.keys(import.meta.glob('../../public/*/**')).map((file) => file.replace(/^.*?public(\/[^/]+)\/.*$/, '$1')),
  );
  expect(folders).toContain('/packs');
  expect([...folders].filter((folder) => parseRoute(folder))).toEqual([]);
});
