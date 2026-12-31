import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { localDate, type LocalDate } from './dates.ts';
import { strideM } from './distance.ts';
import {
  addActivity,
  endWalk,
  readDay,
  solveCase,
  type ActivityDelta,
  type DayBook,
  type DayRecord,
} from './ledger.ts';
import { crossedMilestones, type Milestone } from './milestones.ts';

export const ACTIVITY_DB_NAME = 'walk-the-plot-activity';
export const ACTIVITY_DB_VERSION = 1;

/** Where the days live. One row per calendar day; nothing else is kept. */
export interface ActivityStore {
  readAll(): Promise<DayBook>;
  putDays(days: readonly DayRecord[]): Promise<void>;
  /** Forgets the device ID too: the next one is new. */
  clear(): Promise<void>;
  /** Random ID that keeps this device's counts apart in an account. Made when first asked for. */
  deviceId(): Promise<string>;
}

/**
 * The device ID sits beside the days, so both are always lost together. It is a row of its own rather
 * than a new store: a higher database version could not be opened again by an older app version.
 */
const DEVICE_ROW = 'device';

interface DeviceRow {
  readonly date: typeof DEVICE_ROW;
  readonly id: string;
}

interface ActivityDbSchema extends DBSchema {
  days: { key: string; value: DayRecord | DeviceRow };
}

class IndexedDbActivityStore implements ActivityStore {
  private readonly db: Promise<IDBPDatabase<ActivityDbSchema>>;

  constructor(name: string) {
    this.db = openDB<ActivityDbSchema>(name, ACTIVITY_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('days')) db.createObjectStore('days', { keyPath: 'date' });
      },
    });
  }

  async readAll(): Promise<DayBook> {
    const rows = await (await this.db).getAll('days');
    const book: Record<LocalDate, DayRecord> = {};
    for (const row of rows) {
      const day = readDay(row);
      if (day) book[day.date] = day;
    }
    return book;
  }

  async putDays(days: readonly DayRecord[]): Promise<void> {
    const tx = (await this.db).transaction('days', 'readwrite');
    await Promise.all([...days.map((day) => tx.store.put({ ...day })), tx.done]);
  }

  async clear(): Promise<void> {
    await (await this.db).clear('days');
  }

  async deviceId(): Promise<string> {
    const tx = (await this.db).transaction('days', 'readwrite');
    const row = await tx.store.get(DEVICE_ROW);
    const id = row && 'id' in row ? row.id : crypto.randomUUID();
    if (!row) await tx.store.put({ date: DEVICE_ROW, id });
    await tx.done;
    return id;
  }
}

export class InMemoryActivityStore implements ActivityStore {
  private days = new Map<LocalDate, DayRecord>();
  private device: string | null = null;

  async readAll(): Promise<DayBook> {
    return Object.fromEntries([...this.days].map(([date, day]) => [date, { ...day }]));
  }

  async putDays(days: readonly DayRecord[]): Promise<void> {
    for (const day of days) this.days.set(day.date, { ...day });
  }

  async clear(): Promise<void> {
    this.days.clear();
    this.device = null;
  }

  async deviceId(): Promise<string> {
    return (this.device ??= crypto.randomUUID());
  }
}

export function createActivityStore(name: string = ACTIVITY_DB_NAME): ActivityStore {
  try {
    if (typeof indexedDB !== 'undefined' && indexedDB !== null) return new IndexedDbActivityStore(name);
  } catch {
    // Fall through to memory.
  }
  return new InMemoryActivityStore();
}

export interface ActivityChange {
  readonly book: DayBook;
  readonly milestones: readonly Milestone[];
}

/**
 * Applies changes one at a time, so two saves racing each other can never lose steps.
 * A failed write keeps the walk going: the change stays in memory until the next one.
 */
export class ActivityLog {
  private book: DayBook | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly listeners = new Set<(change: ActivityChange) => void>();

  private readonly store: ActivityStore;
  private readonly heightCm: () => number | null;
  private readonly now: () => number;

  constructor(store: ActivityStore, heightCm: () => number | null = () => null, now: () => number = Date.now) {
    this.store = store;
    this.heightCm = heightCm;
    this.now = now;
  }

  read(): Promise<DayBook> {
    return this.enqueue(async () => this.load());
  }

  /** What is saved on this device, for uploading. Reads the store, as another tab may have changed it. */
  saved(): Promise<{ deviceId: string; book: DayBook }> {
    return this.enqueue(async () => ({ deviceId: await this.store.deviceId(), book: await this.store.readAll() }));
  }

  addActivity(delta: ActivityDelta): Promise<ActivityChange> {
    return this.apply((book) => addActivity(book, delta));
  }

  endWalk(walkActiveSeconds: number, at: number = this.now()): Promise<ActivityChange> {
    return this.apply((book) => endWalk(book, at, walkActiveSeconds));
  }

  solveCase(at: number = this.now()): Promise<ActivityChange> {
    return this.apply((book) => solveCase(book, at));
  }

  clear(): Promise<void> {
    return this.enqueue(async () => {
      this.book = {};
      await this.store.clear();
      this.emit({ book: {}, milestones: [] });
    });
  }

  subscribe(listener: (change: ActivityChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private apply(change: (book: DayBook) => DayBook): Promise<ActivityChange> {
    return this.enqueue(async () => {
      const before = await this.load();
      const after = change(before);
      this.book = after;
      const touched = Object.values(after).filter((day) => before[day.date] !== day);
      try {
        await this.store.putDays(touched);
      } catch {
        // Stays in memory; the next successful write of these days saves them again.
      }
      const result: ActivityChange = {
        book: after,
        milestones: crossedMilestones(before, after, localDate(this.now()), strideM(this.heightCm())),
      };
      this.emit(result);
      return result;
    });
  }

  private async load(): Promise<DayBook> {
    if (this.book === null) {
      try {
        this.book = await this.store.readAll();
      } catch {
        this.book = {};
      }
    }
    return this.book;
  }

  private emit(change: ActivityChange): void {
    for (const listener of this.listeners) {
      try {
        listener(change);
      } catch {
        // A broken listener never stops the walk.
      }
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }
}
