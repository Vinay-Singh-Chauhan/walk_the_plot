// Browser mock API for `pnpm dev:mock` and mock deploys (VITE_USE_MOCKS=true).
// Needs public/mockServiceWorker.js, created once with `npx msw init public --save`.
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

export async function startMockApi(): Promise<void> {
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });
}
