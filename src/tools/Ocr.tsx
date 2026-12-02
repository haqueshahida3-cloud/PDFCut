// OCR with Tesseract (WebAssembly, runs locally). Produces plain text and a searchable PDF
// (scanned image with an invisible, selectable text layer). Engine files ship in /ocr.
// Language models that are installed (see scripts/prepare-assets.mjs) are used offline; any other
// language is downloaded once from the Tesseract CDN and then cached by the browser.
import { Download, ScanText } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { useEffect, useState } from 'react';
import { Button, Card, Dropzone, Field, Toggle } from '../components/ui';
import { InlineJob, Page, outName, readFileBytes } from '../components/Page';
import { openPdf, type PdfPage } from '../lib/pdfjs';
import { errMessage } from '../lib/util';
import { saveOutput } from '../lib/output';
import type { OcrPage, OcrWord } from '../lib/pdf/ops';
import { toast } from '../store/app';
import { enqueue, type JobCtx } from '../store/jobs';
import { cn } from '../utils/cn';

// Keep in sync with ALL_OCR_LANGS in scripts/prepare-assets.mjs.
const LANGUAGES: Array<[string, string]> = [
  ['eng', 'English'],
  ['spa', 'Español'],
  ['fra', 'Français'],
  ['deu', 'Deutsch'],
  ['ita', 'Italiano'],
  ['por', 'Português'],
  ['nld', 'Nederlands'],
  ['rus', 'Русский'],
  ['ara', 'العربية'],
  ['fas', 'فارسی'],
  ['urd', 'اردو'],
  ['hin', 'हिन्दी'],
  ['ben', 'বাংলা'],
  ['tam', 'தமிழ்'],
  ['chi_sim', '简体中文'],
  ['chi_tra', '繁體中文'],
  ['jpn', '日本語'],
  ['kor', '한국어'],
  ['tha', 'ไทย'],
  ['vie', 'Tiếng Việt'],
  ['ind', 'Bahasa Indonesia'],
  ['tur', 'Türkçe'],
  ['pol', 'Polski'],
];

const NAMES: Record<string, string> = Object.fromEntries(LANGUAGES);

const SCALE = 2;
const DPI = 150;

interface OcrResult {
  text: string;
  pdf: Uint8Array;
}

async function toCanvas(src: OffscreenCanvas | ImageBitmap, enhance: boolean): Promise<OffscreenCanvas> {
  const out = new OffscreenCanvas(src.width, src.height);
  const cx = out.getContext('2d') as unknown as CanvasRenderingContext2D;
  cx.fillStyle = '#ffffff';
  cx.fillRect(0, 0, out.width, out.height);
  if (enhance) cx.filter = 'grayscale(1) contrast(1.6)';
  cx.drawImage(src, 0, 0);
  return out;
}

async function renderPdfPage(page: PdfPage): Promise<OffscreenCanvas> {
  const vp = page.getViewport({ scale: SCALE });
  const canvas = new OffscreenCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
  const cx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  cx.fillStyle = '#ffffff';
  cx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: cx, viewport: vp, canvas: canvas as unknown as HTMLCanvasElement }).promise;
  return canvas;
}

async function recognizeCanvas(
  worker: Awaited<ReturnType<typeof createWorker>>,
  canvas: OffscreenCanvas,
  ptPerPx: number,
): Promise<{ text: string; words: OcrWord[]; widthPt: number; heightPt: number; jpeg: Uint8Array }> {
  const png = await canvas.convertToBlob({ type: 'image/png' });
  const { data } = await worker.recognize(png, {}, { blocks: true, text: true });
  const words: OcrWord[] = [];
  for (const block of data.blocks ?? []) {
    for (const para of block.paragraphs) {
      for (const line of para.lines) {
        for (const w of line.words) {
          const b = w.bbox;
          words.push({
            text: w.text,
            x: b.x0 * ptPerPx,
            y: b.y0 * ptPerPx,
            w: (b.x1 - b.x0) * ptPerPx,
            h: (b.y1 - b.y0) * ptPerPx,
          });
        }
      }
    }
  }
  const jpeg = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
  return { text: data.text, words, widthPt: canvas.width * ptPerPx, heightPt: canvas.height * ptPerPx, jpeg };
}

function isAbort(e: unknown): boolean {
  return e instanceof Error && e.name === 'AbortError';
}

