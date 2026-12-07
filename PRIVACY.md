# Privacy Policy — PDFCut

**Effective Date:** December 7, 2026  
**Last Updated:** December 7, 2026  
**Developer / Publisher:** NAHER  
**Product Name:** PDFCut (Microsoft Store Product ID: `9MTH3JPXKRT7` · Package Identity: `NAHER.PDFCut`)  
**Contact Email:** [requirepart@gmail.com](mailto:requirepart@gmail.com)  
**Public Policy URL:** [https://haqueshahida3-cloud.github.io/PDFCut/legal/privacy/](https://haqueshahida3-cloud.github.io/PDFCut/legal/privacy/)

---

## Summary

**PDFCut does not collect, transmit, store on external servers, sell, or share your personal information or your PDF documents.** PDFCut has no user accounts, no sign-in, no advertising, no analytics SDKs, no telemetry, and no remote crash reporting. Every PDF operation — viewing, splitting, merging, reordering, compressing, converting, OCR, annotating, form filling, redacting, repairing, and AES-256 encryption — runs locally on your own device.

---

## 1. Scope of This Privacy Policy

This Privacy Policy explains how **NAHER** ("we", "us", or "our") handles information in connection with:

1. **PDFCut for Windows** — distributed via the Microsoft Store (Product ID `9MTH3JPXKRT7`, Package Identity `NAHER.PDFCut`) and as a standalone Windows x64 installer;
2. **PDFCut for Linux** — Debian/Ubuntu (`.deb`) and AppImage desktop builds and bundled `pdfcut` command-line interface;
3. **PDFCut for Android** — Capacitor-based Android application (`Documents/PDFCut`);
4. **PDFCut Web Application & Website** — hosted at [https://haqueshahida3-cloud.github.io/PDFCut/](https://haqueshahida3-cloud.github.io/PDFCut/); and
5. **Open-Source Repository** — published at [https://github.com/haqueshahida3-cloud/PDFCut](https://github.com/haqueshahida3-cloud/PDFCut).

This policy does not govern third-party websites or platforms that you access independently (such as Microsoft Store, GitHub, or jsDelivr), which operate under their own privacy policies.

---

## 2. Information Collection

**PDFCut does not collect personal information.** Specifically, NAHER does not collect, harvest, or receive:

- **Identity or contact data:** names, email addresses, phone numbers, postal addresses, usernames, or passwords (PDFCut has no user registration or account system);
- **Financial or billing data:** credit card numbers, bank details, or payment identifiers inside the application;
- **Document data:** PDF files, images, text files, page thumbnails, extracted text, annotations, passwords used to encrypt/decrypt PDFs, file names, file paths, or document metadata;
- **Device or network identifiers:** IP addresses, MAC addresses, Windows Advertising IDs, hardware serial numbers, or installation UUIDs;
- **Usage analytics or telemetry:** clickstreams, feature-usage counters, session recordings, heatmaps, or background heartbeats;
- **Remote crash reports or diagnostics:** automatic crash dumps or error telemetry sent to NAHER or any third-party vendor;
- **Sensitive device sensors:** camera, microphone, contacts, precise or coarse geolocation, or background location.

If you voluntarily email us at [requirepart@gmail.com](mailto:requirepart@gmail.com) or open an issue on our public GitHub repository, we receive only the information you choose to include in your message so we can respond to your inquiry.

---

## 3. Local File & PDF Processing

**Your files never leave your device.** When you open or drop a document into PDFCut:

- All processing executes **100% locally on your computer or mobile device** using bundled client-side engines: `pdf-lib`, `pdf.js`, `qpdf` (compiled to WebAssembly), `tesseract.js` (WebAssembly OCR), and local Web Workers.
- No PDF file, page image, OCR output, redaction target, password, or document metadata is ever uploaded to NAHER or any cloud processing server.
- Document contents are never used for artificial intelligence or machine-learning model training, profiling, or advertising.
- Output files are written solely to locations you initiate and control:
  - **Windows & Linux Desktop:** the destination path you choose in the native operating system Save dialog (defaulting to your `Downloads` folder) or specify on the command line;
  - **Android:** `Documents/PDFCut` via Android MediaStore, or the location/app you choose through the system file picker, print service, or share sheet;
  - **Web Browser:** your browser's local download folder.

---

## 4. Local Data Storage on Your Device

To provide a convenient user experience, PDFCut stores limited application state **exclusively on your own device**. None of this data is transmitted over the internet by PDFCut:

| Data Category | What Is Stored | Purpose | Local Storage Location |
| :--- | :--- | :--- | :--- |
| **Application Settings** | Theme, accent color, font size, UI language, accessibility & performance preferences (`pdfcut-settings`) | Preserve your appearance and workflow settings across launches | Local WebView / browser `localStorage` |
| **Workspace & Recent Metadata** | Recent file list (up to 30 entries: name, byte size, page count, timestamp, tags), pinned tools, saved workflows, reading page progress, and open tab references (`pdfcut-app`) | Let you resume reading and access pinned tools and saved batch workflows | Local WebView / browser `localStorage` |
| **Recent Document Bytes** | Raw bytes of recently opened PDFs at or under the local size cap (**150 MB** on Windows/Linux/Web; **64 MB** on Android) | Reopen recent documents and restore open tabs offline without re-selecting the file | Local WebView / browser `IndexedDB` (`pdfcut` database) |
| **Operation History** | Metadata for up to 200 completed/failed background jobs (job title, status, start/finish timestamps, error text — **never file contents**) (`pdfcut-history`) | Display past job status in the app | Local WebView / browser `localStorage` |
| **OCR Language Cache & Locales** | Downloaded optional Tesseract OCR traineddata models and locale JSON files | Enable offline OCR and translated UI after first use | Local WebView / browser HTTP cache |
| **Desktop Application Log** | Startup timing and local uncaught error messages (`pdfcut.log`) | Local troubleshooting on Windows/Linux desktop | `<userData>/logs/pdfcut.log` (e.g., `%APPDATA%\PDFCut\logs\pdfcut.log` on Windows) |
| **Website UI Preferences** | Theme mode, accent color, header transparency, and selected site language on the documentation website | Remember display preferences while browsing the website | Browser `localStorage` (no cookies used) |

**User-Exported Files (Manual Only):**
- **Export Settings (`pdfcut-settings.json`):** Created and saved locally only if you click *Export settings* in Settings (custom wallpaper images are omitted).
- **Export Diagnostic Report (`pdfcut-diagnostics.json`):** Created and saved locally only if you click *Export diagnostic report* in Diagnostics. It contains app version, browser/OS user-agent string, CPU core count, memory metrics, render benchmark timings, non-image settings, and in-memory session log entries. **PDFCut never sends this file anywhere automatically**; it remains on your device unless you choose to share it.

---

## 5. Network Communications & Permissions

PDFCut is engineered to work **completely offline**. Its Content Security Policy (`index.html`) and Electron main process (`electron/main.cjs`) strictly restrict network and system access:

1. **Optional OCR Language Model Downloads (`https://cdn.jsdelivr.net`):**
   - **Windows, Linux & Web builds** bundle the **English (`eng`)** Tesseract OCR language model for immediate offline use. If you explicitly select one of the other 22 supported OCR languages (such as Bengali, Spanish, French, German, Arabic, Hindi, Chinese, Japanese, or Korean) and start an OCR job, `tesseract.js` makes a standard HTTPS GET request to **jsDelivr CDN (`https://cdn.jsdelivr.net`)** to download that language's traineddata file once, then caches it locally for subsequent offline use. **No PDF content, file name, or personal identifier is sent in this request.**
   - **Android builds** bundle all 23 OCR language models inside the package and make no network requests for OCR.
2. **Interface Translations:**
   - UI locale JSON files (`locales/<code >.json`) are loaded from the local application bundle (`app://pdfcut/` on Windows/Linux desktop) or from same-origin static assets on the web app.
3. **Updates Setting:**
   - The *"Check for updates"* toggle in Settings is off by default and stored locally in `localStorage`; PDFCut does not send background update pings or usage telemetry. When installed from the **Microsoft Store**, application updates are managed directly by the Windows Microsoft Store client under Microsoft's platform settings.
4. **System Permissions & Capabilities:**
   - **Windows (Microsoft Store AppX / Desktop):** Declares the standard `runFullTrust` desktop bridge capability required by Electron desktop applications. Inside Electron, all permission requests for camera, microphone, notifications, geolocation, and media devices are programmatically denied (`session.defaultSession.setPermissionRequestHandler(() => false)`), new browser windows are blocked, and navigation outside `app://pdfcut/` is prevented.
   - **Android:** Declares `android.permission.INTERNET` solely as required by the Capacitor local WebView runtime (`https://localhost`), along with user-initiated file intents (`VIEW`/`SEND` for `application/pdf`) and `MediaStore` output to `Documents/PDFCut`. It does not request camera, microphone, contacts, phone state, or location permissions.

---

## 6. Third-Party Services

PDFCut embeds **no** third-party advertising networks, analytics scripts (such as Google Analytics), telemetry agents, crash-reporting SDKs (such as Sentry), or cloud storage SDKs. All PDF engines (`pdf-lib`, `pdf.js`, `@neslinesli93/qpdf-wasm`, `tesseract.js`) execute locally inside the application.

Depending on how you obtain or use PDFCut, standard infrastructure operated by independent third parties may process routine technical connection metadata (such as your IP address and HTTP User-Agent header) under their own privacy policies:

- **Microsoft Store (Microsoft Corporation):** When you download, install, or update PDFCut through the Microsoft Store, Microsoft processes store transaction and installation telemetry according to the [Microsoft Privacy Statement](https://privacy.microsoft.com/privacystatement). NAHER does not receive your personal identity from Microsoft Store installations.
- **jsDelivr CDN (`cdn.jsdelivr.net`):** Only contacted if you manually request a non-English OCR language model in the desktop or web build, governed by the [jsDelivr Privacy Policy](https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net).
- **GitHub & GitHub Pages (GitHub, Inc.):** Hosts the static PDFCut website ([haqueshahida3-cloud.github.io/PDFCut](https://haqueshahida3-cloud.github.io/PDFCut/)) and source repository. The website uses **no cookies, tracking pixels, or analytics scripts**. GitHub processes standard web-server access logs as described in the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

---

## 7. Data Sharing and Disclosure

Because NAHER does not collect, receive, or store your personal data or PDF files:

- We **do not sell, rent, lease, trade, or monetize** user data or documents.
- We **do not share or disclose** personal data or documents with advertisers, data brokers, analytics providers, or affiliates.
- We have **no server-side user database or document repository** that could be disclosed, subpoenaed, or breached.
- Files leave PDFCut only when **you** explicitly save them to disk, print them, or share them through your operating system's share dialog.

If you contact us directly via email (`requirepart@gmail.com`), we use your email address and message solely to reply to your support or privacy inquiry and do not share it with third parties except if strictly required by applicable law.

---

## 8. Data Security

PDFCut protects your documents and information through a defense-in-depth local architecture:

- **Zero Upload Surface:** Processing happens entirely in memory and local workers on your device; there is no cloud API where files are uploaded or queued.
- **Strict Electron Sandboxing:** On Windows and Linux desktop builds, the Electron renderer runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` over a privileged local scheme (`app://pdfcut`). Main-process file reading (`fs:read`) explicitly rejects any file path that was not opened by the user for PDFCut.
- **Strict Content Security Policy (CSP):** Restricts script, worker, style, image, frame, and network sources and disables `object-src` and `form-action`.
- **Strong Document Cryptography:** PDFCut's Protect tool encrypts PDFs locally using **256-bit AES encryption** powered by `qpdf` WebAssembly. Passwords exist only in volatile memory during the operation and are never logged or saved.

---

## 9. Data Retention and Deletion

- **Server-Side Retention:** **None (0 days).** NAHER does not collect or retain personal data or user files on any server.
- **On-Device Retention & How to Delete Your Local Data:** All locally stored settings, recent files, cached OCR models, and history stay on your device under your sole control until you remove them:
  - **Inside PDFCut:** Remove individual entries or clear Recent files on the Home screen, clear job history, or open **Settings → Backup and reset** to reset settings to factory defaults.
  - **On Windows (Microsoft Store AppX):** Open **Windows Settings → Apps → Installed apps → PDFCut → Advanced options → Reset** (or **Uninstall**) to permanently erase all local app storage, IndexedDB files, caches, and logs.
  - **On Windows (NSIS Desktop Installer) & Linux:** Uninstall PDFCut and, if desired, delete `%APPDATA%\PDFCut` (Windows) or `~/.config/PDFCut` (Linux).
  - **On Android:** Clear storage or uninstall PDFCut in **Android Settings → Apps → PDFCut → Storage & cache** (files you explicitly exported to `Documents/PDFCut` remain in your Documents folder until you delete them).
  - **In a Web Browser:** Clear site data (`localStorage`, `IndexedDB`, and cache) in your browser settings.
- **Support Emails:** If you email us at `requirepart@gmail.com`, you may request deletion of your correspondence at any time by emailing us.

---

## 10. Children's Privacy

PDFCut is a general-purpose document productivity tool and is not directed toward children under the age of 13 (or the applicable age of digital consent in your jurisdiction, such as 16 under GDPR). PDFCut does not knowingly collect personal information from children or from any user of any age, in compliance with the U.S. Children's Online Privacy Protection Act (COPPA) and international child-privacy regulations. If you believe a child has sent personal information to us by email, please contact [requirepart@gmail.com](mailto:requirepart@gmail.com) and we will promptly delete that correspondence.

---

## 11. Your Privacy Rights

Depending on where you live — including under the **European Union General Data Protection Regulation (GDPR)**, **UK GDPR**, **California Consumer Privacy Act / California Privacy Rights Act (CCPA/CPRA)**, **Brazil LGPD**, **Canada PIPEDA**, and other applicable data-protection laws — you may have rights to:

- Access and know what personal data is held about you;
- Correct inaccurate personal data;
- Delete / erase your personal data;
- Export / port your data in a structured format;
- Restrict or object to processing; and
- Opt out of the sale or sharing of personal information and be free from discrimination for exercising privacy rights.

Because PDFCut collects **no** personal information on external servers and never sells or shares personal data, NAHER holds no personal profile about your use of the app. You can directly inspect, export (`Export settings`), or delete all local application data on your own device at any time as described in Section 9. For any privacy rights request or question regarding correspondence sent to us, contact us at [requirepart@gmail.com](mailto:requirepart@gmail.com).

---

## 12. Changes to This Privacy Policy

We may update this Privacy Policy from time to time if PDFCut introduces new optional features or if legal or platform requirements change. When we make changes, we will update the **Last Updated** date at the top of this policy and publish the revised text at [https://haqueshahida3-cloud.github.io/PDFCut/legal/privacy/](https://haqueshahida3-cloud.github.io/PDFCut/legal/privacy/) and in `PRIVACY.md` in the repository before any material change takes effect.

---

## 13. Contact Information

If you have any questions, concerns, or requests regarding this Privacy Policy or PDFCut's privacy practices, please contact the developer:

- **Developer / Publisher:** NAHER
- **Product:** PDFCut (Microsoft Store Product ID: `9MTH3JPXKRT7`)
- **Email:** [requirepart@gmail.com](mailto:requirepart@gmail.com)
- **GitHub Repository & Issues:** [https://github.com/haqueshahida3-cloud/PDFCut/issues](https://github.com/haqueshahida3-cloud/PDFCut/issues)
