const OPENING_KEY = 'wtp.opening';

export function openingSeen(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    // With no storage we cannot remember, and a scene on every visit would be a nuisance.
    return storage === null || storage.getItem(OPENING_KEY) !== null;
  } catch {
    return true;
  }
}

export function markOpeningSeen(storage: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(OPENING_KEY, 'seen');
  } catch {
    // It plays again next time.
  }
}
