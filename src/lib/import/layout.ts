// Layout engine for imported documents.
//
// The readers produce a small block model (headings, paragraphs, lists, tables, page breaks); this module
// draws it with pdf-lib's standard fonts. Wrapping, pagination, repeated table headers and page numbers are
// implemented here, so Word, Excel, PowerPoint, HTML, Markdown and text all share one consistent look and
// one tested code path. Text is real PDF text (selectable), not an image of a page.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { BlockStyle, ImportedDoc, Run, TableCell } from './types';

const PAGE_SIZES = {
  a4: [595.28, 841.89] as [number, number],
  letter: [612, 792] as [number, number],
};

const INK = rgb(0.11, 0.12, 0.14);
const MUTED = rgb(0.42, 0.45, 0.5);
const GRID = rgb(0.72, 0.74, 0.78);
const HEADER_FILL = rgb(0.945, 0.95, 0.96);
const QUOTE_BAR = rgb(0.72, 0.76, 0.84);

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
  mono: PDFFont;
  monoBold: PDFFont;
}

/** Minimal measuring surface, so the wrapping algorithm can be unit-tested without embedding fonts. */
export interface Metrics {
  widthOf(text: string, size: number, bold: boolean, italic: boolean): number;
}

export interface LayoutOptions {
  paper?: 'a4' | 'letter';
  landscape?: boolean;
  margin?: number;
  baseSize?: number;
  serif?: boolean;
  pageNumbers?: boolean;
  created?: Date;
  onProgress?: (value: number, message: string) => void;
  checkpoint?: () => Promise<void>;
}

export interface LayoutResult {
  bytes: Uint8Array;
  pages: number;
  warnings: string[];
}

function blockText(block: ImportedDoc['blocks'][number]): string {
  return block.kind === 'para' ? block.runs.map((run) => run.text).join('').trim() : '';
}

/**
 * Word documents exported by PDFCut carry a Title style *and* a Heading 1 with the same words, so importing
 * them back would print the title twice. Drop a heading that repeats the title right above it.
 */
export function dropDuplicateTitle(blocks: ImportedDoc['blocks']): ImportedDoc['blocks'] {
  const out: ImportedDoc['blocks'] = [];
  for (const block of blocks) {
    const previous = out[out.length - 1];
    const repeats =
      block.kind === 'para' &&
      !block.list &&
      (block.style === 'heading1' || block.style === 'heading2') &&
      previous?.kind === 'para' &&
      previous.style === 'title' &&
      blockText(previous) === blockText(block);
    if (!repeats) out.push(block);
  }
  return out;
}

interface StyleSpec {
  size: number;
  /** Multiplier applied to the font size to get the line height. */
  line: number;
  before: number;
  after: number;
  italic?: boolean;
  mono?: boolean;
}

const STYLES: Record<BlockStyle, StyleSpec> = {
  title: { size: 21, line: 1.3, before: 0, after: 14 },
  heading1: { size: 16, line: 1.3, before: 14, after: 6 },
  heading2: { size: 13, line: 1.32, before: 12, after: 5 },
  heading3: { size: 11.5, line: 1.34, before: 10, after: 4 },
  body: { size: 10.5, line: 1.5, before: 0, after: 7 },
  quote: { size: 10.5, line: 1.48, before: 2, after: 8, italic: true },
  mono: { size: 9.5, line: 1.42, before: 2, after: 8, mono: true },
};

// ---------------------------------------------------------------------------------------------
// Text safety: standard PDF fonts only cover WinAnsi. Everything else becomes "?" and the user is told
// once, instead of the conversion failing halfway through.
// ---------------------------------------------------------------------------------------------

const WIN_ANSI_EXTRA = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d,
  0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

function isWinAnsi(code: number): boolean {
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WIN_ANSI_EXTRA.has(code);
}

