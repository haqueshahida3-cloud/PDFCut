# Changelog

All notable changes to PDFCut are documented here. The project follows
[Semantic Versioning](https://semver.org/). Microsoft Store packages use the four-part
form `MAJOR.MINOR.PATCH.0`, so `package.json` `2.0.0` becomes AppX `2.0.0.0`.

## [2.0.0] — 2026-12-07

Prepared for the Microsoft Store as an update to the existing listing (Product ID
`9MTH3JPXKRT7`). Store identity, publisher and 1.0.1 are unchanged. Publication is pending
the Windows runtime checklist, including the Windows 10 1809 (W1) hard gate.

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
  remaining editor work) are paused until 2.0 ships.
- Android, Linux and macOS 2.0 packages and Store listings.
- Automatic Store submission, signing outside the Store, or any cloud conversion service.

## [1.0.1]

Published Microsoft Store baseline. This changelog starts with the 2.0.0 release
preparation; earlier history is in the Git log.
