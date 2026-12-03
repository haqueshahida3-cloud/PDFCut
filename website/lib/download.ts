import type { PlatformId } from "./site";

/** Installation steps shown on the Download page, per platform. */
export const buildSteps: Record<PlatformId, string[]> = {
  windows: [
    "Open the Actions tab of the repository, select Build PDFCut for Windows and open the latest green run.",
    "Download the PDFCut-Windows-Installer artifact and unzip it.",
    "Run PDFCut-Setup-1.0.0.exe. SmartScreen may warn because the build is unsigned — choose More info, then Run anyway.",
    "PDFCut opens from the Start menu or the desktop shortcut. The uninstaller is in Windows Settings → Apps.",
  ],
  android: [
    "Open the Actions tab, select Build PDFCut for Android and open the latest green run.",
    "Download the PDFCut-Android-debug artifact and extract app-debug.apk.",
    "On the phone, allow installs from your browser or file manager when prompted (Android 8 and newer).",
    "Open the APK to install. PDFs then appear in the Open with and Share menus for PDFCut.",
  ],
  web: [
    "Open the deployed site (GitHub Pages in this repository, or your own static host).",
    "Install it as an app from the browser menu — the site ships a web app manifest and icons.",
    "Open a PDF with the Viewer or drag it onto any tool. Everything happens in the tab.",
    "To self-host, run npm run build and serve the dist/ folder as static files.",
  ],
  linux: [
    "Build the packages with npm run dist, or install the .deb you already have.",
    "sudo apt update && sudo apt install ./pdfcut_1.0.0_amd64.deb — apt resolves qpdf, poppler-utils and tesseract-ocr.",
    "Run pdfcut from a terminal or open PDFCut from the Office menu; the CLI is the same binary.",
    "For any distribution, the AppImage runs as ./PDFCut-1.0.0.AppImage after chmod +x.",
  ],
};

export const platformFaq = [
  {
    q: "Is there a single download link for everything?",
    a: "Not yet. Windows and Android are attached to their GitHub Actions runs, and Linux packages are built with npm run dist. When tagged releases are published they will be attached to the Releases page, which the header links to.",
  },
  {
    q: "Why is the Android build marked preview?",
    a: "The APK is a debug-signed build produced by CI. A store release needs a signing key and a signed App Bundle (AAB), plus a run on a physical device. The PDF engines themselves are the same tested code used on desktop.",
  },
  {
    q: "Will Windows SmartScreen block the installer?",
    a: "It may warn that the publisher is unknown, because code signing certificates are not set up for these builds. Choose More info → Run anyway, or build the installer locally from source.",
  },
  {
    q: "Do I need any extra tools on Linux?",
    a: "apt pulls them in automatically. If you use the AppImage, install qpdf, poppler-utils and tesseract-ocr yourself — the app tells you when one is missing, and only the CLI features that shell out need them.",
  },
  {
    q: "How large is the download?",
    a: "The Electron installers include the Chromium runtime and come in well above 80 MB. The Android debug APK is about 53 MB with all 23 OCR models, or smaller without them. The web build is a few megabytes.",
  },
  {
    q: "Can I run PDFCut with no internet connection?",
    a: "Yes. After installation, the interface, PDF engine, qpdf and English OCR all work offline. Other OCR languages and translations download once on first use, then stay cached on the device.",
  },
];
