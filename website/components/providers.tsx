"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { locales, matchLocale, type Dir } from "@/lib/languages";
import { makeTranslator, type Translate } from "@/lib/i18n/strings";

export type ThemeMode = "system" | "light" | "dark" | "amoled";
export type AccentId = "indigo" | "ocean" | "teal" | "emerald" | "amber" | "rose" | "violet" | "slate";

export const accents: { id: AccentId; label: string; swatch: string }[] = [
  { id: "indigo", label: "Indigo", swatch: "#5b47ec" },
  { id: "ocean", label: "Ocean", swatch: "#2563eb" },
  { id: "teal", label: "Teal", swatch: "#0d9488" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
  { id: "amber", label: "Amber", swatch: "#d97706" },
  { id: "rose", label: "Rose", swatch: "#e11d48" },
  { id: "violet", label: "Violet", swatch: "#7c3aed" },
  { id: "slate", label: "Slate", swatch: "#475569" },
];

const STORAGE = { mode: "pdfcut-site-mode", accent: "pdfcut-site-accent", locale: "pdfcut-site-locale", transparency: "pdfcut-site-transparency" };
const MODES: readonly ThemeMode[] = ["system", "light", "dark", "amoled"];

interface Snapshot {
  mode: ThemeMode;
  accent: AccentId;
  locale: string;
  transparency: boolean;
  systemDark: boolean;
}

interface Preferences {
  mode: ThemeMode;
  accent: AccentId;
  locale: string;
  transparency: boolean;
  dir: Dir;
  resolvedDark: boolean;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
  setLocale: (code: string) => void;
  setTransparency: (on: boolean) => void;
  t: Translate;
}

const Ctx = createContext<Preferences | null>(null);

const SERVER_SNAPSHOT: Snapshot = { mode: "system", accent: "indigo", locale: "en", transparency: true, systemDark: false };

/**
 * Preferences live in localStorage, which is an external system, so they are read
 * through `useSyncExternalStore` rather than copied into component state. The
 * snapshot is cached because `getSnapshot` must be referentially stable; writes
 * and OS-level media changes invalidate it and notify subscribers.
 */
let cache: Snapshot | null = null;
const listeners = new Set<() => void>();

function readSnapshot(): Snapshot {
  if (cache) return cache;
  const storedMode = window.localStorage.getItem(STORAGE.mode) as ThemeMode | null;
  const storedAccent = window.localStorage.getItem(STORAGE.accent) as AccentId | null;
  const storedLocale = window.localStorage.getItem(STORAGE.locale);
  cache = {
    mode: storedMode && MODES.includes(storedMode) ? storedMode : "system",
    accent: accents.some((a) => a.id === storedAccent) ? (storedAccent as AccentId) : "indigo",
    locale: storedLocale && locales.some((l) => l.code === storedLocale) ? storedLocale : "en",
    transparency: window.localStorage.getItem(STORAGE.transparency) !== "off",
    systemDark: window.matchMedia("(prefers-color-scheme: dark)").matches,
  };
  return cache;
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const bump = () => {
    cache = null;
    onChange();
  };
  listeners.add(bump);
  media.addEventListener("change", bump);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith("pdfcut-site-")) bump();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(bump);
    media.removeEventListener("change", bump);
    window.removeEventListener("storage", onStorage);
  };
}

function write(key: string, value: string) {
  window.localStorage.setItem(key, value);
  cache = null;
  listeners.forEach((notify) => notify());
}

/**
 * Appearance and language preferences for the site.
 *
 * Nothing here is sent anywhere: the choices live in localStorage on the
 * visitor's device. The theme is applied to <html> through data attributes
 * (see globals.css) so the CSS tokens switch without a re-render of the tree.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const prefs = useSyncExternalStore(subscribe, readSnapshot, () => SERVER_SNAPSHOT);
  const { mode, accent, locale, transparency, systemDark } = prefs;

  const resolvedMode: "light" | "dark" | "amoled" = mode === "system" ? (systemDark ? "dark" : "light") : mode;
  const activeLocale = locales.find((l) => l.code === locale) ?? locales[0];

  // Apply to <html>. `data-mode` drives the token overrides in globals.css.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mode = resolvedMode;
    root.dataset.theme = mode;
    root.dataset.accent = accent;
    root.dataset.transparency = transparency ? "on" : "off";
    root.lang = activeLocale.code;
    root.dir = activeLocale.dir;
  }, [resolvedMode, mode, accent, transparency, activeLocale.code, activeLocale.dir]);

  // First visit: follow the browser's language. Deliberately after hydration so
  // the server-rendered English markup is not replaced mid-render.
  useEffect(() => {
    if (window.localStorage.getItem(STORAGE.locale)) return;
    const guessed = matchLocale(navigator.language);
    if (guessed.code !== "en") write(STORAGE.locale, guessed.code);
  }, []);

  const setMode = useCallback((next: ThemeMode) => write(STORAGE.mode, next), []);
  const setAccent = useCallback((next: AccentId) => write(STORAGE.accent, next), []);
  const setLocale = useCallback((next: string) => write(STORAGE.locale, next), []);
  const setTransparency = useCallback((next: boolean) => write(STORAGE.transparency, next ? "on" : "off"), []);

  const t = useMemo(() => makeTranslator(activeLocale.code), [activeLocale.code]);

  const value = useMemo<Preferences>(
    () => ({
      mode,
      accent,
      locale: activeLocale.code,
      transparency,
      dir: activeLocale.dir,
      resolvedDark: resolvedMode !== "light",
      setMode,
      setAccent,
      setLocale,
      setTransparency,
      t,
    }),
    [mode, accent, activeLocale.code, activeLocale.dir, transparency, resolvedMode, setMode, setAccent, setLocale, setTransparency, t],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): Preferences {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePrefs must be used inside <PreferencesProvider>");
  return ctx;
}

/**
 * Applies the stored theme before first paint so a dark-mode visitor never sees
 * a white flash. Rendered in <head>.
 */
export function ThemeBootstrap() {
  const script = `(function(){try{
var m=localStorage.getItem('${STORAGE.mode}')||'system';
var a=localStorage.getItem('${STORAGE.accent}')||'indigo';
var tr=localStorage.getItem('${STORAGE.transparency}');
var dark=m==='dark'||m==='amoled'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
var r=document.documentElement;
r.dataset.theme=m;r.dataset.mode=m==='amoled'?'amoled':dark?'dark':'light';r.dataset.accent=a;r.dataset.transparency=tr==='off'?'off':'on';
}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
