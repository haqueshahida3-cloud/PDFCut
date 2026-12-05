"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Search, SlidersHorizontal, X } from "lucide-react";
import { GithubIcon, Logo } from "./icons";
import { ButtonLink } from "./ui";
import { AppearanceMenu, LanguageMenu, SettingsSheet } from "./menus";
import { usePrefs } from "./providers";
import { nav, site } from "@/lib/site";

/**
 * A frosted, translucent title bar: the page shows through as you scroll. The
 * appearance and language controls live here so they are reachable everywhere,
 * and collapse into a single sheet on phones.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { t, transparency, locale } = usePrefs();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(1, y / height) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const navLabel = (key: string): string => t(key);

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300 ${
        transparency ? "frost" : "bg-paper"
      } ${scrolled ? "border-b border-line shadow-[0_1px_0_rgba(15,23,42,0.04)]" : "border-b border-transparent"}`}
    >
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-4">
        <Link href="/" title="PDFCut home" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const key = { "/studio": "studio.nav", "/features": "site.features", "/security": "site.privacy", "/download": "site.download", "/docs": "site.docs", "/about": "site.about" }[item.href] ?? "";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-2 text-[0.9rem] font-medium transition-colors ${
                  active ? "text-ink-900" : "text-ink-500 hover:text-ink-900"
                }`}
              >
                {navLabel(key)}
                {active ? <span className="absolute inset-x-3.5 -bottom-0.5 h-[2px] rounded-full bg-brand-500" aria-hidden /> : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))}
            className="hidden h-10 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-mist hover:text-ink-900 sm:inline-flex sm:w-10 xl:w-auto xl:justify-start xl:gap-2 xl:border xl:border-line xl:bg-paper/60 xl:py-1.5 xl:pe-2 xl:ps-3 xl:text-[0.8rem] xl:font-medium xl:text-ink-400 xl:hover:border-ink-200 xl:hover:bg-transparent"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <Search className="h-[1.05rem] w-[1.05rem] xl:h-3.5 xl:w-3.5" aria-hidden />
            <span className="hidden max-w-[9rem] truncate whitespace-nowrap xl:inline">{t("palette.open")}</span>
            <kbd className="hidden whitespace-nowrap rounded border border-line bg-cloud px-1.5 font-sans text-[0.66rem] leading-tight text-ink-400 xl:inline">Ctrl K</kbd>
          </button>
          <div className="hidden sm:block">
            <AppearanceMenu compact />
          </div>
          <div className="hidden md:block">
            <LanguageMenu />
          </div>

          <a
            href={site.repo}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="GitHub repository"
            className="hidden h-10 w-10 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-mist hover:text-ink-900 xl:inline-flex"
          >
            <GithubIcon className="h-[1.1rem] w-[1.1rem]" aria-hidden />
          </a>

          <div className="ms-1 hidden md:block">
            <ButtonLink href="/download" size="sm" className="whitespace-nowrap">
              {t("site.downloadFree")}
            </ButtonLink>
          </div>

          {/* Phone: one button opens the sheet, another the nav */}
          <button
            type="button"
            onClick={() => setSheet(true)}
            aria-label={t("site.appearance")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-600 hover:bg-mist lg:hidden"
          >
            <SlidersHorizontal className="h-[1.1rem] w-[1.1rem]" aria-hidden />
          </button>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 hover:bg-mist lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t("site.close") : t("site.menu")}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {/* Reading progress: a one-pixel line under the bar */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-transparent" aria-hidden>
        <div className="h-full origin-left bg-brand-500/70 transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>

      {open ? (
        <div id="mobile-nav" className="fixed inset-x-0 top-[4.5rem] z-40 h-[calc(100dvh-4.5rem)] overflow-y-auto bg-paper px-5 pb-10 pt-4 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {nav.map((item) => {
              const key = { "/studio": "studio.nav", "/features": "site.features", "/security": "site.privacy", "/download": "site.download", "/docs": "site.docs", "/about": "site.about" }[item.href] ?? "";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between border-b border-line py-4 text-lg font-semibold text-ink-900"
                >
                  {navLabel(key)}
                  <ArrowUpRight className="h-4 w-4 text-ink-400" aria-hidden />
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 flex flex-col gap-3">
            <ButtonLink href="/download" size="lg" className="w-full" onClick={() => setOpen(false)}>
              {t("site.downloadFree")}
            </ButtonLink>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setSheet(true);
              }}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-[0.95rem] font-semibold text-ink-700"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              {t("site.appearance")} · {t("site.language")}
            </button>
            <a
              href={site.repo}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-[0.95rem] font-semibold text-ink-700"
            >
              <GithubIcon className="h-4.5 w-4.5" aria-hidden />
              GitHub
            </a>
          </div>
          <p className="mt-8 text-[0.8rem] text-ink-400" lang={locale}>
            {t("app.tagline")}
          </p>
        </div>
      ) : null}

      <SettingsSheet open={sheet} onClose={() => setSheet(false)} />
    </header>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}