export default function Ocr() {
  const [file, setFile] = useState<File | null>(null);
  const [langs, setLangs] = useState<string[]>(['eng']);
  const [enhance, setEnhance] = useState(true);
  const [jobId, setJobId] = useState<string | null>(null);
  const [result, setResult] = useState<OcrResult | null>(null);
  // Models that ship with the app. Written by scripts/prepare-assets.mjs; English until it loads.
  const [installed, setInstalled] = useState<string[]>(['eng']);

  useEffect(() => {
    let alive = true;
    void fetch(`${import.meta.env.BASE_URL}ocr/lang/index.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ languages?: string[] }>) : null))
      .then((data) => {
        if (alive && data?.languages?.length) setInstalled(data.languages);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const toggleLang = (code: string): void => {
    setLangs((prev) => {
      if (prev.includes(code)) return prev.length > 1 ? prev.filter((c) => c !== code) : prev;
      return [...prev, code];
    });
  };

  const run = (): void => {
    if (!file) return;
    const f = file;
    const lang = langs.join('+');
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    // Installed models are read from the app; the rest come from the Tesseract CDN (once, then cached).
    const missing = langs.filter((c) => !installed.includes(c));
    const offline = missing.length === 0;
    const missingNames = missing.map((c) => NAMES[c] ?? c).join(', ');
    const j = enqueue(`OCR ${f.name}`, async (job: JobCtx) => {
      const base = import.meta.env.BASE_URL;
      let current = 0;
      if (!offline) job.report(0, `Downloading ${missingNames}…`);
      const worker = await createWorker(lang, 1, {
        workerPath: `${base}ocr/worker.min.js`,
        corePath: `${base}ocr/`,
        ...(offline ? { langPath: `${base}ocr/lang` } : {}),
        logger: (m: { status: string; progress: number }) => {
          job.report(current, `${m.status} ${Math.round(m.progress * 100)}%`);
        },
      });
      const pages: OcrPage[] = [];
      const texts: string[] = [];
      try {
        if (isPdf) {
          const doc = await openPdf(await readFileBytes(f));
          try {
            for (let p = 1; p <= doc.numPages; p++) {
              await job.checkpoint();
              const page = await doc.getPage(p);
              const canvas = await toCanvas(await renderPdfPage(page), enhance);
              page.cleanup();
              const r = await recognizeCanvas(worker, canvas, 1 / SCALE);
              texts.push(r.text.trim());
              pages.push({ image: { bytes: r.jpeg, kind: 'jpg', width: r.widthPt, height: r.heightPt }, words: r.words });
              current = p / doc.numPages;
              job.report(current, `Page ${p} of ${doc.numPages}`);
            }
          } finally {
            await doc.destroy();
          }
        } else {
          const bmp = await createImageBitmap(f);
          const canvas = await toCanvas(bmp, enhance);
          bmp.close();
          const r = await recognizeCanvas(worker, canvas, 72 / DPI);
          texts.push(r.text.trim());
          pages.push({ image: { bytes: r.jpeg, kind: 'jpg', width: r.widthPt, height: r.heightPt }, words: r.words });
        }
      } finally {
        await worker.terminate();
      }
      job.report(0.98, 'Building searchable PDF');
      const pdf = await job.work<Uint8Array>('ocr.pdf', { pages });
      return { text: texts.join('\n\n'), pdf };
    });
    setJobId(j.id);
    j.promise
      .then((r) => {
        setResult(r);
        toast({ kind: 'success', title: 'OCR complete', message: `${r.text.length.toLocaleString()} characters recognized` });
      })
      .catch((e: unknown) => {
        if (isAbort(e)) return;
        const message = errMessage(e);
        const downloadFailed = !offline && /network|fetch|load failed/i.test(message);
        toast({
          kind: 'error',
          title: 'OCR failed',
          message: downloadFailed
            ? `Could not download the ${missingNames} language model. Connect to the internet once, or choose an installed language.`
            : message,
        });
      });
  };

  return (
    <Page
      title="OCR"
      desc="Make scanned PDFs searchable and extract text from images. Runs locally with Tesseract."
      icon={<ScanText className="h-5 w-5" />}
    >
      <Card className="space-y-5">
        {!file ? (
          <Dropzone
            accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,image/bmp"
            title="Drop a scanned PDF or an image"
            hint="Pages are processed one at a time to keep memory low."
            onFiles={(f) => {
              setFile(f[0] ?? null);
              setResult(null);
            }}
            icon={<ScanText className="h-7 w-7" />}
          />
        ) : (
          <div className="flex items-center gap-3 text-sm">
            <span className="truncate font-medium">{file.name}</span>
            <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
              Change
            </Button>
          </div>
        )}
        <Field
          label="Languages"
          hint={
            installed.length < LANGUAGES.length
              ? 'Select one or more. Combining languages slightly slows recognition. Languages marked with a download arrow are fetched once from the Tesseract CDN.'
              : 'Select one or more. Combining languages slightly slows recognition.'
          }
        >
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map(([code, name]) => {
              const local = installed.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={langs.includes(code)}
                  onClick={() => toggleLang(code)}
                  title={local ? undefined : 'Downloaded on first use (needs the internet once)'}
                  className={cn('btn btn-sm', langs.includes(code) ? 'btn-primary' : 'btn-secondary', !local && 'border border-dashed border-muted/50')}
                >
                  {name}
                  {!local && <Download className="h-3 w-3 opacity-60" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <Toggle checked={enhance} onChange={setEnhance} label="Enhance scan (grayscale and contrast)" />
          <span className="text-sm">Enhance scan: grayscale and contrast</span>
          <Button variant="primary" className="ms-auto" onClick={run} disabled={!file}>
            Run OCR
          </Button>
        </div>
        <InlineJob jobId={jobId} />
      </Card>

      {result && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => void saveOutput(result.pdf, outName(file?.name ?? 'scan', '-searchable'), 'application/pdf')}>
              Download searchable PDF
            </Button>
            <Button variant="ghost" onClick={() => void saveOutput(result.text, outName(file?.name ?? 'scan', '', 'txt'), 'text/plain;charset=utf-8')}>
              Download text
            </Button>
          </div>
          <textarea readOnly className="input min-h-56 w-full font-mono text-sm" value={result.text} aria-label="Recognized text" />
        </Card>
      )}
    </Page>
  );
}
