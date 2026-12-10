# PDFCut — feature status and verification

This page records what is built, how it was checked, and what is still open. "Verified" means a test or a run in
this repository produced the result. "Implemented" means the code exists but has no automated test yet.


## PDFCut 2.0

### P1 — Convert: Word, Excel, PowerPoint, EPUB, SVG, rich HTML

All six writers are hand-written on top of the existing `jszip` — **no new runtime dependency**, nothing downloaded,
nothing uploaded. Source: `src/lib/convert/` (`model.ts` structure heuristics, `extract.ts` pdf.js reader,
`docx.ts`, `xlsx.ts`, `pptx.ts`, `epub.ts`, `svg.ts`, `html.ts`, `index.ts`), surfaced as the new
**Convert → “PDF → Office & web”** tab (`src/tools/Convert.tsx`, existing tabs untouched).

| Area | Result |
|------|--------|
| Structure model | Headings, paragraphs (with hyphen joins), bullet/numbered lists and simple tables, from positioned pdf.js text items — 12 unit tests |
| DOCX | WordprocessingML with Title/Heading1-3/ListParagraph/TableGrid styles, real `<w:tbl>` tables, page break per PDF page, core properties — unit tests parse the package and assert content |
| XLSX | One worksheet per page, inline strings, numeric cells, column widths, correct sheet/relationship wiring — unit tests |
| PPTX | Slide master, blank layout, theme, one slide per page (title + bullets), tables flattened to bullets — unit tests |
| EPUB | EPUB 3 with `mimetype` first and stored, container, OPF metadata, nav document, one chapter per page — unit tests |
| SVG | One SVG per page with the rendered page embedded as an image; text is **not** vectorized (stated in the UI) |
| HTML | Script-free, self-contained document with print stylesheet, one section per page |
| Package validation | `python` cross-check on generated files: every OOXML part has a content type and every relationship target exists (docx/xlsx/pptx), all XML parts well-formed, EPUB mimetype first + uncompressed |
| UI | New tab with format picker, per-format fidelity note, SVG resolution, background job with progress, pause and cancel |
| Bundle | 2,658 kB → 2,698 kB raw (+40 kB), gzip 908 → 920 kB — inside the new budget gate (3,400 kB / 1,150 kB) |

Not claimed: layout cloning, vector text in SVG, or importing Office files into PDF (planned for P2).

## Quality gates

