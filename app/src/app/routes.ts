import { DOWNLOAD_ROUTE } from '../screens/download/index.ts';

/** Sensor check page (A1); kept here so the router does not pull in the page's code. */
export const DEBUG_PATH = '/debug';

export type Route =
  | { readonly name: 'welcome' }
  | { readonly name: 'permissions' }
  | { readonly name: 'walk' }
  | { readonly name: 'review' }
  | { readonly name: 'complaint'; readonly reportId: string }
  | { readonly name: 'map' }
  | { readonly name: 'demo' }
  | { readonly name: 'download' }
  | { readonly name: 'debug' }
  | { readonly name: 'freeWalk' }
  | { readonly name: 'profile' }
  | { readonly name: 'deleteAccount' };

const STATIC_PATHS = {
  welcome: '/',
  permissions: '/permissions',
  walk: '/walk',
  review: '/review',
  map: '/map',
  demo: '/demo',
  download: DOWNLOAD_ROUTE,
  debug: DEBUG_PATH,
  freeWalk: '/walk/free',
  profile: '/profile',
  /** Google Play links here. Not reachable while accounts are switched off. */
  deleteAccount: '/delete-account',
} as const;

type StaticName = keyof typeof STATIC_PATHS;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function routePath(route: Route): string {
  return route.name === 'complaint' ? `/complaint/${route.reportId}` : STATIC_PATHS[route.name];
}

/** The route for a path, or null when no page lives there. */
export function parseRoute(pathname: string): Route | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  for (const name of Object.keys(STATIC_PATHS) as StaticName[]) {
    if (STATIC_PATHS[name] === path) return { name };
  }
  const reportId = /^\/complaint\/([^/]+)$/.exec(path)?.[1];
  return reportId && UUID.test(reportId) ? { name: 'complaint', reportId } : null;
}
