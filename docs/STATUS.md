# PDFCut — feature status and verification

This page records what is built, how it was checked, and what is still open. "Verified" means a test or a run in
this repository produced the result. "Implemented" means the code exists but has no automated test yet.


## PDFCut 2.1

PDFCut 2.0 was built and verified but is **not** submitted; 2.1 supersedes it as the next Microsoft Store
submission. The feature work below is on top of the 2.0 baseline.

### Release preparation — Microsoft Store

| Item | Status |
|------|--------|
| Version | **2.1.0** in `package.json`; AppX identity version `2.1.0.0` |
| Runtime | **Electron 45.7.0** pinned exactly (Chromium 156, Node 24.22) |
| OS bounds | Minimum Windows 10 1809 (`10.0.17763.0`); maximum tested Windows 11 24H2 (`10.0.26100.0`) |
| Store identity | Unchanged: Product ID `9MTH3JPXKRT7`, `NAHER.PDFCut`, publisher `NAHER`, `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D` |
| Package verification | `verify-appx` checks identity, publisher, version, architecture, OS bounds, capabilities, tiles and asar contents |
| Windows packages | **PASS** — Windows run [51393606271](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51393606271): NSIS + APPX built; `verify-appx` PASS (`2.1.0.0`, x64, 17763/26100, `runFullTrust`, 50 assets, APPX 167.6 MB); packaged smoke test painted the viewer, round-tripped the shared worker, and rendered 19/19 tools |
| Windows runtime | **PENDING.** No Windows machine is available (development is on Linux Mint). **W1 (Windows 10 1809) is a hard gate before Partner Center submission.** The 2.1 delta and the inherited 2.0 steps are in [RELEASE-2.1.md](RELEASE-2.1.md) and [WINDOWS-TEST-CHECKLIST-2.0.md](WINDOWS-TEST-CHECKLIST-2.0.md) |
| Partner Center | **Not uploaded, not submitted.** Manual action only, after approval |

### 2.1 — image conversion, text editing and image replacement

| Area | Result |
|------|--------|
| Image → PDF ordering | `ImagesToPdf` keeps an ordered file list with move up/down, remove and numeric-aware sort by name; the list order is the page order sent to the worker — implemented, no dedicated automated test |
| JPG/PNG/multiple images → PDF | Existing canvas path accepts PNG/JPEG/WebP/GIF/BMP and writes one page per image; tab now labelled “Images → PDF (JPG/PNG)” — existing coverage |
| HTML/TXT → PDF | Existing tolerant HTML/text import and shared layout engine, surfaced under “HTML/TXT/Office → PDF” — 32 import tests from 2.0 |
| Edit existing PDF text | New Annotate tool reads the page text layer with pdf.js, lets the user click a text run, and replaces it through `raster.replace` / `replacePages` (page rebuilt as 2× JPEG, original text gone, other pages vector) — implemented; needs the Windows manual check in RELEASE-2.1 |
| Replace existing image | New `raster.replaceImage` worker operation white-fills the drawn box, draws the chosen PNG/JPEG and rebuilds the page as a 2× JPEG — implemented; needs the Windows manual check |
| Edit annotations | Text, comment, link and stamp annotations get an Edit action; text/URL changes and stamp replacement are committed to undo history and written by Apply & save — implemented |
| Known limits | Text editing is per text run, Helvetica-only, does not reflow and removes the edited page's text layer; links and form fields on a rebuilt page are flattened; pages with annotations must be applied first; image replacement fits into a drawn box and does not extract the original image; page rebuilds cannot be undone inside PDFCut |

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

Not claimed: layout cloning, vector text in SVG, or importing Office files into PDF (that is P2, below).

### P2 — Import: Word, Excel, PowerPoint, HTML, Markdown, text → PDF

The reverse direction is hand-written as well: `jszip` unzips the Office package, `xml-parse.ts` is a small
tolerant XML scanner, and one layout engine draws every format with pdf-lib's standard fonts. **No new runtime
dependency.** Source: `src/lib/import/` (`xml-parse.ts`, `zip.ts`, `types.ts`, `docx-read.ts`, `xlsx-read.ts`,
`pptx-read.ts`, `html-read.ts`, `markdown-read.ts`, `layout.ts`, `index.ts`), surfaced as the new
**Convert → “Office & web → PDF”** tab (`src/tools/Convert.tsx`; the other five tabs are untouched).

| Area | Result |
|------|--------|
| Word | `word/document.xml` walked paragraph by paragraph: Title/Heading1-3/quote styles, bold and italic runs, bullet and numbered lists (format from `numbering.xml`, counters, indentation), real tables with header detection, explicit page breaks, `docProps/core.xml` title and author |
| Excel | One section and table per worksheet; shared strings, inline strings, booleans and error cells; numeric cells stay right-aligned; percent formats (`0.0%`) and date serials (1900 and 1904 epochs) are rendered the way Excel shows them; column widths carry over as hints; sheets are capped at 5,000 rows / 64 columns with a warning |
| PowerPoint | Slide order from `presentation.xml` + relationships; title placeholders become headings, body placeholders keep their bullet levels, `a:tbl` tables stay tables, group shapes are walked; landscape pages |
| HTML | Tolerant tokenizer (no DOM): headings, paragraphs, lists, tables (`th`/`thead`), block quotes, `<pre>`, `<br>`, inline `<b>/<strong>/<i>/<em>`, entity decoding; scripts, styles, images and embedded objects are skipped and reported |
| Markdown / text | Headings, bullet and numbered lists, pipe tables, quotes, fenced code, inline bold/italic/code and links; plain text keeps paragraphs and line breaks |
| Layout engine | Greedy wrap that preserves run styling, heading keep-together, hanging list indents, quote bars, table pagination with repeated headers, right/centre cell alignment, page numbers, A4/Letter and portrait/landscape, title/author metadata, duplicate title + heading removed |
| Honest limits | Images, charts, shapes, columns, footnotes, headers/footers, speaker notes and exact fonts are not copied; each reader reports what it skipped, and non-WinAnsi characters are replaced with “?” with a warning instead of failing |
| Tests | 32 new unit tests (328 total): XML scanner, Word/Excel/PowerPoint fixtures round-tripped through the phase 1 writers, HTML and Markdown parsing, wrapping, column widths, pagination, unicode handling, multi-file import |
| Real-file check | Files written by `python-docx`, `openpyxl` and `python-pptx` (styles, numbering, merged headers, percentages, dates, formulas, slide placeholders, tables) imported and the resulting pages rendered to images for a visual check; text extraction confirmed headings, bold/italic runs, lists, tables and page order |

