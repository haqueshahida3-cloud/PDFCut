// Android-specific startup: back button, PDFs opened from other apps, system bar styling and
// first-run defaults for phones. Everything here is a no-op in the browser and the desktop app.
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import i18next from 'i18next';
import { navigate, setPending, toast, useApp } from '../store/app';
import { setSettings, useSettings } from '../store/settings';
import { handleBack } from './back';
import { setThumbCacheLimit } from './caches';
import { consumeIncomingFiles, onIncomingFile } from './native';
import { isAndroid, isNativeAndroid } from './platform';
import { isLowEndDevice } from './util';

/** A second back press within this window leaves the app. */
const EXIT_WINDOW_MS = 2000;
let lastBackAt = 0;

function openInViewer(files: File[]): void {
  if (files.length === 0) return;
  setPending(files, 'viewer');
  navigate('viewer');
}

/** Call once at startup, next to initDesktop(). */
export async function initAndroid(): Promise<void> {
  if (!isAndroid()) return;
  document.documentElement.dataset.platform = 'android';

  // Phones hold far less memory than a desktop: keep fewer page thumbnails around, and start
  // slower devices in performance mode. Only the first run changes defaults; later runs keep the
  // user's choices.
  setThumbCacheLimit(isLowEndDevice() ? 60 : 150);
  if (!useSettings.getState().onboardingDone) {
    setSettings({ memoryLimitMB: 384 });
    if (isLowEndDevice()) setSettings({ performanceMode: true, lowEndHintDismissed: true });
  }

  // Without the native bridge (the browser test mode) the rest has nothing to attach to.
  if (!isNativeAndroid()) return;

  const { App } = await import('@capacitor/app');
  void App.addListener('backButton', () => {
    if (handleBack()) return;
    if (useApp.getState().route !== 'home') {
      navigate('home');
      return;
    }
    const now = Date.now();
    if (now - lastBackAt < EXIT_WINDOW_MS) {
      void App.exitApp();
      return;
    }
    lastBackAt = now;
    toast({ kind: 'info', title: i18next.t('android.exit_hint'), duration: EXIT_WINDOW_MS });
  });

  // "Open with PDFCut" and files shared to PDFCut from other apps. The listener is registered
  // first, then the queue is drained twice: a file that finishes copying while the listener is
  // still being registered is queued natively and picked up by the second drain.
  const listening = onIncomingFile((file) => openInViewer([file]));
  openInViewer(await consumeIncomingFiles());
  await listening;
  openInViewer(await consumeIncomingFiles());

  // Keep the status and navigation bar icons readable when the theme changes.
  const applySystemBars = (): void => {
    const dark = document.documentElement.dataset.mode !== 'light';
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  };
  applySystemBars();
  new MutationObserver(applySystemBars).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
}
