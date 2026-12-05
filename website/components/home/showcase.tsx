import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PhoneMock } from "@/components/screens/PhoneMock";
import { AppWindow } from "@/components/screens/AppWindow";
import { Reveal } from "@/components/reveal";
import { Eyebrow, Pill } from "@/components/ui";

const stripPoints = [
  "Every tool works with Wi-Fi off — verified in the test suite",
  "qpdf compiled to WebAssembly handles AES-256 encryption locally",
  "OCR runs on Tesseract inside the page or app, not on a server",
];

export function Showcase() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div className="wrap">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
          <Reveal>
            <Eyebrow>Built for real documents</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.1] text-ink-900 sm:text-[2.6rem]">
              A serious PDF workbench,
              <br className="hidden sm:block" /> not a single-purpose toy.
            </h2>
            <p className="mt-5 max-w-xl text-[1.02rem] leading-relaxed text-ink-500">
              Open a hundred-page scan, make it searchable, redact a name, stamp page numbers and encrypt the result —
              without closing the file or sending it anywhere. Heavy jobs move to background workers, so you can keep
              reading while they run.
            </p>

            <ul className="mt-7 space-y-3">
              {stripPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[0.95rem] text-ink-700">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/features"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink-950 px-5 text-[0.9rem] font-semibold text-white transition-colors hover:bg-ink-800 [[data-mode='dark']_&]:bg-white [[data-mode='dark']_&]:text-[#070a14] [[data-mode='amoled']_&]:bg-white [[data-mode='amoled']_&]:text-[#070a14]"
              >
                Explore the tools
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              </Link>
              <Link
                href="/security"
                className="inline-flex h-11 items-center rounded-full border border-line px-5 text-[0.9rem] font-semibold text-ink-800 transition-colors hover:bg-cloud"
              >
                How privacy works
              </Link>
            </div>
          </Reveal>

          <Reveal delay={120} className="relative">
            <div className="absolute inset-0 -z-10 scale-95 rounded-[3rem] bg-gradient-to-br from-brand-100 to-plum-100/50 blur-2xl" aria-hidden />
            <div className="shot-frame-dark overflow-hidden rounded-window">
              <div className="flex items-center gap-2 border-b border-white/8 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="ms-3 text-[0.72rem] font-medium tracking-wide text-ink-300">dark theme · compress</span>
              </div>
              <AppWindow dark view="content" className="block w-full" />
            </div>
          </Reveal>
        </div>

        {/* Phone + copy */}
        <div className="mt-24 grid items-center gap-14 lg:mt-32 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal className="order-2 flex justify-center lg:order-1">
            <div className="relative">
              <div className="absolute -inset-8 -z-10 rounded-[3.5rem] bg-gradient-to-b from-brand-100 to-mint-50 blur-2xl" aria-hidden />
              <PhoneMock className="w-[16.5rem] max-w-full animate-float-slow sm:w-[18.5rem]" />
            </div>
          </Reveal>

          <Reveal delay={100} className="order-1 lg:order-2">
            <Pill tone="mint">Android · Version 1.0</Pill>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.1] text-ink-900 sm:text-[2.6rem]">
              The full toolkit fits
              <br className="hidden sm:block" /> in your pocket.
            </h2>
            <p className="mt-5 max-w-xl text-[1.02rem] leading-relaxed text-ink-500">
              The Android app is the same engine with a phone-first layout: a navigation drawer, one page at a time in the
              viewer, and a task pill that expands into a progress sheet. Share a PDF to PDFCut from any app and the
              result lands in <code className="rounded bg-mist px-1.5 py-0.5 text-[0.82em]">Documents/PDFCut</code>.
            </p>
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {[
                "Open with PDFCut and Share to PDFCut",
                "Offline OCR in 23 languages",
                "Save to Documents/PDFCut",
                "System print and export to PDF",
                "Hardware back button handling",
                "No network permission needed for PDF work",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[0.9rem] text-ink-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/docs/install-android"
              className="mt-8 inline-flex items-center gap-2 text-[0.9rem] font-semibold text-brand-700 hover:text-brand-800"
            >
              Install the Android app
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
