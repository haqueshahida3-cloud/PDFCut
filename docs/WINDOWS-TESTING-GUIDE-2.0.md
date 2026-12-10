# PDFCut 2.0 — beginner Windows testing guide

This guide is for testing the **2.0.0 release candidate** on real Windows. It assumes you develop on
Linux Mint and have never set up a Windows test VM. **W1 (Windows 10 1809, build 17763) is a hard gate:**
do not submit 2.0 to Partner Center until W1 has actually passed.

Nothing here uploads to Partner Center or publishes anything.

---

## 1. What you are testing

| Package | What it proves |
|---|---|
| `PDFCut-Setup-2.0.0.exe` (NSIS) | Normal desktop install, shortcuts, uninstall, file opening |
| `PDFCut-2.0.0.appx` (Store package) | The exact package identity and runtime that will be submitted |
| Store 1.0.1 → 2.0 flight | Real in-place Store upgrade (needs a later, separately approved Partner Center action) |

The automated Windows run already proved that both packages **build** and that the APPX manifest is
correct. Your job is to prove they **run** on real Windows.

---

## 2. Get the build artifacts from GitHub

### Option A — browser

1. Sign in to GitHub with an account that can read `haqueshahida3-cloud/PDFCut`.
2. Open the successful Windows run:
   **https://github.com/haqueshahida3-cloud/PDFCut/actions/runs/48516235366**
3. Scroll to the bottom of the run page, section **Artifacts**.
4. Download both:
   - **PDFCut-Windows-Installer** (archive 130,627,066 bytes)
   - **PDFCut-Microsoft-Store** (archive 175,550,071 bytes)
5. Windows will download `.zip` files. Right-click → **Extract All**.
6. Inside you should find:
   - `PDFCut-Setup-2.0.0.exe`
   - `PDFCut-2.0.0.appx`

### Option B — GitHub CLI (PowerShell on Windows)

```powershell
winget install --id GitHub.cli -e
gh auth login

New-Item -ItemType Directory -Force C:\PDFCut\nsis, C:\PDFCut\appx | Out-Null

gh run download 48516235366 `
  --repo haqueshahida3-cloud/PDFCut `
  --name PDFCut-Windows-Installer `
  --dir C:\PDFCut\nsis

gh run download 48516235366 `
  --repo haqueshahida3-cloud/PDFCut `
  --name PDFCut-Microsoft-Store `
  --dir C:\PDFCut\appx

Get-ChildItem C:\PDFCut\nsis, C:\PDFCut\appx
```

`gh run download` extracts the artifact contents into the target folder.

### If the download fails

| Symptom | Cause / fix |
|---|---|
| `HTTP 404` | Wrong run ID or artifact name; list them with `gh api repos/haqueshahida3-cloud/PDFCut/actions/runs/48516235366/artifacts --jq '.artifacts[].name'` |
| `HTTP 403` | Sign in and confirm you can read the repository |
| `artifact has expired` | GitHub keeps artifacts for 90 days (this run: until about 2027-03-10). Re-run the workflow after approval: `gh workflow run build-windows.yml --ref arena/3f42ba18-pdfcut --repo haqueshahida3-cloud/PDFCut` (requires write access) |
| Empty folder | The artifact name is case-sensitive in some shells; use the exact names above |

Record the SHA-256 of both files after download:

```powershell
Get-FileHash C:\PDFCut\nsis\PDFCut-Setup-2.0.0.exe -Algorithm SHA256
Get-FileHash C:\PDFCut\appx\PDFCut-2.0.0.appx -Algorithm SHA256
```

There is no published checksum to compare against; record these values in the test report so a later
re-download can be compared.

---

## 3. Arrange W1 (Windows 10 1809, build 17763)

W1 is the minimum OS declared in the APPX manifest. It must be a **real 17763 installation**, not
“Windows 10” in general.

### Important: LTSC 2019 has no Microsoft Store

