# PDFCut 2.0 — Windows test checklist and results

> **2.1 is the next submission.** This checklist still covers the inherited runtime matrix and W1 gate, but
> the 2.1 delta (image ordering, text/image editing, annotation editing) must also be run from
> [RELEASE-2.1.md](RELEASE-2.1.md). Package version and the Windows run ID for 2.1 are recorded there and
> in [STATUS.md](STATUS.md).

Status: **NOT RUN**. No Windows machine is available; development is on Linux Mint. Everything in the
“Runtime” sections is **PENDING**. The package build results below are real CI results, not runtime tests.

Record one row per machine and keep this file updated as tests are executed. Do not submit 2.0 to Partner
Center until **W1 passes**.

Beginner setup, artifact downloads and W1 arrangement: [WINDOWS-TESTING-GUIDE-2.0.md](WINDOWS-TESTING-GUIDE-2.0.md).

## 1. Build results (automated, already available)

| Item | Result |
|------|--------|
| Windows workflow | **PASS** — [run 48516235366](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516235366), commit `842eca2` |
| NSIS build | **PASS** — artifact `PDFCut-Windows-Installer` (130,627,066-byte archive) |
| APPX build | **PASS** — artifact `PDFCut-Microsoft-Store` (175,550,071-byte archive) |
| `verify-appx` | **PASS** — identity, publisher, version, architecture, OS bounds, capabilities, 50 tile assets, executable, asar contents |
| Manifest evidence | `NAHER.PDFCut`, x64, `CN=8E119CC8-6BE6-4B1F-BFE0-F2432A28428D`, `2.0.0.0`, `Windows.Desktop` 17763–26100, `runFullTrust` only |
| Package size | APPX **167.6 MB** (well below the 25 GB Store limit) |
| CI quality gates | **PASS** — [48516248533](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516248533): typecheck, lint, 353 tests, build, budget |
| Android CI | **PASS** — [48516248582](https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516248582) |
| Windows runtime | **PENDING — not tested** |

## 2. Machines required

| ID | OS | Build | Purpose | Status |
|----|----|-------|---------|--------|
| W1 | Windows 10 1809 / LTSC 2019 | 17763 | **Hard gate** — declared minimum | **PENDING** |
| W2 | Windows 10 22H2 | 19045 | Main Windows 10 audience | **PENDING** |
| W3 | Windows 11 23H2 | 22631 | Previous Windows 11 line | **PENDING** |
| W4 | Windows 11 24H2 | 26100 | Declared `MaxVersionTested` | **PENDING** |
| W5 | Windows 11 25H2 (optional) | 26200 | Current Windows 11 | **PENDING** |

Each machine: 4 GB RAM minimum, 100 % and 150 % display scaling, network enabled for the normal run.
For the offline run, disable the network adapter after installation.

Record before testing:

```powershell
Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion, OsBuildNumber
Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory
```

## 3. Exact runtime checklist (run on every machine; W1 is mandatory)

Copy this block per machine and record pass/fail. “NSIS” and “APPX” are separate columns because the
packages install through different channels.

### 3.1 Install and launch

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 1 | Install / register the package | ☐ | ☐ | NSIS: run `PDFCut-Setup-2.0.0.exe`. APPX: Store flight, or `Add-AppxPackage -Register AppxManifest.xml` for a loose test package |
| 2 | Start menu entry “PDFCut” exists and launches the app | ☐ | ☐ | |
| 3 | Window opens with title bar, no blank/white screen | ☐ | ☐ | |
| 4 | Version shown in Settings/Diagnostics is `2.0.0` and Electron `45.7.0` | ☐ | ☐ | |
| 5 | Second launch focuses the existing window (single instance) | ☐ | ☐ | |
| 6 | Tray icon appears; close button hides to tray; tray menu can restore/quit | ☐ | ☐ | |

### 3.2 PDF features

Use one text PDF (100+ pages), one scanned PDF, one form PDF and one PDF with existing annotations.

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 7 | Open a PDF with “Open with PDFCut” / file picker; pages render | ☐ | ☐ | |
| 8 | Scroll a 100+ page PDF; thumbnails and page navigation work | ☐ | ☐ | |
| 9 | Split, merge and reorder pages; save and reopen the result | ☐ | ☐ | |
| 10 | Compress; input and output both open; quality is acceptable | ☐ | ☐ | |
| 11 | OCR an English scan; extracted text is correct | ☐ | ☐ | |
| 12 | OCR a non-English language; data downloads once, then works offline | ☐ | ☐ | Requires network on first use |
| 13 | Extract text/images; output files are valid | ☐ | ☐ | |
| 14 | Compare two PDFs; differences are reported | ☐ | ☐ | |
| 15 | Form fields are listed, filled and saved | ☐ | ☐ | |
| 16 | Watermark/page numbers/Bates numbering apply and save | ☐ | ☐ | |
| 17 | Password protect and reopen with the password; wrong password is rejected | ☐ | ☐ | |
| 18 | Redact a region; text is removed and the page renders correctly | ☐ | ☐ | |
| 19 | Batch and Automation run a small job to completion | ☐ | ☐ | |
| 20 | CLI: `PDFCut.exe --version` prints `2.0.0`; `PDFCut.exe info <file.pdf>` prints page count | ☐ | ☐ | Run from the install directory or a terminal with the app on PATH |

