# PDFCut 2.1 — release notes and Store submission plan

PDFCut 2.1 is the next Microsoft Store submission. **2.0 was built and verified but is deliberately not
being submitted**; 2.1 supersedes it and keeps the same Product ID and package identity.

> **Release status (2026-12-07): candidate, not uploaded.** The 2.1 code is implemented, the local and CI
> quality gates pass, and the Windows workflow built and verified the `2.1.0.0` APPX. The packaged-app smoke
> test now opens a generated PDF, confirms the page canvas painted, round-trips the shared background worker, and visits all 19 tool screens. Nothing
> is uploaded to Partner Center and nothing is submitted to certification. **W1 (Windows 10 1809, build
> 17763) remains a hard gate** and has not been tested yet.

## 1. What is new in 2.1

### Convert: image and web formats

- **JPG → PDF**, **PNG → PDF** and **multiple images → PDF** are available in **Convert → Images → PDF
  (JPG/PNG)**. PNG, JPEG, WebP, GIF and BMP are accepted; non-PNG/JPEG inputs are flattened to PNG.
- Pages can be **reordered, removed and sorted by file name** before conversion, so the page order in the
  PDF is the order shown in the list.
- **HTML → PDF**, **TXT → PDF** and Markdown/Office → PDF are available in **Convert → HTML/TXT/Office →
  PDF**. HTML is read by a local, tolerant tokenizer and laid out with the shared PDF layout engine.
  Images, CSS layout and scripts are skipped and reported; this is text-and-structure conversion, not a
  browser render.

### Annotate: editing existing content

- **Edit existing text**: choose **Edit existing text**, click a word or line in the page text layer, type
  the replacement and apply. The page is rebuilt as a 2× JPEG with the original characters covered and the
  replacement drawn in Helvetica, so the old text is removed from the file. Pages that are not edited stay
  vector. Text that has no text layer (scans) must be OCRed first.
- **Replace existing image**: choose **Replace existing image**, drag a box around an image already on the
  page and choose a PNG or JPEG. The page is rebuilt at 2× with the replacement drawn into the box; the
  original image object and its pixels are no longer in the file.
- **Insert image** remains the existing image-stamp annotation (PNG/JPEG, real `/Stamp` annotation).
- **Edit annotations**: text, comment, link and stamp annotations now have an **Edit** action in the
  “On this page” list. Text and URLs can be changed and stamp images replaced without deleting and
  re-creating the annotation. Changes are undoable and are written by **Apply & save**.
- **Add text** and **Add links** remain real PDF annotation objects; links are restricted to external
  `https`/`http`/`mailto`/`tel` addresses.

### Limits of the new editing tools

- Text editing replaces one text run at a time, left-to-right in the original box. It does not reflow
  paragraphs, match the original font, or preserve a text layer on the edited page (that page becomes an
  image, so it is no longer searchable/selectable until OCR is run again). Other pages keep their text
  layer. Links, form fields and other interactive objects on the rebuilt page are flattened along with it.
- If a page has annotations (including annotations from another tool), apply/remove them first; rebuilding
  a page replaces its annotation objects. PDFCut blocks the edit and explains this instead of deleting them.
- Both page-rebuild operations are destructive inside the document: they cannot be undone after the worker
  returns, so keep a copy of the original. Image replacement fits the chosen image into the drawn box; it is
  not a general image-object editor and does not extract the original image.
- Watermark removal remains out of scope.

## 2. Identity and version

| Field | Value |
|-------|-------|
| Product ID | `9MTH3JPXKRT7` (unchanged) |
| Package/Identity name | `NAHER.PDFCut` (unchanged) |
| Publisher | `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D` / `NAHER` (unchanged) |
| `package.json` version | `2.1.0` |
| AppX version | `2.1.0.0` |
| Architecture | x64 |
| OS bounds | `MinVersion="10.0.17763.0"`, `MaxVersionTested="10.0.26100.0"` |
| Capabilities | `runFullTrust` only |

`scripts/verify-appx.mjs` derives the expected AppX version from `package.json`, so the `2.1.0` →
`2.1.0.0` mapping is checked automatically.

## 3. Local gates (2026-12-07)

| Gate | Result |
|------|--------|
| `npm run typecheck` | PASS (strict TypeScript) |
| `npm run lint` | PASS, 0 errors (16 pre-existing React hook warnings) |
| `npm test` | PASS, 358 tests / 17 files |
| `npm run build` | PASS — startup `index.html` + `assets/index-*.js` = **587 kB raw / 183 kB gzip**; all renderer assets 2,716 kB / 940 kB gzip |
| `npm run build:electron` | PASS, `dist-electron/cli.cjs` 1,005.3 kB |
| `npm run check:budget` | PASS, startup 587/900 kB raw and 183/320 kB gzip; renderer 2,716/3,600 kB raw, 940/1,250 kB gzip; CLI 1,005/1,600 kB |
| CI run [51394939818](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51394939818) | PASS — typecheck, lint, 358 tests, Node entry-point checks, build, Electron CLI, budget |
| Windows run [51395209626](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51395209626) | PASS — NSIS + APPX, `verify-appx` (`2.1.0.0`), packaged smoke test (painted page, shared worker ping, 19/19 tools) |
| `npm audit --omit=dev` | 1 high — `pdfjs-dist` 5.6.205, mitigated but **not fixed** (same acceptance as 2.0) |

