// PDF reader used by the document exports: pulls positioned text items out of every page with pdf.js.
// The geometry work happens in `model.ts`; this module only talks to pdf.js so the heuristics stay testable.
import { openPdf, type PdfDoc } from '../pdfjs';
import type { RawItem, RawPage } from './model';

export interface ExtractOptions {
  /** Called after each page with the number of finished pages. */
  onProgress?: (done: number, total: number) => void;
  /** Awaited between pages so the job can be paused or cancelled. */
  checkpoint?: () => Promise<void>;
  /** Reuse an already-open document instead of parsing the bytes again. */
  doc?: PdfDoc;
  /** First page (1-based) and count, so the UI can honour a page range later. */
  firstPage?: number;
  pageCount?: number;
}

function itemsOf(content: Awaited<ReturnType<Awaited<ReturnType<PdfDoc['getPage']>>['getTextContent']>>): RawItem[] {
  const items: RawItem[] = [];
  for (const item of content.items) {
    if (!('str' in item) || !item.str) continue;
    const transform = item.transform as number[];
    const size = Math.abs(transform[3]) || item.height || 10;
    items.push({
      text: item.str,
      x: transform[4],
      y: transform[5],
      w: item.width,
      h: size,
    });
  }
  return items;
}

/** Extracts every page's positioned text. The document is closed when this function opened it. */
export async function extractRawPages(bytes: Uint8Array, options: ExtractOptions = {}): Promise<RawPage[]> {
  const ownDocument = options.doc == null;
  const doc = options.doc ?? (await openPdf(bytes));
  const total = options.pageCount ?? doc.numPages;
  const first = Math.max(1, options.firstPage ?? 1);
  const pages: RawPage[] = [];
  try {
    for (let index = 0; index < total; index++) {
      const pageNumber = first + index;
      if (pageNumber > doc.numPages) break;
      await options.checkpoint?.();
      const page = await doc.getPage(pageNumber);
      try {
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        pages.push({ width: viewport.width, height: viewport.height, items: itemsOf(content) });
      } finally {
        page.cleanup();
      }
      options.onProgress?.(index + 1, total);
    }
  } finally {
    if (ownDocument) await doc.destroy();
  }
  return pages;
}
