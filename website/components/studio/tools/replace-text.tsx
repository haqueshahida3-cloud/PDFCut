"use client";

import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { replaceText } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function ReplaceTextTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array; replaced: number } | null>(null);
  const [missed, setMissed] = useState(false);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setMissed(false);
    try {
      const result = await replaceText(file.bytes, find, replacement);
      if (result.scanned) setMissed(true);
      else setOutput({ bytes: result.bytes, replaced: result.replaced });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The text could not be replaced.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={`${baseName(file?.name ?? "document")}-replaced.pdf`} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} note={
          output.replaced === 1
            ? "One passage replaced. Kerning between the letters is preserved."
            : `${output.replaced} passages replaced. Kerning between the letters is preserved.`
        } />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[0.8rem] font-semibold text-ink-800">Find</span>
              <input
                value={find}
                onChange={(event) => setFind(event.target.value)}
                placeholder="Invoice reference 2026-0042"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[0.8rem] font-semibold text-ink-800">Replace with</span>
              <input
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
                placeholder="Leave empty to delete it"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </label>
          </div>

          <p className="flex items-start gap-2 rounded-xl bg-cloud px-3.5 py-3 text-[0.8rem] leading-relaxed text-ink-600">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden />
            This works on the text layer only, and the replacement uses the same font. A scan has no text layer, so nothing can be
            replaced there. Use the desktop app for scanned pages.
          </p>

          <button
            type="button"
            onClick={run}
            disabled={busy || !find}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Replace everywhere
          </button>

          {missed ? (
            <p role="status" className="rounded-xl border border-line bg-[#fff8e8] px-4 py-3 text-[0.85rem] leading-relaxed text-[#7a5310]">
              No stored text matched “{find}”. This file is probably a scan, or it uses a font this tool cannot read. The file has
              not been changed.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
