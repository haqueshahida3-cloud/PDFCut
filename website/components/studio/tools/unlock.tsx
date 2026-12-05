"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DropZone, EditorError, FileChips, ResultPanel, useFiles } from "../editor-kit";
import { unprotect } from "@/lib/pdf/engine";
import { usePrefs } from "@/components/providers";

export function UnlockTool() {
  const { t } = usePrefs();
  // A protected file cannot be counted until it is opened, so the usual
  // page-counting loader is bypassed here and the file is kept as plain bytes.
  const { files, add, remove, clear, error, setError } = useFiles({ requirePages: false });
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ bytes: Uint8Array } | null>(null);
  const file = files[0];

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setOutput({ bytes: await unprotect(file.bytes, password) });
    } catch {
      // qpdf reports a wrong key as a generic failure; say plainly what that
      // means, without repeating qpdf's own wording.
      setError("That password did not open the file. Check it and try again — passwords are case-sensitive.");
    } finally {
      setBusy(false);
    }
  };

  if (output) return <ResultPanel filename={`${baseName(file?.name ?? "document")}-unlocked.pdf`} bytes={output.bytes} onReset={() => { setOutput(null); clear(); setPassword(""); }} />;

  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-soft sm:p-6">
      {!file ? <DropZone onFiles={(incoming) => add(incoming, false)} label={t("editor.choose")} /> : null}
      {file ? <FileChips files={files} onRemove={remove} showPages={false} /> : null}
      <EditorError message={error} onDismiss={() => setError(null)} />

      {file ? (
        <div className="mt-5 space-y-4">
          <label className="block max-w-sm">
            <span className="text-[0.8rem] font-semibold text-ink-800">Current password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[0.9rem] text-ink-900 focus:border-brand-400 focus:outline-none"
            />
          </label>
          <p className="text-[0.78rem] leading-relaxed text-ink-400">
            Only use this on a file you have the right to open. The password is used in the tab and then forgotten.
          </p>
          <button
            type="button"
            onClick={run}
            disabled={busy || !password}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-cta px-5 text-[0.9rem] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Remove the password
          </button>
        </div>
      ) : null}
    </div>
  );
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, "");
}
