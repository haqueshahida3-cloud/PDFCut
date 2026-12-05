"use client";

import { ArrowRight, Download, ShieldCheck } from "lucide-react";
import { AppWindow } from "@/components/screens/AppWindow";
import { ButtonLink, Pill } from "@/components/ui";
import { usePrefs } from "@/components/providers";

export function Hero() {
  const { t } = usePrefs();
  return (
    <section className="relative overflow-hidden">
      {/* backdrop */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-cloud via-paper to-paper" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] bg-grid mask-radial opacity-80" aria-hidden />
      <div
        className="pointer-events-none absolute -top-48 left-1/2 -z-10 h-[34rem] w-[64rem] -translate-x-1/2 rounded-full bg-brand-200/50 blur-[130px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute end-[-12rem] top-24 -z-10 h-[24rem] w-[24rem] rounded-full bg-plum-500/15 blur-[100px]"
        aria-hidden
      />

      <div className="wrap pb-10 pt-14 sm:pt-20 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <Pill tone="brand" className="animate-fade-up">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint-500 opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-mint-500" />
            </span>
            {t("hero.badge")}
          </Pill>

          <h1 className="mt-6 animate-fade-up text-[2.65rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink-950 [animation-delay:60ms] sm:text-6xl lg:text-[4.35rem]">
            {t("hero.title1")}{" "}
            <span className="text-gradient">{t("hero.title2")}</span>
            <br className="hidden sm:block" /> {t("hero.title3")}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-[1.1rem] leading-relaxed text-ink-500 [animation-delay:120ms] sm:text-[1.2rem]">
            {t("hero.body")}
          </p>

          <div className="mt-9 flex animate-fade-up flex-col items-center justify-center gap-3 [animation-delay:180ms] sm:flex-row">
            <ButtonLink href="/download" size="lg" icon={<Download className="h-5 w-5" />} className="w-full sm:w-auto">
              {t("hero.cta")}
            </ButtonLink>
            <ButtonLink
              href="/features"
              size="lg"
              variant="secondary"
              trailingIcon={<ArrowRight className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              {t("hero.cta2")}
            </ButtonLink>
          </div>

          <ul className="mx-auto mt-8 flex max-w-2xl animate-fade-up flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[0.82rem] font-medium text-ink-500 [animation-delay:240ms]">
            {["trust.0", "trust.1", "trust.2", "trust.3"].map((key) => (
              <li key={key} className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-mint-600" aria-hidden />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>

        {/* product window */}
        <div className="relative mx-auto mt-14 max-w-5xl animate-fade-up [animation-delay:280ms] sm:mt-16">
          <div className="absolute -inset-x-8 -top-6 bottom-10 -z-10 rounded-[3rem] bg-gradient-to-b from-brand-100/80 via-paper to-transparent blur-2xl" aria-hidden />
          <div className="shot-frame relative">
            <AppWindow className="block w-full" />
          </div>
          <div className="pointer-events-none absolute -bottom-5 left-1/2 h-10 w-[72%] -translate-x-1/2 rounded-full bg-brand-900/10 blur-2xl" aria-hidden />
        </div>
      </div>
    </section>
  );
}
