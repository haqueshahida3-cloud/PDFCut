// Structure model shared by every document export (DOCX, XLSX, PPTX, EPUB, HTML).
//
// `extract.ts` turns a PDF page into positioned text items; the pure functions here group those items
// into visual lines, recognise headings, lists and simple tables, and merge continuation lines into
// paragraphs. Keeping this layer pure means the heuristics are unit-testable without pdf.js, a canvas
// or a browser, and every writer receives the same, stable structure.

export interface RawItem {
  text: string;
  /** Left edge in PDF points, origin bottom-left. */
  x: number;
  /** Baseline in PDF points, origin bottom-left. */
  y: number;
  /** Width in points. */
  w: number;
  /** Approximate font size in points. */
  h: number;
}

export interface RawLine {
  text: string;
  /** Column cells: a line with two or more gaps wide enough to be a table divider. */
  cells: string[];
  x: number;
  y: number;
  size: number;
  width: number;
}

export interface RawPage {
  width: number;
  height: number;
  items: RawItem[];
}

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'table'; rows: string[][]; header: boolean };

export interface PageModel {
  width: number;
  height: number;
  blocks: Block[];
}

export interface DocModel {
  title: string;
  pages: PageModel[];
}

const BULLETS = /^[•▪◦‣·●○■□➤►▸▹–—-]\s+/;
const ORDERED = /^(?:\d{1,3}|[a-zA-Z]|[ivxIVX]{1,5})[.)]\s+/;

export interface ListMarker {
  ordered: boolean;
  body: string;
}

/** Recognises a bullet or numbered list marker at the start of a line. */
export function detectListMarker(text: string): ListMarker | null {
  if (BULLETS.test(text)) return { ordered: false, body: text.replace(BULLETS, '').trim() };
  if (ORDERED.test(text)) return { ordered: true, body: text.replace(ORDERED, '').trim() };
  return null;
}

