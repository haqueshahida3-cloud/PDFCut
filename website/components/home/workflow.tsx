import Link from "next/link";
import { ArrowRight, FileText, ScanText, PenLine, Lock, Download } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/ui";
import { Check as CheckIcon } from "@/components/icons";

const steps = [
  {
    icon: FileText,
    title: "Open a PDF",
    text: "Pick a file from disk, drag it in, share it from another Android app, or reopen a recent document.",
    meta: "Any size",
  },
  {
    icon: ScanText,
    title: "Make it searchable",
    text: "OCR the scan locally with Tesseract — 23 languages are available, English works offline out of the box.",
    meta: "Offline OCR",
  },
  {
    icon: PenLine,
    title: "Clean and mark up",
    text: "Redact names, add a signature, stamp page numbers, rotate a crooked page or crop the margins.",
    meta: "Editable",
  },
  {
    icon: Lock,
    title: "Protect it",
    text: "Set an AES-256 password with permissions, strip metadata for safe sharing, or repair a damaged file.",
    meta: "AES-256",
  },
  {
    icon: Download,
    title: "Save and share",
    text: "Write the result wherever you choose. Nothing is uploaded, and nothing is left behind on a server.",
    meta: "On your disk",
  },
];

const terminalLines: { text: React.ReactNode }[] = [
  {
    text: (
      <>
        <span className="tok-dim">$</span> <span className="tok-cmd">pdfcut</span> merge <span className="tok-str">contract.pdf</span>{" "}
        <span className="tok-str">annex.pdf</span> <span className="tok-str">signature.pdf</span> <span className="tok-flag">-o</span>{" "}
        <span className="tok-str">final.pdf</span>
      </>
    ),
  },
  { text: <span className="tok-ok">Merged 3 files → /home/you/final.pdf</span> },
  { text: <span className="tok-dim">&nbsp;</span> },
  {
    text: (
      <>
        <span className="tok-dim">$</span> <span className="tok-cmd">pdfcut</span> compress <span className="tok-str">final.pdf</span>{" "}
        <span className="tok-flag">-o</span> <span className="tok-str">final-small.pdf</span>
      </>
    ),
  },
  { text: <span className="tok-ok">24117248 → 6120448 bytes (lossless). The app offers stronger raster compression.</span> },
  { text: <span className="tok-dim">&nbsp;</span> },
  {
    text: (
      <>
        <span className="tok-dim">$</span> <span className="tok-cmd">pdfcut</span> protect <span className="tok-str">final-small.pdf</span>{" "}
        <span className="tok-flag">--user</span> <span className="tok-str">••••••</span> <span className="tok-flag">-o</span>{" "}
        <span className="tok-str">locked.pdf</span>
        <span className="tok-cursor ms-1" />
      </>
    ),
  },
];

export function Workflow() {
  return (
    <section className="band relative overflow-hidden py-20 sm:py-28">
      <div className="absolute inset-0 bg-grid-dark opacity-70" aria-hidden />
      <div
        className="pointer-events-none absolute -left-40 top-0 h-[28rem] w-[28rem] rounded-full bg-brand-700/25 blur-[120px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-32 bottom-0 h-[26rem] w-[26rem] rounded-full bg-plum-600/20 blur-[120px]"
        aria-hidden
      />

      <div className="wrap relative">
        <SectionHeading
          invert
          eyebrow="A complete workflow"
          title="From a stack of scans to a locked, signed PDF — in one place."
          lede="You never have to email a file to yourself between steps. The document stays in memory and moves from tool to tool."
        />

        <div className="mt-14 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
          <ol className="relative space-y-1">
            <span className="absolute bottom-6 left-[1.65rem] top-6 w-px bg-gradient-to-b from-brand-500/60 via-white/15 to-transparent" aria-hidden />
            {steps.map((step, index) => (
              <Reveal as="li" key={step.title} delay={index * 70}>
                <div className="group relative flex gap-5 rounded-2xl p-4 transition-colors hover:bg-white/[0.04]">
                  <span className="relative z-10 grid h-[3.3rem] w-[3.3rem] shrink-0 place-items-center rounded-2xl border border-white/10 bg-[#111731] text-brand-300 shadow-[0_0_0_6px_var(--band)] transition-transform duration-300 group-hover:scale-105">
                    <step.icon className="h-[1.35rem] w-[1.35rem]" aria-hidden />
                  </span>
                  <div className="pt-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-[1.05rem] font-bold text-white">{step.title}</h3>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wide band-muted">
                        {step.meta}
                      </span>
                    </div>
                    <p className="mt-1.5 max-w-xl text-[0.92rem] leading-relaxed band-muted">{step.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>

          <Reveal delay={140} className="self-start">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1226] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <div className="flex items-center gap-1.5" aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                </div>
                <span className="text-[0.7rem] font-medium tracking-wide text-ink-400">pdfcut · zsh</span>
                <span className="w-10" />
              </div>
              <div className="terminal space-y-0.5 overflow-x-auto px-5 py-5">
                {terminalLines.map((line, i) => (
                  <div key={i} className="whitespace-pre">
                    {line.text}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-mint-500" />
              <p className="text-[0.85rem] leading-relaxed band-muted">
                The same binary is the command line: script split, merge, compress, OCR, protect and repair on a server
                or in a cron job.
              </p>
            </div>
            <Link
              href="/docs/cli"
              className="mt-5 inline-flex items-center gap-2 text-[0.9rem] font-semibold text-brand-300 transition-colors hover:text-white"
            >
              Read the command-line reference
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
