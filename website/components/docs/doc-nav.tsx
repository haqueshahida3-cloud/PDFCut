"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function DocNav({ slug, title }: { slug: string; title: string }) {
  const pathname = usePathname();
  const href = `/docs/${slug}`;
  const active = pathname === href || pathname === `${href}/`;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`-ms-px block border-s-2 py-1.5 ps-3 text-[0.855rem] leading-snug transition-colors ${
        active
          ? "border-brand-500 font-semibold text-brand-700"
          : "border-transparent text-ink-500 hover:border-ink-200 hover:text-ink-900"
      }`}
    >
      {title}
    </Link>
  );
}

export function TocNav({ sections }: { sections: { id: string; title: string }[] }) {
  return (
    <nav aria-label="On this page" className="hidden xl:block">
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-ink-400">On this page</p>
      <ul className="mt-3 space-y-1.5 border-l border-line">
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className="-ms-px block border-s-2 border-transparent py-0.5 ps-3 text-[0.8rem] leading-snug text-ink-500 transition-colors hover:border-ink-200 hover:text-ink-900"
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
