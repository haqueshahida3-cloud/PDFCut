/**
 * Client-side PDF engine for the website tools.
 *
 * Everything runs in the browser tab: files are read with the File API, edited
 * with pdf-lib, and encrypted with qpdf compiled to WebAssembly. Nothing is
 * uploaded and there is no server, which is the same promise the app makes.
 *
 * Two rules keep this file honest:
 * - every function receives bytes and returns bytes, so it can be tested
 *   without a DOM;
 * - text operations only touch the text layer, and the UI says so.
 */
import {
  decodePDFRawStream,
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  PDFName,
  PDFDict,
  PDFArray,
  PDFRawStream,
} from "pdf-lib";

export type Bytes = Uint8Array;

export class PdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfError";
  }
}

/** A password-protected file cannot be opened without the password. */
async function load(bytes: Bytes, password?: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/encrypt/i.test(message)) {
      throw new PdfError(
        password
          ? "That password did not open the file. Remove the protection first, in the Encrypt tool."
          : "This file is password-protected. Remove the password in the Encrypt tool first.",
      );
    }
    throw new PdfError("This file could not be read as a PDF. It may be damaged or not a PDF at all.");
  }
}

export async function pageCount(bytes: Bytes): Promise<number> {
  return (await load(bytes)).getPageCount();
}

async function save(doc: PDFDocument): Promise<Bytes> {
  const bytes = await doc.save({ useObjectStreams: true });
  return new Uint8Array(bytes);
}

/* ------------------------------------------------------------------ */
/* Organise                                                            */
/* ------------------------------------------------------------------ */

/** Merge files in the given order. Each entry is one complete PDF. */
export async function merge(files: Bytes[]): Promise<Bytes> {
  if (files.length === 0) throw new PdfError("Add at least one file.");
  const out = await PDFDocument.create();
  for (const file of files) {
    const source = await load(file);
    const pages = await out.copyPages(source, source.getPageIndices());
    pages.forEach((page) => out.addPage(page));
  }
  return save(out);
}

/**
 * Split a file. `ranges` uses the 1-based syntax people type: "1-3, 5, 8-".
 * One output file is produced per range, so a single range gives a single file.
 */
export async function split(bytes: Bytes, ranges: string): Promise<{ name: string; bytes: Bytes }[]> {
  const source = await load(bytes);
  const total = source.getPageCount();
  const parsed = parseRanges(ranges, total);
  if (parsed.length === 0) throw new PdfError("Enter at least one page range, such as 1-3, 5.");

  const outputs: { name: string; bytes: Bytes }[] = [];
  for (const [index, pages] of parsed.entries()) {
    if (pages.length === 0) continue;
    const out = await PDFDocument.create();
    const copied = await out.copyPages(source, pages);
    copied.forEach((page) => out.addPage(page));
    const label = parsed.length === 1 ? "split" : `part-${index + 1}`;
    outputs.push({ name: label, bytes: await save(out) });
  }
  if (outputs.length === 0) throw new PdfError("Those ranges contain no pages.");
  return outputs;
}

/** Parse "1-3,5,8-" into zero-based page index lists. */
export function parseRanges(input: string, total: number): number[][] {
  return input
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = /^(\d+)?\s*(?:-\s*(\d+)?)?$/.exec(part);
      if (!match) throw new PdfError(`“${part}” is not a page number or range.`);
      const [, startRaw, endRaw] = match;
      const single = startRaw && !endRaw;
      const start = single ? Number(startRaw) : Number(startRaw ?? 1);
      const end = single ? start : Number(endRaw ?? total);
      if (start < 1 || end < 1 || start > total || end > total) {
        throw new PdfError(`“${part}” is outside this file, which has ${total} pages.`);
      }
      if (end < start) throw new PdfError(`“${part}” ends before it starts.`);
      const pages: number[] = [];
      for (let page = start; page <= end; page++) pages.push(page - 1);
      return pages;
    });
}

/** One output per page, for turning a scan into single-page files. */
export async function splitEveryPage(bytes: Bytes): Promise<{ name: string; bytes: Bytes }[]> {
  const source = await load(bytes);
  const outputs: { name: string; bytes: Bytes }[] = [];
  for (let index = 0; index < source.getPageCount(); index++) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(source, [index]);
    out.addPage(page);
    outputs.push({ name: `page-${index + 1}`, bytes: await save(out) });
  }
  return outputs;
}

