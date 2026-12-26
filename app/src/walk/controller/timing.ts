/** Resolves with the promise's value, or undefined if it is late or fails. */
export function settleWithin<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(undefined);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      },
    );
  });
}

/** Runs a call with a signal that aborts after `ms` or with the parent; rejects then even if the call ignores it. */
export function withDeadline<T>(
  ms: number,
  run: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  return new Promise<T>((resolve, reject) => {
    const abort = (): void => {
      controller.abort();
      cleanup();
      reject(new DOMException('The call was aborted or took too long', 'AbortError'));
    };
    const timer = setTimeout(abort, ms);
    const cleanup = (): void => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', abort);
    };
    if (parent?.aborted) {
      abort();
      return;
    }
    parent?.addEventListener('abort', abort, { once: true });
    run(controller.signal).then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error);
      },
    );
  });
}
