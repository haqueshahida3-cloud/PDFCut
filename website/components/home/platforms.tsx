import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { AndroidIcon, GlobeIcon, LinuxIcon, WindowsIcon } from "@/components/icons";
import { SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";
import { platforms } from "@/lib/site";

const iconMap = {
  windows: WindowsIcon,
  android: AndroidIcon,
  globe: GlobeIcon,
  linux: LinuxIcon,
};

export function Platforms() {
  return (
    <section id="platforms" className="border-y border-line bg-cloud py-20 sm:py-28">
      <div className="wrap">
        <SectionHeading
          eyebrow="One app, four platforms"
          title="Start where you already work"
          lede="The same interface and the same engines run on Windows, Android, Linux and in the browser. Your habits, shortcuts and themes carry over."
          action={
            <Link
              href="/download"
              className="inline-flex items-center gap-2 text-[0.9rem] font-semibold text-brand-700 hover:text-brand-800"
            >
              Download page
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </Link>
          }
        />

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platforms.map((platform, i) => {
            const Icon = iconMap[platform.icon];
            return (
              <Reveal key={platform.id} delay={i * 70} className="h-full">
                <Link
                  href={`/download#${platform.id}`}
                  className="group flex h-full flex-col rounded-card border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift"
                >
                  <span className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-950 text-white transition-transform duration-300 group-hover:scale-105">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wide ${
                        platform.status === "stable"
                          ? "bg-mint-50 text-mint-700 ring-1 ring-inset ring-mint-100"
                          : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/60"
                      }`}
                    >
                      {platform.status === "stable" ? "Ready" : "Preview"}
                    </span>
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold text-ink-900">{platform.name}</h3>
                  <p className="mt-1.5 flex-1 text-[0.88rem] leading-relaxed text-ink-500">{platform.short}</p>
                  <p className="mt-4 flex items-center gap-1.5 border-t border-line pt-4 text-[0.78rem] font-medium text-ink-400">
                    <Check className="h-3.5 w-3.5 text-mint-600" aria-hidden />
                    {platform.requirement}
                  </p>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
