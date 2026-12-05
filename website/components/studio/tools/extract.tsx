"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { extractPages } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function ExtractTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [ranges, setRanges] = useState("1-");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setOutput({ bytes: await extractPages(file.bytes, ranges), name: `${baseName(file.name)}-pages.pdf` });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Those pages could not be kept.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={output.name} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />
      {file ? (
        <div className="mt-5">
          <label htmlFor="keep" className="text-[0.8rem] font-semibold text-ink-800">Pages to keep</label>
          <p className="mt-1 text-[0.78rem] text-ink-400">This file has {file.pages} pages. Everything else is dropped.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="keep"
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
              placeholder="1-3, 7"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 font-mono text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Keep these pages
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
