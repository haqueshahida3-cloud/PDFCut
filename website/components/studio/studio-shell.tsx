"use client";

import Link from "next/link";
import { ArrowLeft, Info, ShieldCheck } from "lucide-react";
import { usePrefs } from "@/components/providers";
import { studioTools, toolBySlug } from "@/lib/studio";
import { MergeTool } from "./tools/merge";
import { SplitTool } from "./tools/split";
import { OrganizeTool } from "./tools/organize";
import { RotateTool } from "./tools/rotate";
import { ExtractTool } from "./tools/extract";
import { NumberTool } from "./tools/number";
import { WatermarkTool } from "./tools/watermark";
import { MetadataTool } from "./tools/metadata";
import { ReplaceTextTool } from "./tools/replace-text";
import { ProtectTool } from "./tools/protect";
import { UnlockTool } from "./tools/unlock";
import { InspectTool } from "./tools/inspect";

const tools: Record<string, React.ComponentType> = {
  merge: MergeTool,
  split: SplitTool,
  organize: OrganizeTool,
  rotate: RotateTool,
  extract: ExtractTool,
  number: NumberTool,
  watermark: WatermarkTool,
  metadata: MetadataTool,
  "replace-text": ReplaceTextTool,
  protect: ProtectTool,
  unlock: UnlockTool,
  inspect: InspectTool,
};

/**
 * One shell for every tool: the heading, the honesty notes and the list of
 * other tools are shared, so a new tool only has to be its own controls.
 */
export function StudioShell({ slug }: { slug: string }) {
  const { t } = usePrefs();
  const entry = toolBySlug(slug);
  const Tool = tools[slug];
  if (!entry || !Tool) return null;

  const siblings = studioTools.filter((item) => item.slug !== slug).slice(0, 5);

  return (
    <div className="wrap pb-24 pt-10">
      <Link href="/studio" className="inline-flex items-center gap-1.5 text-[0.82rem] font-semibold text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
        {t("studio.nav")}
      </Link>

      <div className="mt-5 grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold leading-tight text-ink-950 sm:text-[2.5rem]">{t(`tool.${entry.key}`)}</h1>
          <p className="mt-3 max-w-2xl text-[1rem] leading-relaxed text-ink-500">{t(`tool.${entry.key}.blurb`)}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-mint-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            {t("editor.noUpload")}
          </p>

          <div className="mt-8">
            <Tool />
          </div>

          {entry.limit ? (
            <p className="mt-8 flex items-start gap-2.5 rounded-xl border border-line bg-cloud px-4 py-3 text-[0.85rem] leading-relaxed text-ink-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
              <span>
                <strong className="font-semibold text-ink-800">One limit to know. </strong>
                {entry.limit}
              </span>
            </p>
          ) : null}
        </div>

        <aside className="lg:pt-2">
          <div className="rounded-card border border-line bg-cloud p-5">
            <h2 className="text-[0.72rem] font-bold uppercase tracking-[0.14em] text-ink-400">{t("editor.otherTools")}</h2>
            <ul className="mt-3 space-y-1.5">
              {siblings.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/studio/${item.slug}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[0.88rem] font-medium text-ink-700 transition hover:bg-paper hover:text-ink-950"
                  >
                    {t(`tool.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/studio" className="mt-3 inline-flex text-[0.82rem] font-semibold text-brand-700 hover:text-brand-800">
              {t("editor.allTools")} →
            </Link>
          </div>

          <div className="mt-4 rounded-card border border-line p-5">
            <h2 className="text-[0.72rem] font-bold uppercase tracking-[0.14em] text-ink-400">{t("editor.otherToolsNote")}</h2>
            <p className="mt-2 text-[0.85rem] leading-relaxed text-ink-500">
              {t("editor.appNote")}
            </p>
            <Link href="/download" className="mt-3 inline-flex text-[0.85rem] font-semibold text-brand-700 hover:text-brand-800">
              {t("editor.downloadApp")} →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