Windows 10 **Enterprise LTSC 2019** is build 17763 and is the most practical 1809 image still
obtainable through Microsoft channels, but LTSC does not include the Microsoft Store. It can run the
NSIS installer and a loose/registered APPX, so it proves OS compatibility, but it cannot test a Store
install or a Store upgrade. Test the Store channel on Windows 10 22H2 or Windows 11, or on a non-LTSC
1809 image if you can obtain one.

### Where to get a 1809 image

Try these in order. Use only Microsoft-authorised sources; do not use random ISO mirrors.

1. **Visual Studio Subscriptions** — if you have a subscription, search for Windows 10 Enterprise
   LTSC 2019 or Windows 10 version 1809 x64. This is the most likely self-service route.
2. **Microsoft 365 admin center → Billing → Your products → Volume licensing → View downloads and
   keys** — for organisations with volume licensing. Look for Windows 10 Enterprise LTSC 2019.
3. **An existing licensed 1809/LTSC 2019 machine** — a spare PC, a colleague’s test machine, or an
   isolated corporate device. Snapshot/back up before testing.
4. **Microsoft Evaluation Center** — it currently offers **LTSC 2021 (build 19044)**, not 1809. That
   covers Windows 10 21H2, not W1; it is useful for W2-style testing but does not satisfy W1.
5. **Cloud VM with a custom 1809 image** — possible with Azure/VMware/Hyper-V and your own licensed
   VHD/ISO, but you are responsible for licensing and Store availability.

If none of these is available, **W1 cannot be passed**. Do not mark it passed based on Windows 10
22H2, Windows 11, Windows Server 2019 or “it should work”. The alternatives are to obtain 1809 media
or to ask for the minimum OS to be raised to a build you can actually test — which requires a manifest
change, a new build and a new verification run.

### Create the VM (VirtualBox on Linux Mint)

1. Install VirtualBox from Linux Mint’s software manager or Oracle’s official package. Install the
   Extension Pack if prompted.
2. Create a new VM:
   - Type: **Microsoft Windows**
   - Version: **Windows 10 (64-bit)**
   - RAM: **4096 MB** (4 GB — the checklist includes a low-memory test)
   - CPUs: **2**
   - Disk: **50 GB**, dynamically allocated
   - Enable **VT-x/AMD-V** (nested paging); if the VM refuses to start, enable virtualisation in the
     host BIOS.
3. Settings → Display: **VMSVGA**, video memory **128 MB**, enable **3D acceleration**.
4. Attach the 1809 ISO to the optical drive and start the VM.
5. Install Windows (choose **Custom**, no product key for an evaluation image, accept the licence).
6. After installation, install **Guest Additions** (Devices → Insert Guest Additions CD image) for
   resizing and shared folders.
7. Run `winver` and record the exact build. It must be **17763**.
8. Take a VirtualBox snapshot named **clean-w1** so every test starts from the same state.

### Prepare the test account and baseline

```powershell
Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion, OsBuildNumber
Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory
systeminfo | findstr /B /C:"OS Name" /C:"OS Version"
```

Set display scaling: **Settings → System → Display → Scale and layout → 150 %**. Log out/in if Windows
asks.

---

## 4. Install the NSIS package

1. Copy `PDFCut-Setup-2.0.0.exe` into the VM (shared folder or download inside the VM).
2. Double-click it.
3. If SmartScreen appears: **More info → Run anyway** (the NSIS build is not code-signed).
4. Choose an install directory and finish. Keep “Create desktop shortcut” / “Create Start menu
   shortcut” enabled.
5. Launch **PDFCut** from the Start menu.
6. Confirm the window opens and **Settings/Diagnostics** shows version `2.0.0` and Electron `45.7.0`.
7. Run the 51-step checklist (section 7). Take a snapshot after a clean install if you want to repeat
   tests quickly.

To uninstall: **Settings → Apps → PDFCut → Uninstall**. Check that shortcuts and the install folder
are gone.

---

## 5. Install/register the APPX package

### 5.1 Loose registration (works on LTSC, no signing)

This runs the exact APPX payload, but it is a developer registration, not a Store install.

