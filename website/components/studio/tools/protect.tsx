"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { protect } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function ProtectTool() {
  const { t } = usePrefs();
  const { files, add, remove, clear, error, setError } = useFiles();
  const [userPassword, setUserPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModification, setAllowModification] = useState(false);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array } | null>(null);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await protect(file.bytes, { userPassword, ownerPassword, allowPrinting, allowCopying, allowModification });
      setOutput({ bytes });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The file could not be encrypted.");
    } finally {
      setBusy(false);
    }
  };

  if (output) {
    return (
      <ResultPanel
        filename={`${baseName(file?.name ?? "document")}-protected.pdf`}
        bytes={output.bytes}
        onReset={() => { setOutput(null); clear(); setUserPassword(""); setOwnerPassword(""); }}
        note="AES-256. Keep the password somewhere safe — there is no recovery, because nothing was sent anywhere."
      />
    );
  }

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[0.8rem] font-semibold text-ink-800">Password to open</span>
              <input
                type="password"
                value={userPassword}
                onChange={(event) => setUserPassword(event.target.value)}
                autoComplete="new-password"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[0.8rem] font-semibold text-ink-800">Owner password (optional)</span>
              <input
                type="password"
                value={ownerPassword}
                onChange={(event) => setOwnerPassword(event.target.value)}
                autoComplete="new-password"
                placeholder="Defaults to the password above"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
              />
            </label>
          </div>

          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-[0.8rem] font-semibold text-ink-800">What the reader may do</legend>
            <div className="mt-1 space-y-2">
              {[
                { label: "Print the document", value: allowPrinting, set: setAllowPrinting },
                { label: "Copy text and images", value: allowCopying, set: setAllowCopying },
                { label: "Edit, annotate or fill in forms", value: allowModification, set: setAllowModification },
              ].map((item) => (
                <label key={item.label} className="flex items-center gap-2.5 text-[0.88rem] text-ink-700">
                  <input type="checkbox" checked={item.value} onChange={(event) => item.set(event.target.checked)} className="h-4 w-4 accent-[var(--brand-600)]" />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>

          <p className="text-[0.78rem] leading-relaxed text-ink-400">
            Encryption happens in this tab with qpdf compiled to WebAssembly. The password is never stored or sent.
          </p>

          <button
            type="button"
            onClick={run}
            disabled={busy || userPassword.length < 1}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Encrypt this file
          </button>
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