/** Symbols with a plain-text equivalent, so an arrow does not become a question mark. */
const TRANSLITERATE: Record<string, string> = {
  '\u2192': '->',
  '\u2190': '<-',
  '\u2194': '<->',
  '\u21d2': '=>',
  '\u21d0': '<=',
  '\u2212': '-',
  '\u2010': '-',
  '\u2011': '-',
  '\u2012': '-',
  '\u2015': '-',
  '\u22ef': '...',
};

export function pdfText(value: string): { text: string; replaced: number } {
  let text = '';
  let replaced = 0;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\n') text += '\n';
    else if (char === '\t') text += ' ';
    else if (char === '\u00a0') text += ' ';
    else if (code === 0xfeff) continue;
    else if (isWinAnsi(code)) text += char;
    else if (TRANSLITERATE[char]) text += TRANSLITERATE[char];
    else {
      text += '?';
      replaced += 1;
    }
  }
  return { text, replaced };
}

// ---------------------------------------------------------------------------------------------
// Wrapping
// ---------------------------------------------------------------------------------------------

function fitPrefix(text: string, measure: (value: string) => number, maxWidth: number): number {
  if (measure(text) <= maxWidth) return text.length;
  let low = 1;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (measure(text.slice(0, mid)) <= maxWidth) low = mid;
    else high = mid - 1;
  }
  return Math.max(1, low);
}

/**
 * Greedy word wrap that keeps run styling. Explicit `\n` starts a new line; words longer than the column
 * are split by character. Returns lines of runs, with trailing whitespace removed.
 */
export function wrapRuns(runs: Run[], maxWidth: number, size: number, metrics: Metrics, italicDefault = false): Run[][] {
  const lines: Run[][] = [];
  let line: Run[] = [];
  let width = 0;
  const limit = Math.max(24, maxWidth);

  const flush = (force: boolean): void => {
    while (line.length > 0 && !line[line.length - 1].text.trim()) line.pop();
    if (line.length > 0) lines.push(line);
    else if (force && lines.length > 0) lines.push([]);
    line = [];
    width = 0;
  };

  const add = (value: string, bold: boolean, italic: boolean): void => {
    const last = line[line.length - 1];
    if (last && Boolean(last.bold) === bold && Boolean(last.italic) === italic) last.text += value;
    else line.push({ text: value, bold: bold || undefined, italic: italic || undefined });
  };

  for (const run of runs) {
    const bold = Boolean(run.bold);
    const italic = Boolean(run.italic) || italicDefault;
    const measure = (value: string): number => metrics.widthOf(value, size, bold, italic);
    for (const part of run.text.split(/(\n|[ \t]+)/)) {
      if (!part) continue;
      if (part === '\n') {
        flush(true);
        continue;
      }
      if (/^[ \t]+$/.test(part)) {
        if (line.length === 0) continue;
        add(' ', bold, italic);
        width += measure(' ');
        continue;
      }
      if (line.length > 0 && width + measure(part) > limit) flush(false);
      if (measure(part) <= limit) {
        add(part, bold, italic);
        width += measure(part);
        continue;
      }
      let rest = part;
      while (rest) {
        const take = fitPrefix(rest, measure, limit);
        add(rest.slice(0, take), bold, italic);
        width += measure(rest.slice(0, take));
        rest = rest.slice(take);
        if (rest) flush(false);
      }
    }
  }
  flush(false);
  while (lines.length > 0 && lines[lines.length - 1].length === 0) lines.pop();
  return lines;
}

