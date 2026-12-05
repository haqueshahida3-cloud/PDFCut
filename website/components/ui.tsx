import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* -------------------------------------------------------------------------
   Buttons
   ------------------------------------------------------------------------- */
type ButtonVariant = "primary" | "secondary" | "ghost" | "light";

const variantClass: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-cta text-white shadow-[0_12px_30px_-14px_rgba(77,55,208,0.85)] hover:brightness-110 hover:shadow-[0_16px_36px_-14px_rgba(77,55,208,0.9)]",
  secondary:
    "bg-paper text-ink-800 border border-line shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:border-ink-200 hover:bg-cloud",
  ghost: "text-ink-700 hover:bg-mist hover:text-ink-900",
  light:
    "bg-white text-[#070a14] border border-white/15 shadow-[0_10px_26px_-14px_rgba(0,0,0,0.6)] hover:bg-white/90",
};

const sizeClass = {
  sm: "h-9 px-4 text-[0.845rem]",
  md: "h-11 px-5 text-[0.92rem]",
  lg: "h-13 px-7 text-[0.98rem]",
};

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  trailingIcon,
  className = "",
  children,
  ...rest
}: {
  href: string;
  variant?: ButtonVariant;
  size?: keyof typeof sizeClass;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  className?: string;
  children: ReactNode;
} & Omit<ComponentProps<typeof Link>, "href" | "children" | "className">) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition-all duration-200 active:scale-[0.985] ${sizeClass[size]} ${variantClass[variant]} ${className}`}
      {...rest}
    >
      {icon ? <span className="shrink-0 opacity-90">{icon}</span> : null}
      {children}
      {trailingIcon ? (
        <span className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">{trailingIcon}</span>
      ) : null}
    </Link>
  );
}

export function ExternalButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  trailingIcon,
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: keyof typeof sizeClass;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className={`group inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition-all duration-200 active:scale-[0.985] ${sizeClass[size]} ${variantClass[variant]} ${className}`}
    >
      {icon ? <span className="shrink-0 opacity-90">{icon}</span> : null}
      {children}
      {trailingIcon ? (
        <span className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">{trailingIcon}</span>
      ) : null}
    </a>
  );
}

/* -------------------------------------------------------------------------
   Badges and chips
   ------------------------------------------------------------------------- */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-center gap-2.5 text-[0.72rem] font-bold uppercase tracking-[0.16em] text-brand-600 ${className}`}>
      <span className="h-px w-6 bg-brand-300" aria-hidden />
      {children}
    </p>
  );
}

export function Pill({
  children,
  tone = "brand",
  className = "",
}: {
  children: ReactNode;
  tone?: "brand" | "mint" | "neutral" | "onDark";
  className?: string;
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    mint: "bg-mint-50 text-mint-700 ring-mint-100",
    neutral: "bg-cloud text-ink-600 ring-line",
    onDark: "bg-ink-900/[0.06] text-ink-100 ring-white/15",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75rem] font-semibold ring-1 ring-inset ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------
   Section heading
   ------------------------------------------------------------------------- */
export function SectionHeading({
  eyebrow,
  title,
  lede,
  align = "left",
  invert = false,
  action,
  className = "",
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  align?: "left" | "center";
  invert?: boolean;
  action?: ReactNode;
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div
      className={`flex flex-col gap-6 md:flex-row md:items-end md:justify-between ${centered ? "md:flex-col md:items-center" : ""} ${className}`}
    >
      <div className={`max-w-2xl ${centered ? "mx-auto text-center" : ""}`}>
        {eyebrow ? <Eyebrow className={`${invert ? "text-brand-300 [&>span]:bg-brand-400" : ""} ${centered ? "justify-center" : ""}`}>{eyebrow}</Eyebrow> : null}
        <h2
          className={`mt-4 text-3xl font-extrabold leading-[1.1] sm:text-[2.6rem] ${invert ? "text-white" : "text-ink-900"}`}
        >
          {title}
        </h2>
        {lede ? (
          <p className={`mt-4 text-[1.05rem] leading-relaxed ${invert ? "band-muted" : "text-ink-500"}`}>{lede}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------
   Page hero for interior pages
   ------------------------------------------------------------------------- */
export function PageHero({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  lede: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-cloud pt-16 sm:pt-20">
      <div className="pointer-events-none absolute inset-0 bg-grid mask-radial opacity-70" aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[26rem] w-[52rem] -translate-x-1/2 rounded-full bg-brand-200/40 blur-[110px]"
        aria-hidden
      />
      <div className="wrap relative pb-16 sm:pb-20">
        <div className="max-w-3xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] text-ink-900 sm:text-[3.4rem]">{title}</h1>
          <div className="mt-5 max-w-2xl text-[1.1rem] leading-relaxed text-ink-500">{lede}</div>
          {children ? <div className="mt-8">{children}</div> : null}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------
   Cards
   ------------------------------------------------------------------------- */
export function Card({
  className = "",
  children,
  as: Tag = "div",
}: {
  className?: string;
  children: ReactNode;
  as?: "div" | "article" | "li";
}) {
  return (
    <Tag
      className={`rounded-card border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift ${className}`}
    >
      {children}
    </Tag>
  );
}

export function IconTile({
  children,
  tone = "brand",
  className = "",
}: {
  children: ReactNode;
  tone?: "brand" | "mint" | "sky" | "plum" | "onDark";
  className?: string;
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-600 ring-brand-100",
    mint: "bg-mint-50 text-mint-600 ring-mint-100",
    sky: "bg-sky-soft text-sky-600 ring-sky-100",
    plum: "bg-[#f4edff] text-plum-600 ring-[#eadcff]",
    onDark: "bg-ink-900/[0.06] text-brand-300 ring-white/12",
  };
  return (
    <span
      className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-105 ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------
   Layout helpers
   ------------------------------------------------------------------------- */
export function Section({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`py-20 sm:py-28 ${className}`}>
      <div className="wrap">{children}</div>
    </section>
  );
}

export function Divider() {
  return <div className="wrap"><div className="h-px w-full bg-line" /></div>;
}
