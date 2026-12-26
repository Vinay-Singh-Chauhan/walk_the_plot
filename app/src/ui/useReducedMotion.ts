import { useEffect, useState } from 'react';

function readSystemReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'true') {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

/**
 * Tracks OS prefers-reduced-motion and :root[data-reduced-motion='true'].
 * An explicit boolean prop always wins.
 */
export function useReducedMotion(explicit?: boolean): boolean {
  const [detected, setDetected] = useState<boolean>(() => readSystemReducedMotion());

  useEffect(() => {
    if (explicit !== undefined) {
      return;
    }

    const sync = () => setDetected(readSystemReducedMotion());
    sync();

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', sync);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(sync);
      }
    }

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      observer = new MutationObserver(sync);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-reduced-motion'],
      });
    }

    return () => {
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', sync);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(sync);
        }
      }
      observer?.disconnect();
    };
  }, [explicit]);

  return (
    explicit ??
    (detected || (typeof document !== 'undefined' && document.documentElement.dataset.reducedMotion === 'true'))
  );
}
