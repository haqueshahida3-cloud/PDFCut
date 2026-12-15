// Convert: PDF to PNG/JPEG/WebP (zip), images to PDF, PDF to text/Markdown/HTML, text/Markdown to PDF,
// (PDFCut 2.0) PDF to Word/Excel/PowerPoint/EPUB/SVG/rich HTML, written locally by lib/convert, and the
// reverse direction — Word/Excel/PowerPoint/HTML/Markdown/text to PDF — read and laid out by lib/import.
import { ArrowDown, ArrowUp, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, Dropzone, Field, Input, Segmented, Select, Toggle } from '../components/ui';
import { InlineJob, Page, loadPdfFile, outName, readFileBytes, zipFiles } from '../components/Page';
import { CONVERT_TARGETS, convertPdf, type ConvertTarget } from '../lib/convert';
import {
  IMPORT_ACCEPT,
  IMPORT_SOURCES,
  detectImportKind,
  importToPdf,
  type ImportInput,
  type ImportKind,
} from '../lib/import';
import { openPdf, pageText } from '../lib/pdfjs';
import { errMessage, parseRanges, stripExt } from '../lib/util';
import { saveOutput } from '../lib/output';
import { isAndroid } from '../lib/platform';
import { toast } from '../store/app';
import { enqueue } from '../store/jobs';

type Tab = 'pdf-images' | 'images-pdf' | 'pdf-text' | 'text-pdf' | 'pdf-office' | 'office-pdf';

function isAbort(e: unknown): boolean {
  return e instanceof Error && e.name === 'AbortError';
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function PdfToImages() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [scale, setScale] = useState('2');
  const [range, setRange] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);

  const run = (): void => {
    if (!file) return;
    const f = file;
    const j = enqueue(`Export images from ${f.name}`, async (job) => {
      const bytes = await readFileBytes(f);
      const doc = await openPdf(bytes);
      try {
        const pages = range.trim() ? parseRanges(range, doc.numPages) : Array.from({ length: doc.numPages }, (_, i) => i);
        const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
        const ext = format === 'jpeg' ? 'jpg' : format;
        const out: Array<{ name: string; data: Uint8Array }> = [];
        for (let k = 0; k < pages.length; k++) {
          await job.checkpoint();
          const page = await doc.getPage(pages[k] + 1);
          const vp = page.getViewport({ scale: Number(scale) });
          const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(vp.width)), Math.max(1, Math.ceil(vp.height)));
          const cx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
          cx.fillStyle = '#ffffff';
          cx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: cx, viewport: vp, canvas: canvas as unknown as HTMLCanvasElement }).promise;
          const blob = await canvas.convertToBlob({ type: mime, quality: 0.92 });
          out.push({
            name: `${stripExt(f.name)}-page-${String(pages[k] + 1).padStart(4, '0')}.${ext}`,
            data: new Uint8Array(await blob.arrayBuffer()),
          });
          page.cleanup();
          job.report((k + 1) / pages.length, `Page ${k + 1} of ${pages.length}`);
        }
        return out;
      } finally {
        await doc.destroy();
      }
    });
    setJobId(j.id);
    j.promise
      .then(async (files) => {
        const zip = await zipFiles(files);
        void saveOutput(zip, outName(f.name, '-images', 'zip'), 'application/zip');
        toast({ kind: 'success', title: `Exported ${files.length} image${files.length === 1 ? '' : 's'}` });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Export failed', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      {!file ? (
        <Dropzone accept="application/pdf,.pdf" title="Drop a PDF" onFiles={(f) => setFile(f[0] ?? null)} compact />
      ) : (
        <div className="flex items-center gap-3 text-sm">
          <span className="truncate font-medium">{file.name}</span>
          <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
            Change
          </Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Format">
          <Segmented id="img-format" label="Image format" value={format} onChange={setFormat} options={[
            { value: 'png', label: 'PNG' },
            { value: 'jpeg', label: 'JPEG' },
            { value: 'webp', label: 'WebP' },
          ]} />
        </Field>
        <Field label="Resolution">
          <Select value={scale} onChange={(e) => setScale(e.target.value)}>
            <option value="1">72 dpi</option>
            <option value="2">144 dpi</option>
            <option value="3">216 dpi</option>
            <option value="4">288 dpi</option>
          </Select>
        </Field>
        <Field label="Pages" hint="Empty = all pages. Example: 1-3,8">
          <Input value={range} onChange={(e) => setRange(e.target.value)} placeholder="All pages" />
        </Field>
      </div>
      <p className="text-xs text-muted">{isAndroid() ? 'TIFF export is not available on Android.' : 'TIFF export is not available in the browser build.'}</p>
      <div className="flex justify-end">
        <Button variant="primary" onClick={run} disabled={!file}>
          Export as ZIP
        </Button>
      </div>
      <InlineJob jobId={jobId} />
    </Card>
  );
}

function ImagesToPdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [dpi, setDpi] = useState('150');
  const [jobId, setJobId] = useState<string | null>(null);

  const move = (index: number, delta: number): void => {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };
  const removeAt = (index: number): void => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };
  const sortByName = (): void => {
    setFiles((prev) =>
      [...prev].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })),
    );
  };

  const run = (): void => {
    if (files.length === 0) return;
    const list = files;
    const perInch = Number(dpi);
    const j = enqueue(`Images to PDF (${list.length})`, async (job) => {
      const pages: Array<{ bytes: Uint8Array; kind: 'png' | 'jpg'; width: number; height: number }> = [];
      for (let i = 0; i < list.length; i++) {
        await job.checkpoint();
        const f = list[i];
        const bmp = await createImageBitmap(f);
        let bytes: Uint8Array;
        let kind: 'png' | 'jpg';
        if (f.type === 'image/jpeg' || f.type === 'image/png') {
          bytes = new Uint8Array(await f.arrayBuffer());
          kind = f.type === 'image/png' ? 'png' : 'jpg';
        } else {
          const c = new OffscreenCanvas(bmp.width, bmp.height);
          const cx = c.getContext('2d') as unknown as CanvasRenderingContext2D;
          cx.fillStyle = '#ffffff';
          cx.fillRect(0, 0, bmp.width, bmp.height);
          cx.drawImage(bmp, 0, 0);
          bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
          kind = 'png';
        }
        pages.push({ bytes, kind, width: (bmp.width * 72) / perInch, height: (bmp.height * 72) / perInch });
        bmp.close();
        job.report((i + 1) / list.length, `Image ${i + 1} of ${list.length}`);
      }
      return job.work<Uint8Array>('images.pages', { pages });
    });
    setJobId(j.id);
    j.promise
      .then((out) => {
        void saveOutput(out, 'images.pdf', 'application/pdf');
        toast({ kind: 'success', title: 'PDF created', message: `${list.length} page${list.length === 1 ? '' : 's'}` });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Could not create the PDF', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      <Dropzone
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
        title="Drop images (PNG, JPEG, WebP, GIF, BMP)"
        hint={files.length ? `${files.length} image${files.length === 1 ? '' : 's'} selected: ${files.map((f) => f.name).slice(0, 3).join(', ')}${files.length > 3 ? '…' : ''}` : 'Each image becomes one page, in the order listed.'}
        onFiles={(f) => setFiles((prev) => [...prev, ...f])}
        compact
      />
      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Page order — move or remove images before creating the PDF.</p>
            <Button size="sm" variant="ghost" onClick={sortByName} disabled={files.length < 2}>
              Sort by name
            </Button>
          </div>
          <ol className="max-h-52 space-y-1.5 overflow-auto">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}-${i}`} className="flex items-center gap-2 rounded-lg bg-line/30 px-2 py-1.5 text-xs">
                <span className="w-6 shrink-0 text-right tabular-nums text-muted">{i + 1}.</span>
                <span className="min-w-0 flex-1 truncate" title={f.name}>{f.name}</span>
                <Button size="sm" variant="ghost" aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Move ${f.name} down`} disabled={i === files.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => removeAt(i)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ol>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Scan resolution (pixels per inch)">
          <Select value={dpi} onChange={(e) => setDpi(e.target.value)} className="w-48">
            <option value="72">72 (screen)</option>
            <option value="150">150 (standard)</option>
            <option value="300">300 (print)</option>
          </Select>
        </Field>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setFiles([])} disabled={files.length === 0}>
            Clear
          </Button>
          <Button variant="primary" onClick={run} disabled={files.length === 0}>
            Create PDF
          </Button>
        </div>
      </div>
      <InlineJob jobId={jobId} />
    </Card>
  );
}

