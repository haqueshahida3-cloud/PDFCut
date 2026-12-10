# Electron and Windows OS compatibility assessment — PDFCut 2.0

**Status: assessment only.** No dependency, manifest, version or release file was changed.
This document answers the two open decisions from `docs/RELEASE-AUDIT-2.0.md`: which Electron
release 2.0 should ship on, and which Windows version bounds the APPX manifest should declare.

Audited tree: `arena/3f42ba18-pdfcut` (content identical to `origin/main` at `b644ed4`), version `1.0.1`.

---

## 1. Recommendation

1. **Upgrade to Electron `45.7.0`** (current stable line, pin exact) before building 2.0.
   The API audit found **no required source changes**; the preload, protocol handler, dialogs, tray and
   CLI are all compatible. A Windows smoke run is still mandatory before submission.
2. **Set both APPX bounds**: `minVersion: 10.0.17763.0` (Windows 10 1809) and
   `maxVersionTested: 10.0.26100.0` (Windows 11 24H2). They must be set together — electron-builder
   falls back to `minVersion` for `maxVersionTested` when only the minimum is given.
3. **Do not ship 2.0 on Electron 41.** The 41 line is end-of-life since 2026-08-25 and the latest 41.x
   still carries an unfixed high-severity advisory. Staying on 41 keeps the same known-vulnerable
   runtime that 1.0.1 already has.
4. **Do not claim Windows testing.** All Windows 10/11 checks in this document are **PENDING**; the
   developer machine is Linux Mint.

---

## 2. Current state

| Item | Value |
| --- | --- |
| `package.json` devDependency | `"electron": "^41.7.1"` |
| `package-lock.json` resolved | `electron@41.7.1` (pinned) |
| `electron-builder` | `26.18.0` (current latest on npm) |
| Bundled Chromium / Node (41.x) | Chromium 146 / Node 22.x |
| 41.x latest patch | `41.10.7` (2026-08-25) |
| 41.x end of life | **2026-08-25**, when `44.0.0` shipped (Electron supports the latest 3 stable majors) |
| CI Node | 22 (`ci.yml`, `build-windows.yml`), 24 (`build-android.yml`) |
| Local Node | 22.22.3 |

Electron 41 has received no fixes since August 2026. The project is 4 majors behind.

---

## 3. Candidate versions (npm, checked during this assessment)

| Version (latest patch) | Chromium | Node | Support status |
| --- | --- | --- | --- |
| **45.7.0** | **156** | **24.22** | **Newest stable line. Supported until 48 ships (≈ Apr 2027)** |
| 44.12.2 | 152 | 24.18 | Drops out when 47 ships (≈ Feb 2027) |
| 43.9.2 | 150 | 24.17 | Drops out when 46 ships (≈ Dec 2026) |
| 42.11.18 | 148 | 24.15 | End of life |
| 41.10.7 | 146 | 22.x | End of life (41.7.1 is the current pin) |
| 46.0.0-beta.2 | 158 | 24.x | Beta only — do not ship |

**45.7.0 is the only candidate with a useful support runway.** 43 becomes unsupported when 46 ships
(weeks away) and 44 by February 2027; 41 is already unsupported. If 45.7.0 is not yet visible on a registry mirror, any `45.x ≥ 45.1.0`
contains every published fix.

---

## 4. Security assessment

GitHub publishes Electron security advisories with affected version ranges. Evaluated against the
current advisory list:

| Version | Distinct advisories affecting it | Breakdown |
| --- | --- | --- |
| **41.7.1 (current)** | **19** | **6 high, 9 medium, 4 low** |
| 41.10.7 (latest 41) | 13 | 1 high, 8 medium, 4 low |
| 43.9.2 | 1 | 1 medium (macOS-only updater race) |
| 44.12.2 | 1 | 1 medium (macOS-only updater race) |
| **45.7.0** | **1** | **1 medium, macOS-only Squirrel updater race** |

### High-severity advisories affecting 41.7.1

| GHSA | Issue | Fixed in |
| --- | --- | --- |
| GHSA-jr5w-w6x2-84p9 | Compromised eMudhra intermediate certificates (certificate trust) | **42.11.16+ only — no 41.x fix** |
| GHSA-gr2m-v5gq-v685 | Windows opened from a sandboxed document do not inherit sandbox restrictions | 41.10.6 |
| GHSA-9qh4-3jw8-366w | `<webview>` can enable Node in Web Workers | 41.10.6 |
| GHSA-j84w-jfhq-vhvj | File/HTTP protocol handlers allow cross-origin reads without `corsEnabled` | 41.10.6 |
| GHSA-hq2x-r82h-9wj4 | Popups opened via `OpenURLFromTab` drop HTML sandbox restrictions | 41.10.4 |
| GHSA-9f4c-93c8-jc8g | Sandboxed iframe can bypass `allow-popups` | 41.10.3 |

