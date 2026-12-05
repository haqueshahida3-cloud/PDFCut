"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { usePrefs } from "@/components/providers";
import { studioTools } from "@/lib/studio";

/**
 * A short band that says the tools can be used right here, without installing
 * anything. It links into /studio, where the work actually happens.
 */
export function StudioStrip() {
  const { t } = usePrefs();
  return (
    <section className="border-y border-line bg-cloud/60 py-14 sm:py-16">
      <div className="wrap">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-mint-50 px-3 py-1 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-mint-700">
              <Check className="h-3 w-3" aria-hidden />
              {t("editor.noUpload")}
            </p>
            <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight text-ink-950 sm:text-[2rem]">
              {t("studio.homeTitle")}
            </h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-500">{t("studio.homeLede")}</p>
          </div>
          <Link
            href="/studio"
            className="inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-full bg-brand-cta px-6 text-[0.95rem] font-semibold text-white shadow-soft transition hover:brightness-110 lg:self-center"
          >
            {t("studio.homeCta")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </Link>
        </div>

        <ul className="mt-8 flex flex-wrap gap-2">
          {studioTools.map((tool) => (
            <li key={tool.slug}>
              <Link
                href={`/studio/${tool.slug}`}
                className="inline-flex items-center rounded-full border border-line bg-paper px-3.5 py-1.5 text-[0.83rem] font-medium text-ink-700 transition hover:border-brand-200 hover:text-brand-800"
              >
                {t(`tool.${tool.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
