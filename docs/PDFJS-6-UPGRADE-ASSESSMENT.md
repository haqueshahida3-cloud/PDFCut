# PDF.js 6.x upgrade assessment — future PDFCut 2.0.1

**Status: assessment only. No dependency or source file was changed.**
PDFCut 2.0.0 ships with `pdfjs-dist` **5.6.205** and a documented, temporarily accepted mitigation.
The vulnerability is **not fixed** by that mitigation.

---

## 1. Why upgrade

`npm audit --omit=dev` reports:

| Advisory | Severity | Package | Affected | Fixed |
|---|---|---|---|---|
| GHSA-hq66-cqwq-w95j | High | `pdfjs-dist` | `>= 5.6.83, < 6.2.108` | **6.2.108** |

The advisory describes arbitrary JavaScript execution when PDF.js loads a malicious PDF with PDF
scripting enabled and no blocking CSP. PDFCut's current integration does not expose that path:

- no `PDFScriptingManager` is created anywhere in `src/`;
- pages are rendered through the core API (`page.render`) and text is read through `getTextContent`;
- `openPdf` sets `isEvalSupported: false`;
- the app CSP does not allow `unsafe-eval`;
- the renderer is sandboxed with context isolation.

That is why 2.0.0 may ship with the risk accepted temporarily. It is **not** a fix: the vulnerable code
is still in the bundle, and `npm audit` will continue to report it. A PDF.js upgrade is the only way to
clear the advisory.

**Recommended target: `pdfjs-dist` `6.5.438`** (latest 6.x at assessment time). The minimum patched
release is `6.2.108`; pinning the newest 6.x is preferable because 6.x has continued rendering and
annotation fixes.

---

## 2. Scope of a 6.x upgrade

PDF.js 6.0 is a major release. Its published `[api-major]` changes are:

1. minimum supported browsers and removal of no-longer-needed polyfills;
2. `getDocument` can no longer be called without a parameter object;
3. **`PDFDocumentProxy.prototype.destroy()` was removed.**

There are no further `[api-major]` changes in 6.1–6.5. The `[api-minor]` changes (text-layer layout,
canvas drawing offload, ImageDecoder, XFA helper) do not change the APIs PDFCut calls.

### 2.1 Required source change: document destruction

PDFCut calls `doc.destroy()` in **15 places**:

| File | Calls |
|---|---|
| `src/lib/analyzer.ts` | 1 |
| `src/lib/pdf/raster-core.ts` | 3 |
| `src/lib/convert/extract.ts` | 1 |
| `src/lib/convert/index.ts` | 1 |
| `src/tools/Compress.tsx` | 2 |
| `src/tools/Convert.tsx` | 2 |
| `src/tools/Diagnostics.tsx` | 1 |
| `src/tools/Merge.tsx` | 1 |
| `src/tools/Ocr.tsx` | 1 |
| `src/tools/PageEditor.tsx` | 1 |
| `src/tools/Split.tsx` | 1 |

Replacement: `doc.loadingTask.destroy()` (the loading task still exposes `destroy(): Promise<void>`).
The cleanest migration is one helper in `src/lib/pdfjs.ts`:

```ts
export function closePdf(doc: PdfDoc): Promise<void> {
  return doc.loadingTask.destroy();
}
```

and replacing every `doc.destroy()` with `closePdf(doc)`. This keeps call sites readable and makes a
future API change a one-line edit.

### 2.2 Required asset change: ICC profiles

PDF.js 6 ships a new `iccs/` directory and a new `iccUrl` document option:

```ts
iccUrl: `${assets}iccs/`
```

Migration steps:

- copy `pdfjs-dist/iccs` to `public/pdfjs/iccs` in `scripts/prepare-assets.mjs`;
- pass `iccUrl` in `openPdf` alongside `cMapUrl`, `standardFontDataUrl` and `wasmUrl`;
- extend `verify-appx` so the package must contain `dist/pdfjs/iccs/` (the current check only covers
  `pdf.worker.min.mjs` and the OCR worker);
- add a colour-management smoke case (CMYK/ICC-tagged PDF) to the real-file checks.

Without this, 6.x may fall back on different colour handling for ICC/CMYK documents.

### 2.3 Already compatible