(Counts are distinct GHSA advisories; one advisory has a duplicated version range in the GitHub data.)

The app's hardening limits practical exposure: `sandbox: true`, `contextIsolation: true`,
`nodeIntegration: false`, no `<webview>`, deny-all `setWindowOpenHandler`, and deny-all permission
handlers. Several advisories target features PDFCut does not use. That does **not** mitigate the
certificate-trust advisory, and it does not change the core fact: **41.x is end-of-life and receives
no further security backports.**

45.7.0 contains the fixes for every published advisory that applies to Windows/Linux; its only listed
issue is a macOS-only updater race that does not exist in this app (no auto-updater, Windows target).

---

## 5. Breaking-change audit (Electron 42 → 45)

Source checked: `docs/breaking-changes.md` at Electron `main`. App surface checked:
`electron/main.cjs`, `electron/preload.cjs`, `electron-builder.yml`, `scripts/verify-appx.mjs`.

| Electron change | App usage | Impact |
| --- | --- | --- |
| **45:** sandboxed preload loses `Buffer`, `setImmediate`, `events`/`timers`/`url` shims | `preload.cjs` only uses `contextBridge`, `ipcRenderer`, `process.platform` | **None** |
| **45:** `ipcRenderer`/`process` use native EventEmitter | Same `on`/`once`/`off`/`removeListener` API | None |
| **45:** `nodeIntegrationInWorker` scoped to the creating frame | Not used | None |
| **45:** preload only in DevTools extension frames | No extensions | None |
| **45:** `getUserMedia` desktop source IDs changed | No media capture | None |
| **45:** `contentTracing` heap profiling removed / Perfetto | Not used | None |
| **45:** screen capture reported as `display-capture` | Permission handlers deny everything | None |
| **45:** `fs.open` on files inside ASAR no longer returns a real fd | Main uses `fs.readFile`/`readFileSync`/`writeFileSync` only; no `openSync`/streams on ASAR | None |
| **45:** `window.open()` sandbox/process behavior | `setWindowOpenHandler` denies all | None |
| **45:** synchronous `safeStorage` deprecated | Not used | None |
| **44:** `clipboard` module removed from renderer; clipboard API rearchitected | No Electron clipboard usage in `src/` or `electron/` | None |
| **44:** 32-bit Windows/Linux ARM builds removed | x64 only | None |
| **44:** ANGLE statically linked; `libEGL`/`libGLESv2` no longer shipped | No custom ANGLE; PDF canvas rendering still needs visual smoke | **Test** |
| **44:** `select-client-certificate` may pass `null` webContents | No handler registered | None |
| **44:** macOS 12 / login-item changes | Windows target | None |
| **43:** dialog methods default to Downloads when no `defaultPath` | Save dialog passes `defaultPath`; open flows use the native file input | None |
| **43:** `NativeImage.toBitmap()` color-space normalization | Only `toPNG()` used (self-test) | None |
| **43:** Linux rounded corners / WCO defaults | Linux dev cosmetics only | None |
| **42:** `electron` no longer downloads its binary in `postinstall` | See §6 | **Build/dev workflow change** |
| **42:** macOS notifications, OSR scale factor, `clearStorageData` quotas, named-image deprecation | Not used | None |

**Conclusion:** the code is compatible with 45 on paper. No application source change is required for
the upgrade. Runtime verification is still required, especially for GPU/canvas rendering on Windows.

---

## 6. Build and toolchain impact

| Topic | Finding | Action |
| --- | --- | --- |
| Binary download | From 42, `npm ci` no longer downloads Electron. `require('electron')` / `electron .` downloads it on first run; `electron-builder` downloads the Windows zip independently via `@electron/get` | CI Windows build is unaffected; first local `npm run desktop` needs network |
| `electron-builder` | `26.18.0` resolves and downloads the Electron artifact by version; no app-specific coupling | Keep version; verify build on `windows-latest` |
| Engines | Electron 45 npm package requires **Node ≥ 22.12** to install/run its CLI | CI Node 22 and local 22.22.3 are fine; contributors on Node 20 must upgrade (document it) |
| e2e tests | `playwright.config.ts` runs against `vite preview` in Chromium — **not** Electron | Unaffected by the binary-download change |
| Native modules | All `.node` packages (`sharp`, `@napi-rs/canvas`) are dev/build-only; the shipped app is pure JS | No ABI rebuild |
| Packaging layout | 44+ no longer ships `libEGL.dll`/`libGLESv2.dll`; `verify-appx` does not require them | No script change; package size may drop |
| Types | Electron 45 ships its own `.d.ts`; `electron/main.cjs` is JavaScript | `@types/node` bump not required |

