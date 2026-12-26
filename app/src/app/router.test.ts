import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouter } from './router.ts';
import { parseRoute, routePath, type Route } from './routes.ts';

const REPORT_ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';

describe('routes', () => {
  const routes: Route[] = [
    { name: 'welcome' },
    { name: 'permissions' },
    { name: 'walk' },
    { name: 'review' },
    { name: 'complaint', reportId: REPORT_ID },
    { name: 'map' },
    { name: 'demo' },
    { name: 'download' },
    { name: 'debug' },
  ];

  it.each(routes)('round-trips $name', (route) => {
    expect(parseRoute(routePath(route))).toEqual(route);
  });

  it('accepts a trailing slash', () => {
    expect(parseRoute('/map/')).toEqual({ name: 'map' });
  });

  it.each(['/nope', '/complaint', '/complaint/not-a-uuid', `/complaint/${REPORT_ID}/x`, '/walk/1'])(
    'knows no page at %s',
    (path) => expect(parseRoute(path)).toBeNull(),
  );
});

describe('router', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));

  it('sends unknown paths to the welcome page', () => {
    window.history.replaceState(null, '', '/nope?lang=hi');
    const router = createRouter();
    expect(router.current()).toEqual({ name: 'welcome' });
    expect(router.getPath()).toBe('/');
    expect(window.location.search).toBe('?lang=hi');
  });

  it('pushes, replaces and tells listeners', () => {
    const router = createRouter();
    const listener = vi.fn();
    const stop = router.subscribe(listener);
    const before = window.history.length;
    router.navigate({ name: 'permissions' });
    expect(window.history.length).toBe(before + 1);
    router.navigate({ name: 'walk' }, { replace: true });
    expect(window.history.length).toBe(before + 1);
    expect(router.current()).toEqual({ name: 'walk' });
    expect(listener).toHaveBeenCalledTimes(2);
    router.navigate({ name: 'walk' });
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    router.navigate({ name: 'map' });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('goes back in history when the user came from inside the app', async () => {
    const router = createRouter();
    router.navigate({ name: 'review' });
    router.navigate({ name: 'map' });
    const popped = new Promise<void>((resolve) => router.subscribe(resolve));
    router.back({ name: 'welcome' });
    await popped;
    expect(router.current()).toEqual({ name: 'review' });
  });

  it('uses the fallback when the page was opened directly', () => {
    window.history.replaceState(null, '', `/complaint/${REPORT_ID}`);
    const router = createRouter();
    router.back({ name: 'review' });
    expect(router.current()).toEqual({ name: 'review' });
  });

  it('drops only the named query parameters', () => {
    window.history.replaceState(null, '', '/?lang=hi&mockAnswer=clear');
    createRouter().dropQuery('lang', 'locale');
    expect(window.location.search).toBe('?mockAnswer=clear');
  });
});
