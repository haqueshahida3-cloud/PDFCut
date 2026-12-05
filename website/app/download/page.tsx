import type { Metadata } from "next";
import { canonicalPath } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, Cpu, HardDrive, Info, Package, ShieldCheck, Terminal } from "lucide-react";
import { PageHero, SectionHeading, Pill, ButtonLink, ExternalButtonLink } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { AndroidIcon, Check, GithubIcon, GlobeIcon, LinuxIcon, WindowsIcon } from "@/components/icons";
import { buildSteps, platformFaq } from "@/lib/download";
import { platforms, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download PDFCut for Windows, Android, Linux or the web",
  description:
    "Download the free PDFCut app: Windows installer, Android APK, Debian package, AppImage or the browser build. Private, offline PDF tools with no accounts or uploads.",
  alternates: { canonical: canonicalPath("/download") },
};

const iconMap = {
  windows: WindowsIcon,
  android: AndroidIcon,
  globe: GlobeIcon,
  linux: LinuxIcon,
};

export default function DownloadPage() {
  return (
    <>
      <PageHero
        eyebrow="Download"
        title="Free on every platform you own."
        lede={
          <p>
            One app, one privacy model, four builds. The Windows and Android packages are produced by GitHub Actions in
            the <a className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2" href={site.repo} target="_blank" rel="noreferrer noopener">project repository</a>; Linux is built from source with{" "}
            <code className="rounded bg-paper px-1.5 py-0.5 text-[0.85em] shadow-[0_0_0_1px_var(--color-line)]">npm run dist</code><span aria-hidden>.</span>
          </p>
        }
      >
        <div className="flex flex-wrap gap-2">
          <Pill tone="mint">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            No account · No uploads
          </Pill>
          <Pill tone="brand">
            <Package className="h-3.5 w-3.5" aria-hidden />
            Version {site.version}
          </Pill>
          <Pill tone="neutral">
            <Cpu className="h-3.5 w-3.5" aria-hidden />
            64-bit builds
          </Pill>
        </div>
      </PageHero>

      <div className="wrap py-20 sm:py-24">
        <div id="platforms" className="scroll-mt-24 space-y-6">
          {platforms.map((platform, index) => {
            const Icon = iconMap[platform.icon];
            const steps = buildSteps[platform.id];
            return (
              <Reveal key={platform.id} delay={index * 60}>
                <article id={platform.id} className="scroll-mt-28 overflow-hidden rounded-card border border-line bg-paper shadow-soft">
                  <div className="grid lg:grid-cols-[1.25fr_1fr]">
                    <div className="p-7 sm:p-9">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#070a14] text-white">
                          <Icon className="h-5 w-5" aria-hidden />
                        </span>
                        <div>
                          <h2 className="font-display text-[1.45rem] font-extrabold text-ink-900">{platform.name}</h2>
                          <p className="text-[0.85rem] text-ink-400">{platform.formats}</p>
                        </div>
                        <span
                          className={`ms-auto rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wide ${
                            platform.status === "stable"
                              ? "bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100"
                              : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/60"
                          }`}
                        >
                          {platform.status === "stable" ? "Ready" : "Preview"}
                        </span>
                      </div>

                      <p className="mt-5 text-[0.97rem] leading-relaxed text-ink-600">
                        <bdi>{platform.short}</bdi>
                      </p>

                      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl bg-cloud p-4">
                          <dt className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-ink-400">
                            <Cpu className="h-3.5 w-3.5" aria-hidden />
                            Requirements
                          </dt>
                          <dd className="mt-1 text-[0.85rem] font-medium text-ink-800">{platform.requirement}</dd>
                        </div>
                        <div className="rounded-xl bg-cloud p-4">
                          <dt className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-ink-400">
                            <HardDrive className="h-3.5 w-3.5" aria-hidden />
                            File
                          </dt>
                          <dd className="mt-1 break-all text-[0.85rem] font-medium text-ink-800">{platform.artifact}</dd>
                        </div>
                      </dl>

                      <p className="mt-5 flex items-start gap-2 text-[0.84rem] leading-relaxed text-ink-500">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                        <bdi>{platform.note}</bdi>
                      </p>

                      <div className="mt-6 flex flex-wrap gap-3">
                        {platform.buildUrl.startsWith("https://") ? (
                          <ExternalButtonLink
                            href={platform.buildUrl}
                            size="sm"
                            trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          >
                            Get this build
                          </ExternalButtonLink>
                        ) : (
                          <ButtonLink href={platform.buildUrl} size="sm" trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                            Get this build
                          </ButtonLink>
                        )}
                        <ButtonLink href="/docs" size="sm" variant="secondary">
                          Read the docs
                        </ButtonLink>
                      </div>
                    </div>

                    <div className="border-t border-line bg-cloud/70 p-7 sm:p-9 lg:border-s lg:border-t-0">
                      <h3 className="flex items-center gap-2 text-[0.75rem] font-bold uppercase tracking-[0.14em] text-ink-500">
                        <Terminal className="h-3.5 w-3.5" aria-hidden />
                        {platform.id === "web" ? "How to run it" : "How to install"}
                      </h3>
                      <ol className="mt-4 space-y-3">
                        {steps.map((step, i) => (
                          <li key={step} className="flex gap-3 text-[0.87rem] leading-relaxed text-ink-600">
                            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper text-[0.7rem] font-bold text-brand-700 ring-1 ring-inset ring-line">
                              {i + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>

        <section className="mt-20">
          <SectionHeading
            eyebrow="Build it yourself"
            title="Every package can be built from this repository"
            lede="The workflows check out the code, install dependencies, type-check, run the tests and package the app. If you would rather not download a binary from CI, build it locally with the same commands."
          />
          <Reveal className="mt-8 overflow-hidden rounded-card band shadow-[0_40px_80px_-30px_rgba(14,12,40,0.6)]">
            <div className="flex items-center gap-1.5 border-b border-white/8 px-5 py-3" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ms-3 text-[0.7rem] font-medium text-white/50">build from source</span>
            </div>
            <pre className="terminal overflow-x-auto px-6 py-5 text-white/90">
              <code>
                <span className="tok-dim"># Requirements: Node.js 20+ (24+ for the Android CLI) and npm</span>
                {"\n"}
                <span className="tok-dim">$</span> git clone https://github.com/haqueshahida3-cloud/PDFCut.git{"\n"}
                <span className="tok-dim">$</span> cd PDFCut{"\n"}
                <span className="tok-dim">$</span> npm install{"\n"}
                {"\n"}
                <span className="tok-dim"># Windows installer (.exe) and Store package (.appx)</span>
                {"\n"}
                <span className="tok-dim">$</span> npx electron-builder --win nsis appx --x64{"\n"}
                {"\n"}
                <span className="tok-dim"># Linux .deb and AppImage</span>
                {"\n"}
                <span className="tok-dim">$</span> npm run dist{"\n"}
                {"\n"}
                <span className="tok-dim"># Android debug APK</span>
                {"\n"}
                <span className="tok-dim">$</span> npm run build:android{"\n"}
                <span className="tok-dim">$</span> cd android && ./gradlew assembleDebug{"\n"}
                {"\n"}
                <span className="tok-dim"># Static web build (dist/)</span>
                {"\n"}
                <span className="tok-dim">$</span> npm run build
              </code>
            </pre>
          </Reveal>
          <p className="mt-4 flex items-start gap-2 text-[0.82rem] text-ink-400">
            <GithubIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              Full instructions, including the Android SDK and JDK versions, are in{" "}
              <Link href="/docs/install-android" className="font-semibold text-brand-700 hover:text-brand-800">
                Installation
              </Link>{" "}
              and the repository README.
            </span>
          </p>
        </section>

        <section className="mt-20 grid gap-4 sm:grid-cols-2">
          {platformFaq.map((item) => (
            <Reveal key={item.q} className="h-full">
              <details className="faq group h-full rounded-2xl border border-line bg-paper p-6">
                <summary className="flex items-start justify-between gap-3 text-[0.95rem] font-semibold text-ink-900">
                  {item.q}
                  <span className="faq-plus mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-ink-400">
                    +
                  </span>
                </summary>
                <p className="faq-a mt-3 text-[0.88rem] leading-relaxed text-ink-500">{item.a}</p>
              </details>
            </Reveal>
          ))}
        </section>

        <div className="mt-16 rounded-card border border-brand-100 bg-brand-50 p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-2xl">
              <h2 className="text-xl font-extrabold text-brand-950">Verify what you downloaded</h2>
              <p className="mt-2 text-[0.9rem] leading-relaxed text-brand-900/80">
                These builds are not code-signed, so Windows SmartScreen and some browsers will show a warning. The
                safest route is to build from source, or check the artifact against the workflow run that produced it.
              </p>
            </div>
            <ul className="space-y-1.5 text-[0.82rem] font-medium text-brand-900/90">
              {["Built by public CI, not a private pipeline", "Source available for every release", "No installer bundleware or toolbars"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-mint-700" aria-hidden />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
