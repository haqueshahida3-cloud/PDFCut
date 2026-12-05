/**
 * A vector recreation of the PDFCut desktop window: custom title bar, sidebar,
 * the Compress tool with its preset cards and before/after card, and the status
 * bar. Drawn in SVG so it stays sharp at any size and weighs a few kilobytes.
 */
export function AppWindow({
  className = "",
  dark = false,
  view = "full",
}: {
  className?: string;
  dark?: boolean;
  /** "full" draws the whole window; "content" crops to the tool area for narrow columns. */
  view?: "full" | "content";
}) {
  const c = dark
    ? {
        bg: "#0b0d12",
        surface: "#141821",
        sidebar: "#0f131b",
        line: "#252b38",
        text: "#e6e8ee",
        muted: "#9aa3b5",
        soft: "#1b2130",
        softActive: "#242c3f",
        card: "#171c27",
        cardBorder: "#2a3140",
      }
    : {
        bg: "#f4f5f9",
        surface: "#ffffff",
        sidebar: "rgba(255,255,255,0.72)",
        line: "#e2e8f0",
        text: "#0f172a",
        muted: "#556070",
        soft: "#eef0f6",
        softActive: "#e7e6ff",
        card: "#ffffff",
        cardBorder: "#e5e7f1",
      };

  const nav: { label: string; y: number; active?: boolean; icon: string }[] = [
    { label: "Home", y: 0, icon: "home" },
    { label: "Viewer", y: 30, icon: "book" },
    { label: "Split", y: 60, icon: "scissors" },
    { label: "Merge", y: 90, icon: "merge" },
    { label: "Page editor", y: 120, icon: "grid" },
    { label: "Compress", y: 150, icon: "minimize", active: true },
    { label: "Convert", y: 180, icon: "refresh" },
    { label: "OCR", y: 210, icon: "scan" },
  ];

  return (
    <svg
      viewBox={view === "content" ? "236 60 828 646" : "0 0 1120 720"}
      // The artwork is a left-to-right app; keep it unmirrored in RTL pages.
      style={{ direction: "ltr" }}
      className={className}
      role="img"
      aria-label="The PDFCut desktop app showing the Compress tool with presets and a before-and-after size preview"
    >
      <defs>
        <linearGradient id="aw-accent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="aw-bar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <clipPath id="aw-clip">
          <rect width="1120" height="720" rx="14" />
        </clipPath>
        <filter id="aw-shadow" x="-2%" y="-2%" width="104%" height="108%">
          <feDropShadow dx="0" dy="10" stdDeviation="14" floodColor="#1e1660" floodOpacity="0.10" />
        </filter>
      </defs>

      <g clipPath="url(#aw-clip)">
        {/* window background */}
        <rect width="1120" height="720" fill={c.bg} />
        <rect width="1120" height="720" fill="none" stroke={c.line} />

        {/* title bar */}
        <rect width="1120" height="46" fill={dark ? "#0d1119" : "#ffffff"} />
        <line x1="0" y1="46" x2="1120" y2="46" stroke={c.line} />
        <rect x="18" y="11" width="24" height="24" rx="6" fill="url(#aw-bar)" />
        <path d="M25 16h7l3.4 3.4V32H25z" fill="#fff" opacity="0.95" />
        <path d="M23 25h14" stroke="#fff" strokeWidth="1.6" strokeDasharray="2 1.6" />
        <text x="52" y="28" fontFamily="Inter, Arial, sans-serif" fontSize="12.5" fontWeight="700" fill={c.text}>
          PDFCut
        </text>
        <text x="108" y="28" fontFamily="Inter, Arial, sans-serif" fontSize="11.5" fill={c.muted}>
          Compress
        </text>
        {/* window controls */}
        <g fill="none" stroke={c.muted} strokeWidth="1.4" strokeLinecap="round">
          <path d="M1012 23h10" />
          <rect x="1044" y="18" width="9" height="9" rx="1.4" />
          <path d="m1076 19 8 8m0-8-8 8" />
        </g>

        {/* sidebar */}
        <rect x="0" y="46" width="212" height="646" fill={c.sidebar} />
        <line x1="212" y1="46" x2="212" y2="692" stroke={c.line} />
        <rect x="14" y="66" width="184" height="32" rx="9" fill={c.soft} />
        <circle cx="34" cy="82" r="5.5" fill="none" stroke={c.muted} strokeWidth="1.6" />
        <path d="m38.5 86.5 3.5 3.5" stroke={c.muted} strokeWidth="1.6" strokeLinecap="round" />
        <text x="50" y="86.5" fontFamily="Inter, Arial, sans-serif" fontSize="11" fill={c.muted}>
          Search tools
        </text>
        <rect x="150" y="73" width="38" height="18" rx="5" fill={dark ? "#232a3a" : "#ffffff"} stroke={c.line} />
        <text x="160" y="85.5" fontFamily="Inter, Arial, sans-serif" fontSize="9.5" fill={c.muted}>
          Ctrl K
        </text>

        <text x="22" y="126" fontFamily="Inter, Arial, sans-serif" fontSize="9" fontWeight="700" letterSpacing="1.4" fill={c.muted}>
          START
        </text>

        {nav.map((item) => (
          <g key={item.label} transform={`translate(0 ${item.y})`}>
            {item.active ? (
              <>
                <rect x="12" y="142" width="188" height="28" rx="8" fill={dark ? "#232a45" : "#e7e6ff"} />
                <rect x="12" y="148" width="3" height="16" rx="1.5" fill="#6a63f7" />
              </>
            ) : null}
            <g transform={`translate(24 147)`} fill="none" stroke={item.active ? "#6a63f7" : c.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              {icon(item.icon)}
            </g>
            <text
              x="44"
              y="164"
              fontFamily="Inter, Arial, sans-serif"
              fontSize="11.5"
              fontWeight={item.active ? 700 : 500}
              fill={item.active ? (dark ? "#c7cbff" : "#4d37d0") : c.text}
            >
              {item.label}
            </text>
          </g>
        ))}

        <text x="22" y="420" fontFamily="Inter, Arial, sans-serif" fontSize="9" fontWeight="700" letterSpacing="1.4" fill={c.muted}>
          SYSTEM
        </text>
        <g transform="translate(24 436)" fill="none" stroke={c.muted} strokeWidth="1.5" strokeLinecap="round">
          <circle cx="6" cy="6" r="2.6" />
          <path d="M6 1v1.6M6 9.4V11M1 6h1.6M9.4 6H11M2.4 2.4l1.1 1.1M8.5 8.5l1.1 1.1M9.6 2.4 8.5 3.5M3.5 8.5 2.4 9.6" />
        </g>
        <text x="44" y="452" fontFamily="Inter, Arial, sans-serif" fontSize="11.5" fill={c.text}>
          Settings
        </text>
        <g transform="translate(24 470)" fill="none" stroke={c.muted} strokeWidth="1.5" strokeLinecap="round">
          <path d="M1 6h3l2 4 3-8 2 4h2" />
        </g>
        <text x="44" y="486" fontFamily="Inter, Arial, sans-serif" fontSize="11.5" fill={c.text}>
          Diagnostics
        </text>

        {/* privacy card in sidebar */}
        <rect x="14" y="596" width="184" height="76" rx="12" fill={dark ? "#161d2c" : "#ffffff"} stroke={c.cardBorder} />
        <rect x="26" y="608" width="22" height="22" rx="7" fill={dark ? "#1f2937" : "#ecfdf5"} />
        <path d="M32 619v-3a2.5 2.5 0 0 1 5 0v3" fill="none" stroke="#059669" strokeWidth="1.5" />
        <rect x="30.5" y="619" width="8" height="6" rx="1.4" fill="#059669" />
        <text x="56" y="617" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="700" fill={c.text}>
          Fully offline
        </text>
        <text x="56" y="630" fontFamily="Inter, Arial, sans-serif" fontSize="9.5" fill={c.muted}>
          Files stay on this
        </text>
        <text x="56" y="642" fontFamily="Inter, Arial, sans-serif" fontSize="9.5" fill={c.muted}>
          computer.
        </text>
        <rect x="26" y="654" width="52" height="8" rx="4" fill={dark ? "#1f2937" : "#e2e8f0"} />

        {/* main content */}
        <g transform="translate(260 88)">
          <text fontFamily="Plus Jakarta Sans, Inter, Arial, sans-serif" fontSize="26" fontWeight="800" fill={c.text}>
            Compress PDF
          </text>
          <text y="24" fontFamily="Inter, Arial, sans-serif" fontSize="12" fill={c.muted}>
            Shrink files with quality presets, a custom setting or a target size.
          </text>

          {/* dropzone with file */}
          <rect y="48" width="804" height="86" rx="12" fill={dark ? "#121722" : "#ffffff"} stroke={dark ? "#3a3358" : "#c7cbff"} strokeDasharray="5 4" />
          <rect x="22" y="64" width="40" height="52" rx="6" fill="#ffffff" stroke={c.cardBorder} />
          <path d="M38 64h14l6 6v46H38z" fill="#f1f0ff" />
          <path d="M52 64v6h6" fill="none" stroke="#c4b5fd" strokeWidth="1.2" />
          <rect x="42" y="82" width="16" height="2.4" rx="1.2" fill="#c7d2fe" />
          <rect x="42" y="88" width="12" height="2.4" rx="1.2" fill="#c7d2fe" />
          <text x="78" y="84" fontFamily="Inter, Arial, sans-serif" fontSize="12.5" fontWeight="700" fill={c.text}>
            annual-report-2026.pdf
          </text>
          <text x="78" y="101" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fill={c.muted}>
            48 pages · 24.6 MB · PDF 1.7
          </text>
          <rect x="700" y="72" width="84" height="24" rx="7" fill={dark ? "#1f2937" : "#eef0f6"} />
          <text x="718" y="88" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="600" fill={c.muted}>
            Replace
          </text>

          {/* presets */}
          <text y="172" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="700" letterSpacing="0.6" fill={c.muted}>
            COMPRESSION PRESET
          </text>
          {[
            { label: "Lossless", sub: "Keeps quality", x: 0, active: false },
            { label: "Light", sub: "1.5× · q 78", x: 204, active: true },
            { label: "Medium", sub: "1.2× · q 62", x: 408, active: false },
            { label: "Strong", sub: "1× · q 45", x: 612, active: false },
          ].map((p) => (
            <g key={p.label} transform={`translate(${p.x} 186)`}>
              <rect
                width="192"
                height="62"
                rx="11"
                fill={p.active ? (dark ? "#232a45" : "#eef0ff") : c.card}
                stroke={p.active ? "#6a63f7" : c.cardBorder}
                strokeWidth={p.active ? 1.6 : 1}
              />
              <circle cx="20" cy="22" r="6.5" fill="none" stroke={p.active ? "#6a63f7" : c.muted} strokeWidth="1.5" />
              {p.active ? <circle cx="20" cy="22" r="3" fill="#6a63f7" /> : null}
              <text x="34" y="26" fontFamily="Inter, Arial, sans-serif" fontSize="12" fontWeight="700" fill={p.active ? (dark ? "#c7cbff" : "#372c86") : c.text}>
                {p.label}
              </text>
              <text x="20" y="46" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill={c.muted}>
                {p.sub}
              </text>
            </g>
          ))}

          {/* before / after */}
          <g transform="translate(0 268)">
            <rect width="522" height="132" rx="14" fill={c.card} stroke={c.cardBorder} />
            <text x="22" y="30" fontFamily="Inter, Arial, sans-serif" fontSize="11" fontWeight="700" letterSpacing="0.5" fill={c.muted}>
              BEFORE / AFTER
            </text>
            <text x="22" y="76" fontFamily="Plus Jakarta Sans, Inter, Arial, sans-serif" fontSize="24" fontWeight="800" fill={c.text}>
              24.6 MB
            </text>
            <path d="M114 66h26m-6-6 6 6-6 6" fill="none" stroke="#6a63f7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <text x="150" y="76" fontFamily="Plus Jakarta Sans, Inter, Arial, sans-serif" fontSize="24" fontWeight="800" fill="#059669">
              6.4 MB
            </text>
            <rect x="22" y="90" width="300" height="7" rx="3.5" fill={dark ? "#252c3c" : "#eef0f6"} />
            <rect x="22" y="90" width="300" height="7" rx="3.5" fill="#6a63f7" opacity="0.18" />
            <rect x="22" y="90" width="78" height="7" rx="3.5" fill="#10b981" />
            <rect x="22" y="106" width="248" height="5" rx="2.5" fill={dark ? "#1f2635" : "#f1f2f8"} />
            <rect x="300" y="100" width="74" height="22" rx="6" fill="#ecfdf5" />
            <text x="312" y="114.5" fontFamily="Inter, Arial, sans-serif" fontSize="10" fontWeight="700" fill="#047857">
              −74% size
            </text>
            <rect x="390" y="99" width="112" height="26" rx="8" fill="#4d37d0" />
            <text x="418" y="116" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="700" fill="#fff">
              Compress
            </text>
          </g>

          {/* side settings panel */}
          <g transform="translate(540 268)">
            <rect width="264" height="132" rx="14" fill={c.card} stroke={c.cardBorder} />
            <text x="20" y="28" fontFamily="Inter, Arial, sans-serif" fontSize="11" fontWeight="700" letterSpacing="0.5" fill={c.muted}>
              OPTIONS
            </text>
            <text x="20" y="54" fontFamily="Inter, Arial, sans-serif" fontSize="11" fill={c.text}>
              Target file size
            </text>
            <rect x="150" y="40" width="94" height="22" rx="6" fill={dark ? "#1f2739" : "#f4f5f9"} stroke={c.cardBorder} />
            <text x="160" y="54.5" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill={c.muted}>
              8 MB
            </text>
            <line x1="20" y1="80" x2="244" y2="80" stroke={c.line} />
            <text x="20" y="102" fontFamily="Inter, Arial, sans-serif" fontSize="11" fill={c.text}>
              Raster quality
            </text>
            <rect x="140" y="88" width="104" height="20" rx="5" fill="#eef0ff" />
            <text x="150" y="102" fontFamily="Inter, Arial, sans-serif" fontSize="9.5" fontWeight="700" fill="#4d37d0">
              Preview first
            </text>
            <rect x="20" y="114" width="86" height="5" rx="2.5" fill={dark ? "#252c3c" : "#eef0f6"} />
            <rect x="20" y="114" width="58" height="5" rx="2.5" fill="#6a63f7" />
          </g>
        </g>

        {/* status bar */}
        <rect y="692" width="1120" height="28" fill={dark ? "#0d1119" : "#ffffff"} />
        <line x1="0" y1="692" x2="1120" y2="692" stroke={c.line} />
        <text x="16" y="710" fontFamily="Inter, Arial, sans-serif" fontSize="10" fontWeight="600" fill={c.text}>
          Compress
        </text>
        <text x="76" y="710" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill={c.muted}>
          1 background task
        </text>
        <g transform="translate(880 702)" fill="none" stroke="#059669" strokeWidth="1.3">
          <rect x="0" y="1" width="8" height="6" rx="1.4" />
          <path d="M1.6 1V-0.4a2.4 2.4 0 0 1 4.8 0V1" />
        </g>
        <text x="894" y="710" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill={c.muted}>
          Offline · files stay on this computer
        </text>
        <text x="1092" y="710" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill={c.muted}>
          EN
        </text>
      </g>
    </svg>
  );
}

function icon(name: string) {
  switch (name) {
    case "home":
      return <path d="M1.5 8 8 2l6.5 6M3.2 7v6.5h9.6V7" />;
    case "book":
      return <path d="M2 3h4a2 2 0 0 1 2 2v8a2 2 0 0 0-2-2H2zM14 3h-4a2 2 0 0 0-2 2v8a2 2 0 0 1 2-2h4z" />;
    case "scissors":
      return <path d="m4 4 8 8M4 12l8-8M4 4.5a1.6 1.6 0 1 0 0-.01M4 11.5a1.6 1.6 0 1 0 0-.01" />;
    case "merge":
      return <path d="M2 2v8a2 2 0 0 0 2 2h8M14 2v8a2 2 0 0 1-2 2H4M9.5 9.5 12 12l-2.5 2.5" />;
    case "grid":
      return <path d="M2 3h12v10H2zM7 3v10M2 8h12" />;
    case "minimize":
      return <path d="M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5" />;
    case "refresh":
      return <path d="M14 6a5.4 5.4 0 1 0 .4 4M14 2v4h-4" />;
    case "scan":
      return <path d="M2 6V3h3M14 6V3h-3M2 10v3h3M14 10v3h-3M4 8h8" />;
    default:
      return null;
  }
}
