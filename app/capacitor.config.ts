import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.stubdevs.wtp',
  appName: 'Walk the Plot',
  webDir: 'dist',
  // Shown until the page has drawn; the same ink as the app's own background.
  backgroundColor: '#0b1626',
  server: {
    // The app's pages load from https://localhost; the server's CORS list must allow exactly that.
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
