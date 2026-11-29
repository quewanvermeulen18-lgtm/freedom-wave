export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#168BFF" />
      <path d="M14 27a26 26 0 0 1 36 0" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M21 35a16 16 0 0 1 22 0" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".85" />
      <circle cx="32" cy="44" r="4.5" fill="#080D18" />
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
