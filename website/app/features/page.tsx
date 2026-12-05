import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink, PageHero, Pill, SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { Check, Minus, Cross } from "@/components/icons";
import { compareRows, type CompareRow } from "@/lib/content";
import { groups, toolsInGroup, type Tool } from "@/lib/tools";
import { FinalCta } from "@/components/home/cta";

export const metadata: Metadata = {
  title: "Features — every PDF tool in PDFCut",
  description:
    "Explore all nineteen PDFCut tools: split, merge, page editing, compression, conversion, OCR, extraction, comparison, annotation, redaction, forms, watermarks, encryption, batch workflows and automation.",
  alternates: { canonical: canonicalPath("/features") },
};

function Cell({ value }: { value: CompareRow["pdfcut"] }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-mint-50 p-1.5 text-mint-700" title="Yes">
        <Check className="h-4 w-4" aria-label="Yes" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-mist p-1.5 text-ink-400" title="No">
        <Cross className="h-4 w-4" aria-label="No" />
      </span>
    );
  }
  if (value === "partial") {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-amber-50 p-1.5 text-amber-600" title="Partial">
        <Minus className="h-4 w-4" aria-label="Partial" />
      </span>
    );
  }
  return <span className="text-[0.82rem] font-medium text-ink-600">{value}</span>;
}

function ToolCard({ tool }: { tool: Tool }) {
  return (
    <article
      id={tool.id}
      className="group scroll-mt-28 rounded-card border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:border-brand-200 hover:shadow-lift sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] font-bold text-ink-900">{tool.name}</h3>
          <p className="mt-1 text-[0.9rem] font-medium text-brand-700">{tool.tagline}</p>
        </div>
        <Pill tone="neutral">{groups.find((g) => g.id === tool.group)?.name}</Pill>
      </div>
      <p className="mt-4 text-[0.94rem] leading-relaxed text-ink-500">{tool.description}</p>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {tool.bullets.map((bullet) => (
          <li key={bullet} className="flex items-start gap-2 text-[0.87rem] leading-snug text-ink-700">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden />
            {bullet}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-lg text-[0.78rem] leading-relaxed text-ink-400">{tool.detail}</p>
        <Link
          href={tool.docs}
          className="inline-flex shrink-0 items-center gap-1.5 text-[0.82rem] font-semibold text-brand-700 hover:text-brand-800"
        >
          How it works
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title={
          <>
            Everything you need to work on a PDF,
            <br className="hidden lg:block" /> in one private place.
          </>
        }
        lede={
          <>
            <p>
              PDFCut started as a split-and-merge utility and grew into a complete toolkit. Every item below runs
              locally, works offline and is available to everyone — there is no paid tier to unlock.
            </p>
          </>
        }
      >
        <div className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <a
              key={group.id}
              href={`#${group.id}`}
              className="rounded-full border border-line bg-paper px-4 py-2 text-[0.83rem] font-semibold text-ink-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-brand-200 hover:text-brand-700"
            >
              {group.name}
            </a>
          ))}
        </div>
      </PageHero>

      <div className="wrap space-y-24 py-20 sm:py-24">
        {groups.map((group) => (
          <section key={group.id} id={group.id} className="scroll-mt-24">
            <SectionHeading eyebrow={`${toolsInGroup(group.id).length} tools`} title={group.name} lede={group.blurb} />
            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              {toolsInGroup(group.id).map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          </section>
        ))}

        <section id="compare" className="scroll-mt-24">
          <SectionHeading
            eyebrow="Honest comparison"
            title="How PDFCut differs from the alternatives"
            lede="Online PDF sites are convenient and desktop suites are polished. This table is about the trade-off you make with each approach — not a claim about any named product's current feature list."
          />
          <Reveal className="mt-10 overflow-hidden rounded-card border border-line bg-paper shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line bg-cloud">
                    <th scope="col" className="px-6 py-4 text-[0.78rem] font-bold uppercase tracking-wide text-ink-500">
                      Capability
                    </th>
                    <th scope="col" className="bg-brand-50/70 px-4 py-4 text-center text-[0.8rem] font-bold text-brand-800">
                      PDFCut
                    </th>
                    <th scope="col" className="px-4 py-4 text-center text-[0.8rem] font-bold text-ink-600">
                      Online PDF sites
                    </th>
                    <th scope="col" className="px-4 py-4 text-center text-[0.8rem] font-bold text-ink-600">
                      Desktop suites
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {compareRows.map((row) => (
                    <tr key={row.feature} className="border-b border-line/80 last:border-0 hover:bg-cloud/60">
                      <th scope="row" className="px-6 py-3.5 text-[0.9rem] font-medium text-ink-800">
                        <span className="block">{row.feature}</span>
                        {row.note ? <span className="mt-0.5 block text-[0.76rem] font-normal text-ink-400">{row.note}</span> : null}
                      </th>
                      <td className="bg-brand-50/40 px-4 py-3.5 text-center">
                        <Cell value={row.pdfcut} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Cell value={row.online} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Cell value={row.desktop} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
          <p className="mt-4 text-[0.78rem] text-ink-400">
            “Often”, “Usually” and “Varies” describe the common business model of each category. Check any specific
            product before relying on a cell.
          </p>
        </section>

        <section className="grid gap-6 rounded-card border border-line bg-cloud p-8 sm:grid-cols-[1fr_auto] sm:items-center sm:p-10">
          <div>
            <h2 className="text-2xl font-extrabold text-ink-900">Not on a desktop right now?</h2>
            <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-ink-500">
              The same tools run in a browser tab with no install, and on Android with a phone-first layout. Pick
              whichever is closest.
            </p>
          </div>
          <ButtonLink href="/download" trailingIcon={<ArrowRight className="h-4 w-4" />}>
            Choose your platform
          </ButtonLink>
        </section>
      </div>

      <FinalCta />
    </>
  );
}
