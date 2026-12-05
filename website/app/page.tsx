import { Hero } from "@/components/home/hero";
import { Trust } from "@/components/home/trust";
import { ToolGrid } from "@/components/home/tool-grid";
import { StudioStrip } from "@/components/home/studio-strip";
import { Stats } from "@/components/home/stats";
import { Platforms } from "@/components/home/platforms";
import { Showcase } from "@/components/home/showcase";
import { Workflow } from "@/components/home/workflow";
import { FaqBrief } from "@/components/home/faq-brief";
import { FinalCta } from "@/components/home/cta";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Trust />
      <ToolGrid />
      <StudioStrip />
      <Stats />
      <Platforms />
      <Showcase />
      <Workflow />
      <FaqBrief />
      <FinalCta />
    </>
  );
}