| Gate | Result |
|------|--------|
| TypeScript (strict) | `npm run typecheck` passes |
| ESLint 9 | 0 errors, 15 warnings (React Compiler hook rules, tracked, see `eslint.config.js`) |
| Unit and engine tests (Vitest) | 296 passing, including real OCR, qpdf WebAssembly encryption, Android helpers, and all 210 locale files |
| End-to-end tests (Playwright, Chromium) | 15 passing: compression, find & replace, automation, form fields, qpdf AES-256 worker encryption, Android phone viewer layout, dashboard, viewer, command palette, theme, RTL, and axe scans of dashboard, viewer and settings |
| Production build | `npm run build` passes (`dist/index.html` about 2.5 MB) |
| Android build | Verified on GitHub Actions (`build-android.yml`): `./gradlew assembleDebug` builds and uploads `PDFCut-Android-debug` (~52.8 MB APK); see [Android](#android) |
| Packages | `npm run dist` produces `release/pdfcut_1.0.0_amd64.deb` and `release/PDFCut-1.0.0.AppImage` |
| Installed package (Debian 12 test host) | Installed with `apt install ./…deb`; headless CLI works without a display; GUI opens a PDF and paints pixels; uninstall leaves no launcher link or AppArmor profile |

## Phase results

### A. Audit
See `docs/AUDIT.md`: 15 findings, each marked fixed, partial or open.

### B. Engine reliability and critical bugs
- Content-Security-Policy in `index.html` — verified (e2e flows run with no console errors).
- pdf.js parser moved out of the bundle; runs in its own worker with a `Map.getOrInsertComputed` polyfill — verified.
- Compression, redaction and find-and-replace rasterize inside the PDF worker — verified (compression and replace e2e download tests).
- Redaction check: text-layer verification after apply — implemented, not covered by an automated test. It does not inspect rasterized pixels.
- OCR works offline with bundled English data — verified by a real recognition test.
- qpdf (WebAssembly): encrypt, decrypt, wrong-password rejection, linearize — verified.
- Job retry for failed jobs and an operation history — implemented; retry works only for failures from the current session.
- Viewer tabs are restored after navigation — implemented, not covered by an automated test.
- Recent files: bytes are stored only up to 150 MB (64 MB on Android) — implemented.

### C. UI/UX
- Status bar (view, background tasks, offline badge, performance mode, heap, language) — verified in a screenshot.
- Floating selection panel in the page editor — implemented.
- Dark workspace palette and darker muted text for WCAG AA contrast — verified by the axe contrast rule on the dashboard.
- Sidebar: visual refinements only. A full premium-sidebar redesign is not done.

### D. Performance for 4 GB RAM systems
- Low-memory detection: machines with 4.5 GB or less get smaller caches, and performance mode is turned on at first run — verified in the sandbox (performance mode shown in the status bar).
- Measured: about 750 MB RSS across 7 Electron processes with one PDF open. Not measured on real 4 GB hardware.

### E. Document management and automation
- Duplicate pages (identical content streams; font and image resources compared) — verified by unit test.
- Page sizes (standard names, otherwise millimetres) — verified by unit test.
- Blank pages (visual check) and auto-orientation from text direction — helpers verified; UI actions implemented, not covered by e2e.
- Page labels (numbering shown by viewers) — implemented, not unit-tested.
- Find & replace: matches inside single text runs, affected pages become image-only — scan verified in e2e; replacement download verified in e2e.
- Form fields: create text and checkbox fields, fill, flatten — verified by unit tests and an e2e flow.
- Accessibility checker: rules verified by unit tests; the UI card is implemented, not e2e-tested.
- Naming rules with live preview — verified by unit test and e2e.
- Duplicate-file detection by SHA-256 — implemented.
- Scheduled folder processing: `pdfcut watch <folder>` (interval or `--once`), with duplicate skipping and a failed folder — verified by unit test and a headless run.
- Scheduling inside the desktop window — not done. Use the CLI with cron or a systemd timer.

### F. Localization and accessibility
- 210 locale files are complete for every English key and have correct RTL flags — verified by test.
- axe (WCAG 2.0/2.1 A and AA) on dashboard, viewer and settings: no critical or serious violations — verified.
- Full WCAG conformance is not verified. Other screens have not been scanned yet.

### G. Security, testing and Linux integration
- Electron permission requests denied — implemented.
- Desktop self-test checks that a PDF is painted (`PDFCUT_SELFTEST` with `PDFCUT_SELFTEST_PDF`) — verified.
- `/usr/bin/pdfcut` is a launcher: command-line tasks run Electron as Node (`ELECTRON_RUN_AS_NODE`), so no display is needed — verified on the test host with `DISPLAY` unset.
- Right-click actions for Nautilus, Thunar and Dolphin are installed by `pdfcut integrate` — verified for the file contents only, not in a running file manager.

### H. Final build
- `npm install`, `npm run build` and `npm run dist` — verified on the test host (Debian 12).
- Not yet verified on Ubuntu 24.04. The package declares the Ubuntu `t64` library names.

## Android

The web app is wrapped with Capacitor 9 (`android/`, `capacitor.config.ts`). What exists:

- `PdfcutNative` (Java) — saves into `Documents/PDFCut` through MediaStore, "Save as…" through the system picker, the share sheet, opening a result in another app, the system print service, links opened in other apps, device facts, and PDFs that other apps hand to PDFCut (VIEW, SEND and SEND_MULTIPLE intent filters). It is registered in `MainActivity`.
- The web layer reaches it through `src/lib/native.ts` and `src/lib/output.ts`; `src/lib/android.ts` handles the back button, incoming files and the system bar style.
- Phone layouts for every tool, the task dock as a pill that expands into a sheet, and toasts and the low-end hint placed above the pill.
- Launcher icons and splash colours generated from `public/icon.svg` by `npm run icons:android`.
- pdf.js character maps, standard fonts and JPX/JBIG2 decoders are served from the app bundle, and OCR models for 23 languages are bundled by `npm run assets:android`.

Checks that were run:

| Check | Result |
| --- | --- |
| TypeScript, ESLint, unit tests, end-to-end tests | pass after the Android changes (270 unit, 15 end-to-end, including qpdf in the browser worker and the phone Android viewer) |
| Phone sweep at 360×640, touch, `?platform=android` | 23 screens and touch interactions: no page errors, no horizontal overflow |
| Task dock, toasts and low-end hint | phone toasts clear both the collapsed pill (558 px vs 584 px) and the expanded 60vh sheet (241 px vs 503 px); desktop low-end hint stays inside `<main>` so it never covers the sidebar |
| `cap sync android` (Capacitor CLI 9 on Node 24) | web assets (58 MB with all OCR models) and the config are copied into `android/` |
| `PdfcutNative.java`, `MainActivity.java`, Gradle APK build | `./gradlew assembleDebug` passes on GitHub Actions (`build-android.yml`, API 37) and uploads `PDFCut-Android-debug` |
| Manifest and resources | XML is well-formed and every colour, drawable and mipmap reference resolves to a file in `res/` |

A bug found on the way: pdf.js 5.6 reads `document.baseURI` while deciding whether its parser worker should fetch the asset URLs, which throws inside a worker. Every raster job (compression presets, find & replace, redaction) failed with "document is not defined" until `openPdf` passed `useWorkerFetch` explicitly. The end-to-end compression and find-and-replace tests caught it.

Not verified:

- Emulator or physical device run (no signed release AAB yet).
- CJK documents that need a bundled character map, and JPEG 2000 or JBIG2 scans, were not rendered.
- The `SystemBars` inset handling (`insetsHandling: 'css'`) and the `viewport-fit=cover` layout were not checked on a device with a notch or gesture bar.
- Incoming files ("Open with PDFCut", "Share to PDFCut") were not exercised, because that needs the native layer.

## Not included in this round

- Layers and a global annotation manager (annotation list across pages).
- Customizable toolbar.
- Comparing more than two documents at once.
- A scheduler inside the desktop window.
- Digital signatures (PKCS#12 signing and verification), PDF/A, form filling in the viewer, scanner (SANE) support.
- Word, Excel, PowerPoint, EPUB and TIFF conversion; editing existing text in place.
- Near-duplicate page detection (only identical content is detected).
- Offline OCR for languages other than English on the desktop and web builds (they download once from the Tesseract data CDN). The Android build bundles 23 languages.
- Keyboard shortcut remapping, multi-window.
- Measured performance on 4 GB hardware and on Ubuntu 24.04.
