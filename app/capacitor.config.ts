import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.walktheplot',
  appName: 'Walk the Plot',
  webDir: 'dist',
  server: {
    // The app's pages load from https://localhost; the server's CORS list must allow exactly that.
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
