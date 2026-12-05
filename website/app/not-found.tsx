import { ArrowLeft, FileQuestion } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <section className="relative overflow-hidden bg-cloud">
      <div className="pointer-events-none absolute inset-0 bg-grid mask-radial opacity-60" aria-hidden />
      <div className="wrap relative flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-3xl bg-paper text-brand-600 shadow-soft ring-1 ring-line">
          <FileQuestion className="h-7 w-7" aria-hidden />
        </span>
        <p className="mt-8 text-[0.75rem] font-bold uppercase tracking-[0.18em] text-brand-600">404</p>
        <h1 className="mt-3 text-4xl font-extrabold text-ink-900">This page was cut away</h1>
        <p className="mt-3 max-w-md text-ink-500">
          The address does not exist, or the page moved. The tools themselves are all still here.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/" icon={<ArrowLeft className="h-4 w-4" />}>
            Back to home
          </ButtonLink>
          <ButtonLink href="/docs" variant="secondary">
            Browse the docs
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
