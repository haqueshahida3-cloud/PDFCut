"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, FileFooter, ResultPanel, downloadBytes, useFiles, type LoadedFile } from "../editor-kit";
import { merge } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function MergeTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError, setFiles } = useFiles();
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const move = (index: number, direction: -1 | 1) => {
    const next = [...files];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setFiles(next);
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const bytes = await merge(files.map((file) => file.bytes));
      setOutput({ bytes, name: "merged.pdf" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The files could not be merged.");
    } finally {
      setBusy(false);
    }
  };

  if (output) {
    return (
      <ResultPanel
        filename={output.name}
        bytes={output.bytes}
        onReset={() => {
          setOutput(null);
          clear();
        }}
        note={`${files.length} files joined, in the order shown above.`}
      />
    );
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      <DropZone onFiles={(incoming) => add(incoming, true)} multiple label={t("editor.choose")} />
      <EditorError message={error} onDismiss={() => setError(null)} />

      {files.length > 0 ? (
        <>
          <ol className="mt-5 space-y-2">
            {files.map((file: LoadedFile, index) => (
              <li key={file.id} className="flex items-center gap-2 rounded-xl border border-line bg-cloud/60 px-3 py-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper text-[0.72rem] font-bold text-ink-500 ring-1 ring-inset ring-line">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.88rem] font-semibold text-ink-900">{file.name}</span>
                  <span className="text-[0.72rem] text-ink-400">{file.pages} pages</span>
                </span>
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up" className="grid h-7 w-7 place-items-center rounded-md text-ink-400 hover:bg-mist disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                </button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === files.length - 1} aria-label="Move down" className="grid h-7 w-7 place-items-center rounded-md text-ink-400 hover:bg-mist disabled:opacity-30">
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                </button>
                <button type="button" onClick={() => remove(file.id)} aria-label={`Remove ${file.name}`} className="text-[0.75rem] font-semibold text-ink-400 hover:text-[#8d2230]">
                  Remove
                </button>
              </li>
            ))}
          </ol>
          <FileFooter files={files} onClear={clear} />
          <button
            type="button"
            onClick={run}
            disabled={busy || files.length < 2}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-6 text-[0.92rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {busy ? t("editor.working") : `Merge ${files.length} files`}
          </button>
          {files.length < 2 ? <p className="mt-2 text-[0.78rem] text-ink-400">Add a second file to merge.</p> : null}
        </>
      ) : null}
    </div>
  );
}

export { FileChips, downloadBytes };
