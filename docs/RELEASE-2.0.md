# PDFCut 2.0 — release strategy

> **Superseded.** PDFCut 2.0 was built and verified but is **not** submitted. **2.1 is the next Microsoft
> Store submission**; see [RELEASE-2.1.md](RELEASE-2.1.md). This document remains as the 2.0 build record
> and as the source of the unchanged identity, packaging and runtime-gate requirements.

This document is the release contract for PDFCut 2.0. It replaces the multi-platform plan that was in place
for 1.x. Everything else in the 2.0 plan (offline processing, no new runtime dependencies, one PR per phase,
green gates) still applies.

> **Release status (2026-12-07):** the `2.0.0` release preparation is implemented. NSIS and APPX were
> built and verified by Windows workflow run
> [48516235366](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516235366). Windows
> **runtime** validation is **PENDING**; W1
> (Windows 10 1809, build 17763) is a **hard gate before Partner Center submission**. Nothing has been
> uploaded or submitted.

## 1. Target platform and distribution

| Item | Decision |
|------|----------|
| Operating systems | **Windows 10 and Windows 11, x64** only |
| Primary channel | **Microsoft Store** — `PDFCut-2.0.0.appx` produced by `electron-builder --win appx` |
| Secondary channel | **NSIS installer** (`PDFCut-Setup-2.0.0.exe`) for direct installation, testing and support |
| Runtime | **Electron 45.7.0** (Chromium 156, Node 24.22), pinned exactly |
| Minimum OS | **Windows 10 1809**, `10.0.17763.0` |
| Maximum tested | **Windows 11 24H2**, `10.0.26100.0` |
| Other platforms | **No** Android, Linux or macOS builds are prepared for 2.0 |
| Uploads | **Manual only.** Nothing is uploaded or submitted to Partner Center by a workflow, script or agent |

The 1.x Linux (`.deb`, AppImage) and Android (Capacitor) pipelines are left in the repository untouched —
removing them would break existing users and violate the zero-breaking-change rule — but they are **not**
part of the 2.0 release and are not run as release gates for it.

## 2. Store identity (must not change)

| Field | Value |
|-------|-------|
| Product ID | `9MTH3JPXKRT7` |
| Package/Identity name | `NAHER.PDFCut` |
| `appId` | `NAHER.PDFCut` |
| Display name | `PDFCut` |
| Publisher display name | `NAHER` |
| Publisher (CN) | `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D` |
| Package version | `2.0.0.0` (derived from `package.json` `2.0.0`) |

Sources of truth: `electron-builder.yml` (`appx.identityName`, `appx.publisher`,
`appx.publisherDisplayName`), `package.json` (`version`), and `scripts/verify-appx.mjs`, which asserts them
and fails the Windows job when they drift.

## 3. Protecting the published 1.0.1

- PDFCut 1.0.1 stays in the Store exactly as published. 2.0 is prepared as a **separate version update**
  (`2.0.0.0`) for the same Product ID.
- No workflow rebuilds, overwrites or re-uploads 1.0.1 artifacts.
- The 2.0 package uses a new file name and a new version; the previous `.appx` is never reused as input.
- Store submission remains a deliberate act by the publisher in Partner Center, after the checklist below.

## 4. Build and verification (phase 6)

```bash
npm ci
npm run typecheck && npm run lint && npm test
npm run build && npm run build:electron && npm run check:budget
npm run dist:win                            # NSIS + APPX, --publish never
```

The GitHub Actions job `.github/workflows/build-windows.yml` performs the same steps on `windows-latest` and
then:

1. checks every AppX tile asset in `build/appx/` exists,
2. extracts the generated `.appx` and runs `scripts/verify-appx.mjs` on it — identity, publisher,
   version, architecture, `Windows.Desktop` OS bounds, capabilities, tile assets and asar contents,
3. uploads `PDFCut-Windows-Installer` and `PDFCut-Microsoft-Store` artifacts.

Local verification of a package:

```powershell
Copy-Item release\PDFCut-2.0.0.appx $env:TEMP\pdfcut.zip
Expand-Archive $env:TEMP\pdfcut.zip $env:TEMP\pdfcut-appx -Force
node scripts\verify-appx.mjs $env:TEMP\pdfcut-appx
```

### Release checklist

