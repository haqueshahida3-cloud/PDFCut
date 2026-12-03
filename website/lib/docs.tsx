/**
 * Documentation content for PDFCut.
 *
 * Each entry is an MDX-free React node tree so the pages stay typed and can
 * use the shared prose styles. Content is written from the application source:
 * tool ids, flags and behaviour are checked against the repository.
 */
import Link from "next/link";
import type { ReactNode } from "react";

export interface DocSection {
  id: string;
  title: string;
  body: ReactNode;
}

export interface DocPage {
  slug: string;
  title: string;
  description: string;
  group: "Start" | "Install" | "Tools" | "Reference" | "Help";
  sections: DocSection[];
}

const C = ({ children }: { children: ReactNode }) => <code>{children}</code>;

export const docs: DocPage[] = [
  {
    slug: "introduction",
    title: "Introduction to PDFCut",
    description: "What PDFCut is, the four builds, and how the documentation is organised.",
    group: "Start",
    sections: [
      {
        id: "what",
        title: "What PDFCut is",
        body: (
          <>
            <p>
              PDFCut is a free PDF toolkit that runs entirely on your device. It is one application with nineteen tools —
              splitting, merging, a page editor, compression, conversion, OCR, extraction, comparison, annotation and
              redaction, find and replace, form fields, watermarks and numbering, encryption and repair, batch runs,
              workflows, automation, a viewer, plus settings and diagnostics.
            </p>
            <p>
              The same interface runs four ways: as a Windows desktop application, as an Android app, on Linux as a .deb or
              AppImage, and in a browser tab. The PDF engines are the same in every build: <strong>pdf-lib</strong>,{" "}
              <strong>pdf.js</strong>, <strong>qpdf</strong> compiled to WebAssembly, and <strong>Tesseract</strong> for OCR.
            </p>
          </>
        ),
      },
      {
        id: "privacy",
        title: "The privacy model",
        body: (
          <>
            <p>
              There is no document server. Every operation reads the file on your device and writes the result back to your
              device. There are no accounts, no analytics and no watermarks. The only network use is optional: downloading an
              OCR language model or an interface translation the first time you choose it.
            </p>
            <p>
              See <Link href="/security">Privacy &amp; security</Link> for the full account, and{" "}
              <Link href="/legal/privacy">the privacy policy</Link> for the formal version.
            </p>
          </>
        ),
      },
      {
        id: "organisation",
        title: "How these docs are organised",
        body: (
          <ul>
            <li>
              <strong>Getting started</strong> — install and first run.
            </li>
            <li>
              <strong>Tools</strong> — one page per tool explaining options and expected output.
            </li>
            <li>
              <strong>Reference</strong> — the command line, naming rules, file formats and shortcuts.
            </li>
            <li>
              <strong>Help</strong> — FAQ, troubleshooting and security notes.
            </li>
          </ul>
        ),
      },
      {
        id: "requirements",
        title: "Requirements at a glance",
        body: (
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Minimum</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Windows</td>
                <td>Windows 10/11, 64-bit</td>
                <td>NSIS installer or Microsoft Store package</td>
              </tr>
              <tr>
                <td>Android</td>
                <td>Android 8.0 (API 26)</td>
                <td>Debug APK from CI; store release needs signing</td>
              </tr>
              <tr>
                <td>Linux</td>
                <td>Debian 12 / Ubuntu 22.04</td>
                <td>
                  <C>.deb</C> or AppImage; CLI features need qpdf, poppler-utils and tesseract-ocr
                </td>
              </tr>
              <tr>
                <td>Web</td>
                <td>Current Chrome, Edge, Firefox or Safari</td>
                <td>WebAssembly and Web Workers required</td>
              </tr>
            </tbody>
          </table>
        ),
      },
    ],
  },
  {
    slug: "first-run",
    title: "First run",
    description: "The onboarding tour, the dashboard, opening a file and finding everything with the command palette.",
    group: "Start",
    sections: [
      {
        id: "onboarding",
        title: "The tour",
        body: (
          <p>
            On first launch PDFCut shows a short tour of the dashboard, the sidebar and where files go. Dismiss it and it will
            not return. Settings → General lets you replay it.
          </p>
        ),
      },
      {
        id: "dashboard",
        title: "The dashboard",
        body: (
          <>
            <p>
              The home screen lists every tool as a card. Type in the search box to filter by name, description or keyword.
              Pin the tools you use most and they appear at the top.
            </p>
            <p>
              Recent files sit below the grid. A recent file opens with one click if its bytes are still stored — up to
              150 MB on desktop and 64 MB on Android. You can favourite a recent file or remove it.
            </p>
          </>
        ),
      },
      {
        id: "opening",
        title: "Opening a document",
        body: (
          <ul>
            <li>Drag a PDF anywhere onto the window.</li>
            <li>
              Choose a file in any tool’s drop zone, or press <C>Ctrl/Cmd+O</C> to open the viewer.
            </li>
            <li>On desktop, right-click a PDF in your file manager (after <C>pdfcut integrate</C>).</li>
            <li>On Android, use “Open with PDFCut” or share a PDF to PDFCut from any app.</li>
          </ul>
        ),
      },
      {
        id: "palette",
        title: "Command palette and shortcuts",
        body: (
          <>
            <p>
              Press <C>Ctrl/Cmd+K</C> to open the command palette and jump to any tool. Press <C>?</C> to see the full
              shortcut sheet.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Shortcut</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <C>Ctrl/Cmd+K</C>
                  </td>
                  <td>Command palette</td>
                </tr>
                <tr>
                  <td>
                    <C>Ctrl/Cmd+O</C>
                  </td>
                  <td>Open a PDF in the viewer</td>
                </tr>
                <tr>
                  <td>
                    <C>Ctrl/Cmd+P</C>
                  </td>
                  <td>Print the current document</td>
                </tr>
                <tr>
                  <td>
                    <C>Ctrl/Cmd+Z</C> / <C>Ctrl/Cmd+Shift+Z</C>
                  </td>
                  <td>Undo / redo an edit</td>
                </tr>
                <tr>
                  <td>
                    <C>Ctrl/Cmd+,</C>
                  </td>
                  <td>Settings</td>
                </tr>
                <tr>
                  <td>
                    <C>Esc</C>
                  </td>
                  <td>Close the palette, sheet or dialog</td>
                </tr>
              </tbody>
            </table>
          </>
        ),
      },
    ],
  },
  {
    slug: "install-windows",
    title: "Install on Windows",
    description: "Get the PDFCut installer or Microsoft Store package and finish a first launch.",
    group: "Install",
    sections: [
      {
        id: "get",
        title: "Get the build",
        body: (
          <>
            <p>
              Windows builds are produced by the <C>Build PDFCut for Windows</C> workflow in the repository. Open the
              Actions tab, choose the latest successful run and download the artifact.
            </p>
            <ul>
              <li>
                <strong>PDFCut-Setup-1.0.0.exe</strong> — the NSIS installer. Per-user install, no administrator prompt,
                desktop and Start menu shortcuts, and an uninstaller.
              </li>
              <li>
                <strong>.appx</strong> — the Microsoft Store package. Sideloading requires a trusted certificate.
              </li>
            </ul>
          </>
        ),
      },
      {
        id: "install",
        title: "Run the installer",
        body: (
          <>
            <p>
              Double-click the .exe. If SmartScreen shows “Windows protected your PC”, the build is unsigned: choose{" "}
              <strong>More info</strong> and <strong>Run anyway</strong>. The installer lets you choose the installation
              directory and creates shortcuts for the current user.
            </p>
            <p className="rounded-xl border border-line bg-cloud px-4 py-3 text-[0.88rem]">
              Unsigned software is normal for small open-source projects. If you would rather not trust a binary, build it
              yourself with <C>npx electron-builder --win nsis --x64</C>.
            </p>
          </>
        ),
      },
      {
        id: "first-launch",
        title: "First launch",
        body: (
          <p>
            PDFCut opens on the dashboard. Drop a PDF on the window, or right-click a PDF and choose Open with PDFCut once the
            app is installed. Closing the window keeps PDFCut in the tray so a second launch adds the file to the running
            app instead of starting a new one.
          </p>
        ),
      },
      {
        id: "uninstall",
        title: "Uninstall",
        body: (
          <p>
            Windows Settings → Apps → PDFCut → Uninstall. Settings and recent files are removed with the app; exported PDFs in
            your Documents folder are not touched.
          </p>
        ),
      },
    ],
  },
  {
    slug: "install-android",
    title: "Install on Android",
    description: "Install the APK from CI, open PDFs from other apps and find saved results.",
    group: "Install",
    sections: [
      {
        id: "get",
        title: "Get the APK",
        body: (
          <>
            <p>
              The <C>Build PDFCut for Android</C> workflow builds a debug APK on GitHub Actions. Download the{" "}
              <strong>PDFCut-Android-debug</strong> artifact from the latest successful run and extract{" "}
              <C>app-debug.apk</C>.
            </p>
            <p>
              The build targets API 37 (Android 8.0 and newer) and bundles all 23 Tesseract OCR models, so recognition works
              offline in every supported language.
            </p>
          </>
        ),
      },
      {
        id: "sideload",
        title: "Install it",
        body: (
          <ol>
            <li>Transfer the APK to the phone, or download it directly in the browser.</li>
            <li>Allow installs from the browser or file manager when prompted.</li>
            <li>
              Tap the APK, then <strong>Install</strong>. If Play Protect warns about an unknown developer, choose{" "}
              <strong>Install anyway</strong>.
            </li>
            <li>Open PDFCut from the launcher.</li>
          </ol>
        ),
      },
      {
        id: "open-with",
        title: "Open and share PDFs",
        body: (
          <p>
            PDFCut registers for PDF files, so it appears in the <strong>Open with</strong> and <strong>Share</strong> menus.
            Sharing a PDF from Gmail, Drive or a file manager opens it in the viewer. A single incoming PDF opens directly in
            the viewer; several files open the merge screen.
          </p>
        ),
      },
      {
        id: "saving",
        title: "Where results are saved",
        body: (
          <>
            <p>
              Results are saved to <C>Documents/PDFCut</C> using MediaStore. After a save, the message offers{" "}
              <strong>Share</strong> and <strong>Save as…</strong>. On Android 9 and older the system file picker is always
              used.
            </p>
            <p>
              The app is fully offline; no network permission is needed for PDF work. System bars and display cutouts are
              handled with safe-area insets, and the hardware back button closes panels and dialogs before leaving the app.
            </p>
          </>
        ),
      },
      {
        id: "release",
        title: "Building a release",
        body: (
          <>
            <p>
              A store release needs a signing key. Add a <C>signingConfigs</C> block to <C>android/app/build.gradle</C> (or sign
              the APK with <C>apksigner</C>) and run <C>./gradlew bundleRelease</C>. Change the placeholder app id{" "}
              <C>app.pdfcut.android</C> before publishing.
            </p>
          </>
        ),
      },
    ],
  },
  {
    slug: "install-web",
    title: "Use PDFCut in the browser",
    description: "Run the full toolkit in a tab, install it as an app, or self-host the static build.",
    group: "Install",
    sections: [
      {
        id: "run",
        title: "Run it in a tab",
        body: (
          <>
            <p>
              The web build is the same interface with the same engines, compiled for the browser. Open the site and pick a
              tool, or drop a PDF onto the page. Files are read in the tab and the result is downloaded; no document is
              uploaded.
            </p>
            <p>
              PDFCut needs WebAssembly and Web Workers, so use a current version of Chrome, Edge, Firefox or Safari. Shared
              memory is not required.
            </p>
          </>
        ),
      },
      {
        id: "install",
        title: "Install it as an app",
        body: (
          <p>
            The site ships a web app manifest and icons. In Chrome or Edge choose “Install PDFCut” from the address bar menu;
            in Safari use Share → Add to Home Screen. It then opens in its own window and works offline for the cached assets.
          </p>
        ),
      },
      {
        id: "self-host",
        title: "Self-host the build",
        body: (
          <>
            <p>
              Build the application from the repository and serve the <C>dist/</C> folder over HTTPS as static files. The
              custom scheme used by the desktop build is not involved: any static host works.
            </p>
            <pre>
              <code>{`npm install
npm run build
npx serve dist`}</code>
            </pre>
            <p>
              HTTPS is required for WebAssembly, Workers and IndexedDB in most browsers; <C>localhost</C> is exempt while
              developing.
            </p>
          </>
        ),
      },
      {
        id: "limits",
        title: "What differs from the desktop app",
        body: (
          <ul>
            <li>Files come from the file picker and downloads go to your browser’s download folder.</li>
            <li>There is no tray icon, custom title bar or “Open with” integration.</li>
            <li>Folder watching is available in Chromium-based browsers only.</li>
            <li>The CLI is not part of the browser build.</li>
          </ul>
        ),
      },
    ],
  },
  {
    slug: "install-linux",
    title: "Install on Linux",
    description: "The .deb and AppImage packages, the pdfcut command, and file-manager actions.",
    group: "Install",
    sections: [
      {
        id: "deb",
        title: "Debian and Ubuntu (.deb)",
        body: (
          <>
            <pre>
              <code>{`sudo apt update
sudo apt install ./pdfcut_1.0.0_amd64.deb
pdfcut --version`}</code>
            </pre>
            <p>
              Use <C>apt install ./file.deb</C> rather than <C>dpkg -i</C> so dependencies resolve: qpdf, ghostscript,
              tesseract-ocr with English data, poppler-utils and the Electron libraries. The package is tested on Debian 12
              and Ubuntu 24.04.
            </p>
          </>
        ),
      },
      {
        id: "appimage",
        title: "AppImage",
        body: (
          <>
            <pre>
              <code>{`chmod +x PDFCut-1.0.0.AppImage
./PDFCut-1.0.0.AppImage`}</code>
            </pre>
            <p>
              On Ubuntu 24.04 install FUSE once with <C>sudo apt install libfuse2t64</C>, or run with{" "}
              <C>--appimage-extract-and-run</C>. The AppImage contains the app but not the system tools; install qpdf,
              poppler-utils and tesseract-ocr for the CLI features that call them.
            </p>
          </>
        ),
      },
      {
        id: "cli",
        title: "The pdfcut command",
        body: (
          <p>
            <C>/usr/bin/pdfcut</C> is a launcher that runs the bundled CLI without needing a display. That means{" "}
            <C>pdfcut split input.pdf --pages 1-5</C> works over SSH with no X server. See the{" "}
            <Link href="/docs/cli">command-line reference</Link>.
          </p>
        ),
      },
      {
        id: "integrate",
        title: "File manager actions",
        body: (
          <>
            <p>
              Run <C>pdfcut integrate</C> once as your user to add Split, Merge and Compress to Nautilus (GNOME Files) and
              Thunar. Dolphin gets them from the package. Remove them with <C>pdfcut integrate --remove</C>.
            </p>
            <p>
              Restart the file manager afterwards: <C>nautilus -q</C> or <C>thunar -q</C>.
            </p>
          </>
        ),
      },
      {
        id: "build",
        title: "Build from source",
        body: (
          <>
            <pre>
              <code>{`npm install
npm run dist        # .deb and AppImage into release/
npm run dist:deb    # .deb only`}</code>
            </pre>
            <p>
              Requirements: Node.js 20 or newer and internet access the first time for the Electron runtime and packaging
              tools.
            </p>
          </>
        ),
      },
    ],
  },
  {
    slug: "split",
    title: "Split a PDF",
    description: "Page ranges, chunks, bookmarks, size limits, blank pages and text patterns.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "What it does",
        body: (
          <p>
            Split cuts a document into one or more output files. Every mode previews the page count of the result before you
            save, and the work runs in a Web Worker so the window stays responsive on large files.
          </p>
        ),
      },
      {
        id: "modes",
        title: "Split modes",
        body: (
          <table>
            <thead>
              <tr>
                <th>Mode</th>
                <th>Example</th>
                <th>Output</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Page ranges</td>
                <td>
                  <C>1-5, 8, 10-12</C>
                </td>
                <td>One file with those pages, or one file per range with “each range”</td>
              </tr>
              <tr>
                <td>Every N pages</td>
                <td>
                  <C>--every 10</C>
                </td>
                <td>Chunks of ten pages, numbered in order</td>
              </tr>
              <tr>
                <td>Bookmarks</td>
                <td>Chapter outline</td>
                <td>One file per top-level bookmark</td>
              </tr>
              <tr>
                <td>Maximum size</td>
                <td>
                  <C>5 MB</C>
                </td>
                <td>As many files as needed to stay under the limit</td>
              </tr>
              <tr>
                <td>Blank pages</td>
                <td>Scan cleanup</td>
                <td>Removes pages detected as blank</td>
              </tr>
              <tr>
                <td>Text pattern</td>
                <td>
                  <C>Invoice #</C>
                </td>
                <td>Starts a new file each time the pattern is found</td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        id: "ranges",
        title: "Page range syntax",
        body: (
          <>
            <p>
              Ranges are 1-based. Commas separate ranges, a hyphen is inclusive, and spaces are ignored. The special word{" "}
              <C>end</C> or a trailing dash means the last page.
            </p>
            <pre>
              <code>{`1-5          pages 1 through 5
8            only page 8
10-12, 20    two ranges in one file
3-           page 3 to the end`}</code>
            </pre>
          </>
        ),
      },
      {
        id: "cli",
        title: "From the command line",
        body: (
          <pre>
            <code>{`pdfcut split input.pdf --pages 1-5 -o out.pdf
pdfcut split input.pdf --pages 1-3,8 --each
pdfcut split input.pdf --every 10`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "merge",
    title: "Merge PDFs",
    description: "Combine files in order, choose pages per file and write a bookmark for each source.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "What it does",
        body: (
          <p>
            Merge combines any number of PDFs into one document. Files are reordered by dragging, and each file can
            contribute only a page range. A bookmark is written for every source file so the result stays navigable in any
            reader.
          </p>
        ),
      },
      {
        id: "steps",
        title: "Merging a set of files",
        body: (
          <ol>
            <li>Drop the files onto the Merge tool, or choose them.</li>
            <li>Drag to set the order. The list shows page counts so you can check each file.</li>
            <li>Optionally limit a file to a range such as 2-6.</li>
            <li>
              Press <strong>Merge</strong>. The result is downloaded (or saved to Documents/PDFCut on Android).
            </li>
          </ol>
        ),
      },
      {
        id: "bookmarks",
        title: "Bookmarks and outlines",
        body: (
          <p>
            The merge writes a top-level outline entry per file named after the source. Existing outlines inside each file
            are kept where the PDF engine can preserve them.
          </p>
        ),
      },
      {
        id: "cli",
        title: "From the command line",
        body: (
          <pre>
            <code>{`pdfcut merge a.pdf b.pdf c.pdf -o merged.pdf`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "page-editor",
    title: "Page editor",
    description: "Rotate, delete, duplicate, crop, insert blanks, split in half, N-up and booklet.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "A visual editor for page structure",
        body: (
          <p>
            The page editor changes the pages themselves: their order, orientation, size and arrangement. All edits are
            operations on the original document — pages are not re-rendered unless you explicitly rasterize them.
          </p>
        ),
      },
      {
        id: "actions",
        title: "Page actions",
        body: (
          <ul>
            <li>
              <strong>Rotate</strong> any page in 90° steps.
            </li>
            <li>
              <strong>Delete</strong> pages, with a confirmation that shows how many remain.
            </li>
            <li>
              <strong>Duplicate</strong> a page, for example to make a signature page for each section.
            </li>
            <li>
              <strong>Insert blank</strong> pages anywhere, at the size of the neighbouring page.
            </li>
            <li>
              <strong>Split in half</strong> a double-page scan into two separate pages.
            </li>
            <li>
              <strong>Crop</strong> to content, to a margin, or to a custom box.
            </li>
            <li>
              <strong>Reorder</strong> by dragging thumbnails, or select several and move them together.
            </li>
          </ul>
        ),
      },
      {
        id: "imposition",
        title: "N-up and booklets",
        body: (
          <>
            <p>
              N-up places several pages on each sheet — two, four, six or nine — with a chosen paper size. Booklet imposition
              arranges pages so a printed stack folds into a booklet in reading order.
            </p>
            <p>Both work on a page range, so a 200-page manual can become a printable 50-sheet booklet.</p>
          </>
        ),
      },
      {
        id: "undo",
        title: "Undo, autosave and recovery",
        body: (
          <p>
            Every edit can be undone and redone without a limit. The editor autosaves its state, so if the app closes
            unexpectedly the document and its pending edits are recovered the next time you open the tool.
          </p>
        ),
      },
    ],
  },
  {
    slug: "compress",
    title: "Compress a PDF",
    description: "Lossless rebuild, light/medium/strong presets, custom quality and a target file size.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "Two ways to get smaller",
        body: (
          <>
            <p>
              <strong>Lossless</strong> rebuilds the file structure and removes unused objects without touching quality. It
              keeps text crisp and works best on files that were saved many times.
            </p>
            <p>
              <strong>Raster</strong> presets render each page to an image at a chosen scale and quality — the strongest
              reductions, at the cost of selectable text. Use it for scans and image-heavy documents.
            </p>
          </>
        ),
      },
      {
        id: "presets",
        title: "Presets",
        body: (
          <table>
            <thead>
              <tr>
                <th>Preset</th>
                <th>Scale</th>
                <th>Quality</th>
                <th>Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Lossless</td>
                <td>—</td>
                <td>—</td>
                <td>Text PDFs, already-optimised files</td>
              </tr>
              <tr>
                <td>Light</td>
                <td>1.5×</td>
                <td>0.78</td>
                <td>Letters and reports that must stay readable</td>
              </tr>
              <tr>
                <td>Medium</td>
                <td>1.2×</td>
                <td>0.62</td>
                <td>Everyday sharing</td>
              </tr>
              <tr>
                <td>Strong</td>
                <td>1×</td>
                <td>0.45</td>
                <td>Hard size limits, email attachments</td>
              </tr>
              <tr>
                <td>Custom</td>
                <td>you choose</td>
                <td>you choose</td>
                <td>Fine control over the trade-off</td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        id: "target",
        title: "Target file size",
        body: (
          <p>
            Set a maximum size in megabytes and PDFCut chooses settings that fit, previewing the result before you save. The
            preview shows real before/after sizes, not estimates.
          </p>
        ),
      },
      {
        id: "note",
        title: "What happens to text",
        body: (
          <p>
            Raster presets turn pages into images. That is what makes them so effective, and it also means the result is no
            longer searchable or selectable. If you need both, run OCR afterwards to add an invisible text layer.
          </p>
        ),
      },
    ],
  },
  {
    slug: "convert",
    title: "Convert",
    description: "PDF to images, text, Markdown and HTML; images and text to PDF.",
    group: "Tools",
    sections: [
      {
        id: "from-pdf",
        title: "From PDF",
        body: (
          <ul>
            <li>
              <strong>PNG, JPEG, WebP</strong> — one image per page, bundled in a ZIP. Choose the range and resolution.
            </li>
            <li>
              <strong>Text</strong> — the text layer, page by page, with form feeds.
            </li>
            <li>
              <strong>Markdown</strong> — headings inferred from font sizes, with page breaks as horizontal rules.
            </li>
            <li>
              <strong>HTML</strong> — a self-contained page with the document text.
            </li>
          </ul>
        ),
      },
      {
        id: "to-pdf",
        title: "To PDF",
        body: (
          <ul>
            <li>
              <strong>Images</strong> — PNG, JPEG and WebP become pages sized to the images or to a paper size.
            </li>
            <li>
              <strong>Text and Markdown</strong> — headings, lists, bold and italics are rendered into a clean layout.
            </li>
          </ul>
        ),
      },
      {
        id: "formats",
        title: "Format notes",
        body: (
          <p>
            Rasterising uses the pdf.js renderer, so what you see in the viewer is what you export. Text conversion reads the
            embedded text layer: for scans, run OCR first.
          </p>
        ),
      },
      {
        id: "cli",
        title: "From the command line",
        body: (
          <pre>
            <code>{`pdfcut convert notes.txt -o notes.pdf`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "ocr",
    title: "OCR — make scans searchable",
    description: "Tesseract recognition offline, text output and searchable PDFs with an invisible text layer.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "What OCR does",
        body: (
          <p>
            Optical character recognition turns pictures of text into real text. PDFCut offers two outputs: plain text, and a
            <strong> searchable PDF</strong> — the original scan with an invisible text layer placed over each word, so search,
            selection and copy work while the page looks untouched.
          </p>
        ),
      },
      {
        id: "languages",
        title: "Languages",
        body: (
          <>
            <p>
              English ships with every build. The Android app bundles 23 Tesseract models so recognition works with no network:
              English, Spanish, French, German, Italian, Portuguese, Dutch, Russian, Arabic, Persian, Urdu, Hindi, Bengali,
              Tamil, Simplified and Traditional Chinese, Japanese, Korean, Thai, Vietnamese, Indonesian, Turkish and Polish.
            </p>
            <p>
              Desktop and web builds download a model once when you pick a language that is not installed, then serve it from
              the local cache. Combine languages with <C>+</C>, for example <C>ben+eng</C> for a bilingual form.
            </p>
          </>
        ),
      },
      {
        id: "quality",
        title: "Getting good results",
        body: (
          <ul>
            <li>Scan at 300 dpi or higher if possible.</li>
            <li>Keep “enhance” on: it increases contrast and deskews slightly crooked pages.</li>
            <li>Recognise one page first, check the text, then run the whole document.</li>
            <li>Use the right language; adding a second language slows recognition slightly.</li>
          </ul>
        ),
      },
      {
        id: "cli",
        title: "From the command line",
        body: (
          <pre>
            <code>{`pdfcut ocr scan.pdf -l eng -o searchable.pdf`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "extract",
    title: "Extract text, tables and attachments",
    description: "All text, CSV tables, embedded attachments and hard document facts.",
    group: "Tools",
    sections: [
      {
        id: "text",
        title: "Text and tables",
        body: (
          <p>
            Extract exports every text layer with page markers. Table detection groups text by coordinate, so bordered and
            borderless tables from word processors are both found, and each becomes a CSV.
          </p>
        ),
      },
      {
        id: "attachments",
        title: "Attachments and facts",
        body: (
          <p>
            Files embedded inside the PDF (invoices with XML, portfolios) can be exported. The facts panel reports page count,
            page sizes, fonts, image counts and metadata without changing the document.
          </p>
        ),
      },
    ],
  },
  {
    slug: "compare",
    title: "Compare two PDFs",
    description: "Text diff and visual diff between two versions of a document.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "Side by side",
        body: (
          <p>
            Load an original and a revised document. The text diff lists added and removed lines with their pages; the visual
            diff renders matching pages and highlights the regions where they differ.
          </p>
        ),
      },
      {
        id: "uses",
        title: "Typical uses",
        body: (
          <ul>
            <li>Confirm exactly what changed between two drafts of a contract.</li>
            <li>Check that a re-signed document only changed the signature page.</li>
            <li>Spot a re-generated invoice that is not identical to the original.</li>
          </ul>
        ),
      },
    ],
  },
  {
    slug: "annotate",
    title: "Annotate, sign and redact",
    description: "Highlights, ink, notes, signatures, and permanent redaction with pattern matching.",
    group: "Tools",
    sections: [
      {
        id: "marks",
        title: "Annotations",
        body: (
          <ul>
            <li>Highlight, rectangle and freehand ink.</li>
            <li>Text boxes and sticky notes.</li>
            <li>Typed signatures and drawn signatures with a pen, mouse or finger.</li>
          </ul>
        ),
      },
      {
        id: "redaction",
        title: "Permanent redaction",
        body: (
          <>
            <p>
              Redaction is not a black rectangle drawn on top. The affected pages are rasterized, the boxes are burned into the
              pixels, and the pages are rebuilt — so the text underneath no longer exists in the file.
            </p>
            <p>
              Find-and-redact patterns can mark every email address, phone number, card-like number or ID in one pass, or your
              own regular expression.
            </p>
            <p className="rounded-xl border border-line bg-cloud px-4 py-3 text-[0.88rem]">
              After redacting, search the output for the removed text to confirm it is gone before you send the file on.
            </p>
          </>
        ),
      },
      {
        id: "signature",
        title: "Signatures",
        body: (
          <p>
            Draw a signature with a finger or pointer, or type one in a script font. Place it on a page and adjust the size.
            Signatures added this way are visual annotations; PDFCut does not yet create cryptographic (PKCS#12) signatures.
          </p>
        ),
      },
    ],
  },
  {
    slug: "find-replace",
    title: "Find and replace",
    description: "Replace visible text across a document. Only affected pages are rebuilt.",
    group: "Tools",
    sections: [
      {
        id: "how",
        title: "How it works",
        body: (
          <>
            <p>
              Enter the text to find and the replacement. <strong>Scan</strong> lists every match with its page.{" "}
              <strong>Replace all</strong> rebuilds only the pages that change; untouched pages keep their original text and
              quality.
            </p>
            <p>
              Edited pages become image-only by design — that is what guarantees the old text is really gone. For a document
              that must stay selectable everywhere, consider editing the source document instead.
            </p>
          </>
        ),
      },
    ],
  },
  {
    slug: "forms",
    title: "Form fields",
    description: "Create text and checkbox fields, fill existing forms and flatten them.",
    group: "Tools",
    sections: [
      {
        id: "create",
        title: "Creating fields",
        body: (
          <p>
            Add text or checkbox fields to any page, give them a name and position, then save. The result is a standard
            AcroForm that opens in any reader.
          </p>
        ),
      },
      {
        id: "fill",
        title: "Filling and flattening",
        body: (
          <p>
            Existing fields are listed for filling. Flattening removes the form layer and burns the values into the page, so
            they print and copy like ordinary text and can no longer be edited.
          </p>
        ),
      },
    ],
  },
  {
    slug: "stamp",
    title: "Watermarks, numbers and Bates",
    description: "Text watermarks, page numbers, headers, footers and Bates numbering.",
    group: "Tools",
    sections: [
      {
        id: "watermark",
        title: "Watermarks",
        body: (
          <p>
            Add diagonal or straight text watermarks such as DRAFT or CONFIDENTIAL, with a chosen font size, opacity and
            position. Stamps are vector text, so they stay sharp and add almost nothing to the file size.
          </p>
        ),
      },
      {
        id: "numbers",
        title: "Page numbers and headers",
        body: (
          <p>
            Number pages in any format — 1, Page 1 of 40, or 1/40 — in a header or footer, on a chosen range. Headers and
            footers support tokens such as the document title and date.
          </p>
        ),
      },
      {
        id: "bates",
        title: "Bates numbering",
        body: (
          <p>
            Bates stamping gives each page a unique sequential identifier with a prefix, for example{" "}
            <C>ABC-000123</C>, as used in legal discovery and medical records.
          </p>
        ),
      },
    ],
  },
  {
    slug: "security",
    title: "Security features",
    description: "AES-256 passwords, permissions, metadata cleaning, repair and linearization.",
    group: "Tools",
    sections: [
      {
        id: "encryption",
        title: "Encryption",
        body: (
          <p>
            Add an open password and choose permissions: printing, copying, modifying and annotating. Encryption uses qpdf
            compiled to WebAssembly with AES-256, so it runs offline in every build, including Android and the browser.
          </p>
        ),
      },
      {
        id: "remove",
        title: "Removing a password",
        body: (
          <p>
            For documents you own, enter the password and PDFCut writes a decrypted copy. It cannot break encryption on files
            you do not have the password for — and should not be used that way.
          </p>
        ),
      },
      {
        id: "metadata",
        title: "Metadata and safe sharing",
        body: (
          <p>
            The metadata editor reads and rewrites title, author, subject and keywords. A safe-share copy strips identifying
            metadata, which is often more revealing than people expect — author names, original file paths and software
            versions all hide in there.
          </p>
        ),
      },
      {
        id: "repair",
        title: "Repair and linearize",
        body: (
          <p>
            Repair rebuilds a damaged cross-reference table so a file that will not open can often be rescued. Linearization
            reorganises a PDF for fast viewing over the web: the first page can render before the rest is downloaded.
          </p>
        ),
      },
    ],
  },
  {
    slug: "batch",
    title: "Batch and workflows",
    description: "Apply an operation to many files, and chain steps into reusable workflows.",
    group: "Tools",
    sections: [
      {
        id: "batch",
        title: "Batch runs",
        body: (
          <p>
            Choose an operation, add any number of files, and run it once. Each file is processed independently with its own
            result and error entry, so one bad file never stops the batch. The report lists what succeeded and names the
            reason for anything that failed.
          </p>
        ),
      },
      {
        id: "workflows",
        title: "Workflows",
        body: (
          <p>
            A workflow is an ordered list of operations — for example split, compress and watermark — saved for reuse. Run it
            on a single file, a folder or a batch.
          </p>
        ),
      },
      {
        id: "watch",
        title: "Watching a folder",
        body: (
          <p>
            In Chromium-based browsers, point PDFCut at a folder and it processes new PDFs as they arrive. For scheduled,
            unattended processing on a server, use the CLI with cron or a systemd timer instead.
          </p>
        ),
      },
    ],
  },
  {
    slug: "automation",
    title: "Naming rules and automation",
    description: "Naming templates with live preview, duplicate detection, history and scheduling.",
    group: "Tools",
    sections: [
      {
        id: "naming",
        title: "Naming rules",
        body: (
          <>
            <p>Build output names from tokens, with a live preview that updates as you type:</p>
            <table>
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Meaning</th>
                  <th>Example result</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <C>{"{name}"}</C>
                  </td>
                  <td>Original name without extension</td>
                  <td>Invoice 2026</td>
                </tr>
                <tr>
                  <td>
                    <C>{"{op}"}</C>
                  </td>
                  <td>The operation performed</td>
                  <td>clean</td>
                </tr>
                <tr>
                  <td>
                    <C>{"{index:3}"}</C>
                  </td>
                  <td>Zero-padded counter</td>
                  <td>001</td>
                </tr>
                <tr>
                  <td>
                    <C>{"{date}"}</C>
                  </td>
                  <td>Today’s date</td>
                  <td>2026-12-03</td>
                </tr>
              </tbody>
            </table>
            <p>
              A rule like <C>{"{name}-{op}"}</C> turns “Invoice 2026.pdf” into “Invoice 2026-clean.pdf”.
            </p>
          </>
        ),
      },
      {
        id: "duplicates",
        title: "Duplicate detection",
        body: (
          <p>
            Files are compared by SHA-256 of their bytes, so two documents with the same content are found even when the names
            differ.
          </p>
        ),
      },
      {
        id: "history",
        title: "History and retry",
        body: (
          <p>
            The operation history records completed and failed jobs for the session, with a retry for failures.
          </p>
        ),
      },
      {
        id: "schedule",
        title: "Scheduling",
        body: (
          <>
            <p>
              Inside the desktop window there is no scheduler yet. For unattended runs use the CLI from cron or a systemd
              timer:
            </p>
            <pre>
              <code>{`# every 15 minutes
*/15 * * * * pdfcut watch ~/inbox --once`}</code>
            </pre>
          </>
        ),
      },
    ],
  },
  {
    slug: "viewer",
    title: "Viewer",
    description: "Tabs, layouts, search, bookmarks, presentation, read-aloud and reading progress.",
    group: "Tools",
    sections: [
      {
        id: "overview",
        title: "Reading documents",
        body: (
          <p>
            The viewer opens one or more PDFs in tabs. Pages are virtualized and rendered lazily, so a thousand-page manual
            opens without freezing, and only the pages on screen are held in memory at full resolution.
          </p>
        ),
      },
      {
        id: "layouts",
        title: "Layouts and zoom",
        body: (
          <ul>
            <li>Scroll, single-page and two-page layouts.</li>
            <li>Zoom, fit-width and fit-page, plus a page thumbnail sidebar.</li>
            <li>Split view to read two parts of a document, or two documents, side by side.</li>
            <li>Dark and sepia modes that dim the page itself for night reading.</li>
          </ul>
        ),
      },
      {
        id: "search",
        title: "Search and bookmarks",
        body: (
          <p>
            Search finds text and highlights every hit, jumping between pages. Bookmarks from the document outline appear in
            the sidebar; you can also jump to any page number directly.
          </p>
        ),
      },
      {
        id: "reading",
        title: "Long-document features",
        body: (
          <ul>
            <li>Presentation mode for showing pages full-screen.</li>
            <li>Auto-scroll at a chosen speed.</li>
            <li>Read-aloud with the system voice.</li>
            <li>Focus mode to hide the chrome.</li>
            <li>Reading progress is remembered per document.</li>
            <li>Print, including save-to-PDF through the system print dialog.</li>
          </ul>
        ),
      },
    ],
  },
  {
    slug: "settings",
    title: "Settings",
    description: "Themes, wallpapers, language, motion, performance, memory and backup.",
    group: "Tools",
    sections: [
      {
        id: "appearance",
        title: "Appearance",
        body: (
          <p>
            Choose light, dark, AMOLED or follow the system, with an optional night schedule. There are twenty accent colours
            and a custom theme editor with JSON import and export. Ten wallpapers, density and font settings are also here.
          </p>
        ),
      },
      {
        id: "language",
        title: "Language",
        body: (
          <p>
            The interface is translated into 210 locales. Nine are translated by hand — English, Spanish, French, German,
            Arabic, Urdu, Bengali, Hindi and Simplified Chinese — and the rest fall back to English for missing keys.
            Right-to-left layout is applied automatically for Arabic, Urdu, Hebrew and Persian.
          </p>
        ),
      },
      {
        id: "performance",
        title: "Motion and performance",
        body: (
          <p>
            Performance mode disables blur and heavy animation, reduces caches and is switched on automatically on machines
            with 4.5 GB of RAM or less. The memory limit for opening large files is set here too; files above it are rejected
            with a clear message rather than crashing the app.
          </p>
        ),
      },
      {
        id: "backup",
        title: "Backup and restore",
        body: (
          <p>
            Settings can be exported to a JSON file and imported on another installation. Recent files and history are not
            included.
          </p>
        ),
      },
      {
        id: "desktop",
        title: "Desktop integration",
        body: (
          <p>
            On Linux, Settings → Desktop integration adds the file-manager right-click actions without using the terminal.
          </p>
        ),
      },
    ],
  },
  {
    slug: "cli",
    title: "Command-line reference",
    description: "Run pdfcut without a window: split, merge, compress, convert, protect, repair, OCR and watch.",
    group: "Reference",
    sections: [
      {
        id: "overview",
        title: "The same binary",
        body: (
          <p>
            On Linux, <C>/usr/bin/pdfcut</C> runs command-line tasks through the bundled runtime with no display required. From
            a source checkout, use <C>npm run cli --</C> before the command.
          </p>
        ),
      },
      {
        id: "commands",
        title: "Commands",
        body: (
          <pre>
            <code>{`pdfcut info input.pdf
pdfcut split input.pdf --pages 1-5 -o out.pdf
pdfcut split input.pdf --pages 1-3,8 --each
pdfcut split input.pdf --every 10
pdfcut merge a.pdf b.pdf c.pdf -o merged.pdf
pdfcut compress input.pdf -o smaller.pdf
pdfcut convert notes.txt -o notes.pdf
pdfcut protect input.pdf --user secret -o locked.pdf
pdfcut repair broken.pdf -o fixed.pdf
pdfcut ocr scan.pdf -l eng -o searchable.pdf
pdfcut watch <folder>             # process a folder, or --once
pdfcut integrate                  # file-manager actions
pdfcut --help | --version`}</code>
          </pre>
        ),
      },
      {
        id: "external",
        title: "External tools",
        body: (
          <p>
            <C>protect</C> and <C>repair</C> use qpdf; <C>ocr</C> uses poppler-utils and tesseract. If one is missing the
            command says which package to install. The desktop app itself does not need them for these features, because it
            uses the WebAssembly builds.
          </p>
        ),
      },
      {
        id: "open",
        title: "Opening the app",
        body: (
          <pre>
            <code>{`pdfcut paper.pdf                   # open the viewer with a file
pdfcut --open-tool split paper.pdf # open Split with the file loaded`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "naming-rules",
    title: "Naming rules reference",
    description: "Tokens for building output file names, with examples.",
    group: "Reference",
    sections: [
      {
        id: "tokens",
        title: "Tokens",
        body: (
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Output</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <C>{"{name}"}</C>
                </td>
                <td>Source name without extension</td>
              </tr>
              <tr>
                <td>
                  <C>{"{op}"}</C>
                </td>
                <td>Operation label</td>
              </tr>
              <tr>
                <td>
                  <C>{"{index}"}</C> or <C>{"{index:N}"}</C>
                </td>
                <td>Counter, optionally zero-padded to N digits</td>
              </tr>
              <tr>
                <td>
                  <C>{"{date}"}</C>
                </td>
                <td>ISO date, 2026-12-03</td>
              </tr>
              <tr>
                <td>
                  <C>{"{ext}"}</C>
                </td>
                <td>Extension without the dot</td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        id: "examples",
        title: "Examples",
        body: (
          <pre>
            <code>{`{name}-{op}        → Invoice 2026-clean.pdf
{index:3}_{name}   → 001_Invoice 2026.pdf
{date}_{name}      → 2026-12-03_Invoice 2026.pdf`}</code>
          </pre>
        ),
      },
    ],
  },
  {
    slug: "file-formats",
    title: "Formats and compatibility",
    description: "What PDFCut reads and writes, and which standards it follows.",
    group: "Reference",
    sections: [
      {
        id: "read",
        title: "Reads",
        body: (
          <p>
            PDF (including encrypted files when you know the password), plus PNG, JPEG and WebP images and plain text or
            Markdown when building a PDF. CJK character maps, the standard fonts and JPEG 2000 / JBIG2 decoders ship with the
            app.
          </p>
        ),
      },
      {
        id: "write",
        title: "Writes",
        body: (
          <ul>
            <li>PDF, with optional AES-256 encryption</li>
            <li>PNG, JPEG and WebP images, in a ZIP</li>
            <li>Text, Markdown and HTML</li>
            <li>CSV for extracted tables</li>
            <li>JSON for settings, diagnostic reports and the CLI’s info output</li>
          </ul>
        ),
      },
      {
        id: "standards",
        title: "Standards",
        body: (
          <p>
            Output is standard PDF 1.7 with AcroForm fields where relevant. PDF/A archival conversion and PDF/X print
            profiles are not implemented.
          </p>
        ),
      },
    ],
  },
  {
    slug: "faq",
    title: "FAQ",
    description: "Common questions about privacy, pricing, platforms and features.",
    group: "Help",
    sections: [
      {
        id: "privacy",
        title: "Where do my files go?",
        body: (
          <p>
            Nowhere. PDFCut processes documents on your device and has no server that receives them. See{" "}
            <Link href="/security">Privacy &amp; security</Link>.
          </p>
        ),
      },
      {
        id: "price",
        title: "Is anything paid?",
        body: (
          <p>
            No. Every tool is available to everyone, with no watermark, account or page limit.
          </p>
        ),
      },
      {
        id: "platforms",
        title: "Which platforms are supported?",
        body: (
          <p>
            Windows 10/11, Android 8.0+, Debian/Ubuntu and any distribution via AppImage, and modern browsers. See{" "}
            <Link href="/download">Download</Link>.
          </p>
        ),
      },
      {
        id: "not-included",
        title: "What is not included?",
        body: (
          <ul>
            <li>Cryptographic (PKCS#12) digital signatures and verification</li>
            <li>PDF/A archival conversion and PDF/X print profiles</li>
            <li>Office, EPUB or TIFF conversion</li>
            <li>Scanner (SANE) support</li>
            <li>RPM and pacman packages (build with electron-builder when needed)</li>
            <li>Editing existing text in place</li>
          </ul>
        ),
      },
      {
        id: "support",
        title: "How do I report a problem?",
        body: (
          <p>
            Open an issue on GitHub with the PDFCut version, the platform, and — if possible — a document that reproduces the
            problem with any sensitive content removed.
          </p>
        ),
      },
    ],
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description: "Fixes for installs, missing tools, OCR languages, the tray and large files.",
    group: "Help",
    sections: [
      {
        id: "command-not-found",
        title: "pdfcut: command not found",
        body: (
          <p>
            The install did not finish. Check the output of <C>sudo apt install ./pdfcut_1.0.0_amd64.deb</C>, run{" "}
            <C>sudo apt update</C> and try again, then verify with <C>dpkg -l pdfcut</C> and{" "}
            <C>readlink -f /usr/bin/pdfcut</C> (it should point at <C>/opt/PDFCut/pdfcut</C>).
          </p>
        ),
      },
      {
        id: "missing-tools",
        title: "“qpdf is not installed” or OCR fails",
        body: (
          <p>
            Install the system tools: <C>sudo apt install qpdf poppler-utils tesseract-ocr tesseract-ocr-eng</C>. The desktop
            app uses its bundled WebAssembly engines for these features, so this only affects the CLI commands that shell out.
          </p>
        ),
      },
      {
        id: "ocr-language",
        title: "An OCR language is missing",
        body: (
          <p>
            Install the language pack, for example <C>sudo apt install tesseract-ocr-ben</C>, or pick the language in the app
            and let it download the model once. The Android build includes all models already.
          </p>
        ),
      },
      {
        id: "no-window",
        title: "The window does not appear",
        body: (
          <p>
            Start PDFCut from a terminal to see the error. Logs are in <C>~/.config/PDFCut/logs/pdfcut.log</C>. On a system
            without a tray, closing the window quits the app.
          </p>
        ),
      },
      {
        id: "file-manager",
        title: "Right-click actions are missing",
        body: (
          <p>
            Run <C>pdfcut integrate</C>, then restart Nautilus with <C>nautilus -q</C> or Thunar with <C>thunar -q</C>. Dolphin
            gets the actions from the package itself.
          </p>
        ),
      },
      {
        id: "large-files",
        title: "Large files are rejected",
        body: (
          <p>
            The memory limit is in Settings → Motion and performance. Raise it, or split the file first with the CLI, which
            streams without holding the whole document on the UI thread.
          </p>
        ),
      },
      {
        id: "appimage",
        title: "The AppImage will not start on Ubuntu 24.04",
        body: (
          <p>
            Install FUSE: <C>sudo apt install libfuse2t64</C>, or run with <C>--appimage-extract-and-run</C>.
          </p>
        ),
      },
    ],
  },
];

export const docGroups: DocPage["group"][] = ["Start", "Install", "Tools", "Reference", "Help"];

export function docBySlug(slug: string): DocPage | undefined {
  return docs.find((d) => d.slug === slug);
}