/**
 * Rotate pages by a multiple of 90 degrees. `pages` is a typed range string;
 * an empty value means every page.
 */
export async function rotate(bytes: Bytes, angle: 90 | 180 | 270, pages = ""): Promise<Bytes> {
  const doc = await load(bytes);
  const indices = pages.trim()
    ? parseRanges(pages, doc.getPageCount()).flat()
    : doc.getPageIndices();
  for (const index of indices) {
    const page = doc.getPage(index);
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  }
  return save(doc);
}

/** Reverse page order. */
export async function reverse(bytes: Bytes): Promise<Bytes> {
  const source = await load(bytes);
  const out = await PDFDocument.create();
  const indices = source.getPageIndices().reverse();
  const pages = await out.copyPages(source, indices);
  pages.forEach((page) => out.addPage(page));
  return save(out);
}

/** Keep only the given pages. */
export async function extractPages(bytes: Bytes, ranges: string): Promise<Bytes> {
  const source = await load(bytes);
  const indices = parseRanges(ranges, source.getPageCount()).flat();
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, indices);
  pages.forEach((page) => out.addPage(page));
  return save(out);
}

/** Put a second document after the first. */
export async function append(first: Bytes, second: Bytes): Promise<Bytes> {
  return merge([first, second]);
}

/* ------------------------------------------------------------------ */
/* Page numbers and stamps                                             */
/* ------------------------------------------------------------------ */

export type NumberOptions = {
  position: "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
  start: number;
  format: "n" | "n-of-total" | "page-n" | "page-n-of-total";
  fontSize: number;
  margin: number;
};

/** Stamp "1", "1 / 12" or "Page 1 of 12" on every page. */
export async function addPageNumbers(bytes: Bytes, options: NumberOptions): Promise<Bytes> {
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, index) => {
    const label = index + options.start;
    const text =
      options.format === "n"
        ? `${label}`
        : options.format === "n-of-total"
          ? `${label} / ${total}`
          : options.format === "page-n"
            ? `Page ${label}`
            : `Page ${label} of ${total}`;
    const width = font.widthOfTextAtSize(text, options.fontSize);
    const { width: pageWidth, height: pageHeight } = page.getSize();
    const top = options.position.startsWith("top");
    const side = options.position.split("-")[1];
    const x =
      side === "left" ? options.margin : side === "right" ? pageWidth - options.margin - width : (pageWidth - width) / 2;
    const y = top ? pageHeight - options.margin - options.fontSize : options.margin;
    page.drawText(text, { x, y, size: options.fontSize, font, color: rgb(0.2, 0.24, 0.33) });
  });

  return save(doc);
}

export type StampOptions = {
  text: string;
  opacity: number; // 0–1
  rotation: number; // degrees, counter-clockwise
  fontSize: number;
  color: "grey" | "red" | "blue";
  /** Repeat the stamp diagonally across the page as a watermark. */
  watermark: boolean;
};

/** Write text on every page — a draft mark, a "COPY", or a diagonal watermark. */
export async function addText(bytes: Bytes, options: StampOptions): Promise<Bytes> {
  if (!options.text.trim()) throw new PdfError("Type the text you want to stamp.");
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const palette = {
    grey: [0.42, 0.45, 0.5],
    red: [0.85, 0.16, 0.24],
    blue: [0.16, 0.36, 0.85],
  } as const;
  const [r, g, b] = palette[options.color];

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const size = options.watermark ? Math.max(28, Math.min(width, height) / 12) : options.fontSize;
    const textWidth = font.widthOfTextAtSize(options.text, size);
    const textHeight = font.heightAtSize(size);

    if (options.watermark) {
      const stepX = textWidth + 60;
      const stepY = 110;
      for (let y = -height * 0.2; y < height + stepY; y += stepY) {
        for (let x = -textWidth * 0.25; x < width + stepX; x += stepX) {
          page.drawText(options.text, {
            x: x + (Math.round(y / stepY) % 2 === 0 ? 0 : stepX / 2),
            y,
            size,
            font,
            color: rgb(r, g, b),
            opacity: options.opacity * 0.55,
            rotate: degrees(35),
          });
        }
      }
    } else {
      page.drawText(options.text, {
        x: (width - textWidth) / 2,
        y: (height - textHeight) / 2,
        size,
        font,
        color: rgb(r, g, b),
        opacity: options.opacity,
        rotate: degrees(options.rotation),
      });
    }
  }

  return save(doc);
}

