"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import * as Icons from "lucide-react";
import { usePrefs } from "@/components/providers";
import { studioGroups, studioTools } from "@/lib/studio";

export default function StudioPage() {
  const { t } = usePrefs();
  return (
    <div className="wrap pb-24 pt-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.18em] text-brand-700">{t("studio.nav")}</p>
          <h1 className="font-display mt-2 text-3xl font-extrabold leading-tight text-ink-950 sm:text-[2.6rem]">
            {t("studio.title")}
          </h1>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-mint-100 bg-mint-50 px-3.5 py-1.5 text-[0.78rem] font-semibold text-mint-700">
          <Check className="h-3.5 w-3.5" aria-hidden />
          {t("editor.noUpload")}
        </span>
      </div>
      <p className="mt-4 max-w-3xl text-[1.02rem] leading-relaxed text-ink-500">{t("studio.lede")}</p>

      <div className="mt-12 space-y-12">
        {studioGroups.map((group) => {
          const tools = studioTools.filter((tool) => tool.group === group.id);
          return (
            <section key={group.id}>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
                <h2 className="font-display text-xl font-extrabold text-ink-900">{t(`group.${group.key}`)}</h2>
                <p className="text-[0.85rem] text-ink-500">{t(`group.${group.key}.blurb`)}</p>
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tools.map((tool) => {
                  const Icon = (Icons[tool.icon as keyof typeof Icons] ?? Icons.FileText) as React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
                  return (
                    <li key={tool.slug}>
                      <Link
                        href={`/studio/${tool.slug}`}
                        className="group flex h-full items-start gap-3.5 rounded-card border border-line bg-paper p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                          <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 text-[0.98rem] font-bold text-ink-900">
                            {t(`tool.${tool.key}`)}
                            <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-60 rtl:rotate-180" aria-hidden />
                          </span>
                          <span className="mt-1 block text-[0.86rem] leading-relaxed text-ink-500">{t(`tool.${tool.key}.blurb`)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="mt-16 grid gap-6 rounded-card border border-line bg-cloud p-7 sm:p-9 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="font-display text-xl font-extrabold text-ink-900">{t("studio.privacy")}</h2>
          <p className="mt-3 text-[0.94rem] leading-relaxed text-ink-600">{t("studio.privacyBody")}</p>
        </div>
        <div>
          <h2 className="font-display text-xl font-extrabold text-ink-900">{t("studio.limitTitle")}</h2>
          <ul className="mt-3 space-y-2.5">
            {[t("studio.limit1"), t("studio.limit2"), t("studio.limit3")].map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-[0.88rem] leading-relaxed text-ink-600">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-300" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
