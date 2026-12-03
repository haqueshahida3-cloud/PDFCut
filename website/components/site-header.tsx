"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { GithubIcon, Logo } from "./icons";
import { ButtonLink } from "./ui";
import { nav, site } from "@/lib/site";

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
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

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-line bg-white/85 shadow-[0_1px_0_rgba(15,23,42,0.02)] backdrop-blur-xl" : "bg-white/0"
      }`}
    >
      <div className="wrap flex h-[4.5rem] items-center justify-between gap-6">
        <Link href="/" aria-label="PDFCut home" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-4 py-2 text-[0.9rem] font-medium transition-colors ${
                  active ? "text-ink-900" : "text-ink-500 hover:text-ink-900"
                }`}
              >
                {item.label}
                {active ? (
                  <span className="absolute inset-x-4 -bottom-0.5 h-[2px] rounded-full bg-brand-500" aria-hidden />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <a
            href={site.repo}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-[0.875rem] font-medium text-ink-600 transition-colors hover:bg-mist hover:text-ink-900"
          >
            <GithubIcon className="h-[1.1rem] w-[1.1rem]" />
            GitHub
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" aria-hidden />
          </a>
          <ButtonLink href="/download" size="sm">
            Download free
          </ButtonLink>
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-700 hover:bg-mist md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div id="mobile-nav" className="fixed inset-x-0 top-[4.5rem] z-40 h-[calc(100dvh-4.5rem)] overflow-y-auto bg-white px-5 pb-10 pt-4 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-line py-4 text-lg font-semibold text-ink-900"
              >
                {item.label}
                <ArrowUpRight className="h-4 w-4 text-ink-400" aria-hidden />
              </Link>
            ))}
          </nav>
          <div className="mt-8 flex flex-col gap-3">
            <ButtonLink href="/download" size="lg" className="w-full" onClick={() => setOpen(false)}>
              Download PDFCut free
            </ButtonLink>
            <a
              href={site.repo}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-[0.95rem] font-semibold text-ink-700"
            >
              <GithubIcon className="h-4.5 w-4.5" />
              View source on GitHub
            </a>
          </div>
          <p className="mt-10 rounded-2xl bg-cloud p-5 text-[0.85rem] leading-relaxed text-ink-500">
            PDFCut is free and private: every tool runs on your device, and nothing is ever uploaded.
          </p>
        </div>
      ) : null}
    </header>
  );
}
