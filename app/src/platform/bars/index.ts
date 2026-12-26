import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** Keeps the Android clock and battery readable: light icons over a dark look, dark icons over a light one. */
export function matchSystemBars(darkTheme: boolean): void {
  if (!Capacitor.isNativePlatform()) return;
  void SystemBars.setStyle({ style: darkTheme ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
}
