import { readSettings, writeSettings, type ActivityLog, type DayBook } from '../activity/index.ts';
import { ApiError, type ApiClient, type WalkDay } from '../api/client.ts';
import { markSolved, readSolved, type CaseId } from '../cases/index.ts';
import type { GoogleSignIn } from './google.ts';
import { grow, historyRanges, otherDevices, unsentDays, withOthers, type AccountDays } from './merge.ts';
import { ACCOUNT_STORAGE_KEY, emailOf, readAccount, writeAccount, type SavedAccount } from './saved.ts';

const DAYS_PER_UPLOAD = 100;

export type AccountNotice = 'failed' | 'unavailable' | 'expired' | 'deleted' | 'deleteFailed';

export interface AccountState {
  readonly signedIn: boolean;
  readonly email: string | null;
  /** Signing in or deleting: the buttons wait. */
  readonly busy: boolean;
  readonly sync: 'idle' | 'syncing' | 'synced' | 'failed';
  readonly notice: AccountNotice | null;
  /** Days walked on the account's other devices. */
  readonly others: AccountDays;
  /** Goes up when the account changed the height saved on this device. */
  readonly heightRevision: number;
}

export type AccountApi = Pick<
  ApiClient,
  | 'signInWithGoogle'
  | 'signOut'
  | 'getAccount'
  | 'updateAccount'
  | 'deleteAccount'
  | 'listDays'
  | 'putDays'
  | 'getProgress'
  | 'addProgress'
>;

export interface AccountDeps {
  readonly api: AccountApi;
  readonly google: GoogleSignIn;
  readonly log: ActivityLog;
  readonly storage: Storage | null;
  readonly now?: () => number;
  /** Solved cases on this device after some arrived from the account. */
  readonly onSolved?: (solved: readonly CaseId[]) => void;
}

/** `sync: false` is for someone who signs in only to delete: nothing is copied either way first. */
export interface SignInOptions {
  readonly sync?: boolean;
}

const isRefused = (error: unknown): boolean => error instanceof ApiError && error.status === 401;

/** The signed-out-while-waiting signal: whatever the request brought back belongs to nobody. */
class Superseded extends Error {}

/**
 * Optional sign-in. Walks are always saved on the device first; this only copies them to the account
 * and brings back what other devices walked. Nothing here can stop or lose a walk.
 */
export class Account {
  readonly google: GoogleSignIn;
  private readonly api: AccountApi;
  private readonly log: ActivityLog;
  private readonly storage: Storage | null;
  private readonly now: () => number;
  private readonly onSolved: (solved: readonly CaseId[]) => void;
  private readonly listeners = new Set<() => void>();

  private saved: SavedAccount | null;
  private state: AccountState;
  private running: Promise<void> | null = null;
  private again = false;

  constructor({ api, google, log, storage, now = Date.now, onSolved = () => undefined }: AccountDeps) {
    this.api = api;
    this.google = google;
    this.log = log;
    this.storage = storage;
    this.now = now;
    this.onSolved = onSolved;
    this.saved = readAccount(storage);
    this.state = {
      signedIn: this.saved !== null,
      email: this.saved?.email ?? null,
      busy: false,
      sync: 'idle',
      notice: null,
      others: this.saved?.others ?? {},
      heightRevision: 0,
    };
  }

  getState = (): AccountState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** This device's days with the other devices' added, for showing. */
  view(book: DayBook): DayBook {
    return withOthers(book, this.state.others);
  }

  /** For our own button. The web's button is drawn by Google and calls `finishSignIn`. */
  async signIn({ sync = true }: SignInOptions = {}): Promise<void> {
    if (this.google.kind !== 'button' || this.state.busy) return;
    this.set({ busy: true, notice: null });
    try {
      const result = await this.google.getIdToken();
      if (result.status === 'token') await this.exchange(result.idToken, sync);
      else if (result.status === 'unavailable') this.set({ notice: 'unavailable' });
    } catch {
      this.set({ notice: 'failed' });
    } finally {
      this.set({ busy: false });
    }
  }

  async finishSignIn(idToken: string, { sync = true }: SignInOptions = {}): Promise<void> {
    if (this.state.busy) return;
    this.set({ busy: true, notice: null });
    await this.exchange(idToken, sync);
    this.set({ busy: false });
  }

  /** Keeps every walk and solved case on this device. */
  async signOut(): Promise<void> {
    const token = this.saved?.token;
    this.forget(null);
    await Promise.allSettled([token ? this.api.signOut(token) : undefined, this.google.forget()]);
  }

  async deleteAccount(): Promise<void> {
    const token = this.saved?.token;
    if (!token || this.state.busy) return;
    this.set({ busy: true, notice: null });
    try {
      await this.api.deleteAccount(token);
      this.forget('deleted');
      await this.google.forget().catch(() => undefined);
    } catch (error) {
      if (isRefused(error)) this.forget('expired');
      else this.set({ notice: 'deleteFailed' });
    } finally {
      this.set({ busy: false });
    }
  }

  /** Call after the walker changes the height on this device. */
  heightChanged(): void {
    if (!this.saved) return;
    this.save({ heightPending: true });
    void this.sync();
  }

