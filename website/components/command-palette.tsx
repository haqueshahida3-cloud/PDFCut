"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Download, FileText, Search } from "lucide-react";
import { tools } from "@/lib/tools";
import { usePrefs } from "./providers";

type Item = { id: string; label: string; hint: string; href: string; group: "pages" | "tools" };

const pages: Item[] = [
  { id: "home", label: "Home", hint: "PDFCut", href: "/", group: "pages" },
  { id: "features", label: "Features", hint: "All nineteen tools", href: "/features", group: "pages" },
  { id: "download", label: "Download", hint: "Windows · Android · Linux · Web", href: "/download", group: "pages" },
  { id: "security", label: "Privacy", hint: "How files stay on your device", href: "/security", group: "pages" },
  { id: "docs", label: "Documentation", hint: "28 pages", href: "/docs", group: "pages" },
  { id: "faq", label: "Questions", hint: "Common answers", href: "/docs/faq", group: "pages" },
  { id: "cli", label: "Command line", hint: "Script every tool", href: "/docs/cli", group: "pages" },
  { id: "about", label: "About", hint: "The project and its limits", href: "/about", group: "pages" },
  { id: "whats-new", label: "What's new", hint: "Changelog", href: "/whats-new", group: "pages" },
  { id: "privacy-policy", label: "Privacy policy", hint: "Legal", href: "/legal/privacy", group: "pages" },
];

/**
 * Ctrl/⌘ + K palette, mirroring the app's own command palette. It only
 * navigates, so it stays a few kilobytes and never adds a dependency.
 */
export function CommandPalette() {
  const router = useRouter();
  const { t } = usePrefs();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement)?.tagName ?? "");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setActive(0);
        setOpen((value) => !value);
        return;
      }
      if (event.key === "Escape" && !typing) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const all = useMemo<Item[]>(
    () => [
      ...pages,
      ...tools.map((tool) => ({
        id: `tool-${tool.id}`,
        label: tool.name,
        hint: tool.tagline,
        href: tool.docs,
        group: "tools" as const,
      })),
    ],
    [],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 8);
    return all
      .map((item) => {
        const target = `${item.label} ${item.hint}`.toLowerCase();
        const rank = target.startsWith(q) ? 0 : target.includes(q) ? 1 : 2;
        return { item, rank };
      })
      .filter((entry) => entry.rank < 2)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 9)
      .map((entry) => entry.item);
  }, [all, query]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label={t("palette.open")}>
      <button type="button" className="absolute inset-0 bg-ink-950/45 backdrop-blur-sm" aria-label={t("palette.close")} onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-paper shadow-lift animate-pop">
        <div className="relative border-b border-line">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-[1.05rem] w-[1.05rem] -translate-y-1/2 text-ink-400" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((index) => (index + 1) % Math.max(results.length, 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((index) => (index - 1 + Math.max(results.length, 1)) % Math.max(results.length, 1));
              }
              if (event.key === "Enter" && results[active]) go(results[active].href);
            }}
            placeholder={t("palette.open")}
            aria-label={t("palette.open")}
            className="h-14 w-full bg-transparent ps-11 pe-4 text-[0.98rem] text-ink-900 placeholder:text-ink-400 focus:outline-none"
          />
        </div>

        {results.length === 0 ? (
          <p className="px-4 py-8 text-center text-[0.9rem] text-ink-400">{t("palette.empty")}</p>
        ) : (
          <ul role="listbox" aria-label={t("palette.open")} className="max-h-[52vh] overflow-y-auto p-2">
            {results.map((item, index) => (
              <li key={item.id} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(item.href)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors ${
                    index === active ? "bg-mist text-ink-900" : "text-ink-700"
                  }`}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-paper text-ink-500 ring-1 ring-inset ring-line">
                    {item.group === "tools" ? <FileText className="h-4 w-4" aria-hidden /> : item.href === "/download" ? <Download className="h-4 w-4" aria-hidden /> : <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.92rem] font-semibold">{item.label}</span>
                    <span className="block truncate text-[0.76rem] text-ink-400">{item.hint}</span>
                  </span>
                  {index === active ? <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[0.72rem] text-ink-400">
          <span>{t("palette.hint")}</span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <kbd className="rounded border border-line bg-cloud px-1.5 py-0.5 font-sans text-[0.68rem]">↑</kbd>
            <kbd className="rounded border border-line bg-cloud px-1.5 py-0.5 font-sans text-[0.68rem]">↓</kbd>
            <kbd className="rounded border border-line bg-cloud px-1.5 py-0.5 font-sans text-[0.68rem]">↵</kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
