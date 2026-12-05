/**
 * The browser tools listed at /studio. Each one is a separate static page so it
 * can be linked to, bookmarked and reached from a search engine, and each one
 * loads only the code it needs.
 */
export type StudioTool = {
  slug: string;
  name: string;
  verb: string;
  blurb: string;
  icon: string;
  group: "organise" | "edit" | "secure" | "inspect";
  accepts: "one" | "many";
  /** Key in lib/i18n/strings.ts for the name and blurb, so the catalogue is translated. */
  key: string;
  /** What the tool cannot do, shown on the page rather than hidden in a FAQ. */
  limit?: string;
};

export const studioGroups: { id: StudioTool["group"]; key: string }[] = [
  { id: "organise", key: "organise" },
  { id: "edit", key: "edit" },
  { id: "secure", key: "secure" },
  { id: "inspect", key: "inspect" },
];

export const studioTools: StudioTool[] = [
  {
    slug: "merge",
    key: "merge",
    name: "Merge PDFs",
    verb: "Merge",
    blurb: "Join several files into one, in the order you choose.",
    icon: "Combine",
    group: "organise",
    accepts: "many",
  },
  {
    slug: "split",
    key: "split",
    name: "Split a PDF",
    verb: "Split",
    blurb: "Cut a file into ranges such as 1-3, 5, 8-9 — one file per range.",
    icon: "Scissors",
    group: "organise",
    accepts: "one",
  },
  {
    slug: "organize",
    key: "organize",
    name: "Organize pages",
    verb: "Organize",
    blurb: "Reorder, rotate, delete or duplicate pages on a visual board.",
    icon: "LayoutGrid",
    group: "organise",
    accepts: "one",
    limit: "Inserting pages from a second file is available in the desktop app.",
  },
  {
    slug: "rotate",
    key: "rotate",
    name: "Rotate and reverse",
    verb: "Rotate",
    blurb: "Turn pages by 90°, 180° or 270°, or read a document back to front.",
    icon: "RotateCw",
    group: "organise",
    accepts: "one",
  },
  {
    slug: "extract",
    key: "extract",
    name: "Extract pages",
    verb: "Extract",
    blurb: "Keep only the pages you name and drop the rest.",
    icon: "FileOutput",
    group: "organise",
    accepts: "one",
  },
  {
    slug: "number",
    key: "number",
    name: "Page numbers",
    verb: "Number",
    blurb: "Stamp 1, 1 / 12 or Page 1 of 12 in a corner of every page.",
    icon: "Hash",
    group: "edit",
    accepts: "one",
  },
  {
    slug: "watermark",
    key: "watermark",
    name: "Watermark and stamp",
    verb: "Stamp",
    blurb: "Write DRAFT, CONFIDENTIAL or your own text across the page.",
    icon: "Stamp",
    group: "edit",
    accepts: "one",
  },
  {
    slug: "metadata",
    key: "metadata",
    name: "Metadata",
    verb: "Edit",
    blurb: "Read and rewrite the title, author, subject and keywords.",
    icon: "Tags",
    group: "edit",
    accepts: "one",
  },
  {
    slug: "replace-text",
    key: "replace",
    name: "Find and replace text",
    verb: "Replace",
    blurb: "Replace words in the text layer, everywhere at once.",
    icon: "Replace",
    group: "edit",
    accepts: "one",
    limit: "Works on text stored as text. A scan has no text layer, so nothing can be replaced there.",
  },
  {
    slug: "protect",
    key: "protect",
    name: "Encrypt a PDF",
    verb: "Protect",
    blurb: "Add a password and choose whether printing or copying is allowed.",
    icon: "Lock",
    group: "secure",
    accepts: "one",
  },
  {
    slug: "unlock",
    key: "unlock",
    name: "Remove a password",
    verb: "Unlock",
    blurb: "Open a protected file with its password and save an unprotected copy.",
    icon: "LockOpen",
    group: "secure",
    accepts: "one",
  },
  {
    slug: "inspect",
    key: "inspect",
    name: "Inspect a PDF",
    verb: "Inspect",
    blurb: "Page count, page size, bookmarks, links and what the browser can read.",
    icon: "ScanSearch",
    group: "inspect",
    accepts: "one",
  },
];

export function toolBySlug(slug: string): StudioTool | undefined {
  return studioTools.find((tool) => tool.slug === slug);
}