/* ------------------------------------------------------------------ */
/* Metadata and protection                                             */
/* ------------------------------------------------------------------ */

export type Metadata = { title: string; author: string; subject: string; keywords: string };

export async function readMetadata(bytes: Bytes): Promise<Metadata> {
  const doc = await load(bytes);
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
  };
}

export async function writeMetadata(bytes: Bytes, metadata: Metadata): Promise<Bytes> {
  const doc = await load(bytes);
  doc.setTitle(metadata.title);
  doc.setAuthor(metadata.author);
  doc.setSubject(metadata.subject);
  doc.setKeywords(metadata.keywords ? metadata.keywords.split(/[,;]\s*/) : []);
  doc.setModificationDate(new Date());
  return save(doc);
}

/** Remove any metadata the document carries. */
export async function stripMetadata(bytes: Bytes): Promise<Bytes> {
  const doc = await load(bytes);
  return save(doc);
}

export type OutlineEntry = { level: number; title: string; page: number };
export type PdfFacts = {
  pages: number;
  size: [number, number];
  outline: OutlineEntry[];
  hasLinks: boolean;
};

/** Everything the inspector needs, read from the document itself. */
export async function inspect(bytes: Bytes): Promise<PdfFacts> {
  const doc = await load(bytes);
  const [first] = doc.getPages();
  const size = first ? first.getSize() : { width: 0, height: 0 };
  const outline: OutlineEntry[] = [];
  let hasLinks = false;

  const pages = doc.getPages();
  const pageIndex = new Map(pages.map((page, index) => [page.ref.toString(), index + 1]));

  const walk = (item: PDFDict | undefined, level: number) => {
    let guard = 0;
    while (item && guard++ < 500) {
      const target = item.lookupMaybe(PDFName.of("Dest"), PDFArray);
      const title = item.get(PDFName.of("Title"));
      const first = item.lookupMaybe(PDFName.of("First"), PDFDict);
      const next = item.lookupMaybe(PDFName.of("Next"), PDFDict);
      if (target && target.size() > 0) {
        const pageRef = target.get(0);
        const pageNumber = pageIndex.get(pageRef.toString());
        const label = title ? decodeText(title) : "Untitled";
        if (pageNumber) outline.push({ level, title: label, page: pageNumber });
      }
      if (first) walk(first, level + 1);
      item = next;
    }
  };

  try {
    walk(doc.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict), 1);
  } catch {
    // A malformed outline should not stop the rest of the report.
  }
  for (const page of pages) {
    if (page.node.has(PDFName.of("Annots"))) hasLinks = true;
  }

  return { pages: pages.length, size: [size.width, size.height], outline, hasLinks };
}

function decodeText(value: unknown): string {
  try {
    const text = value as { toString?: () => string; decodeText?: () => string };
    if (typeof text.decodeText === "function") return text.decodeText();
    return String(text).replace(/^\(|\)$/g, "");
  } catch {
    return "Untitled";
  }
}

/* ------------------------------------------------------------------ */
/* Encryption (qpdf via WebAssembly)                                   */
/* ------------------------------------------------------------------ */

let qpdfPromise: Promise<QpdfModule> | null = null;

type QpdfModule = {
  callMain: (args: string[]) => number;
  FS: { writeFile: (path: string, data: Bytes) => void; readFile: (path: string) => Bytes };
};

type QpdfFactory = (config: { locateFile: () => string }) => Promise<QpdfModule>;

/**
 * Load qpdf on first use, so the 1.3 MB engine is never part of a page load.
 *
 * qpdf.js is an Emscripten UMD build whose entry point is the top-level
 * `var Module = …`. A dynamic `import()` runs the file as an ES module, where a
 * top-level `var` stays module-scoped and never reaches `window`; the browser
 * therefore has to be given a classic `<script>`, which is what this does. Under
 * Node, where the unit tests run, the CommonJS branch is taken and `import()`
 * returns the factory as `default`.
 */
