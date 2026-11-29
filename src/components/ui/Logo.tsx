/** Freedom Wave logo: a black WiFi symbol on a white tile. */
export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect x="1" y="1" width="62" height="62" rx="16" fill="#fff" stroke="#E2E8F0" strokeWidth="2" />
      <path d="M13 28a27 27 0 0 1 38 0" stroke="#000" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M20.5 36a16.5 16.5 0 0 1 23 0" stroke="#000" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="45" r="4.5" fill="#000" />
    </svg>
  );
}

export function Logo({ dark = true, name = 'Freedom Wave' }: { dark?: boolean; name?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-display text-lg font-semibold tracking-tight ${dark ? 'text-white' : 'text-ink'}`}>{name}</span>
    </span>
  );
}
