import { api, type ApiClient } from '../api/client.ts';
import { createOfflineStore, type OfflineStore } from '../offline/index.ts';
import { createRouter, type Router } from './router.ts';

export interface AppServices {
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly router: Router;
  /** Null when the browser blocks site storage. */
  readonly storage: Storage | null;
}

function openStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createServices(): AppServices {
  return { api, store: createOfflineStore(), router: createRouter(), storage: openStorage() };
}
