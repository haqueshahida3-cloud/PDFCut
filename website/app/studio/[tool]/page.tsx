import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { studioTools, toolBySlug } from "@/lib/studio";
import { StudioShell } from "@/components/studio/studio-shell";

export function generateStaticParams() {
  return studioTools.map((tool) => ({ tool: tool.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const { tool } = await params;
  const entry = toolBySlug(tool);
  if (!entry) return { title: "Tool not found" };
  return {
    title: entry.name,
    description: `${entry.blurb} Runs in your browser — no upload, no account, no watermark.`,
  };
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const entry = toolBySlug(tool);
  if (!entry) notFound();
  return <StudioShell slug={entry.slug} />;
}
