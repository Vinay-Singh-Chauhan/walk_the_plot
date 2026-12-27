import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadLocale, wantedLocale } from './i18n/index.ts';
import { restoreTheme } from './ui/index.ts';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element in index.html');
}

restoreTheme();

// With VITE_USE_MOCKS=true, MSW serves the contract examples so the app runs with no server.
if (import.meta.env.VITE_USE_MOCKS === 'true') {
  await (await import('./api/mocks/browser')).startMockApi();
}

// Fetched before the first paint, so the page never flashes in English. Offline it falls back to English.
await loadLocale(wantedLocale());

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
