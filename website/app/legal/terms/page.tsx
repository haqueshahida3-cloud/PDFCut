import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { PageHero } from "@/components/ui";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms that apply to using the PDFCut application and this website.",
  alternates: { canonical: canonicalPath("/legal/terms") },
};

export default function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Terms of use"
        lede={<p>Last updated December 2026. Plain-language terms for a free tool that runs on your own device.</p>}
      />

      <div className="wrap-narrow py-16 sm:py-20">
        <article className="prose-docs">
          <h2 id="agreement">1. Agreement</h2>
          <p>
            By downloading, installing or using PDFCut, you agree to these terms. If you do not agree, do not use the
            software. These terms apply to the application and this website.
          </p>

          <h2 id="license">2. Licence and source</h2>
          <p>
            PDFCut is free to use, including for commercial work on your own documents. The source code is published in the{" "}
            <a href="https://github.com/haqueshahida3-cloud/PDFCut" target="_blank" rel="noreferrer noopener">
              public repository
            </a>
            ; reuse and redistribution of the code are governed by the licence stated there. Third-party components remain
            under their own licences.
          </p>

          <h2 id="responsibility">3. Your documents are your responsibility</h2>
          <p>
            PDFCut processes files locally. You are responsible for keeping backups of the documents you open. Tools such as
            redaction, compression, repair and replace change a file permanently when you save the result; keep the original
            until you have checked the output.
          </p>

          <h2 id="legality">4. Lawful use</h2>
          <p>
            You agree to use PDFCut only on documents you have the right to modify, and in compliance with the law that applies
            to you. Do not use it to remove encryption or metadata from files you are not authorised to access.
          </p>

          <h2 id="warranty">5. No warranty</h2>
          <p>
            PDFCut is provided “as is”, without warranty of any kind, express or implied, including fitness for a particular
            purpose. Some builds are unsigned and labelled as previews. The maintainers do not guarantee that a feature works
            for every PDF ever produced, and the documentation lists what has and has not been verified.
          </p>

          <h2 id="liability">6. Limitation of liability</h2>
          <p>
            To the maximum extent permitted by law, the contributors are not liable for any loss of data, documents, profits or
            other damages arising from the use of PDFCut. Always keep a copy of the original file.
          </p>

          <h2 id="privacy">7. Privacy</h2>
          <p>
            The app collects no personal data and uploads no documents. The details are in the{" "}
            <Link href="/legal/privacy">privacy policy</Link>.
          </p>

          <h2 id="changes">8. Changes</h2>
          <p>
            These terms may change as the project evolves. The current version is always the one on this page, with the date
            shown at the top.
          </p>

          <h2 id="contact">9. Contact</h2>
          <p>
            Questions can be raised in the{" "}
            <a href="https://github.com/haqueshahida3-cloud/PDFCut/issues" target="_blank" rel="noreferrer noopener">
              issue tracker
            </a>
            .
          </p>
        </article>
      </div>
    </>
  );
}