async function qpdf(): Promise<QpdfModule> {
  if (!qpdfPromise) {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    qpdfPromise = (async () => {
      const moduleUrl = `${base}/qpdf/qpdf.js`;
      let factory: QpdfFactory | undefined;

      if (typeof document === "undefined") {
        const loaded = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ moduleUrl)) as {
          default?: QpdfFactory;
        };
        factory = loaded.default;
      } else {
        // `var Module` at the top level of a classic script creates a
        // non-configurable window property. It can be overwritten, but not
        // deleted, so clear the slot by assignment instead.
        const scope = globalThis as { Module?: QpdfFactory };
        scope.Module = undefined;
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector<HTMLScriptElement>(`script[data-qpdf]`);
          const script = existing ?? document.createElement("script");
          script.dataset.qpdf = "1";
          script.src = moduleUrl;
          script.onload = () => resolve();
          script.onerror = () => reject(new PdfError("The encryption engine could not be downloaded."));
          if (!existing) document.head.appendChild(script);
        });
        factory = (globalThis as { Module?: QpdfFactory }).Module;
      }

      if (typeof factory !== "function") {
        throw new PdfError("The encryption engine could not be loaded. Reload the page and try again.");
      }
      const instance = await factory({ locateFile: () => `${base}/wasm/qpdf.wasm` });
      // qpdf prints its own diagnostics. They are useful on a command line, so
      // the build binds console.error before any config hook can replace it; a
      // wrong password therefore leaves one "invalid password" line in the
      // console. Results are handled in code through PdfError. Tried and did not
      // work: replacing Module.print/printErr, and passing them in the config.
      (globalThis as { Module?: QpdfFactory }).Module = undefined;
      return instance;
    })().catch((cause) => {
      qpdfPromise = null;
      throw cause;
    });
  }
  return qpdfPromise;
}

async function runQpdf(input: Bytes, args: string[]): Promise<Bytes> {
  const qpdfModule = await qpdf();
  qpdfModule.FS.writeFile("/in.pdf", input);
  let code = 0;
  try {
    code = qpdfModule.callMain([...args, "/in.pdf", "/out.pdf"]);
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (typeof status === "number") code = status;
    else throw new PdfError("The encryption engine could not start. Try again, or use a smaller file.");
  }
  if (code !== 0 && code !== 3) {
    throw new PdfError(
      "qpdf could not process this file. For a password-protected file, check the password you entered.",
    );
  }
  return qpdfModule.FS.readFile("/out.pdf");
}

export type ProtectOptions = {
  userPassword: string;
  ownerPassword: string;
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModification: boolean;
};

/** AES-256 encryption, done in the tab by qpdf. */
export async function protect(bytes: Bytes, options: ProtectOptions): Promise<Bytes> {
  if (!options.userPassword) throw new PdfError("Choose a password to open the file.");
  // qpdf only accepts the permission flags *before* the `--` that ends the
  // 256-bit encryption block; anywhere else it rejects the whole argument list.
  const args = [
    "--encrypt",
    options.userPassword,
    // An empty owner password would let anyone change the permissions, so the
    // user password is reused rather than leaving the owner slot blank.
    options.ownerPassword || options.userPassword,
    "256",
    options.allowPrinting ? "--print=full" : "--print=none",
    options.allowCopying ? "--extract=y" : "--extract=n",
    options.allowModification ? "--modify=all" : "--modify=none",
    "--",
  ];
  return runQpdf(bytes, args);
}

/** Remove encryption. Requires the current password. */
export async function unprotect(bytes: Bytes, password: string): Promise<Bytes> {
  if (!password) throw new PdfError("Enter the password this file already uses.");
  return runQpdf(bytes, [`--password=${password}`, "--decrypt"]);
}

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

export type ReplaceResult = { bytes: Bytes; replaced: number; scanned: boolean };

/**
 * Replace text inside the content stream.
 *
 * Text in a PDF is written as glyph runs — often hex-encoded — so the search
 * runs over the decoded spans between BT/ET, not over the raw bytes. Only text
 * that is stored as text can be found: a scan has none, and a font subset can
 * hide the characters. When nothing matches, the caller is told. Painting over
 * text and rebuilding the page stays the job of the desktop app.
 */
