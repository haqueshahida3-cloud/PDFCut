import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
};

export function WindowsIcon({ className, ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden {...rest}>
      <path d="M3 5.6 10.3 4.6v7.1H3V5.6Zm8.6-1.2L21 3v8.7h-9.4V4.4ZM3 13h7.3v7.1L3 19V13Zm8.6 0H21v8.7l-9.4-1.3V13Z" />
    </svg>
  );
}

export function AndroidIcon({ className, ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden {...rest}>
      <path d="M7.2 4.6 6 2.7a.5.5 0 0 1 .85-.52l1.27 2A7.4 7.4 0 0 1 12 3.7c1.44 0 2.78.36 3.88 1.02l1.27-2a.5.5 0 0 1 .85.52L16.8 4.6A6.3 6.3 0 0 1 20 10H4a6.3 6.3 0 0 1 3.2-5.4ZM8.5 7.6a.95.95 0 1 0 0-1.9.95.95 0 0 0 0 1.9Zm7 0a.95.95 0 1 0 0-1.9.95.95 0 0 0 0 1.9Z" />
      <rect x="4" y="11" width="16" height="10" rx="2" />
    </svg>
  );
}

export function GlobeIcon({ className, ...rest }: IconProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.4 3.8 5.5 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.5-3.8-9S9.5 5.4 12 3Z" />
    </svg>
  );
}

export function LinuxIcon({ className, ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden {...rest}>
      <path d="M12 2c-2.2 0-3.6 1.8-3.6 4 0 1.3.2 2 .2 3.1 0 1.4-1.2 2.6-2.1 4.2-.8 1.4-1.3 2.6-1.3 4.2 0 1 .4 1.8 1 2.4-.3.5-.6 1-.6 1.5 0 .9.8 1.6 1.9 1.6.9 0 1.7-.4 2.3-1 .9.2 1.9.3 3.2.3s2.3-.1 3.2-.3c.6.6 1.4 1 2.3 1 1.1 0 1.9-.7 1.9-1.6 0-.5-.3-1-.6-1.5.6-.6 1-1.4 1-2.4 0-1.6-.5-2.8-1.3-4.2-.9-1.6-2.1-2.8-2.1-4.2 0-1.1.2-1.8.2-3.1 0-2.2-1.4-4-3.6-4Zm-1.6 5.1c-.6 0-1.1-.6-1.1-1.4s.5-1.4 1.1-1.4 1 .6 1 1.4-.4 1.4-1 1.4Zm3.2 0c-.6 0-1.1-.6-1.1-1.4s.5-1.4 1.1-1.4 1.1.6 1.1 1.4-.5 1.4-1.1 1.4Zm-1.6 1.4c.5 0 .9.3.9.6 0 .3-.4.6-.9.6s-.9-.3-.9-.6c0-.3.4-.6.9-.6Z" />
    </svg>
  );
}

export function GithubIcon({ className, ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden {...rest}>
      <path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.34-1.28-1.7-1.28-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.78 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.3-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.1-.12-.3-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a10.9 10.9 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.6.23 2.76.12 3.05.74.82 1.18 1.85 1.18 3.11 0 4.43-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.2.67.8.55A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="brand-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a63f7" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id="brand-page" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9e7ff" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#brand-g)" />
      <path d="M18.75 12h18.75l10.5 10.5V52a2 2 0 0 1-2 2H18.75a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z" fill="url(#brand-page)" />
      <path d="M37.5 12v8a2.5 2.5 0 0 0 2.5 2.5h8" fill="none" stroke="#c4b5fd" strokeWidth="1.25" strokeLinejoin="round" />
      <line x1="15" y1="36.25" x2="49" y2="36.25" stroke="#6a63f7" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="3.25 2.75" />
      <circle cx="17.75" cy="36.25" r="3.25" fill="none" stroke="#6a63f7" strokeWidth="1.5" />
      <circle cx="46.25" cy="36.25" r="3.25" fill="none" stroke="#6a63f7" strokeWidth="1.5" />
      <rect x="21.25" y="18.75" width="15" height="2" rx="1" fill="#c7d2fe" />
      <rect x="21.25" y="23" width="18.75" height="2" rx="1" fill="#c7d2fe" />
      <rect x="21.25" y="27.25" width="12" height="2" rx="1" fill="#c7d2fe" />
    </svg>
  );
}

export function Logo({ className, subtitle = true }: { className?: string; subtitle?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <BrandMark className="h-9 w-9 shrink-0 rounded-[0.6rem]" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.15rem] font-extrabold tracking-tight text-ink-900">
          PDF<span className="text-brand-600">Cut</span>
        </span>
        {subtitle ? (
          <span className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
            Offline PDF toolkit
          </span>
        ) : null}
      </span>
    </span>
  );
}

export function LogoLight({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <BrandMark className="h-9 w-9 shrink-0 rounded-[0.6rem]" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.15rem] font-extrabold tracking-tight text-white">
          PDF<span className="text-brand-300">Cut</span>
        </span>
        <span className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-ink-300">
          Offline PDF toolkit
        </span>
      </span>
    </span>
  );
}

type CheckProps = IconProps;
export function Check({ className, ...rest }: CheckProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <path d="m5 12.5 4.2 4.2L19 6.8" strokeWidth={2.2} />
    </svg>
  );
}

export function Cross({ className, ...rest }: CheckProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <path d="M6 6l12 12M18 6 6 18" strokeWidth={2} />
    </svg>
  );
}

export function Minus({ className, ...rest }: CheckProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <path d="M5 12h14" strokeWidth={2.2} />
    </svg>
  );
}

export function Lock({ className, ...rest }: CheckProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
    </svg>
  );
}

export function Sparkle({ className, ...rest }: CheckProps) {
  return (
    <svg {...base} className={className} {...rest}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </svg>
  );
}
