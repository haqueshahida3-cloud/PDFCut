"use client";

import { useEffect, useState } from "react";
import { Check, FileText, Link2, ListTree, Ruler } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, formatBytes, useFiles } from "../editor-kit";
import { inspect, type PdfFacts } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function InspectTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [facts, setFacts] = useState<PdfFacts | null>(null);
  const file = files[0];

  useEffect(() => {
    if (!file) return;
    inspect(file.bytes)
      .then(setFacts)
      .catch((cause) => setError(cause instanceof Error ? cause.message : "This file could not be read."));
  }, [file, setError]);

  if (facts && file) {
    return (
      <ResultPanel filename={file.name} bytes={file.bytes} onReset={() => { setFacts(null); clear(); }} note="Copied from this file and nothing else.">
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            { icon: FileText, label: "Pages", value: String(facts.pages) },
            { icon: Ruler, label: "Page size", value: `${Math.round(facts.size[0])} × ${Math.round(facts.size[1])} pt` },
            { icon: ListTree, label: "Bookmarks", value: facts.outline.length ? String(facts.outline.length) : "None" },
            { icon: Link2, label: "Links or annotations", value: facts.hasLinks ? "Present" : "None found" },
          ].map((entry) => (
            <div key={entry.label} className="flex items-start gap-3 rounded-xl border border-line px-3.5 py-3">
              <entry.icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
              <div>
                <dt className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-400">{entry.label}</dt>
                <dd className="text-[0.92rem] font-semibold text-ink-900">{entry.value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {facts.outline.length > 0 ? (
          <div className="mt-4 rounded-xl border border-line p-4">
            <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-400">Outline</p>
            <ul className="mt-2 space-y-1">
              {facts.outline.slice(0, 40).map((entry, index) => (
                <li key={`${entry.title}-${index}`} className="flex items-baseline gap-2 text-[0.85rem] text-ink-700" style={{ paddingInlineStart: `${(entry.level - 1) * 0.9}rem` }}>
                  <span className="truncate">{entry.title}</span>
                  <span className="shrink-0 text-[0.72rem] text-ink-400">p. {entry.page}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <ul className="mt-4 space-y-1.5">
          {[
            `Size on disk: ${formatBytes(file.size)}`,
            "No AI was used: this report is read from the document structure.",
            "Nothing was uploaded to produce it.",
          ].map((line) => (
            <li key={line} className="flex items-start gap-2 text-[0.82rem] text-ink-500">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      </ResultPanel>
    );
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />
      {file && !facts ? <p className="mt-4 text-[0.85rem] text-ink-400">Reading the structure…</p> : null}
    </div>
  );
}
