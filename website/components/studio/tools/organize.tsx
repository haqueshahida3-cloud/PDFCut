"use client";

import { useState } from "react";
import { Copy, Loader2, RotateCw, Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { DropZone, EditorError, PageThumb, ResultPanel, useFiles } from "../editor-kit";
import { usePrefs } from "@/components/providers";

type Item = { index: number; rotation: number; copy: number };

/**
 * The page board. Order, rotation and deletion are tracked here, then applied in
 * one pass when the reader presses Save. Thumbnails are rendered lazily by
 * pdf.js, so a forty-page file does not block the tab.
 */
export function OrganizeTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const file = files[0];

  // Reset the board when a different file arrives. Compared by id so re-renders
  // from a thumbnail finishing do not wipe a half-made arrangement.
  const [boardFor, setBoardFor] = useState<string | null>(null);
  if (file && file.id !== boardFor) {
    setBoardFor(file.id);
    setItems(Array.from({ length: file.pages }, (_, index) => ({ index, rotation: 0, copy: 0 })));
    setSelected(null);
  }

  const patch = (position: number, change: Partial<Item>) =>
    setItems((current) => current.map((item, index) => (index === position ? { ...item, ...change } : item)));

  const reorder = (from: number, to: number) =>
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });

  const save = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const source = await PDFDocument.load(file.bytes);
      const out = await PDFDocument.create();
      for (const item of items) {
        const [page] = await out.copyPages(source, [item.index]);
        if (item.rotation) page.setRotation({ type: 0, angle: (page.getRotation().angle + item.rotation) % 360 } as never);
        out.addPage(page);
        for (let n = 0; n < item.copy; n++) {
          const [duplicate] = await out.copyPages(source, [item.index]);
          out.addPage(duplicate);
        }
      }
      setOutput({ bytes: new Uint8Array(await out.save({ useObjectStreams: true })), name: `${baseName(file.name)}-organized.pdf` });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The pages could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  if (output) {
    return <ResultPanel filename={output.name} bytes={output.bytes} onReset={() => { setOutput(null); clear(); }} note={`${items.reduce((sum, item) => sum + 1 + item.copy, 0)} pages saved.`} />;
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[0.82rem] text-ink-500">
              {file.name} · {items.length} pages. Drag a page to move it.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <ToolButton disabled={selected === null} onClick={() => selected !== null && patch(selected, { rotation: (items[selected].rotation + 90) % 360 })} icon={<RotateCw className="h-3.5 w-3.5" aria-hidden />}>
                Rotate
              </ToolButton>
              <ToolButton disabled={selected === null} onClick={() => selected !== null && patch(selected, { copy: items[selected].copy + 1 })} icon={<Copy className="h-3.5 w-3.5" aria-hidden />}>
                Duplicate
              </ToolButton>
              <ToolButton
                disabled={selected === null || items.length === 1}
                onClick={() => {
                  if (selected === null) return;
                  setItems((current) => current.filter((_, index) => index !== selected));
                  setSelected(null);
                }}
                icon={<Trash2 className="h-3.5 w-3.5" aria-hidden />}
              >
                Delete
              </ToolButton>
            </div>
          </div>

          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {items.map((item, position) => (
              <li
                key={`${item.index}-${position}`}
                draggable
                onDragStart={() => setDrag(position)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (drag !== null && drag !== position) reorder(drag, position);
                  setDrag(null);
                }}
                onDragEnd={() => setDrag(null)}
                className={`cursor-grab ${drag === position ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setSelected(selected === position ? null : position)}
                  className={`block w-full rounded-xl border-2 p-1 transition ${
                    selected === position ? "border-brand-500 bg-brand-50" : "border-transparent hover:border-line"
                  }`}
                  aria-pressed={selected === position}
                  aria-label={`Page ${position + 1}`}
                >
                  <div style={{ transform: `rotate(${item.rotation}deg)` }} className="transition-transform">
                    <PageThumb bytes={file.bytes} page={item.index} />
                  </div>
                  <span className="mt-1 flex items-center justify-center gap-1 text-[0.7rem] font-semibold text-ink-500">
                    {item.copy > 0 ? `+${item.copy}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-6 text-[0.92rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Save this order
            </button>
            <button type="button" onClick={() => { remove(file.id); }} className="text-[0.82rem] font-semibold text-ink-500 hover:text-ink-900">
              Choose another file
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function ToolButton({
  children,
  onClick,
  disabled,
  icon,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[0.78rem] font-semibold text-ink-600 transition hover:bg-cloud disabled:opacity-40"
    >
      {icon}
      {children}
    </button>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
