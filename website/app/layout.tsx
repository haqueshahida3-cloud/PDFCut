import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { PreferencesProvider, ThemeBootstrap } from "@/components/providers";
import { CommandPalette } from "@/components/command-palette";
import { site } from "@/lib/site";
import { canonicalPath } from "@/lib/seo";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pdfcut.pages.dev";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PDFCut — Free, private, offline PDF toolkit",
    template: "%s · PDFCut",
  },
  description: site.description,
  applicationName: "PDFCut",
  authors: [{ name: "PDFCut contributors", url: site.repo }],
  keywords: [
    "PDF editor",
    "offline PDF tools",
    "split PDF",
    "merge PDF",
    "compress PDF",
    "OCR PDF",
    "redact PDF",
    "PDF password",
    "free PDF toolkit",
  ],
  icons: {
    icon: [
      { url: `${basePath}/icon.svg`, type: "image/svg+xml" },
      { url: `${basePath}/favicon-32.png`, sizes: "32x32", type: "image/png" },
    ],
    apple: `${basePath}/apple-touch-icon.png`,
  },
  openGraph: {
    type: "website",
    siteName: "PDFCut",
    title: "PDFCut — Private PDF tools that never upload your files",
    description: site.description,
    images: [{ url: `${basePath}/og.png`, width: 1200, height: 630, alt: "PDFCut — private PDF tools" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PDFCut — Private PDF tools that never upload your files",
    description: site.tagline,
    images: [`${basePath}/og.png`],
  },
  robots: { index: true, follow: true },
  alternates: { canonical: canonicalPath("/") },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeBootstrap />
      </head>
      <body className="min-h-dvh bg-paper text-ink-900 antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink-900 focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <PreferencesProvider>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <BackToTop />
          <CommandPalette />
        </PreferencesProvider>
      </body>
    </html>
  );
}
