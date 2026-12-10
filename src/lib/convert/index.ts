// Public API for the "PDF → Office & web" conversions.
//
// Everything runs on the device: pdf.js reads the text layer, the pure builders in this folder write
// DOCX/XLSX/PPTX/EPUB/HTML/SVG, and jszip packs the containers. No format conversion is delegated to a
// server, and the fidelity is text-and-structure (documented per target below and shown in the UI).
import JSZip from 'jszip';
import { openPdf } from '../pdfjs';
import { toDocx } from './docx';
import { toEpub } from './epub';
import { extractRawPages } from './extract';
import { toHtmlDocument } from './html';
import { buildModel, type DocModel } from './model';
import { toPptx } from './pptx';
import { svgDocument } from './svg';
import { toXlsx } from './xlsx';

export type ConvertTarget = 'docx' | 'xlsx' | 'pptx' | 'epub' | 'svg' | 'html';

export interface ConvertTargetInfo {
  label: string;
  ext: string;
  mime: string;
  /** Shown under the format picker so the promise matches what the file actually contains. */
  note: string;
}

export const CONVERT_TARGETS: Record<ConvertTarget, ConvertTargetInfo> = {
  docx: {
    label: 'Word (.docx)',
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    note: 'Headings, paragraphs, lists and simple tables become real Word content. Text and structure are kept; the visual layout is not cloned.',
  },
  xlsx: {
    label: 'Excel (.xlsx)',
    ext: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    note: 'One worksheet per page. Detected tables keep their rows and columns, numbers become numeric cells, other lines become single-cell rows.',
  },
  pptx: {
    label: 'PowerPoint (.pptx)',
    ext: 'pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    note: 'One slide per page: the first heading becomes the title, the remaining content becomes bullets. No layout cloning.',
  },
  epub: {
    label: 'EPUB (.epub)',
    ext: 'epub',
    mime: 'application/epub+zip',
    note: 'EPUB 3 book with one chapter per page, a table of contents and a reading stylesheet.',
  },
  svg: {
    label: 'SVG (.svg)',
    ext: 'svg',
    mime: 'image/svg+xml',
    note: 'Each page becomes an SVG with the rendered page embedded as an image. Text is not converted to vector glyphs.',
  },
  html: {
    label: 'HTML (.html)',
    ext: 'html',
    mime: 'text/html',
    note: 'Self-contained HTML with real headings, lists and tables, a print stylesheet and no scripts.',
  },
};

export interface ConvertOptions {
  bytes: Uint8Array;
  target: ConvertTarget;
  /** Document title used in file metadata; defaults to the file name. */
  title: string;
  /** SVG rasterization scale (1 = 72 dpi). Ignored by the other targets. */
  scale?: number;
  /** Fixed timestamp for reproducible exports (tests pass one). */
  created?: Date;
  onProgress?: (value: number, message: string) => void;
  checkpoint?: () => Promise<void>;
}

export interface ConvertResult {
  data: Uint8Array;
  ext: string;
  mime: string;
  /** Set when a multi-page SVG export was packed into a zip. */
  zipped?: boolean;
}

function base64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Builds the document model once, so every writer sees exactly the same structure. */
export async function readDocument(
  bytes: Uint8Array,
  title: string,
  options: Pick<ConvertOptions, 'onProgress' | 'checkpoint'> = {},
): Promise<DocModel> {
  const pages = await extractRawPages(bytes, {
    checkpoint: options.checkpoint,
    onProgress: (done, total) => options.onProgress?.(Math.min(0.9, (done / Math.max(1, total)) * 0.9), `Reading page ${done} of ${total}`),
  });
  return buildModel(pages, title);
}

async function convertToSvg(options: ConvertOptions): Promise<ConvertResult> {
  const scale = Math.min(4, Math.max(0.5, options.scale ?? 2));
  const doc = await openPdf(options.bytes);
  const files: Array<{ name: string; data: Uint8Array }> = [];
  try {
    for (let index = 0; index < doc.numPages; index++) {
      await options.checkpoint?.();
      const page = await doc.getPage(index + 1);
      try {
        const viewport = page.getViewport({ scale });
        const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
        const context = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport, canvas: canvas as unknown as HTMLCanvasElement }).promise;
        const blob = await canvas.convertToBlob({ type: 'image/png' });
        const png = new Uint8Array(await blob.arrayBuffer());
        const svg = svgDocument({
          pngBase64: base64(png),
          width: canvas.width,
          height: canvas.height,
          title: `${options.title} — page ${index + 1}`,
        });
        files.push({ name: `page-${String(index + 1).padStart(3, '0')}.svg`, data: new TextEncoder().encode(svg) });
      } finally {
        page.cleanup();
      }
      options.onProgress?.((index + 1) / doc.numPages, `Rendering page ${index + 1} of ${doc.numPages}`);
    }
  } finally {
    await doc.destroy();
  }

  if (files.length === 1) return { data: files[0].data, ext: 'svg', mime: 'image/svg+xml' };
  const zip = new JSZip();
  for (const file of files) zip.file(file.name, file.data);
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { data, ext: 'zip', mime: 'application/zip', zipped: true };
}

/** Converts a PDF to the requested target format, entirely on this device. */
export async function convertPdf(options: ConvertOptions): Promise<ConvertResult> {
  const info = CONVERT_TARGETS[options.target];
  if (options.target === 'svg') return convertToSvg(options);

  const created = options.created ?? new Date();
  const model = await readDocument(options.bytes, options.title, options);
  options.onProgress?.(0.94, `Writing ${info.label}`);

  const data = await (() => {
    switch (options.target) {
      case 'docx':
        return toDocx(model, { created });
      case 'xlsx':
        return toXlsx(model, { created });
      case 'pptx':
        return toPptx(model, { created });
      case 'epub':
        return toEpub(model, { created });
      case 'html':
        return Promise.resolve(new TextEncoder().encode(toHtmlDocument(model)));
      default:
        throw new Error(`Unsupported target: ${options.target satisfies never}`);
    }
  })();

  options.onProgress?.(1, 'Done');
  return { data, ext: info.ext, mime: info.mime };
}

export { buildModel, buildPageModel, groupLines, detectListMarker, bodySizeOf } from './model';
export type { Block, DocModel, PageModel, RawItem, RawLine, RawPage } from './model';
