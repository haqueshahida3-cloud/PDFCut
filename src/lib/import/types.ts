// Document model shared by every importer (Word, Excel, PowerPoint, HTML, Markdown, plain text).
//
// The readers turn each source format into this small, format-independent structure; `layout.ts` then
// draws it into a PDF with pdf-lib. Keeping the model plain data means the readers and the layout engine
// are unit-testable in Node without a DOM, a canvas or an Office application.

export type BlockStyle = 'title' | 'heading1' | 'heading2' | 'heading3' | 'body' | 'quote' | 'mono';

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export interface ParaBlock {
  kind: 'para';
  style: BlockStyle;
  runs: Run[];
  /** Set for list items; `marker` is drawn in the gutter (bullet or "1."). */
  list?: { ordered: boolean; marker: string; level: number };
}

export interface TableCell {
  runs: Run[];
  header?: boolean;
  align?: 'left' | 'right' | 'center';
  /** Set by the spreadsheet reader; kept so future writers can treat numbers as numbers. */
  numeric?: boolean;
}

export interface TableBlock {
  kind: 'table';
  rows: TableCell[][];
  /** Repeat the first row at the top of every page the table spans. */
  header: boolean;
  /** Relative column widths (character units for Excel, points for PowerPoint). Optional. */
  widths?: number[];
}

export interface PageBreakBlock {
  kind: 'break';
}

export type DocBlock = ParaBlock | TableBlock | PageBreakBlock;

export interface ImportedDoc {
  title: string;
  author?: string;
  blocks: DocBlock[];
  /** Human-readable limits the reader hit (missing images, clipped sheets, …). Shown in the UI. */
  warnings: string[];
  /** Presentations read best on landscape pages; the other importers leave this unset. */
  orientation?: 'landscape' | 'portrait';
}

/** Runs with no text at all are dropped, and adjacent runs with the same styling are merged. */
export function normalizeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    const text = run.text.split('\u0000').join('');
    if (!text) continue;
    const previous = out[out.length - 1];
    if (previous && Boolean(previous.bold) === Boolean(run.bold) && Boolean(previous.italic) === Boolean(run.italic)) {
      previous.text += text;
    } else {
      out.push({ ...run, text });
    }
  }
  return out;
}

export function textOfRuns(runs: Run[]): string {
  return runs.map((r) => r.text).join('');
}

/** Builds a paragraph, or `null` when the text is blank (empty Word paragraphs are pure spacing). */
export function paragraph(
  runs: Run[],
  style: BlockStyle = 'body',
  list?: { ordered: boolean; marker: string; level: number },
): ParaBlock | null {
  const cleaned = normalizeRuns(runs);
  if (!textOfRuns(cleaned).trim()) return null;
  const block: ParaBlock = { kind: 'para', style, runs: cleaned };
  if (list) block.list = list;
  return block;
}

export function plainRuns(text: string): Run[] {
  return text ? [{ text }] : [];
}

/** Table cells from strings; right-aligned and marked numeric when the text is a plain number. */
export function textCells(rows: Array<Array<string | number>>, header = true): TableCell[][] {
  return rows.map((row, rowIndex) =>
    row.map((value) => {
      const text = String(value ?? '');
      const numeric = /^-?\d+(?:\.\d+)?$/.test(text.trim());
      return {
        runs: plainRuns(text),
        header: header && rowIndex === 0,
        align: numeric ? ('right' as const) : ('left' as const),
      };
    }),
  );
}
