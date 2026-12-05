import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, BookOpen, Download, HardDrive, ShieldCheck, Wrench } from "lucide-react";
import { IconTile, Pill, SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { docGroups, docs } from "@/lib/docs";
import { tools } from "@/lib/tools";

export const metadata: Metadata = {
  title: "Documentation — install, use and troubleshoot PDFCut",
  description:
    "PDFCut documentation: install on Windows, Android and Linux, a guide for every tool from split to redaction, the command-line reference and troubleshooting.",
  alternates: { canonical: canonicalPath("/docs") },
};

const quickLinks = [
  {
    icon: Download,
    title: "Install",
    text: "Windows installer, Android APK, .deb, AppImage or the browser build.",
    href: "/docs/install-windows",
    label: "Choose your platform",
  },
  {
    icon: Wrench,
    title: "Use the tools",
    text: "What every operation does, what its options mean and what the output looks like.",
    href: "/docs/split",
    label: "Start with Split",
  },
  {
    icon: HardDrive,
    title: "Command line",
    text: "Script split, merge, compress, OCR, protect, repair and folder watching.",
    href: "/docs/cli",
    label: "Read the CLI reference",
  },
  {
    icon: ShieldCheck,
    title: "Privacy",
    text: "How the app keeps files on your device, and whether you can verify it.",
    href: "/security",
    label: "Privacy & security",
  },
];

export default function DocsIndexPage() {
  return (
    <div className="max-w-4xl">
      <Pill tone="brand">
        <BookOpen className="h-3.5 w-3.5" aria-hidden />
        Documentation
      </Pill>
      <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink-900 sm:text-[3rem]">
        Everything about PDFCut, in one place.
      </h1>
      <p className="mt-5 max-w-2xl text-[1.08rem] leading-relaxed text-ink-500">
        Install guides for every platform, a reference for all nineteen tools, the command line, and fixes for the
        problems people actually hit. Written from the source — if something is unverified, it says so.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {quickLinks.map((link, i) => (
          <Reveal key={link.title} delay={i * 60} className="h-full">
            <Link
              href={link.href}
              className="group flex h-full flex-col rounded-2xl border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
            >
              <IconTile tone={i % 2 ? "mint" : "brand"}>
                <link.icon className="h-5 w-5" aria-hidden />
              </IconTile>
              <h2 className="mt-4 font-display text-[1.05rem] font-bold text-ink-900">{link.title}</h2>
              <p className="mt-1.5 flex-1 text-[0.9rem] leading-relaxed text-ink-500">{link.text}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[0.82rem] font-semibold text-brand-700">
                {link.label}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>

      <div className="mt-16 space-y-12">
        {docGroups.map((group) => {
          const pages = docs.filter((d) => d.group === group);
          return (
            <section key={group}>
              <SectionHeading
                title={group === "Start" ? "Getting started" : group === "Tools" ? "Tool guides" : group}
                lede={
                  group === "Tools"
                    ? "One page per operation, with the options and the exact behaviour."
                    : undefined
                }
              />
              <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {pages.map((page) => (
                  <li key={page.slug}>
                    <Link
                      href={`/docs/${page.slug}`}
                      className="group flex items-start justify-between gap-3 rounded-xl border border-line bg-paper px-5 py-4 transition-colors hover:border-brand-200 hover:bg-cloud/60"
                    >
                      <span>
                        <span className="block text-[0.92rem] font-semibold text-ink-900 group-hover:text-brand-800">
                          {page.title}
                        </span>
                        <span className="mt-0.5 block text-[0.8rem] leading-snug text-ink-400">{page.description}</span>
                      </span>
                      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 rtl:rotate-180" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="mt-16 rounded-2xl bg-cloud p-7">
        <h2 className="font-display text-xl font-extrabold text-ink-900">Jump straight to a tool</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {tools.map((tool) => (
            <Link
              key={tool.id}
              href={tool.docs}
              className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-[0.82rem] font-medium text-ink-700 transition-colors hover:border-brand-200 hover:text-brand-700"
            >
              {tool.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
