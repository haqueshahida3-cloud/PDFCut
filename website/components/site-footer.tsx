import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GithubIcon, LogoLight } from "./icons";
import { site } from "@/lib/site";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "Download", href: "/download" },
      { label: "Platforms", href: "/download#platforms" },
      { label: "Privacy & security", href: "/security" },
      { label: "Command line", href: "/docs/cli" },
    ],
  },
  {
    title: "Documentation",
    links: [
      { label: "Introduction", href: "/docs" },
      { label: "Install on Windows", href: "/docs/install-windows" },
      { label: "Install on Android", href: "/docs/install-android" },
      { label: "Install on Linux", href: "/docs/install-linux" },
      { label: "Troubleshooting", href: "/docs/troubleshooting" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "About PDFCut", href: "/about" },
      { label: "Source code", href: site.repo, external: true },
      { label: "Report a bug", href: site.issues, external: true },
      { label: "Legal & privacy policy", href: "/legal/privacy" },
      { label: "Changelog", href: "/about#changelog" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-ink-300">
      <div className="absolute inset-0 bg-grid-dark opacity-60" aria-hidden />
      <div
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[46rem] -translate-x-1/2 rounded-full bg-brand-700/30 blur-[120px]"
        aria-hidden
      />
      <div className="wrap relative py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_2fr]">
          <div>
            <LogoLight />
            <p className="mt-6 max-w-sm text-[0.95rem] leading-relaxed text-ink-400">
              A free PDF toolkit that works entirely on your device. No uploads, no accounts, no watermarks — and the
              source is open.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Windows", "Android", "Web", "Linux"].map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[0.75rem] font-medium text-ink-200"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-ink-400">{column.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {"external" in link && link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-[0.9rem] text-ink-300 transition-colors hover:text-white"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3 w-3 opacity-50" aria-hidden />
                        </a>
                      ) : (
                        <Link href={link.href} className="text-[0.9rem] text-ink-300 transition-colors hover:text-white">
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-5 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.82rem] text-ink-400">
            © {site.setYear} PDFCut contributors · Version {site.version} · Made for people who would rather not upload
            their documents.
          </p>
          <a
            href={site.repo}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 text-[0.82rem] font-medium text-ink-300 transition-colors hover:text-white"
          >
            <GithubIcon className="h-4 w-4" />
            github.com/haqueshahida3-cloud/PDFCut
          </a>
        </div>
      </div>
    </footer>
  );
}
