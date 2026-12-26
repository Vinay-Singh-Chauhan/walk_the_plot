/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The Spring server runs on 8080 in development; the browser only ever talks to this origin.
const apiProxy = {
  '/api': { target: 'http://localhost:8080', changeOrigin: false },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Pure TypeScript suites tested with node:test (see "test:node").
    exclude: ['src/walk/state/**', 'src/walk/steps/**', 'src/platform/motion/**', 'node_modules/**'],
    css: false,
  },
});
