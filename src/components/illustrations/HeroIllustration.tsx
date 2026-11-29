/** Connectivity illustration: a home receiving signal from a tower, with signal-strength card. Pure SVG, no external assets. */
export function HeroIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 440" className={className} role="img" aria-label="Illustration of a home connected to a Freedom Wave signal tower">
      <defs>
        <linearGradient id="fw-g1" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#168BFF" />
          <stop offset="1" stopColor="#0B4C91" />
        </linearGradient>
        <linearGradient id="fw-g2" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".14" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".03" />
        </linearGradient>
        <radialGradient id="fw-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#168BFF" stopOpacity=".55" />
          <stop offset="1" stopColor="#168BFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="300" cy="230" r="200" fill="url(#fw-glow)" opacity=".5" />
      {/* ground */}
      <path d="M20 380 Q260 340 500 380" stroke="#ffffff" strokeOpacity=".12" strokeWidth="2" fill="none" />
      {/* tower */}
      <g transform="translate(70 110)">
        <path d="M30 270 L50 40 L70 270" stroke="#6fb8ff" strokeWidth="4" fill="none" strokeLinejoin="round" />
        <path d="M36 200 L64 200 M40 140 L60 140 M44 90 L56 90 M36 200 L60 140 M64 200 L40 140 M40 140 L56 90 M60 140 L44 90" stroke="#6fb8ff" strokeOpacity=".7" strokeWidth="2.5" />
        <circle cx="50" cy="36" r="8" fill="#168BFF" />
        {[26, 44, 62].map((r, i) => (
          <path key={r} d={`M${50 - r} ${36 - r * 0.2} A${r} ${r} 0 0 1 ${50 + r} ${36 - r * 0.2}`} stroke="#168BFF" strokeOpacity={0.9 - i * 0.25} strokeWidth="4" fill="none" strokeLinecap="round" />
        ))}
      </g>
      {/* signal path */}
      <path d="M130 150 C 220 120, 300 150, 340 205" stroke="#168BFF" strokeWidth="2.5" strokeDasharray="6 9" fill="none" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" from="60" to="0" dur="2.2s" repeatCount="indefinite" />
      </path>
      {/* house */}
      <g transform="translate(250 200)">
        <path d="M0 80 L110 0 L220 80 V180 H0 Z" fill="url(#fw-g2)" stroke="#ffffff" strokeOpacity=".25" strokeWidth="2" />
        <path d="M-12 88 L110 -6 L232 88" stroke="url(#fw-g1)" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="30" y="100" width="54" height="44" rx="6" fill="#168BFF" fillOpacity=".25" stroke="#6fb8ff" strokeOpacity=".6" />
        <rect x="136" y="110" width="50" height="70" rx="6" fill="#0B4C91" stroke="#6fb8ff" strokeOpacity=".5" />
        {/* router on roof */}
        <rect x="92" y="-46" width="36" height="22" rx="6" fill="#ffffff" />
        <circle cx="104" cy="-35" r="2.5" fill="#168BFF" />
        <circle cx="113" cy="-35" r="2.5" fill="#22c55e" />
        <path d="M110 -46 V -24" stroke="#ffffff" strokeWidth="3" />
      </g>
      {/* signal card */}
      <g transform="translate(320 40)">
        <rect width="170" height="92" rx="18" fill="#0d1526" stroke="#ffffff" strokeOpacity=".12" />
        <text x="18" y="30" fill="#94a3b8" fontSize="12" fontFamily="Inter, sans-serif">Signal strength</text>
        <text x="18" y="60" fill="#ffffff" fontSize="22" fontWeight="600" fontFamily="Sora, Inter, sans-serif">Excellent</text>
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={120 + i * 8} y={70 - i * 8 - 8} width="5" height={i * 8 + 8} rx="2" fill={i < 4 ? '#168BFF' : '#334155'} />
        ))}
        <rect x="18" y="72" width="70" height="5" rx="2.5" fill="#1e2b47" />
        <rect x="18" y="72" width="58" height="5" rx="2.5" fill="#22c55e" />
      </g>
      {/* test badge */}
      <g transform="translate(30 30)">
        <rect width="150" height="54" rx="27" fill="#ffffff" />
        <circle cx="27" cy="27" r="15" fill="#168BFF" />
        <path d="M20 27 l5 5 l9 -10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x="52" y="24" fill="#080D18" fontSize="12" fontWeight="600" fontFamily="Inter, sans-serif">Free WiFi test</text>
        <text x="52" y="40" fill="#64748b" fontSize="11" fontFamily="Inter, sans-serif">at your property</text>
      </g>
    </svg>
  );
}