/** Relative column widths: measured from the content, scaled to the page, never below a legible minimum. */
export function columnWidths(
  rows: TableCell[][],
  available: number,
  size: number,
  metrics: Metrics,
  hints?: number[],
): number[] {
  const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (columns === 0) return [];
  const minimum = Math.min(40, available / Math.max(1, columns));

  const fit = (widths: number[]): number[] => {
    const total = widths.reduce((sum, value) => sum + value, 0) || 1;
    const scaled = widths.map((value) => Math.max(minimum, (value / total) * available));
    const sum = scaled.reduce((a, b) => a + b, 0);
    return scaled.map((value) => (value / sum) * available);
  };

  if (hints && hints.some((hint) => hint > 0)) {
    const weights = Array.from({ length: columns }, (_, index) => (hints[index] && hints[index] > 0 ? hints[index] : 8));
    return fit(weights);
  }

  const measured = Array.from({ length: columns }, (_, index) => {
    let widest = 0;
    let longest = 0;
    for (const row of rows) {
      const cell = row[index];
      if (!cell) continue;
      const text = pdfText(cell.runs.map((run) => run.text).join('')).text;
      longest = Math.max(longest, Math.min(metrics.widthOf(text, size, false, false) * 0.7, 210));
      for (const word of text.split(/\s+/)) widest = Math.max(widest, metrics.widthOf(word, size, false, false));
    }
    return Math.max(46, Math.min(230, Math.max(widest + 14, longest + 12)));
  });
  return fit(measured);
}

// ---------------------------------------------------------------------------------------------
// PDF rendering
// ---------------------------------------------------------------------------------------------

