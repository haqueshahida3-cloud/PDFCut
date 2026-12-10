# PDFCut 2.0 — release-readiness audit (Phases 0–3)

Date: **2026-12-10** · Audited commit: `origin/main` **`b644ed4`** · Package version in the repo: **1.0.1**
Scope: everything currently merged (Phases 0–3). **No version, packaging or release file was changed by this audit.**
Phase 4 was not started and no Phase 4 code exists.

## Verdict

**No code or packaging blocker was found for a 2.0 Store update.** All Phase 0–3 work is merged, all automated
gates were green, identity values are correct, and the Windows workflow builds and verifies both NSIS and APPX.

### Implementation status (release-preparation PR)

| Finding | Decision | Status |
|---|---|---|
| B1 — version still 1.0.1 | Approved | **Fixed**: `package.json` 2.0.0 → AppX 2.0.0.0 |
| H2 — Electron 41.7.1 is EOL | Approved upgrade | **Fixed**: exactly `45.7.0` (Chromium 156, Node 24.22) |
| M2 — default OS bounds 10.0.14316.0 | Approved 1809 / 24H2 | **Fixed**: `10.0.17763.0` / `10.0.26100.0`, both set |
| M7 — `verify-appx` did not check bounds/capabilities | Approved | **Fixed**: checks device family, OS bounds, x64, `runFullTrust` only |
| B2 — no real Windows install/upgrade test | Pending | **Open** — package builds and verifies (run `48516235366`), runtime W1 is a hard gate |
| B3 — no Store screenshots | Pending | **Open** |
| B4 — 1.0.1 state in Partner Center unverifiable here | Pending | **Open** |
| H1 / H3 / H4 / M1 / M3–M6, M8–M10 | Unchanged | See findings below; none blocks the Store build |

**Still required before submission:** W1 Windows 10 1809 runtime test, the rest of the Windows matrix,
Store screenshots and the manual Partner Center checklist. Nothing is uploaded automatically.

---

## 1. Merge verification — Phases 0–3 are in `main`

