import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { isSupabaseConfigured } from '../../lib/supabase';

export function AuthShell({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="bg-hero min-h-dvh px-4 py-10 sm:py-16">
      <div className={`mx-auto ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <Link to="/" className="mb-8 inline-block">
          <Logo />
        </Link>
        <div className="rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
          <h1 className="text-2xl font-semibold text-ink">{title}</h1>
          {intro && <p className="mt-2 text-slate-600">{intro}</p>}
          {!isSupabaseConfigured && (
            <Notice tone="warning" className="mt-5">
              Accounts are not available yet because the website has not been connected to its database yet.
            </Notice>
          )}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
