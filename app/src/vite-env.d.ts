/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL for API calls. Empty means same origin (Vite proxy, nginx or a Vercel rewrite). */
  readonly VITE_API_BASE?: string;
  /** "true" serves the contract examples from MSW instead of calling the server. */
  readonly VITE_USE_MOCKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