export async function layoutToPdf(doc: ImportedDoc, options: LayoutOptions = {}): Promise<LayoutResult> {
  const pdf = await PDFDocument.create();
  const serif = options.serif ?? false;
  const sans = serif
    ? { regular: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, italic: StandardFonts.TimesRomanItalic, boldItalic: StandardFonts.TimesRomanBoldItalic }
    : { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, italic: StandardFonts.HelveticaOblique, boldItalic: StandardFonts.HelveticaBoldOblique };

  const fonts: Fonts = {
    regular: await pdf.embedFont(sans.regular),
    bold: await pdf.embedFont(sans.bold),
    italic: await pdf.embedFont(sans.italic),
    boldItalic: await pdf.embedFont(sans.boldItalic),
    mono: await pdf.embedFont(StandardFonts.Courier),
    monoBold: await pdf.embedFont(StandardFonts.CourierBold),
  };
  const metrics: Metrics = {
    widthOf: (text, size, bold, italic) => {
      const font = bold && italic ? fonts.boldItalic : bold ? fonts.bold : italic ? fonts.italic : fonts.regular;
      return font.widthOfTextAtSize(text, size);
    },
  };

  const paper = options.paper ?? 'a4';
  const [portraitWidth, portraitHeight] = PAGE_SIZES[paper] ?? PAGE_SIZES.a4;
  const landscape = options.landscape ?? doc.orientation === 'landscape';
  const width = landscape ? portraitHeight : portraitWidth;
  const height = landscape ? portraitWidth : portraitHeight;
  const margin = options.margin ?? 56;
  const contentWidth = width - margin * 2;
  const footer = options.pageNumbers === false ? 0 : 18;
  const pageBottom = margin + footer;
  const baseSize = options.baseSize ?? 10.5;

  let page: PDFPage = pdf.addPage([width, height]);
  let y = height - margin;
  let pageSerial = 0;
  const warnings = new Set<string>();
  let replacedCharacters = 0;

  const newPage = (): void => {
    page = pdf.addPage([width, height]);
    pageSerial += 1;
    y = height - margin;
  };

  const ensure = (needed: number): void => {
    if (y - needed < pageBottom && y < height - margin - 0.5) newPage();
  };

  const sanitize = (runs: Run[]): Run[] => {
    const out: Run[] = [];
    for (const run of runs) {
      const { text, replaced } = pdfText(run.text);
      replacedCharacters += replaced;
      if (!text) continue;
      out.push({ ...run, text });
    }
    return out;
  };

  const fontOf = (run: Run, italicDefault = false, forceBold = false): PDFFont => {
    const bold = forceBold || Boolean(run.bold);
    const italic = Boolean(run.italic) || italicDefault;
    return bold && italic ? fonts.boldItalic : bold ? fonts.bold : italic ? fonts.italic : fonts.regular;
  };

  const drawLine = (line: Run[], x: number, size: number, italicDefault = false, forceBold = false): void => {
    let cursor = x;
    for (const run of line) {
      const font = fontOf(run, italicDefault, forceBold);
      page.drawText(run.text, { x: cursor, y: y - size, size, font, color: INK });
      cursor += font.widthOfTextAtSize(run.text, size);
    }
  };

  const blocks = dropDuplicateTitle(doc.blocks);
  const total = Math.max(1, blocks.length);

  for (const [index, block] of blocks.entries()) {
    if (index % 8 === 0) await options.checkpoint?.();

    if (block.kind === 'break') {
      newPage();
      continue;
    }

    if (block.kind === 'para') {
      const spec = STYLES[block.style] ?? STYLES.body;
      const size = block.style === 'body' ? baseSize : spec.size;
      const lineHeight = size * spec.line;
      const level = block.list?.level ?? 0;
      const gutter = block.list ? 24 + level * 15 : 0;
      const extra = block.style === 'quote' ? 12 : 0;
      const runs = sanitize(block.runs);
      if (runs.length === 0) continue;

      if (y < height - margin - 0.5) y -= spec.before;
      if (y - lineHeight < pageBottom) newPage();

      const lines = wrapRuns(runs, contentWidth - gutter - extra, size, metrics, spec.italic);
      if (lines.length === 0) continue;

      if (block.style !== 'body' && block.style !== 'quote' && block.style !== 'mono') {
        // Keep a heading together with the first two lines of whatever follows it.
        ensure(lines.length * lineHeight + lineHeight * 2);
      }

      const x = margin + gutter + extra;
      let markerPending = Boolean(block.list);
      for (const line of lines) {
        if (y - lineHeight < pageBottom) newPage();
        if (markerPending && block.list) {
          const markerFont = fonts.regular;
          const markerWidth = markerFont.widthOfTextAtSize(block.list.marker, size);
          page.drawText(block.list.marker, {
            x: margin + level * 15 + Math.max(0, 16 - markerWidth),
            y: y - size,
            size,
            font: markerFont,
            color: INK,
          });
          markerPending = false;
        }
        if (line.length > 0) drawLine(line, x, size, spec.italic);
        if (block.style === 'quote') {
          page.drawRectangle({ x: margin + 2, y: y - lineHeight + 1, width: 2, height: lineHeight - 2, color: QUOTE_BAR });
        }
        y -= lineHeight;
      }
      y -= spec.after;
      options.onProgress?.((index + 1) / total, 'Laying out the document');
      continue;
    }

    // Tables -------------------------------------------------------------------------------
    const rows = block.rows.filter((row) => row.length > 0);
    if (rows.length === 0) continue;
    const size = Math.min(baseSize, 9.5);
    const lineHeight = size * 1.34;
    const padX = 4.5;
    const padY = 4;
    const widths = columnWidths(rows, contentWidth, size, metrics, block.widths);
    const totalWidth = widths.reduce((sum, value) => sum + value, 0);

    const planRow = (row: TableCell[]): { cells: Array<{ lines: Run[][]; align: TableCell['align']; }>; lineCount: number } => {
      const cells = widths.map((columnWidth, columnIndex) => {
        const cell = row[columnIndex];
        const runs = cell ? sanitize(cell.runs) : [];
        const lines = runs.length > 0 ? wrapRuns(runs, Math.max(10, columnWidth - padX * 2), size, metrics) : [];
        return { lines: lines.length > 0 ? lines : [[]], align: cell?.align ?? 'left' };
      });
      return { cells, lineCount: Math.max(1, ...cells.map((cell) => cell.lines.length)) };
    };

    const drawSlice = (plan: ReturnType<typeof planRow>, start: number, count: number, header: boolean): void => {
      const sliceHeight = count * lineHeight + padY * 2;
      ensure(sliceHeight);
      const top = y;
      if (header) {
        page.drawRectangle({ x: margin, y: top - sliceHeight, width: totalWidth, height: sliceHeight, color: HEADER_FILL });
      }
      let x = margin;
      for (const [columnIndex, cell] of plan.cells.entries()) {
        const cellWidth = widths[columnIndex];
        for (let lineIndex = 0; lineIndex < count; lineIndex++) {
          const line = cell.lines[start + lineIndex];
          if (!line || line.length === 0) continue;
          const baseline = top - padY - size - lineIndex * lineHeight;
          const lineWidth = line.reduce((sum, run) => sum + metrics.widthOf(run.text, size, Boolean(run.bold), Boolean(run.italic)), 0);
          let cursor = x + padX;
          if (cell.align === 'right') cursor = x + cellWidth - padX - lineWidth;
          else if (cell.align === 'center') cursor = x + Math.max(padX, (cellWidth - lineWidth) / 2);
          for (const run of line) {
            const font = fontOf(run, false, header);
            page.drawText(run.text, { x: cursor, y: baseline, size, font, color: INK });
            cursor += font.widthOfTextAtSize(run.text, size);
          }
        }
        x += cellWidth;
      }
      page.drawRectangle({ x: margin, y: top - sliceHeight, width: totalWidth, height: sliceHeight, borderColor: GRID, borderWidth: 0.6 });
      let borderX = margin;
      for (let columnIndex = 0; columnIndex < widths.length - 1; columnIndex++) {
        borderX += widths[columnIndex];
        page.drawLine({ start: { x: borderX, y: top }, end: { x: borderX, y: top - sliceHeight }, thickness: 0.5, color: GRID });
      }
      y = top - sliceHeight;
    };

    const repeatHeader = block.header && rows.length > 1;
    const headerPlan = repeatHeader ? planRow(rows[0]) : null;
    const headerHeight = headerPlan ? headerPlan.lineCount * lineHeight + padY * 2 : 0;
    const canRepeatHeader = headerPlan !== null && headerPlan.lineCount <= 3;
    let headerPage = -1;
    const firstBodyRow = repeatHeader ? 1 : 0;

    const drawHeader = (): void => {
      if (!headerPlan || !canRepeatHeader) return;
      if (y - headerHeight < pageBottom + lineHeight) newPage();
      drawSlice(headerPlan, 0, headerPlan.lineCount, true);
      headerPage = pageSerial;
    };

    ensure(lineHeight * 3);
    for (let rowIndex = firstBodyRow; rowIndex < rows.length; rowIndex++) {
      const plan = planRow(rows[rowIndex]);
      let start = 0;
      while (start < plan.lineCount) {
        if (canRepeatHeader && headerPage !== pageSerial) drawHeader();
        const available = y - pageBottom;
        const fitLines = Math.floor((available - padY * 2) / lineHeight);
        if (fitLines <= 0) {
          newPage();
          continue;
        }
        const take = Math.min(plan.lineCount - start, fitLines);
        drawSlice(plan, start, take, false);
        start += take;
        if (start < plan.lineCount) newPage();
      }
      if (index % 4 === 0) await options.checkpoint?.();
    }
    y -= 10;
    options.onProgress?.((index + 1) / total, 'Laying out tables');
  }

  // Page numbers are added once the page count is known.
  if (options.pageNumbers !== false) {
    const pages = pdf.getPages();
    const label = (index: number): string => `Page ${index + 1} of ${pages.length}`;
    pages.forEach((target, index) => {
      const text = label(index);
      const font = fonts.regular;
      const textWidth = font.widthOfTextAtSize(text, 8);
      target.drawText(text, { x: (width - textWidth) / 2, y: Math.max(10, margin / 2 - 4), size: 8, font, color: MUTED });
    });
  }

  if (doc.title) pdf.setTitle(doc.title);
  if (doc.author) pdf.setAuthor(doc.author);
  // pdf-lib overwrites the Producer on save, but Creator and the document title survive.
  pdf.setCreator('PDFCut');
  pdf.setCreationDate(options.created ?? new Date());
  pdf.setModificationDate(options.created ?? new Date());

  if (replacedCharacters > 0) {
    warnings.add(
      `${replacedCharacters} character${replacedCharacters === 1 ? '' : 's'} outside Western European scripts cannot be shown with the standard PDF fonts and were replaced with “?”.`,
    );
  }
  const bytes = await pdf.save();
  return { bytes, pages: pdf.getPageCount(), warnings: [...warnings] };
}