function median(values: number[]): number {
  if (values.length === 0) return 10;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Most common font size on the page — the body text size used to scale headings. */
export function bodySizeOf(lines: RawLine[]): number {
  if (lines.length === 0) return 10;
  const counts = new Map<number, number>();
  for (const line of lines) {
    const key = Math.round(line.size * 2) / 2;
    counts.set(key, (counts.get(key) ?? 0) + Math.max(1, line.text.length));
  }
  let best = 10;
  let bestCount = -1;
  for (const [size, count] of counts) {
    if (count > bestCount) {
      best = size;
      bestCount = count;
    }
  }
  return best || median(lines.map((l) => l.size));
}

/** Groups positioned items into visual lines (top to bottom) and detects column cells inside each line. */
export function groupLines(items: RawItem[]): RawLine[] {
  const usable = items.filter((it) => it.text.trim().length > 0);
  if (usable.length === 0) return [];

  const sorted = [...usable].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: RawItem[][] = [];
  for (const item of sorted) {
    const row = rows[rows.length - 1];
    const reference = row?.[0];
    const tolerance = Math.max(2, Math.max(item.h, reference?.h ?? item.h) * 0.55);
    if (row && reference && Math.abs(reference.y - item.y) <= tolerance) row.push(item);
    else rows.push([item]);
  }

  const lines: RawLine[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    const size = median(row.map((it) => it.h)) || 10;
    const cellGap = Math.max(14, size * 1.6);

    let text = '';
    let previousEnd: number | null = null;
    const cells: string[] = [];
    let cell = '';
    for (const item of row) {
      const gap = previousEnd === null ? 0 : item.x - previousEnd;
      const separator = previousEnd === null || gap < size * 0.15 ? '' : ' ';
      text += separator + item.text;
      if (previousEnd !== null && gap > cellGap) {
        cells.push(cell.trim());
        cell = item.text;
      } else {
        cell += separator + item.text;
      }
      previousEnd = item.x + (item.w || 0);
    }
    if (cell.trim()) cells.push(cell.trim());

    const first = row[0];
    const last = row[row.length - 1];
    lines.push({
      text: text.replace(/\s+/g, ' ').trim(),
      cells: cells.filter((c) => c.length > 0),
      x: first.x,
      y: first.y,
      size,
      width: Math.max(0, last.x + (last.w || 0) - first.x),
    });
  }
  return lines.filter((line) => line.text.length > 0);
}

function headingLevel(line: RawLine, bodySize: number): 1 | 2 | 3 | null {
  const ratio = line.size / (bodySize || 10);
  const text = line.text.trim();
  const words = text.split(/\s+/).length;
  const looksLikeProse = /[.;,]$/.test(text) && words > 8;
  if (text.length === 0 || text.length > 120 || words > 18 || looksLikeProse) return null;
  if (ratio >= 1.45) return 1;
  if (ratio >= 1.18) return 2;
  if (ratio >= 1.07 && words <= 12 && !/[.,;:]$/.test(text)) return 3;
  return null;
}

function joinContinuation(previous: string, next: string): string {
  if (!previous) return next;
  if (/[‐-]$/.test(previous) && /^[a-zà-ÿ]/.test(next)) return previous.slice(0, -1) + next;
  return `${previous} ${next}`;
}

/** Turns one page of positioned items into headings, paragraphs, lists and tables. */
export function buildPageModel(page: RawPage): PageModel {
  const lines = groupLines(page.items);
  const bodySize = bodySizeOf(lines);
  const blocks: Block[] = [];

  let index = 0;
  while (index < lines.length) {
    const line = lines[index];

    // --- table: two or more consecutive cell rows
    if (line.cells.length >= 2) {
      const rows: string[][] = [line.cells];
      let next = index + 1;
      while (next < lines.length && lines[next].cells.length >= 2) {
        rows.push(lines[next].cells);
        next += 1;
      }
      if (rows.length >= 2) {
        const columns = Math.max(...rows.map((r) => r.length));
        const padded = rows.map((r) => [...r, ...Array(columns - r.length).fill('')]);
        blocks.push({ kind: 'table', rows: padded, header: false });
        index = next;
        continue;
      }
    }

    // --- heading
    const level = headingLevel(line, bodySize);
    if (level !== null) {
      blocks.push({ kind: 'heading', level, text: line.text });
      index += 1;
      continue;
    }

    // --- list (consecutive items of the same kind are merged)
    const marker = detectListMarker(line.text);
    if (marker) {
      const items = [marker.body];
      let next = index + 1;
      while (next < lines.length) {
        const nextMarker = detectListMarker(lines[next].text);
        if (!nextMarker || nextMarker.ordered !== marker.ordered) break;
        items.push(nextMarker.body);
        next += 1;
      }
      blocks.push({ kind: 'list', ordered: marker.ordered, items });
      index = next;
      continue;
    }

    // --- paragraph: absorb continuation lines until the layout says otherwise
    let text = line.text;
    let next = index + 1;
    while (next < lines.length) {
      const candidate = lines[next];
      if (candidate.cells.length >= 2) break;
      if (headingLevel(candidate, bodySize) !== null) break;
      if (detectListMarker(candidate.text)) break;
      const verticalGap = lines[next - 1].y - candidate.y;
      const sameIndent = Math.abs(candidate.x - line.x) <= 24;
      if (!sameIndent || verticalGap > Math.max(candidate.size, lines[next - 1].size) * 1.9) break;
      text = joinContinuation(text, candidate.text);
      next += 1;
    }
    blocks.push({ kind: 'paragraph', text });
    index = next;
  }

  return { width: page.width, height: page.height, blocks };
}

/** Builds the document model and derives a sensible title from the first heading. */
export function buildModel(pages: RawPage[], fallbackTitle: string): DocModel {
  const models = pages.map(buildPageModel);
  const firstHeading = models.flatMap((p) => p.blocks).find((b) => b.kind === 'heading');
  const title = (firstHeading?.kind === 'heading' ? firstHeading.text : '') || fallbackTitle || 'Document';
  return { title: title.slice(0, 200), pages: models };
}

/** Plain text of one page, used by the HTML/EPUB fallbacks and by tests. */
export function pageTextOf(page: PageModel): string {
  return page.blocks
    .map((block) => {
      if (block.kind === 'heading' || block.kind === 'paragraph') return block.text;
      if (block.kind === 'list') return block.items.join('\n');
      return block.rows.map((row) => row.join('\t')).join('\n');
    })
    .join('\n\n');
}
