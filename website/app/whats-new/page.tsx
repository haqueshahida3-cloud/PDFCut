import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Languages, Moon, Palette, ScanSearch, Sparkles, Wand2 } from "lucide-react";
import { PageHero, Pill } from "@/components/ui";
import { Reveal } from "@/components/reveal";

export const metadata: Metadata = {
  title: "What's new",
  description:
    "Every change to PDFCut in one place: new features, fixes and the small things that make the app feel finished.",
};

type Entry = {
  version: string;
  date: string;
  label: string;
  summary: string;
  items: { title: string; body: string; icon: typeof Sparkles }[];
  notes?: string[];
};

const entries: Entry[] = [
  {
    version: "1.0.0",
    date: "3 December 2026",
    label: "First stable release",
    summary:
      "The first version we are willing to call finished: nineteen tools, four platforms, no account and no upload.",
    items: [
      {
        title: "One engine, four platforms",
        body: "The same PDF engine runs on Windows, Android, Linux and in the browser tab. Settings, themes and recent files carry over.",
        icon: Download,
      },
      {
        title: "Nineteen tools",
        body: "Split, merge, page editor, viewer, compress, convert, OCR, extract, compare, annotate, redact, find and replace, forms, watermarks, security, private clipboard, batch, automation and diagnostics.",
        icon: Wand2,
      },
      {
        title: "Searchable scans",
        body: "OCR runs in the app with bundled Tesseract data for 23 languages. English works with the network off.",
        icon: ScanSearch,
      },
    ],
    notes: [
      "The Windows build is unsigned, so SmartScreen shows a warning on first run.",
      "The Android package is a debug APK built by public CI; a store release still needs a signing key.",
    ],
  },
  {
    version: "1.1.0",
    date: "3 December 2026",
    label: "The website, rebuilt",
    summary:
      "A proper home for the app: documentation, a download page that explains every package, and no dark patterns.",
    items: [
      {
        title: "Documentation in the site",
        body: "Twenty-eight pages covering install, every tool, the command line, privacy and troubleshooting — written from the source, with open items marked as open.",
        icon: Sparkles,
      },
      {
        title: "Appearance system",
        body: "Light, dark, AMOLED black and follow-the-system, plus eight accent colours. The choice applies before the first paint, so there is no white flash.",
        icon: Moon,
      },
      {
        title: "Frosted menu bar",
        body: "The header and menus are translucent and blur the page behind them, and switch to a solid surface when the operating system asks for reduced transparency.",
        icon: Palette,
      },
      {
        title: "32 languages",
        body: "A searchable language menu. Arabic, Urdu and Hebrew flip the whole layout to right-to-left, including icons and punctuation.",
        icon: Languages,
      },
    ],
    notes: [
      "Nine languages are translated by hand; the rest change direction and number formatting and keep English wording on purpose rather than shipping machine text.",
    ],
  },
];

export default function WhatsNewPage() {
  return (
    <>
      <PageHero
        eyebrow="Changelog"
        title="What changed, and when."
        lede="A short, honest record. If something is not finished, it is listed as not finished."
      >
        <div className="flex flex-wrap gap-2">
          <Pill tone="brand">Version 1.1.0 · current</Pill>
          <Pill tone="mint">No account, no uploads</Pill>
        </div>
      </PageHero>

      <section className="wrap pb-24 pt-16">
        <ol className="relative space-y-10 border-s border-line ps-6 sm:ps-8">
          {entries.map((entry, index) => (
            <Reveal as="li" key={entry.version} delay={index * 80} className="relative">
              <span
                className="absolute -start-[1.9rem] top-1.5 grid h-4 w-4 place-items-center rounded-full border-2 border-paper bg-brand-600 sm:-start-[2.4rem]"
                aria-hidden
              />
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-2xl font-extrabold text-ink-900">v{entry.version}</h2>
                <span className="rounded-full bg-mist px-2.5 py-0.5 text-[0.72rem] font-semibold text-ink-600">{entry.label}</span>
                <time className="text-[0.8rem] text-ink-400" dateTime={entry.date}>
                  {entry.date}
                </time>
              </div>
              <p className="mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-ink-500">{entry.summary}</p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {entry.items.map((item) => (
                  <article key={item.title} className="rounded-2xl border border-line bg-paper p-5 shadow-soft">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <item.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <h3 className="mt-3 text-[0.98rem] font-bold text-ink-900">{item.title}</h3>
                    <p className="mt-1.5 text-[0.88rem] leading-relaxed text-ink-500">{item.body}</p>
                  </article>
                ))}
              </div>

              {entry.notes ? (
                <ul className="mt-5 space-y-2">
                  {entry.notes.map((note) => (
                    <li key={note} className="flex items-start gap-2 text-[0.85rem] leading-relaxed text-ink-500">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-300" aria-hidden />
                      {note}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Reveal>
          ))}
        </ol>

        <div className="mt-16 flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-cloud px-6 py-5">
          <p className="text-[0.92rem] text-ink-600">
            Fixes ship continuously. The commit history is the full record.
          </p>
          <Link
            href="https://github.com/haqueshahida3-cloud/PDFCut/commits/main"
            className="inline-flex items-center gap-1.5 text-[0.9rem] font-semibold text-brand-700 hover:text-brand-800"
          >
            Read the commits
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
