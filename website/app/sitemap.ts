import type { MetadataRoute } from "next";
import { docs } from "@/lib/docs";
import { studioTools } from "@/lib/studio";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pdfcut.pages.dev";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPaths = ["", "/studio", "/features", "/download", "/security", "/about", "/whats-new", "/docs", "/legal/privacy", "/legal/terms"];
  return [
    ...staticPaths.map((path) => ({
      url: `${siteUrl}${basePath}${path || "/"}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : 0.7,
    })),
    ...studioTools.map((tool) => ({
      url: `${siteUrl}${basePath}/studio/${tool.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...docs.map((doc) => ({
      url: `${siteUrl}${basePath}/docs/${doc.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