---

## 7. Windows OS compatibility

### 7.1 What Electron 45 supports

- Electron's README: **Windows 10 and up**, x64 and arm64. PDFCut ships **x64 only**.
- Electron 45 uses Chromium 156. Google's Chrome 160 is the last release supporting Windows 10 builds
  **older than 1809**; Chrome 161 (January 2027) requires 1809 (build 17763) or later. Chromium 156 is
  therefore compatible with 1809, and 1809 is the correct modern floor.
- Windows 10 1809 consumer support ended in 2020; **LTSC 2019 (also 17763) is supported until January
  2029**, which is the main audience that still needs this floor.

### 7.2 The manifest today

`electron-builder` defaults (`appx.minVersion` / `appx.maxVersionTested`) to **`10.0.14316.0`**
(Windows 10 1507) for x64. That is wrong for Electron 45: it would advertise installability on builds
that upstream Chromium no longer supports, and `MaxVersionTested` currently defaults to the same value.

### 7.3 Proposed bounds

| Manifest field | Current | Proposed |
| --- | --- | --- |
| `TargetDeviceFamily@MinVersion` | `10.0.14316.0` (default) | **`10.0.17763.0`** |
| `TargetDeviceFamily@MaxVersionTested` | `10.0.14316.0` (default) | **`10.0.26100.0`** |
| `Name` | `Windows.Desktop` | unchanged |
| Capabilities | `runFullTrust` only | unchanged |

Both keys are supported directly by electron-builder (`appx.minVersion`, `appx.maxVersionTested`).
**Set both** — the code uses `maxVersionTested || minVersion || default`, so setting only the minimum
would produce `MaxVersionTested = 17763`.

`MaxVersionTested` is advisory: it does not cap installation or block Windows 11 25H2 (26200). 26100
(24H2) is a valid declaration; 26200 could be used instead if the team prefers to advertise 25H2.

### 7.4 Audience impact

Devices on Windows 10 1507–1803 will no longer be offered 2.0. Those builds are out of support and are
outside Electron 45's supported range. Existing 1.0.1 installations are not removed, but they will not
receive the update. This is intentional and should be stated in the release notes.

### 7.5 Unverified

- Actual launch, rendering and shutdown on **Windows 10 1809 / LTSC 2019**.
- Actual launch on Windows 11 24H2/25H2.
- Whether the Microsoft Store still delivers updates to 1809 devices (Store client behaviour is not
  documented as a guarantee; 1809 is out of consumer support).

**Compatibility is verified against upstream documentation and manifest rules, not by running Windows.**
If you require a real 1809 launch test *before* the manifest is edited, the manifest change must wait
for your Windows machine. The recommended alternative is to apply the bounds in the release branch now
and make W1 a hard gate before Partner Center submission.

---

## 8. Required Windows test matrix (all PENDING)

No Windows installation, upgrade or runtime test has been performed. The developer machine is Linux
Mint; none of the rows below may be marked as passed until run on real Windows.

| # | OS | Build | Why | Status |
| --- | --- | --- | --- | --- |
| W1 | Windows 10 1809 LTSC 2019 | 17763 | Minimum declared by the manifest | **PENDING** |
| W2 | Windows 10 22H2 | 19045 | Largest Windows 10 audience | **PENDING** |
| W3 | Windows 11 23H2 | 22631 | Previous Windows 11 servicing line | **PENDING** |
| W4 | Windows 11 24H2 | 26100 | `MaxVersionTested` | **PENDING** |
| W5 | Windows 11 25H2 (optional) | 26200 | Current Windows 11 release | **PENDING** |

Per machine: NSIS clean install, APPX sideload/registration, launch from Start, open a PDF, convert,
OCR, annotate, save/download, tray, single instance, CLI (`PDFCut.exe info`), uninstall, 100 % and
150 % scaling, 4 GB RAM. Upgrade test: install 1.0.1 **from the Store**, then deliver 2.0 through a
Partner Center **package flight** and verify in-place update, settings preservation and file opening.
Sideloading 1.0.1 beside 1.0.1 collides on identity, so a Store flight is the only realistic
upgrade-path test.

---

## 9. Risks and mitigations

