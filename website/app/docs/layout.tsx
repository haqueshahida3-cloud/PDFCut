import Link from "next/link";
import { BookOpen, Download, Wrench } from "lucide-react";
import { DocNav } from "@/components/docs/doc-nav";
import { docGroups, docs } from "@/lib/docs";

const sidebar = docGroups.map((group) => ({
  group,
  pages: docs.filter((d) => d.group === group).map((d) => ({ slug: d.slug, title: d.title })),
}));

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-paper">
      <div className="wrap grid gap-10 py-12 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14 lg:py-16">
        <aside aria-label="Documentation navigation" className="min-w-0 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:pe-2">
          <p className="flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.16em] text-brand-600">
            <BookOpen className="h-3.5 w-3.5" aria-hidden />
            Documentation
          </p>

          <nav className="mt-5 space-y-6">
            {sidebar.map((section) => (
              <div key={section.group}>
                <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-ink-400">{section.group}</h2>
                <ul className="mt-2 space-y-0.5 border-l border-line">
                  {section.pages.map((page) => (
                    <li key={page.slug}>
                      <DocNav slug={page.slug} title={page.title} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="mt-8 rounded-2xl border border-line bg-cloud p-4">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-bold text-ink-800">
              <Wrench className="h-3.5 w-3.5 text-brand-600" aria-hidden />
              Need the app?
            </p>
            <p className="mt-1 text-[0.8rem] leading-relaxed text-ink-500">Every platform, with install steps.</p>
            <Link
              href="/download"
              className="mt-3 inline-flex items-center gap-1.5 text-[0.8rem] font-semibold text-brand-700 hover:text-brand-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download PDFCut
            </Link>
          </div>
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
