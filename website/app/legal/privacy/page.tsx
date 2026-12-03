import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { PageHero } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "PDFCut's privacy policy: no account, no document uploads, no analytics. What is stored on your device and how to remove it.",
  alternates: { canonical: canonicalPath("/legal/privacy") },
};

const updated = "December 2026";

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Privacy policy"
        lede={<p>Last updated {updated}. This policy covers the PDFCut application, this website, and the builds published from the PDFCut repository.</p>}
      />

      <div className="wrap-narrow py-16 sm:py-20">
        <article className="prose-docs">
          <div className="rounded-2xl border border-mint-100 bg-mint-50 p-5 text-[0.92rem] leading-relaxed text-mint-700">
            <strong className="text-mint-700">In one paragraph.</strong> PDFCut does not collect personal data. It has no
            account system, no analytics and no telemetry. Documents you open are processed on your own device and are never
            transmitted to us or to anyone else. The only information that leaves your device is a request you explicitly
            trigger: an optional download of a translation or OCR language model. Everything else the app remembers — settings,
            recent files, history — is stored locally and removed when you clear it or uninstall the app.
          </div>

          <h2 id="scope">1. Scope</h2>
          <p>
            This policy applies to: (a) the PDFCut desktop applications for Windows and Linux; (b) the PDFCut Android
            application; (c) the PDFCut web application and this marketing/documentation website; and (d) the source
            repository on GitHub. It does not apply to third-party services you reach from links on this site, which have
            their own policies.
          </p>

          <h2 id="controller">2. Who is responsible</h2>
          <p>
            PDFCut is a community project. The source and releases are published at{" "}
            <a href="https://github.com/haqueshahida3-cloud/PDFCut" target="_blank" rel="noreferrer noopener">
              github.com/haqueshahida3-cloud/PDFCut
            </a>
            . Because the software does not collect personal data, there is no data controller processing your personal data
            on our behalf in connection with your use of the app. Questions can be raised through the issue tracker.
          </p>

          <h2 id="documents">3. Your documents</h2>
          <p>
            <strong>Documents are never uploaded.</strong> When you open a PDF in PDFCut, the file is read directly by the
            application on your device. Splitting, merging, compression, conversion, OCR, annotation, redaction, encryption
            and repair all run in local code, including WebAssembly modules and background workers that are part of the
            installation.
          </p>
          <ul>
            <li>No document, page image, extracted text or thumbnail is sent to a server.</li>
            <li>No document is stored in a cloud service by PDFCut.</li>
            <li>No document contents are used for training models or advertising.</li>
            <li>
              Results are written only where you choose: your Downloads folder, <code>Documents/PDFCut</code> on Android, or
              a location you pick in a save dialog.
            </li>
          </ul>

          <h2 id="collected">4. Information we do not collect</h2>
          <p>PDFCut does not collect, and does not permit third parties to collect through it:</p>
          <ul>
            <li>names, email addresses, account credentials or payment details — there are no accounts or payments;</li>
            <li>IP addresses, device identifiers, advertising IDs or installation identifiers;</li>
            <li>usage data, feature counts, click streams, session recordings or heatmaps;</li>
            <li>crash reports or diagnostics transmitted to a vendor;</li>
            <li>file names, page counts, document metadata or contents.</li>
          </ul>

          <h2 id="local">5. Information stored on your device</h2>
          <p>
            To make the app usable, PDFCut stores a small amount of data locally on your device. It does not leave the device
            unless you export a diagnostic report yourself.
          </p>
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Purpose</th>
                <th>Location</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Settings and theme</td>
                <td>Remember appearance, language, accessibility and performance options</td>
                <td>Local storage</td>
              </tr>
              <tr>
                <td>Recent files</td>
                <td>Reopen a document quickly (bytes are stored only below a size limit)</td>
                <td>Local database</td>
              </tr>
              <tr>
                <td>Reading progress and tabs</td>
                <td>Return to the page and documents you were reading</td>
                <td>Local storage</td>
              </tr>
              <tr>
                <td>Operation history</td>
                <td>Show past jobs and allow a retry</td>
                <td>Local database</td>
              </tr>
              <tr>
                <td>OCR models and translations</td>
                <td>Use extra languages offline after the first download</td>
                <td>Local cache</td>
              </tr>
            </tbody>
          </table>
          <p>
            You can remove this data at any time by clearing the app data in Settings, by removing recent files
            individually, or by uninstalling the app. Uninstalling the desktop and Android apps removes the stored data with
            the application.
          </p>

          <h2 id="network">6. Network use</h2>
          <p>
            The core app works with the network switched off. There are exactly two optional network features, both of which
            you have to trigger by choosing a language that is not installed:
          </p>
          <ul>
            <li>
              <strong>OCR language models.</strong> A request is made to the Tesseract data source to download the model file.
              It contains no document, name or identifier. The Android build bundles all models, so it makes no such request.
            </li>
            <li>
              <strong>Interface translations.</strong> A request is made for the relevant locale file from this site’s assets or
              the app bundle. It contains no personal data.
            </li>
          </ul>
          <p>
            Like any HTTP request, these requests expose the IP address of your device to the server that hosts the file. They
            are not used by PDFCut for identification, and we do not operate that server.
          </p>

          <h2 id="android">7. Android permissions</h2>
          <p>
            The Android build requests only what the features need: reading a PDF you pick or share to PDFCut, writing results
            to <code>Documents/PDFCut</code> via MediaStore, and opening the system share sheet or print service when you ask.
            It does not request location, contacts, camera, microphone or background access.
          </p>

          <h2 id="website">8. This website</h2>
          <p>
            This site is a static site. It does not use cookies, analytics scripts, advertising pixels or third-party
            trackers, and it does not have a contact form. Fonts and icons are served from the same origin as the site. The
            operator of the hosting service (for example GitHub Pages) processes standard web-server logs such as IP address
            and requested URL under its own privacy policy; we do not receive or analyse those logs.
          </p>

          <h2 id="children">9. Children</h2>
          <p>
            PDFCut is a general-purpose document tool and is not directed at children. Because it collects no personal data, it
            does not knowingly collect data from anyone, including children.
          </p>

          <h2 id="rights">10. Your rights</h2>
          <p>
            Privacy laws such as the GDPR, UK GDPR, CCPA and others grant rights to access, correct, delete and port personal
            data, and to object to processing. Because PDFCut does not collect or hold personal data, there is nothing for us to
            provide, correct or delete. The data the app stores stays under your control on your device, and you can delete it as
            described in section 5.
          </p>

          <h2 id="changes">11. Changes to this policy</h2>
          <p>
            If a future version of PDFCut adds a feature that changes anything on this page — for example an optional
            anonymous crash report — this policy will be updated before that feature ships, the change will be noted in the
            changelog, and the feature will be opt-in.
          </p>

          <h2 id="contact">12. Contact</h2>
          <p>
            Questions about privacy can be raised in the{" "}
            <a href="https://github.com/haqueshahida3-cloud/PDFCut/issues" target="_blank" rel="noreferrer noopener">
              public issue tracker
            </a>
            . For security-sensitive reports, please describe the issue without including your document.
          </p>

          <div className="mt-12 rounded-2xl border border-line bg-cloud p-6">
            <p className="text-[0.9rem] text-ink-600">
              See also the{" "}
              <Link href="/security" className="font-semibold text-brand-700">
                privacy and security overview
              </Link>{" "}
              for an explanation of how each feature — encryption, redaction and OCR — works locally.
            </p>
          </div>
        </article>
      </div>
    </>
  );
}
