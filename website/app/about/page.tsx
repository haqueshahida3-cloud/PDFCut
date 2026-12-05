import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, HeartHandshake, Scale, Wrench } from "lucide-react";
import { PageHero, SectionHeading, Pill } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { Check, GithubIcon } from "@/components/icons";
import { changelog } from "@/lib/content";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About PDFCut — why we built a private PDF toolkit",
  description:
    "The story and principles behind PDFCut: a free, offline PDF toolkit for Windows, Android, Linux and the web, built by people who did not want to upload their documents.",
  alternates: { canonical: canonicalPath("/about") },
};

const principles = [
  {
    icon: HeartHandshake,
    title: "Useful to everyone",
    body: "The feature set is not split into a free tier and a paid tier. Redaction, OCR and encryption are not “premium” — they are the reason people need a PDF tool at all.",
  },
  {
    icon: Scale,
    title: "Honest about limits",
    body: "Both this site and the documentation say what is verified and what is not. If a package is unsigned or a build is a debug APK, it is labelled that way.",
  },
  {
    icon: Wrench,
    title: "Built to be maintained",
    body: "Type-checked, tested and linted, with real engine tests: qpdf encryption in a worker, a real OCR recognition, and end-to-end runs of the download flows.",
  },
];

const stack = [
  ["Interface", "React 19, Vite, Tailwind CSS 4, Zustand, Framer Motion"],
  ["PDF engines", "pdf-lib, pdf.js, qpdf (WebAssembly), Tesseract.js"],
  ["Desktop shell", "Electron 41 with a custom title bar, tray and CLI launcher"],
  ["Android", "Capacitor 9 wrapper with a native Java plugin for storage and sharing"],
  ["Quality", "TypeScript strict, ESLint 9, Vitest (270 tests), Playwright (15 end-to-end flows)"],
  ["Builds", "GitHub Actions for Windows and Android; npm run dist for Linux"],
];

const verified = [
  "270 unit and engine tests, including real OCR and qpdf AES-256 encryption",
  "15 end-to-end Playwright flows against the production build",
  "Accessibility scans (axe) on the dashboard, viewer and settings screens",
  "The .deb installed on Debian 12 with a working headless CLI",
  "Android APK built on GitHub Actions with the Android SDK",
  "The desktop self-test opens a PDF and checks that pixels are painted",
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="Built because a PDF should not have to leave home."
        lede={
          <p>
            PDFCut began with a simple annoyance: cutting three pages out of a scanned contract meant uploading the
            whole document to an advertising-supported website. The fix was obvious once we stopped assuming a server
            was necessary.
          </p>
        }
      >
        <div className="flex flex-wrap gap-2">
          <Pill tone="brand">Free · open source</Pill>
          <Pill tone="mint">No accounts · no ads</Pill>
          <Pill tone="neutral">Version {site.version}</Pill>
        </div>
      </PageHero>

      <div className="wrap py-20 sm:py-24">
        <section className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-ink-900 sm:text-3xl">The idea in one sentence</h2>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-600">
              Modern browsers and runtimes can do everything a PDF tool needs — parsing, rendering, rasterization,
              optical recognition and even AES encryption — so the server was never the hard part; it was just the part
              that made money from your data.
            </p>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-600">
              PDFCut is the result: a single toolkit that runs the real engines locally on Windows, Android, Linux and in
              the browser. It is deliberately dense — nineteen tools, a command line, batch processing and a viewer — because
              the alternative is a dozen websites, each with its own upload button.
            </p>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-600">
              It is also deliberately modest. It will not claim to replace a full PDF/A archiving suite or a
              digital-signature platform, and the documentation is explicit about what is verified on real hardware and
              what is not.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={site.repo}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink-950 px-5 text-[0.9rem] font-semibold text-white transition-colors hover:bg-ink-800 [[data-mode='dark']_&]:bg-white [[data-mode='dark']_&]:text-[#070a14] [[data-mode='amoled']_&]:bg-white [[data-mode='amoled']_&]:text-[#070a14]"
              >
                <GithubIcon className="h-4 w-4" aria-hidden />
                Browse the source
              </a>
              <Link
                href="/docs"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[0.9rem] font-semibold text-ink-800 transition-colors hover:bg-cloud"
              >
                Read the docs
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="rounded-card border border-line bg-cloud p-7">
            <h2 className="font-display text-[1.05rem] font-bold text-ink-900">What has been verified</h2>
            <p className="mt-1 text-[0.8rem] text-ink-400">From docs/STATUS.md in the repository</p>
            <ul className="mt-4 space-y-3">
              {verified.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[0.88rem] leading-relaxed text-ink-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-24">
          <SectionHeading eyebrow="Principles" title="Three rules we build by" />
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {principles.map((p, i) => (
              <Reveal key={p.title} delay={i * 70} className="h-full">
                <article className="h-full rounded-card border border-line bg-paper p-7 shadow-soft">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <p.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 font-display text-[1.05rem] font-bold text-ink-900">{p.title}</h3>
                  <p className="mt-2 text-[0.9rem] leading-relaxed text-ink-500">{p.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mt-24 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Under the hood" title="What it is made of" lede="No exotic dependencies and no hidden services — everything is a well-known open-source library." />
          <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
            {stack.map(([label, detail]) => (
              <div key={label} className="grid gap-1 px-6 py-4 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="text-[0.82rem] font-bold uppercase tracking-wide text-ink-400">{label}</dt>
                <dd className="text-[0.92rem] text-ink-700">{detail}</dd>
              </div>
            ))}
          </div>
        </section>

        <section id="changelog" className="mt-24 scroll-mt-24">
          <SectionHeading eyebrow="Changelog" title="Version history" />
          <div className="mt-10 space-y-6">
            {changelog.map((release) => (
              <Reveal key={release.version}>
                <article className="rounded-card border border-line bg-paper p-7 shadow-soft">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-display text-xl font-extrabold text-ink-900">Version {release.version}</h3>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-[0.72rem] font-bold uppercase tracking-wide text-brand-700">
                      Latest
                    </span>
                    <span className="text-[0.82rem] text-ink-400">{release.date}</span>
                  </div>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {release.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-[0.9rem] leading-relaxed text-ink-600">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-300" aria-hidden />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mt-24 rounded-card border border-line bg-cloud p-8 text-center sm:p-12">
          <h2 className="font-display text-2xl font-extrabold text-ink-900">Want to help?</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[0.95rem] leading-relaxed text-ink-500">
            Bug reports, hardware test results and translations are the most useful contributions. The interface has 210
            locale files, and nine have hand-written translations — the rest can be improved by anyone.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a
              href={site.issues}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-600 px-5 text-[0.9rem] font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Open an issue
            </a>
            <a
              href={`${site.repo}/blob/main/docs/STATUS.md`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-paper px-5 text-[0.9rem] font-semibold text-ink-800 transition-colors hover:bg-cloud"
            >
              Read the status report
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