### Startup and responsiveness

The 2.1 build no longer ships as one inlined HTML file. Vite emits a small startup bundle plus lazy-tool
chunks, PDF.js loads its own worker file, and the operations worker is created once and reused (with idle
retirement) instead of once per job.

| Measurement | Before (2.1 initial candidate) | After (this build) |
|-------------|-------------------------------|--------------------|
| Startup bytes | 2,779 kB raw / 946.5 kB gzip | **587 kB raw / 183 kB gzip** (≈79 % less) |
| First page render | uncapped device-pixel-ratio canvas | dpr capped at 1.25/2 with 3M/8M pixel budgets |
| Operations worker | new worker per job | shared worker, warm-up on idle, reused across jobs |

Windows run [51395209626](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51395209626) measured
the packaged app on a real Windows runner with a generated one-page PDF:

- `readyMs=339`, `fcpMs=392`, `loadMs=338` — the Diagnostics “startup under 2,000 ms” target is met with a
  wide margin.
- `painted=264` — the viewer canvas actually contains rendered page pixels, not just a mounted shell.
- `worker=2` — the shared background worker answered a real ping after the viewer's annotation read.
- `tools=19/19` — every lazy tool route was visited and rendered its heading, so no code-split chunk is
  missing from the package.
- The shared operations worker answered a real ping, proving the separately emitted worker file loads and
  responds in the packaged app.

The smoke test runs after the NSIS build (`.github/workflows/build-windows.yml`) and uploads
`PDFCut-Smoke-Test` evidence. These numbers come from the GitHub Windows runner, not from the Windows 10
1809 (W1) gate device; W1 remains pending.

## 4. Windows package and runtime gates

The Windows workflow (`.github/workflows/build-windows.yml`) built **NSIS + APPX** for `2.1.0`, ran
`verify-appx`, ran the packaged smoke test, and uploaded the `PDFCut-Microsoft-Store`
(175,553,334-byte archive) and `PDFCut-Windows-Installer` (130,708,671-byte archive) artifacts.

- Windows run: [51395209626](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/51395209626) — **PASS**
- Manifest: `NAHER.PDFCut`, x64, `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D`, `2.1.0.0`,
  `Windows.Desktop` 17763–26100, `runFullTrust` only, **50** tile assets
- APPX size: **167.6 MB** (below the Store 25 GB limit)
- Smoke test: generated PDF opened, viewer painted (`painted=264`), shared worker answered (`worker=2`), 19/19 tool screens rendered
- Expected file names: `PDFCut-2.1.0.appx` and `PDFCut-Setup-2.1.0.exe`

**W1 — Windows 10 1809 is a hard gate before submission.** The 2.1 delta must be added to the existing
Windows checklist:

1. Open a JPG and a PNG in Convert → Images → PDF; reorder three images, remove one, sort by name, create the
   PDF, and confirm page order.
2. Convert an HTML file and a TXT file in Convert → HTML/TXT/Office → PDF.
3. In Annotate, edit a word on a text page, apply & save, reopen the result and confirm the old text is gone
   from the text layer and the replacement is visible. Run OCR on the edited page and confirm search works.
4. Replace an image on a page, apply & save, and confirm the original image is no longer in the file.
5. Edit an existing text annotation, change a link URL and replace a stamp image; apply & save and reopen.
6. Repeat the original 2.0 smoke run (every tool once) and the W1 install/launch/shutdown checks from
   [WINDOWS-TEST-CHECKLIST-2.0.md](WINDOWS-TEST-CHECKLIST-2.0.md). The 2.1 build uses the same Electron
   45.7.0 runtime and the same OS bounds, so the runtime matrix is unchanged.

## 5. Submission steps (manual)

1. Build and verify the APPX from the merged 2.1 branch; confirm `verify-appx` reports `2.1.0.0`.
2. Run the 2.1 delta and W1 checks on real Windows hardware. **Do not mark them passed without results.**
3. Upload the verified `.appx` in Partner Center for Product ID `9MTH3JPXKRT7`.
4. Submit for certification manually after the package and listing copy are confirmed.
5. Keep 1.0.1 untouched; 2.1 is a new version, never a replacement of the published package.

No workflow, script or agent performs steps 3–4.

## 6. Store listing copy (draft)

> **What’s new in 2.1**
>
> • Convert JPG, PNG and multiple images to PDF, in the order you choose.
> • Turn HTML and text files into PDFs, alongside Word, Excel, PowerPoint and Markdown.
> • Edit text and replace images inside an existing PDF, and edit the text, links and stamps you added.
> • Still fully offline: no accounts, uploads, ads or watermarks.
