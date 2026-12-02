import type { CapacitorConfig } from '@capacitor/cli';

// Android wrapper for the PDFCut web app. The Windows/Electron build is configured separately
// (electron-builder.yml) and is not affected by anything in this file.
const config: CapacitorConfig = {
  appId: 'app.pdfcut.android',
  appName: 'PDFCut',
  webDir: 'dist',
  server: {
    // https://localhost keeps the WebView in a secure context, so WebAssembly, workers and
    // IndexedDB behave the same as they do on the desktop build.
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#f4f5f9',
    allowMixedContent: false,
    // The app is offline-only: it never loads remote content.
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SystemBars: {
      // Draw behind the status and navigation bars and report their size as
      // --safe-area-inset-* (index.css maps those to --inset-*). The page in index.html opts in
      // with viewport-fit=cover.
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
