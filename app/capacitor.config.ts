import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.stubdevs.wtp',
  appName: 'Walk the Plot',
  webDir: 'dist',
  // Shown until the page has drawn; the same cream as the app's own background.
  backgroundColor: '#fbf5ee',
  server: {
    // The app's pages load from https://localhost; the server's CORS list must allow exactly that.
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