| ID | Risk | Likelihood / impact | Mitigation |
| --- | --- | --- | --- |
| E1 | Electron 45 runtime regression on Windows (window, tray, downloads) | Medium / High | Full smoke matrix (§8) before submission; keep 1.0.1 published |
| E2 | ANGLE static-linking changes GPU/canvas rendering | Low / Medium | Verify PDF page rendering, thumbnails, annotations on Intel/NVIDIA/AMD if available; test with GPU disabled as a fallback |
| E3 | Windows 10 1809 runtime failure | Low / High | W1 test; if 1809 cannot run 45, raise the floor to 19041 and document it |
| E4 | Build pipeline breaks because `npm ci` no longer downloads Electron | Low / Medium | Windows CI build is the proof; `electron-builder` downloads independently; document first-run download for devs |
| E5 | Contributor on Node < 22.12 cannot install Electron 45 | Low / Low | Document Node ≥ 22.12; optionally add `engines` |
| E6 | 45 loses support in ≈ Apr 2027 | Certain / Low | Plan a 2.0.x runtime upgrade cadence; 45 has the longest runway of any candidate |
| E7 | APPX layout changes (missing ANGLE DLLs) break packaging | Low / Low | `verify:appx` runs on CI; no required-file list for ANGLE |
| E8 | Unsigned NSIS SmartScreen warning remains | Certain / Low | Existing behaviour; Store package is Microsoft-signed |
| E9 | Excluding 1507–1803 users | Certain / Low | Intended; state in release notes |
| E10 | Store certification flags EOL runtime | Low / Medium | 45 removes the EOL issue entirely |

---

## 10. Options

| Option | Result | Recommendation |
| --- | --- | --- |
| **A. Upgrade to 45.7.0 + set bounds** | Supported runtime, all known Windows advisories fixed, correct OS floor | **Recommended** |
| B. Stay on 41.7.1 | EOL, 6 high advisories, no future fixes; 2.0 would ship a known-vulnerable runtime | Not recommended |
| C. Move only to 41.10.7 | Fixes 5 of 6 highs; still EOL and still has the certificate-trust high; minimal change | Only as an emergency fallback |
| D. Move to 44.12.2 | Clean now, but unsupported in ≈ Feb 2027 | Not recommended over 45 |
| E. Delay 2.0 until 46 is stable | Newest runtime, but 46 is beta today and delays the Store release by months | Not recommended |

If Windows smoke finds a 45 regression that cannot be fixed quickly, the fallback is **44.12.2** for a
2.0.0 release plus an immediate 2.0.1 upgrade to 45 — not staying on 41.

---

## 11. Changes I will make after approval

Only these files, and only after your go-ahead:

1. `package.json` — `"electron": "45.7.0"` (exact pin, no caret, so future installs cannot drift).
2. `package-lock.json` — regenerated for Electron 45.
3. `electron-builder.yml` — under `appx:` add `minVersion: 10.0.17763.0` and
   `maxVersionTested: 10.0.26100.0`.
4. `scripts/verify-appx.mjs` — assert `TargetDeviceFamily Name="Windows.Desktop"`, both version
   bounds, and capabilities = `runFullTrust` (closes audit finding M7).
5. Release PR: `package.json` version → `2.0.0`, new `CHANGELOG.md`, `docs/RELEASE-2.0.md`,
   `docs/STATUS.md`, `docs/AUDIT-2.0.md` stale-status note, README Store/version notes.
6. No other dependency changes. No feature removal. No Store identity changes.

The version bump stays in the **release-preparation PR only**, as requested. The Electron upgrade and
manifest bounds will be separate commits so they can be reviewed and, if needed, reverted
independently.

---

## 12. Limitations of this assessment

- No Electron 45 runtime test was possible here: the sandbox has no display server, and Electron's
  binary download (`objects.githubusercontent.com`) is blocked. The version, package layout and API
  changes were verified from the npm package and Electron's repository docs.
- No Windows machine is available. CI can prove that NSIS and APPX **build**, not that the app runs.
- Advisory data is a snapshot; Electron may publish new advisories after this assessment.
- Store delivery behaviour for Windows 10 1809 is not documented and remains unverified.

---

## 13. Approval requested

Please confirm:

1. **Electron 45.7.0** (recommended) — or choose another option from §10.
2. **Bounds** `10.0.17763.0` / `10.0.26100.0` — or keep the current defaults.
3. That the Windows test matrix (§8) stays **PENDING** until you run it on real hardware, and that the
   release may proceed to packaging/CI before those tests but **not** to Partner Center submission.

After that I will open the Electron/manifest changes, then the `2.0.0` release-preparation PR, and
report the Windows build results.