1. Enable Developer Mode: **Settings → Update & Security → For developers → Developer mode**.
2. Extract `PDFCut-2.0.0.appx` as a ZIP (rename to `.zip` if necessary, or use
   `Expand-Archive C:\PDFCut\appx\PDFCut-2.0.0.appx C:\PDFCut\appx\expanded`).
3. Confirm `C:\PDFCut\appx\expanded\AppxManifest.xml` exists.
4. In PowerShell:

```powershell
Add-AppxPackage -Register "C:\PDFCut\appx\expanded\AppxManifest.xml"
```

5. Launch **PDFCut** from the Start menu.
6. To remove it:

```powershell
Get-AppxPackage *PDFCut* | Remove-AppxPackage
```

If registration fails, check Developer Mode, use the full path to `AppxManifest.xml`, and make sure the
`app\`, `assets\` and `resources\` folders were extracted next to the manifest.

### 5.2 Real APPX install

`Add-AppxPackage .\PDFCut-2.0.0.appx` will normally fail unless the package is signed by a certificate
the machine trusts. The electron-builder package is not signed. Use **loose registration** for W1/W2
runtime testing; test the real signed install and upgrade through a **Partner Center package flight**
later, with explicit approval.

### 5.3 Store upgrade test (later, not now)

1. Install **1.0.1 from the Microsoft Store** on a machine with the Store (Windows 10 22H2 or Windows 11).
2. Create a **package flight** in Partner Center for 2.0 and add the test Microsoft account.
3. Install the flight update from the Store.
4. Verify version, settings, recent files, PDF opening and a conversion.
5. Do not publish the public submission until this passes and W1 passes.

This requires uploading a package to Partner Center, which is **not approved yet**. It is listed here so
the upgrade path is planned, not performed.

---

## 6. Offline test

1. Take a snapshot with everything installed.
2. Disconnect the network: VirtualBox → Devices → Network → uncheck **Cable connected** (or disable the
   adapter in Windows).
3. Open a PDF, run a convert, OCR an English scan, annotate, save.
4. Open DevTools (Ctrl+Shift+I) → Network and confirm no outbound requests during those actions.
5. Reconnect the network afterwards.

Non-English OCR downloads its language data on first use, so it is excluded from the offline test.

---

## 7. The complete 51-step checklist

Run every row on W1 at minimum. Record pass/fail and a note for each. The same table is in
[WINDOWS-TEST-CHECKLIST-2.0.md](WINDOWS-TEST-CHECKLIST-2.0.md), with columns for NSIS and APPX.

### Install and launch (1–6)

1. Install / register the package (NSIS setup or APPX `-Register`).
2. Start menu entry “PDFCut” exists and launches the app.
3. Window opens with title bar, no blank/white screen.
4. Settings/Diagnostics shows `2.0.0` and Electron `45.7.0`.
5. Second launch focuses the existing window (single instance).
6. Tray icon appears; close hides to tray; tray menu restores/quits.

### PDF features (7–20)

7. Open a PDF with “Open with PDFCut” / file picker; pages render.
8. Scroll a 100+ page PDF; thumbnails and page navigation work.
9. Split, merge and reorder pages; save and reopen the result.
10. Compress; input and output both open; quality is acceptable.
11. OCR an English scan; extracted text is correct.
12. OCR a non-English language; data downloads once, then works offline.
13. Extract text/images; output files are valid.
14. Compare two PDFs; differences are reported.
15. Form fields are listed, filled and saved.
16. Watermark/page numbers/Bates numbering apply and save.
17. Password protect and reopen with the password; wrong password is rejected.
18. Redact a region; text is removed and the page renders correctly.
19. Batch and Automation run a small job to completion.
20. CLI: `PDFCut.exe --version` prints `2.0.0`; `PDFCut.exe info <file.pdf>` prints page count.

### Conversion (21–30)

21. PDF → DOCX opens in Word with headings, lists and tables.
22. PDF → XLSX opens in Excel with values and sheet names.
23. PDF → PPTX opens in PowerPoint with slides and bullets.
24. PDF → EPUB opens in a reader with chapters.
25. PDF → SVG and PDF → HTML open in a browser.
26. DOCX → PDF: headings, lists, tables, bold/italic.
27. XLSX → PDF: multiple sheets, numbers, percentages, dates.
28. PPTX → PDF: slide order, titles, bullets, tables, landscape.
29. HTML / Markdown / TXT → PDF.
30. A PDFCut-exported DOCX imports back to PDF with structure intact.

### Annotations (31–40)

31. Add highlight, underline and strikethrough; save/reopen — still editable.
32. Add rectangle, ellipse, line and arrow; geometry is correct.
33. Draw ink; the stroke follows the pointer path.
34. Add free text and a comment; author/date are present.
35. Add an external link; it opens in the default browser.
36. Add an image stamp; position and scale are correct.
37. Edit and delete PDFCut annotations; third-party annotations are untouched.
38. Rotate a page 90/180/270 and add annotations; positions remain correct.
39. Flatten markup; it becomes page content; comments/links stay objects.
40. Redaction warns instead of deleting third-party annotations.

### Save, offline, display, memory (41–47)

41. Save/download asks for a destination and writes the file.
42. Cancel the save dialog; no partial file is left.
43. Open a file with non-ASCII characters in its name/path.
44. Disconnect the network. Open, convert, OCR (English), annotate and save.
45. DevTools → Network shows no outbound requests during the offline run.
46. 150 % scaling: toolbar, dialogs and canvas are usable, no clipping.
47. 4 GB RAM: a 100+ page PDF opens and completes a compress/convert without OOM.

### Uninstall and cleanup (48–51)

48. Uninstall from Settings / Apps.
49. Start menu, desktop shortcut and tray entry are gone.
50. No service, scheduled task or startup entry remains.
51. User documents are untouched; app data removal follows the documented behaviour.

---

## 8. Record the results

Use **`docs/WINDOWS-TEST-CHECKLIST-2.0.md`**. For each machine record:

- Windows edition, version and build (`winver`);
- package used (NSIS or APPX), install method and SHA-256;
- pass/fail per item and a short note;
- screenshots for failures;
- `%APPDATA%\PDFCut\logs\pdfcut.log` if the app fails to start;
- date and tester.

Then fill the summary table and sign-off block. **W1 result stays PENDING until this is done.**

---

## 9. How to arrange W1 — practical plan

1. **Decide the image source first.** Check Visual Studio Subscriptions and your organisation’s
   Microsoft 365 volume-licensing downloads for Windows 10 Enterprise LTSC 2019 or 1809 x64. If
   neither exists, ask whether anyone has a licensed 1809 machine or media. Do not download from
   unofficial mirrors.
2. **Book 3–4 hours** for VM setup and the first test pass. The install itself is 30–60 minutes; the
   51 steps take 2–3 hours including conversions and annotation checks.
3. **Prepare the host.** Confirm virtualisation is enabled (`egrep -c '(vmx|svm)' /proc/cpuinfo` must be
   greater than 0), and that the Linux Mint machine has ~15 GB free for the VM and ISO.
4. **Snapshot before testing.** Keep a clean snapshot and a “packages installed” snapshot.
5. **Run NSIS and APPX separately.** Use a fresh snapshot between them so a failure is attributable.
6. **Record evidence as you go.** Do not try to remember results afterwards.
7. **If W1 cannot be arranged**, say so and keep the gate open. Options: raise the minimum OS to a
   build you can test (new approval, manifest change, new build), or delay submission until 1809 media
   is available. Shipping without W1 contradicts the release decision.

Questions to settle before the session:

- Which image do you have access to (LTSC 2019, 1809 Pro/Enterprise, or none)?
- Does it include the Microsoft Store? (LTSC does not.)
- Is a licensed 1809 physical machine available as a fallback?
- Who will run the test and sign the result?

---

## 10. What not to do

- Do not install 1.0.1 and 2.0 side by side with the same identity; they collide. Use one package at a
  time or a fresh snapshot.
- Do not submit to Partner Center, create a public submission, or publish a flight without explicit
  approval.
- Do not mark W1 passed from a Windows 11, Windows 10 22H2 or Windows Server 2019 result.
- Do not rebuild or overwrite the published 1.0.1 package.
