import { ArrowRight, Download } from "lucide-react";
import { GithubIcon, Check } from "@/components/icons";
import { ButtonLink, ExternalButtonLink } from "@/components/ui";
import { site } from "@/lib/site";

export function FinalCta() {
  return (
    <section className="px-4 pb-20 sm:px-6 sm:pb-28">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] band px-6 py-16 text-center text-white shadow-[0_50px_120px_-40px_rgba(33,26,82,0.7)] sm:px-12 sm:py-20">
        <div className="absolute inset-0 bg-grid-dark opacity-50" aria-hidden />
        <div
          className="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[40rem] -translate-x-1/2 rounded-full bg-brand-600/40 blur-[120px]"
          aria-hidden
        />
        <div className="relative">
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.2em] text-brand-300">Free forever</p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold leading-[1.08] text-white sm:text-5xl">
            Give your PDFs a private place to be edited.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[1.02rem] leading-relaxed band-muted">
            Download the app, turn off your network, and watch every tool keep working. That is the whole pitch.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/download" size="lg" icon={<Download className="h-5 w-5" />}>
              Download PDFCut
            </ButtonLink>
            <ExternalButtonLink
              href={site.repo}
              size="lg"
              variant="light"
              icon={<GithubIcon className="h-[1.15rem] w-[1.15rem]" />}
              trailingIcon={<ArrowRight className="h-4 w-4" />}
            >
              Star on GitHub
            </ExternalButtonLink>
          </div>
          <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.82rem] font-medium band-muted">
            {["No sign-up", "No uploads", "No watermark", "No ads"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-mint-500" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
