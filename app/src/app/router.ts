import { parseRoute, routePath, type Route } from './routes.ts';

const WELCOME: Route = { name: 'welcome' };

export interface Router {
  getPath(): string;
  current(): Route;
  subscribe(listener: () => void): () => void;
  navigate(route: Route, options?: { readonly replace?: boolean }): void;
  /** Goes back inside the app, or replaces with `fallback` when this page was opened directly. */
  back(fallback: Route): void;
  /** Drops query parameters such as ?lang once the user has chosen something else. */
  dropQuery(...names: readonly string[]): void;
}

function depthOf(state: unknown): number {
  const depth = (state as { wtpDepth?: unknown } | null)?.wtpDepth;
  return typeof depth === 'number' ? depth : 0;
}

export function createRouter(win: Window = window): Router {
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  const depth = () => depthOf(win.history.state);

  const router: Router = {
    getPath: () => win.location.pathname,
    current: () => parseRoute(win.location.pathname) ?? WELCOME,
    subscribe(listener) {
      if (listeners.size === 0) win.addEventListener('popstate', emit);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) win.removeEventListener('popstate', emit);
      };
    },
    navigate(route, { replace = false } = {}) {
      const path = routePath(route);
      if (path === win.location.pathname) return;
      const url = path + win.location.search;
      if (replace) win.history.replaceState({ wtpDepth: depth() }, '', url);
      else win.history.pushState({ wtpDepth: depth() + 1 }, '', url);
      emit();
    },
    back(fallback) {
      if (depth() > 0) win.history.back();
      else router.navigate(fallback, { replace: true });
    },
    dropQuery(...names) {
      const url = new URL(win.location.href);
      names.forEach((name) => url.searchParams.delete(name));
      win.history.replaceState(win.history.state, '', url.pathname + url.search + url.hash);
    },
  };

  if (!parseRoute(win.location.pathname)) {
    win.history.replaceState({ wtpDepth: depth() }, '', routePath(WELCOME) + win.location.search);
  }
  return router;
}