| Phase | Feature commit | Merge commit / PR | Merged | Evidence |
|---|---|---|---|---|
| P0 | `30b156e` chore(2.0): audit, CI gate and bundle budget | `313714e` (PR #10) | 2026-12-10 07:55 | in `origin/main` history |
| P1 | `6154a14` PDF → DOCX/XLSX/PPTX/EPUB/SVG/HTML | `313714e` (PR #10) | 2026-12-10 07:55 | in `origin/main` history |
| P2 | `fe3e105` Word/Excel/PowerPoint/HTML/Markdown/text → PDF | `1044cdc` (PR #11) | 2026-12-10 08:24 | in `origin/main` history |
| P3 | `1a8c4d0` real, editable PDF annotations | `b644ed4` (PR #12) | 2026-12-10 09:01 | in `origin/main` history |

`git rev-list --count origin/main..HEAD` = 0; the working branch contains exactly the merged content.
No files were deleted between 1.0.1 (`d403f07`) and `main`; no dependency was added or removed.

### Change footprint since 1.0.1

| Metric | Value |
|---|---|
| Files changed | 39 (+7,442 / −97) |
| Deleted files | 0 |
| Runtime/dev dependency changes | **none** (only the `check:budget` npm script was added) |
| New tools | 0 (both new conversion directions live in the existing Convert tool) |
| Existing tools altered | Annotate (P3), Convert (P1/P2), Viewer (P3), shared `PdfCanvas` |

---

## 2. Quality gates — current status

| Gate | Result |
|---|---|
| `npm run typecheck` | **pass** (strict) |
| `npm run lint` | **0 errors / 15 warnings** (all pre-existing React Compiler hook rules) |
| `npm test` | **353 tests / 16 files pass** |
| `npm run build` | **pass** — `dist/index.html` 2,767.48 kB raw, 943.87 kB gzip |
| `npm run build:electron` | **pass** — `dist-electron/cli.cjs` 1,005 kB |
| `npm run check:budget` | **PASS** — 2703 / 3400 kB raw, 920 / 1150 kB gzip, 1005 / 1600 kB CLI |
| CI on `main` | run `48510368106` **success** |
| Windows build on `main` | run `48510368160` **success**, every step incl. “Verify Microsoft Store package contents” |
| Android build on `main` | run `48510368078` **success** (not a 2.0 release gate) |

Playwright e2e: 15 flows in 3 specs exist (`e2e/`), but **no workflow runs them**, and there is **no Annotate or conversion flow**. They were not run for this audit (no Chromium/Xvfb in the sandbox).

---

## 3. Feature status

### Delivered and covered (P0–P3)

- **Conversions, both directions** — PDF→DOCX/XLSX/PPTX/EPUB/SVG/rich HTML and DOCX/XLSX/PPTX/HTML/Markdown/text→PDF. 32 import tests + format/model tests; hand-written writers on the existing `jszip`; no new dependency.
- **Real annotations** — highlight, underline, strikethrough, rectangle, ellipse, line, arrow, ink, free text, comment, external link, PNG/JPEG signature and stamp. 25 tests; output additionally rendered and checked with PyMuPDF.
- **Preservation rules** — annotations append to `/Annots`; PDFCut objects carry a private `/PDFCut 2` marker; third-party annotations are never replaced or deleted; flatten is opt-in and off by default; redaction refuses to silently drop third-party annotations on rebuilt pages.
- **Viewer** — annotation appearances rendered read-only by pdf.js; links outlined. No edit controls.
- **Existing 1.x tools** — split, merge, pages, compress, OCR, extract, compare, replace, forms, stamp, security, batch, automation, settings, diagnostics and the CLI are unchanged except the additions above.

### Not delivered (deliberately paused)

| Phase | Scope | State |
|---|---|---|
| P4 | image insert/replace, text-run editing, authorized watermark removal | **paused by your decision; no code** |
| P5 | Dashboard 2.0 (hero, quick actions, file info, history, storage, help, about) | not started |
| P6 | hardening, 4 GB pass, final docs, version bump, final APPX verification | **replaced for now by this release plan** |

Releasing now means 2.0 ships the 19 existing tools + P1–P3, **not** P4/P5. Release notes and Store copy must not promise P4/P5 features.

---

## 4. Findings

### Blockers before anything is uploaded

| # | Finding | Evidence | Action |
|---|---|---|---|
| B1 | **Version is still 1.0.1**, so the package is `1.0.1.0` and the Store would reject it as an update to the published 1.0.1 | `package.json`, `package-lock.json`; Windows artifact built from `main` | Bump to `2.0.0` **only after your approval**, rebuild |
| B2 | **No real Windows install/sideload/upgrade test** has been run for this build | Sandbox is Linux; CI only builds packages | Test on Windows 10 22H2 + Windows 11 VMs (§8) |
| B3 | **No Store listing screenshots** exist in the repo | `find` for screenshot assets → none; Partner Center requires 1–10 desktop screenshots ≥1366×768 | Capture on Windows during testing |
| B4 | **1.0.1 state in Partner Center is not visible to the agent** | No Partner Center access by design | You confirm 1.0.1 remains untouched before and after the 2.0 submission |

### High

| # | Finding | Detail | Proposed action |
|---|---|---|---|
| H1 | **P3 UI has no automated browser test** | 25 engine tests cover the annotation objects, but no e2e test drives the Annotate screen; the sandbox has no browser to run one | Manual smoke on Windows (§7); optionally add an Annotate e2e later (separate approval) |
| H2 | **Electron 41.7.1 is out of security support** | Electron 41 shipped 2026-03-10, support ended 2026-08-25; Electron supports only the latest three stable majors ([timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)), and the current npm line is 45.6.2. **1.0.1 uses the same version**, so this is pre-existing, not a regression | Decide: ship on 41.7.1 as 1.0.1 does, or upgrade (dependency change + full re-test) before release |
| H3 | **e2e suite is not a CI gate** | No `test:e2e` step in any workflow; the docs’ “15 passing e2e” is stale relative to P3 | Treat manual smoke as mandatory; wiring e2e into CI is a follow-up |
| H4 | **Offline scope is English-only for OCR** | `eng.traineddata.gz` is bundled; the other 22 languages download once from jsDelivr, allowed by CSP and disclosed in the privacy policy | Test offline with English; use certification notes to explain the optional download |

### Medium

| # | Finding |
|---|---|
| M1 | The Windows workflow builds, packages and verifies, but does not run typecheck/lint/unit tests (the Linux CI does on PR/main). A failing test would not stop a Windows artifact. |
| M2 | AppX `MinVersion`/`MaxVersionTested` fall back to electron-builder’s default **10.0.14316.0** (Windows 10 1607). Recommend explicitly declaring a supported floor (e.g. 10.0.17763 or 10.0.19041) and a tested Windows 11 build (e.g. 10.0.22631/10.0.26100). This is a packaging-file change and needs your approval. |
| M3 | The NSIS installer is **unsigned** → SmartScreen warning on first run. The Store package is signed by Microsoft during certification; no certificate is configured. |
| M4 | NSIS and Store builds share `appId`/identity and version. Installing both on one PC can collide (same app data/AUMID); install/upgrade tests must use separate clean VMs or remove one first. |
| M5 | No Windows **file association** is registered, so double-clicking a PDF does not open PDFCut. Not a regression and not required for certification, but it is a visible gap for a PDF app. |
| M6 | 4 GB RAM / 100+ page / OCR performance has not been measured on Windows. |
| M7 | `verify-appx` checks identity, version, tile assets and asar payload but **not** capabilities, languages or OS version bounds. Manual manifest review is in the checklist; adding checks is a later hardening item. |
| M8 | Redaction rebuilds pages and therefore drops form widgets on those pages (pre-existing behaviour; PDFCut already blocks third-party annotations on rebuilt pages). |
| M9 | Windows artifacts expire **2027-03-10**; download and archive the exact submission package. |
| M10 | `docs/AUDIT-2.0.md` still lists P3 as “planned”; no CHANGELOG/release-notes file exists. Docs need a release-prep update (after approval). |

### Low / informational

- Privacy policy file exists (`PRIVACY.md`, `privacy-policy.html`, website route `/legal/privacy/`) with a public URL and contact; the live URL must be confirmed in a browser.
- `appx.languages` is not declared; the UI has 210 configured languages (209 `public/locales/*.json`, English is the source language) but the package manifest advertises one resource language. Store listing languages are entered manually. Docs/STATUS says “210 locale files”; that count is stale.
- Package sizes: NSIS 115 532 527 B (110.2 MiB), APPX 160 036 457 B (152.6 MiB). The Store package limit is 25 GB ([app package requirements](https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/app-package-requirements)), so size is not a risk.
- No telemetry/analytics/crash upload found; CSP allows only self/app/blob/data, local ws and `cdn.jsdelivr.net` for optional OCR models.
- `README.md` still documents the 1.x Linux/Android pipeline; it is not the Store listing, but should gain a 2.0 Windows section eventually.

---

## 5. Microsoft Store identity — verified values

| Field | Source | Value | Verified by |
|---|---|---|---|
| Product ID | Partner Center (not in package) | `9MTH3JPXKRT7` | You / Store listing |
| Package identity name | `electron-builder.yml` → `appx.identityName` | `NAHER.PDFCut` | `verify-appx` on Windows CI |
| `appId` | `electron-builder.yml` | `NAHER.PDFCut` | config |
| Publisher CN | `appx.publisher` | `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D` | `verify-appx` exact match |
| Publisher display name | `appx.publisherDisplayName` | `NAHER` | `verify-appx` |
| Display name | `appx.displayName` | `PDFCut` | `verify-appx` |
| Architecture | workflow / config | x64 only | config + CI |
| Version | `package.json` | currently `1.0.1` → package `1.0.1.0` | `verify-appx` |
| Artifact name | `appx.artifactName` | `PDFCut-${version}.appx` | config |

The Windows CI step “Verify Microsoft Store package contents” passed on the post-P3 `main` run, which means the generated manifest matched every identity value above and the version rule (`<package.json>.0`).
The artifact itself could not be re-downloaded in this sandbox (GitHub’s artifact storage is outside the allowed network); re-verify it on Windows before upload.

### APPX contents / manifest audit

- 50 tile assets in `build/appx/` (StoreLogo 50–200, Square44 44 plus targetsize 16–256 incl. unplated variants, Square150 150–600, Wide310×150, SmallTile 71–284, LargeTile 310–1240, Splash 620×300); all base and scale sizes match, largest file 159 784 B (WACK limit 200 kB).
- `build/icon.ico` contains 16, 24, 32, 48, 64, 128 and 256 px images.
- Capabilities: **only `runFullTrust`** (electron-builder always adds it; nothing else is configured). No `internetClient`, microphone, webcam, location or broad file-system capability.
- Payload: `app/PDFCut.exe`, `app/resources/app.asar` with `dist/`, `electron/main.cjs`, `preload.cjs`, `dist-electron/cli.cjs`, `package.json`, pdf.js worker, OCR worker; no `node_modules`, no `src/`, `website/`, `android/` or `e2e/`.
- No `SampleAppx` placeholder files or references.
- `MinVersion`/`MaxVersionTested`: **10.0.14316.0** (default; see M2).
- No `fileAssociations`, no startup task, no background service.

---

## 6. Windows 10 / 11 compatibility

| Item | Status |
|---|---|
| Electron runtime | 41.7.1 — Electron documents **Windows 10 and up**, x64; same runtime as the published 1.0.1 |
| OS floor in package | manifest says 10.0.14316.0. Electron only documents “Windows 10 and up”; the real floor has not been tested, so declare a supported build explicitly (M2) |
| Windows 11 | no OS-specific API used; custom frameless window with own title bar (Snap Layouts hover is a manual check) |
| High DPI / multi-monitor | icon set includes all scales; runtime DPI behaviour untested on Windows |
| ARM64 | not packaged (x64 only) — matches the Store listing requirement |
| Windows 10 end of support | Microsoft ended mainstream support 2025-10-14; you still want Win10 22H2 as a supported target, so it must be in the test matrix |

**Required test matrix (not yet executed):** Windows 10 22H2 x64 and Windows 11 23H2/24H2 x64, each clean VM, 100 % and 150 % scaling, 4 GB RAM on the Win10 VM.

---

## 7. Required manual smoke run (Windows)

1. Install NSIS build; launch; open PDF by drag-and-drop and via Open dialog; save to Desktop, Downloads, OneDrive and a long path.
2. Viewer: tabs, continuous/two-page, search, print, reading modes, links overlay, restored workspace.
3. Split, merge, page editor, compress, OCR (English offline; one downloaded language online), extract, compare.
4. **Annotate (new):** place each tool; set author; add a comment; add a link and click it in Edge/Acrobat; add a signature and an image stamp; save; reopen in Acrobat/Edge and verify the objects are editable; flatten and verify the marks are burned in while comments/links survive; delete a saved annotation and verify it disappears.
5. Redaction on a normal page and on a page carrying a third-party annotation (must stop with the explanation, not delete).
6. Replace text, forms create/fill/flatten, watermark/page numbers, security (AES-256), repair, batch, automation, diagnostics.
7. Convert both directions; open the outputs in Word/Excel/PowerPoint/EPUB reader/browser.
8. Offline run with the network adapter disabled (English OCR, viewer, convert, annotate, save).
9. Uninstall NSIS; verify no startup entries or services remain (user documents are kept).
10. Repeat launch/save tests with the Store package installed through the Store or a signed/sideloaded package.

---

## 8. Version update — executed in the release-preparation PR

```bash
npm version 2.0.0 --no-git-tag-version
```

Applied: root `version` in `package.json` and `package-lock.json` is `2.0.0`; the AppX manifest derives
`2.0.0.0`; `verify-appx` requires exactly that. Artifacts are `PDFCut-Setup-2.0.0.exe` and
`PDFCut-2.0.0.appx`. The approved `appx.minVersion`/`maxVersionTested` values (M2) are applied as well.

---

## 9. Proposed release notes (draft)

### Microsoft Store — “What’s new” (short)

> PDFCut 2.0 is a free, offline PDF toolkit for Windows 10 and 11. This update adds real, editable PDF annotations — highlight, underline, strikethrough, shapes, arrows, ink, text, comments, links, signatures and image stamps — that other PDF apps can open and edit. You can still flatten them into the page when you want a permanent copy. PDFCut now also converts both ways: PDF to Word, Excel, PowerPoint, EPUB, SVG and HTML, and Word, Excel, PowerPoint, HTML, Markdown and text back to PDF. Everything runs on your PC: no account, no uploads, no ads, no watermark. English OCR works fully offline; other OCR languages are downloaded once when selected.

### GitHub release — longer

- **Annotations:** real PDF objects, editable in Acrobat/Edge/Preview; optional flattening; third-party annotations preserved; links to external URLs; PNG/JPEG signature and image stamps.
- **Conversions:** PDF → DOCX, XLSX, PPTX, EPUB, SVG, rich HTML; DOCX, XLSX, PPTX, HTML, Markdown, text → PDF. Text-and-structure fidelity, written locally.
- **Unchanged:** all 1.x tools, offline processing, no new runtime dependencies, same Store identity.
- **Known limits:** conversion preserves text and structure, not exact layout; annotation links are external only; non-English OCR models download from jsDelivr on first use; phase 4 (image/text editing and watermark removal) is not part of this release.

---

## 10. Microsoft Store submission checklist (manual)

**Before upload**

- [ ] Approve this audit and the version bump.
- [ ] Confirm in Partner Center that 1.0.1 is the current published package and will not be modified.
- [ ] `npm version 2.0.0 --no-git-tag-version`; gates green; merge one release PR to `main`.
- [ ] Windows workflow produces `PDFCut-2.0.0.appx`; download and archive it with its SHA-256.
- [ ] Expand the APPX and run `node scripts/verify-appx.mjs <folder>`; confirm `2.0.0.0` and identity values.
- [ ] Manually confirm capabilities = `runFullTrust` only and the OS version bounds.
- [ ] Complete the Windows smoke run (§7), including Acrobat/Edge annotation editing and offline mode.
- [ ] Confirm the privacy policy URL is live and matches `PRIVACY.md`.
- [ ] Capture 5–8 screenshots (≥1366×768) without personal data.
- [ ] Prepare Store copy: short description, full description, features, category (Productivity), system requirements, support contact, copyright.

**In Partner Center (you, not an agent)**

- [ ] Product **9MTH3JPXKRT7** → new submission.
- [ ] Upload `PDFCut-2.0.0.appx` (x64). Do not upload the 1.0.1 package.
- [ ] Pricing: free; markets: your choice; age rating questionnaire (IARC).
- [ ] Paste description, screenshots, privacy policy URL, support URL.
- [ ] Certification notes: offline app, no account, no telemetry; optional OCR language download from jsDelivr; test PDFs included.
- [ ] Submit for certification. Do **not** automate or auto-publish.
- [ ] After certification, publish deliberately; verify the Store update on both Windows versions.

**Rollback / after release**

- [ ] Keep the published 1.0.1 untouched until 2.0 is live and verified.
- [ ] Store does not allow downgrades: if 2.0 has a blocker, prepare 2.0.1.
- [ ] Tag a GitHub release only if you want public binaries; workflow attaches artifacts on `v*` tags (not required for Store).
- [ ] Resume Phase 4 only after 2.0 is live or you explicitly abort the release.

---

## 11. Step-by-step release plan (approval gates)

| Step | Work | Gate |
|---|---|---|
| 0 | **This audit** | **Your approval — stop here** |
| 1 | Decide H2 (Electron 41 vs upgrade) and M2 (manifest OS bounds) | Your decision |
| 2 | Release-prep PR: docs status, release notes, version `2.0.0`, optional manifest bounds | CI green; no code/feature changes |
| 3 | Local gates + Windows workflow build (NSIS + APPX) | All green; `verify-appx` passes |
| 4 | Inspect and archive the APPX; hash it | Manifest/identity/version/capabilities confirmed |
| 5 | Windows 10 + Windows 11 VM test matrix + Annotate smoke | No blockers |
| 6 | Partner Center submission (manual) | Certification passed |
| 7 | Publish, verify update, keep 1.0.1 record | You confirm |
| 8 | Resume Phase 4 | New instruction |

---

## 12. Audit limitations

- No Windows machine: installers were not executed; CI builds and verifies them only.
- No browser/Xvfb: the Playwright suite and the P3 UI were not run here; engine tests and PyMuPDF rendering cover the annotation format.
- GitHub artifact downloads are blocked by the sandbox network; package inspection relies on the Windows CI verification step and the repository configuration. Re-verify the downloaded 2.0.0 artifact on Windows.
- Partner Center, Store listing and the published 1.0.1 package are outside this environment and were not touched.
