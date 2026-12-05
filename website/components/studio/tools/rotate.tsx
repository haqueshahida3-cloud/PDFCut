"use client";

import { useState } from "react";
import { Loader2, RotateCcw, RotateCw, Repeat } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { PageThumb } from "../editor-kit";
import { reverse, rotate } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function RotateTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [pages, setPages] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const file = files[0];

  const run = async (action: "cw" | "ccw" | "180" | "reverse") => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes =
        action === "reverse"
          ? await reverse(file.bytes)
          : await rotate(file.bytes, action === "cw" ? 90 : action === "ccw" ? 270 : 180, pages);
      const suffix = action === "reverse" ? "reversed" : action === "180" ? "turned" : "rotated";
      setOutput({ bytes, name: `${baseName(file.name)}-${suffix}.pdf` });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The pages could not be changed.");
    } finally {
      setBusy(false);
    }
  };

  if (output) {
    return <ResultPanel filename={output.name} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} />;
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_9rem]">
            <div>
              <label htmlFor="rotate-pages" className="text-[0.8rem] font-semibold text-ink-800">
                Pages to turn
              </label>
              <p className="mt-1 text-[0.78rem] text-ink-400">Leave empty to turn every page, or type something like 1-3, 7.</p>
              <input
                id="rotate-pages"
                value={pages}
                onChange={(event) => setPages(event.target.value)}
                placeholder="All pages"
                className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3.5 font-mono text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </div>
            <div>
              <p className="text-[0.8rem] font-semibold text-ink-800">Preview</p>
              <div className="mt-2 w-full max-w-[9rem]">
                <PageThumb bytes={file.bytes} page={0} />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <ActionButton onClick={() => run("ccw")} disabled={busy} icon={<RotateCcw className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}>
              90° left
            </ActionButton>
            <ActionButton onClick={() => run("cw")} disabled={busy} icon={<RotateCw className="h-4 w-4" aria-hidden />} primary>
              90° right
            </ActionButton>
            <ActionButton onClick={() => run("180")} disabled={busy} icon={<RotateCw className="h-4 w-4 rotate-90" aria-hidden />}>
              180°
            </ActionButton>
            <ActionButton onClick={() => run("reverse")} disabled={busy} icon={<Repeat className="h-4 w-4" aria-hidden />}>
              Reverse order
            </ActionButton>
            {busy ? <Loader2 className="mt-3 h-4 w-4 animate-spin text-ink-400" aria-hidden /> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  icon,
  primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.9rem] font-semibold transition disabled:opacity-50 ${
        primary ? "bg-brand-cta text-white hover:brightness-110" : "border border-line text-ink-700 hover:bg-cloud"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
