/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL for API calls. Empty means same origin (Vite proxy, nginx or a Vercel rewrite). */
  readonly VITE_API_BASE?: string;
  /** Comma-separated pack IDs inside this build; empty means all. Set by ops/build-apk.sh. */
  readonly VITE_BUNDLED_PACKS?: string;
  /** "true" serves the contract examples from MSW instead of calling the server. */
  readonly VITE_USE_MOCKS?: string;
  /** Public web client ID for Google sign-in. Empty hides accounts. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