### 3.3 Conversion

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 21 | PDF → DOCX opens in Word with headings, lists and tables | ☐ | ☐ | |
| 22 | PDF → XLSX opens in Excel with values and sheet names | ☐ | ☐ | |
| 23 | PDF → PPTX opens in PowerPoint with slides and bullets | ☐ | ☐ | |
| 24 | PDF → EPUB opens in a reader with chapters | ☐ | ☐ | |
| 25 | PDF → SVG and PDF → HTML open in a browser | ☐ | ☐ | |
| 26 | DOCX → PDF: headings, lists, tables, bold/italic | ☐ | ☐ | |
| 27 | XLSX → PDF: multiple sheets, numbers, percentages, dates | ☐ | ☐ | |
| 28 | PPTX → PDF: slide order, titles, bullets, tables, landscape | ☐ | ☐ | |
| 29 | HTML / Markdown / TXT → PDF | ☐ | ☐ | |
| 30 | A PDFCut-exported DOCX imports back to PDF with structure intact | ☐ | ☐ | |

### 3.4 Annotations

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 31 | Add highlight, underline and strikethrough; save and reopen — they remain editable | ☐ | ☐ | Check in PDFCut and in a second PDF app |
| 32 | Add rectangle, ellipse, line and arrow; geometry is correct | ☐ | ☐ | |
| 33 | Draw ink; the stroke appears at the pointer path | ☐ | ☐ | |
| 34 | Add free text and a comment; author/date are present | ☐ | ☐ | |
| 35 | Add an external link; it opens in the default browser | ☐ | ☐ | |
| 36 | Add an image stamp; it is positioned and scaled correctly | ☐ | ☐ | |
| 37 | Edit and delete PDFCut annotations; third-party annotations are untouched | ☐ | ☐ | |
| 38 | Rotate a page 90/180/270 and add annotations; positions remain correct | ☐ | ☐ | |
| 39 | Flatten markup; it becomes page content, comments/links stay objects | ☐ | ☐ | |
| 40 | Redaction warns instead of deleting third-party annotations | ☐ | ☐ | |

### 3.5 Save, downloads and offline behaviour

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 41 | Save/download asks for a destination and writes the file | ☐ | ☐ | |
| 42 | Cancel the save dialog; no partial file is left | ☐ | ☐ | |
| 43 | Open a file with non-ASCII characters in its name/path | ☐ | ☐ | |
| 44 | Disconnect the network. Open, convert, OCR (English), annotate and save | ☐ | ☐ | |
| 45 | DevTools → Network shows no outbound requests during the offline run | ☐ | ☐ | Non-English OCR is excluded (downloads data) |
| 46 | 150 % scaling: toolbar, dialogs and canvas are usable, no clipping | ☐ | ☐ | |
| 47 | 4 GB RAM: 100+ page PDF opens and completes a compress/convert without OOM | ☐ | ☐ | |

### 3.6 Uninstall and cleanup

| # | Step | NSIS | APPX | Notes |
|---|------|------|------|-------|
| 48 | Uninstall from Settings / Apps | ☐ | ☐ | |
| 49 | Start menu, desktop shortcut and tray entry are gone | ☐ | ☐ | |
| 50 | No service, scheduled task or startup entry remains | ☐ | ☐ | |
| 51 | User documents are untouched; app data removal follows the documented behaviour | ☐ | ☐ | |

## 4. Upgrade test (Store flight)

Do this once, on W2/W3 (Windows 10 22H2 or Windows 11), because **LTSC 2019 has no Microsoft Store**.
If you have a non-LTSC Windows 10 1809 image with the Store, it can be done there instead.

1. Install **PDFCut 1.0.1 from the Microsoft Store** with the publisher account.
2. In Partner Center, create a **package flight** for the 2.0 submission and add the test account.
3. Install the 2.0 flight update from the Store.
4. Verify: version becomes `2.0.0.0`, settings/recent files survive, PDFs open, one conversion and one
   annotation save succeed, and the app still launches after a reboot.
5. Record the result. Do **not** submit the public update until this passes.

Result: **PENDING**.

## 5. Results summary

| Machine | Install | Launch | PDF tools | Conversion | Annotations | Offline | Uninstall | Result |
|---------|---------|--------|-----------|------------|-------------|---------|-----------|--------|
| W1 (17763) | — | — | — | — | — | — | — | **PENDING — HARD GATE** |
| W2 (19045) | — | — | — | — | — | — | — | **PENDING** |
| W3 (22631) | — | — | — | — | — | — | — | **PENDING** |
| W4 (26100) | — | — | — | — | — | — | — | **PENDING** |
| W5 (26200) | — | — | — | — | — | — | — | **PENDING** |
| Store 1.0.1 → 2.0 upgrade | — | — | — | — | — | — | — | **PENDING** |

## 6. Sign-off

| Field | Value |
|-------|-------|
| Tester | |
| Date | |
| W1 result | **PENDING** |
| Remaining failures | |
| Approved for Partner Center submission | **NO** — only after W1 passes and the checklist is complete |