  /** Runs one at a time; a call during a run starts one more after it. */
  sync(): Promise<void> {
    if (!this.saved) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.syncAll().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Copies each finished walk and solved case, and follows sign-in and sign-out in other tabs. */
  follow(): () => void {
    let last: number | null = null;
    const counted = (book: DayBook): number =>
      Object.values(book).reduce((sum, day) => sum + day.walks + day.casesSolved, 0);
    void this.log.read().then((book) => {
      last ??= counted(book);
    });
    const unsubscribe = this.log.subscribe(({ book }) => {
      const count = counted(book);
      if (last !== null && count > last) void this.sync();
      last = count;
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key !== ACCOUNT_STORAGE_KEY) return;
      this.saved = readAccount(this.storage);
      this.set({
        signedIn: this.saved !== null,
        email: this.saved?.email ?? null,
        others: this.saved?.others ?? {},
        ...(this.saved ? {} : { sync: 'idle' as const }),
      });
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }

  private async exchange(idToken: string, sync: boolean): Promise<void> {
    try {
      const session = await this.api.signInWithGoogle(idToken);
      const mine = readSettings(this.storage).heightCm;
      this.saved = {
        token: session.token,
        email: emailOf(idToken),
        deviceId: null,
        sent: {},
        others: {},
        heightPending: mine !== null && session.account.heightCm === null,
      };
      writeAccount(this.storage, this.saved);
      this.set({ signedIn: true, email: this.saved.email, others: {}, notice: null });
      if (sync) void this.sync();
    } catch (error) {
      this.set({ notice: error instanceof ApiError && error.status === 503 ? 'unavailable' : 'failed' });
    }
  }

  private async syncAll(): Promise<void> {
    do {
      this.again = false;
      const token = this.saved?.token;
      if (!token) return;
      this.set({ sync: 'syncing' });
      try {
        await this.syncHeight(token);
        await this.syncDays(token);
        await this.syncCases(token);
        this.set({ sync: 'synced', notice: null });
      } catch (error) {
        if (error instanceof Superseded) {
          // Signed out while waiting; if someone signed in since, `again` is set.
        } else if (this.saved?.token === token) {
          if (isRefused(error)) this.forget('expired');
          else this.set({ sync: 'failed' });
        }
      }
    } while (this.again);
  }

  private async syncHeight(token: string): Promise<void> {
    if (this.saved?.heightPending) {
      const { heightCm } = readSettings(this.storage);
      await this.keep(token, this.api.updateAccount(token, { heightCm }));
      // Typed again while that was on its way: leave it for the next run.
      if (readSettings(this.storage).heightCm === heightCm) this.save({ heightPending: false });
      return;
    }
    const { heightCm } = await this.keep(token, this.api.getAccount(token));
    const settings = readSettings(this.storage);
    if (this.saved?.heightPending || settings.heightCm === heightCm) return;
    writeSettings(this.storage, { ...settings, heightCm });
    this.set({ heightRevision: this.state.heightRevision + 1 });
  }

  private async syncDays(token: string): Promise<void> {
    const { deviceId, book } = await this.keep(token, this.log.saved());
    if (this.saved?.deviceId !== deviceId) this.save({ deviceId, sent: {} });
    const unsent = unsentDays(book, this.saved?.sent ?? {}, this.now());
    for (let i = 0; i < unsent.length; i += DAYS_PER_UPLOAD) {
      const days = unsent.slice(i, i + DAYS_PER_UPLOAD);
      await this.keep(token, this.api.putDays(token, deviceId, days));
      const sent: Record<string, WalkDay> = { ...this.saved?.sent };
      for (const day of days) sent[day.date] = grow(sent[day.date], day);
      this.save({ sent });
    }
    const merged: WalkDay[] = [];
    for (const { from, to } of historyRanges(this.now())) {
      merged.push(...(await this.keep(token, this.api.listDays(token, from, to))).days);
    }
    const others = otherDevices(merged, this.saved?.sent ?? {});
    this.save({ others });
    this.set({ others });
  }

  private async syncCases(token: string): Promise<void> {
    const { solvedCases } = await this.keep(token, this.api.getProgress(token));
    const before = readSolved(this.storage);
    const unsent = before.filter((id) => !solvedCases.includes(id));
    if (unsent.length > 0) await this.keep(token, this.api.addProgress(token, unsent));
    let solved = readSolved(this.storage);
    // A newer app version may know more cases than this one.
    const arrived = solvedCases.filter((id): id is CaseId => !(solved as readonly string[]).includes(id));
    for (const id of arrived) solved = markSolved(this.storage, solved, id);
    if (arrived.length > 0) this.onSolved(solved);
  }

  /** Waits for a reply, and drops it when the walker signed out meanwhile. */
  private async keep<T>(token: string, reply: Promise<T>): Promise<T> {
    const value = await reply;
    if (this.saved?.token !== token) throw new Superseded();
    return value;
  }

  private save(change: Partial<SavedAccount>): void {
    if (!this.saved) return;
    this.saved = { ...this.saved, ...change };
    writeAccount(this.storage, this.saved);
  }

  private forget(notice: AccountNotice | null): void {
    this.saved = null;
    writeAccount(this.storage, null);
    this.set({ signedIn: false, email: null, others: {}, sync: 'idle', notice });
  }

  private set(change: Partial<AccountState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}
