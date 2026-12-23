# PDFCut 2.0 — project audit and implementation plan

Audit date: 2026-12-07 · Baseline version: **1.0.1** (`AppxManifest 1.0.1.0`) · Branch: `arena/3f42ba18-pdfcut`
No code was changed by the audit itself; this document records what exists, what is missing and how 2.0 is built.

> **Status update:** Phases 1–3 are implemented and merged. This document is the historical plan; current
> release status, Windows gates and package verification are in [RELEASE-2.0.md](RELEASE-2.0.md) and
> [RELEASE-AUDIT-2.0.md](RELEASE-AUDIT-2.0.md).

## 1. Verified baseline

| Gate | Result |
|------|--------|
| `npm run typecheck` | passes (strict) |
| `npm run lint` | 0 errors, 15 warnings (pre-existing React-Compiler hook rules) |
| `npm test` (Vitest) | 271 tests / 12 files |
| `npm run build` | `dist/index.html` ≈ 2,658 kB raw, 908 kB gzip (single file) |
| `npm run build:electron` | `dist-electron/cli.cjs` 1,005 kB, `cli-main.cjs` 227 B |
| Playwright e2e | 15 flows in 3 specs (not wired into CI) |
| Windows packaging | NSIS + APPX; `scripts/verify-appx.mjs` guards identity, version, tiles and asar content |

## 2. Existing features (19 tools)

`home`, `viewer`, `split`, `merge`, `pages`, `compress`, `convert`, `ocr`, `extract`, `compare`, `annotate`,
`replace`, `forms`, `stamp`, `security`, `batch`, `automation`, `settings`, `diagnostics` — plus the `pdfcut` CLI,
the Capacitor Android build and the Next.js website.

Engine surface: `src/lib/pdf/ops.ts` (21 exported operations), `raster-core.ts` (compress / redact / replace),
`analyze.ts`, `forms.ts`, `qpdf.ts` (AES-256, repair, linearize) and `workers/pdf.worker.ts`
(15 worker operations). All heavy work runs off the UI thread through `store/jobs.ts`.

## 3. Architecture

```
tools/*.tsx  → components/Page.tsx + ui.tsx     one screen per tool, lazy loaded from tools/registry.ts
store/*      → Zustand (app, settings, history, jobs) + persist + IndexedDB recent bytes
workers/     → pdf.worker.ts dispatcher → lib/pdf/*  (pdf-lib, qpdf WASM, pdf.js rasterization)
electron/    → contextIsolation ✔ nodeIntegration ✘ sandbox ✔ app:// protocol, deny-all permissions,
               5 allowlisted IPC channels, tray, CLI bridge
```

Packaging uses an explicit asar allowlist (`dist/`, `dist-electron/`, `electron/`, `package.json`);
`node_modules` are **not** shipped, so every new feature must be bundled by Vite.

## 4. Gaps against the 2.0 brief

Conversion: PDF→JPG/PNG/TXT ✔, images→PDF ✔, TXT→PDF ✔, PDF→HTML partial (text only);
PDF→DOCX/XLSX/PPTX/SVG/EPUB ✔ (P1); Word/Excel/PowerPoint/HTML→PDF ✔ (P2, also Markdown and text).

Editor: add text, highlight, ink, watermark, page numbers, header/footer, Bates, AcroForm create/fill ✔;
underline, strikethrough, links, arrows/shapes beyond rectangles, image stamps, comments as real annotations,
image insert/replace, text-run editing and authorized watermark removal ✘. Current annotations are flattened
into the content stream, so a new opt-in annotation-object layer is required for editable comment features.

Dashboard: tool grid, pinned tools, recents, drop zone ✔; welcome hero, quick actions, file information,
processing-history and storage widgets, help & support and **About (version)** ✘.

## 5. Decisions taken for 2.0

| Decision | Choice |
|----------|--------|
| New runtime dependencies | **None.** OOXML/EPUB writers are hand-written on top of the existing `jszip`. |
| Conversion fidelity | Text and structure (headings, paragraphs, lists, tables, page order). No layout cloning, no cloud. |
| Delivery | One PR per phase, reset to `origin/main` first, merge only after every gate is green. |
| Identity | Product ID `9MTH3JPXKRT7`, `NAHER.PDFCut`, publisher CN and `NAHER` never change. Version moves to 2.0.0 in Phase 6. |
| Release target | **Windows 10/11 x64 only**, Microsoft Store (APPX) plus an NSIS installer. No Android/Linux/macOS 2.0 releases. See [RELEASE-2.0.md](RELEASE-2.0.md). |
| Store submission | Manual, in Partner Center. No workflow or agent uploads anything. 1.0.1 stays published; 2.0.0.0 is a separate update. |

## 6. Phases

| Phase | Scope | State |
|-------|-------|-------|
| P0 | Audit doc, CI workflow (typecheck/lint/test/build), bundle budget check | done |
| P1 | Convert: PDF → DOCX, XLSX, PPTX, EPUB, SVG, rich HTML (hand-written writers) | done |
| P2 | Convert: DOCX/XLSX/PPTX/HTML → PDF readers (plus Markdown and text) | done |
| P3 | Editor: underline, strikethrough, links, arrows/shapes, image stamps, real comments | planned |
| P4 | Editor: image insert/replace, text-run edit, authorized watermark removal | planned |
| P5 | Dashboard 2.0: hero, quick actions, file info, history, storage, help, about | planned |
| P6 | Hardening, 4 GB RAM pass, docs, version 2.0.0, APPX rebuild + verification | planned |

## 7. Standing risks

1. **Bundle and RAM** — this audit measured the 2.0 single-file build (everything inlined). **Superseded in 2.1:** the build is code-split, startup is a small HTML + JS pair, and the budget gate now enforces both startup and total renderer budgets.
2. **Fidelity expectations** — exports are text/structure level and say so in the UI.
3. **Annotation semantics** — new features add real PDF annotation objects; the flatten path stays untouched.
4. **Watermark removal** — only PDFCut-authored watermarks or user-confirmed layers, with preview and a history entry.
5. **i18n** — 210 locale files; new UI strings fall back to English (`fallbackLng`), never break locale tests.
