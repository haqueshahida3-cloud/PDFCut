import { Ban, Clock3, CreditCard, FileCheck2, Fingerprint, WifiOff } from "lucide-react";
import { IconTile, SectionHeading } from "@/components/ui";
import { Reveal } from "@/components/reveal";

const promises = [
  {
    icon: WifiOff,
    title: "Nothing is uploaded",
    text: "The PDF engine runs inside the app. Turn off your network and every tool still works, because a server is never part of the job.",
  },
  {
    icon: Fingerprint,
    title: "No account, no tracking",
    text: "There is no sign-in and no telemetry. Your settings, themes and recent files are stored on your own device.",
  },
  {
    icon: CreditCard,
    title: "Free, with no watermark",
    text: "Every feature is available to everyone. Output carries no branding, no page limit and no “upgrade to export” step.",
  },
  {
    icon: Ban,
    title: "No ads, ever",
    text: "Nothing in the interface is for sale. No promoted tools, no cookie banners, no sponsored redirects.",
  },
  {
    icon: FileCheck2,
    title: "Real redaction",
    text: "Redacted pages are rebuilt, so removed text no longer exists in the file — it is not merely hidden under a black box.",
  },
  {
    icon: Clock3,
    title: "Aimed at modest hardware",
    text: "Machines with 4 GB of RAM get a performance mode automatically. Heavy work runs in background workers so the window stays responsive.",
  },
];

export function Trust() {
  return (
    <section className="border-y border-line bg-cloud py-20 sm:py-28">
      <div className="wrap">
        <SectionHeading
          eyebrow="Why PDFCut exists"
          align="center"
          title={
            <>
              Private by architecture,
              <br className="hidden sm:block" /> not by promise.
            </>
          }
          lede="Most “free online PDF” sites work by uploading your document to a server you know nothing about. PDFCut removes the server. Privacy is what is left when there is nowhere for a file to go."
        />

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {promises.map((item, index) => (
            <Reveal key={item.title} delay={index * 70} className="h-full">
              <article className="group h-full rounded-card border border-line bg-paper p-7 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift">
                <IconTile tone={index % 3 === 1 ? "mint" : index % 3 === 2 ? "plum" : "brand"}>
                  <item.icon className="h-[1.35rem] w-[1.35rem]" aria-hidden />
                </IconTile>
                <h3 className="mt-5 text-[1.05rem] font-bold text-ink-900">{item.title}</h3>
                <p className="mt-2 text-[0.94rem] leading-relaxed text-ink-500">{item.text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
