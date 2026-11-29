import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { isSupabaseConfigured } from '../../lib/supabase';

export function AuthShell({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  // Go back to the previous page; if the visitor arrived here directly (e.g. from an email link), go to the home page.
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));
  return (
    <div className="bg-hero min-h-dvh px-4 py-10 sm:py-16">
      <div className={`mx-auto ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link to="/" className="inline-block">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </button>
        </div>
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
