# Changelog

All notable changes to PDFCut are documented here. The project follows
[Semantic Versioning](https://semver.org/). Microsoft Store packages use the four-part
form `MAJOR.MINOR.PATCH.0`, so `package.json` `2.1.0` becomes AppX `2.1.0.0`.

## [7.0.0]

- Select, move, or delete multiple page objects. Reorder individual objects in the page stack.
- Snap edited positions to a 10-point grid or align to nearby object edges.
- Rotate styled text, adjust character, line, and paragraph spacing, and wrap newly styled text to its box.
- Import TrueType or OpenType fonts and embed a subset in the saved PDF.
- Set opacity for newly drawn text and images. Copy editable text between PDFs within the Object Editor.
- Group adjacent layers, ungroup PDFCut groups, copy object artwork between PDFs, and show alignment guides.
- Load selected text cells into a table grid for editing, and reflow selected native text into a new layout box.
- Preserve the low-resolution preview while the sharp page renders, handle unreadable worker messages, and cap editor undo history.

## [6.0.0]

- Liquid Glass surfaces and motion-speed-aware transitions with reduced-motion, contrast and performance settings.
- Localized core navigation and common controls in 15 additional languages. Untranslated text uses English.
- Select from 21 additional system font families with a fallback when a font is unavailable.
- Keep odd or even pages, reverse output order, copy output names, and export or import split plans.
- Keep the newest language selection when locale downloads finish out of order, and reset output pagination when undoing or redoing split plans.

## [5.0.0]

- Visual Split adds cut-by-page, repeat intervals, first/last thumbnail navigation, previous/next cut navigation, clipboard ranges, and CSV output manifests.
- Load Home with the application shell and show tools immediately on navigation with a short entrance animation that respects reduced motion.
- Start each PDF with its own output mode, discard pending file loads when choosing another file, and report output errors from the split job.

## [4.0.0]

- Split now includes an interactive thumbnail strip with cut markers, single-page and half-document presets, reset, undo and redo, thumbnail zoom, page navigation, output filenames and page membership, and a reusable cut preset saved on the device.
- Render at most six filmstrip thumbnails at once. Isolate thumbnail caches by open document, disable invalid range exports, and use whole-number group sizes consistently in preview and export.
- Display v4.0 in the app shell with the existing PDFCut icon.

## [3.0.0]

- New offline **Object editor** for top-level PDF page objects. Change existing text in its original font, add styled text, delete or transform objects, crop and replace images, recolor paths, draw polygons, and add or update URI links and background colors.
- Undo and redo edits within the open session, then export a separate PDF. Find and replace works within individual text objects on the current page. Scanned text requires OCR; content nested inside a form is selectable as a group. Styled text uses the PDF standard Latin font families.

## [2.1.1] — 2026-12-24

- Let Electron handle the export destination prompt without synchronously waiting in the main process.
- Open PDFs from slow or unavailable drives without a synchronous existence check. Read failures use the existing file-specific error message.
- Queue incoming file requests while the desktop window reloads.

## [2.1.0] — 2026-12-07

The next Microsoft Store submission. PDFCut 2.0 was built and verified but is **not** submitted; 2.1
supersedes it. Store identity, OS bounds and the published 1.0.1 are unchanged. Publication is still
pending the Windows runtime checklist, including the Windows 10 1809 (W1) hard gate.

### Added

- **Image page ordering** in Convert → “Images → PDF (JPG/PNG)”: move pages up/down, remove a page and sort
  by file name before conversion. JPG, PNG, WebP, GIF and BMP are accepted.
- **Edit existing PDF text** in Annotate: click a word or line in the text layer, type the replacement and
  apply. The edited page is rebuilt as a 2× JPEG, so the original text is removed from the file; other pages
  stay vector. The edited page has no text layer until OCR is run again.
- **Replace existing PDF images** in Annotate: drag a box around an image and choose a PNG or JPEG. The page
  is rebuilt at 2× with the replacement drawn into the box; the original image object is removed.
- **Edit annotations** in Annotate: text, comment, link and stamp annotations can be edited in place
  (including replacing a stamp image) and saved with **Apply & save**; edits are undoable.

### Changed

- **Faster startup:** the single-file build was replaced by a code-split startup bundle (587 kB raw /
  (183 kB gzip, down from 2,779 kB / 946 kB) with lazy tool chunks.
- **No per-job worker churn:** PDF operations now reuse one shared worker, warmed on idle and retired after
  a period of inactivity, instead of starting a new worker for every job.
- **Bounded canvas cost:** page rendering caps device pixel ratio and total pixels (1.25/2 dpr, 3M/8M
  pixels) and yields a frame between preview and sharp passes.
- A failed lazy tool now shows a recoverable “This tool could not load” panel instead of blanking the app.
- Convert tab labels now name the requested formats directly: “Images → PDF (JPG/PNG)” and
  “HTML/TXT/Office → PDF”.
- The image stamp tool is labelled **Insert image**; **Replace existing image** is a separate tool.
- Version bumped to `2.1.0` (AppX `2.1.0.0`).

### Security

- Same Electron 45.7.0 runtime and same PDF.js 5.6.205 mitigation as 2.0: the advisory is **not fixed**;
  the vulnerable scripting path is not reachable through PDFCut. The separate PDF.js 6.x upgrade remains
  deferred.

### Known limits

- Text editing handles one text run at a time and does not reflow paragraphs or match the original font.
  Pages with annotations (including third-party annotations) must be applied/cleared first; PDFCut blocks
  the rebuild instead of deleting them.
- Image replacement fits the new image into the drawn box; it is not a general image editor and does not
  extract the original image.
- HTML import lays out text and structure only; CSS layout, scripts and images are skipped and reported.
- **Windows runtime compatibility is not claimed yet.** W1 on Windows 10 1809 and the Windows 11 matrix are
  pending and remain hard gates before Partner Center submission.

## [2.0.0] — 2026-12-07

Prepared for the Microsoft Store as an update to the existing listing (Product ID
`9MTH3JPXKRT7`). Store identity, publisher and 1.0.1 are unchanged. **Not submitted:** 2.1 supersedes
this release. The 2.0 packages and verification remain as build evidence only.

### Added

- **PDF → Office and web conversion** in Convert → “PDF → Office & web”: Word (`.docx`),
  Excel (`.xlsx`), PowerPoint (`.pptx`), EPUB 3, SVG and self-contained HTML. The writers
  are implemented in this repository on top of the existing `jszip` and `pdf-lib`
  dependencies; nothing is uploaded and no runtime dependency was added.
- **Office and web → PDF import** in Convert → “Office & web → PDF”: `.docx`, `.xlsx`,
  `.pptx`, `.html`, `.md` and plain text, with a shared layout engine for headings, lists,
  tables, bold/italic runs, page breaks, page numbers and A4/Letter/landscape output.
  Unsupported content (images, charts, shapes, footnotes, headers/footers, speaker notes)
  is reported instead of being silently dropped.
- **Real, editable PDF annotations** in Annotate: highlight, underline, strikethrough,
  rectangle, ellipse, line, arrow, ink, free text, comment, external links and image
  stamps are written as PDF annotation objects with appearance streams. Annotations can
  be edited, removed and optionally flattened; existing third-party annotations are
  preserved.
- **Viewer annotation support**: existing annotations, links and third-party markup are
  shown read-only, with a per-page annotation list.
- **Bundle budget gate** (`npm run check:budget`) in CI.

### Changed

- **Electron upgraded to exactly `45.7.0`** (Chromium 156, Node 24.22), replacing the
  end-of-life Electron 41.7.1 line.
- **Windows support bounds** declared in the AppX manifest: minimum Windows 10 1809
  (`10.0.17763.0`), maximum tested Windows 11 24H2 (`10.0.26100.0`).
- `verify-appx` now also asserts the `Windows.Desktop` device family, both OS bounds, the
  `x64` architecture and that `runFullTrust` is the only capability.
- Release documentation, audit records and the Windows release checklist were updated for
  the 2.0 Microsoft Store submission.

### Security

- Electron 41.7.1 was end-of-life and affected by 19 distinct published advisories
  (6 high). Electron 45.7.0 contains the fixes; its only remaining advisory is a
  macOS-only updater race that does not apply to the Windows build.
- `npm audit --omit=dev` reports one high advisory in `pdfjs-dist` 5.6.205 (PDF.js
  scripting RCE). PDFCut does not create a `PDFScriptingManager`, renders through the
  core API with `isEvalSupported: false`, and its CSP blocks `unsafe-eval`, so the
  vulnerable path is not reachable through this integration. This does **not** fix the
  advisory; the mitigated risk was temporarily accepted for 2.0.0 on 2026-12-07. A
  PDF.js 6.x upgrade is assessed separately for 2.0.1.

### Known limits

- Import does not copy images, charts, shapes, columns, footnotes, headers/footers,
  speaker notes or exact fonts; each reader reports what it skipped.
- SVG export embeds the rendered page as an image; text is not vectorised.
- Image stamps are raster PNG/JPEG. Links are external URLs only. Annotations are managed
  per page, not in a cross-page manager.
- Offline OCR without a network connection is English-only; other languages download
  Tesseract data from jsDelivr.
- **Windows runtime compatibility is not claimed yet.** The Windows 10/11 test matrix,
  including W1 on Windows 10 1809, is pending; it is a hard gate before Partner Center
  submission.

### Not part of 2.0

- Phase 4 features (image insert/replace, text-run editing, watermark removal and the
  remaining editor work) were paused for 2.0; text-run editing and image replacement arrive in 2.1.
- Android, Linux and macOS 2.0 packages and Store listings.
- Automatic Store submission, signing outside the Store, or any cloud conversion service.

## [1.0.1]

Published Microsoft Store baseline. This changelog starts with the 2.0.0 release
preparation; earlier history is in the Git log.
