import './polyfills';
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initI18n } from './i18n';
import { initDesktop } from './lib/desktop';
import { initAndroid } from './lib/android';
import { warmPdfWorker } from './store/jobs';
import { useSettings } from './store/settings';

performance.mark('pdfcut:boot');
const root = createRoot(document.getElementById('root')!);
root.render(
  <StrictMode>
    <Suspense fallback={null}>
      <App />
    </Suspense>
  </StrictMode>,
);

// Language resources load asynchronously; the UI re-renders when they arrive.
void initI18n(useSettings.getState().language);

// In the desktop app this wires "Open with PDFCut" and file-manager actions; in the browser it does nothing.
void initDesktop();

// In the Android app this wires the back button, files opened from other apps and the system bars.
void initAndroid();

requestAnimationFrame(() => {
  performance.mark('pdfcut:ready');
  performance.measure('pdfcut:startup', 'pdfcut:boot', 'pdfcut:ready');
  // Warm the background worker after the first frame. It is separate from the startup JS bundle, so
  // the window is interactive first and the first conversion/edit still has no worker cold start.
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(() => warmPdfWorker(), { timeout: 2500 });
  else setTimeout(() => warmPdfWorker(), 1500);
});
