/**
 * Honest comparisons. Prices and claims are about categories of tool, not any
 * named vendor's current feature list; check a specific product before relying
 * on a cell.
 */
export interface CompareRow {
  feature: string;
  pdfcut: boolean | "partial" | string;
  online: boolean | "partial" | string;
  desktop: boolean | "partial" | string;
  note?: string;
}

export const compareRows: CompareRow[] = [
  {
    feature: "Files processed on your device",
    pdfcut: true,
    online: false,
    desktop: true,
    note: "Online tools upload the document to a server to run the operation.",
  },
  { feature: "Works with the network switched off", pdfcut: true, online: false, desktop: true },
  { feature: "Account required", pdfcut: false, online: "Usually", desktop: false },
  { feature: "Watermarks on output", pdfcut: false, online: "Often", desktop: false },
  { feature: "Page or file limits", pdfcut: false, online: "Often", desktop: false },
  { feature: "Price", pdfcut: "Free", online: "Freemium", desktop: "Pays" },
  { feature: "Runs on Windows", pdfcut: true, online: "Browser", desktop: true },
  { feature: "Runs on Android", pdfcut: true, online: "Browser", desktop: false },
  { feature: "Command line", pdfcut: true, online: false, desktop: "Sometimes" },
  { feature: "Searchable OCR", pdfcut: true, online: "Paid tiers", desktop: true },
  { feature: "True permanent redaction", pdfcut: true, online: "Varies", desktop: true },
  { feature: "AES-256 encryption", pdfcut: true, online: "Varies", desktop: true },
  { feature: "Source available", pdfcut: true, online: false, desktop: false },
];

export const faqs = [
  {
    q: "Are my PDFs really never uploaded?",
    a: "Correct. PDFCut has no backend that receives documents. The desktop and Android apps load the file from disk and write results back to disk; the web build reads the file in the browser tab. You can verify it by switching off Wi-Fi and using every tool.",
  },
  {
    q: "Is PDFCut free?",
    a: "Yes. There is no paid tier, no trial and no watermark on output. The source is on GitHub, and you can build the Windows, Linux and Android packages yourself with the instructions in the docs.",
  },
  {
    q: "Do I need to create an account?",
    a: "No. There is no sign-in, and the app collects no telemetry. Settings, themes, recent files and reading progress are stored locally on your device.",
  },
  {
    q: "Which PDF operations are included?",
    a: "Split, merge, a full page editor (rotate, delete, duplicate, crop, N-up, booklet), compression, conversion to and from images and text, OCR, extraction, comparison, annotation and redaction, find and replace, form fields, watermarks, page and Bates numbering, encryption, metadata cleaning, repair, batch runs, workflows, folder watching and a command line.",
  },
  {
    q: "Can it make scanned documents searchable?",
    a: "Yes. OCR uses Tesseract running locally. You can output plain text or a searchable PDF with an invisible text layer. The Android build includes models for 23 languages so recognition works with no network at all.",
  },
  {
    q: "How does redaction work — is the text really gone?",
    a: "Redaction rebuilds the affected pages as images with the boxes burned in, so the text underneath is not merely covered; it no longer exists in the file. After applying, PDFCut verifies the text layer on the redacted pages.",
  },
  {
    q: "Does it work offline?",
    a: "Yes. The interface, the PDF engine, qpdf (WebAssembly) and the English OCR model all ship with the app. Other OCR languages and translations are downloaded once on first use, then served from the local cache.",
  },
  {
    q: "Is there a Linux version?",
    a: "Yes — a .deb package for Debian and Ubuntu and a portable AppImage, both built with npm run dist. The package also installs a pdfcut command line and right-click actions for splitting, merging and compressing files from a file manager.",
  },
  {
    q: "How do I get the Windows or Android build?",
    a: "GitHub Actions builds them in this repository. Open the Actions tab, choose the Windows or Android workflow and download the artifact from the latest green run. See the Download page for the exact steps.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Yes. The Android app adds “Open with PDFCut” and share-to-PDFCut, saves results to Documents/PDFCut, and arranges the interface into a phone layout with a drawer and a background-task pill.",
  },
  {
    q: "Is the code open?",
    a: "Yes, the repository is public on GitHub. Bug reports and feature requests are welcome in Issues; build instructions for every platform are in the documentation.",
  },
] as const;

export const changelog = [
  {
    version: "1.0.0",
    date: "December 2026",
    items: [
      "Android app: Capacitor 9 wrapper, PDFs open from other apps, results saved to Documents/PDFCut.",
      "Windows build: NSIS installer and Microsoft Store package produced by GitHub Actions.",
      "Offline OCR for 23 languages on Android; English bundled on desktop and web.",
      "qpdf (WebAssembly) for AES-256 encryption, decryption, linearization and repair.",
      "Page editor with N-up and booklet imposition, unlimited undo and crash recovery.",
      "Batch operations, reusable workflows and folder watching.",
      "210 locale files with right-to-left layout; nine languages translated by hand.",
    ],
  },
];