Not claimed: layout cloning, embedded images, or old binary formats (`.doc`, `.xls`, `.ppt`).

## Release strategy (2.1)

PDFCut 2.1 targets **Windows 10/11 (x64)** and ships through the **Microsoft Store** (APPX), with an NSIS
installer for direct installation. Android, Linux and macOS builds are not prepared for 2.1; the 1.x pipelines
stay in the repository untouched. Store identity (Product ID `9MTH3JPXKRT7`, `NAHER.PDFCut`, publisher
`NAHER`, `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D`) is locked, 1.0.1 stays published, and 2.1 is prepared as a
separate `2.1.0.0` update. Nothing is uploaded to Partner Center automatically. Details and the release
checklist are in [RELEASE-2.1.md](RELEASE-2.1.md).

## Quality gates

| Gate | Result |
|------|--------|
| TypeScript (strict) | `npm run typecheck` passes |
| ESLint 9 | 0 errors, 16 warnings (React Compiler hook rules, tracked, see `eslint.config.js`) |
| Unit and engine tests (Vitest) | 358 passing (17 files), including image-page ordering, multi-image PDF page order, real OCR, qpdf WebAssembly encryption, OOXML round-trips, PDF annotation objects and rotation geometry, Android helpers, and all 210 configured locales (209 JSON files plus English as the source language) |
| End-to-end tests (Playwright, Chromium) | 15 passing: compression, find & replace, automation, form fields, qpdf AES-256 worker encryption, Android phone viewer layout, dashboard, viewer, command palette, theme, RTL, and axe scans of dashboard, viewer and settings |
| Production build | `npm run build` PASS (startup 587 kB raw / 183 kB gzip; renderer 2,716/3,600 kB raw, 940/1,250 kB gzip); `build:electron` PASS (1,005.3 kB CLI); `check:budget` PASS |
| Security audit | Electron 45.7.0 has no open Windows/Linux advisories. `npm audit --omit=dev` reports one high in `pdfjs-dist` 5.6.205; the vulnerable scripting path is not used (no `PDFScriptingManager`, `isEvalSupported: false`, CSP blocks eval). This is a documented mitigation, **not a fix**; the mitigated risk is carried from 2.0.0 into 2.1.0. A [PDF.js 6.x upgrade assessment](PDFJS-6-UPGRADE-ASSESSMENT.md) remains separate and is not part of 2.1. |
| Android build | Verified on GitHub Actions (`build-android.yml`): `./gradlew assembleDebug` builds and uploads `PDFCut-Android-debug` (~52.8 MB APK); see [Android](#android) |
| Windows build (2.1) | **PASS** — run [51393606271](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51393606271): NSIS + APPX, `verify-appx` PASS for `2.1.0.0`, packaged smoke test (`readyMs=352`, `fcpMs=388`, `painted=264`, worker ping, tools 19/19). Windows runtime testing is **PENDING** (W1 hard gate) |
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

### H. Phase 3 (2.0) — real annotations

- Annotation objects (highlight, underline, strikethrough, rectangle, ellipse, line, arrow, ink, free text,
  comment, external link, image stamp/signature) — verified by 25 unit tests and by rendering the output with
  PyMuPDF, including a 90°-rotated page.
- Third-party annotations are preserved and read back. The Viewer renders the file's annotation appearances
  (read-only) and outlines links; Annotate lists them with dashed outlines and gives them no edit controls.
  Writes append and never replace them. Verified by unit tests.
- Flattening is optional and off by default; comments and links stay objects. Verified by unit tests.
- Redaction on a page that carries third-party annotations is blocked with an explanation rather than
  deleting those annotations. Implemented; covered by code review, not by an automated test.
- Not verified: Acrobat, Preview and Edge PDF rendering of every appearance stream, editing our free text in
  another application, and annotation replies/status. The renderer used for verification was PyMuPDF.

## Not included in this round

- Layers and a global annotation manager (the Annotate tool lists annotations for the current page only).
- Customizable toolbar.
- Comparing more than two documents at once.
- A scheduler inside the desktop window.
- Digital signatures (PKCS#12 signing and verification), PDF/A, form filling in the viewer, scanner (SANE) support.
- Word, Excel, PowerPoint, EPUB and TIFF conversion; editing existing text in place.
- Near-duplicate page detection (only identical content is detected).
- Offline OCR for languages other than English on the desktop and web builds (they download once from the Tesseract data CDN). The Android build bundles 23 languages.
- Keyboard shortcut remapping, multi-window.
- Measured performance on 4 GB hardware and on Ubuntu 24.04.
