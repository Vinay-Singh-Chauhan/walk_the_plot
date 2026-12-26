import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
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

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
