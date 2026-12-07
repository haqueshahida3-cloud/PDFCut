import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { PageHero } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Official Privacy Policy for PDFCut by NAHER: local-only PDF processing, no accounts, no document uploads, no analytics, and no telemetry.",
  alternates: { canonical: canonicalPath("/legal/privacy") },
};

const effectiveDate = "December 7, 2026";

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal · Official Privacy Policy"
        title="Privacy Policy — PDFCut"
        lede={
          <p>
            Effective date &amp; last updated: <strong>{effectiveDate}</strong>. Published by <strong>NAHER</strong> for{" "}
            <strong>PDFCut</strong> (Microsoft Store Product ID: <code>9MTH3JPXKRT7</code> · Package Identity:{" "}
            <code>NAHER.PDFCut</code>). Contact:{" "}
            <a href="mailto:requirepart@gmail.com" className="underline">
              requirepart@gmail.com
            </a>
            .
          </p>
        }
      />

      <div className="wrap-narrow py-16 sm:py-20">
        <article className="prose-docs">
          <div className="rounded-2xl border border-mint-100 bg-mint-50 p-5 text-[0.92rem] leading-relaxed text-mint-700">
            <strong className="text-mint-700">Summary.</strong> PDFCut does not collect, transmit, store on external
            servers, sell, or share your personal information or your PDF documents. It has no account system, no
            sign-in, no advertisements, no analytics SDKs, no telemetry, and no remote crash reporting. Every PDF
            operation — viewing, splitting, merging, reordering, compressing, converting, OCR, annotating, form filling,
            redacting, repairing, and AES-256 encryption — runs locally on your own device.
          </div>

          <h2 id="scope">1. Scope of This Privacy Policy</h2>
          <p>
            This Privacy Policy explains how <strong>NAHER</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or
            &ldquo;our&rdquo;) handles information in connection with:
          </p>
          <ol>
            <li>
              <strong>PDFCut for Windows</strong> — distributed via the Microsoft Store (Product ID{" "}
              <code>9MTH3JPXKRT7</code>, Package Identity <code>NAHER.PDFCut</code>) and as a standalone Windows x64
              installer;
            </li>
            <li>
              <strong>PDFCut for Linux</strong> — Debian/Ubuntu (<code>.deb</code>) and AppImage desktop builds and
              bundled <code>pdfcut</code> command-line interface;
            </li>
            <li>
              <strong>PDFCut for Android</strong> — Capacitor-based Android application;
            </li>
            <li>
              <strong>PDFCut Web Application &amp; Website</strong> — hosted at{" "}
              <a href="https://haqueshahida3-cloud.github.io/PDFCut/" target="_blank" rel="noreferrer noopener">
                haqueshahida3-cloud.github.io/PDFCut
              </a>
              ; and
            </li>
            <li>
              <strong>Open-Source Repository</strong> — published at{" "}
              <a href="https://github.com/haqueshahida3-cloud/PDFCut" target="_blank" rel="noreferrer noopener">
                github.com/haqueshahida3-cloud/PDFCut
              </a>
              .
            </li>
          </ol>
          <p>
            This policy does not govern third-party websites or platforms that you access independently (such as
            Microsoft Store, GitHub, or jsDelivr), which operate under their own privacy policies.
          </p>

          <h2 id="collection">2. Information Collection</h2>
          <p>
            <strong>PDFCut does not collect personal information.</strong> Specifically, NAHER does not collect,
            harvest, or receive:
          </p>
          <ul>
            <li>
              <strong>Identity or contact data:</strong> names, email addresses, phone numbers, postal addresses,
              usernames, or passwords (PDFCut has no user registration or account system);
            </li>
            <li>
              <strong>Financial or billing data:</strong> credit card numbers, bank details, or payment identifiers
              inside the application;
            </li>
            <li>
              <strong>Document data:</strong> PDF files, images, text files, page thumbnails, extracted text,
              annotations, passwords used to encrypt/decrypt PDFs, file names, file paths, or document metadata;
            </li>
            <li>
              <strong>Device or network identifiers:</strong> IP addresses, MAC addresses, Windows Advertising IDs,
              hardware serial numbers, or installation UUIDs;
            </li>
            <li>
              <strong>Usage analytics or telemetry:</strong> clickstreams, feature-usage counters, session recordings,
              heatmaps, or background heartbeats;
            </li>
            <li>
              <strong>Remote crash reports or diagnostics:</strong> automatic crash dumps or error telemetry sent to
              NAHER or any third-party vendor;
            </li>
            <li>
              <strong>Sensitive device sensors:</strong> camera, microphone, contacts, precise or coarse geolocation, or
              background location.
            </li>
          </ul>
          <p>
            If you voluntarily email us at{" "}
            <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a> or open an issue on our public GitHub
            repository, we receive only the information you choose to include in your message so we can respond to your
            inquiry.
          </p>

          <h2 id="documents">3. Local File &amp; PDF Processing</h2>
          <p>
            <strong>Your files never leave your device.</strong> When you open or drop a document into PDFCut:
          </p>
          <ul>
            <li>
              All processing executes <strong>100% locally on your computer or mobile device</strong> using bundled
              client-side engines: <code>pdf-lib</code>, <code>pdf.js</code>, <code>qpdf</code> (compiled to
              WebAssembly), <code>tesseract.js</code> (WebAssembly OCR), and local Web Workers.
            </li>
            <li>
              No PDF file, page image, OCR output, redaction target, password, or document metadata is ever uploaded to
              NAHER or any cloud processing server.
            </li>
            <li>
              Document contents are never used for artificial intelligence or machine-learning model training,
              profiling, or advertising.
            </li>
            <li>
              Output files are written solely to locations you initiate and control: your chosen destination in the
              native Save dialog (defaulting to <code>Downloads</code> on Windows and Linux),{" "}
              <code>Documents/PDFCut</code> or the system picker/share sheet on Android, or your browser&rsquo;s
              download folder on the web.
            </li>
          </ul>

          <h2 id="local">4. Local Data Storage on Your Device</h2>
          <p>
            To provide a convenient user experience, PDFCut stores limited application state{" "}
            <strong>exclusively on your own device</strong>. None of this data is transmitted over the internet by
            PDFCut:
          </p>
          <table>
            <thead>
              <tr>
                <th>Data Category</th>
                <th>What Is Stored</th>
                <th>Purpose</th>
                <th>Local Location</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Application Settings</td>
                <td>
                  Theme, accent color, font size, UI language, accessibility &amp; performance options (
                  <code>pdfcut-settings</code>)
                </td>
                <td>Preserve appearance and workflow preferences across launches</td>
                <td>
                  Local WebView / browser <code>localStorage</code>
                </td>
              </tr>
              <tr>
                <td>Workspace &amp; Recent Metadata</td>
                <td>
                  Up to 30 recent file entries (name, size, page count, timestamp, tags), pinned tools, saved workflows,
                  reading progress, and open tab references (<code>pdfcut-app</code>)
                </td>
                <td>Resume reading and access pinned tools and saved batch workflows</td>
                <td>
                  Local WebView / browser <code>localStorage</code>
                </td>
              </tr>
              <tr>
                <td>Recent Document Bytes</td>
                <td>
                  Raw bytes of recently opened PDFs at or under the local size cap (<strong>150 MB</strong> on
                  Windows/Linux/Web; <strong>64 MB</strong> on Android)
                </td>
                <td>Reopen recent documents and restore open tabs offline</td>
                <td>
                  Local WebView / browser <code>IndexedDB</code> (<code>pdfcut</code>)
                </td>
              </tr>
              <tr>
                <td>Operation History</td>
                <td>
                  Metadata for up to 200 finished background jobs (title, status, timestamps, error text — never file
                  contents) (<code>pdfcut-history</code>)
                </td>
                <td>Display past job status inside the app</td>
                <td>
                  Local WebView / browser <code>localStorage</code>
                </td>
              </tr>
              <tr>
                <td>OCR Language Cache &amp; Locales</td>
                <td>Downloaded optional Tesseract OCR traineddata models and locale JSON files</td>
                <td>Enable offline OCR and translated UI after first use</td>
                <td>Local WebView / browser HTTP cache</td>
              </tr>
              <tr>
                <td>Desktop Application Log</td>
                <td>
                  Startup timing and local uncaught error messages (<code>pdfcut.log</code>)
                </td>
                <td>Local troubleshooting on Windows/Linux desktop</td>
                <td>
                  <code>&lt;userData&gt;/logs/pdfcut.log</code> (e.g.,{" "}
                  <code>%APPDATA%\PDFCut\logs\pdfcut.log</code>)
                </td>
              </tr>
              <tr>
                <td>Website UI Preferences</td>
                <td>Theme mode, accent color, header transparency, and selected language on this website</td>
                <td>Remember display preferences while browsing this site</td>
                <td>
                  Browser <code>localStorage</code> (no cookies)
                </td>
              </tr>
            </tbody>
          </table>
          <p>
            <strong>Manual User Exports:</strong> Settings JSON backups (<code>pdfcut-settings.json</code>) and
            diagnostic benchmark JSON reports (<code>pdfcut-diagnostics.json</code>) are created and saved to your local
            disk only if you manually click <em>Export settings</em> or <em>Export diagnostic report</em>. PDFCut never
            transmits these files automatically.
          </p>

          <h2 id="network">5. Network Communications &amp; Permissions</h2>
          <p>
            PDFCut is engineered to work <strong>completely offline</strong>. Its Content Security Policy and Electron
            main process strictly restrict network and system access:
          </p>
          <ul>
            <li>
              <strong>Optional OCR Language Model Downloads (<code>https://cdn.jsdelivr.net</code>):</strong> Windows,
              Linux, and Web builds bundle the English (<code>eng</code>) Tesseract OCR language model offline. Only if
              you manually select one of the other 22 OCR languages and run an OCR job does <code>tesseract.js</code>{" "}
              download that language&rsquo;s traineddata file once from jsDelivr CDN (<code>https://cdn.jsdelivr.net</code>
              ) and cache it locally. No PDF content, file name, or personal identifier is included in that request.
              Android builds bundle all 23 OCR models offline and make no OCR network requests.
            </li>
            <li>
              <strong>Interface Translations:</strong> UI locale JSON files (<code>locales/&lt;code&gt;.json</code>) are
              loaded from the local app bundle (<code>app://pdfcut/</code> on desktop) or from same-origin static assets
              on the web app.
            </li>
            <li>
              <strong>Updates Setting:</strong> The <em>&ldquo;Check for updates&rdquo;</em> toggle in Settings is off by
              default and stored locally; PDFCut sends no background update pings or usage telemetry. Microsoft Store
              builds receive updates directly through the Windows Microsoft Store client.
            </li>
            <li>
              <strong>System Permissions:</strong> On Windows (Microsoft Store AppX / Desktop), PDFCut declares the
              standard <code>runFullTrust</code> desktop bridge capability required by Electron apps; inside Electron,
              all requests for camera, microphone, notifications, geolocation, and media devices are programmatically
              refused, external navigation is blocked, and new windows are denied. On Android,{" "}
              <code>android.permission.INTERNET</code> is declared solely for Capacitor&rsquo;s local{" "}
              <code>https://localhost</code> WebView runtime; no camera, microphone, contacts, or location permissions
              are requested.
            </li>
          </ul>

          <h2 id="third-parties">6. Third-Party Services</h2>
          <p>
            PDFCut embeds <strong>no</strong> third-party advertising networks, analytics scripts, telemetry agents,
            crash-reporting SDKs, or cloud storage SDKs. Depending on how you obtain or use PDFCut, independent platform
            or CDN operators may process standard HTTP connection metadata (such as IP address and User-Agent) under
            their own privacy policies:
          </p>
          <ul>
            <li>
              <strong>Microsoft Store (Microsoft Corporation):</strong> Processes store download, installation, and
              update metadata when you install PDFCut from the Microsoft Store, governed by the{" "}
              <a
                href="https://privacy.microsoft.com/privacystatement"
                target="_blank"
                rel="noreferrer noopener"
              >
                Microsoft Privacy Statement
              </a>
              .
            </li>
            <li>
              <strong>jsDelivr CDN (<code>cdn.jsdelivr.net</code>):</strong> Contacted only when you manually download a
              non-English OCR language model on desktop or web, governed by the{" "}
              <a
                href="https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net"
                target="_blank"
                rel="noreferrer noopener"
              >
                jsDelivr Privacy Policy
              </a>
              .
            </li>
            <li>
              <strong>GitHub &amp; GitHub Pages (GitHub, Inc.):</strong> Hosts this static website (which uses no
              cookies, tracking pixels, or analytics scripts) and the source code repository, governed by the{" "}
              <a
                href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
                target="_blank"
                rel="noreferrer noopener"
              >
                GitHub Privacy Statement
              </a>
              .
            </li>
          </ul>

          <h2 id="sharing">7. Data Sharing and Disclosure</h2>
          <p>Because NAHER does not collect, receive, or store your personal data or PDF files:</p>
          <ul>
            <li>
              We <strong>do not sell, rent, lease, trade, or monetize</strong> user data or documents.
            </li>
            <li>
              We <strong>do not share or disclose</strong> personal data or documents with advertisers, data brokers,
              analytics providers, or affiliates.
            </li>
            <li>
              Files leave PDFCut only when <strong>you</strong> explicitly save them to disk, print them, or share them
              via your operating system.
            </li>
          </ul>
          <p>
            If you email us at <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a>, we use your email
            address and message solely to respond to you and do not share it with third parties except if strictly
            required by applicable law.
          </p>

          <h2 id="security">8. Data Security</h2>
          <p>PDFCut protects your documents through a local-only, sandboxed architecture:</p>
          <ul>
            <li>
              <strong>Zero Upload Surface:</strong> All PDF processing runs in local memory and Web Workers on your
              device with no server upload endpoint.
            </li>
            <li>
              <strong>Strict Electron Isolation:</strong> Desktop builds run with <code>contextIsolation: true</code>,{" "}
              <code>nodeIntegration: false</code>, and <code>sandbox: true</code> over the custom{" "}
              <code>app://pdfcut</code> origin, and restrict main-process file reads solely to files explicitly opened
              by the user.
            </li>
            <li>
              <strong>Content Security Policy:</strong> Enforces strict script, worker, frame, and network allowlists
              and disables <code>object-src</code> and <code>form-action</code>.
            </li>
            <li>
              <strong>Local AES-256 Encryption:</strong> PDFCut&rsquo;s Protect tool encrypts documents locally using
              256-bit AES via <code>qpdf</code> WebAssembly; passwords are never logged or stored.
            </li>
          </ul>

          <h2 id="retention">9. Data Retention and Deletion</h2>
          <ul>
            <li>
              <strong>Server-Side Retention:</strong> <strong>None (0 days).</strong> NAHER retains no user data or
              documents on any server.
            </li>
            <li>
              <strong>On-Device Data &amp; Deletion:</strong> Local settings, recent files, cached OCR models, and
              history remain on your device until you delete them:
              <ul>
                <li>
                  <strong>Inside PDFCut:</strong> Clear Recent files on the Home screen, clear operation history, or use{" "}
                  <strong>Settings → Backup and reset</strong> to reset preferences.
                </li>
                <li>
                  <strong>Windows (Microsoft Store):</strong> Open{" "}
                  <strong>Windows Settings → Apps → Installed apps → PDFCut → Advanced options → Reset</strong> (or{" "}
                  <strong>Uninstall</strong>) to remove all local app data, IndexedDB storage, caches, and logs.
                </li>
                <li>
                  <strong>Windows (NSIS Installer) &amp; Linux:</strong> Uninstall PDFCut and optionally remove{" "}
                  <code>%APPDATA%\PDFCut</code> (Windows) or <code>~/.config/PDFCut</code> (Linux).
                </li>
                <li>
                  <strong>Android &amp; Web:</strong> Clear storage/uninstall in Android App Settings, or clear site
                  data in your browser settings.
                </li>
              </ul>
            </li>
            <li>
              <strong>Support Emails:</strong> You may request deletion of any email correspondence sent to{" "}
              <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a> at any time.
            </li>
          </ul>

          <h2 id="children">10. Children&rsquo;s Privacy</h2>
          <p>
            PDFCut is a general-purpose document utility and is not directed at children under 13 (or the applicable
            minimum age in your jurisdiction). PDFCut does not knowingly collect personal information from children or
            from any user of any age, in compliance with COPPA and applicable international child-privacy laws. If you
            believe a child has emailed personal information to us, please contact{" "}
            <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a> and we will promptly delete it.
          </p>

          <h2 id="rights">11. Your Privacy Rights</h2>
          <p>
            Under privacy laws including the GDPR, UK GDPR, CCPA/CPRA, LGPD, and PIPEDA, individuals have rights to
            access, correct, delete, restrict, port, or object to processing of their personal data, and to opt out of
            data sales or sharing. Because PDFCut collects no personal data on external servers and never sells or
            shares personal data, NAHER holds no user database about your app usage. You exercise full direct control
            over all on-device data as described in Section 9, and you may contact{" "}
            <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a> with any privacy inquiry or request.
          </p>

          <h2 id="changes">12. Changes to This Privacy Policy</h2>
          <p>
            If PDFCut introduces changes that affect privacy practices or if legal or store requirements evolve, we will
            update this Privacy Policy, revise the <strong>Last Updated</strong> date at the top of this page, and
            publish the updated version on this page before material changes take effect.
          </p>

          <h2 id="contact">13. Contact Information</h2>
          <p>
            <strong>Developer / Publisher:</strong> NAHER
            <br />
            <strong>Product:</strong> PDFCut (Microsoft Store Product ID: <code>9MTH3JPXKRT7</code>)
            <br />
            <strong>Email:</strong> <a href="mailto:requirepart@gmail.com">requirepart@gmail.com</a>
            <br />
            <strong>GitHub Repository:</strong>{" "}
            <a href="https://github.com/haqueshahida3-cloud/PDFCut" target="_blank" rel="noreferrer noopener">
              https://github.com/haqueshahida3-cloud/PDFCut
            </a>
          </p>

          <div className="mt-12 rounded-2xl border border-line bg-cloud p-6">
            <p className="text-[0.9rem] text-ink-600">
              See also the{" "}
              <Link href="/security" className="font-semibold text-brand-700">
                privacy and security overview
              </Link>{" "}
              for a technical walkthrough of how encryption, redaction, and OCR run locally on your device.
            </p>
          </div>
        </article>
      </div>
    </>
  );
}
