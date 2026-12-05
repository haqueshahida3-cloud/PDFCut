/**
 * A small pool for page thumbnails.
 *
 * pdf.js is heavy: one document plus one worker per file. Rendering every
 * thumbnail through its own `getDocument()` spawned a worker per page, so a
 * forty-page file started forty workers and the board stayed empty for several
 * seconds. This keeps one document per file and renders at most a few pages at a
 * time, which is both faster and gentler on memory.
 */
import type { PDFDocumentProxy } from "pdfjs-dist";

type Job = () => void;

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const cache = new WeakMap<Uint8Array, Promise<PDFDocumentProxy>>();
const MAX_ACTIVE = 3;

let active = 0;
const waiting: Job[] = [];

function schedule(job: Job) {
  if (active < MAX_ACTIVE) {
    active += 1;
    job();
    return;
  }
  waiting.push(job);
}

function release() {
  active -= 1;
  const next = waiting.shift();
  if (next) {
    active += 1;
    next();
  }
}

/** One document per file, shared by every thumbnail of that file. */
function documentFor(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  let task = cache.get(bytes);
  if (!task) {
    task = (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `${base}/pdfjs/pdf.worker.min.mjs`;
      return pdfjs.getDocument({
        data: bytes.slice(),
        cMapUrl: `${base}/pdfjs/cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${base}/pdfjs/standard_fonts/`,
        wasmUrl: `${base}/pdfjs/wasm/`,
      }).promise;
    })();
    cache.set(bytes, task);
  }
  return task;
}

/** Render one page to a JPEG blob URL, queued behind the other pages. */
export function renderThumbnail(bytes: Uint8Array, pageIndex: number, width = 150): Promise<string> {
  return new Promise((resolve, reject) => {
    schedule(async () => {
      try {
        const doc = await documentFor(bytes);
        const page = await doc.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: 1 });
        const scaled = page.getViewport({ scale: width / viewport.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(scaled.width);
        canvas.height = Math.ceil(scaled.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no 2d context");
        await page.render({ canvas, canvasContext: context, viewport: scaled }).promise;
        const blob: Blob | null = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.72));
        if (!blob) throw new Error("canvas could not be encoded");
        resolve(URL.createObjectURL(blob));
      } catch (cause) {
        reject(cause);
      } finally {
        release();
      }
    });
  });
}