| API / behaviour | Current code | 6.x status |
|---|---|---|
| `getDocument({ ... })` | object argument | required and already used |
| `getPageIndex(ref)` | `await`ed | already asynchronous |
| `page.render({ canvasContext, canvas, viewport, annotationMode })` | `canvas` passed in both branches | present |
| `PDFWorker.create({ port })` | used for worker-in-worker parsing | still present |
| `GlobalWorkerOptions.workerSrc` | custom `public/pdfjs/worker-entry.mjs` | unchanged |
| `useWorkerFetch` | explicitly set | still present |
| `wasmUrl` | passed | still present |
| ESM package | `main` is `build/pdf.mjs` already in 5.6 | unchanged |
| Node engine | `>=22.13` in 6.x | CI Node 22 and local 22.22 satisfy it |

### 2.4 Browser / WebView floor

PDF.js 6 raises its minimum browser support as part of the 6.0 polyfill cleanup. Electron 45
(Chromium 156) is comfortably above it. The browser and Android/Capacitor builds are not part of the
2.0 Store release, but they still exist in the repository: if 2.0.1 is offered there too, re-run the
Android build and test the Capacitor WebView on the oldest supported Android version.

### 2.5 Bundle budget

Current 2.0.0 bundle: **2,767.48 kB raw / 943.87 kB gzip** against limits of **3,400 / 1,150**
(≈ 632 kB raw and 206 kB gzip headroom). PDF.js 6 may change bundle size in either direction. Measure
before and after with `npm run build && npm run check:budget`; do not assume the headroom is enough.

---

## 3. Migration and test plan for 2.0.1

1. Create a 2.0.1 branch; pin `pdfjs-dist` **6.5.438** exactly.
2. Regenerate the lockfile; confirm the engine warning is the only Node-related change.
3. Apply the `closePdf` helper and replace all 15 `destroy()` call sites.
4. Copy `iccs/` and pass `iccUrl`; update `verify-appx` and `prepare-assets` comments.
5. Run the full gates: typecheck, lint, 353 tests, production build, Electron CLI build, budget.
6. Run real-file checks: 100+ page text PDF, scanned PDF, CMYK/ICC PDF, rotated pages, form PDF,
   annotated PDF, encrypted PDF, JPEG 2000/JBIG2 scans, CJK text.
7. Re-run conversion round-trips (all six export and six import formats) and the annotation suite.
8. Build NSIS + APPX on Windows CI; verify `2.0.1.0`, identity, assets (including `iccs/`) and contents.
9. Run the Windows matrix, **including W1 (Windows 10 1809)** before Store submission.
10. Publish 2.0.1 as a Store update; do not rebuild or overwrite 2.0.0 or 1.0.1.

Estimated engineering work: small (one helper + asset wiring), but the regression surface is the whole
PDF engine. Plan one focused day plus the normal Windows verification, not a same-day hotfix.

---

## 4. Risks

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| A missed `doc.destroy()` call leaks a worker during long sessions | Medium / Medium | TypeScript catches it immediately (method removed); grep the tree and run the 353 tests |
| ICC/CMYK pages render with changed colours | Medium / Medium | Copy `iccs/`, pass `iccUrl`, add a colour-tagged real-file test |
| Rendering/annotation regression in a 6.x minor | Low / High | Pin exact version, run the full corpus and annotation tests, keep 2.0.0 artifacts |
| Worker-in-worker or asset fetch breaks again | Low / High | Exercised by compression/find-replace/OCR e2e and the real-file checks |
| Bundle exceeds the 1,150 kB gzip budget | Low / Medium | Measure; raise the budget only with explicit approval |
| Android WebView below PDF.js 6's floor | Low / Medium | Android is outside 2.0; test before shipping a browser/Android build |

---

## 5. Recommendation

- **Ship 2.0.0** with the current mitigation, documented as **risk accepted, not fixed** (publisher
  decision, 2026-12-07).
- **Open a separate 2.0.1 PR** for `pdfjs-dist` 6.5.438 using the plan above. Do not bundle it into
  2.0.0: it changes the core PDF engine and would invalidate the Windows package already verified in
  run 48516235366.
- Keep `npm audit` in the release checklist so the open advisory cannot be forgotten.

Approval needed: 2.0.1 scope and target release date.
