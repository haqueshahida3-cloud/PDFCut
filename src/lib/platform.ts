// Runtime platform detection. The same web app runs in three places:
//   desktop  the Electron shell (Windows/Linux), exposed through window.pdfcut
//   android  the Capacitor wrapper, exposed through the PdfcutNative plugin
//   web      a plain browser
// UI and file handling branch on these flags; nothing here has side effects.
import { Capacitor } from '@capacitor/core';

export type Platform = 'web' | 'desktop' | 'android';

/**
 * Test hook: `?platform=android` runs the Android code paths in a normal browser so the end-to-end
 * tests can exercise the phone layout without a device. Native calls are not available in that
 * mode and fall back to their browser behaviour.
 */
function forcedPlatform(): Platform | null {
  if (typeof location === 'undefined') return null;
  const value = new URLSearchParams(location.search).get('platform');
  if (value === 'android') return 'android';
  if (value === 'web') return 'web';
  return null;
}

let cached: Platform | null = null;

export function platform(): Platform {
  if (cached) return cached;
  let result: Platform = 'web';
  if (forcedPlatform()) result = forcedPlatform() as Platform;
  else if (typeof window !== 'undefined' && window.pdfcut !== undefined) result = 'desktop';
  else if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') result = 'android';
  cached = result;
  return result;
}

/** The Android app, including the browser test mode. */
export function isAndroid(): boolean {
  return platform() === 'android';
}

/** The Android app running inside the Capacitor WebView, where native calls really work. */
export function isNativeAndroid(): boolean {
  return platform() === 'android' && Capacitor.isNativePlatform();
}

export function isDesktop(): boolean {
  return platform() === 'desktop';
}

/** True on devices whose primary pointer is a finger. */
export function isTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

/** Where exported files go, phrased for people. */
export function exportLocation(): string {
  return isAndroid() ? 'Documents/PDFCut' : 'your Downloads folder';
}
