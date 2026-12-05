"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Languages, Moon, Search, Sun, SunMoon, X, Laptop, Sparkles } from "lucide-react";
import { accents, usePrefs, type ThemeMode } from "./providers";
import { locales } from "@/lib/languages";

/* -------------------------------------------------------------------------
   Popover plumbing: one shared pattern for both menus.
   ------------------------------------------------------------------------- */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref, triggerRef };
}

/* -------------------------------------------------------------------------
   Appearance menu: light / dark / AMOLED / system + accent colours + frosted
   surfaces. This is the "transparency menu bar".
   ------------------------------------------------------------------------- */
const modes: { id: ThemeMode; icon: typeof Sun; key: string }[] = [
  { id: "light", icon: Sun, key: "site.light" },
  { id: "dark", icon: Moon, key: "site.dark" },
  { id: "amoled", icon: Sparkles, key: "site.amoled" },
  { id: "system", icon: Laptop, key: "site.system" },
];

export function AppearanceMenu({ compact = false, inSheet = false }: { compact?: boolean; inSheet?: boolean }) {
  const { mode, accent, transparency, resolvedDark, setMode, setAccent, setTransparency, t } = usePrefs();
  const { open, setOpen, ref, triggerRef } = usePopover();
  const id = useId();
  const Icon = mode === "light" ? Sun : mode === "amoled" ? Sparkles : resolvedDark ? Moon : SunMoon;

  return (
    <div className="relative" ref={ref}>
      {!inSheet ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          aria-haspopup="dialog"
          title={t("site.appearance")}
          className={`inline-flex h-10 items-center gap-1.5 rounded-full text-ink-600 transition-colors hover:bg-mist hover:text-ink-900 ${
            compact ? "w-10 justify-center" : "px-3"
          }`}
        >
          <Icon className="h-[1.05rem] w-[1.05rem]" aria-hidden />
          {compact ? <span className="sr-only">{t("site.appearance")}</span> : null}
          {!compact ? <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden /> : null}
        </button>
      ) : null}

      {open && !inSheet ? (
        <AppearancePanel id={id} onDone={() => setOpen(false)} {...{ mode, accent, transparency, setMode, setAccent, setTransparency, t }} />
      ) : null}
      {inSheet ? <AppearancePanel id={id} inline {...{ mode, accent, transparency, setMode, setAccent, setTransparency, t }} /> : null}
    </div>
  );
}

