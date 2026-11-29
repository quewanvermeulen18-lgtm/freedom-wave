import type { ReactNode } from 'react';

export function Section({
  id,
  dark,
  muted,
  className = '',
  children,
}: {
  id?: string;
  dark?: boolean;
  muted?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const bg = dark ? 'bg-ink text-white' : muted ? 'bg-mist' : 'bg-white';
  return (
    <section id={id} className={`${bg} py-16 sm:py-24 ${className}`}>
      <div className="container-fw">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  dark,
  center = true,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  dark?: boolean;
  center?: boolean;
}) {
  return (
    <div className={`mb-10 max-w-2xl sm:mb-14 ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && (
        <p className={`mb-3 text-sm font-semibold uppercase tracking-[0.14em] ${dark ? 'text-brand-300' : 'text-brand'}`}>{eyebrow}</p>
      )}
      <h2 className={`text-3xl font-semibold sm:text-4xl ${dark ? 'text-white' : 'text-ink'}`}>{title}</h2>
      {intro && <p className={`mt-4 text-lg ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{intro}</p>}
    </div>
  );
}

export function PageHero({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <section className="bg-hero pb-16 pt-32 text-white sm:pb-20 sm:pt-40">
      <div className="container-fw">
        {eyebrow && <p className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-brand-300">{eyebrow}</p>}
        <h1 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
        {intro && <p className="mt-5 max-w-2xl text-lg text-slate-300">{intro}</p>}
        {children}
      </div>
    </section>
  );
}
