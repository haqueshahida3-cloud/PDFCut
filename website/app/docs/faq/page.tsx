import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { faqs } from "@/lib/content";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers to the most common questions about PDFCut: privacy, price, platforms, OCR, redaction and supported features.",
  alternates: { canonical: canonicalPath("/docs/faq") },
};

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };

  return (
    <div className="max-w-3xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-brand-600">Help</p>
      <h1 className="mt-3 font-display text-[2.2rem] font-extrabold leading-tight tracking-tight text-ink-900 sm:text-[2.7rem]">
        Frequently asked questions
      </h1>
      <p className="mt-3 text-[1.02rem] leading-relaxed text-ink-500">
        Straight answers about privacy, price, platforms and what the app can and cannot do. The rest of the
        documentation covers each tool in detail.
      </p>

      <div className="mt-10 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
        {faqs.map((faq, index) => (
          <details key={faq.q} className="faq group px-6" open={index === 0}>
            <summary className="flex items-center justify-between gap-4 py-5 text-[0.98rem] font-semibold text-ink-900">
              {faq.q}
              <span className="faq-plus grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-ink-500 group-hover:border-brand-200 group-hover:text-brand-600">
                +
              </span>
            </summary>
            <div className="faq-a pb-5 pe-8 text-[0.92rem] leading-relaxed text-ink-500">{faq.a}</div>
          </details>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-cloud p-6">
        <p className="text-[0.9rem] text-ink-600">Still stuck? The troubleshooting page covers installs and missing tools.</p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/docs/troubleshooting"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-600 px-4 text-[0.85rem] font-semibold text-white hover:bg-brand-700"
          >
            Troubleshooting
          </Link>
          <a
            href={site.issues}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-paper px-4 text-[0.85rem] font-semibold text-ink-800"
          >
            Report an issue
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
          </a>
        </div>
      </div>
    </div>
  );
}
