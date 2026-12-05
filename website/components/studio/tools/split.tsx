"use client";

import { useState } from "react";
import JSZip from "jszip";
import { Download, Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, downloadBytes, formatBytes, useFiles } from "../editor-kit";
import { split, splitEveryPage } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function SplitTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [ranges, setRanges] = useState("1-");
  const [busy, setBusy] = useState(false);
  const [outputs, setOutputs] = useState<{ name: string; bytes: Uint8Array }[] | null>(null);
  const file = files[0];

  const run = async (mode: "ranges" | "each") => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = mode === "each" ? await splitEveryPage(file.bytes) : await split(file.bytes, ranges);
      setOutputs(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The file could not be split.");
    } finally {
      setBusy(false);
    }
  };

  const downloadAll = async () => {
    if (!outputs) return;
    if (outputs.length === 1) {
      downloadBytes(outputs[0].bytes, `${baseName(file?.name ?? "document")}-${outputs[0].name}.pdf`);
      return;
    }
    const zip = new JSZip();
    outputs.forEach((item) => zip.file(`${baseName(file?.name ?? "document")}-${item.name}.pdf`, item.bytes));
    const blob = await zip.generateAsync({ type: "blob" });
    downloadBytes(blob, `${baseName(file?.name ?? "document")}-split.zip`, "application/zip");
  };

  if (outputs) {
    return (
      <ResultPanel
        filename={outputs.length === 1 ? `${baseName(file?.name ?? "document")}-${outputs[0].name}.pdf` : `${baseName(file?.name ?? "document")}-split.zip`}
        bytes={null}
        onReset={() => {
          setOutputs(null);
          clear();
        }}
        note={`${outputs.length} ${outputs.length === 1 ? "file" : "files"} produced.`}
      >
        <ul className="mt-4 max-h-56 space-y-1.5 overflow-y-auto">
          {outputs.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-[0.85rem]">
              <span className="truncate font-medium text-ink-800">
                {baseName(file?.name ?? "document")}-{item.name}.pdf
              </span>
              <span className="shrink-0 text-[0.75rem] text-ink-400">{formatBytes(item.bytes.byteLength)}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={downloadAll}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110"
        >
          <Download className="h-4 w-4" aria-hidden />
          {outputs.length === 1 ? "Download the page" : `Download all ${outputs.length} as a zip`}
        </button>
      </ResultPanel>
    );
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5">
          <label htmlFor="ranges" className="text-[0.8rem] font-semibold text-ink-800">
            Page ranges
          </label>
          <p className="mt-1 text-[0.78rem] text-ink-400">
            This file has {file.pages} pages. Use commas for separate files: <span className="font-mono">1-3, 5, 8-</span>
          </p>
          <input
            id="ranges"
            value={ranges}
            onChange={(event) => setRanges(event.target.value)}
            placeholder="1-3, 5, 8-"
            className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3.5 font-mono text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => run("ranges")}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Split by ranges
            </button>
            <button
              type="button"
              onClick={() => run("each")}
              disabled={busy || file.pages > 300}
              className="inline-flex h-11 items-center rounded-full border border-line px-5 text-[0.9rem] font-semibold text-ink-700 transition hover:bg-cloud disabled:opacity-50"
            >
              One file per page
            </button>
          </div>
          {file.pages > 300 ? (
            <p className="mt-2 text-[0.78rem] text-ink-400">“One file per page” is capped at 300 pages to protect the tab.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
