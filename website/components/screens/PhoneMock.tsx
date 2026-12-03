/**
 * The Android app on a phone: drawer closed, viewer open on a page, the
 * background-task pill at the bottom. Matches the phone layout in the app.
 */
export function PhoneMock({ className = "" }: { className?: string }) {
  return (
    <div className={`phone-frame ${className}`}>
      <div className="relative overflow-hidden rounded-[2.3rem] bg-[#f4f5f9]">
        <svg viewBox="0 0 300 620" role="img" aria-label="PDFCut on an Android phone showing a PDF page in the viewer" className="block w-full">
          <defs>
            <linearGradient id="ph-bar" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#6366f1" />
              <stop offset="1" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          <rect width="300" height="620" fill="#f4f5f9" />

          {/* status bar */}
          <text x="18" y="26" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="600" fill="#0f172a">
            9:41
          </text>
          <rect x="118" y="12" width="64" height="18" rx="9" fill="#0f172a" />
          <circle cx="172" cy="21" r="3" fill="#1f2937" />
          <g fill="#0f172a">
            <rect x="242" y="19" width="3" height="7" rx="1" />
            <rect x="247" y="17" width="3" height="9" rx="1" />
            <rect x="252" y="15" width="3" height="11" rx="1" />
            <path d="M262 18h10v6h-10z" opacity="0.9" />
            <rect x="273" y="19.5" width="2" height="3" rx="1" />
          </g>

          {/* app header */}
          <rect x="0" y="38" width="300" height="52" fill="#ffffff" />
          <line x1="0" y1="90" x2="300" y2="90" stroke="#e2e8f0" />
          <g stroke="#0f172a" strokeWidth="1.7" strokeLinecap="round">
            <path d="M18 58h14M18 63h14M18 68h14" />
          </g>
          <rect x="126" y="52" width="20" height="20" rx="5" fill="url(#ph-bar)" />
          <path d="M132 58h5l3 3v9h-8z" fill="#fff" />
          <text x="152" y="67" fontFamily="Inter, Arial, sans-serif" fontSize="12" fontWeight="800" fill="#0f172a">
            Viewer
          </text>
          <circle cx="254" cy="62" r="12" fill="#eef0ff" />
          <path d="M254 56v6l4 2.4" fill="none" stroke="#4d37d0" strokeWidth="1.5" strokeLinecap="round" />

          {/* tab strip */}
          <rect x="12" y="102" width="196" height="30" rx="8" fill="#ffffff" stroke="#e2e8f0" />
          <rect x="18" y="108" width="4" height="18" rx="2" fill="#6a63f7" />
          <text x="30" y="121" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="600" fill="#0f172a">
            annual-report-2026.pdf
          </text>
          <g stroke="#6b7280" strokeWidth="1.4" strokeLinecap="round">
            <path d="m182 113 6 6m0-6-6 6" />
          </g>

          {/* page */}
          <rect x="26" y="150" width="248" height="320" rx="6" fill="#ffffff" stroke="#e2e8f0" />
          <rect x="44" y="168" width="80" height="8" rx="4" fill="#c7d2fe" />
          <rect x="44" y="186" width="150" height="14" rx="4" fill="#1f2937" />
          <rect x="44" y="208" width="120" height="8" rx="4" fill="#dbe0ea" />
          <rect x="44" y="224" width="180" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="238" width="168" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="252" width="176" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="266" width="96" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="290" width="188" height="76" rx="6" fill="#eef0ff" />
          <rect x="58" y="304" width="82" height="50" rx="4" fill="#c7cbff" />
          <rect x="150" y="306" width="70" height="7" rx="3.5" fill="#a5a8ff" />
          <rect x="150" y="320" width="58" height="7" rx="3.5" fill="#c7cbff" />
          <rect x="150" y="334" width="64" height="7" rx="3.5" fill="#c7cbff" />
          <rect x="44" y="384" width="176" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="398" width="160" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="412" width="184" height="6" rx="3" fill="#e8ebf2" />
          <rect x="44" y="426" width="112" height="6" rx="3" fill="#e8ebf2" />
          <text x="44" y="452" fontFamily="Inter, Arial, sans-serif" fontSize="8.5" fill="#94a3b8">
            Page 3 of 48 · 82%
          </text>

          {/* floating toolbar */}
          <g transform="translate(58 486)">
            <rect width="184" height="40" rx="20" fill="#0f172a" opacity="0.92" />
            <g fill="none" stroke="#e6e9f2" strokeWidth="1.5" strokeLinecap="round">
              <path d="M22 26v-9m-3 3 3-3 3 3" />
              <circle cx="58" cy="21" r="4.5" />
              <path d="M54.5 21h7M58 17.5v7" />
              <path d="M92 25h9M96.5 20.5v9" />
              <rect x="124" y="16" width="9" height="10" rx="2" />
              <path d="M157 17h9v9h-9zM161 15v4" fill="#e6e9f2" />
            </g>
          </g>

          {/* task pill */}
          <g transform="translate(76 546)">
            <rect width="148" height="34" rx="17" fill="#ffffff" stroke="#e2e8f0" />
            <circle cx="22" cy="17" r="8" fill="#ecfdf5" />
            <path d="m18.5 17 2.4 2.4 4-4.6" fill="none" stroke="#059669" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <text x="38" y="21" fontFamily="Inter, Arial, sans-serif" fontSize="10.5" fontWeight="600" fill="#0f172a">
              1 task · Compressed
            </text>
          </g>

          {/* nav bar */}
          <rect x="0" y="592" width="300" height="28" fill="#ffffff" />
          <rect x="118" y="602" width="64" height="4" rx="2" fill="#94a3b8" />
        </svg>
      </div>
    </div>
  );
}
