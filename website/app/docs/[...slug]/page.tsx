import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, MessageCircleQuestion, PencilLine } from "lucide-react";
import { TocNav } from "@/components/docs/doc-nav";
import { docs, docBySlug, docGroups } from "@/lib/docs";
import { canonicalPath } from "@/lib/seo";
import { site } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return docs.map((doc) => ({ slug: [doc.slug] }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = docBySlug(slug[0] ?? "");
  if (!doc) return {};
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: canonicalPath(`/docs/${doc.slug}`) },
  };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const doc = docBySlug(slug?.[0] ?? "");
  if (!doc) notFound();

  const ordered = docGroups.flatMap((group) => docs.filter((d) => d.group === group));
  const index = ordered.findIndex((d) => d.slug === doc.slug);
  const previous = index > 0 ? ordered[index - 1] : null;
  const next = index < ordered.length - 1 ? ordered[index + 1] : null;

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_13rem] xl:gap-14">
      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="text-[0.8rem] text-ink-400">
          <Link href="/docs" className="hover:text-ink-700">
            Documentation
          </Link>
          <span aria-hidden dir="ltr"> / </span>
          <span>{doc.group}</span>
        </nav>

        <header className="mt-4 border-b border-line pb-8">
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-brand-600">{doc.group}</p>
          <h1 className="mt-3 font-display text-[2.15rem] font-extrabold leading-[1.1] tracking-tight text-ink-900 sm:text-[2.6rem]">
            {doc.title}
          </h1>
          <p className="mt-3 max-w-2xl text-[1.02rem] leading-relaxed text-ink-500">{doc.description}</p>
          <a
            href={`${site.repo}/blob/main/docs/STATUS.md`}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-4 inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-ink-400 hover:text-brand-700"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden />
            <bdi>Verified status for this feature is in docs/STATUS.md</bdi>
          </a>
        </header>

        <div className="prose-docs mt-10">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {section.body}
            </section>
          ))}
        </div>

        <div className="mt-14 grid gap-3 border-t border-line pt-8 sm:grid-cols-2">
          {previous ? (
            <Link
              href={`/docs/${previous.slug}`}
              className="group rounded-xl border border-line p-4 transition-colors hover:border-brand-200 hover:bg-cloud/60"
            >
              <span className="flex items-center gap-1.5 text-[0.72rem] font-bold uppercase tracking-wide text-ink-400">
                <ArrowLeft className="h-3 w-3 rtl:rotate-180" aria-hidden />
                Previous
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-[0.92rem] font-semibold text-ink-900 group-hover:text-brand-800">
                {previous.title}
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180 rtl:rotate-180" aria-hidden />
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={`/docs/${next.slug}`}
              className="group rounded-xl border border-line p-4 text-end transition-colors hover:border-brand-200 hover:bg-cloud/60"
            >
              <span className="flex items-center justify-end gap-1.5 text-[0.72rem] font-bold uppercase tracking-wide text-ink-400">
                Next
                <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden />
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-[0.92rem] font-semibold text-ink-900 group-hover:text-brand-800">
                {next.title}
                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180 rtl:rotate-180" aria-hidden />
              </span>
            </Link>
          ) : null}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cloud px-5 py-4">
          <p className="flex items-center gap-2 text-[0.85rem] text-ink-500">
            <MessageCircleQuestion className="h-4 w-4 text-brand-600" aria-hidden />
            Something unclear, or a problem that is not covered here?
          </p>
          <a
            href={site.issues}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[0.85rem] font-semibold text-brand-700 hover:text-brand-800"
          >
            Ask in the issue tracker →
          </a>
        </div>
      </article>

      <aside className="hidden xl:block">
        <div className="sticky top-24">
          <TocNav sections={doc.sections.map((s) => ({ id: s.id, title: s.title }))} />
        </div>
      </aside>
    </div>
  );
}