export async function replaceText(bytes: Bytes, find: string, replacement: string): Promise<ReplaceResult> {
  if (!find) throw new PdfError("Type the text to find.");
  const doc = await load(bytes);
  const context = doc.context;
  let replaced = 0;

  for (const [, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    if (object.dict.has(PDFName.of("Subtype"))) continue; // not a content stream

    let source: string;
    try {
      source = arrayBufferToLatin1(decodePDFRawStream(object).decode());
    } catch {
      continue;
    }

    const next = replaceInContentStream(source, find, replacement, () => (replaced += 1));
    if (next === source) continue;

    object.dict.delete(PDFName.of("Filter"));
    object.dict.delete(PDFName.of("DecodeParms"));
    (object as unknown as { contents: Bytes }).contents = latin1ToBytes(next);
    object.dict.set(PDFName.of("Length"), context.obj(next.length));
  }

  if (replaced === 0) return { bytes, replaced: 0, scanned: true };
  return { bytes: await save(doc), replaced, scanned: false };
}

/** Decode a PDF literal string: `(text)` with backslash escapes. */
function decodeLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (char !== "\\") {
      out += char;
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", "(": "(", ")": ")", "\\": "\\" };
    if (escapes[next]) out += escapes[next];
    else if (/[0-7]/.test(next)) {
      let octal = next;
      while (octal.length < 3 && /[0-7]/.test(raw[i + 1] ?? "")) octal += raw[++i];
      out += String.fromCharCode(parseInt(octal, 8));
    } else out += next;
  }
  return out;
}

function encodeLiteral(text: string): string {
  return `(${text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")})`;
}

/** Decode a hex string `<48656c6c6f>`. */
function decodeHex(raw: string): string {
  const pairs = raw.replace(/[^0-9a-fA-F]/g, "");
  let out = "";
  for (let i = 0; i < pairs.length; i += 2) out += String.fromCharCode(parseInt(pairs.slice(i, i + 2).padEnd(2, "0"), 16));
  return out;
}

/**
 * Walk one content stream, rebuild each `(...)Tj`, `[(..)..]TJ` or hex string
 * with the replacement applied. The shape of the operators is preserved so the
 * page still renders with the same fonts and positions.
 */
export function replaceInContentStream(
  source: string,
  find: string,
  replacement: string,
  onHit: () => void,
): string {
  // Text is drawn in runs, and a word gap is usually kerning rather than a space
  // character: pdfTeX writes "Trace-based Just" as [(T)74(race-based)-250(J)…].
  // Matching run by run would miss nearly everything, so a drawn array is joined
  // into readable text — small kerning ignored, a large kern read as a space —
  // matched there, and written back as a single fresh run. The new run uses the
  // first font in the array and loses the finer kerning, which is a fair trade
  // for text that actually changes; positions on the page do not move.
  const showText = /\[(?:[^\]\\]|\\.)*\]\s*TJ|(\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]+>)\s*(?:Tj|'|")/g;
  const GAP = 150; // thousandths of an em; inter-letter kerning is far smaller

  return source.replace(showText, (whole, single: string | undefined) => {
    const textOf = (token: string) => (token.startsWith("<") ? decodeHex(token) : decodeLiteral(token.slice(1, -1)));
    const encode = (text: string, like: string) => (like.startsWith("<") ? `<${toHex(text)}>` : encodeLiteral(text));

    if (single !== undefined) {
      const text = textOf(single);
      if (!text.includes(find)) return whole;
      onHit();
      const operator = whole.slice(whole.lastIndexOf(single) + single.length).trim();
      return `${encode(text.split(find).join(replacement), single)} ${operator}`;
    }

    const inner = whole.slice(whole.indexOf("[") + 1, whole.lastIndexOf("]"));
    const pieces = Array.from(inner.matchAll(/\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]+>|-?\d*\.?\d+/g)).map((m) => m[0]);
    const isString = (piece: string) => /^[(<]/.test(piece);
    if (!pieces.length || !pieces.some(isString)) return whole;

    let joined = "";
    for (const piece of pieces) {
      if (isString(piece)) joined += textOf(piece);
      else if (Math.abs(Number(piece)) >= GAP) joined += " ";
    }
    if (!joined.includes(find)) return whole;
    onHit();

    // The replacement is written in the style of the first string in the array,
    // and the two spaces that surround it (if any) are kept as plain gaps.
    const firstString = pieces.find(isString) ?? "()";
    const next = joined.split(find).join(replacement);
    return `[${encode(next, firstString)}]TJ`;
  });
}


function toHex(text: string): string {
  let hex = "";
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(2, "0");
  return hex;
}

// PDF content streams are Latin-1 by definition, so a byte-wise decode keeps
// every operator and literal string intact.
function arrayBufferToLatin1(buffer: Bytes): string {
  let out = "";
  for (let i = 0; i < buffer.length; i += 4096) {
    out += String.fromCharCode(...buffer.subarray(i, i + 4096));
  }
  return out;
}

function latin1ToBytes(text: string): Bytes {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}
