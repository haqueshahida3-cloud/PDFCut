/**
 * Single source of truth for site-wide facts.
 *
 * Update these when the app changes. The version matches package.json in the
 * application root; the repository URL is the same one the app's workflows use.
 */
export const site = {
  name: "PDFCut",
  tagline: "Private PDF tools that never upload your files",
  description:
    "PDFCut is a free, offline PDF toolkit for Windows, Android and the web. Split, merge, compress, OCR, annotate, sign, redact and secure PDFs on your own device — no uploads, no accounts, no ads.",
  version: "1.0.0",
  repo: "https://github.com/haqueshahida3-cloud/PDFCut",
  issues: "https://github.com/haqueshahida3-cloud/PDFCut/issues",
  discussions: "https://github.com/haqueshahida3-cloud/PDFCut/discussions",
  releases: "https://github.com/haqueshahida3-cloud/PDFCut/releases/latest",
  appId: "app.pdfcut.desktop",
  license: "PDFCut is free to use. The source is published on GitHub.",
  email: "dev@pdfcut.local",
  setYear: 2026,
} as const;

export type PlatformId = "windows" | "android" | "web" | "linux";

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  short: string;
  requirement: string;
  formats: string;
  icon: "windows" | "android" | "globe" | "linux";
  /** File name produced by the build pipeline. */
  artifact: string;
  /** Where the build is produced (workflow page or build command). */
  buildUrl: string;
  note: string;
  status: "stable" | "preview";
}

export const platforms: PlatformInfo[] = [
  {
    id: "windows",
    name: "Windows",
    short: "Installer for 64-bit Windows 10 and 11",
    requirement: "Windows 10 or 11, 64-bit",
    formats: "NSIS installer (.exe) · Microsoft Store package (.appx)",
    icon: "windows",
    artifact: "PDFCut-Setup-1.0.0.exe",
    buildUrl: "https://github.com/haqueshahida3-cloud/PDFCut/actions/workflows/build-windows.yml",
    note: "Run the installer; it adds Start menu and desktop shortcuts and an uninstaller. The appx package is for Microsoft Store distribution and sideloading with a trusted certificate",
    status: "stable",
  },
  {
    id: "android",
    name: "Android",
    short: "Phone and tablet app for Android 8.0 and newer",
    requirement: "Android 8.0 (API 26) or newer",
    formats: "APK (debug build from CI, 64-bit)",
    icon: "android",
    artifact: "PDFCut-Android-debug.apk",
    buildUrl: "https://github.com/haqueshahida3-cloud/PDFCut/actions/workflows/build-android.yml",
    note: "Download the APK from the latest GitHub Actions run, allow installs from your browser, then open it. A store-signed release (AAB) needs a signing key before it can ship on Google Play",
    status: "preview",
  },
  {
    id: "web",
    name: "Browser",
    short: "Run the full toolkit in a tab with no install",
    requirement: "Chrome, Edge, Firefox or Safari (recent versions)",
    formats: "Progressive web app",
    icon: "globe",
    artifact: "PDFCut-Web",
    buildUrl: "/docs/install-web",
    note: "The web build is fully client-side. Files are read and written in the tab; nothing is sent to a server. Install it from GitHub Pages or self-host the static build",
    status: "preview",
  },
  {
    id: "linux",
    name: "Linux",
    short: "Debian and Ubuntu package, plus a portable AppImage",
    requirement: "Debian 12+, Ubuntu 22.04+ (amd64)",
    formats: "deb package and AppImage, with a pdfcut command line",
    icon: "linux",
    artifact: "pdfcut_1.0.0_amd64.deb",
    buildUrl: "/docs/install-linux",
    note: "Installing the deb package pulls in qpdf, poppler-utils and tesseract-ocr. Build it from source with npm run dist",
    status: "stable",
  },
];

export const nav = [
  { href: "/studio", label: "Tools" },
  { href: "/features", label: "Features" },
  { href: "/security", label: "Privacy" },
  { href: "/download", label: "Download" },
  { href: "/docs", label: "Docs" },
  { href: "/about", label: "About" },
] as const;

export const stats = [
  { value: "19", label: "PDF tools in one app", detail: "From splitting to searchable OCR" },
  { value: "0", label: "Files uploaded", detail: "Every byte stays on your device" },
  { value: "210", label: "Languages in the interface", detail: "Nine with hand-written native text" },
  { value: "100%", label: "Offline core", detail: "Works with the network switched off" },
] as const;

export const trustPoints = [
  "No account and no sign-in",
  "No file uploads — processing happens on your device",
  "No telemetry or analytics in the app",
  "No watermarks on output",
  "No page limits or paywalls",
  "Open source on GitHub",
] as const;