| # | Check | How it is verified | Status |
|---|-------|--------------------|--------|
| 1 | Identity name, display name, publisher and Product ID | `verify-appx` reads `AppxManifest.xml`; Product ID is confirmed in Partner Center | **Automated PASS** — `NAHER.PDFCut`, `CN=8E119CC8-…`, `NAHER`, `PDFCut` |
| 2 | Version is `2.0.0.0` | `verify-appx` compares the manifest with `package.json` | **Automated PASS** — `2.0.0.0` |
| 3 | Icons and tiles | 50 assets in `build/appx/` (every required scale and target size) and `build/icon.ico`; `verify-appx` checks the manifest references | **Automated PASS** — 50 packaged assets, all references present |
| 4 | Permissions | `verify-appx` requires `runFullTrust` to be the only capability | **Automated PASS** — `rescap:Capability Name="runFullTrust"` only |
| 5 | Offline behaviour | Fresh Windows VM with the network adapter disabled: open, convert, OCR, save — all succeed; DevTools network panel shows no requests | **PENDING — Windows VM** |
| 6 | Files stay local | No telemetry, analytics or crash upload code; CSP blocks remote connections | Code/CSP verified; network run **PENDING** |
| 7 | Install / uninstall | NSIS install, launch, uninstall leaves no service, startup entry or leftover data folder (except the user's documents) | **PENDING — Windows** |
| 8 | Memory | Full smoke run on a 4 GB Windows 10 VM; no out-of-memory with a 100+ page PDF | **PENDING — Windows VM** |
| 9 | No automatic submission | No workflow or script calls Partner Center; `electron-builder` runs with `--publish never` | Verified in code and workflows |
| 10 | 1.0.1 untouched | 1.0.1 package hash/date in Partner Center unchanged | 1.0.1 not rebuilt or uploaded; Partner Center hash **PENDING** |

### Gate results (release branch, 2026-12-07)

| Gate | Result |
|------|--------|
| `npm run typecheck` | PASS (strict TypeScript) |
| `npm run lint` | PASS, 0 errors, 15 pre-existing React hook warnings |
| `npm test` | PASS, 353 tests / 16 files |
| `npm run build` | PASS, `dist/index.html` 2,767.48 kB raw, 943.87 kB gzip |
| `npm run build:electron` | PASS, `dist-electron/cli.cjs` 1,005.3 kB |
| `npm run check:budget` | PASS: 2703/3400 kB raw, 920/1150 kB gzip, 1005/1600 kB CLI |
| Electron advisory review | Electron 45.7.0 has no open Windows/Linux advisories (only a macOS-only updater race) |
| `npm audit --omit=dev` | **1 high** — `pdfjs-dist` 5.6.205 (GHSA-hq66-cqwq-w95j), fixed only in 6.2.108+ |
| Windows CI (NSIS + APPX) | **PASS** — run [48516235366](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516235366), `verify-appx` PASS |
| Windows CI (quality gates) | **PASS** — run [48516248533](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516248533): typecheck, lint, 353 tests, build, budget |
| Android CI | **PASS** — run [48516248582](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516248582) |

**pdfjs advisory:** the advisory requires PDF.js scripting (`enableScripting`, the default in the
full viewer) with no blocking CSP. PDFCut never creates a `PDFScriptingManager`, renders through the
core API only, sets `isEvalSupported: false`, and the app CSP does not allow `unsafe-eval`. The
vulnerable path is therefore not reachable through PDFCut's integration, but `npm audit` still flags
the package. **The vulnerability is not fixed.** The publisher accepted this mitigated risk temporarily
for 2.0.0 on 2026-12-07; a separate [PDF.js 6.x upgrade assessment](PDFJS-6-UPGRADE-ASSESSMENT.md) is
prepared for a future 2.0.1. It is not bundled into this release.

### Windows build evidence (run 48516235366)

```
<Identity Name="NAHER.PDFCut" ProcessorArchitecture="x64"
          Publisher="CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D" Version="2.0.0.0" />
<TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0" />
capabilities=[<rescap:Capability Name="runFullTrust"/>]
assets=50  size=167.6 MB  verify-appx=PASS
```

Artifacts uploaded by the run: `PDFCut-Microsoft-Store` (archive 175,550,071 bytes) and
`PDFCut-Windows-Installer` (archive 130,627,066 bytes). Expected file names are
`PDFCut-2.0.0.appx` and `PDFCut-Setup-2.0.0.exe`; `verify-appx` passed all manifest, asset, executable
and asar-content checks.

### Windows compatibility gate (hard gate)

**W1 — Windows 10 1809 (build 17763) is a hard gate before Partner Center submission.** The app must
install, launch, open a PDF, run one conversion, OCR, annotate and save, and shut down cleanly on a real
1809/LTSC 2019 machine. The remaining Windows 10/11 rows (22H2, 11 23H2, 11 24H2; 100 %/150 % scaling;
4 GB RAM; Store-to-Store 1.0.1 → 2.0 upgrade through a package flight) are tracked in
[WINDOWS-TEST-CHECKLIST-2.0.md](WINDOWS-TEST-CHECKLIST-2.0.md). Step-by-step VM setup, artifact download
instructions and W1 arrangements are in [WINDOWS-TESTING-GUIDE-2.0.md](WINDOWS-TESTING-GUIDE-2.0.md);
runtime compatibility background is in [ELECTRON-OS-ASSESSMENT-2.0.md](ELECTRON-OS-ASSESSMENT-2.0.md).

Static compatibility is verified from upstream documentation only: Electron 45 supports Windows 10 and
later, and Chromium 156 supports 1809. **No Windows runtime test has been performed yet.**

## 5. Smoke run before submission

**Status: PENDING — no Windows machine is available yet.** Do not mark this section complete until it has
been run on the W1 machine and at least one Windows 11 machine.

Open every tool once with the sample files in `test-results/samples/` (not committed): Viewer, Split, Merge,
Page editor, Compress, OCR, Extract, Compare, Annotate, Find & replace, Form fields, Watermark & numbers,
Security, Batch, Automation, Diagnostics, Settings. Then the two conversion directions:

- **PDF → Office & web**: all six formats open in Word / Excel / PowerPoint / a reader / a browser.
- **Office & web → PDF**: `.docx`, `.xlsx`, `.pptx`, `.html`, `.md` and `.txt` each produce a readable PDF,
  and a PDF exported by PDFCut imports back with its headings, lists and tables intact.

## 5a. Phase 3 — annotations

The Annotate tool writes real PDF annotation objects instead of drawing onto the page:

| Tool | PDF object | Notes |
|------|-----------|-------|
| Highlight, Underline, Strikethrough | `/Highlight`, `/Underline`, `/StrikeOut` | `/QuadPoints`, colour, opacity and an appearance stream |
| Rectangle, Ellipse, Line, Arrow | `/Square`, `/Circle`, `/Line` | arrow ending written as `/LE [/None /OpenArrow]` |
| Draw | `/Ink` | `/InkList` plus a stroked appearance stream |
| Text | `/FreeText` | Helvetica appearance and `/DA`/`/DR` so Acrobat can edit it |
| Comment | `/Text` | sticky-note icon, `/Contents`, `/T` author, `/M` date, unique `/NM` |
| Link | `/Link` | external `https://`, `http://`, `mailto:` and `tel:` addresses only |
| Signature, Image stamp | `/Stamp` | PNG or JPEG appearance stream |

Behaviour that the tests enforce (`src/lib/pdf/annotate.test.ts`):

- annotations are **appended** to the page's `/Annots`; existing objects from other tools are never replaced;
- every PDFCut object carries a private `/PDFCut 2` marker. Removal and editing require the marker *and* a
  `pdfcut-…` `/NM`, so a third-party annotation that imitates the id prefix is never touched;
- rewriting the same `/NM` updates that annotation instead of duplicating it, and deletion removes only
  `pdfcut-…` ids that the user deleted, never third-party ids;
- geometry is normalised (top-left origin) and converted for `/Rotate 0/90/180/270`; the page rotation is
  round-tripped by the reader;
- pane rotation was checked by rendering the output with PyMuPDF on both portrait and rotated pages;
- flattening is **off by default**. When enabled it burns markup, shapes, ink, free text and stamps into the
  page content and keeps comments and links as objects (a flattened link or comment would lose data);
- redaction still rebuilds the pages it covers. If a covered page carries annotations from another tool,
  PDFCut **stops and explains** instead of deleting them silently.

Limits, stated in the UI: links are external URLs only (no page-target links), stamps are raster PNG/JPEG
(no vector presets), comment replies/status are preserved but not created, and PDFCut lists annotations for
the current page rather than a cross-page manager. The Viewer shows the file's own annotation
appearances (pdf.js), outlines links, and never edits them; the Annotate editor draws its own preview and
shows third-party annotations as dashed read-only boxes.

## 6. Store listing copy (draft)

### “What’s new in 2.0” (short)

> PDFCut 2.0 adds two-way Office conversion and real, editable PDF annotations — still fully offline.
>
> • Convert PDFs to Word, Excel, PowerPoint, EPUB, SVG and HTML.
> • Turn Word, Excel, PowerPoint, HTML, Markdown and text files into PDFs.
> • Highlight, draw, add comments, links and stamps as real PDF annotations you can edit later.
> • Runs on Windows 10 1809+ and Windows 11 (x64). No accounts, uploads, ads or watermarks.

### Description note

> PDFCut processes every file on your computer. Conversion, OCR, annotation and security tools work
> without an internet connection (offline OCR is English-only; other languages download their Tesseract
> data the first time they are used).

## 7. What is deliberately not part of 2.0

- Android, Linux or macOS packaging and store listings.
- Automatic Store submission, staged rollout or flighting.
- Code signing outside the Store (the Store signs the APPX).
- Any cloud conversion service; all conversion code is bundled and runs offline.