function PdfToText() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'txt' | 'md' | 'html'>('txt');
  const [jobId, setJobId] = useState<string | null>(null);

  const run = (): void => {
    if (!file) return;
    const f = file;
    const j = enqueue(`Extract text from ${f.name}`, async (job) => {
      const bytes = await readFileBytes(f);
      const doc = await openPdf(bytes);
      try {
        const parts: string[] = [];
        for (let p = 1; p <= doc.numPages; p++) {
          await job.checkpoint();
          const page = await doc.getPage(p);
          const text = await pageText(page);
          page.cleanup();
          parts.push(text.text);
          job.report(p / doc.numPages, `Page ${p} of ${doc.numPages}`);
        }
        if (format === 'txt') return parts.map((t, i) => `--- Page ${i + 1} ---\n${t}`).join('\n\n');
        if (format === 'md') return `# ${stripExt(f.name)}\n\n${parts.map((t, i) => `## Page ${i + 1}\n\n${t}`).join('\n\n')}\n`;
        const body = parts
          .map((t, i) => `<section id="page-${i + 1}"><h2>Page ${i + 1}</h2><p>${esc(t).replace(/\n/g, '<br>')}</p></section>`)
          .join('\n');
        return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${esc(stripExt(f.name))}</title></head>\n<body>\n${body}\n</body></html>\n`;
      } finally {
        await doc.destroy();
      }
    });
    setJobId(j.id);
    j.promise
      .then((text) => {
        const mime = format === 'html' ? 'text/html' : format === 'md' ? 'text/markdown' : 'text/plain';
        void saveOutput(text, outName(f.name, '', format), `${mime};charset=utf-8`);
        toast({ kind: 'success', title: 'Text extracted' });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Extraction failed', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      {!file ? (
        <Dropzone accept="application/pdf,.pdf" title="Drop a PDF" onFiles={(f) => setFile(f[0] ?? null)} compact />
      ) : (
        <div className="flex items-center gap-3 text-sm">
          <span className="truncate font-medium">{file.name}</span>
          <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
            Change
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Segmented id="txt-format" label="Text format" value={format} onChange={setFormat} options={[
          { value: 'txt', label: 'Plain text' },
          { value: 'md', label: 'Markdown' },
          { value: 'html', label: 'HTML' },
        ]} />
        <Button variant="primary" onClick={run} disabled={!file}>
          Extract text
        </Button>
      </div>
      <p className="text-xs text-muted">Scanned pages have no text layer. Run OCR first. Word, Excel, PowerPoint, EPUB and SVG exports live in the “PDF → Office & web” tab.</p>
      <InlineJob jobId={jobId} />
    </Card>
  );
}

function TextToPdf() {
  const [text, setText] = useState('Hello from PDFCut!\n\nType or paste text here, or open a .txt or .md file.');
  const [sourceName, setSourceName] = useState('document');
  const [font, setFont] = useState<'Helvetica' | 'Courier' | 'TimesRoman'>('Helvetica');
  const [size, setSize] = useState('11');
  const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
  const [jobId, setJobId] = useState<string | null>(null);

  const run = (): void => {
    const snapshot = text;
    const j = enqueue('Text to PDF', (job) =>
      job.work<Uint8Array>('text.pdf', { text: snapshot, opts: { font, size: Number(size), paper } }),
    );
    setJobId(j.id);
    j.promise
      .then((out) => {
        void saveOutput(out, outName(sourceName, ''), 'application/pdf');
        toast({ kind: 'success', title: 'PDF created' });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Could not create the PDF', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Dropzone
          compact
          accept=".txt,.md,text/plain,text/markdown"
          title="Open a .txt or .md file"
          onFiles={(files) => {
            const f = files[0];
            if (!f) return;
            void f.text().then((t) => {
              setText(t);
              setSourceName(stripExt(f.name));
            });
          }}
        />
      </div>
      <Field label="Text">
        <textarea className="input min-h-48 w-full font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to convert" />
      </Field>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Field label="Font">
            <Select value={font} onChange={(e) => setFont(e.target.value as typeof font)}>
              <option value="Helvetica">Sans-serif</option>
              <option value="TimesRoman">Serif</option>
              <option value="Courier">Monospace</option>
            </Select>
          </Field>
          <Field label="Size (pt)">
            <Input type="number" min={6} max={36} value={size} onChange={(e) => setSize(e.target.value)} className="w-24" />
          </Field>
          <Field label="Paper">
            <Select value={paper} onChange={(e) => setPaper(e.target.value as typeof paper)}>
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
              <option value="legal">Legal</option>
            </Select>
          </Field>
        </div>
        <Button variant="primary" onClick={run} disabled={!text.trim()}>
          Create PDF
        </Button>
      </div>
      <p className="text-xs text-muted">Markdown is laid out as plain text. Characters outside Western European scripts are replaced with “?”.</p>
      <InlineJob jobId={jobId} />
    </Card>
  );
}


/**
 * PDF → Word / Excel / PowerPoint / EPUB / SVG / HTML (PDFCut 2.0).
 * The writers live in `src/lib/convert`: hand-written OOXML/EPUB/SVG on top of jszip, so nothing is
 * uploaded and no converter binary is shipped. Fidelity is text-and-structure, stated per format below.
 */
function PdfToOffice() {
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState<ConvertTarget>('docx');
  const [scale, setScale] = useState('2');
  const [jobId, setJobId] = useState<string | null>(null);
  const info = CONVERT_TARGETS[target];

  const run = (): void => {
    if (!file) return;
    const f = file;
    const format = target;
    const formatInfo = CONVERT_TARGETS[format];
    const j = enqueue(`${f.name} → ${formatInfo.label}`, async (job) => {
      const bytes = await readFileBytes(f);
      job.report(0.02, 'Reading the PDF');
      return convertPdf({
        bytes,
        target: format,
        title: stripExt(f.name),
        scale: Number(scale) || 2,
        onProgress: (value, message) => job.report(value, message),
        checkpoint: () => job.checkpoint(),
      });
    });
    setJobId(j.id);
    j.promise
      .then((result) => {
        void saveOutput(result.data, outName(f.name, '', result.ext), result.mime);
        toast({
          kind: 'success',
          title: `${formatInfo.label} saved`,
          message: result.zipped ? 'One SVG per page, packed in a zip.' : outName(f.name, '', result.ext),
        });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Conversion failed', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      {!file ? (
        <Dropzone
          accept="application/pdf,.pdf"
          title="Drop a PDF to convert to an Office or web format"
          onFiles={(files) => setFile(files[0] ?? null)}
        />
      ) : (
        <div className="flex items-center gap-3 text-sm">
          <span className="truncate font-medium">{file.name}</span>
          <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
            Change
          </Button>
        </div>
      )}

      <Field label="Output format">
        <Segmented
          id="office-target"
          label="Output format"
          value={target}
          onChange={setTarget}
          options={(Object.keys(CONVERT_TARGETS) as ConvertTarget[]).map((key) => ({ value: key, label: CONVERT_TARGETS[key].label }))}
        />
      </Field>

      {target === 'svg' && (
        <Field label="Image resolution" hint="1 = 72 dpi, 2 = 144 dpi, 3 = 216 dpi">
          <Select value={scale} onChange={(e) => setScale(e.target.value)} aria-label="SVG image resolution">
            <option value="1">1× (72 dpi)</option>
            <option value="2">2× (144 dpi)</option>
            <option value="3">3× (216 dpi)</option>
            <option value="4">4× (288 dpi)</option>
          </Select>
        </Field>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-xs text-muted">{info.note}</p>
        <Button variant="primary" onClick={run} disabled={!file}>
          Convert to {info.ext.toUpperCase()}
        </Button>
      </div>
      <p className="text-xs text-muted">
        Everything runs on this device. Scanned pages have no text layer — run OCR first if the export is empty.
      </p>
      <InlineJob jobId={jobId} />
    </Card>
  );
}

/**
 * Word / Excel / PowerPoint / HTML / Markdown / text → PDF (PDFCut 2.0).
 * The readers live in `src/lib/import`: OOXML is unzipped with jszip and parsed by hand, then the shared
 * layout engine draws real, selectable PDF text. Nothing is uploaded and no converter binary is shipped.
 */
function OfficeToPdf() {
  const [files, setFiles] = useState<File[]>([]);
  const [paper, setPaper] = useState<'a4' | 'letter'>('a4');
  const [pageNumbers, setPageNumbers] = useState(true);
  const [serif, setSerif] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  const addFiles = (incoming: File[]): void => {
    setFiles((previous) => [...previous, ...incoming]);
    setNotes([]);
  };

  const run = (): void => {
    if (files.length === 0) return;
    const list = files;
    const j = enqueue(list.length === 1 ? `${list[0].name} → PDF` : `Import ${list.length} documents to PDF`, async (job) => {
      const inputs: ImportInput[] = [];
      for (const [index, file] of list.entries()) {
        await job.checkpoint();
        const kind = detectImportKind(file.name);
        if (!kind) throw new Error(`“${file.name}” is not a supported document type.`);
        job.report((index / list.length) * 0.15, `Reading ${file.name}`);
        inputs.push({ name: file.name, kind, bytes: await readFileBytes(file) });
      }
      return importToPdf({
        files: inputs,
        paper,
        pageNumbers,
        serif,
        onProgress: (value, message) => job.report(0.15 + value * 0.85, message),
        checkpoint: () => job.checkpoint(),
      });
    });
    setJobId(j.id);
    setNotes([]);
    j.promise
      .then((result) => {
        const suffix = list.length > 1 ? `-and-${list.length - 1}-more` : '';
        void saveOutput(result.bytes, outName(list[0].name, suffix, 'pdf'), 'application/pdf');
        setNotes(result.warnings);
        toast({
          kind: 'success',
          title: 'PDF created',
          message: `${result.pages} page${result.pages === 1 ? '' : 's'} from ${list.length} document${list.length === 1 ? '' : 's'}`,
        });
      })
      .catch((e: unknown) => {
        if (!isAbort(e)) toast({ kind: 'error', title: 'Could not create the PDF', message: errMessage(e) });
      });
  };

  return (
    <Card className="space-y-4">
      <Dropzone
        multiple
        accept={IMPORT_ACCEPT}
        title="Drop Word, Excel, PowerPoint, HTML, Markdown or text files"
        hint={
          files.length
            ? `${files.length} file${files.length === 1 ? '' : 's'} selected. Each file starts on a new page.`
            : 'Word (.docx), Excel (.xlsx), PowerPoint (.pptx), HTML, Markdown and plain text. Each file becomes one section of the PDF.'
        }
        onFiles={addFiles}
        compact
      />

      {files.length > 0 && (
        <ul className="space-y-1 text-sm" aria-label="Selected documents">
          {files.map((file, index) => {
            const kind: ImportKind | null = detectImportKind(file.name);
            return (
              <li key={`${file.name}-${index}`} className="flex items-center gap-2">
                <span className="truncate font-medium">{file.name}</span>
                <span
                  className={
                    kind
                      ? 'shrink-0 rounded-full bg-line/60 px-2 py-0.5 text-xs text-muted'
                      : 'shrink-0 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-600'
                  }
                >
                  {kind ? IMPORT_SOURCES[kind].label : 'Not supported'}
                </span>
                <Button size="sm" variant="ghost" onClick={() => setFiles((previous) => previous.filter((_, k) => k !== index))}>
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Paper size">
            <Select value={paper} onChange={(e) => setPaper(e.target.value as 'a4' | 'letter')} aria-label="Paper size">
              <option value="a4">A4</option>
              <option value="letter">Letter</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 pb-1 text-sm">
            <Toggle checked={pageNumbers} onChange={setPageNumbers} label="Add page numbers" />
            Page numbers
          </label>
          <label className="flex items-center gap-2 pb-1 text-sm">
            <Toggle checked={serif} onChange={setSerif} label="Use a serif typeface" />
            Serif typeface
          </label>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setFiles([])} disabled={files.length === 0}>
            Clear
          </Button>
          <Button variant="primary" onClick={run} disabled={files.length === 0}>
            Create PDF
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted">
        Documents are read on this device and typeset with PDFCut’s own layout engine. Text, headings, lists,
        tables and page order are kept; images, charts, columns and the exact fonts are not copied. Presentations
        use landscape pages. Old binary formats (.doc, .xls, .ppt) are not supported — save them as the newer
        format first.
      </p>

      {notes.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-amber-500/10 p-3 text-xs" aria-label="Conversion notes">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <InlineJob jobId={jobId} />
    </Card>
  );
}


export default function Convert() {
  const [tab, setTab] = useState<Tab>('pdf-images');
  return (
    <Page
      title="Convert"
      desc="PDF to images, text, Word, Excel, PowerPoint, EPUB, SVG or HTML — and Word, Excel, PowerPoint, HTML, Markdown, images or text back to PDF. Everything runs locally."
      icon={<RefreshCw className="h-5 w-5" />}
    >
      <Segmented
        id="convert-tab"
        label="Conversion type"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pdf-images', label: 'PDF → Images' },
          { value: 'images-pdf', label: 'Images → PDF (JPG/PNG)' },
          { value: 'pdf-text', label: 'PDF → Text / Markdown / HTML' },
          { value: 'text-pdf', label: 'Text / Markdown → PDF' },
          { value: 'pdf-office', label: 'PDF → Office & web' },
          { value: 'office-pdf', label: 'HTML/TXT/Office → PDF' },
        ]}
      />
      {tab === 'pdf-images' && <PdfToImages />}
      {tab === 'images-pdf' && <ImagesToPdf />}
      {tab === 'pdf-text' && <PdfToText />}
      {tab === 'text-pdf' && <TextToPdf />}
      {tab === 'pdf-office' && <PdfToOffice />}
      {tab === 'office-pdf' && <OfficeToPdf />}
    </Page>
  );
}

export { loadPdfFile };
