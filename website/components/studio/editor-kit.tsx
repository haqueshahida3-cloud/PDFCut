"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, FileUp, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { usePrefs } from "@/components/providers";

export type LoadedFile = { id: string; name: string; size: number; bytes: Uint8Array; pages: number };

let counter = 0;
export function nextId() {
  counter += 1;
  return `file-${counter}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Trigger a download from bytes held in memory. Nothing leaves the tab. */
export function downloadBytes(bytes: Uint8Array | Blob, filename: string, mime = "application/pdf") {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes as unknown as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const MAX_TOTAL = 220 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* Drop zone                                                           */
/* ------------------------------------------------------------------ */

export function DropZone({
  onFiles,
  multiple = false,
  label,
  compact = false,
  accept = ".pdf,application/pdf",
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  label?: string;
  compact?: boolean;
  accept?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { t } = usePrefs();

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={`relative rounded-card border-2 border-dashed transition-colors ${
        dragging ? "border-brand-500 bg-brand-50" : "border-line bg-cloud/60 hover:border-brand-300"
      } ${compact ? "p-6" : "p-10 sm:p-14"}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        aria-label={label ?? t("editor.choose")}
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length) onFiles(multiple ? files : files.slice(0, 1));
          event.target.value = "";
        }}
      />
      <div className="flex flex-col items-center text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-paper text-brand-700 shadow-soft">
          <FileUp className="h-5 w-5" aria-hidden />
        </span>
        <p className={`font-display mt-4 font-bold text-ink-900 ${compact ? "text-[1rem]" : "text-[1.15rem]"}`}>
          {label ?? t("editor.choose")}
        </p>
        <p className="mt-1 max-w-sm text-[0.85rem] leading-relaxed text-ink-500">{t("editor.stays")}</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.88rem] font-semibold text-white transition hover:brightness-110"
        >
          {multiple ? t("editor.addFiles") : t("editor.choose")}
        </button>
        <p className="mt-3 text-[0.72rem] text-ink-400">{t("editor.noUpload")}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page thumbnails                                                     */
/* ------------------------------------------------------------------ */

/**
 * Render one page to a canvas with pdf.js. The worker and fonts are copied into
 * `public/pdfjs`, so this works offline after the first visit and never talks
 * to a CDN.
 */
export function usePageThumb(bytes: Uint8Array | null, pageIndex: number, width = 150) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    if (!bytes) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    (async () => {
      setState("loading");
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/pdfjs/pdf.worker.min.mjs`;
        const task = pdfjs.getDocument({ data: bytes.slice(), cMapUrl: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/pdfjs/cmaps/`, cMapPacked: true });
        const doc = await task.promise;
        const page = await doc.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: 1 });
        const scale = width / viewport.width;
        const scaled = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(scaled.width);
        canvas.height = Math.ceil(scaled.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no 2d context");
        await page.render({ canvas, canvasContext: context, viewport: scaled }).promise;
        const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
        if (blob && !cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
          setState("ready");
        }
        await doc.destroy();
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bytes, pageIndex, width]);

  return { url, state };
}

export function PageThumb({ bytes, page }: { bytes: Uint8Array | null; page: number }) {
  const { url, state } = usePageThumb(bytes, page, 150);
  return (
    <div className="relative aspect-[1/1.414] w-full overflow-hidden rounded-lg border border-line bg-paper">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a blob URL cannot go through next/image
        <img src={url} alt={`Page ${page + 1}`} className="h-full w-full object-contain" />
      ) : (
        <div className="grid h-full place-items-center">
          {state === "error" ? (
            <span className="text-[0.7rem] text-ink-400">Preview unavailable</span>
          ) : (
            <Loader2 className="h-4 w-4 animate-spin text-ink-300" aria-hidden />
          )}
        </div>
      )}
      <span className="absolute inset-x-0 bottom-0 bg-ink-950/70 py-0.5 text-center text-[0.65rem] font-semibold text-white">
        {page + 1}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* File chip list                                                      */
/* ------------------------------------------------------------------ */