function AppearancePanel({
  id,
  mode,
  accent,
  transparency,
  setMode,
  setAccent,
  setTransparency,
  t,
  onDone,
  inline = false,
}: {
  id: string;
  mode: ThemeMode;
  accent: string;
  transparency: boolean;
  setMode: (m: ThemeMode) => void;
  setAccent: (a: (typeof accents)[number]["id"]) => void;
  setTransparency: (on: boolean) => void;
  t: (k: string) => string;
  onDone?: () => void;
  inline?: boolean;
}) {
  return (
    <div
      id={id}
      role="dialog"
      aria-label={t("site.appearance")}
      className={
        inline
          ? "rounded-2xl border border-line bg-paper p-4"
          : "frost-strong absolute end-0 top-12 z-50 w-[20rem] rounded-2xl border border-line p-4 shadow-lift animate-pop"
      }
    >
      <p className="px-1 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-ink-400">{t("site.theme")}</p>
      <div role="radiogroup" aria-label={t("site.theme")} className="mt-2 grid grid-cols-2 gap-1.5">
        {modes.map((m) => {
          const selected = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setMode(m.id);
                onDone?.();
              }}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2.5 text-[0.8rem] font-semibold transition-all ${
                m.id === "amoled"
                  ? selected
                    ? "border-brand-500 bg-brand-50 text-brand-800"
                    : "border-line text-ink-600 hover:border-ink-200 hover:bg-mist"
                  : selected
                    ? "border-brand-500 bg-brand-50 text-brand-800"
                    : "border-line text-ink-600 hover:border-ink-200 hover:bg-mist"
              }`}
            >
              <m.icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{m.id === "amoled" ? "AMOLED" : t(m.key)}</span>
              {selected ? <Check className="ms-auto h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
            </button>
          );
        })}
      </div>

      <p className="mt-5 px-1 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-ink-400">{t("site.accent")}</p>
      <div className="mt-2.5 grid grid-cols-8 gap-1.5 px-1" role="radiogroup" aria-label={t("site.accent")}>
        {accents.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={accent === a.id}
            aria-label={a.label}
            title={a.label}
            onClick={() => setAccent(a.id)}
            className={`grid h-6 w-6 place-items-center rounded-full ring-offset-2 ring-offset-[var(--paper)] transition-transform hover:scale-110 ${
              accent === a.id ? "ring-2 ring-ink-900" : "ring-1 ring-line"
            }`}
            style={{ backgroundColor: a.swatch }}
          >
            {accent === a.id ? <Check className="h-3.5 w-3.5 text-white" aria-hidden /> : null}
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
        <span className="text-[0.82rem] font-semibold text-ink-700">{t("site.transparency")}</span>
        <div className="flex rounded-full bg-mist p-0.5" role="radiogroup" aria-label={t("site.transparency")}>
          {[true, false].map((on) => (
            <button
              key={String(on)}
              type="button"
              role="radio"
              aria-checked={transparency === on}
              onClick={() => setTransparency(on)}
              className={`rounded-full px-2.5 py-1 text-[0.72rem] font-semibold transition-colors ${
                transparency === on ? "bg-paper text-ink-900 shadow-soft" : "text-ink-500"
              }`}
            >
              {t(on ? "site.transparencyOn" : "site.transparencyOff")}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 px-1 text-[0.7rem] text-ink-400">{t("site.themeNote")}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------
   Language menu: 32 locales, searchable, RTL marked, saved locally.
   ------------------------------------------------------------------------- */
export function LanguageMenu({ compact = false, inSheet = false }: { compact?: boolean; inSheet?: boolean }) {
  const { locale, setLocale, t } = usePrefs();
  const { open, setOpen, ref, triggerRef } = usePopover();
  const id = useId();
  const [query, setQuery] = useState("");
  const current = locales.find((l) => l.code === locale) ?? locales[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return locales;
    return locales.filter(
      (l) => l.name.toLowerCase().includes(q) || l.english.toLowerCase().includes(q) || l.code.toLowerCase().includes(q),
    );
  }, [query]);

  const list = (
    <LanguageList filtered={filtered} locale={locale} onPick={(code) => { setLocale(code); setOpen(false); }} onSearch={setQuery} query={query} t={t} />
  );

  return (
    <div className="relative" ref={ref}>
      {!inSheet ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            setQuery("");
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          aria-controls={id}
          aria-haspopup="dialog"
          title={t("site.language")}
          className={`inline-flex h-10 items-center gap-1.5 rounded-full text-ink-600 transition-colors hover:bg-mist hover:text-ink-900 ${
            compact ? "w-10 justify-center" : "px-3"
          }`}
        >
          <Languages className="h-[1.05rem] w-[1.05rem]" aria-hidden />
          {compact ? <span className="sr-only">{t("site.language")}</span> : null}
          {!compact ? <span className="max-w-[7.5rem] truncate text-[0.82rem] font-semibold">{current.name}</span> : null}
          {!compact ? <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden /> : null}
        </button>
      ) : null}

      {open && !inSheet ? (
        <div
          id={id}
          role="dialog"
          aria-label={t("site.language")}
          className="frost-strong absolute end-0 top-12 z-50 w-[22rem] rounded-2xl border border-line p-2 shadow-lift animate-pop"
        >
          {list}
        </div>
      ) : null}
      {inSheet ? <div id={id} role="dialog" aria-label={t("site.language")}>{list}</div> : null}
    </div>
  );
}

function LanguageList({
  filtered,
  locale,
  onPick,
  onSearch,
  query,
  t,
}: {
  filtered: typeof locales;
  locale: string;
  onPick: (code: string) => void;
  onSearch: (q: string) => void;
  query: string;
  t: (k: string) => string;
}) {
  return (
    <>
      <div className="relative px-1 pb-2">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t("site.searchLanguages")}
          aria-label={t("site.searchLanguages")}
          className="h-9 w-full rounded-lg border border-line bg-paper ps-9 pe-3 text-[0.85rem] text-ink-900 placeholder:text-ink-400 focus:border-brand-300 focus:outline-none"
        />
      </div>
      <div className="relative">
      <ul role="listbox" aria-label={t("site.language")} className="max-h-[19rem] overflow-y-auto overscroll-contain pe-1">
        {filtered.map((l) => {
          const selected = l.code === locale;
          return (
            <li key={l.code} role="option" aria-selected={selected}>
              <button
                type="button"
                lang={l.code}
                onClick={() => onPick(l.code)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors ${
                  selected ? "bg-brand-50 text-brand-800" : "text-ink-700 hover:bg-mist"
                }`}
              >
                <span dir={l.dir} className="text-[0.88rem] font-semibold">{l.name}</span>
                <span className="text-[0.72rem] text-ink-400">{l.english}</span>
                {l.dir === "rtl" ? (
                  <span className="rounded bg-mist px-1 text-[0.6rem] font-bold uppercase tracking-wide text-ink-400">RTL</span>
                ) : null}
                {l.translated ? null : (
                  <span className="rounded bg-mist px-1 text-[0.6rem] font-semibold text-ink-400">EN</span>
                )}
                {selected ? <Check className="ms-auto h-4 w-4 shrink-0" aria-hidden /> : null}
              </button>
            </li>
          );
        })}
        {filtered.length === 0 ? <li className="px-3 py-6 text-center text-[0.82rem] text-ink-400">—</li> : null}
      </ul>
      {/* fade hints that the list scrolls past 32 languages */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--glass-strong)] to-transparent" aria-hidden />
      </div>
      <p className="px-2 pb-1 pt-2 text-[0.68rem] leading-snug text-ink-400">{t("site.languageNote")}</p>
    </>
  );
}

/* -------------------------------------------------------------------------
   Mobile sheet: both menus, full width, with a scrim.
   ------------------------------------------------------------------------- */
export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePrefs();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label={t("site.appearance")}>
      <button type="button" className="absolute inset-0 bg-ink-950/40 backdrop-blur-sm" aria-label={t("site.close")} onClick={onClose} />
      <div className="animate-pop absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-paper p-5 pb-8 shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink-200" aria-hidden />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-ink-900">{t("site.appearance")}</h2>
          <button type="button" onClick={onClose} aria-label={t("site.close")} className="grid h-9 w-9 place-items-center rounded-full bg-mist text-ink-600">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <AppearanceMenu inSheet />
        <h2 className="mt-6 font-display text-lg font-extrabold text-ink-900">{t("site.language")}</h2>
        <div className="mt-3">
          <LanguageMenu inSheet />
        </div>
      </div>
    </div>
  );
}
