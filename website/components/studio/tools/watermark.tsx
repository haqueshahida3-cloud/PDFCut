"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, PageThumb, ResultPanel, useFiles } from "../editor-kit";
import { addText, type StampOptions } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

const presets = ["DRAFT", "CONFIDENTIAL", "COPY", "VOID", "SAMPLE"];

export function WatermarkTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [options, setOptions] = useState<StampOptions>({
    text: "DRAFT",
    opacity: 0.28,
    rotation: 0,
    fontSize: 64,
    color: "grey",
    watermark: true,
  });
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array } | null>(null);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setOutput({ bytes: await addText(file.bytes, options) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The text could not be stamped.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={`${baseName(file?.name ?? "document")}-stamped.pdf`} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_11rem]">
          <div className="space-y-5">
            <div>
              <label htmlFor="stamp-text" className="text-[0.8rem] font-semibold text-ink-800">Text</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setOptions({ ...options, text: preset })}
                    className={`rounded-full border px-3 py-1.5 text-[0.78rem] font-semibold transition ${
                      options.text === preset ? "border-brand-500 bg-brand-50 text-brand-800" : "border-line text-ink-600 hover:bg-cloud"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="stamp-text"
                value={options.text}
                onChange={(event) => setOptions({ ...options, text: event.target.value })}
                maxLength={48}
                className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[0.78rem] font-semibold text-ink-700">Colour</span>
                <select
                  value={options.color}
                  onChange={(event) => setOptions({ ...options, color: event.target.value as StampOptions["color"] })}
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3 text-[0.88rem] text-ink-900 focus:border-brand-400 focus:outline-none"
                >
                  <option value="grey">Grey</option>
                  <option value="red">Red</option>
                  <option value="blue">Blue</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[0.78rem] font-semibold text-ink-700">Opacity {Math.round(options.opacity * 100)}%</span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round(options.opacity * 100)}
                  onChange={(event) => setOptions({ ...options, opacity: Number(event.target.value) / 100 })}
                  className="mt-3 w-full accent-[var(--brand-600)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <label className="flex items-center gap-2 text-[0.85rem] text-ink-700">
                <input
                  type="checkbox"
                  checked={options.watermark}
                  onChange={(event) => setOptions({ ...options, watermark: event.target.checked })}
                  className="h-4 w-4 accent-[var(--brand-600)]"
                />
                Repeat across the page
              </label>
              {!options.watermark ? (
                <label className="flex items-center gap-2 text-[0.85rem] text-ink-700">
                  Rotate
                  <select
                    value={options.rotation}
                    onChange={(event) => setOptions({ ...options, rotation: Number(event.target.value) })}
                    className="h-8 rounded-lg border border-line bg-paper px-2 text-[0.82rem]"
                  >
                    <option value={0}>0°</option>
                    <option value={45}>45°</option>
                    <option value={90}>90°</option>
                  </select>
                </label>
              ) : null}
            </div>

            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-6 text-[0.92rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Stamp every page
            </button>
          </div>

          <div>
            <div className="relative w-full max-w-[11rem]">
              <PageThumb bytes={file.bytes} page={0} />
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                aria-hidden
              >
                <span
                  className="whitespace-nowrap font-display text-[0.8rem] font-extrabold uppercase tracking-widest"
                  style={{
                    color: options.color === "red" ? "rgba(217,41,61,0.85)" : options.color === "blue" ? "rgba(41,92,217,0.85)" : "rgba(107,115,128,0.85)",
                    opacity: options.opacity,
                    transform: `rotate(${options.watermark ? 35 : options.rotation}deg)`,
                  }}
                >
                  {options.text || "…"}
                </span>
              </div>
            </div>
            <p className="mt-2 text-center text-[0.7rem] text-ink-400">Approximate preview</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
