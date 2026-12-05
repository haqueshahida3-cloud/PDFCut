"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { readMetadata, writeMetadata, type Metadata } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

const empty: Metadata = { title: "", author: "", subject: "", keywords: "" };

export function MetadataTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [metadata, setMetadata] = useState<Metadata>(empty);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array } | null>(null);
  const file = files[0];

  useEffect(() => {
    if (!file) return;
    readMetadata(file.bytes).then(setMetadata).catch(() => setMetadata(empty));
  }, [file]);

  const run = async (strip = false) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const next = strip ? empty : metadata;
      setOutput({ bytes: await writeMetadata(file.bytes, next) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The metadata could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={`${baseName(file?.name ?? "document")}-metadata.pdf`} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); run(); }}>
          <p className="text-[0.8rem] text-ink-400">Read from the file itself, not guessed from the name.</p>
          {(
            [
              ["title", "Title"],
              ["author", "Author"],
              ["subject", "Subject"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="text-[0.8rem] font-semibold text-ink-800">{label}</span>
              <input
                value={metadata[key]}
                onChange={(event) => setMetadata({ ...metadata, [key]: event.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </label>
          ))}
          <label className="block">
            <span className="text-[0.8rem] font-semibold text-ink-800">Keywords</span>
            <input
              value={metadata.keywords}
              onChange={(event) => setMetadata({ ...metadata, keywords: event.target.value })}
              placeholder="invoices, 2026, archive"
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Save metadata
            </button>
            <button
              type="button"
              onClick={() => run(true)}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[0.9rem] font-semibold text-ink-700 transition hover:bg-cloud disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden />
              Remove all metadata
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
