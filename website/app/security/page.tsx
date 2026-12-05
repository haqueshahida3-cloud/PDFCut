import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, Fingerprint, KeyRound, MonitorSmartphone, ScanSearch, ShieldCheck, Trash2, WifiOff } from "lucide-react";
import { PageHero, Pill, SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { Check, Cross, Lock } from "@/components/icons";

export const metadata: Metadata = {
  title: "Privacy and security — how PDFCut keeps files on your device",
  description:
    "A precise account of what PDFCut does with your data: no server, no uploads, no analytics. Includes how redaction, AES-256 encryption and OCR run locally, and what the app does store.",
  alternates: { canonical: canonicalPath("/security") },
};

const layers = [
  {
    icon: WifiOff,
    title: "There is no document server",
    body: "PDFCut ships as an application, not a service. The desktop and Android builds load a file from disk, process it in-process or in a Web Worker, and write the result back. The browser build reads the file in the tab. No code path posts a document anywhere.",
  },
  {
    icon: Fingerprint,
    title: "No account and no telemetry",
    body: "There is no sign-in, no user database, and no analytics or crash-reporting SDK. Nothing in the app measures what you do or reports it to a third party.",
  },
  {
    icon: ScanSearch,
    title: "The network is optional",
    body: "Every core operation — split, merge, compress, convert, OCR, annotate, redact, encrypt, repair — works with Wi-Fi and mobile data switched off. That is the simplest way to check the claim for yourself.",
  },
];

const encryption = [
  ["AES-256 encryption", "qpdf compiled to WebAssembly runs inside the app or tab. Open passwords and permission flags are applied locally."],
  ["Password removal", "For files you own, the known password is used to decrypt locally; the output has no password."],
  ["Permanent redaction", "Boxed regions are burned into page pixels and the pages are rebuilt, so hidden text is removed rather than covered. The text layer is checked after applying."],
  ["Metadata cleaning", "Safe-share copies strip author, producer, timestamps and other identifying fields before you send a file on."],
  ["Repair", "Damaged cross-reference tables are rebuilt with qpdf, without sending the file to a repair service."],
];

const stored = [
  { label: "Settings and theme", detail: "Mode, accent colour, accent palettes, wallpapers, language and accessibility options.", where: "Local storage" },
  { label: "Recent files", detail: "Names, sizes and — up to a size limit — the document bytes themselves, so a recent file reopens without the original.", where: "Local database" },
  { label: "Reading progress and tabs", detail: "The last page read per document and the tabs you had open.", where: "Local storage" },
  { label: "Operation history", detail: "A log of completed jobs for retry and review. It never leaves the device.", where: "Local database" },
  { label: "Downloaded OCR models and translations", detail: "Language packs fetched once on first use, kept in the local cache.", where: "Cache" },
];

const notCollected = [
  "Your documents, file names or page contents",
  "Email addresses, names or any account details",
  "IP addresses, device identifiers or install IDs",
  "Usage analytics, feature telemetry or heatmaps",
  "Crash reports sent to a vendor",
  "Advertising or tracking identifiers",
];

export default function SecurityPage() {
  return (
    <>
      <PageHero
        eyebrow="Privacy & security"
        title="Privacy you can verify with the Wi-Fi switched off."
        lede={
          <p>
            This page explains exactly where files go, what is stored on your device and what “private” means for each
            security feature. It is written to be checked, not trusted.
          </p>
        }
      >
        <div className="flex flex-wrap gap-2">
          <Pill tone="mint">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            No uploads
          </Pill>
          <Pill tone="brand">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            AES-256 locally
          </Pill>
          <Pill tone="neutral">
            <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden />
            Same model on every platform
          </Pill>
        </div>
      </PageHero>

      <div className="wrap py-20 sm:py-24">
        <section className="grid gap-4 lg:grid-cols-3">
          {layers.map((layer, i) => (
            <Reveal key={layer.title} delay={i * 80} className="h-full">
              <article className="h-full rounded-card border border-line bg-paper p-7 shadow-soft">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                  <layer.icon className="h-5 w-5" aria-hidden />
                </span>
                <h2 className="mt-5 font-display text-[1.1rem] font-bold text-ink-900">{layer.title}</h2>
                <p className="mt-2 text-[0.92rem] leading-relaxed text-ink-500">{layer.body}</p>
              </article>
            </Reveal>
          ))}
        </section>

        {/* Architecture diagram */}
        <section className="mt-24">
          <SectionHeading
            eyebrow="Architecture"
            title="Where your file actually goes"
            lede="A document enters the app, is processed by local engines, and is written back. The dashed line ends at your disk — there is no branch that leaves the device."
          />
          <Reveal className="mt-10 overflow-hidden rounded-card border border-line bg-cloud p-6 sm:p-10">
            <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1.4fr_auto_1fr]">
              <div className="rounded-2xl border border-line bg-paper p-5">
                <p className="text-[0.7rem] font-bold uppercase tracking-wide text-ink-400">Your device</p>
                <p className="mt-2 font-display text-[1.05rem] font-bold text-ink-900">A PDF on disk</p>
                <p className="mt-1 text-[0.82rem] text-ink-500">Downloads, Documents, a share sheet on Android, or a file picker in the browser.</p>
              </div>
              <div className="hidden items-center justify-center lg:flex" aria-hidden>
                <ArrowRight className="h-5 w-5 text-ink-300" />
              </div>
              <div className="rounded-2xl border border-brand-200 bg-paper p-5 shadow-[0_0_0_4px_rgba(106,99,247,0.06)]">
                <p className="text-[0.7rem] font-bold uppercase tracking-wide text-brand-600">Still on your device</p>
                <p className="mt-2 font-display text-[1.05rem] font-bold text-ink-900">PDFCut engines</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {["pdf-lib", "pdf.js", "qpdf · WASM", "Tesseract", "Web Workers"].map((engine) => (
                    <span key={engine} className="rounded-full bg-brand-50 px-2.5 py-1 text-[0.72rem] font-semibold text-brand-700">
                      {engine}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[0.82rem] text-ink-500">Parsing, rendering, compression, OCR and encryption all run here.</p>
              </div>
              <div className="hidden items-center justify-center lg:flex" aria-hidden>
                <ArrowRight className="h-5 w-5 text-ink-300" />
              </div>
              <div className="rounded-2xl border border-line bg-paper p-5">
                <p className="text-[0.7rem] font-bold uppercase tracking-wide text-mint-600 dark:text-mint-500">Back to you</p>
                <p className="mt-2 font-display text-[1.05rem] font-bold text-ink-900">The result</p>
                <p className="mt-1 text-[0.82rem] text-ink-500">Saved where you choose: Downloads, Documents/PDFCut, or a picker.</p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-center gap-3 rounded-xl border border-dashed border-ink-200 bg-paper/85 px-4 py-3">
              <Cross className="h-4 w-4 text-ink-300" aria-hidden />
              <p className="text-[0.8rem] font-medium text-ink-400">No document upload · no processing server · no queue · no retention</p>
            </div>
          </Reveal>
        </section>

        {/* Security features */}
        <section className="mt-24">
          <SectionHeading eyebrow="Security features" title="What each feature actually does" />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {encryption.map(([title, body]) => (
              <Reveal key={title} className="h-full">
                <div className="flex h-full gap-4 rounded-2xl border border-line bg-paper p-6">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100">
                    <KeyRound className="h-[1.1rem] w-[1.1rem]" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-[1rem] font-bold text-ink-900">{title}</h3>
                    <p className="mt-1 text-[0.88rem] leading-relaxed text-ink-500">{body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-cloud p-4 text-[0.84rem] leading-relaxed text-ink-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
            A note on honesty: a PNG export of an inbox screenshot is still readable, and OCR text can be searched. Redaction
            rebuilds the pages it touches, but you should always open the output and search for the removed text before
            sharing a document.
          </p>
        </section>

        {/* Stored data */}
        <section className="mt-24 grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="On your device" title="What PDFCut stores, and where" />
            <div className="mt-8 divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
              {stored.map((item) => (
                <div key={item.label} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[0.95rem] font-semibold text-ink-900">{item.label}</h3>
                    <span className="rounded-full bg-cloud px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-500">
                      {item.where}
                    </span>
                  </div>
                  <p className="mt-1 text-[0.85rem] leading-relaxed text-ink-500">{item.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2 text-[0.82rem] text-ink-400">
              <Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Clearing the app data — or uninstalling — removes all of it. Recent documents can also be removed one by one
              from the dashboard.
            </p>
          </div>

          <div>
            <SectionHeading eyebrow="Not collected" title="What is never gathered" />
            <ul className="mt-8 space-y-3 rounded-card border border-line bg-paper p-6">
              {notCollected.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[0.92rem] text-ink-700">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100">
                    <Cross className="h-3 w-3" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-card border border-brand-100 bg-brand-50 p-5">
              <p className="text-[0.86rem] leading-relaxed text-brand-900/85">
                The one place the app can use the network is optional: downloading an OCR language model or a translation on
                first use. Afterwards it is served from the local cache.
              </p>
            </div>
          </div>
        </section>

        {/* Third parties */}
        <section className="mt-24">
          <SectionHeading eyebrow="Third parties" title="The complete list" lede="PDFCut does not sell, share or transfer data, because it does not collect any. These are the only external components involved." />
          <div className="mt-8 overflow-hidden rounded-card border border-line bg-paper shadow-soft">
            <table className="w-full border-collapse text-start text-[0.88rem]">
              <thead className="bg-cloud">
                <tr className="border-b border-line">
                  <th className="px-6 py-3 text-[0.72rem] font-bold uppercase tracking-wide text-ink-500">Component</th>
                  <th className="px-6 py-3 text-[0.72rem] font-bold uppercase tracking-wide text-ink-500">Role</th>
                  <th className="px-6 py-3 text-[0.72rem] font-bold uppercase tracking-wide text-ink-500">Data sent to it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ["Tesseract OCR data", "Optional extra language models", "A plain HTTP request for a language file. No file, name or identifier."],
                  ["GitHub", "Source code, CI builds and issue tracker", "Nothing from the app. Visiting the repository is ordinary web browsing."],
                  ["Your browser or OS", "Installing and running the app", "Whatever your platform normally collects. PDFCut adds nothing."],
                ].map(([name, role, data]) => (
                  <tr key={name}>
                    <td className="px-6 py-4 font-semibold text-ink-900">{name}</td>
                    <td className="px-6 py-4 text-ink-600">{role}</td>
                    <td className="px-6 py-4 text-ink-500">{data}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-[0.82rem] text-ink-400">
            The Android build bundles all OCR models, so it needs no download at all. The desktop and web builds fetch a
            model only when you pick a language that is not installed.
          </p>
        </section>

        {/* Verifiable claims */}
        <section className="mt-24 rounded-card band p-8 text-white sm:p-12">
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Three ways to check this yourself</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {[
              ["Switch the network off", "Open a PDF and run every tool. If anything needed a server, it would fail."],
              ["Watch the traffic", "Run the app under your OS or router firewall. The only outbound request is an optional language download."],
              ["Read the source", "The engines, IPC bridge and manifest permissions are all in the public repository."],
            ].map(([title, body]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                <Check className="h-4 w-4 text-mint-500" aria-hidden />
                <h3 className="mt-3 text-[0.98rem] font-bold">{title}</h3>
                <p className="mt-1.5 text-[0.85rem] leading-relaxed band-muted">{body}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/legal/privacy"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[0.9rem] font-semibold text-[#070a14] hover:bg-white/90"
            >
              Read the privacy policy
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </Link>
            <Link
              href="/docs/security"
              className="inline-flex h-11 items-center rounded-full border border-white/15 px-5 text-[0.9rem] font-semibold text-white hover:bg-white/[0.06]"
            >
              Security documentation
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
