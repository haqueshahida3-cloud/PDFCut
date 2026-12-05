"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, PageThumb, ResultPanel, useFiles } from "../editor-kit";
import { addPageNumbers, type NumberOptions } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

const positions: { id: NumberOptions["position"]; label: string }[] = [
  { id: "bottom-center", label: "Bottom centre" },
  { id: "bottom-right", label: "Bottom right" },
  { id: "bottom-left", label: "Bottom left" },
  { id: "top-center", label: "Top centre" },
  { id: "top-right", label: "Top right" },
  { id: "top-left", label: "Top left" },
];

const formats: { id: NumberOptions["format"]; sample: string }[] = [
  { id: "n", sample: "1" },
  { id: "n-of-total", sample: "1 / 12" },
  { id: "page-n", sample: "Page 1" },
  { id: "page-n-of-total", sample: "Page 1 of 12" },
];

export function NumberTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [options, setOptions] = useState<NumberOptions>({
    position: "bottom-center",
    start: 1,
    format: "n-of-total",
    fontSize: 10,
    margin: 28,
  });
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array } | null>(null);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setOutput({ bytes: await addPageNumbers(file.bytes, options) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The numbers could not be added.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={`${baseName(file?.name ?? "document")}-numbered.pdf`} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_11rem]">
          <div className="space-y-5">
            <fieldset>
              <legend className="text-[0.8rem] font-semibold text-ink-800">Where</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {positions.map((position) => (
                  <button
                    key={position.id}
                    type="button"
                    onClick={() => setOptions({ ...options, position: position.id })}
                    aria-pressed={options.position === position.id}
                    className={`rounded-full border px-3 py-1.5 text-[0.8rem] font-semibold transition ${
                      options.position === position.id ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line text-ink-600 hover:bg-cloud"
                    }`}
                  >
                    {position.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-[0.8rem] font-semibold text-ink-800">Style</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {formats.map((format) => (
                  <button
                    key={format.id}
                    type="button"
                    onClick={() => setOptions({ ...options, format: format.id })}
                    aria-pressed={options.format === format.id}
                    className={`rounded-full border px-3 py-1.5 font-mono text-[0.8rem] font-semibold transition ${
                      options.format === format.id ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line text-ink-600 hover:bg-cloud"
                    }`}
                  >
                    {format.sample}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-[0.78rem] font-semibold text-ink-700">Start at</span>
                <input
                  type="number"
                  min={1}
                  value={options.start}
                  onChange={(event) => setOptions({ ...options, start: Math.max(1, Number(event.target.value) || 1) })}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 text-[0.88rem] text-ink-900 focus:border-brand-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[0.78rem] font-semibold text-ink-700">Size</span>
                <input
                  type="number"
                  min={6}
                  max={24}
                  value={options.fontSize}
                  onChange={(event) => setOptions({ ...options, fontSize: Math.max(6, Math.min(24, Number(event.target.value) || 10)) })}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 text-[0.88rem] text-ink-900 focus:border-brand-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[0.78rem] font-semibold text-ink-700">Margin</span>
                <input
                  type="number"
                  min={8}
                  max={72}
                  value={options.margin}
                  onChange={(event) => setOptions({ ...options, margin: Math.max(8, Math.min(72, Number(event.target.value) || 28)) })}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 text-[0.88rem] text-ink-900 focus:border-brand-400 focus:outline-none"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-6 text-[0.92rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Add page numbers
            </button>
          </div>

          <div>
            <div className="relative w-full max-w-[11rem]">
              <PageThumb bytes={file.bytes} page={0} />
              <span
                className={`absolute inset-x-0 px-2 text-center font-mono text-[0.6rem] font-semibold text-brand-700 ${
                  options.position.startsWith("top") ? "top-3" : "bottom-6"
                } ${options.position.endsWith("left") ? "text-start" : options.position.endsWith("right") ? "text-end" : ""}`}
                aria-hidden
              >
                {options.format === "n"
                  ? options.start
                  : options.format === "n-of-total"
                    ? `${options.start} / ${file.pages}`
                    : options.format === "page-n"
                      ? `Page ${options.start}`
                      : `Page ${options.start} of ${file.pages}`}
              </span>
            </div>
            <p className="mt-2 text-center text-[0.7rem] text-ink-400">Live preview</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
