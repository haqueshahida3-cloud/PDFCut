import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { SectionHeading } from "@/components/ui";
import { faqs } from "@/lib/content";

export function FaqBrief() {
  return (
    <section className="py-20 sm:py-28">
      <div className="wrap">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <SectionHeading
              eyebrow="Questions"
              title="Short answers to the ones people actually ask."
              lede="If something is not covered here, the documentation goes deeper — and Issues on GitHub is the place to ask."
            />
            <div className="mt-8 flex flex-col gap-3">
              <Link
                href="/docs/faq"
                className="inline-flex items-center gap-2 text-[0.9rem] font-semibold text-brand-700 hover:text-brand-800"
              >
                Full FAQ
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </Link>
              <Link
                href="/docs/troubleshooting"
                className="inline-flex items-center gap-2 text-[0.9rem] font-semibold text-brand-700 hover:text-brand-800"
              >
                Troubleshooting
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="divide-y divide-line rounded-card border border-line bg-paper shadow-soft">
            {faqs.slice(0, 6).map((faq, i) => (
              <details key={faq.q} className="faq group px-6" open={i === 0}>
                <summary className="flex items-center justify-between gap-4 py-5 text-[0.98rem] font-semibold text-ink-900">
                  {faq.q}
                  <span className="faq-plus grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-ink-500 group-hover:border-brand-200 group-hover:text-brand-600">
                    <Plus className="h-4 w-4" aria-hidden />
                  </span>
                </summary>
                <div className="faq-a pb-5 pe-8 text-[0.92rem] leading-relaxed text-ink-500">{faq.a}</div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
