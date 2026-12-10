// Public API for importing documents into PDF (PDFCut 2.0, phase 2).
//
// Word, Excel, PowerPoint, HTML, Markdown and plain text are read locally: Office files are unzipped and
// their XML is parsed by the hand-written readers in this folder, then the shared layout engine draws real
// PDF text with pdf-lib. No converter binary, no new dependency and no network request.
import { readDocx } from './docx-read';
import { readHtml } from './html-read';
import { layoutToPdf } from './layout';
import { readMarkdown, readPlainText } from './markdown-read';
import { readPptx } from './pptx-read';
import type { DocBlock, ImportedDoc } from './types';
import { readXlsx } from './xlsx-read';

export type ImportKind = 'docx' | 'xlsx' | 'pptx' | 'html' | 'markdown' | 'text';

export interface ImportSourceInfo {
  label: string;
  extensions: string[];
  /** Shown under the format picker so the promise matches what the PDF will contain. */
  note: string;
}

export const IMPORT_SOURCES: Record<ImportKind, ImportSourceInfo> = {
  docx: {
    label: 'Word (.docx)',
    extensions: ['docx'],
    note: 'Headings, bold/italic text, bullet and numbered lists, tables and page breaks are rebuilt as PDF text.',
  },
  xlsx: {
    label: 'Excel (.xlsx)',
    extensions: ['xlsx'],
    note: 'Every worksheet becomes a section with a real table: numbers keep their alignment, percentages and dates are shown the way Excel shows them.',
  },
  pptx: {
    label: 'PowerPoint (.pptx)',
    extensions: ['pptx'],
    note: 'One section per slide on landscape pages: the title becomes a heading, body text keeps its bullets, tables stay tables.',
  },
  html: {
    label: 'HTML (.html)',
    extensions: ['html', 'htm'],
    note: 'Headings, paragraphs, lists, tables and block quotes are laid out; scripts, styles and images are skipped.',
  },
  markdown: {
    label: 'Markdown (.md)',
    extensions: ['md', 'markdown', 'mdown'],
    note: 'Headings, lists, tables, quotes, fenced code and bold/italic are rendered with the same layout engine.',
  },
  text: {
    label: 'Text (.txt)',
    extensions: ['txt', 'text', 'log'],
    note: 'Paragraphs and line breaks are kept; the text is typeset on the same page size as every other import.',
  },
};

export const IMPORT_ACCEPT =
  '.docx,.xlsx,.pptx,.html,.htm,.md,.markdown,.mdown,.txt,.text,.log,' +
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document,' +
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,' +
  'application/vnd.openxmlformats-officedocument.presentationml.presentation,' +
  'text/html,text/markdown,text/plain';

/** Detects the reader from the file name; `null` means the format is not supported. */
export function detectImportKind(fileName: string): ImportKind | null {
  const extension = fileName.toLowerCase().split('.').pop() ?? '';
  for (const [kind, info] of Object.entries(IMPORT_SOURCES) as Array<[ImportKind, ImportSourceInfo]>) {
    if (info.extensions.includes(extension)) return kind;
  }
  return null;
}

function decodeText(bytes: Uint8Array): string {
  const text = new TextDecoder('utf-8').decode(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function readImport(bytes: Uint8Array, kind: ImportKind, title: string): Promise<ImportedDoc> | ImportedDoc {
  switch (kind) {
    case 'docx':
      return readDocx(bytes, title);
    case 'xlsx':
      return readXlsx(bytes, title);
    case 'pptx':
      return readPptx(bytes, title);
    case 'html':
      return readHtml(decodeText(bytes), title);
    case 'markdown':
      return readMarkdown(decodeText(bytes), title);
    case 'text':
      return readPlainText(decodeText(bytes), title);
  }
}

export interface ImportInput {
  name: string;
  kind: ImportKind;
  bytes: Uint8Array;
}

export interface ImportPdfOptions {
  files: ImportInput[];
  paper?: 'a4' | 'letter';
  pageNumbers?: boolean;
  serif?: boolean;
  /** Fixed timestamp for reproducible output (tests pass one). */
  created?: Date;
  onProgress?: (value: number, message: string) => void;
  checkpoint?: () => Promise<void>;
}

export interface ImportPdfResult {
  bytes: Uint8Array;
  pages: number;
  warnings: string[];
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '') || name;
}

/**
 * Reads every dropped file and lays the combined content out as one PDF. Each file starts on a new page;
 * all slides stay landscape when every input is a presentation.
 */
export async function importToPdf(options: ImportPdfOptions): Promise<ImportPdfResult> {
  const { files } = options;
  if (files.length === 0) throw new Error('Choose at least one document to convert.');

  const docs: ImportedDoc[] = [];
  const warnings: string[] = [];
  const totalFiles = files.length;

  for (const [index, file] of files.entries()) {
    await options.checkpoint?.();
    options.onProgress?.(
      (index / totalFiles) * 0.7,
      `Reading ${file.name} (${index + 1} of ${totalFiles})`,
    );
    const doc = await readImport(file.bytes, file.kind, baseName(file.name));
    docs.push(doc);
    warnings.push(...doc.warnings);
  }

  const usable = docs.filter((doc) => doc.blocks.length > 0);
  const blocks: DocBlock[] = [];
  for (const doc of usable) {
    if (blocks.length > 0) blocks.push({ kind: 'break' });
    blocks.push(...doc.blocks);
    if (blocks.length > 250_000) throw new Error('These documents are too large to lay out in one PDF.');
  }

  if (blocks.length === 0) {
    throw new Error('No readable text was found in the selected file(s), so there is nothing to put in the PDF.');
  }

  const landscape = usable.length > 0 && files.every((file) => file.kind === 'pptx');
  const title =
    usable.length === 1
      ? usable[0].title
      : `${usable[0].title} and ${usable.length - 1} more document${usable.length === 2 ? '' : 's'}`;
  const author = usable.find((doc) => doc.author)?.author;

  options.onProgress?.(0.72, 'Laying out the PDF');
  const result = await layoutToPdf(
    {
      title,
      author,
      blocks,
      warnings: [],
      orientation: landscape ? 'landscape' : 'portrait',
    },
    {
      paper: options.paper ?? 'a4',
      landscape,
      pageNumbers: options.pageNumbers ?? true,
      serif: options.serif,
      created: options.created,
      onProgress: (value, message) => options.onProgress?.(0.72 + value * 0.28, message),
      checkpoint: options.checkpoint,
    },
  );

  const unique = [...new Set([...warnings, ...result.warnings])];
  options.onProgress?.(1, 'Done');
  return { bytes: result.bytes, pages: result.pages, warnings: unique };
}

export { layoutToPdf, wrapRuns, columnWidths, pdfText } from './layout';
export type { LayoutOptions, LayoutResult, Metrics } from './layout';
export { readDocx, readXlsx, readPptx, readHtml, readMarkdown, readPlainText };
export type { DocBlock, ImportedDoc, ParaBlock, Run, TableBlock, TableCell, BlockStyle } from './types';
