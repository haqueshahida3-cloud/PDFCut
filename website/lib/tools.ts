/**
 * The tool catalogue. Mirrors src/tools/registry.ts in the application, with
 * the marketing copy written for this site. Keep ids in sync with the app so
 * deep links (?tool=split) and screenshots stay accurate.
 */
export type ToolGroup = "organize" | "optimize" | "edit" | "secure" | "automate";

export interface Tool {
  id: string;
  name: string;
  group: ToolGroup;
  icon: string;
  tagline: string;
  description: string;
  bullets: string[];
  docs: string;
  /** A concrete, honest detail from the implementation. */
  detail: string;
}

export const groups: { id: ToolGroup; name: string; blurb: string }[] = [
  { id: "organize", name: "Organize", blurb: "Reshape documents: cut, join and restructure pages." },
  { id: "optimize", name: "Optimize & convert", blurb: "Make files smaller, searchable and portable." },
  { id: "edit", name: "Edit & mark up", blurb: "Change content, add marks and fill in forms." },
  { id: "secure", name: "Secure", blurb: "Passwords, permissions, metadata and repair." },
  { id: "automate", name: "Automate", blurb: "Batch work, reusable workflows and a command line." },
];

export const tools: Tool[] = [
  {
    id: "split",
    name: "Split",
    group: "organize",
    icon: "Scissors",
    tagline: "Cut any PDF into exactly the pages you need",
    description:
      "Split by page ranges, every N pages, bookmarks, file size, blank pages or a text pattern — then save one file or a set of files in a single pass.",
    bullets: [
      "Ranges such as 1-5, 8, 10-12 with a live page preview",
      "One file per range, or chunks of N pages",
      "Split at PDF bookmarks or chapter titles",
      "Cap output file size and drop blank pages",
      "Visual page picker with thumbnails",
    ],
    docs: "/docs/split",
    detail: "Runs in a Web Worker, so the interface stays usable while a 2,000-page file is cut.",
  },
  {
    id: "merge",
    name: "Merge",
    group: "organize",
    icon: "Combine",
    tagline: "Combine files in the order you choose",
    description:
      "Drag files into order, choose which pages to take from each, and add a bookmark per source file so the result stays navigable.",
    bullets: [
      "Unlimited files, drag to reorder",
      "Pick page ranges per file before merging",
      "A bookmark for every merged document",
      "Keeps existing outlines where possible",
    ],
    docs: "/docs/merge",
    detail: "Bookmarks are written into the PDF outline, so page names appear in every reader's sidebar.",
  },
  {
    id: "pages",
    name: "Page editor",
    group: "organize",
    icon: "LayoutGrid",
    tagline: "Rotate, reorder, crop and impose pages",
    description:
      "A visual editor for the page itself: delete, duplicate, insert blanks, split pages in half, crop margins, put pages N-up or build a booklet.",
    bullets: [
      "Rotate, delete, duplicate and reorder by dragging",
      "Crop to content or to a chosen margin",
      "N-up and booklet imposition with paper sizes",
      "Insert blank pages and split pages vertically",
      "Unlimited undo/redo, autosave and crash recovery",
    ],
    docs: "/docs/page-editor",
    detail: "Every edit is a document transform on the original bytes — pages are never re-rendered unless you ask.",
  },
  {
    id: "compress",
    name: "Compress",
    group: "optimize",
    icon: "Minimize2",
    tagline: "Smaller files without surprises",
    description:
      "Rebuild the file losslessly to strip unused data, or rasterize images with light, medium and strong presets — including a target file size.",
    bullets: [
      "Lossless structure rebuild keeps text crisp",
      "Light, medium and strong raster presets",
      "Custom quality and resolution",
      "Target a file size in megabytes",
      "Before/after preview with real numbers",
    ],
    docs: "/docs/compress",
    detail: "Presets are tunable: light keeps 1.5× scale at 0.78 quality, strong drops to 1× at 0.45 for hard limits.",
  },
  {
    id: "convert",
    name: "Convert",
    group: "optimize",
    icon: "RefreshCw",
    tagline: "Move between PDF, images and text",
    description:
      "Export pages to PNG, JPEG or WebP in a ZIP, build a PDF from images, and turn PDFs into text, Markdown or HTML — or text and Markdown into PDFs.",
    bullets: [
      "PDF → PNG / JPEG / WebP (bundled ZIP)",
      "Images → PDF with page sizing",
      "PDF → text, Markdown and HTML",
      "Text and Markdown → PDF",
      "Page-range selection on every export",
    ],
    docs: "/docs/convert",
    detail: "WebP stays WebP inside the PDF; image PDFs are built with pdf-lib so they open in any reader.",
  },
  {
    id: "ocr",
    name: "OCR",
    group: "optimize",
    icon: "ScanText",
    tagline: "Make scans searchable — offline",
    description:
      "Optical character recognition with Tesseract running locally. Get plain text or a searchable PDF with an invisible text layer over the scan.",
    bullets: [
      "Searchable PDF with an invisible text layer",
      "Plain text output with word positions",
      "23 language models, including Bengali, Urdu and Arabic",
      "Image enhancement before recognition",
      "Works with the network disabled",
    ],
    docs: "/docs/ocr",
    detail: "The Android build bundles all 23 Tesseract models (about 37 MB); desktop and web bundle English and fetch others once, then cache them.",
  },
  {
    id: "extract",
    name: "Extract",
    group: "optimize",
    icon: "Table",
    tagline: "Pull text, tables and attachments out",
    description:
      "Get all text, tables as CSV, embedded file attachments and hard facts about a document — page sizes, fonts, images and metadata — in one place.",
    bullets: [
      "All text with page markers",
      "Tables detected by text position → CSV",
      "Embedded attachments saved out",
      "Document facts: pages, sizes, fonts, metadata",
    ],
    docs: "/docs/extract",
    detail: "Table detection groups text by coordinate, so borderless tables from Word exports are still found.",
  },
  {
    id: "compare",
    name: "Compare",
    group: "optimize",
    icon: "GitCompare",
    tagline: "See exactly what changed between two PDFs",
    description:
      "Load two versions side by side. A text diff lists added and removed lines; a visual diff highlights differing page regions.",
    bullets: [
      "Line-level text diff with page mapping",
      "Visual overlay diff between pages",
      "Jump to the first difference",
      "Works on contracts, invoices and drafts",
    ],
    docs: "/docs/compare",
    detail: "Visual diff renders both pages at the same scale and marks regions where pixels diverge.",
  },
  {
    id: "annotate",
    name: "Annotate & redact",
    group: "edit",
    icon: "PenLine",
    tagline: "Mark up, sign and permanently redact",
    description:
      "Highlight, draw, add text and notes, or place a typed or drawn signature. Redaction burns boxes into the page pixels so nothing is left underneath.",
    bullets: [
      "Highlight, rectangle, freehand ink and sticky notes",
      "Typed and drawn signatures",
      "True redaction: content is removed, not hidden",
      "Find and redact by pattern — email, phone, card, ID",
      "Custom regular expressions for your own rules",
    ],
    docs: "/docs/annotate",
    detail: "Redacted pages are rasterized and rebuilt, so copied text under a black box no longer exists in the file.",
  },
  {
    id: "replace",
    name: "Find & replace",
    group: "edit",
    icon: "Replace",
    tagline: "Change text across a document",
    description:
      "Find text and replace it. Only the pages that change are rasterized, so untouched pages keep their original text and quality.",
    bullets: [
      "Live scan shows matches and page numbers",
      "Replace all in one pass",
      "Only affected pages are rebuilt",
      "Unicode-aware matching",
    ],
    docs: "/docs/find-replace",
    detail: "Edited pages become image-only by design — that is what guarantees the old text is really gone.",
  },
  {
    id: "forms",
    name: "Form fields",
    group: "edit",
    icon: "ListChecks",
    tagline: "Add, fill and flatten AcroForms",
    description:
      "Create text and checkbox fields on any page, fill existing forms, or flatten a filled form so its values become part of the page.",
    bullets: [
      "Add text and checkbox fields",
      "Inspect and fill existing AcroForms",
      "Flatten to lock values in place",
      "Set field names, pages and positions",
    ],
    docs: "/docs/forms",
    detail: "Flattening removes the form layer entirely, so values print and copy like normal text.",
  },
  {
    id: "stamp",
    name: "Watermarks & numbers",
    group: "edit",
    icon: "Stamp",
    tagline: "Professional stamps on every page",
    description:
      "Add text watermarks, page numbers, headers and footers, or Bates numbering for legal bundles — with placement, font size and opacity controls.",
    bullets: [
      "Diagonal or straight text watermarks",
      "Page numbers in any format (Page 1 of 40)",
      "Headers and footers with tokens",
      "Bates numbering for discovery sets",
      "Apply to a page range",
    ],
    docs: "/docs/stamp",
    detail: "Stamps are drawn as vector text with pdf-lib, so they stay sharp at any zoom and do not bloat the file.",
  },
  {
    id: "security",
    name: "Security",
    group: "secure",
    icon: "ShieldCheck",
    tagline: "Passwords, permissions and repair",
    description:
      "Add AES-256 encryption with granular permissions, remove passwords you own, clean metadata for safe sharing, repair broken files and linearize for the web.",
    bullets: [
      "AES-256 open password and permissions",
      "Remove a known password",
      "Safe-share copy strips metadata",
      "Metadata editor",
      "Repair damaged cross-reference tables",
      "Linearize for fast web viewing",
    ],
    docs: "/docs/security",
    detail: "Encryption uses qpdf compiled to WebAssembly, so AES-256 works offline in the browser and on Android.",
  },
  {
    id: "batch",
    name: "Batch & workflows",
    group: "automate",
    icon: "Layers",
    tagline: "Do it once, run it on a hundred files",
    description:
      "Apply an operation to many files at once with a per-file error report, or chain steps into a reusable workflow you can run again next month.",
    bullets: [
      "Batch any operation over many files",
      "Error report per file, never silently skipped",
      "Multi-step reusable workflows",
      "Watch a folder and process new files (Chromium browsers)",
    ],
    docs: "/docs/batch",
    detail: "A failed file never stops the batch; the report names the file and the reason.",
  },
  {
    id: "automation",
    name: "Automation",
    group: "automate",
    icon: "History",
    tagline: "Naming rules, history and scheduling",
    description:
      "Design file names with a live preview, detect duplicate files by SHA-256, review an operation history and schedule folder processing from the command line.",
    bullets: [
      "Naming rule builder with live preview",
      "Duplicate detection by content hash",
      "Operation history and job retry",
      "pdfcut watch <folder> for cron or systemd timers",
    ],
    docs: "/docs/automation",
    detail: "Rules like {name}-{op} or {index:3}_{name} preview against your real file names as you type.",
  },
  {
    id: "viewer",
    name: "Viewer",
    group: "organize",
    icon: "BookOpen",
    tagline: "A reader built for long documents",
    description:
      "Tabs, split view, single or two-page layouts, search with highlights, bookmarks, thumbnails, presentation mode and read-aloud — plus dark and sepia reading modes.",
    bullets: [
      "Tabs and split view",
      "Search that highlights every hit",
      "Single, scroll and two-page layouts",
      "Dark and sepia pages, not just dark chrome",
      "Presentation and auto-scroll",
      "Read-aloud with the system voice",
      "Reading progress is remembered",
    ],
    docs: "/docs/viewer",
    detail: "Pages are virtualized and rendered lazily, so a 1,000-page manual opens without freezing.",
  },
  {
    id: "clipboard",
    name: "Private clipboard",
    group: "secure",
    icon: "ClipboardCheck",
    tagline: "Files never touch a clipboard service",
    description:
      "Documents move between tools inside the app. Nothing is written to a third-party clipboard or sync service, and nothing is ever uploaded to process a file.",
    bullets: [
      "In-app document pipeline between tools",
      "No uploads at any step",
      "Works with the network off",
      "Export only where you choose",
    ],
    docs: "/docs/security",
    detail: "The status bar always shows “Offline · files stay on this computer”, because it is true of every operation.",
  },
  {
    id: "languages",
    name: "Languages & themes",
    group: "automate",
    icon: "Languages",
    tagline: "210 languages, right-to-left included",
    description:
      "An interface translated into 210 locales with automatic right-to-left layout, ten wallpapers and a full theme editor — light, dark, AMOLED and scheduled.",
    bullets: [
      "210 locale files, nine with native translations",
      "Right-to-left layout for Arabic, Urdu, Hebrew and Persian",
      "Light, dark, AMOLED and a night schedule",
      "20 accent colours and a custom theme editor",
      "Wallpapers, density, fonts and motion settings",
    ],
    docs: "/docs/settings",
    detail: "Translations load on demand, so startup only pays for the language you are using.",
  },
];

export const toolById = Object.fromEntries(tools.map((t) => [t.id, t])) as Record<string, Tool>;

export function toolsInGroup(group: ToolGroup): Tool[] {
  return tools.filter((t) => t.group === group);
}
