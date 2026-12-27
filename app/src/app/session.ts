import type { ApiClient, WalkStart } from '../api/client.ts';
import { packAddress } from '../config.ts';
import { caseOfPack, type CaseId } from '../cases/index.ts';
import type { LocaleMeta } from '../i18n/index.ts';
import { WALK_EXPIRY_MS, loadResumableWalk, type OfflineStore, type SavedWalkProgress } from '../offline/index.ts';
import type { WalkEndInfo, WalkSession } from '../walk/controller/index.ts';

export const API_TIMEOUT_MS = 10_000;
/** Holds the pack address only. The walk token stays in memory and in the offline store. */
export const PACK_STORAGE_KEY = 'wtp.pack';

export interface LiveSession {
  readonly walk: WalkSession;
  /** Null for a pack that belongs to no case, such as the sample pack. */
  readonly caseId: CaseId | null;
  readonly resumed: boolean;
  /** Set once the walk is over, so /walk shows Case closed instead of starting again. */
  readonly ended: WalkEndInfo | null;
}

export interface WalkCredentials {
  readonly walkId: string;
  readonly token: string;
}

/** Aborts by itself with a TimeoutError. Works on phones that lack AbortSignal.timeout. */
export function timeoutController(ms: number = API_TIMEOUT_MS): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
  return controller;
}

export const timeoutSignal = (): AbortSignal => timeoutController().signal;

function toWalkSession(start: WalkStart, requestedLanguage: string): WalkSession {
  return {
    walkId: start.walkId,
    token: start.token,
    packUrl: packAddress(start.packUrl),
    packId: start.packId,
    packVersion: start.packVersion,
    language: start.language ?? requestedLanguage,
    isDemo: start.isDemo,
  };
}

export async function startSession(
  api: Pick<ApiClient, 'startWalk'>,
  input: { readonly language: string; readonly demo: boolean; readonly caseId?: CaseId | null },
  storage?: Pick<Storage, 'setItem'> | null,
): Promise<LiveSession> {
  const start = await api.startWalk(
    { language: input.language, demo: input.demo, ...(input.caseId ? { case: input.caseId } : {}) },
    { signal: timeoutSignal() },
  );
  const walk = toWalkSession(start, input.language);
  try {
    const { packId, packVersion, packUrl } = walk;
    storage?.setItem(PACK_STORAGE_KEY, JSON.stringify({ packId, packVersion, packUrl }));
  } catch {
    // Only resume needs this, and it can rebuild the usual address.
  }
  return { walk, caseId: input.caseId ?? caseOfPack(walk.packId), resumed: false, ended: null };
}

/** Saved progress has no pack address: use the remembered one, else the server's published pattern. */
export function packUrlFor(packId: string, version: number, storage?: Pick<Storage, 'getItem'> | null): string {
  try {
    const saved = JSON.parse(storage?.getItem(PACK_STORAGE_KEY) ?? 'null') as Record<string, unknown> | null;
    if (saved?.packId === packId && saved.packVersion === version && typeof saved.packUrl === 'string') {
      return saved.packUrl;
    }
  } catch {
    // Fall through to the pattern.
  }
  return packAddress(`/packs/${encodeURIComponent(packId)}/v${version}/pack.json`);
}

export function resumeSession(progress: SavedWalkProgress, storage?: Pick<Storage, 'getItem'> | null): LiveSession {
  return {
    walk: {
      walkId: progress.walkId,
      token: progress.walkToken,
      packUrl: packUrlFor(progress.packId, progress.packVersion, storage),
      packId: progress.packId,
      packVersion: progress.packVersion,
      language: progress.language,
      isDemo: progress.isDemo,
    },
    caseId: caseOfPack(progress.packId),
    resumed: true,
    ended: null,
  };
}

export async function loadResumeOffer(
  store: OfflineStore,
  now: number = Date.now(),
): Promise<SavedWalkProgress | null> {
  try {
    return (await loadResumableWalk(store, now))?.progress ?? null;
  } catch {
    return null;
  }
}

/** Credentials for review after a refresh: the latest walk saved on this device, finished or not. */
export async function findCredentials(
  live: LiveSession | null,
  store: OfflineStore,
  now: number = Date.now(),
): Promise<WalkCredentials | null> {
  if (live) return { walkId: live.walk.walkId, token: live.walk.token };
  try {
    const recent = (await store.listWalks()).filter((walk) => now - walk.savedAt <= WALK_EXPIRY_MS);
    const latest = recent.sort((a, b) => b.savedAt - a.savedAt)[0];
    return latest ? { walkId: latest.walkId, token: latest.walkToken } : null;
  } catch {
    return null;
  }
}

/** The first other language whose story pack is really published with this app, or null. */
export async function findStoryLanguage(
  locales: readonly LocaleMeta<string>[],
  refused: string,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<LocaleMeta<string> | null> {
  for (const locale of locales) {
    if (locale.bcp47 === refused) continue;
    try {
      const url = packAddress(`/packs/${encodeURIComponent(locale.packSlug)}/v1/pack.json`);
      const res = await fetchImpl(url, { signal: timeoutSignal() });
      // A missing file can come back as index.html with status 200, so trust only a real pack.
      const pack = res.ok ? ((await res.json()) as { language?: unknown } | null) : null;
      if (pack?.language === locale.bcp47) return locale;
    } catch {
      // Not published or not reachable: try the next one.
    }
  }
  return null;
}
