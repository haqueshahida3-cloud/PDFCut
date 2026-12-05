import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { groups, toolsInGroup } from "@/lib/tools";

export function ToolGrid() {
  return (
    <section id="tools" className="py-20 sm:py-28">
      <div className="wrap">
        <SectionHeading
          eyebrow="The toolkit"
          title={
            <>
              Nineteen tools that replace
              <br className="hidden sm:block" /> a drawer full of subscriptions.
            </>
          }
          lede="Every operation is a first-class part of the app, not a link to a website. Open a document once and keep working on it across tools."
          action={
            <Link
              href="/features"
              className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-[0.9rem] font-semibold text-ink-800 transition-colors hover:border-brand-200 hover:bg-cloud"
            >
              All features in detail
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        />

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((group, gi) => {
            const items = toolsInGroup(group.id);
            return (
              <Reveal key={group.id} delay={gi * 60} className="h-full">
                <div className="flex h-full flex-col rounded-card border border-line bg-paper p-6 shadow-soft">
                  <h3 className="font-display text-[0.78rem] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                    {group.name}
                  </h3>
                  <p className="mt-2 text-[0.86rem] leading-relaxed text-ink-400">{group.blurb}</p>
                  <ul className="mt-5 divide-y divide-line/80 border-t border-line/80">
                    {items.map((tool) => (
                      <li key={tool.id}>
                        <Link
                          href={`/docs/${tool.docs.split("/").pop()}`}
                          className="group flex items-center justify-between gap-3 py-2.5 text-[0.92rem] font-medium text-ink-700 transition-colors hover:text-brand-700"
                        >
                          {tool.name}
                          <ArrowRight className="h-3.5 w-3.5 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 rtl:rotate-180" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