export function FileChips({
  files,
  onRemove,
  showPages = true,
}: {
  files: LoadedFile[];
  onRemove: (id: string) => void;
  showPages?: boolean;
}) {
  return (
    <ul className="mt-4 space-y-2">
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <Check className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.88rem] font-semibold text-ink-900">{file.name}</span>
            <span className="text-[0.75rem] text-ink-400">
              {formatBytes(file.size)}
              {showPages ? ` · ${file.pages} ${file.pages === 1 ? "page" : "pages"}` : ""}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onRemove(file.id)}
            aria-label={`Remove ${file.name}`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-400 transition hover:bg-mist hover:text-ink-700"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Editor shell                                                        */
/* ------------------------------------------------------------------ */

/**
 * Load files into the editor.
 *
 * `requirePages` is off for tools that must accept a file they cannot open yet —
 * above all “Remove a password”, where counting pages first would reject the
 * very file the reader came to unlock.
 */
export function useFiles({ requirePages = true }: { requirePages?: boolean } = {}) {
  const [files, setFiles] = useState<LoadedFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const add = useCallback(async (incoming: File[], multiple = false) => {
    setError(null);
    const pdfs = incoming.filter((file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name));
    if (pdfs.length === 0) {
      setError("Choose a PDF file.");
      return;
    }
    const total = files.reduce((sum, file) => sum + file.size, 0) + pdfs.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_TOTAL) {
      setError("These files are larger than 220 MB in total. Work on fewer pages at a time.");
      return;
    }
    const { pageCount } = await import("@/lib/pdf/engine");
    const loaded: LoadedFile[] = [];
    for (const file of pdfs) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!requirePages) {
        loaded.push({ id: nextId(), name: file.name, size: file.size, bytes, pages: 0 });
        continue;
      }
      try {
        const pages = await pageCount(bytes);
        loaded.push({ id: nextId(), name: file.name, size: file.size, bytes, pages });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "That file could not be opened.");
      }
    }
    if (loaded.length) setFiles((current) => (multiple ? [...current, ...loaded] : loaded.slice(0, 1)));
  }, [files, requirePages]);

  const remove = useCallback((id: string) => setFiles((current) => current.filter((file) => file.id !== id)), []);
  const clear = useCallback(() => setFiles([]), []);

  return { files, add, remove, clear, error, setError, setFiles };
}

export function EditorError({ message, onDismiss }: { message: string | null; onDismiss?: () => void }) {
  if (!message) return null;
  return (
    <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#f6c9cf] bg-[#fff5f6] px-4 py-3 text-[0.85rem] leading-relaxed text-[#8d2230]">
      <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span className="flex-1">{message}</span>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} className="text-[0.75rem] font-semibold underline">
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

export function ResultPanel({
  filename,
  bytes,
  onReset,
  note,
  children,
}: {
  filename: string;
  bytes: Uint8Array | null;
  onReset: () => void;
  note?: string;
  children?: React.ReactNode;
}) {
  const { t } = usePrefs();
  const size = useMemo(() => (bytes ? formatBytes(bytes.byteLength) : ""), [bytes]);

  return (
    <div className="rounded-card border border-line bg-paper p-6 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100">
          <Check className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[1.05rem] font-bold text-ink-900">{t("editor.ready")}</h2>
          <p className="mt-1 break-all text-[0.85rem] text-ink-500">
            {filename} · {size}
          </p>
        </div>
      </div>
      {children}
      {note ? <p className="mt-3 text-[0.8rem] leading-relaxed text-ink-500">{note}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!bytes}
          onClick={() => bytes && downloadBytes(bytes, filename)}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden />
          {t("editor.download")}
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[0.9rem] font-semibold text-ink-700 transition hover:bg-cloud"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t("editor.startOver")}
        </button>
      </div>
    </div>
  );
}

export function FileFooter({ onClear, files }: { onClear: () => void; files: LoadedFile[] }) {
  const { t } = usePrefs();
  if (files.length === 0) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-[0.78rem] text-ink-400">
      <span>
        {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(files.reduce((sum, file) => sum + file.size, 0))}
      </span>
      <button type="button" onClick={onClear} className="inline-flex items-center gap-1.5 font-semibold text-ink-500 hover:text-ink-800">
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
        {t("editor.clear")}
      </button>
    </div>
  );
}
